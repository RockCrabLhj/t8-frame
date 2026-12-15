// 디스코드에 /프레임 명령을 등록한다. 필요한 값: DISCORD_APP_ID, DISCORD_BOT_TOKEN (환경 변수)
// 사이트의 커맨드 아이콘(img/cmd/*.png)도 봇 전용 이모지로 올리고, 번호표를 src/gen/emojis.json 에 적는다.
// GitHub Actions(.github/workflows/discord-bot.yml)가 배포 직전에 자동으로 실행한다.
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { DISCORD_APP_ID: app, DISCORD_BOT_TOKEN: token } = process.env;
if (!app || !token) { console.error('DISCORD_APP_ID, DISCORD_BOT_TOKEN 환경 변수가 필요합니다'); process.exit(1); }

const commands = [{
  name: '프레임',   // 디스코드 언어 설정과 상관없이 모두 /프레임 으로 보이도록 한글 이름 그대로
  description: '철권8 기술 프레임 보기',
  integration_types: [0, 1],   // 서버에 추가 + 내 계정에 추가(어디서나 사용)
  contexts: [0, 1, 2],         // 서버, 봇 DM, 개인 DM·그룹
  options: [
    { type: 3, name: '캐릭터', description: '예: 폴, 화랑, 데빌 진', required: true, autocomplete: true },
    { type: 3, name: '기술', description: '한국식 커맨드(3LK, 일어서며RP, 66_RP), 은어, 기술명', required: true, autocomplete: true },
  ],
}];

const API = `https://discord.com/api/v10/applications/${app}`;
const headers = { authorization: `Bot ${token}`, 'content-type': 'application/json' };

const r = await fetch(`${API}/commands`, { method: 'PUT', headers, body: JSON.stringify(commands) });
if (!r.ok) { console.error('등록 실패', r.status, await r.text()); process.exit(1); }
console.log('명령 등록 완료:', (await r.json()).map(c => '/' + c.name).join(', '));

// 앱 이모지: 이름 t8<파일명> (t8w3, t8c4 …). 이미 있으면 그대로 둔다
const dir = fileURLToPath(new URL('../img/cmd/', import.meta.url));
const have = await fetch(`${API}/emojis`, { headers }).then(x => x.ok ? x.json() : { items: [] });
const map = Object.fromEntries((have.items || []).filter(e => e.name.startsWith('t8')).map(e => [e.name.slice(2), e.id]));
let added = 0;
for (const f of readdirSync(dir).filter(f => f.endsWith('.png'))) {
  const key = f.slice(0, -4);
  if (map[key]) continue;
  const image = 'data:image/png;base64,' + readFileSync(dir + f).toString('base64');
  const e = await fetch(`${API}/emojis`, { method: 'POST', headers, body: JSON.stringify({ name: 't8' + key, image }) });
  if (!e.ok) { console.error('이모지 올리기 실패', f, e.status, await e.text()); continue; }
  map[key] = (await e.json()).id; added++;
}
mkdirSync(fileURLToPath(new URL('./src/gen/', import.meta.url)), { recursive: true });
writeFileSync(fileURLToPath(new URL('./src/gen/emojis.json', import.meta.url)), JSON.stringify(map, null, 1) + '\n');
console.log(`커맨드 아이콘 이모지 ${Object.keys(map).length}개 (새로 올림 ${added}개)`);
