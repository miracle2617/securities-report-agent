#!/usr/bin/env python3
"""배포된 라이브 스트리머 점검 — wss/https 어디로든 붙어 hello → frame → done 을 확인한다.

사용:
  # 1) 헬스체크만
  python3 server/deploy/smoke_test.py https://<host> --token <TOKEN>

  # 2) 실제 스트림(프레임 저장 + fps/지연 측정)
  python3 server/deploy/smoke_test.py wss://<host>/stream --token <TOKEN> \
      --ticker NVDA --save /tmp/live-frame.jpg

표준 라이브러리만 사용한다(설치 필요 없음).
"""
import argparse, base64, hashlib, json, os, socket, ssl, struct, sys, time
from urllib.parse import urlparse, urlencode, parse_qsl, urlunparse

GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'


def http_get(url, timeout=15):
    u = urlparse(url)
    tls = u.scheme == 'https'
    port = u.port or (443 if tls else 80)
    sock = socket.create_connection((u.hostname, port), timeout=timeout)
    if tls:
        sock = ssl.create_default_context().wrap_socket(sock, server_hostname=u.hostname)
    path = u.path + ('?' + u.query if u.query else '')
    sock.sendall(('GET %s HTTP/1.1\r\nHost: %s\r\nOrigin: https://miracle2617.github.io\r\n'
                  'Connection: close\r\nUser-Agent: live-smoke/1.0\r\n\r\n' % (path, u.hostname)).encode())
    buf = b''
    while True:
        chunk = sock.recv(65536)
        if not chunk:
            break
        buf += chunk
    sock.close()
    head, _, body = buf.partition(b'\r\n\r\n')
    status = head.split(b'\r\n')[0].decode('latin-1', 'ignore')
    return status, body.decode('utf-8', 'ignore')


def ws_connect(url, token, origin='https://miracle2617.github.io', timeout=20):
    u = urlparse(url)
    tls = u.scheme == 'wss'
    port = u.port or (443 if tls else 80)
    q = dict(parse_qsl(u.query))
    if token:
        q['t'] = token
    path = (u.path or '/') + '?' + urlencode(q)
    sock = socket.create_connection((u.hostname, port), timeout=timeout)
    if tls:
        sock = ssl.create_default_context().wrap_socket(sock, server_hostname=u.hostname)
    key = base64.b64encode(os.urandom(16)).decode()
    sock.sendall(('GET %s HTTP/1.1\r\nHost: %s\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
                  'Sec-WebSocket-Key: %s\r\nSec-WebSocket-Version: 13\r\nOrigin: %s\r\n\r\n'
                  % (path, u.hostname, key, origin)).encode())
    resp = sock.recv(4096)
    first = resp.split(b'\r\n')[0].decode('latin-1', 'ignore')
    if ' 101 ' not in first + ' ':
        raise RuntimeError('WS 핸드셰이크 실패: %s' % first)
    return sock


def ws_send(sock, obj):
    data = json.dumps(obj).encode()
    mask = os.urandom(4)
    n = len(data)
    h = bytearray([0x81])
    if n < 126:
        h.append(0x80 | n)
    elif n < 65536:
        h.append(0x80 | 126); h += struct.pack('>H', n)
    else:
        h.append(0x80 | 127); h += struct.pack('>Q', n)
    sock.sendall(bytes(h) + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))


def _rx(sock, n):
    buf = b''
    while len(buf) < n:
        c = sock.recv(n - len(buf))
        if not c:
            raise ConnectionError('closed')
        buf += c
    return buf


def ws_recv(sock):
    b = _rx(sock, 2)
    op = b[0] & 0x0F
    masked = b[1] & 0x80
    n = b[1] & 0x7F
    if n == 126:
        n = struct.unpack('>H', _rx(sock, 2))[0]
    elif n == 127:
        n = struct.unpack('>Q', _rx(sock, 8))[0]
    mask = _rx(sock, 4) if masked else b''
    data = _rx(sock, n) if n else b''
    if masked:
        data = bytes(x ^ mask[i % 4] for i, x in enumerate(data))
    if op == 0x8:
        return None
    return json.loads(data.decode('utf-8', 'ignore'))


DEFAULT_SOURCES = [
    {'agent': '01 시장', 'url': 'https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001045810&type=10-K&count=10'},
    {'agent': '02 사업', 'url': 'https://finance.naver.com/item/main.naver?code=005930'},
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('url', help='https://host (헬스만) 또는 wss://host/stream (스트림)')
    ap.add_argument('--token', default=os.environ.get('RESEARCH_TOKEN', ''))
    ap.add_argument('--ticker', default='NVDA')
    ap.add_argument('--save', default='')
    ap.add_argument('--max-wait', type=float, default=60)
    ap.add_argument('--json', action='store_true')
    args = ap.parse_args()
    out = {'url': args.url}

    base = args.url.split('/stream')[0]
    for scheme, path in (('https://', '/health'), ('http://', '/health')):
        try:
            st, body = http_get(scheme + base.split('://')[-1] + path)
            out['health_status'] = st
            try:
                out['health'] = json.loads(body)
            except Exception:
                out['health_body'] = body[:300]
            break
        except Exception as e:
            out['health_error'] = str(e)[:160]

    if args.url.startswith('ws'):
        try:
            s = ws_connect(args.url, args.token)
            t0 = time.time()
            ws_send(s, {'ticker': args.ticker, 'sources': DEFAULT_SOURCES})
            frames, first, sizes, agents, modes = 0, None, [], set(), set()
            while time.time() - t0 < args.max_wait:
                m = ws_recv(s)
                if m is None:
                    break
                if m.get('type') == 'hello':
                    out['hello'] = m
                elif m.get('type') == 'frame' and m.get('image'):
                    frames += 1
                    sizes.append(len(m['image']))
                    agents.add(m.get('agent'))
                    modes.add(m.get('mode'))
                    if first is None:
                        first = time.time() - t0
                        out['first_frame_s'] = round(first, 2)
                        out['first_status'] = m.get('status')
                        out['first_section'] = (m.get('section') or '')[:60]
                        if args.save and m['image'].startswith('data:image/jpeg;base64,'):
                            open(args.save, 'wb').write(base64.b64decode(m['image'].split(',', 1)[1]))
                elif m.get('type') == 'error':
                    out['error'] = m
                    break
                elif m.get('type') == 'done':
                    out['done'] = m
                    break
            out['frames'] = frames
            out['agents'] = sorted(agents)
            out['modes'] = sorted(modes)
            out['elapsed_s'] = round(time.time() - t0, 2)
            out['fps'] = round(frames / out['elapsed_s'], 2) if out['elapsed_s'] else 0
            if sizes:
                out['avg_frame_kb'] = round(sum(sizes) / len(sizes) / 1024, 1)
            out['ok'] = frames > 0
        except Exception as e:
            out['ok'] = False
            out['stream_error'] = str(e)[:200]
    else:
        out['ok'] = out.get('health_status', '').endswith('200 OK')

    if args.json:
        print(json.dumps(out, ensure_ascii=False, indent=1))
    else:
        print('url      :', out['url'])
        print('health   :', out.get('health_status'), (out.get('health') or {}).get('ok'))
        if 'frames' in out:
            print('hello    :', out.get('hello'))
            print('stream   : frames=%s fps=%s first=%ss modes=%s avg=%skB'
                  % (out.get('frames'), out.get('fps'), out.get('first_frame_s'),
                     out.get('modes'), out.get('avg_frame_kb')))
            print('section  :', out.get('first_section'))
        if out.get('error'):
            print('error    :', out['error'])
        print('OK' if out.get('ok') else 'FAILED')
    sys.exit(0 if out.get('ok') else 1)


if __name__ == '__main__':
    main()
