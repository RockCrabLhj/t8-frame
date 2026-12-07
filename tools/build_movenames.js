// 나무위키 한글 기술명을 data/names_ko.json 으로 만든다.
// 실행: node tools/build_movenames.js
// 입력: tools/movenames/namu_raw.json  ([캐릭터id, "기술명 (커맨드)", 영문판 이름] 목록, 나무위키 문서에서 수집)
//       tools/movenames/overrides.txt   (@캐릭터 / id:기술ID = 한글명, 자동 매칭을 고치거나 더할 때)
// 출력: data/names_ko.json  { 캐릭터id: { 기술ID: 한글명 } }
const fs = require('fs'), path = require('path');
global.window = {};
require(path.join(__dirname, '..', 'ko.js'));
const KO = window.KO;
const ROOT = path.join(__dirname, '..'), DIR = path.join(__dirname, 'movenames');
const raw = JSON.parse(fs.readFileSync(path.join(DIR, 'namu_raw.json'), 'utf8'));
const chars = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'characters.json'), 'utf8')).map(c => c.id);
const load = c => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', c + '.json'), 'utf8'));
const ok = m => !m.id.includes(':') && !/[A-Za-z]{4,}|\s/.test(m.cmd);
const alts = m => String(m.alt || '').split('\n').map(s => s.replace(/^\*\s*/, '').trim()).filter(Boolean);

// 나무위키 커맨드 표기 → { stance(나무 자세 이름 또는 null), pre(공용 접두), q(한국식 커맨드) }
const GENERIC = [
  [/^(기상\s*|일어서며\s*|일어나며\s*)/, 'ws'], [/^(앉아서?\s*|앉은 ?자세(에서)?\s*)/, 'fc'], [/^(히트 ?상태(에서|중)?\s*|히트 ?중\s*)/, 'h'],
  [/^(레이지 ?상태(에서|중)?\s*|레이지 ?중\s*)/, 'r'], [/^(뒤돌아서?\s*|뒤돈 ?(상태|자세)?\s*(에서|중)\s*|뒤 ?(자세|상태)?\s*중\s*|뒤돌기 ?중\s*)/, 'bt'], [/^(횡이동 ?중\s*|횡보 ?중\s*)/, 'ss'],
];
function parseCmd(s) {
  s = s.replace(/\s*(로|으로)\s.*$/, '').replace(/[,.]\s*$/, '').trim();
  let stance = null, pre = [];
  for (let guard = 0; guard < 3; guard++) {
    let hit = false;
    for (const [re, p] of GENERIC) { const m = s.match(re); if (m) { pre.push(p); s = s.slice(m[0].length); hit = true; break; } }
    if (hit) continue;
    const m = s.match(/^(.{1,20}?)\s*(자세\s*)?중\s+(?=[\d\[\(LRAW]|n\b)/i);
    if (m && !stance) { stance = m[1].replace(/\s*자세$/, '').trim(); s = s.slice(m[0].length); continue; }
    break;
  }
  s = s.replace(/홀드|유지|꾹/g, '_');
  if (!/^[\s\dnLRPKAWl+~\[\]_*]+$/i.test(s)) return null;
  const kq = KO.query(s.replace(/\s+/g, ''));
  if (!kq || kq.pre) return null;
  return { stance, pre, re: new RegExp(kq.re.source + '$') };
}
// 자동으로 정해지면 틀리는 자세 (null = 쓰지 않음)
const STANCE_FIX = {
  steve: { '더킹': 'dck', '롱 더킹': null, '스웨이': 'swy', 'WL': 'lwv', 'WR': 'rwv', '일어나는': null, '달리는': null },
  anna: { 'PT': null, '장악': null, '달리는': null },
  yoshimitsu: { '누워 다운': null, '무상': 'med', '독 모으기': null, '지뢰맹마': null, '상대 다운': null },
  claudio: { '달리는': null, '횡 이동': 'ss' },
  heihachi: { '풍신 스텝': null, '풍신스텝': null, '나락쓸기': null },
  lee: { '스웨이': null }, 'roger-jr': {},
  azucena: { '테이크다운': null, '레이지': 'r' },
  kuma: { '상대의 하단 공격에 헌팅': null, '테러블 클러': null },
  'armor-king': { '브레인 버스터': null, '캐치': null },
  king: { '팔꺾어 십자 굳히기': null, '무릎 십자 굳히기': null, '더블 아킬레스건 굳히기': null, '재규어 스텝': null },
  alisa: { '히트 발동': null, '리부트': null },
};
const cleanName = n => (/[가-힣]/.test(n) ? n.replace(/(\s+[A-Za-z][A-Za-z'’\s-]*)+$/, '') : n).replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').replace(/[✅★☆※◆●■～〜]/g, '').replace(/^[\s,.;·\-–—]+|[\s,.;·\-–—]+$/g, '').replace(/^\s*\d+단 콤보.*$/, '').replace(/^(레이지 아츠|히트 스매시|히트 버스트)\s*:\s*/, '').replace(/\s+/g, ' ').trim();

// 팬더: 나무위키 팬더 문서엔 기술 목록이 없고 쿠마와 기술이 같다고 적혀 있어 쿠마 목록을 쓴다
for (const r of raw.filter(r => r[0] === 'kuma')) raw.push(['panda', r[1], r[2]]);
const out = {}, report = [];
for (const c of chars) {
  const lines = raw.filter(r => r[0] === c);
  if (!lines.length) continue;
  const moves = load(c).filter(ok);
  const keyed = moves.map(m => ({ m, keys: [m.cmd, ...alts(m)].flatMap(x => KO.moveKeys(x)) }));
  // 1) 이름·커맨드 쌍 뽑기
  const pairs = [];
  const push = (name, cmds, line) => {
    name = cleanName(name);
    if (!name || name.length > 40 || /[:：]/.test(name)) return;
    let lead = '';
    cmds.split(/\s+or\s+|,\s*|\s*\/\s*|\s+또는\s+/).forEach((alt, i) => {
      alt = alt.trim();
      const lm = alt.match(/^(.*?)(?=(?:[1-9n]|LP|RP|LK|RK|AP|AK|AL|AR|\[)[\s\dLRAPK+~\[\]_n]*$)/);
      if (i === 0) lead = lm ? lm[1] : '';
      else if (lm && !lm[1] && lead) alt = lead + alt;   // 'X 중 LP or RP' → 두 번째도 X 중
      const p = parseCmd(alt); if (p) pairs.push({ name, ...p, src: line });
    });
  };
  let prevName = null;
  for (const [, line0] of lines) {
    const line = line0.replace(/[✅★☆]/g, '').trim();
    let m;
    // 표 형식: 기술명 (읽는 법) 다음 줄 '커맨드판정…모션<커맨드><판정>…'
    if ((m = line.match(/^커맨드판정.*?모션(?:기타)?(.+?)(?:특중|특상|가불|상|중|하)\d/)) && prevName) { push(prevName, m[1], line); continue; }
    // 이름() : 커맨드
    if ((m = line.match(/^([^():]+?)\s*\([^()]*\)\s*:\s*([^<…]+)/))) { push(m[1], m[2].trim(), line); continue; }
    // 커맨드 (이름, 읽는 법)
    if ((m = line.match(/^((?:[\d\[\]]|LP|RP|LK|RK|AP|AK|AL|AR)[^()]*?)\s*\(([^(),]+)/)) && parseCmd(m[1].trim())) {
      const nm = m[2].split('/').pop(); push(nm, m[1].trim(), line); continue;
    }
    const tm = line.match(/^([^()<>]+?)\s*\(([^()]*)\)/);
    prevName = tm && !/[\dLR][PK]/.test(tm[2]) ? tm[1] : null;
    for (const mt of line.matchAll(/([^()\/<>]+?)\s*\(([^()]*)\)/g)) push(mt[1], mt[2], line);
  }
  // 2) 나무 자세 이름 → 원문 자세 접두를 데이터로 정한다 (가장 많이 맞는 접두)
  const prefixes = [...new Set(keyed.flatMap(k => k.keys.map(v => v.pre.join('.'))).filter(Boolean))];
  const smap = {};
  for (const st of new Set(pairs.filter(p => p.stance).map(p => p.stance))) {
    const fix = (STANCE_FIX[c] || {}); if (st in fix) { if (fix[st]) smap[st] = fix[st]; continue; }
    let best = null, bestN = 0, tie = false;
    const ps = pairs.filter(p => p.stance === st);
    for (const P of prefixes) {
      const n = ps.filter(p => keyed.some(k => k.keys.some(v => v.pre.join('.') === [...p.pre, P].join('.') && p.re.test(v.key)))).length;
      if (n > bestN) { best = P; bestN = n; tie = false; } else if (n && n === bestN) tie = true;
    }
    if (best && !tie && bestN >= 2 && bestN >= ps.length * 0.4) smap[st] = best;
    if (process.env.DBG) console.log(c, st, best, bestN + "/" + ps.length);
  }
  // 3) 매칭: 같은 기술은 먼저 나온 나무 항목을 쓴다
  const names = {};
  for (const p of pairs) {
    if (p.stance && !smap[p.stance]) continue;
    const P = [...p.pre, ...(p.stance ? [smap[p.stance]] : [])].join('.');
    for (const k of keyed) if (!names[k.m.id] && k.keys.some(v => v.pre.join('.') === P && p.re.test(v.key))) names[k.m.id] = p.name;
  }
  out[c] = names;
  report.push(`${c}: ${Object.keys(names).length}/${moves.length}  자세 ${JSON.stringify(smap)}`);
}
// 4) 직접 고친 이름
const ov = path.join(DIR, 'overrides.txt');
if (fs.existsSync(ov)) {
  let char = null;
  for (const l of fs.readFileSync(ov, 'utf8').split('\n').map(s => s.trim())) {
    if (!l || l.startsWith('#')) continue;
    const cm = l.match(/^@(\S+)/); if (cm) { char = cm[1]; continue; }
    const m = l.match(/^id:(.+?)\s*=\s*(.*)$/); if (!m) continue;
    const o = out[char] || (out[char] = {});
    for (const id of m[1].split('|').map(s => s.trim())) { if (m[2]) o[id] = m[2]; else delete o[id]; }
  }
}
fs.writeFileSync(path.join(ROOT, 'data', 'names_ko.json'), JSON.stringify(out));
console.log(report.join('\n'));
console.log(`data/names_ko.json: ${Object.keys(out).length}명, 기술 ${Object.values(out).reduce((a, o) => a + Object.keys(o).length, 0)}개`);
