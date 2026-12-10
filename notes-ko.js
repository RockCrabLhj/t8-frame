// 기술 비고(notes)를 한국어로 옮기는 변환기 (ko.js 의 KO.note 를 넓힌다)
// 1) 문장 틀(정규식)로 자주 나오는 문구를 옮기고
// 2) 그래도 영어 낱말이 남으면 원문을 그대로 보여 준다 (반쯤 섞인 문장은 만들지 않는다)
(() => {
  const KO = window.KO;
  const baseNote = KO.note;

  // ── 버튼·커맨드 ──
  const BTN = { 1: '원', 2: '투', 3: '쓰리', 4: '포' };
  const SETS = { '1+2': '양손', '3+4': '양발', '1+2+3+4': '양손양발' };
  const btnKo = s => SETS[s] || s.split('+').map(b => BTN[b] || b).join('+');
  // 잡기 풀기: 1 → 원, 2 → 투, 1+2 → 양손, 1 or 2 → 원/투
  const breakKo = s => {
    s = s.trim().replace(/\.$/, '');
    if (/^none$/i.test(s)) return '잡기풀기 불가';
    const parts = s.split(/\s*(?:or|\/)\s*/i);
    if (!parts.every(p => /^[1-4](\+[1-4])*$/.test(p))) return null;
    return '잡기풀기-' + parts.map(btnKo).join('/');
  };

  // 커맨드처럼 생긴 토막(b,b / u_d~b_db_d_df / FC.df+2 / H.HRM.2+3)
  const CMD_RE = /^(?:(?:[A-Za-z]{1,5}\.)+)?(?:qcf|qcb|hcf|hcb|ws|wr|ub|uf|db|df|UB|UF|DB|DF|u|d|f|b|n|U|D|F|B|N|[1-4]|[+,_~*#:()\/])+$/;
  const isCmd = s => CMD_RE.test(s) && /[udfbnUDFBN1-4]/.test(s) && !/^[A-Za-z]{3,}$/.test(s);
  // 버튼을 원·투·쓰리·포로 쓰는 한국식 텍스트 커맨드
  function cmdKo(s) {
    s = String(s).trim();
    let out = KO.cmd(s);
    out = out.replace(/(\d(?:\+\d)+|\d)/g, m => /^[1-4](\+[1-4])*$/.test(m) ? btnKo(m) : m);
    return out.replace(/_/g, '/').replace(/\s+/g, ' ').trim();
  }
  const cmds = s => s.split(/\s+or\s+|\s*\/\s*/).map(p => isCmd(p.trim()) ? cmdKo(p) : p).join(' 또는 ');

  // ── 자세·상태 ──
  const GEN = {
    FC: '앉은 자세', BT: '뒤돌은 자세', SS: '횡이동', SSL: '왼횡', SSR: '오른횡', SW: '횡보', SWL: '왼횡보', SWR: '오른횡보',
    WS: '일어서며', CD: '앉아 대시', FUFT: '누운 자세(발 앞)', FUFA: '누운 자세(발 뒤)', FDFT: '엎드린 자세(발 앞)', FDFA: '엎드린 자세(발 뒤)',
    standing: '선 자세', crouching: '앉은 자세', crouch: '앉은 자세', block: '가드', Heat: '히트 상태', heat: '히트 상태', BT_: '뒤돌은 자세',
  };
  let ST = {};
  const origSet = KO.setStances;
  KO.setStances = (m, mv) => { ST = m || {}; origSet(m, mv); };
  const st = s => {
    const parts = s.trim().split(/\s*(?:,|\/| or | and )\s*/);
    return parts.map(p => ST[p] || GEN[p] || p).join('·');
  };

  let CH = {};
  KO.setChars = list => { CH = Object.fromEntries((list || []).map(c => [c.en, c.ko])); };
  // ── 조건 (on hit, on block …) ──
  const C = {
    hit: '히트', block: '가드', ch: '카운터', counterhit: '카운터', 'counter hit': '카운터', 'normal hit': '노멀 히트', nh: '노멀 히트',
    'airborne hit': '공중 히트', 'air hit': '공중 히트', 'aerial hit': '공중 히트', airborne: '공중 히트', whiff: '헛칠', break: '잡기 풀기', 'throw break': '잡기 풀기',
    'grounded hit': '다운 상대 히트', 'standing hit': '선 상대 히트', 'crouching hit': '앉은 상대 히트', 'front hit': '정면 히트',
    'clean hit': '클린 히트', 'successful parry': '받아치기 성공', parry: '받아치기 성공', 'heat activation': '히트 발동', activation: '발동',
    'successful throw': '잡기 성공', 'any hit': '어느 타든 히트', 'hit or block': '히트·가드', 'block or hit': '가드·히트',
    'normal hit or block': '노멀 히트·가드', 'block or airborne hit': '가드·공중 히트', 'normal hit or ch': '노멀 히트·카운터', 'hit or ch': '히트·카운터',
  };
  const cond = s => {
    s = s.trim().replace(/\.$/, '');
    const k = s.toLowerCase();
    if (C[k]) return C[k] + ' 시';
    const parts = k.split(/\s*(?:,| or | and )\s*/);
    if (parts.every(p => C[p])) return parts.map(p => C[p]).join('·') + ' 시';
    return null;
  };
  const ORD = '(\\d+)(?:st|nd|rd|th)';
  const tn = n => n + '타';

  // 받침에 따라 '로/으로' (영문 약칭 등은 '(으)로')
  const ro = w => {
    const c = w.trim().slice(-1), code = c.charCodeAt(0) - 0xAC00;
    if (code < 0 || code > 11171) return w + '(으)로';
    const jong = code % 28;
    return w + (jong === 0 || jong === 8 ? '로' : '으로');
  };
  // "r18 FC", "-1, +10 SNK", "FC -3 +6d", "BT FC r56" → { where: '앉은 자세', info: 'r18' }
  function toKo(s) {
    const where = [], info = [];
    for (const t of s.replace(/,/g, ' ').split(/\s+/).filter(Boolean)) {
      if (/^[rt]\d+\??(~\d+)?$|^[+-]\d+[a-z]*$|^\([+-]\d+\)$|^(?:cs|js|ps|fs)\d+~\d*$/.test(t)) info.push(t);
      else if (/^(?:FC|BT|SS|standing|block|sidestep|[A-Z]{2,4}|hFC)$/.test(t)) where.push(t);
      else return null;
    }
    const w = where.join(' ');
    const W = { 'BT FC': '뒤돌아 앉은 자세', 'FC BT': '뒤돌아 앉은 자세', standing: '선 자세', block: '가드', sidestep: '횡이동', hFC: '앉는 중' };
    return { where: W[w] || where.map(x => W[x] || st(x)).join(' '), info: info.join(' ') };
  }

  // ── 문장 틀 ──
  const R = [
    // 잡기 풀기
    [/^(?:Throw [Bb]reak:?|Break:|Breaks?:?)\s*(.+?)\.?$/i, (m, b) => breakKo(b)],
    [/^((?:[1-4](?:\+[1-4])*)(?:\s*or\s*[1-4](?:\+[1-4])*)?)\s+(?:throw\s+)?break(?:able)?\.?$/i, (m, b) => breakKo(b)],
    [/^((?:[1-4](?:\+[1-4])*)(?:\s*or\s*[1-4](?:\+[1-4])*)?) for throw break$/i, (m, b) => breakKo(b)],
    [/^((?:[1-4](?:\+[1-4])*)(?:\s*or\s*[1-4](?:\+[1-4])*)?) (?:throw )?break,? depending on (?:King|Armor King|AK)'s input\.?$/i, (m, b) => breakKo(b) + ' (기술 입력에 따라 다름)'],
    [/^((?:[1-4](?:\+[1-4])*)) throw break \(except from behind\)\.?$/i, (m, b) => breakKo(b) + ' (뒤잡기 제외)'],
    [/^((?:[1-4](?:\+[1-4])*)(?:\s*or\s*[1-4](?:\+[1-4])*)?) throw break\. Side [Ss]witch\.?$/, (m, b) => breakKo(b) + ', 위치 바뀜'],
    [/^(?:Unbreakable throw|Throw is unbreakable|Unbreakable|Cannot throw break\.?|Crouch throw, (?:cannot throw break|unbreakable)\.?)$/i, '잡기풀기 불가'],
    [/^Crouch [Tt]hrow \(Unbreakable\)$/, '앉은 상대 잡기, 잡기풀기 불가'],
    [/^Crouch throw$/i, '앉은 상대 잡기'],
    [/^Unbreakable (during|in) Heat$/i, '히트 중 잡기풀기 불가'],
    [/^Throws received are unbreakable$/i, '받는 잡기를 풀 수 없음'],
    [/^(\d+)F throw break window$/i, '잡기풀기 입력 시간 $1F'],
    [/^Throw break:? (.+)$/i, (m, b) => breakKo(b)],


    // 그 밖의 이행
    [/^(?:Transitions?|Shifts?) (?:in)?to ([A-Za-z0-9?~ +,-]+?)(?: (automatically))?(?: on (.+?))?( only)?( automatically)?$/, (m, to, a1, c, o, a2) => {
      if (/attack throw|throw|tackle/.test(to)) return null;
      const p = toKo(to); if (!p || !p.where) return null;
      const cc = c ? cond(c) : ''; if (cc === null) return null;
      return `${cc ? cc + (o ? '에만 ' : ' ') : ''}${a1 || a2 ? '자동으로 ' : ''}${ro(p.where)} 이행${p.info ? ` (${p.info})` : ''}`;
    }],
    [/^(?:Transitions?|Shifts?) to (attack throw|tackle) on (.+?)( only)?(?: for (?:a total of )?(\d+) (?:dmg|damage)| \((\d+) ?dmg\)|, \+(\d+) damage)?$/, (m, w, c, o, a, b, plus) => cond(c) && `${cond(c)}${o ? '에만' : ''} ${w === 'tackle' ? '태클로' : '타격 잡기로'} 이어짐${a || b ? ` (총 데미지 ${a || b})` : plus ? ` (데미지 +${plus})` : ''}`],
    [/^(?:Transitions?|Shifts?) to attack throw on (front standing or airborne hit|standing front hit|front standing hit)$/, (m, w) => /airborne/.test(w) ? '정면에서 선 상대·공중 히트 시 타격 잡기로 이어짐' : '정면에서 선 상대 히트 시 타격 잡기로 이어짐'],

    // 월 크러시·깎기·흡수
    [/^Wall Crush ([+-]\d+[a-z]*(?:~[+-]?\d+[a-z]*)?) on (hit|block|CH)$/, (m, v, w) => `${cond(w)} 월 크러시 ${v}`],
    [/^(?:Deals )?(\d+) [Cc]hip damage on block in [Hh]eat(?: \((\d+)%\))?$/, (m, n, p) => `히트 중 가드 시 깎기 데미지 ${n}${p ? ` (${p}%)` : ''}`],
    [/^(?:Chip damage \((\d+)\) on block|Chip damage on block \[(\d+)\]|Deals (\d+) chip damage on block)$/, (m, a, b, c) => `가드 시 깎기 데미지 ${a || b || c}`],
    [/^([+-]\d+) (?:frame advantage|block advantage|on block)?(?: and (\d+) chip damage on block)? after (?:absorbing an attack in power crush state|attack absorption)$/, (m, f, c) => `파워크래시로 공격을 흡수하면 가드 시 ${f}${c ? `, 깎기 데미지 ${c}` : ''}`],
    [/^([+-]\d+) and (\d+) chip damage on block after attack absorption$/, '파워크래시로 공격을 흡수하면 가드 시 $1, 깎기 데미지 $2'],
    [/^(\d+) chip damage on block after absorbing an attack in power crush state$/, '파워크래시로 공격을 흡수하면 가드 시 깎기 데미지 $1'],
    [/^Chip damage on block after absorbing an attack$/, '파워크래시로 공격을 흡수하면 가드 시 깎기 데미지'],
    [/^Damage taken during power crush state is recoverable$/, '파워크래시 중 받은 데미지는 회복 가능'],

    // 체력
    [/^Restores (\d+) (?:health|life) and (\d+) recoverable(?: health)?(?: on (hit))?$/, (m, a, b, w) => `${w ? '히트 시 ' : ''}체력 ${a}, 회복 가능 체력 ${b} 회복`],
    [/^Restores (\d+) health on hit$/, '히트 시 체력 $1 회복'],
    [/^Restores (\d+) recoverable(?: health)? on hit \((\d+) on block\)$/, '히트 시 회복 가능 체력 $1 회복 (가드 시 $2)'],
    [/^Recovers 1 base health or (\d+) additional recoverable health on hit$/, '히트 시 체력 1 또는 회복 가능 체력 $1 추가 회복'],
    [/^Recovers 1 base health when remaining recoverable health is (\d+) or less$/, '남은 회복 가능 체력이 $1 이하면 체력 1 회복'],
    [/^On hit regain (\d+) additional recoverable health$/, '히트 시 회복 가능 체력 $1 추가 회복'],
    [/^Deals? (\d+)(?: \((\d+)\))? recoverable damage to (?:self|Zafina) without [Hh]eat$/, (m, a, b) => `히트 상태가 아니면 자신에게 회복 가능 데미지 ${a}${b ? ` (${b})` : ''}`],
    [/^Deals (\d+) damage to self \((\d+) recoverable\)$/, '자신에게 데미지 $1 (회복 가능 $2)'],

    // 히트 버스트 공통
    [/^Freezes match timer on activation equal to \(total frame idle recovery - 5F\) or 57F when canceled by any action$/, '발동 시 경기 시간이 (전체 대기 회복 프레임 - 5F)만큼 멈춤, 다른 행동으로 캔슬하면 57F'],
    [/^r(\d+) opponent blockstun \(r(\d+) effective blockstun w\/ timestop\)$/, '상대 가드 경직 r$1 (시간 정지 포함 실질 r$2)'],
    [/^(\d+)f timestop at frame (\d+) of activation \((t\d+)\)$/, '발동 $2프레임째에 $1F 시간 정지 ($3)'],
    [/^Cancel to (r\d+) with (\S+) on frame (\d+) \(frame (\d+) of timestop\)$/, (m, r, k, f, g) => isCmd(k) && `${cmdKo(k)} 입력으로 캔슬 (${r}, ${f}프레임 = 시간 정지 ${g}프레임째)`],
    [/^(t\d+) (r\d+) effective recovery$/, '실질 회복 $1 $2'],
    [/^CH state on your next attack for (\d+) seconds \(Tekken 7 and prior games\)$/, '$1초 동안 다음 공격이 카운터 판정 (철권7 이전 작품)'],
    [/^(\d+)% damage increase on the next attack for (\d+) seconds \(Tekken 8 season 2 patch onward\)$/, '$2초 동안 다음 공격 데미지 $1% 증가 (철권8 시즌 2 패치부터)'],
    [/^Gain (\d+) Kazama Essence/, () => null],

    // 리디아 천상천하 레벨
    [/^Power(?:ed)? up based on Heaven and Earth [Ll]evel:?$/, '천상천하 레벨에 따라 강화'],
    [/^(?:HAE )?(?:lvl\.|Level )(\d):? (\d+) damage$/, '천상천하 $1레벨: 데미지 $2'],
    [/^Level (\d): Consumes (\d+\??)F of remaining Heat time$/, '$1레벨: 남은 히트 시간 $2F 소모'],
    [/^HAE lvl\.(\d):$/, '천상천하 $1레벨:'],
    [/^Heat consumption is reduced the higher the level$/, '레벨이 높을수록 히트 소모가 줄어듦'],
    [/^Entering HAE increases Heaven and Earth level \(carries over into next round\)$/, '천상천하 자세에 들어가면 레벨이 오름 (다음 라운드에도 유지)'],

    // 위치 바뀜
    [/^(?:Side ?(?:switch|swap)s?|Swaps? (?:sides|positions)|Switches sides|Sideswitch|Sideswap)(?: on (.+?))?\.?$/i, (m, c) => c ? (cond(c) ? cond(c).replace(/ 시$/, '') === '잡기 풀기' ? '풀리면 위치 바뀜' : cond(c) + ' 위치 바뀜' : null) : '위치 바뀜'],
    [/^(?:Side switch|Swaps? (?:sides|positions)|Sideswap|Sideswitch) on (?:throw )?break$/i, '풀리면 위치 바뀜'],
    [/^Side switch on (?:hit (?:or|and)(?: on)? (?:throw )?break|throw break and hit|hit and on throw break)$/i, '히트하거나 풀려도 위치 바뀜'],
    [/^Can side ?switch on hit$/i, '히트 시 위치가 바뀔 수 있음'],
    [/^Sometimes [Ss]ide switches on hit$/i, '히트 시 가끔 위치 바뀜'],
    [/^Swaps sides on successful throw$/i, '잡기 성공 시 위치 바뀜'],
    [/^Hit throw which side switches$/i, '위치가 바뀌는 타격 잡기'],
    [/^Auto switch side if fly over opponent$/i, '상대를 넘어가면 자동으로 위치 바뀜'],

    // 벽
    [/^(\d+) (?:[Dd]amage|dmg) if (?:the )?opponent hits (?:the |a )?wall$/, '상대가 벽에 부딪히면 데미지 $1'],
    [/^(\d+) (?:[Dd]amage|dmg) on wall ?splat\.?$/, '벽꽝 시 데미지 $1'],
    [/^Damage becomes (\d+) on wall splat\.?$/, '벽꽝 시 데미지 $1'],
    [/^(\d+) additional damage on wall splat$/, '벽꽝 시 데미지 +$1'],
    [/^(\d+) damage on wall splat regardless of input\.?$/, '입력과 관계없이 벽꽝 시 데미지 $1'],
    [/^Deals (\d+) more damage at the wall$/, '벽에서 데미지 +$1'],
    [/^Opponent takes (\d+) additional damage when they hit a wall$/, '상대가 벽에 닿으면 데미지 +$1'],
    [/^(\d+) damage on wall crush$/, '월 크러시 시 데미지 $1'],
    [/^Can (?:fully )?wall ?splat(?: \((\d+) damage\))?$/i, (m, d) => '벽꽝 가능' + (d ? ` (데미지 ${d})` : '')],
    [/^Wall ?splats?$/i, '벽꽝'], [/^Wall splat on block$/i, '가드 시 벽꽝'],
    [/^Becomes a wall throw on a wall-splatted opponent$/i, '벽꽝 상태 상대에게는 벽 잡기로 바뀜'],
    [/^Balcony [Bb]reak (?:on|On) (.+?)( only)?$/, (m, c, o) => cond(c) && `${cond(c)}${o ? '에만' : ''} 발코니 브레이크`],
    [/^Floor Break (?:on (.+)|\((Airborne)\))$/, (m, a, b) => cond(a || b) && `${cond(a || b)} 바닥 파괴`],
    [/^Doesn't Balcony Break on airborne$/, '공중 히트 시 발코니 브레이크 안 됨'],

    // 잡기 풀기 후
    [/^Opponent on break: standing$/, '풀리면 상대 선 자세'],
    [/^Recovers BT on break$/, '풀리면 뒤돌은 자세로 회복'],
    [/^(?:AK|King|Armor King) recovers (\S+) on (?:throw )?break$/, (m, s) => `풀리면 ${ro(st(s))} 회복`],

    // 대체 입력
    [/^Alternat(?:e|ive) input:?\s*(.+?)\.?$/i, (m, c) => {
      const ps = c.split(/\s+or\s+|,\s+(?=[A-Za-z])/);
      if (!ps.every(p => isCmd(p.replace(/\s+/g, '')))) return null;
      return '다른 입력: ' + ps.map(p => cmdKo(p)).join(' 또는 ');
    }],
    [/^Alternate input:$/i, '다른 입력:'],

    // 딜레이·선입력
    [/^(?:Delay-?able|Delayable|Can be delayed)$/i, '딜레이 가능'],
    [/^(?:Can be buffered|Bufferable)$/i, '선입력 가능'],
    [/^Stance moves can be buffered$/i, '자세 기술 선입력 가능'],
    [/^Stance moves can be buffered out of heat (?:engager or heat )?dash$/i, '히트 대시에서 자세 기술 선입력 가능'],
    [/^(?:Transition )?[Ii]nput (?:can be|is) delayed (?:by )?(\d+)\s*[fF]$/, '$1F 딜레이 가능'],
    [/^Cancel can be delayed (\d+)\s*[fF]$/i, '캔슬 $1F 딜레이 가능'],
    [/^Input is delayed by (\d+)F$/i, '입력 $1F 딜레이됨'],

    // 콤보·연속 가드
    [new RegExp(`^([Aa]irborne |[Aa]erial )?[Cc]ombos? (?:from|on) ${ORD} (hit|CH|block)(?: or ${ORD} (hit|CH))?(?: with (no|\\d+\\??) ?[fF]? delay)?(?: \\(([-+\\d a-z()]+)\\))?$`), (m, air, n, w, n2, w2, d, ex) =>
      `${tn(n)} ${cond(w).replace(/ 시$/, '')}${n2 ? ` 또는 ${tn(n2)} ${cond(w2).replace(/ 시$/, '')}` : ''} 시 ${air ? '공중 ' : ''}콤보${d === 'no' ? ' (딜레이 없이)' : d ? ` (${d}F 딜레이까지)` : ''}${ex ? ` (${ex})` : ''}`],
    [/^Combos? from (any|all) hits?$/i, '어느 타든 히트 시 콤보'],
    [new RegExp(`^Combo from ${ORD} or ${ORD} (hit|CH)$`), (m, a, b, w) => `${a}·${b}타 ${cond(w)} 콤보`],
    [new RegExp(`^Combo from ${ORD} hit with delay$`), '$1타 히트 시 딜레이 줘도 콤보'],
    [new RegExp(`^Available only as (?:a |an )?(airborne )?combo from ${ORD} hit$`), (m, a, n) => `${tn(n)} 히트 시 ${a ? '공중 ' : ''}콤보로만 나감`],
    [new RegExp(`^Jails?(?: attack inputs)? from ${ORD} (block|hit|attack)(?: with (no|\\d+\\??) ?[fF]? delay)?\\??$`), (m, n, w, d) =>
      `${tn(n)}${w === 'attack' ? '부터' : ' ' + cond(w)} 연속 가드${d === 'no' ? ' (딜레이 없이)' : d ? ` (${d}F 딜레이까지)` : ''}`],
    [/^Jails$/i, '연속 가드'], [/^Does not jail$/i, '연속 가드 아님'],
    [/^Interrupt with i(\d+) from any block$/, '어느 타든 가드 후 i$1 기술로 끊김'],

    // 회피·추적
    [new RegExp(`^Whiffs vs (delayed )?([A-Z, /]+?) from ${ORD} (block or hit|hit or block|block|hit)(?: \\((.+)\\))?$`), (m, dl, v, n, w, extra) =>
      extra ? null : `${tn(n)} ${cond(w)} ${dl ? '늦은 ' : ''}${st(v)}에 헛침`],
    [/^Has good (left|right) sidestep tracking$|^Good (left|right) sidestep tracking$/i, (m, a, b) => `${(a || b).toLowerCase() === 'left' ? '왼횡' : '오른횡'} 추적 좋음`],
    [/^Tracks (SSR|SSL)\/(SWR|SWL) completely$/, (m, a) => `${a === 'SSR' ? '오른' : '왼'}쪽 횡이동·횡보 완전 추적`],
    [/^Sidesteps (?:to the )?(left|right)$/i, (m, d) => `${d === 'left' ? '왼쪽' : '오른쪽'}으로 횡이동`],
    [/^(?:Jab evasion\?|High evasion|Completely evades high or low attacks|Slight mid evasion)$/, m => ({ 'Jab evasion?': '잽 회피(?)', 'High evasion': '상단 회피', 'Completely evades high or low attacks': '상단·하단 공격 완전 회피', 'Slight mid evasion': '중단 약간 회피' }[m])],
    [/^Can be sidestepped$/i, '횡이동으로 피할 수 있음'],
    [/^Homing (?:during|in) [Hh]eat$/, '히트 중 호밍'], [/^Effectively homing\??$/, '사실상 호밍'],

    // 히트·강화
    [/^Partially (?:uses|consumes) remaining [Hh]eat [Tt]ime(?: during Heat)?\.?$/, '남은 히트 시간 일부 소모'],
    [/^Consumes (\d+)F of remaining [Hh]eat [Tt]ime(?: (on block|on hit|without perfect input))?$/, (m, n, w) => `${w === 'without perfect input' ? '정확한 입력이 아니면 ' : w ? cond(w.slice(3)) + ' ' : ''}남은 히트 시간 ${n}F 소모`],
    [/^Consumes Heat$/i, '히트 소모'],
    [/^Power(?:ed)? up (?:in|during) (Heat|heat)(?: \(partially uses remaining Heat time\))?$/, (m) => '히트 중 강화' + (/partially/.test(m) ? ' (남은 히트 시간 일부 소모)' : '')],
    [/^Powered up (?:in|during) [Hh]eat$/, '히트 중 강화'],
    [/^Power up in (\S+) or Heat$/, (m, s) => `${st(s)}·히트 중 강화`],
    [/^Power(?:ed)? up (?:in|with) ([A-Z]{2,4})(?: \(.+\))?$/, (m, s) => `${st(s)} 상태에서 강화`],
    [/^Power up if an attack is absorbed( by previous hit)?$/, (m, p) => `${p ? '앞 타에서 ' : ''}공격을 흡수하면 강화`],
    [/^Can be charged( to power up)?$/i, (m, p) => p ? '모아서 강화 가능' : '모으기 가능'],
    [/^(?:Hold input|Last input can be held) to power up$/i, '버튼을 누르고 있으면 강화'],
    [/^Hold ([1-4](?:\+[1-4])*) to power up, up to (\d+) charge levels$/, (m, b, n) => `${btnKo(b)} 버튼을 누르고 있으면 강화 (최대 ${n}단계)`],
    [/^Charge begins on frame (\d+)$/, '$1프레임부터 모으기 시작'],
    [/^(\d+)F minimum charge$/, '최소 $1F 모으기'],
    [/^Perfect Input not required during Heat$/i, '히트 중에는 정확한 입력 필요 없음'],
    [/^Heat Engager$/i, '히트 발동기'], [/^Cannot Heat Dash$/i, '히트 대시 불가'],
    [/^Unavailable (?:in|during) (\S+)$/, (m, s) => `${st(s)} 중 사용 불가`],

    // 자원 획득·소모 (캐릭터 고유 게이지는 약칭 그대로)
    [/^(?:Gain|Grants) ([A-Z]{2,4}) on (.+)$/, (m, r, c) => cond(c) && `${cond(c)} ${r} 획득`],
    [/^Gain ([A-Z]{2,4}) on (.+) with ([1-4+]+)$/, (m, r, c, b) => cond(c) && `${btnKo(b)} 입력 ${cond(c)} ${r} 획득`],
    [/^Consumes ([A-Z]{2,4})$/, '$1 소모'],

    // 자세·이행
    [/^Remains in (\S+)$/, (m, s) => `${st(s)} 유지`],
    [/^(?:Transitions?|Transition into|Shifts?) (?:in)?to ([A-Z]{2,4})(?: (?:on|after) (.+?))?( only)?$/, (m, s, c, o) => {
      const cc = c ? cond(c) : '';
      if (cc === null) return null;
      return `${cc ? cc + (o ? '에만 ' : ' ') : ''}${ro(st(s))} 이행`;
    }],
    [/^Automatically transitions to (\S+) on hit$/, (m, s) => `히트 시 자동으로 ${ro(st(s))} 이행`],
    [/^(?:Transitions to|Shift to) attack throw on (.+?)( only)?(?: for a total of (\d+) dmg| \((\d+) ?dmg\))?$/, (m, c, o, a, b) => cond(c) && `${cond(c)}${o ? '에만' : ''} 타격 잡기로 이어짐${a || b ? ` (총 데미지 ${a || b})` : ''}`],
    [/^Shifts? to throw on (.+)$/, (m, c) => cond(c) && `${cond(c)} 잡기로 이어짐`],
    [/^Can be (?:done|performed) (?:from|in|during) (\S+?)(?: \((.+)\))?$/, (m, s, n) => `${st(s)}${n && /^[A-Z ]+$/i.test(n) ? '' : ''} 중에도 가능`],
    [/^Can be done from Crouch Level 1$/, '앉기 1단계에서도 가능'],
    [/^Can also be done during (\S+)$/, (m, s) => `${st(s)} 중에도 가능`],
    [/^Recovers? in (\S+?)(?: at frame (\d+))?$/, (m, s, f) => `${f ? f + '프레임에 ' : ''}${ro(st(s))} 회복`],
    [/^Recover in crouch$/i, '앉은 자세로 회복'],
    [/^Cannot block in stance$/i, '자세 중 가드 불가'], [/^Cannot block or crouch in stance$/i, '자세 중 가드·앉기 불가'],
    [/^Cannot access stance moves$/i, '자세 기술 사용 불가'],
    [/^Stays (?:indefinitely in stance|in stance indefinitely)$/i, '자세를 계속 유지'],
    [/^Can recover standing with F$/, '→꾹으로 선 자세로 회복 가능'],
    [/^Can move forwards and backwards with F and B$/, '→꾹·←꾹으로 앞뒤 이동 가능'],
    [/^Can sidestep with U and D$/, '↑꾹·↓꾹으로 횡이동 가능'],

    // 캔슬·이행: "Cancel to r18 FC with D at frame 20 (-3/+4)", "Transition to -1, +10 SNK with DF"
    [/^(Cancel(?: early)?(?: and transition)?|Transitions?|Transition into|Enter) (?:(?:in)?to )?(.+?) with (?:input )?(\S+)(?: (?:at|on|from) frames? (\d+)(?:\s*(?:~|-|to)\s*(\d+))?(?: of (?:charge|move startup))?)?(?: \(([-+\d/ a-z,()]+)\))?(?: (?:at|on) frames? (\d+))?$/,
      (m, verb, to, key, f1, f2, extra, f3) => {
        const keys = key.split(/\s+or\s+/);
        if (!isCmd(key.replace(/\/(?=[A-Z])/g, '_'))) return null;
        const p = toKo(to);
        if (!p) return null;
        const f = f1 || f3;
        const info = [p.info, extra && /^[-+\d/ a-z,()]+$/.test(extra) ? extra : extra ? null : '', f ? `${f}${f2 ? '~' + f2 : ''}프레임` : ''];
        if (info.includes(null)) return null;
        const v = /^Cancel/.test(verb) ? '캔슬' : /^Enter/.test(verb) ? '진입' : '이행';
        const tail = info.filter(Boolean).join(', ');
        return `${cmdKo(key.replace(/\/(?=[A-Z])/g, '_'))} 입력으로 ${p.where ? ro(p.where) + ' ' : ''}${v}${tail ? ` (${tail})` : ''}`;
      }],
    [/^Cancel with (\S+)(?: or (\S+))?(?: on frames (\d+)~(\d+))?$/, (m, a, b, f1, f2) => isCmd(a) && (!b || isCmd(b)) && `${cmds(a)}${b ? ' 또는 ' + cmdKo(b) : ''} 입력으로 캔슬${f1 ? ` (${f1}~${f2}프레임)` : ''}`],
    [/^Cancel ([A-Z]{2,4}) transition with (\S+)$/, (m, s, k) => isCmd(k) && `${cmdKo(k)} 입력으로 ${st(s)} 이행 캔슬`],
    [/^Can be canceled with (\S+)$/, (m, k) => isCmd(k) && `${cmdKo(k)} 입력으로 캔슬 가능`],

    // 발생
    [/^(?:i(\d+(?:~\d+)?) effective startup|Effective (?:minimum )?startup:? i?(\d+(?:~\d+)?)f?)(?: \((?:[Cc]ancel takes (\d+)F)\))?$/, (m, a, b, c) => `실질 발생 i${a || b}${c ? ` (캔슬 ${c}F)` : ''}`],
    [/^Actual startup i(\d+)$/, '실제 발생 i$1'],

    // 상대 상태
    [/^Opponent (?:recovers?|recovery on hit:|on hit:|left|is) (?:in )?(FUFA|FUFT|FDFA|FDFT|crouching|standing)(?: on (hit|CH))?(, sideswap)?$/, (m, s, w, sw) => `${w || /recovery on hit|on hit/.test(m) ? (w === 'CH' ? '카운터' : '히트') + ' 시 ' : ''}상대 ${st(s)}${sw ? ', 위치 바뀜' : ''}`],
    [/^Forces? (?:crouch|crouching) on hit$/i, '히트 시 상대를 앉힘'],
    [/^Forces? [Ss]tanding on hit\.?$/, '히트 시 상대를 세움'],
    [/^Forces (?:tech )?back ?roll on hit$/i, '히트 시 뒤 낙법 강제'],
    [/^Launches crouching(?: opponent)?(?: on (CH|hit))?$/, (m, w) => `${w ? cond(w) + ' ' : ''}앉은 상대를 띄움`],
    [/^Only hits airborne opponents$|^Hits airborne opponents only$/, '공중의 상대만 맞힘'],
    [/^Stagger (?:on (block|hit)|low)$/, (m, w) => w ? `${cond(w)} 휘청` : '하단 휘청'],
    [/^Crumple stun(?: on (CH|hit))?$/, (m, w) => `${w ? cond(w) + ' ' : ''}무릎 꿇는 경직(크럼플)`],
    [/^Instant [Tt]ornado$/, '즉시 토네이도'], [/^Tornado on (CH|hit)$/, (m, w) => `${cond(w)} 토네이도`],
    [/^Unblockable$/i, '가드 불가'], [/^Projectile \(unparryable\)$/i, '투사체 (패리 불가)'],
    [/^Can't block for (\d+) seconds$|^Cannot block for (\d+) seconds$/, (m, a, b) => `${a || b}초 동안 가드 불가`],
    [/^CH state for (\d+) seconds$/, '$1초 동안 카운터 상태'],
    [/^Can hit grounded (?:when|while) off-axis$/, '축이 어긋나 있으면 누운 상대도 맞힘'],
    [/^(?:Grounded hit can be inconsistent(?: sometimes)?|Inconsistent grounded hit)$/, '누운 상대에게 맞을 때도 있고 안 맞을 때도 있음'],
    [/^Unpunishable on block due to pushback$/, '가드 시 밀려나서 딜레이 캐치 불가'],
    [/^Will phase through opponent up-close$/, '가까이서는 상대를 통과함'],
    [/^Links to (\S+) extensions$/, (m, c) => isCmd(c) && `${cmdKo(c)} 파생으로 이어짐`],
    [/^Leads to (\S+) extensions$/, (m, c) => isCmd(c) && `${cmdKo(c)} 파생으로 이어짐`],
    [/^Links to (?:1 jab|10-hit strings?|10-hit combo)(?: extensions)?$/, m => /jab/.test(m) ? '원 파생으로 이어짐' : '10연타 콤보로 이어짐'],
    [/^(\d+)% (?:scaling|proration) on (combo|standing hit)$/, (m, n, w) => `${w === 'combo' ? '콤보' : '서 있는 상대 히트'} 보정 ${n}%`],
    [/^(\d+) self-damage$/, '자신에게 데미지 $1'],
    [/^Deal (\d+) recoverable damage to self without Heat$/, '히트 상태가 아니면 자신에게 회복 가능 데미지 $1'],
    [/^100% recoverable damage$|^Throw deals recoverable damage only$/, '회복 가능 데미지만 줌'],
    [/^Restores? (?:recoverable health|(\d+) recoverable health) on (hit|successful parry)$/, (m, n, w) => `${cond(w)} 회복 가능 체력${n ? ' ' + n : ''} 회복`],
    [/^Recovers (\d+)f (slower|faster) on (block|hit)$/i, (m, n, s, w) => `${cond(w)} ${n}F ${s === 'slower' ? '늦게' : '빨리'} 회복`],
    [/^([+-]\d+) (?:on block|frame advantage on block)$/, '가드 시 $1'],
    [/^([+-]\d+[a-z]*) on hit when opponent is standing$/, '선 상대 히트 시 $1'],
    [/^([+-]\d+s?) on crouching normal hit$/, '앉은 상대 노멀 히트 시 $1'],
    [/^Clean [Hh]it:? ([+-]\d+[a-z]*)$/, '클린 히트 시 $1'],
    [/^(Elbow|Knee|Hip|Weapon|Shoulder|Head)(?: (\d)(?:st|nd|rd|th) hit)?$/, (m, w, n) => `${n ? n + '타 ' : ''}${{ Elbow: '팔꿈치', Knee: '무릎', Hip: '엉덩이', Weapon: '무기', Shoulder: '어깨', Head: '머리' }[w]} 공격`],
    [/^Parries (high and mid punches|high or mid punches|all highs or mids|high or mid punches or kicks|mid or high punches or kicks)$/, (m, w) => ({ 'high and mid punches': '상단·중단 펀치를 받아냄', 'high or mid punches': '상단·중단 펀치를 받아냄', 'all highs or mids': '모든 상단·중단을 받아냄', 'high or mid punches or kicks': '상단·중단 펀치·킥을 받아냄', 'mid or high punches or kicks': '상단·중단 펀치·킥을 받아냄' }[w])],
    [/^Punch parry$/, '펀치 받아치기'], [/^Parry$/, '받아치기'], [/^Strong Attack Reversal$/, '강한 공격 받아넘기기'],
    [/^Reverses high or mid attacks$/, '상단·중단 공격을 받아넘김'],
    [/^Reversal Break\?$/, '리버설 브레이크 (받아넘기기 불가)?'],
    [/^Unparryable by traditional (punch |kick )?parries(?:, Asuka, Nina, etc)?(?: \((?:bug\?|running attack)\))?$/, (m, w) => `일반 ${w ? (w.trim() === 'punch' ? '펀치 ' : '킥 ') : ''}받아치기로 받을 수 없음`],
    [/^Hitstop (\d+)f on hit$/, '히트 시 히트스톱 $1F'],
    [/^Freezes match timer on hit by (\d+)F$/, '히트 시 경기 시간 $1F 멈춤'],
    [/^Available only on (hit|1st hit or block)$/, (m, w) => w === 'hit' ? '히트 시에만 가능' : '1타 히트·가드 시에만 가능'],
    [new RegExp(`^${ORD} hit available only on (hit or block|block)$|^${ORD} hit only available on block \\(jailing\\)$|^${ORD} hit available on hit or block only$`), (m, a, w, b, c) => `${tn(a || b || c)}는 ${w === 'block' || b ? '가드' : '히트·가드'} 시에만 나감`],
    [/^Unavailable on whiff$/, '헛치면 나가지 않음'],
    [/^Damage increase up to 3rd spin\.?$/, '3회전까지 데미지 증가'],
    [/^Can't K\.?O\.?$|^Cannot K\.O\.?$/, 'KO시킬 수 없음'],
    [/^No forward momentum$/, '앞으로 나가지 않음'], [/^Backwards momentum$/, '뒤로 물러나며 공격'], [/^Tremendous forward travel$/, '앞으로 매우 멀리 나감'],
    [/^Slowly realigns while charging$/, '모으는 동안 천천히 상대 쪽으로 돎'],
    [/^Backswing blow$/, '백스윙 블로'], [/^Backsway$/, '백스웨이'], [/^Body slam$/, '몸통 박치기'],
    [/^Regains? recoverable health$|^Regain recoverable health$/, '회복 가능 체력 회복'], [/^Regenerates heat$/, '히트 게이지 회복'],
  ];

  // 한글로 다 바뀌었는지: 소문자가 든 영어 낱말이 남으면 실패로 본다(약칭·프레임 표기는 괜찮음)
  const clean = s => !/[A-Za-z]*[a-z][A-Za-z]*/.test(s.replace(/\b[irt]\d+[~\d?]*|\b\d+[a-z]{1,2}\b|\(?[+-]\d+[a-z]*\)?|\b(?:js|cs|fs|pc)\d+~\d*|\bi\d|\bKO\b/g, ''));

  function note(s) {
    const t = String(s).trim();
    const cm = t.match(/^(.+?)( \(similar properties\))?$/);
    if (CH[cm[1]]) return CH[cm[1]] + (cm[2] ? ' (비슷한 성능)' : '');
    for (const [re, rep] of R) {
      if (!re.test(t)) continue;
      const out = typeof rep === 'function' ? rep(...t.match(re)) : t.replace(re, rep);
      if (out && clean(out)) return out;
    }
    const b = baseNote(t);
    return b !== t && clean(b) ? b : t;
  }
  KO.note = note;
  KO.noteKo = note;
  KO.isNoteKo = s => { const o = note(s); return o !== String(s).trim() && clean(o); };
})();
