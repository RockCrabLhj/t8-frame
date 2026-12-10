// 은어(커뮤니티 별칭) 목록 tools/nicknames/*.txt 를 data/nicknames.json 으로 만든다.
// 실행: node tools/build_nicknames.js
//
// txt 형식 (한 줄에 하나):
//   @캐릭터id                    예) @hwoarang  (data/ 안의 파일 이름)
//   한국식커맨드 = 은어, 은어2    예) 3RK = 미클
//   [자세] 한국식커맨드 = 은어    예) [rff] RP RK = 투포   (자세 약칭은 원문 커맨드 앞부분, 소문자)
//   id:기술ID = 은어              커맨드로 하나로 안 좁혀질 때 기술 ID를 직접 적는다
//   # 로 시작하는 줄은 메모
// 출처: 나무위키 각 캐릭터 '기술' 문서와 기술 문서(풍신권, 나락쓸기, 섬광열권 등)
const fs = require('fs'), path = require('path');
global.window = {};
require(path.join(__dirname, '..', 'ko.js'));
const KO = window.KO;
const ROOT = path.join(__dirname, '..'), SRC = path.join(__dirname, 'nicknames');
const cache = {};
const load = c => cache[c] || (cache[c] = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', c + '.json'), 'utf8')));
const out = {};
const add = (c, id, names) => { const o = out[c] || (out[c] = {}); o[id] = [...new Set([...(o[id] || []), ...names])]; };
let problems = 0;

// 모든 캐릭터에 공통으로 쓰는 이름 (기술 영문명 기준)
const COMMON = { 'Crouch Jab': ['짠손'], 'Crouch Straight': ['오른짠손'], 'Crouch Spin Kick': ['왼짠발'], 'Crouch Shin Kick': ['짠발'], 'Toe Smash': ['기상킥'] };
const chars = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'characters.json'), 'utf8'));
for (const ch of chars) for (const m of load(ch.id)) if (COMMON[m.name]) add(ch.id, m.id, COMMON[m.name]);
// 기상 띄우기(콤보 시동): 일어서며 나가는 기술 중 노멀 히트 +25a 이상 → 기상어퍼, 기어
// WS_SKIP: 사용자가 빼 달라고 한 기술 (카즈야 더퍼·마신권 등)
const WS_SKIP = new Set(['Kazuya-ws1,2', 'Kazuya-ws2', 'Nina-ws4,2', 'Nina-ws3+4', 'Raven-ws3,2', 'Law-ws4,3', 'Lidia-ws3', 'Bryan-ws2', 'Armor King-ws3,1', 'Jack-8-ws1+2']);
for (const ch of chars) for (const m of load(ch.id)) {
  const h = String(m.hit || '').match(/^\+(\d+)a/);
  if (/^ws/.test(m.cmd) && !/[.~]/.test(m.cmd) && h && +h[1] >= 25 && !WS_SKIP.has(m.id)) add(ch.id, m.id, ['기상어퍼', '기어']);
}

const ok = m => !m.id.includes(':') && !/[A-Za-z]{4,}|\s/.test(m.cmd);
const alts = m => String(m.alt || '').split('\n').map(s => s.replace(/^\*\s*/, '').trim()).filter(Boolean);
for (const file of fs.readdirSync(SRC).filter(f => f.endsWith('.txt')).sort()) {
  let char = null, moves = null;
  for (const raw of fs.readFileSync(path.join(SRC, file), 'utf8').split('\n')) {
    const l = raw.trim();
    if (!l || l.startsWith('#')) continue;
    const cm = l.match(/^@(\S+)/);
    if (cm) { char = cm[1]; moves = load(char); continue; }
    const eq = l.indexOf('=');
    const lhs = l.slice(0, eq).trim(), names = l.slice(eq + 1).split(',').map(s => s.trim()).filter(Boolean);
    let ids = [];
    if (lhs.startsWith('id:')) ids = lhs.slice(3).split('|').map(s => s.trim());
    else for (const alt of lhs.split('|')) {
      let a = alt.trim(), pre = null;
      const pm = a.match(/^\[([^\]]+)\]\s*(.*)$/); if (pm) { pre = pm[1].toLowerCase(); a = pm[2]; }
      const kq = KO.query(a.replace(/\s+/g, ''));
      if (!kq) { console.error(`${file}: 커맨드를 읽지 못함 → ${l}`); problems++; continue; }
      const re = new RegExp(kq.re.source + '$'), P = (pre ? pre.split('.') : (kq.pre ? [kq.pre] : [])).join('.');
      const hit = cs => cs.flatMap(c => KO.moveKeys(c)).some(k => k.pre.join('.') === P && re.test(k.key));
      let f = moves.filter(m => ok(m) && hit([m.cmd]));
      if (!f.length) f = moves.filter(m => ok(m) && hit(alts(m)));
      ids.push(...f.map(m => m.id));
    }
    ids = [...new Set(ids)].filter(id => moves.some(m => m.id === id));
    if (!ids.length) { console.error(`${file}: 맞는 기술 없음 → ${l}`); problems++; continue; }
    for (const id of ids) add(char, id, names);
  }
}
const sorted = Object.fromEntries(Object.keys(out).sort().map(k => [k, out[k]]));
fs.writeFileSync(path.join(ROOT, 'data', 'nicknames.json'), JSON.stringify(sorted));
const n = Object.values(out).reduce((a, o) => a + Object.keys(o).length, 0);
console.log(`data/nicknames.json: ${Object.keys(out).length}명, 기술 ${n}개` + (problems ? `, 확인 필요 ${problems}줄` : ''));
process.exitCode = problems ? 1 : 0;
