// 영어권(Wavu) 표기를 한국식 표기로 바꾸는 변환기
window.KO = (() => {
  const DIR = { f: '→', b: '←', u: '↑', d: '↓', df: '↘', db: '↙', uf: '↗', ub: '↖', n: 'N' };
  const MOTION = { qcf: '↓↘→', qcb: '↓↙←', hcf: '←↙↓↘→', hcb: '→↘↓↙←' };
  const PREFIX = {
    'H.': '히트 중 ', 'ws': '일어서며 ', 'WS.': '일어서며 ', 'FC.': '앉아서 ', 'hFC.': '앉는 중 ', 'BT.': '뒤돌아 ',
    'SS.': '횡 ', 'SSL.': '왼횡 ', 'SSR.': '오른횡 ', 'SWL.': '왼횡보 ', 'SWR.': '오른횡보 ', 'R.': '레이지 ',
    'CH.': '카운터 ', 'OTG.': '누운 상대 ', 'FUFT.': '누워서(발 앞) ', 'FUFA.': '누워서(발 뒤) ', 'FDFT.': '엎드려(발 앞) ', 'FDFA.': '엎드려(발 뒤) ',
  };
  const WORD = { Left: '왼쪽', Right: '오른쪽', Back: '뒤', back: '뒤', Throw: '잡기', throw: '잡기', wall: '벽', Wall: '벽', to: '→', Tackle: '태클', Side: '옆', side: '옆', hold: '홀드', counterhit: '카운터', High: '상단', Low: '하단', wr: '달리며 ', ss: '횡 ' };
  const TOKEN = /(qcf|qcb|hcf|hcb|QCF|QCB|HCF|HCB)(?![a-zA-Z])|(hFC\.|[A-Z][A-Za-z0-9]*\.|ws(?=[\d+(]))|(ub|uf|db|df|UB|UF|DB|DF|u|d|f|b|n|U|D|F|B|N)(?![a-zA-Z.])|(\d)|([A-Za-z]+)|(\s+)|([\s\S])/g;

  const NUM = { f: '6', b: '4', u: '8', d: '2', df: '3', db: '1', uf: '9', ub: '7', n: 'n' };
  const MOTION_N = { qcf: ['2', '3', '6'], qcb: ['2', '1', '4'], hcf: ['4', '1', '2', '3', '6'], hcb: ['6', '3', '2', '1', '4'] };
  const ARROW = Object.fromEntries(Object.entries(DIR).map(([k, v]) => [NUM[k], v]));

  // 지금 보고 있는 캐릭터의 자세 약어 → 한글 이름 (index.html 의 STANCE_KO)
  let ST = {};
  let MV = null;   // 커맨드 입력 이동(CD → f,n,d,df 등)
  const setStances = (m, mv) => {
    ST = m || {};
    const ks = Object.keys(mv || {});
    MV = ks.length ? { re: new RegExp('\\b(' + ks.join('|') + ')\\.(?=([udfbnUDFBN])?)', 'g'), map: mv } : null;
  };
  // CD.1 → f,n,d,df+1, CD.f → f,n,d,df,f (SWA. 는 모든 캐릭터에서 214)
  const motion = s => {
    s = s.replace(/\bSWA\.(?=[udfbnUDFBN])/g, 'qcb,').replace(/\bSWA\./g, 'qcb+');
    return MV ? s.replace(MV.re, (x, c, d) => MV.map[c] + (d ? ',' : '+')) : s;
  };
  // 데이터에 남은 HTML 엔티티(&#58; = 저스트 입력 ':' 등)를 글자로 되돌린다
  const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  const unent = v => { v = String(v ?? ''); for (let i = 0; i < 3 && /&(#x?[0-9a-f]+|[a-z]+);/i.test(v); i++) v = v.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (m, d, h, n) => d ? String.fromCodePoint(+d) : h ? String.fromCodePoint(parseInt(h, 16)) : NAMED[n.toLowerCase()] ?? m); return v; };
  function lex(s) {
    s = motion(unent(s));   // 스웨이(SWA)는 214 화살표로
    s = s.replace(/During enemy wall stun/i, '상대 벽꽝 중');
    const toks = [];
    for (const m of s.matchAll(TOKEN)) {
      if (m[1]) MOTION_N[m[1].toLowerCase()].forEach(n => toks.push({ k: 'dir', n }));
      else if (m[2]) {
        const code = m[2].replace(/\.$/, '');
        if (PREFIX[m[2]] == null && ST[code]) toks.push({ k: 'pre', v: ST[code] + ' ', st: code });   // 캐릭터 자세(LFS → 왼 플라밍고)
        else toks.push({ k: 'pre', v: PREFIX[m[2]] ?? m[2].replace(/\.$/, ' ') });
      }
      else if (m[3]) toks.push({ k: 'dir', n: NUM[m[3].toLowerCase()], hold: m[3] !== m[3].toLowerCase() && m[3] !== 'N' });
      else if (m[4]) toks.push({ k: 'btn', v: m[4] });
      else if (m[5]) toks.push({ k: 'word', v: WORD[m[5]] ?? m[5] });
      else if (m[6]) toks.push({ k: 'sp', v: ' ' });
      else toks.push({ k: 'sym', v: m[7] });
    }
    return toks;
  }
  const skipPlus = (toks, i) => toks[i].k === 'sym' && toks[i].v === '+' && toks[i - 1]?.k === 'dir' && toks[i + 1] && (toks[i + 1].k === 'btn' || toks[i + 1].k === 'word');
  const skipComma = (toks, i) => toks[i].k === 'sym' && toks[i].v === ',' && toks[i - 1]?.k === 'dir' && toks[i + 1]?.k === 'dir';

  // 검색·텍스트용: 화살표 표기
  function cmd(s) {
    if (!s) return s;
    const toks = lex(s);
    let out = '';
    toks.forEach((t, i) => {
      if (skipPlus(toks, i) || skipComma(toks, i)) return;
      if (t.k === 'dir') {
        const p = toks[i - 1], afterDir = p?.k === 'dir' || (p?.v === ',' && toks[i - 2]?.k === 'dir');
        out += ARROW[t.n] + (t.hold && !afterDir ? '꾹' : '');
      } else if (t.k === 'sym' && t.v === ':') out += ' 저스트 ';
      else if (t.k === 'sym' && t.v === '#') out += ' 동시 ';
      else out += t.v;
    });
    return out.replace(/\s+/g, ' ').trim();
  }

  // 아이콘 표기: 숫자 화살표(홀드는 검은 화살표), 4버튼(LP RP / LK RK)
  const ANG = { 6: 0, 3: 45, 2: 90, 1: 135, 4: 180, 7: 225, 8: 270, 9: 315 };
  const BTN_POS = { 1: [7, 7], 2: [17, 7], 3: [7, 17], 4: [17, 17] };
  const BTN_NAME = { 1: 'LP', 2: 'RP', 3: 'LK', 4: 'RK' };
  const cache = {};
  // 아이콘 이미지 출처: ToonRaon/TekkenCommand
  // w1~w9 = 방향, b1~b9 = 방향 유지, n = 중립, c(1 + LP1·RP2·LK4·RK8 합) = 버튼 묶음
  const IMG = 'img/cmd/';
  function dirIcon(n, hold) {
    const key = 'd' + n + (hold ? 'h' : '');
    if (cache[key]) return cache[key];
    const file = n === 'n' ? 'n' : (hold ? 'b' : 'w') + n;
    const label = (n === 'n' ? '중립' : n) + (hold ? ' 유지' : '');
    return cache[key] = `<img class="ki" src="${IMG}${file}.png" alt="${label}" draggable="false">`;
  }
  function btnIcon(set) {
    const key = 'b' + set.join('');
    if (cache[key]) return cache[key];
    const bits = [...new Set(set)].reduce((a, b) => a | (1 << (b - 1)), 0);
    return cache[key] = `<img class="ki kb" src="${IMG}c${bits + 1}.png" alt="${set.map(b => BTN_NAME[b]).join('+')}" draggable="false">`;
  }
  const escH = v => String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function cmdHTML(s) {
    if (!s) return '';
    const toks = lex(s);
    let out = '', i = 0;
    const readGroup = () => {           // 1+2+3 같은 동시 입력 한 묶음
      const set = [+toks[i].v]; i++;
      while (toks[i]?.v === '+' && toks[i + 1]?.k === 'btn') { set.push(+toks[i + 1].v); i += 2; }
      return set;
    };
    while (i < toks.length) {
      const t = toks[i];
      if (skipPlus(toks, i) || skipComma(toks, i)) { i++; continue; }
      if (t.k === 'dir') { out += dirIcon(t.n, t.hold); i++; continue; }
      if (t.k === 'btn') {
        const groups = [readGroup()];
        while (toks[i]?.v === '~' && toks[i + 1]?.k === 'btn') { i++; groups.push(readGroup()); }
        out += groups.length > 1 ? `<span class="kseq">${groups.map(btnIcon).join('')}</span>` : btnIcon(groups[0]);
        continue;
      }
      if (t.k === 'sym' && t.v === ':') out += '<span class="kj" title="저스트 입력: 앞 입력과 정확한 타이밍에 이어서 입력">저스트</span>';
      else if (t.k === 'sym' && t.v === '#') out += '<span class="kj" title="같은 프레임에 동시 입력">동시</span>';
      else if (t.k === 'sym' && t.v === ',') out += '<span class="kc">,</span>';
      else if (t.k === 'sym' && t.v === '+') out += '<span class="kc">+</span>';
      else if (t.st) out += `<span class="kst" title="${escH(t.st)}">${escH(t.v.trim())}</span>`;
      else out += `<span class="kt">${escH(t.v)}</span>`;
      i++;
    }
    return out;
  }

  const SUF = { a: '뜸', d: '다운', c: '앉음', s: '휘청', cs: '앉음·휘청', cg: '앉음', gc: '앉음', w: '벽', wc: '벽' };
  const frame = s => s; // 프레임 뒤 기호(a, d, c, g 등)는 원문 그대로 둔다

  const CRUSH = { js: '점프(하단 회피)', cs: '앉음(상단 회피)', fs: '공중', pc: '파워크래시', ps: '패리', is: '무적', gs: '가드' };
  const crush = s => s ? String(s).replace(/\b(js|cs|fs|pc|ps|is|gs)(\d+)(~(\d+)?)?/g, (m, k, a, t, b) => `${CRUSH[k]} ${a}${t ? '~' + (b ?? '') : ''}F`) : s;

  const LV = s => s ? String(s).split(',').map(t => {
    const x = t.trim().toLowerCase();
    let k = /^t|^th|\(t\)|^r\(/.test(x) ? '잡기' : x.startsWith('sl') ? '하' : x.startsWith('sm') ? '특중' : x.startsWith('h') ? '상' :
      x.startsWith('m') ? '중' : x.startsWith('l') ? '하' : x.startsWith('ub') ? '가불' : x.startsWith('sp') ? '특수' : (t.trim() || '?');
    return k + (x.includes('!') ? '!' : '');
  }).join(', ') : s;

  const ORD = '(\\d)(?:st|nd|rd|th)';
  const DELAY = '(?: with (\\d+|\\?)\\s*[fF] delay)?';
  const dl = d => d ? ` (${d}F 딜레이까지)` : '';
  const NOTES = [
    [/^Balcony [Bb]reak$/, '발코니 브레이크'],
    [/^Balcony [Bb]reak on airborne hit$/, '공중 히트 시 발코니 브레이크'],
    [/^Balcony [Bb]reak on CH$/, '카운터 시 발코니 브레이크'],
    [/^Floor Break$/, '바닥 파괴'], [/^Wall Break$/, '벽 파괴'],
    [/^Tornado$/, '토네이도'], [/^Homing$/, '호밍'], [/^Weapon\??$/, '무기 공격'], [/^Spike$/, '스파이크'],
    [/^Elbow$/, '팔꿈치 공격'], [/^Knee$/, '무릎 공격'], [/^Shoulder$/, '어깨 공격'], [/^Head$/, '머리 공격'],
    [/^Heat Engager$/, '히트 발동기'], [/^Heat Smash$/, '히트 스매시'], [/^Heat Burst$/, '히트 버스트'],
    [/^Rage Art$/, '레이지 아츠'], [/^Consumes Rage$/, '레이지 소모'], [/^Reversal Break$/, '리버설 브레이크 (받아넘기기 불가)'],
    [/^Strong Aerial Tailspin$/, '강한 공중 회전 (SAT)'], [/^Guard Break$/, '가드 브레이크'], [/^Projectile$/, '투사체'],
    [/^Unbreakable$/, '풀 수 없음'], [/^Duckable$/, '앉아서 피할 수 있음'], [/^Side switch$/, '위치 바뀜'],
    [/^Side switch on hit$/, '히트 시 위치 바뀜'], [/^Cannot cause a K\.O\.$/, 'KO시킬 수 없음'],
    [/^(?:Recoverable damage only|Only deals recoverable damage)$/, '회복 가능 데미지만 줌'],
    [/^Move cannot be interrupted$/, '중간에 끊을 수 없음'], [/^Move cannot be delayed$/, '딜레이 불가'],
    [/^Input cannot be delayed$/, '입력 딜레이 불가'], [/^Cannot be buffered$/, '선입력 불가'],
    [/^Available only on hit or block$/, '히트·가드 시에만 가능'], [/^Opponent recovers crouching$/, '상대가 앉은 상태로 회복'],
    [/^Forces tech back ?roll on hit$/, '히트 시 낙법 강제'], [/^Transition to attack throw on hit$/, '히트 시 잡기 연출로 이어짐'],
    [/^Chip damage on block$/, '가드 시 깎기 데미지'], [/^Cannot throw break\.?$/, '잡기 풀기 불가'],
    [/^(\d+) [Cc]hip damage on block( in heat)?$/, (m, n, h) => `가드 시 깎기 데미지 ${n}${h ? ' (히트 중)' : ''}`],
    [/^(\d+) chip damage on hit$/, '히트 시 깎기 데미지 $1'],
    [new RegExp(`^Interrupt with i(\\d+) from ${ORD} (block|hit)$`), (m, i, n, w) => `${n}타 ${w === 'block' ? '가드' : '히트'} 후 i${i} 기술로 끊김`],
    [/^Interrupt with i(\d+)$/, 'i$1 기술로 끊김'],
    [new RegExp(`^Combos? from ${ORD} (hit|CH|hit CH)${DELAY}$`), (m, n, w, d) => `${n}타 ${w === 'hit' ? '히트' : '카운터'} 시 콤보${dl(d)}`],
    [new RegExp(`^Jail from ${ORD} (block|attack)${DELAY}$`), (m, n, w, d) => `${n}타 ${w === 'block' ? '가드 시' : '부터'} 연속 가드${dl(d)}`],
    [/^(?:Input|Move) can be delayed (?:by )?(\d+)\s*[fF]$/, '$1F 딜레이 가능'],
    [/^Move is delayed (\d+)\s*[fF]$/, '$1F 딜레이됨'],
    [/^Cancel input can be delayed (?:by )?(\d+)\s*[fF]$/, '캔슬 입력 $1F 딜레이 가능'],
    [/^Stance moves can be delayed by (\d+)\s*[fF]$/, '자세 기술 $1F 딜레이 가능'],
    [/^Consumes (\d+)\s*[fF] of remaining Heat [tT]ime$/, '남은 히트 시간 $1F 소모'],
    [/^Throw break:? (none)$/i, '잡기 풀기 불가'],
    [/^Throw break:? (.+)$/, '잡기 풀기: $1'],
    [/^(\d+)-hit combo string$/, '$1연타 콤보'],
    [/^Heat Dash (.+)$/, (m, v) => '히트 대시 ' + frame(v)],
    [/^([+-]\d+)c on crouching hit$/, "앉은 상대 히트 시 $1c"],
    [/^Recovers (\d+)\s*[fF] faster on hit( or block)?(.*)$/, (m, n, b, r) => `${b ? '히트·가드' : '히트'} 시 ${n}F 빨리 회복${r}`],
    [new RegExp(`^Whiffs vs (.+) from ${ORD} block$`), (m, v, n) => `${n}타 가드 후 ${v}로 피할 수 있음`],
    [/^Has good (left|right) sidestep tracking$/, (m, d) => `${d === 'left' ? '왼횡' : '오른횡'} 추적 좋음`],
    [/^Damage increases with lower health, maximum (\d+)$/, '체력이 낮을수록 데미지 증가 (최대 $1)'],
    [/^Restores (\d+) recoverable health on hit$/, '히트 시 회복 가능 체력 $1 회복'],
    [/^Power crush (\d+~\d+)$/i, '파워크래시 $1F'],
    [/^Low crush (.+)$/i, '하단 회피 $1F'], [/^High crush (.+)$/i, '상단 회피 $1F'],
    [/^Transition to (\S+)(.*)$/, (m, s, r) => `${s}(으)로 이행${r}`],
    [/^Enter (\S+)(.*)$/, (m, s, r) => `${s} 자세로${r}`],
    [/^Opponent recovers in (\S+?)\.?$/, '상대 $1 상태로 회복'],
    [/^Can't block for (\d+) seconds$/, '$1초 동안 가드 불가'],
    [/^Actionable after (\d+)f$/, '$1F 후 행동 가능'],
    [/^Also possible during (\S+)$/, '$1 중에도 가능'],
    [/^(\d+)\s*[fF] timestop on (activation|block or hit|block|hit|CH)$/, (m, n, w) => `${{activation:'발동',block:'가드','block or hit':'가드·히트',hit:'히트',CH:'카운터'}[w]} 시 ${n}F 시간 정지`],
    [/^(?:Chip damage on block|Chip damage) \((\d+)\)$/, '가드 시 깎기 데미지 $1'],
    [/^(\d+) chip damage$/, '깎기 데미지 $1'], [/^chip damage on block$/, '가드 시 깎기 데미지'],
    [/^Opponent status on hit: (\S+)$/, '히트 시 상대 $1 상태'], [/^Opponent recovers (\S+)$/, '상대 $1 상태로 회복'],
    [/^(?:Hit vs BT (.+)|(.+) on BT hit)$/, (m, a, b) => '뒤돌은 상대 히트 시 ' + frame(a || b)],
    [/^Instant Tornado on (hit|CH)$/, (m, w) => `${w === 'hit' ? '히트' : '카운터'} 시 즉시 토네이도`],
    [/^Jab evasion$/, '잽 회피'], [/^Unparryable$/, '패리 불가'], [/^(\d+) throw break\.?$/, '잡기 풀기: $1'],
    [/^Available on hit or block only$/, '히트·가드 시에만 가능'], [/^i(\d+~\d+) effective startup$/, '실질 발생 i$1'],
    [/^Attacks taken will be CH for (\d+) seconds$/, '$1초 동안 받는 공격이 카운터 판정'],
    [/^Deals (\d+) damage to self \((\d+) recoverable\)$/, '자신에게 $1 데미지 (회복 가능 $2)'],
    [/^Wall Crush (.+)$/, (m, v) => '월 크러시 ' + frame(v)],
  ];
  function note(s) {
    for (const [re, rep] of NOTES) if (re.test(s)) return s.replace(re, rep);
    return s;
  }

  // ── 한국식 커맨드 표기 검색 ──
  // 방향은 숫자패드(1~9, n), 꾹 누름은 '_', 버튼 묶음은 LP=1 RP=2 LK=4 RK=8 비트 합을 한 글자(A~O)로 만든다.
  const BIT = { 1: 1, 2: 2, 3: 4, 4: 8 };
  const KBTN = { lp: 1, rp: 2, lk: 4, rk: 8, ap: 3, wp: 3, ak: 12, wk: 12, al: 5, ar: 10 };
  const mch = m => String.fromCharCode(64 + m);
  const MTOK = /(qcf|qcb|hcf|hcb)(?![a-zA-Z])|((?:[A-Za-z][A-Za-z0-9]*\.)+|(?:ws|ss[lr]?)(?=\d))|(ub|uf|db|df|u|d|f|b|n)(?![a-z])|([1-4])|(\*)|(~)|(\+)|([A-Za-z]+)|[\s\S]/gi;
  function moveKeys(cmd) {
    const s = motion(unent(cmd || '')).replace(/​/g, '').replace(/\([^)]*\)\.?/g, '');
    return s.split(/\s*\/\s*|_/).map(v => {
      v = v.trim();
      const pm = v.match(/^((?:[A-Za-z][A-Za-z0-9]*\.)+|(?:ws|ss[lr]?)(?=\d))/);
      const pre = pm ? pm[1].toLowerCase().split('.').filter(Boolean) : [];
      let key = '', mask = 0, joinNext = false;
      const flush = () => { if (mask) { key += mch(mask); mask = 0; } };
      for (const m of v.slice(pm ? pm[1].length : 0).matchAll(MTOK)) {
        if (m[1]) { flush(); key += MOTION_N[m[1].toLowerCase()].join(''); }
        else if (m[3]) { flush(); const lo = m[3].toLowerCase(); key += NUM[lo] + (m[3] !== lo && lo !== 'n' ? '_' : ''); }
        else if (m[4]) { if (!joinNext) flush(); mask |= BIT[m[4]]; }
        else if (m[5]) { flush(); key += '_'; }
        else if (m[6]) { flush(); key += '~'; }
        joinNext = !!m[7] && mask > 0;   // '+' 바로 뒤 버튼은 동시 입력
      }
      flush();
      return { pre, key };
    });
  }
  const STANCE = [
    [/^(일어서면서|일어서며|일어나며|ws)/, 'ws'], [/^(앉아서|앉은자세|앉은|앉아|fc\.?)/, 'fc'], [/^(히트중|히트|h\.)/, 'h'],
    [/^(뒤돌아서|뒤돌아|백턴|bt\.?)/, 'bt'], [/^(왼횡보|왼쪽횡|왼횡)/, 'ssl'], [/^(오른횡보|오른쪽횡|오른횡)/, 'ssr'], [/^(횡이동|횡|ss\.?)/, 'ss'],
    [/^(레이지|r\.)/, 'r'],
  ];
  const QTOK = /(lp|rp|lk|rk|ap|wp|ak|wk|al|ar)|([1-9n])|(_)|(~)|(\+)|(,)|([\s\S])/g;
  // 검색어가 한국식 표기면 { pre, re } 를, 아니면 null 을 돌려준다
  // 한글 버튼 이름: 원=LP, 투=RP, 쓰리=LK, 포=RK (예: 3원투 → 3LPRP)
  const hanBtn = q => q.replace(/쓰리/g, 'lk').replace(/원/g, 'lp').replace(/투/g, 'rp').replace(/포/g, 'rk');
  function query(q) {
    q = hanBtn(String(q || '').toLowerCase().replace(/[\s·]+/g, ''));
    let pre = null;
    for (const [re, k] of STANCE) { const m = q.match(re); if (m) { pre = k; q = q.slice(m[0].length); break; } }
    q = q.replace(/\[([^\]]*)\]?/g, (m, inner) => (inner.match(/lp|rp|lk|rk|ap|wp|ak|wk|al|ar/g) || []).join('~'));
    if (/[lraw]$/.test(q) && !/(lp|rp|lk|rk|ap|wp|ak|wk|al|ar)$/.test(q)) q = q.slice(0, -1);   // 입력 중인 버튼(LK의 L 등)은 잠시 무시
    if (!q && !pre) return null;
    let re = '', mask = 0, plus = false, any = false, last = '';
    const flush = () => { if (mask) { re += mch(mask) + '_?'; last = 'b'; mask = 0; } };
    for (const m of q.matchAll(QTOK)) {
      if (m[7]) return null;                       // 한국식 표기에 없는 글자 → 일반 검색
      any = true;
      if (m[1]) { if (!plus) flush(); mask |= KBTN[m[1]]; plus = false; continue; }
      if (m[5]) { plus = mask > 0; continue; }
      plus = false;
      if (m[2]) { flush(); re += m[2] + '_?'; last = 'd'; }
      else if (m[3]) {
        if (mask) { re += mch(mask) + '_'; mask = 0; }
        else if (last === 'd') re = re.slice(0, -1);   // '6_' : 꾹 누름 필수
        last = '_';
      }
      else if (m[4]) { flush(); re += '~'; last = '~'; }
    }
    flush();
    if (!any && !pre) return null;
    return { pre, re: new RegExp('^' + re), sub: new RegExp(re) };
  }
  function match(cmd, kq, cache) {
    const keys = cache || moveKeys(cmd);
    // 2 = 커맨드 앞부분부터 일치, 1 = 중간 일부 일치(예: LKRPLP → 214LKRPLP), 0 = 불일치
    const ok = keys.filter(v => kq.pre ? v.pre[0] === kq.pre || (kq.pre === 'ss' && /^ss[lr]?$/.test(v.pre[0] || '')) : !v.pre.length);
    return ok.some(v => kq.re.test(v.key)) ? 2 : (kq.pre ? ok : keys).some(v => kq.sub.test(v.key)) ? 1 : 0;   // 일부 일치는 자세(SWA. 등)로 시작하는 기술도 포함
  }

  // 한국식 검색어(3AK, 66_RP, LK~RK …)를 아이콘으로 그린다 (입력기 미리보기용)
  const KSET = { lp: [1], rp: [2], lk: [3], rk: [4], ap: [1, 2], wp: [1, 2], ak: [3, 4], wk: [3, 4], al: [1, 3], ar: [2, 4] };
  const KSTANCE = [['일어서며', '일어서며'], ['앉아서', '앉아서'], ['히트중', '히트 중'], ['뒤돌아', '뒤돌아'], ['횡', '횡']];
  function koHTML(q) {
    let s = hanBtn(String(q || '').toLowerCase().replace(/\s+/g, '')), out = '';
    for (const [w, l] of KSTANCE) if (s.startsWith(w)) { out += `<span class="kt">${l}</span>`; s = s.slice(w.length); break; }
    s = s.replace(/\[([^\]]*)\]?/g, (m, inner) => (inner.match(/lp|rp|lk|rk|ap|wp|ak|wk|al|ar/g) || []).join('~'));
    const toks = [...s.matchAll(/(lp|rp|lk|rk|ap|wp|ak|wk|al|ar)|([1-9n])|(_)|(~)|(\+)|([\s\S])/g)];
    let i = 0;
    const group = () => {               // LP+AK 처럼 +로 묶인 버튼 한 묶음
      const set = [...KSET[toks[i][1]]]; i++;
      while (toks[i]?.[5] && toks[i + 1]?.[1]) { set.push(...KSET[toks[i + 1][1]]); i += 2; }
      if (toks[i]?.[3]) i++;
      return [...new Set(set)].sort();
    };
    while (i < toks.length) {
      const t = toks[i];
      if (t[2]) { const hold = !!toks[i + 1]?.[3]; out += dirIcon(t[2], hold && t[2] !== 'n'); i += hold ? 2 : 1; continue; }
      if (t[1]) {
        const gs = [group()];
        while (toks[i]?.[4] && toks[i + 1]?.[1]) { i++; gs.push(group()); }
        out += gs.length > 1 ? `<span class="kseq">${gs.map(btnIcon).join('')}</span>` : btnIcon(gs[0]);
        continue;
      }
      if (t[5]) out += '<span class="kc">+</span>';
      else if (t[4]) out += '<span class="kc">~</span>';
      else if (t[6]) out += `<span class="kt">${escH(t[6])}</span>`;
      i++;
    }
    return out;
  }

  return { setStances, unent, cmd, cmdHTML, frame, crush, note, lv: LV, moveKeys, query, match, koHTML, dirIcon, btnIcon };
})();
