#!/usr/bin/env python3
"""로컬 스트리머 점검용 최소 WS 클라이언트 (표준 라이브러리만 사용)."""
import base64, hashlib, json, os, socket, struct, sys, time

HOST, PORT = '127.0.0.1', int(os.environ.get('PORT', '8787'))
GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'


def connect(path):
    s = socket.create_connection((HOST, PORT), timeout=10)
    key = base64.b64encode(os.urandom(16)).decode()
    s.sendall(('GET %s HTTP/1.1\r\nHost: %s:%d\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n'
               'Sec-WebSocket-Key: %s\r\nSec-WebSocket-Version: 13\r\n\r\n'
               % (path, HOST, PORT, key)).encode())
    resp = s.recv(4096)
    assert b'101' in resp.split(b'\r\n')[0], resp[:120]
    return s


def send(s, obj):
    data = json.dumps(obj).encode()
    mask = os.urandom(4)
    header = bytearray([0x81])
    n = len(data)
    if n < 126:
        header.append(0x80 | n)
    else:
        header.append(0x80 | 126)
        header += struct.pack('>H', n)
    s.sendall(bytes(header) + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))


def recv(s):
    hdr = s.recv(2)
    if len(hdr) < 2:
        return None
    n = hdr[1] & 0x7F
    if n == 126:
        n = struct.unpack('>H', s.recv(2))[0]
    elif n == 127:
        n = struct.unpack('>Q', s.recv(8))[0]
    buf = b''
    while len(buf) < n:
        buf += s.recv(n - len(buf))
    return json.loads(buf.decode('utf-8', 'ignore'))


if __name__ == '__main__':
    url = sys.argv[1] if len(sys.argv) > 1 else 'https://www.sec.gov/cgi-bin/browse-edgar?action=getcompany&CIK=0001045810&type=10-K&count=10'
    s = connect('/stream')
    send(s, {'ticker': 'NVDA', 'sources': [{'agent': '01 시장', 'url': url}]})
    frames = 0
    t0 = time.time()
    while time.time() - t0 < 45:
        m = recv(s)
        if m is None:
            break
        if m.get('type') == 'frame':
            frames += 1
            if frames == 1:
                img = m.get('image', '')
                if img.startswith('data:image/jpeg;base64,'):
                    open('/workspace/tmp/live-frame-1.jpg', 'wb').write(base64.b64decode(img.split(',', 1)[1]))
                print('first frame', m.get('status'), m.get('mode'), m.get('note',''), 'section=', (m.get('section') or '')[:50])
        else:
            print('msg', m)
            if m.get('type') == 'done':
                break
    print('frames', frames)
