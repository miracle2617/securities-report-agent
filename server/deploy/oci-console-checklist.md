# OCI 콘솔 작업 체크리스트 (가입 후 실행용)

가입이 끝난 뒤 **콘솔에서** 인스턴스·방화벽까지 만드는 순서입니다.
사용자가 직접 해도 되고, Pickle이 브라우저로 콘솔에 로그인해 대신 해도 됩니다(로그인만 사용자).
각 단계에서 확인할 값과 실패 시 대응을 함께 적었습니다.

리전: **South Korea Central (Seoul)** (가입 시 고른 홈 리전)

## 0. 준비
- [ ] `server/deploy/oracle-cloud-init.yaml` 을 열어 `__RESEARCH_TOKEN__` 을 실제 토큰으로 치환
      (`openssl rand -hex 24`). **토큰은 저장소·채팅에 남기지 않고** 배포 후 사용자에게만 전달.
- [ ] 콘솔 우상단 리전이 Seoul 인지 확인.

## 1. VCN (없으면 인스턴스 생성 화면에서 자동 생성)
- [ ] Networking → Virtual Cloud Networks → **Start VCN Wizard → Create VCN with Internet Connectivity**
- [ ] 이름 `live-vcn`, CIDR `10.0.0.0/16`, public subnet `10.0.0.0/24`
- [ ] 생성 후 Public Subnet 의 **Security List → Default Security List** 에 인그레스 2줄 추가
      | Source | IP Protocol | Destination Port |
      |---|---|---|
      | 0.0.0.0/0 | TCP | 80 (Let's Encrypt HTTP-01) |
      | 0.0.0.0/0 | TCP | 443 (https/wss) |
      - 22 는 기본 허용. 8787 은 **열지 않는다**(컨테이너가 127.0.0.1 에만 바인딩).

## 2. 인스턴스
- [ ] Compute → Instances → **Create instance**
- [ ] Name `live-research`, Compartment = 본인 루트
- [ ] Image: **Canonical Ubuntu 22.04** (aarch64) — "Always Free eligible" 표시 확인
- [ ] Shape: **VM.Standard.A1.Flex**, **OCPU 2 / Memory 12GB** (Always Free 한도 전체)
- [ ] Primary VNIC: public subnet, **Assign a public IPv4 address = Yes**
- [ ] Add SSH keys: 공개키 업로드 또는 "Generate a key pair"(개인키 다운로드)
- [ ] **Show advanced options → Management → Cloud-init script → Paste** → 치환된 YAML 붙여넣기
- [ ] Create. `Out of host capacity` 오면 다른 AD·리전 재시도(무료 A1은 만석이 잦음).

## 3. 배포 확인 (3~6분 뒤)
SSH(`ubuntu@<공인IP>`):
```bash
tail -40 /var/log/live-boot.log      # git clone → docker build → 컨테이너 기동
cat /opt/live/url.txt                # https://<ip>.sslip.io / wss://<ip>.sslip.io/stream
cat /opt/live/selfcheck.txt          # {"ok":true,...} 이면 TLS까지 정상
docker ps                            # live-research, live-edge 둘 다 Up
```

## 4. 외부에서 점검 (로컬 PC/이 환경)
```bash
python3 server/deploy/smoke_test.py https://<ip>.sslip.io --token <TOKEN>
python3 server/deploy/smoke_test.py wss://<ip>.sslip.io/stream --token <TOKEN> --save /tmp/frame.jpg
```
- `health.ok=true`, `hello`, `frames>0`, `modes`에 `browser`/`html-render`, JPEG가 실제 화면이면 성공.

## 5. 프론트 연결
```
https://miracle2617.github.io/securities-report-agent/?live=wss%3A%2F%2F<ip>.sslip.io%2Fstream%3Ft%3D<TOKEN>
```
- 데스크톱·모바일(390px)에서 "크게 보기"까지 열어 실시간 배지·프레임 확인 → `screenshots/live/` 교체.

## 6. 안정화
- [ ] Networking → Reserved Public IPs → 인스턴스에 예약 IP 연결(재부팅 후 주소 고정)
- [ ] `sslip.io` 호스트명이 IP 기반이므로 IP가 바뀌면 `bash /opt/live/boot.sh` 재실행
- [ ] Oracle 무료 계정은 30일 이상 미사용 시 회수될 수 있음 → 실제 사용이 곧 유지 조건

## 실패 시
| 증상 | 확인 |
|---|---|
| `selfcheck.txt` 가 `waiting TLS` 반복 | 보안 목록 TCP 80 인그레스, `docker logs live-edge` |
| 403 origin not allowed | `RESEARCH_ALLOW_ORIGINS` 에 github.io 포함 여부 |
| `인증 토큰이 필요합니다` | `?t=` 값과 `/opt/live/live.env` 의 `RESEARCH_TOKEN` 일치 여부 |
| 컨테이너 즉시 종료 | `docker logs live-research`(Chromium 라이브러리 누락 여부) |
| 메모리 부족(OOM) | `RESEARCH_MAX_AGENTS=3`, `RESEARCH_MAX_SESSIONS=1` 로 축소 |
