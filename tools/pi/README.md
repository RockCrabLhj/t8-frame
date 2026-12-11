# 라즈베리파이로 직접 호스팅하기

GitHub Pages 대신 집에 있는 라즈베리파이에서 이 사이트를 돌리는 방법입니다. 사이트는 파일만 내려주는 정적 사이트라서 파이 3B+ 이상이면 충분합니다 (Zero 2 W도 됩니다).

구성은 이렇습니다.

- **nginx**: 사이트 파일을 내려주는 웹 서버
- **자동 업데이트**: 5분마다 GitHub `main`을 확인해서 바뀌었으면 파일을 새로 받음 (GitHub에 머지하면 몇 분 뒤 파이에도 반영)
- **Cloudflare Tunnel**: 공유기 포트포워딩 없이 바깥(LTE, 다른 집)에서 `https://` 주소로 접속하게 해 줌

GitHub Pages는 그대로 둡니다. 파이 쪽이 잘 돌아가는 걸 확인한 뒤에 옮길지 정하면 됩니다.

---

## 1. 운영체제 설치 (PC에서)

1. PC에 [Raspberry Pi Imager](https://www.raspberrypi.com/software/)를 설치하고 실행합니다.
2. **장치**: 내 파이 모델 선택
3. **OS**: `Raspberry Pi OS (other)` → **Raspberry Pi OS Lite (64-bit)** (화면 없는 버전이 가볍습니다. 파이 3 이전 모델이면 32-bit)
4. **저장소**: microSD 카드 (8GB 이상)
5. "설정을 편집하시겠습니까?"에서 **설정 편집**을 누르고:
   - 호스트 이름: `t8pi`
   - 사용자 이름 / 비밀번호: 원하는 것으로 (잊지 않게 적어 두기)
   - 무선 LAN: 집 와이파이 이름과 비밀번호, 국가 `KR` (유선 랜을 꽂을 거면 생략)
   - 서비스 탭: **SSH 사용** 체크 → 비밀번호 인증
6. 굽기가 끝나면 SD 카드를 파이에 꽂고 전원을 켭니다. 1~2분 기다립니다.

## 2. 파이에 접속 (PC에서)

윈도우는 PowerShell, 맥은 터미널을 열고:

```sh
ssh 사용자이름@t8pi.local
```

처음엔 `yes`를 입력하고 비밀번호를 넣습니다. `t8pi.local`로 안 되면 공유기 관리 페이지에서 파이의 IP(예: `192.168.0.23`)를 찾아 `ssh 사용자이름@192.168.0.23`으로 접속합니다.

## 3. 사이트 설치 (파이에서, 한 줄)

```sh
curl -fsSL https://raw.githubusercontent.com/RockCrabLhj/t8-frame/main/tools/pi/setup.sh | sudo bash
```

몇 분 걸립니다. 끝나면 이렇게 나옵니다.

```
완료! 같은 와이파이에서 열어 보세요:
  http://t8pi.local/
  http://192.168.0.23/
```

같은 와이파이에 연결된 폰이나 PC 브라우저로 그 주소를 열어 보세요. 프레임표가 보이면 성공입니다.

이 스크립트가 하는 일:

- `nginx`, `git` 설치
- 저장소를 `/srv/t8-frame`에 받음 (전용 계정 `t8frame` 소유)
- nginx 설정 (`/etc/nginx/sites-available/t8-frame`): `.git`, `tools/`, `app/` 같은 내부 파일은 숨기고, 앱이 데이터를 받아 갈 수 있게 `data/`에 CORS 허용
- `/t8-frame/...` 경로로도 열리게 함 (GitHub Pages와 같은 주소 모양)
- 5분마다 도는 자동 업데이트 타이머 (`t8-frame-update.timer`)

여러 번 실행해도 괜찮습니다. 설정만 다시 씁니다.

## 4. 자동 업데이트 확인

```sh
# 다음 확인 시각
systemctl list-timers t8-frame-update.timer

# 업데이트 기록 (바뀐 게 있을 때만 "업데이트: abc1234 -> def5678 ..." 줄이 남음)
journalctl -u t8-frame-update -n 20

# 기다리지 않고 지금 바로 반영
sudo systemctl start t8-frame-update

# 지금 파이에 올라간 버전
git -C /srv/t8-frame log -1 --oneline
```

## 5. 바깥에서 접속하기 (Cloudflare Tunnel)

먼저 cloudflared를 설치합니다 (파이에서):

```sh
curl -fsSL https://raw.githubusercontent.com/RockCrabLhj/t8-frame/main/tools/pi/install-cloudflared.sh | sudo bash
```

### 5-A. 일단 시험해 보기: 임시 주소 (도메인 없이, 무료)

```sh
cloudflared tunnel --url http://127.0.0.1:80
```

화면에 `https://어쩌구-저쩌구.trycloudflare.com` 주소가 나옵니다. 폰 LTE로 열어 보세요. `Ctrl+C`로 끄면 주소도 사라지고, 다시 켜면 **매번 다른 주소**가 나옵니다. 그래서 시험용으로만 쓰고, 계속 쓸 주소는 5-B로 만듭니다.

### 5-B. 고정 주소: 내 도메인 (도메인 1년 1~2만 원)

1. [Cloudflare](https://dash.cloudflare.com/sign-up)에 가입합니다 (무료 요금제).
2. 도메인이 없으면 Cloudflare의 **Domain Registration**에서 사거나, 다른 곳(가비아 등)에서 산 도메인을 Cloudflare에 **Add a domain**으로 추가하고 안내대로 네임서버를 바꿉니다. 네임서버 반영엔 몇 시간 걸릴 수 있습니다.
3. Cloudflare 대시보드 → **Zero Trust** → **Networks** → **Tunnels** → **Create a tunnel** → **Cloudflared** 선택 → 이름 `t8pi`
4. 설치 화면에서 **Debian / arm64**(32-bit OS면 arm)를 고르면 `sudo cloudflared service install eyJ...` 같은 명령이 나옵니다. cloudflared는 이미 깔았으니 **그 마지막 한 줄만** 파이에서 실행합니다. 이러면 파이가 켜질 때마다 터널이 자동으로 붙습니다.
5. **Public hostname**(또는 Published application) 추가:
   - Subdomain: `t8` (원하는 것), Domain: 내 도메인
   - Service: Type `HTTP`, URL `127.0.0.1:80`
6. 저장하고 1분쯤 뒤 `https://t8.내도메인.com`을 열어 봅니다.

HTTPS 인증서는 Cloudflare가 알아서 붙여 줍니다. 공유기 설정은 건드릴 필요가 없습니다.

## 6. 나중에 할 일 (지금은 하지 않음)

**앱 주소 바꾸기.** 안드로이드 앱은 `index.html`의 `const REMOTE = 'https://rockcrablhj.github.io/t8-frame/';`에서 최신 데이터를 받습니다. 파이 주소로 완전히 옮기기로 하면 이 줄을 새 주소로 바꾸고 앱을 다시 빌드합니다. 이전 버전 앱도 계속 데이터를 받게 하려면 GitHub Pages를 한동안 같이 켜 두는 게 안전합니다. 앱의 업데이트 알림은 GitHub 릴리스를 보므로 주소와 상관없습니다.

**저장소 비공개로 돌리기.** 무료 GitHub 계정에서는 비공개 저장소의 Pages가 꺼지므로, 그 전에 파이 쪽 주소로 옮겨 두어야 합니다. 비공개가 되면 파이가 `main`을 받을 권한이 필요합니다. 파이에서:

```sh
sudo -u t8frame mkdir -p -m 700 /var/lib/t8frame/.ssh
sudo -u t8frame ssh-keygen -t ed25519 -N "" -f /var/lib/t8frame/.ssh/id_ed25519
sudo cat /var/lib/t8frame/.ssh/id_ed25519.pub
```

출력된 한 줄을 GitHub 저장소 **Settings → Deploy keys → Add deploy key**에 붙여 넣고 (쓰기 권한은 체크하지 않음), 파이에서:

```sh
sudo -u t8frame ssh -o StrictHostKeyChecking=accept-new -T git@github.com   # "successfully authenticated" 나오면 OK
sudo -u t8frame git -C /srv/t8-frame remote set-url origin git@github.com:RockCrabLhj/t8-frame.git
sudo systemctl start t8-frame-update && journalctl -u t8-frame-update -n 5
```

## 7. 관리

```sh
sudo apt update && sudo apt full-upgrade -y   # 한 달에 한 번쯤 보안 업데이트
sudo systemctl status nginx                    # 웹 서버 상태
sudo systemctl status cloudflared              # 터널 상태 (5-B 했을 때)
```

설정 바꾸기: 아래처럼 변수를 붙여 `setup.sh`를 다시 실행합니다.

```sh
# 예: 80번 대신 8080번 포트, 2분마다 업데이트
curl -fsSL https://raw.githubusercontent.com/RockCrabLhj/t8-frame/main/tools/pi/setup.sh | sudo PORT=8080 INTERVAL=2min bash
```

## 8. 전부 지우기

```sh
sudo systemctl disable --now t8-frame-update.timer
sudo rm -f /etc/systemd/system/t8-frame-update.* /usr/local/bin/t8-frame-update
sudo rm -f /etc/nginx/sites-enabled/t8-frame /etc/nginx/sites-available/t8-frame
sudo ln -sf /etc/nginx/sites-available/default /etc/nginx/sites-enabled/default
sudo systemctl reload nginx
sudo rm -rf /srv/t8-frame
sudo cloudflared service uninstall   # 터널을 설치했다면
```
