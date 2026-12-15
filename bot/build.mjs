// 사이트(index.html)에 있는 자세 이름·속성 판별·패치 버전을 봇에서도 그대로 쓰도록 뽑아 온다.
// wrangler deploy 때 자동으로 실행된다 (wrangler.toml 의 [build]). 결과: src/gen/site.js
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = p => fileURLToPath(new URL(p, import.meta.url));
const html = readFileSync(here('../index.html'), 'utf8');

// `const NAME = {` 부터 같은 들여쓰기의 `};` 까지 통째로
function block(name) {
  const start = html.indexOf(`const ${name} = {`);
  if (start < 0) throw new Error(`index.html 에서 ${name} 를 찾지 못했습니다`);
  const end = html.indexOf('\n};', start);
  return html.slice(start, end + 3);
}
// `const NAME = ...;` 한 줄
function line(name) {
  const m = html.match(new RegExp(`^const ${name} = .*$`, 'm'));
  if (!m) throw new Error(`index.html 에서 ${name} 를 찾지 못했습니다`);
  return m[0];
}

const out = [
  '// 자동 생성 파일 (bot/build.mjs). 직접 고치지 말고 index.html 을 고친 뒤 다시 만든다.',
  line('PATCH_VERSION'),
  block('STANCE_KO'),
  block('STANCE_MOTION'),
  block('STANCE_ALIAS'),
  line('NOT_STANCE'),
  ...['firstNum', 'startNum', 'has', 'isTornado', 'isEngager', 'isWall', 'isFloor', 'isPC', 'isFC', 'isHoming', 'isChip'].map(line),
  'export { PATCH_VERSION, STANCE_KO, STANCE_MOTION, STANCE_ALIAS, NOT_STANCE, firstNum, startNum, isTornado, isEngager, isWall, isFloor, isPC, isFC, isHoming, isChip };',
  '',
].join('\n');

mkdirSync(here('./src/gen'), { recursive: true });
writeFileSync(here('./src/gen/site.js'), out);
// 커맨드 아이콘 이모지 번호표. register.mjs 가 디스코드에 올리고 채운다. 없으면 글자 표기로 대신한다
if (!existsSync(here('./src/gen/emojis.json'))) writeFileSync(here('./src/gen/emojis.json'), '{}\n');
console.log('src/gen/site.js 생성 완료');
