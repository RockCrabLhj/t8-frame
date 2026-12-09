import html, json, os, re, sys
src, out = sys.argv[1], sys.argv[2]

def blocks(text):
    """Yield (kind, inherit_from, fields, section) for top-level {{Move ...}} / {{MoveInherit ...}}."""
    i, n, section = 0, len(text), ''
    while i < n:
        if text.startswith('\n==', i) or (i == 0 and text.startswith('==')):
            j = text.find('\n', i + 1)
            line = text[i:j if j > 0 else n].strip()
            m = re.match(r'^==\s*(.*?)\s*==$', line)
            if m: section = re.sub(r"''", '', m.group(1))
        if text.startswith('{{Move\n', i) or text.startswith('{{MoveInherit', i):
            depth, j = 0, i
            while j < n:
                if text.startswith('{{', j): depth += 1; j += 2; continue
                if text.startswith('}}', j):
                    depth -= 1; j += 2
                    if depth == 0: break
                    continue
                j += 1
            body = text[i + 2:j - 2]
            yield parse_body(body, section)
            i = j; continue
        i += 1

def split_top(body):
    parts, depth, cur, k = [], 0, '', 0
    while k < len(body):
        if body.startswith('{{', k) or body.startswith('[[', k): depth += 1; cur += body[k:k+2]; k += 2; continue
        if body.startswith('}}', k) or body.startswith(']]', k): depth -= 1; cur += body[k:k+2]; k += 2; continue
        if body[k] == '|' and depth == 0: parts.append(cur); cur = ''; k += 1; continue
        cur += body[k]; k += 1
    parts.append(cur); return parts

def parse_body(body, section):
    parts = split_top(body)
    kind = parts[0].strip()
    fields, inherit = {}, None
    for p in parts[1:]:
        if '=' in p and re.match(r'^\s*[A-Za-z]+\s*=', p):
            k, v = p.split('=', 1); fields[k.strip()] = v.strip()
        elif p.strip():
            inherit = p.strip()
    return kind, inherit, fields, section

TPL = {'BB': 'Balcony Break', 'FB': 'Floor Break', 'SAT': 'Strong Aerial Tailspin', 'HeatEngager': 'Heat Engager',
       'HeatSmash': 'Heat Smash', 'HeatBurst': 'Heat Burst', 'ReversalBreak': 'Reversal Break', 'RageArt': 'Rage Art',
       'WallCrush': 'Wall Crush', 'GuardBreak': 'Guard Break', 'RecoverableHealthRemoval': 'Recoverable damage only',
       'Incomplete': '(incomplete data)', 'colon': ':'}

def _tpl(m):
    parts = m.group(1).split('|')
    name, args = parts[0].strip(), [a.strip() for a in parts[1:]]
    if name.lower() in ('plainlist', 'dotlist'): return '|'.join(parts[1:])
    if name == 'tt': return args[0] if args else ''
    if name == 'HeatDash': return 'Heat Dash ' + ' / '.join(a for a in args if a)
    if name == 'WallCrush': return 'Wall Crush ' + ' / '.join(a for a in args if a)
    if not args: return TPL.get(name, re.sub(r'(?<=[a-z])(?=[A-Z])', ' ', name))
    return ' '.join(a for a in args if a and '=' not in a)

def clean(v):
    if not v: return ''
    v = html.unescape(html.unescape(v))   # &#58; 등 엔티티 → 글자 (저스트 입력 ':')
    v = v.replace('{+', '(+').replace('{-', '(-')
    for _ in range(8):
        v2 = re.sub(r'\{\{([^{}]*)\}\}', _tpl, v, flags=re.S)
        if v2 == v: break
        v = v2
    v = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', v)
    v = re.sub(r"'''?", '', v)
    v = re.sub(r'<[^>]+>', '', v)
    return v.strip().strip('|').strip()

def notes_list(v):
    v = clean(v)
    lines = [re.sub(r'^\*+\s*', lambda m: '  ' * (len(m.group(0).strip()) - 1), l).rstrip() for l in v.split('\n')]
    return [l for l in lines if l.strip()]

# pass 1: raw records
raw, order = {}, {}
files = sorted(f for f in os.listdir(src) if f.endswith('-wavu.txt'))
for f in files:
    cid = f[:-len('-wavu.txt')]
    text = open(os.path.join(src, f), encoding='utf-8').read()
    order[cid] = []
    for kind, inherit, fields, section in blocks(text):
        if kind not in ('Move', 'MoveInherit') or 'id' not in fields: continue
        raw[fields['id']] = dict(kind=kind, inherit=inherit, f=fields, section=section, cid=cid)
        order[cid].append(fields['id'])

memo = {}
def resolved(mid, stack=()):
    """Return fields merged with inherited move."""
    if mid in memo: return memo[mid]
    r = raw.get(mid)
    if not r or mid in stack: return {}
    base = {}
    if r['inherit']:
        base = dict(resolved(r['inherit'], stack + (mid,)))
        base.pop('id', None)
        # keep the inherited move's full chain as the base when no own parent/input
        base['_full'] = full(r['inherit'], stack + (mid,))
    for k, v in r['f'].items():
        if v != '' or k not in base: base[k] = v
    memo[mid] = base
    return base

fullmemo = {}
def full(mid, stack=()):
    if mid in fullmemo: return fullmemo[mid]
    f = resolved(mid, stack)
    parent = f.get('parent', '')
    res = {}
    if parent and parent in raw and parent not in stack:
        p = full(parent, stack + (mid,))
        for key in ('input', 'target', 'damage'):
            mine = html.unescape(html.unescape(f.get(key, '')))
            res[key] = p.get(key, '') + mine if mine.startswith(',') or (key == 'input' and mine[:1] in (',', '~', ':')) else (mine or p.get(key, ''))
        st = f.get('startup', '')
        res['startup'] = p.get('startup', '') if (not st or st.startswith(',')) else st
    elif '_full' in f and not f.get('input'):
        res = dict(f['_full'])
    else:
        res = {k: f.get(k, '') for k in ('input', 'target', 'damage', 'startup')}
        if '_full' in f:
            for k in ('target', 'damage', 'startup'):
                if not f.get(k) or (raw.get(mid, {}).get('f', {}).get(k, '') == ''): res[k] = f['_full'].get(k, res[k])
    fullmemo[mid] = res
    return res

def tidy_dmg(s):
    return ','.join(x for x in s.split(',') if x != '') if s else ''

chars = []
for cid in [os.path.splitext(f)[0][:-5] for f in files]:
    moves = []
    for mid in order[cid]:
        f = resolved(mid); fu = full(mid); r = raw[mid]
        cmd = clean(fu.get('input', '')) or mid.split('-', 1)[-1]
        if not cmd: continue
        moves.append({
            'id': mid, 'cmd': cmd, 'name': clean(f.get('name', '')),
            'sec': r['section'], 'lv': fu.get('target', '').strip(','), 'dmg': tidy_dmg(fu.get('damage', '')),
            'st': clean(fu.get('startup', '')), 'blk': clean(f.get('block', '')), 'hit': clean(f.get('hit', '')),
            'ch': clean(f.get('ch', '')), 'crush': ' '.join(notes_list(f.get('crush', ''))), 'recv': clean(f.get('recv', '')),
            'tot': clean(f.get('tot', '')), 'alt': clean(f.get('alt', '')), 'notes': notes_list(f.get('notes', '')),
        })
    chars.append({'id': cid, 'moves': moves})
    with open(os.path.join(out, cid + '.json'), 'w', encoding='utf-8') as fh:
        json.dump(moves, fh, ensure_ascii=False, separators=(',', ':'))
print(sum(len(c['moves']) for c in chars), 'moves', len(chars), 'chars')

KO = {'alisa':'알리사','anna':'안나','armor-king':'아머 킹','asuka':'아스카','azucena':'아주세나','bob':'밥','bryan':'브라이언',
'claudio':'클라우디오','clive':'클라이브','devil-jin':'데빌 진','dragunov':'드라구노프','eddy':'에디','fahkumram':'파쿰람','feng':'펭',
'heihachi':'헤이하치','hwoarang':'화랑','jack-8':'잭-8','jin':'진','jun':'준','kazuya':'카즈야','king':'킹','kuma':'쿠마',
'kunimitsu':'쿠니미츠','lars':'라스','law':'로우','lee':'리','leo':'레오','leroy':'리로이','lidia':'리디아','lili':'릴리',
'miary-zo':'미아리 조','nina':'니나','panda':'팬더','paul':'폴','raven':'레이븐','reina':'레이나','roger-jr':'로저 주니어',
'shaheen':'샤힌','steve':'스티브','victor':'빅터','xiaoyu':'샤오유','yoshimitsu':'요시미츠','zafina':'자피나'}
idx = [{'id': c['id'], 'en': c['id'].replace('-', ' ').title(), 'ko': KO.get(c['id'], c['id']), 'n': len(c['moves'])}
       for c in chars if c['id'] != 'generic']
idx.sort(key=lambda x: x['ko'])
json.dump(idx, open(os.path.join(out, 'characters.json'), 'w', encoding='utf-8'), ensure_ascii=False)
missing = [c['id'] for c in chars if c['id'] not in KO and c['id'] != 'generic']
print('missing ko:', missing)
