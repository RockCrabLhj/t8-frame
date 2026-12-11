#!/usr/bin/env bash
# Cloudflare Tunnel 프로그램(cloudflared)을 설치한다. 공식 GitHub 릴리스의 .deb 를 쓴다.
# 사용법: curl -fsSL https://raw.githubusercontent.com/RockCrabLhj/t8-frame/main/tools/pi/install-cloudflared.sh | sudo bash
set -euo pipefail
if [ "$(id -u)" -ne 0 ]; then echo "sudo 로 실행해 주세요."; exit 1; fi
case "$(dpkg --print-architecture)" in
  arm64) A=arm64 ;;
  armhf) A=armhf ;;
  amd64) A=amd64 ;;
  *) echo "지원하지 않는 CPU: $(dpkg --print-architecture)"; exit 1 ;;
esac
T=$(mktemp -d)
curl -fsSL -o "$T/cloudflared.deb" "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-$A.deb"
dpkg -i "$T/cloudflared.deb"
rm -rf "$T"
cloudflared --version
