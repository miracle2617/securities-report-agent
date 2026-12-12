#!/usr/bin/env python3
"""라이브 리서치 스트리머 — 실제 외부 페이지를 headless Chromium으로 열고 화면을 WS로 흘려보낸다.

- 클라이언트 → 서버: {"ticker":"NVDA","sources":[{"agent":"01 시장","url":"https://..."}]} (최대 4개)
- 서버 → 클라이언트: {"type":"frame","agent":..,"url":..,"title":..,"x":..,"y":..,"scrollY":..,
                     "section":..,"extract":..,"seq":..,"ts":..,"image":"data:image/jpeg;base64,..."}
- 허용 도메인 화이트리스트 밖의 URL은 열지 않는다(오픈 프록시·SSRF 방지).
- 세션은 요청 단위로 열고 닫는다(기본 90초). 좀비 프로세스 정리 포함.
- 정적 호스팅(GitHub Pages)에서는 이 서버를 쓸 수 없다(LIVE 모드 전용). 없으면 프론트는 기록 재생으로 폴백한다.

실행: python3 server/live_research.py --port 8787
"""
import argparse
import asyncio
import base64
import hashlib
import json
import os
import re
import ssl
import time
import urllib.request
from urllib.parse import urlparse, parse_qs

from playwright.async_api import async_playwright

WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'

ALLOW = [d.strip().lower() for d in os.environ.get(
    'RESEARCH_ALLOW_DOMAINS',
    'sec.gov,data.sec.gov,www.sec.gov,dart.fss.or.kr,dart.or.kr,finance.naver.com,'
    'nvidianews.nvidia.com,investor.nvidia.com,apple.com,investor.apple.com,'
    'microsoft.com,investor.microsoft.com,broadcom.com,investors.broadcom.com,'
    'ottogi.co.kr,samsung.com,samsungkr.co.kr,navercorp.com,aprb.co.kr'
).split(',') if d.strip()]

MAX_AGENTS = int(os.environ.get('RESEARCH_MAX_AGENTS', '4'))
SESSION_SECONDS = int(os.environ.get('RESEARCH_SESSION_SECONDS', '90'))
FPS = float(os.environ.get('RESEARCH_FPS', '6'))
VIEW = {'width': 1024, 'height': 640}


def allowed(url):
    try:
        host = (urlparse(url).hostname or '').lower()
    except Exception:
        return False
    if not host:
        return False
    return any(host == d or host.endswith('.' + d) for d in ALLOW)


async def ws_handshake(reader, writer):
    data = await reader.readuntil(b'\r\n\r\n')
    text = data.decode('latin-1')
    if 'Upgrade: websocket' not in text and 'upgrade: websocket' not in text:
        writer.write(b'HTTP/1.1 400 Bad Request\r\nContent-Length: 0\r\n\r\n')
        await writer.drain()
        return None, None
    key = ''
    path = '/'
    for line in text.split('\r\n'):
        if line.lower().startswith('sec-websocket-key:'):
            key = line.split(':', 1)[1].strip()
        if line.startswith('GET '):
            path = line.split(' ')[1]
    accept = base64.b64encode(hashlib.sha1((key + WS_GUID).encode()).digest()).decode()
    writer.write(('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\n'
                  'Connection: Upgrade\r\nSec-WebSocket-Accept: %s\r\n\r\n' % accept).encode())
    await writer.drain()
    return path, writer


async def send_text(writer, obj):
    payload = json.dumps(obj, ensure_ascii=False).encode()
    header = bytearray([0x81])
    n = len(payload)
    if n < 126:
        header.append(n)
    elif n < 65536:
        header.append(126)
        header += n.to_bytes(2, 'big')
    else:
        header.append(127)
        header += n.to_bytes(8, 'big')
    writer.write(bytes(header) + payload)
    await writer.drain()


async def recv_text(reader):
    b1 = await reader.readexactly(2)
    opcode = b1[0] & 0x0F
    masked = b1[1] & 0x80
    n = b1[1] & 0x7F
    if n == 126:
        n = int.from_bytes(await reader.readexactly(2), 'big')
    elif n == 127:
        n = int.from_bytes(await reader.readexactly(8), 'big')
    mask = await reader.readexactly(4) if masked else b''
    data = await reader.readexactly(n) if n else b''
    if masked:
        data = bytes(b ^ mask[i % 4] for i, b in enumerate(data))
    if opcode == 0x8:
        return None
    return data.decode('utf-8', 'ignore')


async def stream_agent(writer, page, agent, url, seq_start, deadline):
    seq = seq_start
    sent = 0
    mode = 'browser'
    try:
        resp = await page.goto(url, wait_until='domcontentloaded', timeout=30000)
        title = (await page.title())[:160]
        status = 'ok' if resp and resp.status < 400 else '접속 실패'
        if resp and resp.status >= 400:
            # SEC 등은 headless 브라우저를 403으로 막는다 → 실제 원문 HTML을 받아 그대로 렌더링
            try:
                req = urllib.request.Request(url, headers={'User-Agent': 'PickleResearch research@pickle.local',
                                                           'Accept-Encoding': 'gzip, deflate'})
                with urllib.request.urlopen(req, timeout=25, context=ssl.create_default_context()) as r:
                    raw = r.read()
                    if r.headers.get('Content-Encoding') == 'gzip':
                        import gzip
                        raw = gzip.decompress(raw)
                await page.set_content(raw.decode('utf-8', 'ignore')[:4_000_000], wait_until='domcontentloaded')
                mode = 'html-render'
                status = 'ok(원문 HTML 렌더링)'
                title = (await page.title())[:160]
            except Exception:
                pass
    except Exception as e:
        await send_text(writer, {'type': 'frame', 'agent': agent, 'url': url, 'status': '접속 실패',
                                 'note': str(e)[:120], 'seq': seq, 'ts': int(time.time() * 1000)})
        return sent

    try:
        height = await page.evaluate('document.body ? document.body.scrollHeight : 0')
    except Exception:
        height = 0
    steps = 6
    for i in range(steps):
        if time.time() > deadline:
            break
        try:
            y = int(min(max(height, 0), (max(height, 1) / steps) * i))
            await page.evaluate('window.scrollTo({top: %d, behavior: "instant"})' % y)
            x = int(VIEW['width'] * (0.35 + 0.25 * (i % 3)))
            cy = int(VIEW['height'] * (0.42 + 0.12 * (i % 2)))
            await page.mouse.move(x, cy, steps=6)
            await asyncio.sleep(0.12)
            shot = await page.screenshot(type='jpeg', quality=55)
            section = await page.evaluate("""(pt) => {
              const el = document.elementFromPoint(pt[0], pt[1]);
              if (!el) return '';
              const t = (el.closest('h1,h2,h3,h4,p,td,li') || el).innerText || '';
              return t.trim().slice(0, 90);
            }""", [x, cy])
            seq += 1
            await send_text(writer, {
                'type': 'frame', 'agent': agent, 'url': page.url, 'title': title, 'status': status,
                'x': x, 'y': cy, 'w': VIEW['width'], 'h': VIEW['height'], 'scrollY': y,
                'section': section, 'extract': '', 'seq': seq, 'ts': int(time.time() * 1000), 'mode': mode,
                'image': 'data:image/jpeg;base64,' + base64.b64encode(shot).decode(),
            })
            sent += 1
            await asyncio.sleep(max(0, 1.0 / FPS - 0.12))
        except Exception as e:
            await send_text(writer, {'type': 'frame', 'agent': agent, 'url': url, 'status': '수집 실패',
                                     'note': str(e)[:140], 'seq': seq, 'ts': int(time.time() * 1000)})
            break
    return sent


async def handle(reader, writer):
    try:
        path, writer = await ws_handshake(reader, writer)
    except Exception:
        writer.close()
        return
    if writer is None:
        return
    q = parse_qs(urlparse(path).query)
    initial = {'ticker': (q.get('ticker') or [''])[0], 'sources': []}
    try:
        first = await asyncio.wait_for(recv_text(reader), timeout=10)
        if first:
            msg = json.loads(first)
            if isinstance(msg, dict):
                initial.update({k: v for k, v in msg.items() if k in ('ticker', 'sources')})
    except Exception:
        pass

    ticker = str(initial.get('ticker') or '').upper()
    sources = [s for s in (initial.get('sources') or []) if isinstance(s, dict) and s.get('url')]
    sources = [s for s in sources if allowed(s['url'])][:MAX_AGENTS]
    if not sources:
        await send_text(writer, {'type': 'error', 'message': '허용된 소스 URL이 없습니다(도메인 화이트리스트).'})
        writer.close()
        return

    await send_text(writer, {'type': 'hello', 'ticker': ticker, 'agents': len(sources),
                             'fps': FPS, 'sessionSeconds': SESSION_SECONDS})
    deadline = time.time() + SESSION_SECONDS
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(args=['--no-sandbox', '--disable-dev-shm-usage'])
            ctx = await browser.new_context(viewport=VIEW, locale='ko-KR',
                                            user_agent='PickleResearch research@pickle.local')
            tasks = []
            for i, s in enumerate(sources):
                page = await ctx.new_page()
                tasks.append(stream_agent(writer, page, str(s.get('agent') or ('agent%d' % (i + 1))),
                                          s['url'], i * 1000, deadline))
            done = await asyncio.gather(*tasks, return_exceptions=True)
            await send_text(writer, {'type': 'done', 'ticker': ticker,
                                     'frames': sum(d for d in done if isinstance(d, int))})
            await ctx.close()
            await browser.close()
    except Exception as e:
        try:
            await send_text(writer, {'type': 'error', 'message': str(e)[:160]})
        except Exception:
            pass
    finally:
        try:
            writer.close()
        except Exception:
            pass


async def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--port', type=int, default=int(os.environ.get('PORT', '8787')))
    args = ap.parse_args()
    server = await asyncio.start_server(handle, '0.0.0.0', args.port)
    print('live research streamer on :%d · allow=%s · max agents=%d · fps=%s'
          % (args.port, ','.join(ALLOW), MAX_AGENTS, FPS), flush=True)
    async with server:
        await server.serve_forever()


if __name__ == '__main__':
    asyncio.run(main())
