# 기술 영상 목록 data/videos.json 을 만든다.
# 사용: python3 tools/build_videos.py <tekkendocs 저장소 경로>
#  - Wavu Wiki 기술 영상(mp4): data/t8/wavu/<캐릭터>-wavu.txt 의 |video=File:... (Wavu Wiki 서버에서 바로 재생)
#  - 유튜브 구간: data/t8/overrides/<캐릭터>-override.csv 의 YT Video;YT Start;YT End (tekkendocs.com 이 정리한 구간, 유튜브 임베드로 재생)
# 결과: {캐릭터: {기술 id: {"w": "<Wavu 이미지 경로>", "y": "<유튜브 id>,<시작초>,<끝초>"}}}
import glob, hashlib, json, os, re, sys

src = sys.argv[1]
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = {}
# tekkendocs 데이터엔 아직 없지만 Wavu Wiki 에 올라와 있는 영상 (2026-12-10 Wavu 파일 목록과 대조)
EXTRA = {
    'alisa': {'Alisa-3': 'T8-p2-alisa-3.mp4'},
    'azucena': {'Azucena-LIB.d+3': 'T8-p2-azucena-lib.d+3.mp4'},
    'fahkumram': {'Fahkumram-db+1': 'T8-p2-fahkumram-db+1.mp4', 'Fahkumram-db+2': 'T8-p2-fahkumram-db+2.mp4'},
    'hwoarang': {'Hwoarang-H.RFS.f+4,4': 'T8-p2-hwoarang-h.rfs.f+4,4.mp4', 'Hwoarang-b+2': 'T8-p2-hwoarang-b+2.mp4'},
}

def wavu_path(name):
    # 미디어위키 파일 주소: 첫 글자 대문자, 공백은 _, md5 앞 1·2글자 폴더
    name = name.strip().replace(' ', '_')
    name = name[:1].upper() + name[1:]
    h = hashlib.md5(name.encode('utf-8')).hexdigest()
    return f'{h[0]}/{h[:2]}/{name}'

for f in sorted(glob.glob(os.path.join(here, 'data', '*.json'))):
    cid = os.path.basename(f)[:-5]
    wf = os.path.join(src, 'data', 't8', 'wavu', cid + '-wavu.txt')
    if not os.path.exists(wf): continue
    ids = {m['id'] for m in json.load(open(f, encoding='utf-8'))}
    vids = {}
    cur = None
    for line in open(wf, encoding='utf-8'):
        m = re.match(r'\|\s*id\s*=\s*(.+)', line)
        if m: cur = m.group(1).strip()
        m = re.match(r'\|\s*video\s*=\s*(?:File:)?(.+\.(?:mp4|webm))\s*$', line, re.I)
        if m and cur in ids: vids.setdefault(cur, {})['w'] = wavu_path(m.group(1))
    for k, name in EXTRA.get(cid, {}).items():
        if k in ids and k not in vids: vids[k] = {'w': wavu_path(name)}
    of = os.path.join(src, 'data', 't8', 'overrides', cid + '-override.csv')
    if os.path.exists(of):
        for line in open(of, encoding='utf-8').read().splitlines()[1:]:
            r = [x.strip() for x in line.split(';')]
            if len(r) >= 6 and r[0] in ids and re.fullmatch(r'[\w-]{11}', r[3]) and r[4].isdigit():
                end = r[5] if r[5].isdigit() and int(r[5]) > int(r[4]) else str(int(r[4]) + 6)
                vids.setdefault(r[0], {})['y'] = f'{r[3]},{r[4]},{end}'
    if vids: out[cid] = vids

json.dump(out, open(os.path.join(here, 'data', 'videos.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(sum(len(v) for v in out.values()), 'moves with video in', len(out), 'characters')
