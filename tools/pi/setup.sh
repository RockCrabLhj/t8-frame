#!/usr/bin/env bash
# 라즈베리파이에 t8-frame 사이트를 올린다.
#  - nginx 로 정적 파일을 서비스
#  - systemd 타이머가 5분마다 GitHub main 을 확인해 바뀌면 자동 반영
# 사용법 (파이에서):
#   curl -fsSL https://raw.githubusercontent.com/RockCrabLhj/t8-frame/main/tools/pi/setup.sh | sudo bash
# 다시 실행해도 안전하다 (설정만 새로 쓴다).
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/RockCrabLhj/t8-frame.git}"
BRANCH="${BRANCH:-main}"
SITE_DIR="${SITE_DIR:-/srv/t8-frame}"
SITE_USER="${SITE_USER:-t8frame}"
PORT="${PORT:-80}"
INTERVAL="${INTERVAL:-5min}"

if [ "$(id -u)" -ne 0 ]; then echo "sudo 로 실행해 주세요."; exit 1; fi

echo "== 1/4 nginx, git 설치"
apt-get update -q
DEBIAN_FRONTEND=noninteractive apt-get install -y -q nginx git

echo "== 2/4 사이트 파일 받기 ($REPO_URL → $SITE_DIR)"
id "$SITE_USER" >/dev/null 2>&1 || \
  useradd --system --create-home --home-dir "/var/lib/$SITE_USER" --shell /usr/sbin/nologin "$SITE_USER"
if [ ! -d "$SITE_DIR/.git" ]; then
  mkdir -p "$SITE_DIR"
  chown "$SITE_USER": "$SITE_DIR"
  runuser -u "$SITE_USER" -- git clone --quiet --depth 1 --branch "$BRANCH" "$REPO_URL" "$SITE_DIR"
fi
chmod 755 "$SITE_DIR"
install -m 755 "$SITE_DIR/tools/pi/update.sh" /usr/local/bin/t8-frame-update

echo "== 3/4 nginx 설정"
cat > /etc/nginx/sites-available/t8-frame <<NGINX
# t8-frame (tools/pi/setup.sh 가 만듦)
server {
    listen $PORT default_server;
    server_name _;
    root $SITE_DIR;
    index index.html;
    charset utf-8;
    absolute_redirect off;

    gzip on;
    gzip_types application/json application/javascript text/css application/manifest+json image/svg+xml;

    # GitHub Pages 주소(/t8-frame/...)와 같은 경로로도 열리게 한다
    location = /t8-frame { return 301 /t8-frame/; }
    rewrite ^/t8-frame/(.*)\$ /\$1 last;

    # 저장소 내부 파일은 숨긴다
    location ~ /\\.          { return 404; }
    location ~ ^/(tools|app)/ { return 404; }
    location ~ \\.(md|py|sh)\$ { return 404; }

    # 앱이 사이트에서 최신 데이터를 받으므로 다른 출처 요청을 허용한다 (GitHub Pages 와 같게)
    location /data/ {
        add_header Access-Control-Allow-Origin "*" always;
        add_header Cache-Control "no-cache";
        try_files \$uri =404;
    }
    location /img/ {
        expires 1d;
        try_files \$uri =404;
    }
    location / {
        add_header Cache-Control "no-cache";
        try_files \$uri \$uri/ =404;
    }
}
NGINX
ln -sf /etc/nginx/sites-available/t8-frame /etc/nginx/sites-enabled/t8-frame
if [ "$PORT" = 80 ]; then rm -f /etc/nginx/sites-enabled/default; fi
nginx -t
systemctl enable --now nginx
systemctl reload nginx

echo "== 4/4 자동 업데이트 타이머 ($INTERVAL 마다)"
cat > /etc/systemd/system/t8-frame-update.service <<UNIT
[Unit]
Description=t8-frame: GitHub main 변경 반영
Wants=network-online.target
After=network-online.target

[Service]
Type=oneshot
User=$SITE_USER
Environment=SITE_DIR=$SITE_DIR BRANCH=$BRANCH
ExecStart=/usr/local/bin/t8-frame-update
UNIT
cat > /etc/systemd/system/t8-frame-update.timer <<UNIT
[Unit]
Description=t8-frame 자동 업데이트 ($INTERVAL 마다)

[Timer]
OnBootSec=1min
OnUnitActiveSec=$INTERVAL
Persistent=true

[Install]
WantedBy=timers.target
UNIT
systemctl daemon-reload
systemctl enable --now t8-frame-update.timer
systemctl start t8-frame-update.service

IP=$(hostname -I | awk '{print $1}')
SUFFIX=""; [ "$PORT" = 80 ] || SUFFIX=":$PORT"
echo
echo "완료! 같은 와이파이에서 열어 보세요:"
echo "  http://$(hostname).local$SUFFIX/"
echo "  http://$IP$SUFFIX/"
echo "현재 버전: $(git -C "$SITE_DIR" log -1 --format='%h %s')"
