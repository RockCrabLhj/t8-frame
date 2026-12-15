// 프레임 데이터 읽기·검색·디스코드 메시지 만들기 (사이트의 검색 규칙을 그대로 따른다)
import './shim.js';
import '../../ko.js';
import '../../notes-ko.js';
import {
  PATCH_VERSION, STANCE_KO, STANCE_MOTION, STANCE_ALIAS, NOT_STANCE,
  firstNum, startNum, isTornado, isEngager, isWall, isFloor, isPC, isFC, isHoming, isChip,
} from './gen/site.js';
import EMOJI from './gen/emojis.json' with { type: 'json' };

const KO = globalThis.window.KO;
export const SITE = 'https://rockcrablhj.github.io/t8-frame/';

// ── 데이터: 사이트(GitHub Pages)의 data/*.json 을 읽어 10분간 메모리에 둔다 ──
const TTL = 10 * 60 * 1000;
const mem = new Map();
export function makeLoader(base = SITE, fetchFn = (...a) => fetch(...a)) {
  return async function load(path) {
    const hit = mem.get(base + path);
    if (hit && Date.now() - hit.t < TTL) return hit.v;
    const p = (async () => {
      const r = await fetchFn(base + path, { cf: { cacheTtl: 600, cacheEverything: true } });
      if (!r.ok) throw new Error(`${path}: ${r.status}`);
      return r.json();
    })();
    mem.set(base + path, { t: Date.now(), v: p });
    p.catch(() => mem.delete(base + path));
    return p;
  };
}

// ── 캐릭터 찾기 ──
const norm = s => String(s || '').toLowerCase().replace(/[\s·.\-_]+/g, '');
// 줄임말 (이름 일부로 안 잡히는 것만)
const CHAR_ALIAS = {
  'devil-jin': ['데진', 'dj', '데블진'], 'jack-8': ['잭', '잭8', 'jack'], 'armor-king': ['아킹', 'ak'], 'xiaoyu': ['샤오', '링샤오유'],
  'yoshimitsu': ['요시', 'yoshi'], 'kunimitsu': ['쿠니'], 'roger-jr': ['로저'], 'miary-zo': ['미아리', '미아리조'], 'fahkumram': ['파쿰', '파쿰람'],
  'hwoarang': ['화랑'], 'dragunov': ['드라구', '드라그'], 'heihachi': ['헤이'], 'kazuya': ['카즈'], 'claudio': ['클라'], 'azucena': ['아주'],
  'bryan': ['브라'], 'leroy': ['리로'], 'lili': ['릴리'], 'lee': ['리차오랑', '차오랑'], 'law': ['마샬로우'], 'paul': ['폴피닉스'],
};
export function findChar(chars, q) {
  const n = norm(q);
  if (!n) return null;
  const keys = c => [c.id, c.en, c.ko, ...(CHAR_ALIAS[c.id] || [])].map(norm);
  return chars.find(c => keys(c).includes(n))
    || chars.find(c => keys(c).some(k => k.startsWith(n)))
    || chars.find(c => keys(c).some(k => k.includes(n)))
    || null;
}
export function charChoices(chars, q) {
  const n = norm(q);
  const list = !n ? chars : chars.filter(c => [c.id, c.en, c.ko, ...(CHAR_ALIAS[c.id] || [])].some(k => norm(k).includes(n)));
  return list.slice(0, 25).map(c => ({ name: `${c.ko} (${c.en})`, value: c.id }));
}

// ── 한 캐릭터의 기술 목록 (사이트 loadChar 와 같은 손질) ──
export async function loadMoves(load, id) {
  const [data, nicks, names] = await Promise.all([load(`data/${id}.json`), load('data/nicknames.json'), load('data/names_ko.json')]);
  if (data._ready) return data;
  const nk = nicks[id] || {}, kn = names[id] || {};
  for (const m of data) {
    for (const k in m) m[k] = Array.isArray(m[k]) ? m[k].map(KO.unent) : typeof m[k] === 'string' ? KO.unent(m[k]) : m[k];
    m.nick = nk[m.id] || []; m.en = m.name; m.name = kn[m.id] || m.name;
  }
  // 자세 이름(딥 다이브, 플라밍고 …)으로도 그 자세 기술이 나오게 (사이트 stanceFilters 와 같음)
  const names_ = STANCE_KO[id] || {}, seen = new Set();
  for (const m of data) {
    const s = m.sec;
    if (seen.has(s) || NOT_STANCE.test(s)) continue;
    seen.add(s);
    const mm = s.match(/^([A-Z]{2,4}(?: or [A-Z]{2,4})?)(?: \((.*)\))?$/);
    const codes = mm ? mm[1].split(' or ') : [];
    const code = codes[codes.length - 1] || s;
    if (codes.some(c => (STANCE_MOTION[id] || {})[c])) continue;
    const re = codes.length ? new RegExp('(^|[.,])(' + codes.join('|') + ')\\.') : null;
    const words = [names_[code] || '', ...((STANCE_ALIAS[id] || {})[code] || [])].filter(Boolean).map(w => w.replace(/\s+/g, '').toLowerCase());
    for (const mv of data) if (mv.sec === s || (re && re.test(mv.cmd))) mv.stw = (mv.stw || []).concat(words);
  }
  Object.defineProperty(data, '_ready', { value: true });
  return data;
}

// ── 기술 검색: 한국식 커맨드(3LK, 일어서며RP, 66_RP …) → 은어 → 기술명 ──
// 커맨드는 한국식 표기로만 찾는다 (df+1 같은 원문 표기는 검색하지 않음)
export function searchMoves(id, moves, q) {
  KO.setStances(STANCE_KO[id], STANCE_MOTION[id]);
  const raw = String(q || '').trim();
  const exact = moves.find(m => m.id === raw);
  if (exact) return [exact];
  const n = raw.toLowerCase().replace(/\s+/g, '');
  if (!n) return [];
  const kq = KO.query(n);
  const full = kq && new RegExp(kq.re.source + '$');
  const nickEq = m => m.nick.some(x => norm(x) === norm(n));
  const nickIn = m => m.nick.some(x => norm(x).includes(n));
  const nameEq = m => norm(m.name) === norm(n);
  const byName = m => nickIn(m) || (m.stw || []).some(w => w.includes(n)) || norm(m.name).includes(n) || norm(m.en).includes(n) || (m.alt || '').toLowerCase().includes(n);
  const rank = m => {
    let r = 0;
    if (kq) {
      const keys = m._k || (m._k = KO.moveKeys(m.cmd));
      const s = KO.match(m.cmd, kq, keys);
      if (s === 2 && keys.some(k => (kq.pre ? k.pre[0] === kq.pre : !k.pre.length) && full.test(k.key))) r = 6;   // 커맨드가 똑같음
      else if (s === 2) r = 4;
      else if (s === 1) r = 2;
    }
    if (nickEq(m) || nameEq(m)) r = Math.max(r, 5);
    else if (byName(m)) r = Math.max(r, kq ? 1 : 3);
    return r;
  };
  return moves.map((m, i) => [m, i, rank(m)]).filter(x => x[2]).sort((a, b) => b[2] - a[2] || a[1] - b[1]).map(x => x[0]);
}

export function moveChoices(id, moves, q) {
  KO.setStances(STANCE_KO[id], STANCE_MOTION[id]);
  const list = String(q || '').trim() ? searchMoves(id, moves, q) : moves;
  return list.slice(0, 25).map(m => ({ name: cut(`${cmdText(m.cmd)} · ${m.name}`, 100), value: m.id }));
}

// ── 커맨드 표기: 사이트 아이콘(img/cmd)을 디스코드 앱 이모지로, 없으면 글자로 ──
// KO.cmdHTML 이 만든 아이콘 HTML 을 그대로 읽어 바꾼다 (사이트와 같은 해석을 보장)
const ARROW = { 1: '↙', 2: '↓', 3: '↘', 4: '←', 6: '→', 7: '↖', 8: '↑', 9: '↗' };
function cmdParts(cmd) {
  const html = KO.cmdHTML(cmd), out = [];
  let seq = 0;   // 1~2 처럼 이어 누르는 묶음(kseq) 안에서는 아이콘 사이에 ~ 를 넣는다
  for (const m of html.matchAll(/<img[^>]*src="img\/cmd\/([a-z]\d*)\.png"[^>]*alt="([^"]*)"|<span class="(k[a-z]+)"[^>]*>([^<]*)(<\/span>)?|<\/span>/g)) {
    if (m[1]) { if (seq > 1) out.push({ text: '~', cls: 'kc' }); if (seq) seq++; out.push({ icon: m[1], alt: m[2] }); }
    else if (m[3] === 'kseq') seq = 1;
    else if (m[3]) out.push({ text: KO.unent(m[4]), cls: m[3] });
    else seq = 0;
  }
  return out;
}
const iconText = ({ icon, alt }) => icon === 'n' ? 'N' : icon[0] === 'c' ? alt : ARROW[icon.slice(1)] + (icon[0] === 'b' ? '꾹' : '');
// 글자만 (선택 메뉴·자동완성처럼 이모지를 못 쓰는 곳): ↓↘→RP, 일어서며 LP+RP
export function cmdText(cmd) {
  return cmdParts(cmd).map(p => p.icon ? iconText(p) : p.cls === 'kj' ? ` ${p.text} ` : p.cls === 'kt' || p.cls === 'kst' ? p.text + ' ' : p.text)
    .join('').replace(/\s+/g, ' ').trim();
}
// 이모지 아이콘 (메시지 본문·설명에서만 보인다)
export function cmdEmoji(cmd) {
  if (!EMOJI.w3) return cmdText(cmd);
  return cmdParts(cmd).map(p => p.icon ? (EMOJI[p.icon] ? `<:t8${p.icon}:${EMOJI[p.icon]}>` : iconText(p)) : p.cls === 'kc' ? p.text : ` ${p.text} `)
    .join('').replace(/\s+/g, ' ').trim();
}

// ── 디스코드 메시지 ──
const cut = (s, n) => (s = String(s ?? ''), s.length > n ? s.slice(0, n - 1) + '…' : s);
function frameText(v) {
  if (!v) return '–';
  return String(v);
}
function color(m) {
  const b = firstNum(m.blk);
  if (b == null) return 0x6b7280;
  if (b > 0) return 0x22c55e;      // 가드 시 이득
  if (b >= -9) return 0x3b82f6;    // 확정 반격 없음
  if (b >= -14) return 0xf59e0b;   // 빠른 기술로 반격
  return 0xef4444;                 // 크게 불리 (뜨는 반격)
}
function props(m) {
  return [
    [isHoming, '호밍'], [isPC, '파워크래시'], [isTornado, '토네이도'], [isWall, '벽꽝'], [isFloor, '바닥 파괴'],
    [isEngager, '히트 인게이저'], [isFC, '강제 앉기'], [isChip, '회복 가능 데미지만 줌'],
  ].filter(([f]) => { try { return f(m); } catch { return false; } }).map(x => x[1]);
}
const WAVU = p => 'https://wavu.wiki/w/images/' + p.split('/').map((x, i) => i < 2 ? x : encodeURIComponent(x)).join('/');
export function videoURL(v) {
  if (!v) return '';
  if (v.w) return WAVU(v.w);
  if (v.y) { const [yid, s] = v.y.split(','); return `https://www.youtube.com/watch?v=${yid}&t=${s}s`; }
  return '';
}

// 기술 카드 한 장. others = 같은 검색어의 다른 후보 (선택 메뉴로 보여 준다)
export function moveMessage(ch, m, video, others = []) {
  KO.setStances(STANCE_KO[ch.id], STANCE_MOTION[ch.id]);
  const fields = [
    ['판정', KO.lv(m.lv)], ['데미지', m.dmg], ['발생', m.st],
    ['가드 시', frameText(m.blk)], ['히트 시', frameText(m.hit)], ['카운터 히트', m.ch],
  ].filter(([, v]) => v).map(([name, value]) => ({ name, value: cut(value, 1024), inline: true }));
  const crush = KO.crush(m.crush);
  if (crush) fields.push({ name: '회피 판정', value: cut(crush, 1024), inline: true });
  const p = props(m);
  if (p.length) fields.push({ name: '속성', value: p.join(' · '), inline: true });
  if (m.nick.length) fields.push({ name: '은어', value: cut(m.nick.join(', '), 1024), inline: false });
  if (m.notes.length) {
    let txt = '';
    for (const n of m.notes) {
      const line = (n.startsWith('  ') ? '　◦ ' : '• ') + KO.note(n.trim()) + '\n';
      if (txt.length + line.length > 1000) { txt += '…'; break; }
      txt += line;
    }
    fields.push({ name: '비고', value: txt.trim(), inline: false });
  }
  // 커맨드 아이콘은 설명 첫 줄에 (디스코드는 제목에 이모지를 못 그린다)
  const desc = [`## ${cmdEmoji(m.cmd)}`, m.en && m.en !== m.name ? m.en : '', m.alt ? `다른 입력: ${cmdEmoji(m.alt)}` : ''].filter(Boolean).join('\n');
  const embed = {
    author: { name: `${ch.ko} · ${ch.en}`, url: SITE + '#' + ch.id },
    title: cut(m.name || cmdText(m.cmd), 256),
    url: SITE + '#' + ch.id,
    description: cut(desc, 4000),
    color: color(m),
    fields,
    footer: { text: `철권8 프레임표 · VER ${PATCH_VERSION} · 데이터 tekkendocs.com / Wavu Wiki` },
  };
  const components = [];
  const alts = others.filter(o => o.id !== m.id).slice(0, 24);
  if (alts.length) components.push({
    type: 1, components: [{
      type: 3, custom_id: 'mv:' + ch.id, placeholder: `다른 후보 ${alts.length}개`,
      options: [m, ...alts].map(o => ({ label: cut(cmdText(o.cmd), 100), description: cut(o.name, 100) || undefined, value: o.id, default: o.id === m.id })),
    }],
  });
  const vurl = videoURL(video);
  components.push({ type: 1, components: [
    ...(vurl ? [{ type: 2, style: 5, label: video.w ? '영상' : '유튜브 영상', url: vurl }] : []),
    { type: 2, style: 5, label: '프레임표에서 보기', url: SITE + '#' + ch.id },
  ] });
  // 영상 주소를 본문에 두면 디스코드가 바로 재생 창을 붙인다 (Wavu mp4 만. 유튜브는 버튼으로만)
  return { content: video?.w ? vurl : '', embeds: [embed], components, allowed_mentions: { parse: [] } };
}

export const errorMessage = text => ({ content: text, embeds: [], components: [], flags: 64, allowed_mentions: { parse: [] } });

// 슬래시 명령 하나를 처리해 메시지를 돌려준다
export async function answer(load, charQ, moveQ) {
  const chars = await load('data/characters.json');
  const ch = findChar(chars, charQ);
  if (!ch) return errorMessage(`'${cut(charQ, 40)}' 캐릭터를 찾지 못했습니다. 예: 폴, 화랑, 데빌 진`);
  const moves = await loadMoves(load, ch.id);
  const found = searchMoves(ch.id, moves, moveQ);
  if (!found.length) return errorMessage(`${ch.ko}에게서 '${cut(moveQ, 40)}' 기술을 찾지 못했습니다. 한국식 커맨드(3LK, 일어서며RP, 66_RP), 은어, 기술명으로 찾아 보세요.`);
  const videos = await load('data/videos.json').catch(() => ({}));
  return moveMessage(ch, found[0], (videos[ch.id] || {})[found[0].id], found);
}

// 선택 메뉴에서 다른 후보를 골랐을 때
export async function answerPick(load, charId, moveId, optionIds) {
  const chars = await load('data/characters.json');
  const ch = chars.find(c => c.id === charId);
  if (!ch) return errorMessage('캐릭터를 찾지 못했습니다.');
  const moves = await loadMoves(load, ch.id);
  const m = moves.find(x => x.id === moveId);
  if (!m) return errorMessage('기술을 찾지 못했습니다. 데이터가 바뀌었을 수 있어요. 다시 검색해 주세요.');
  const others = optionIds.map(i => moves.find(x => x.id === i)).filter(Boolean);
  const videos = await load('data/videos.json').catch(() => ({}));
  return moveMessage(ch, m, (videos[ch.id] || {})[m.id], others);
}
