# 아티팩트용 app/ 을 GitHub Pages용 site/ 로 복사하면서 PWA 설정을 붙인다
import os, shutil, sys, hashlib, json
app, site = sys.argv[1], sys.argv[2]
shutil.copytree(os.path.join(app, 'data'), os.path.join(site, 'data'), dirs_exist_ok=True)
shutil.copy(os.path.join(app, 'ko.js'), site)
html = open(os.path.join(app, 'index.html'), encoding='utf-8').read()
head = '''<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
'''
html = head + html.replace('<meta name="claude:viewport-fit-sides" content="cover">\n', '').replace('<meta charset="utf-8">\n', '', 1)
html = html.replace('start();\n}\n</script>', "start();\nif('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});\n}\n</script>")
open(os.path.join(site, 'index.html'), 'w', encoding='utf-8').write(html)
json.dump({"name": "철권8 프레임표", "short_name": "T8 프레임", "lang": "ko", "start_url": "./", "scope": "./", "display": "standalone",
           "background_color": "#1a1a1a", "theme_color": "#1a1a1a",
           "icons": [{"src": "icon-192.png", "sizes": "192x192", "type": "image/png"},
                     {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"},
                     {"src": "icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]},
          open(os.path.join(site, 'manifest.webmanifest'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
files = ['./', 'index.html', 'ko.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'] + ['data/' + f for f in sorted(os.listdir(os.path.join(site, 'data')))]
h = hashlib.sha1()
for f in ['index.html', 'ko.js'] + files[6:]: h.update(open(os.path.join(site, f), 'rb').read())
ver = h.hexdigest()[:10]
open(os.path.join(site, 'sw.js'), 'w').write(f'''// 오프라인 캐시: 처음 열 때 전체 데이터를 저장하고, 이후엔 캐시를 먼저 보여 주며 뒤에서 새로 받아 둔다
const CACHE = 't8-frame-{ver}';
const FILES = {json.dumps(files)};
self.addEventListener('install', e => {{ e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, {{ cache: 'reload' }})))).then(() => self.skipWaiting())); }});
self.addEventListener('activate', e => {{ e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); }});
self.addEventListener('fetch', e => {{
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {{
    const hit = await c.match(e.request, {{ ignoreSearch: true }});
    const net = fetch(e.request).then(r => {{ if (r.ok) c.put(e.request, r.clone()); return r; }}).catch(() => hit);
    return hit || net;
  }}));
}});
''')
open(os.path.join(site, '.nojekyll'), 'w').close()
print('built', ver, len(files), 'files')
