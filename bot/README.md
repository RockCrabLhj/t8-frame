# 철권8 프레임 디스코드 봇

디스코드에서 `/프레임` 명령으로 기술 프레임을 찾아 주는 봇입니다. 프레임표 사이트와 같은 데이터·검색 규칙을 씁니다.

```
/프레임 캐릭터:폴 기술:붕권
/프레임 캐릭터:화랑 기술:초스카이
/프레임 캐릭터:카즈야 기술:3LK
/프레임 캐릭터:데빌 진 기술:일어서며RP
```

- **기술 찾기**: 한국식 커맨드(`3LK`, `66_RP`, `일어서며RP`, `3원투`), 은어(`붕권`, `초스카이`), 한글·영문 기술명, 자세 이름(`딥다이브`, `잠복`). `df+1` 같은 원문 표기로는 찾지 않습니다.
- **자동완성**: 캐릭터와 기술 칸에 글자를 넣으면 후보가 뜹니다. 고르면 바로 그 기술이 나옵니다.
- **카드 내용**: 커맨드 아이콘(사이트와 같은 그림), 한글 기술명, 판정, 데미지, 발생, 가드·히트·카운터 프레임(a/d/c 접미 그대로), 회피 판정, 속성(호밍·파워크래시·토네이도·벽꽝 등), 은어, 비고. 색 띠는 가드 시 프레임(초록 이득, 파랑 -9까지, 주황 -10~-14, 빨강 -15 이하).
- **영상**: Wavu Wiki 영상이 있으면 메시지에 바로 재생 창이 붙습니다. 유튜브만 있는 기술은 "유튜브 영상" 버튼으로 엽니다.
- **다른 후보**: 검색어에 맞는 기술이 여러 개면 카드 아래 메뉴에서 골라 바꿀 수 있습니다.

봇은 서버 없이 **Cloudflare Workers 무료 플랜**에서 돌아갑니다(하루 10만 요청까지 무료). 디스코드가 명령을 보낼 때만 잠깐 실행되므로 켜 둘 컴퓨터가 필요 없습니다. 데이터는 사이트(`https://rockcrablhj.github.io/t8-frame/data/`)에서 읽어 오므로, 사이트 데이터가 바뀌면 봇도 10분 안에 따라 바뀝니다.

## 처음 한 번 설정하기 (약 15분)

비밀 값(토큰·키)은 채팅에 붙여 넣지 말고 아래 3단계의 GitHub Secrets 에만 넣어 주세요.

### 1. 디스코드 앱 만들기

1. https://discord.com/developers/applications 에서 **New Application** → 이름(예: `철권8 프레임`) → 만들기.
2. **General Information** 화면에서 **Application ID** 와 **Public Key** 를 복사해 둡니다.
3. 왼쪽 **Bot** 메뉴 → **Reset Token** → 나온 토큰을 복사해 둡니다. (Privileged Gateway Intents 는 켤 필요 없습니다.)

### 2. Cloudflare 준비

1. https://dash.cloudflare.com/sign-up 에서 무료 계정을 만듭니다.
2. 왼쪽 메뉴 **Workers & Pages** 를 한 번 열어 `workers.dev` 하위 도메인을 정합니다(처음 들어가면 물어봅니다).
3. 대시보드 오른쪽(또는 Workers & Pages 화면)의 **Account ID** 를 복사해 둡니다.
4. 오른쪽 위 프로필 → **My Profile** → **API Tokens** → **Create Token** → **Edit Cloudflare Workers** 템플릿 → Account Resources 에 내 계정 선택, Zone Resources 는 All zones → **Continue to summary** → **Create Token** → 토큰을 복사해 둡니다.

### 3. GitHub 저장소에 Secrets 넣기

https://github.com/RockCrabLhj/t8-frame/settings/secrets/actions → **New repository secret** 으로 다섯 개를 넣습니다.

| 이름 | 값 |
| --- | --- |
| `DISCORD_APP_ID` | 1-2의 Application ID |
| `DISCORD_PUBLIC_KEY` | 1-2의 Public Key |
| `DISCORD_BOT_TOKEN` | 1-3의 봇 토큰 |
| `CLOUDFLARE_ACCOUNT_ID` | 2-3의 Account ID |
| `CLOUDFLARE_API_TOKEN` | 2-4의 API 토큰 |

### 4. 배포하기

https://github.com/RockCrabLhj/t8-frame/actions/workflows/discord-bot.yml → **Run workflow**. 1~2분 뒤 초록 체크가 뜨면 실행 결과 요약(Summary)에 봇 주소(`https://t8-frame-bot.<하위도메인>.workers.dev`)가 나옵니다.

이때 `/프레임` 명령 등록과 커맨드 아이콘 이모지 업로드도 같이 됩니다.

### 5. 디스코드에 봇 주소 연결

디스코드 개발자 포털 → **General Information** → **Interactions Endpoint URL** 에 4단계 주소를 넣고 **Save Changes**. 저장이 되면 연결 성공입니다(디스코드가 봇에게 확인 신호를 보내 봅니다).

### 6. 서버에 추가

개발자 포털 → **Installation** → Install Link 를 **Discord Provided Link** 로 두고, Default Install Settings 의 Guild Install 과 User Install scope 에 `applications.commands` 만 넣습니다(봇 권한은 필요 없습니다). 위에 나온 링크를 열면:

- **서버에 추가**: 그 서버의 누구나 `/프레임` 사용
- **내 앱에 추가**: 내 계정에 붙어서 어느 서버·DM 에서든 내가 `/프레임` 사용

## 고치고 다시 배포하기

`main` 에 `bot/`, `index.html`, `ko.js`, `notes-ko.js`, `img/cmd/` 가 바뀌면 GitHub Actions 가 자동으로 시험 → 명령 등록 → 배포합니다. 자세 이름(`STANCE_KO` 등)·속성 판별·패치 버전은 `index.html` 에서 그대로 뽑아 쓰므로(`bot/build.mjs`) 사이트만 고치면 봇도 같이 바뀝니다.

로컬 시험:

```sh
cd bot
npm install
npm test        # 저장소의 data/*.json 으로 모든 기술 카드를 만들어 본다
```

## 파일

- `src/index.js` — Worker 입구. 디스코드 서명 확인, 명령·자동완성·후보 메뉴 처리. 2.5초 안에 답이 안 나오면 먼저 "생각 중"으로 답하고 나중에 고친다.
- `src/frames.js` — 데이터 읽기, 캐릭터·기술 검색(사이트의 `ko.js` 를 그대로 씀), 카드 만들기.
- `build.mjs` — `index.html` 에서 자세 이름·속성 판별·패치 버전을 뽑아 `src/gen/site.js` 로.
- `register.mjs` — `/프레임` 명령 등록, `img/cmd` 아이콘을 앱 이모지로 올리고 번호표를 `src/gen/emojis.json` 에 적음.
- `test/test.mjs` — 서명·검색·자동완성·후보 메뉴·디스코드 길이 한도 시험.
