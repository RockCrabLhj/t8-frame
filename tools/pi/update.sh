#!/usr/bin/env bash
# main 브랜치에 새 커밋이 있으면 사이트 폴더를 그 커밋으로 맞춘다.
# setup.sh 가 /usr/local/bin/t8-frame-update 로 복사하고, systemd 타이머가 몇 분마다 실행한다.
set -euo pipefail
SITE_DIR="${SITE_DIR:-/srv/t8-frame}"
BRANCH="${BRANCH:-main}"

cd "$SITE_DIR"
git fetch --quiet --depth 1 origin "$BRANCH"
old=$(git rev-parse HEAD)
new=$(git rev-parse FETCH_HEAD)
if [ "$old" != "$new" ]; then
  git reset --quiet --hard FETCH_HEAD
  echo "업데이트: ${old:0:7} -> ${new:0:7} $(git log -1 --format=%s)"
  git gc --quiet --prune=now || true
fi
