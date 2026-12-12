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
import hmac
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

# --- 접근 제어(공개 배포용) -------------------------------------------------
# RESEARCH_TOKEN: 비어 있으면 인증 없이 동작(로컬 전용). 공개 주소에서는 반드시 설정.
#   클라이언트는 ?t=<token> 으로 전달한다(프론트: ?live=wss://host/stream?t=...).
TOKEN = os.environ.get('RESEARCH_TOKEN', '').strip()
# RESEARCH_ALLOW_ORIGINS: 브라우저 Origin 화이트리스트. 콤마 구분.
ALLOW_ORIGINS = [o.strip().rstrip('/') for o in os.environ.get(
    'RESEARCH_ALLOW_ORIGINS', 'https://miracle2617.github.io,http://localhost:8000,http://127.0.0.1:8000'
).split(',') if o.strip()]
# 동시에 처리하는 WebSocket 세션 수 상한(서버 보호).
MAX_SESSIONS = int(os.environ.get('RESEARCH_MAX_SESSIONS', '2'))
# 한 페이지를 몇 단계로 나눠 스크롤·촬영할지(클수록 더 오래·부드럽게 움직인다).
STEPS = int(os.environ.get('RESEARCH_STEPS', '24'))

STARTED_AT = time.time()
STATS = {'sessions': 0, 'active': 0, 'frames': 0, 'rejected': 0}


def allowed(url):
    try:
        host = (urlparse(url).hostname or '').lower()
    except Exception:
        return False
    if not host:
        return False
    return any(host == d or host.endswith('.' + d) for d in ALLOW)


def _cors(origin):
    if origin and origin.rstrip('/') in ALLOW_ORIGINS:
        return ('Access-Control-Allow-Origin: %s\r\n'
                'Access-Control-Allow-Methods: GET, OPTIONS\r\n'
                'Access-Control-Allow-Headers: *\r\n' % origin)
    return ''


async def http_reply(writer, status, body, origin=None, extra=''):
    raw = body.encode('utf-8') if isinstance(body, str) else body
    head = ('HTTP/1.1 %s\r\nContent-Type: application/json; charset=utf-8\r\n'
            'Content-Length: %d\r\nCache-Control: no-store\r\n%s%sConnection: close\r\n\r\n'
            % (status, len(raw), _cors(origin), extra))
    try:
        writer.write(head.encode() + raw)
        await writer.drain()
    except Exception:
        pass
    finally:
        try:
            writer.close()
        except Exception:
            pass


async def ws_handshake(reader, writer):
    """WS 업그레이드면 (path, headers) 반환. 일반 HTTP 요청이면 여기서 응답하고 None 반환."""
    try:
        data = await asyncio.wait_for(reader.readuntil(b'\r\n\r\n'), timeout=10)
    except Exception:
        writer.close()
        return None
    text = data.decode('latin-1')
    lines = text.split('\r\n')
    parts = (lines[0] if lines else '').split(' ')
    method = parts[0] if parts else ''
    path = parts[1] if len(parts) > 1 else '/'
    headers = {}
    for line in lines[1:]:
        if ':' in line:
            k, v = line.split(':', 1)
            headers[k.strip().lower()] = v.strip()
    origin = headers.get('origin', '')

    if headers.get('upgrade', '').lower() != 'websocket':
        route = urlparse(path).path.rstrip('/') or '/'
        if method == 'OPTIONS':
            await http_reply(writer, '204 No Content', b'', origin)
            return None
        if route == '/health':
            body = json.dumps({
                'ok': True, 'service': 'securities-live-research',
                'uptimeSeconds': int(time.time() - STARTED_AT),
                'maxAgents': MAX_AGENTS, 'maxSessions': MAX_SESSIONS, 'fps': FPS,
                'steps': STEPS, 'sessionSeconds': SESSION_SECONDS, 'authRequired': bool(TOKEN),
                'allowDomains': ALLOW,
                'allowOrigins': ALLOW_ORIGINS,
                'stats': STATS,
            }, ensure_ascii=False)
            await http_reply(writer, '200 OK', body, origin)
            return None
        await http_reply(writer, '200 OK', json.dumps({
            'service': 'securities-live-research',
            'stream': '/stream?t=<token>', 'health': '/health',
        }, ensure_ascii=False), origin)
        return None

    key = headers.get('sec-websocket-key', '')
    if not key:
        await http_reply(writer, '400 Bad Request', '{"error":"no handshake key"}', origin)
        return None
    # Origin 화이트리스트(브라우저에서 온 경우). Origin 없는 비브라우저 클라이언트는 토큰으로만 통제.
    if origin and origin.rstrip('/') not in ALLOW_ORIGINS:
        STATS['rejected'] += 1
        print('[reject] origin %s' % origin, flush=True)
        await http_reply(writer, '403 Forbidden', '{"error":"origin not allowed"}', origin)
        return None
    accept = base64.b64encode(hashlib.sha1((key + WS_GUID).encode()).digest()).decode()
    writer.write(('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\n'
                  'Connection: Upgrade\r\nSec-WebSocket-Accept: %s\r\n\r\n' % accept).encode())
    await writer.drain()
    headers['_path'] = path
    return headers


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
    steps = max(2, STEPS)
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


def token_ok(supplied):
    if not TOKEN:
        return True
    return bool(supplied) and hmac.compare_digest(str(supplied), TOKEN)


async def handle(reader, writer):
    try:
        headers = await ws_handshake(reader, writer)
    except Exception:
        try:
            writer.close()
        except Exception:
            pass
        return
    if not headers:
        return
    path = headers.get('_path', '/')
    q = parse_qs(urlparse(path).query)
    # 토큰 인증(?t= 또는 Sec-WebSocket-Protocol 헤더)
    supplied = (q.get('t') or q.get('token') or [''])[0]
    if not supplied:
        proto = headers.get('sec-websocket-protocol', '')
        if proto.startswith('bearer.'):
            supplied = proto[len('bearer.'):]
    if not token_ok(supplied):
        STATS['rejected'] += 1
        await send_text(writer, {'type': 'error', 'message': '인증 토큰이 필요합니다(?t=).'})
        writer.close()
        return
    if STATS['active'] >= MAX_SESSIONS:
        await send_text(writer, {'type': 'error', 'message': '동시 세션 상한(%d) 초과 — 잠시 후 다시 시도하세요.' % MAX_SESSIONS})
        writer.close()
        return
    STATS['active'] += 1
    STATS['sessions'] += 1
    try:
        await serve_stream(reader, writer, q)
    finally:
        STATS['active'] -= 1


async def serve_stream(reader, writer, q):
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
    # 로그에는 방문 URL·상태·프레임 수만 남긴다(IP·UA·사용자 정보 없음).
    print('[session] ticker=%s agents=%d fps=%s %s' % (
        ticker or '-', len(sources), FPS,
        ' | '.join('%s: %s' % (s.get('agent') or 'agent', s['url']) for s in sources)), flush=True)
    t0 = time.time()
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
            total = sum(d for d in done if isinstance(d, int))
            STATS['frames'] += total
            print('[session] done ticker=%s frames=%d %.1fs' % (ticker or '-', total, time.time() - t0), flush=True)
            await send_text(writer, {'type': 'done', 'ticker': ticker,
                                     'frames': total})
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
    print('live research streamer on :%d · allow=%s · max agents=%d · max sessions=%d · fps=%s · auth=%s · origins=%s'
          % (args.port, ','.join(ALLOW), MAX_AGENTS, MAX_SESSIONS, FPS,
             'token' if TOKEN else 'off(로컬)', ','.join(ALLOW_ORIGINS)), flush=True)
    async with server:
        await server.serve_forever()


if __name__ == '__main__':
    asyncio.run(main())
