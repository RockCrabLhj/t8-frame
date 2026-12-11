# 안드로이드 앱 빌드 준비 (GitHub Actions 에서 실행)
#   python3 prepare.py web            : 저장소의 웹 파일을 www/ 로 복사
#   python3 prepare.py android <ver>  : npx cap add android 뒤에 아이콘·스플래시·색·버전·서명 설정
import os, re, shutil, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BG = '#101419'
ICON_BG = (16, 20, 25)

def web():
    www = os.path.join(HERE, 'www')
    shutil.rmtree(www, ignore_errors=True)
    os.makedirs(www)
    for f in ['index.html', 'ko.js', 'notes-ko.js', 'palette.js', 'app-version.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png']:
        shutil.copy(os.path.join(ROOT, f), www)
    for d in ['data', 'img']:
        shutil.copytree(os.path.join(ROOT, d), os.path.join(www, d))

def android(version):
    with open(os.path.join(HERE, 'www/app-version.js'), 'w') as f:
        f.write(f'window.APP_VERSION = {int(version)};\n')
    res = os.path.join(HERE, 'android/app/src/main/res')
    icon = Image.open(os.path.join(ROOT, 'icon-512.png')).convert('RGBA')
    mask = Image.open(os.path.join(ROOT, 'icon-maskable-512.png')).convert('RGBA')
    # 런처 아이콘
    for dpi, s in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
        d = os.path.join(res, 'mipmap-' + dpi)
        icon.resize((s, s), Image.LANCZOS).save(os.path.join(d, 'ic_launcher.png'))
        rnd = mask.resize((s, s), Image.LANCZOS)
        m = Image.new('L', (s * 4, s * 4), 0)
        from PIL import ImageDraw
        ImageDraw.Draw(m).ellipse((0, 0, s * 4 - 1, s * 4 - 1), fill=255)
        out = Image.new('RGBA', (s, s), (0, 0, 0, 0))
        out.paste(rnd, (0, 0), m.resize((s, s), Image.LANCZOS))
        out.save(os.path.join(d, 'ic_launcher_round.png'))
        # 적응형 아이콘 앞면: 108dp 중 가운데 72dp 만 보이므로 maskable 아이콘을 그 크기에 맞춘다
        fs = s * 108 // 48
        fg = Image.new('RGBA', (fs, fs), ICON_BG + (255,))
        inner = int(fs * 0.9)
        fg.paste(mask.resize((inner, inner), Image.LANCZOS), ((fs - inner) // 2, (fs - inner) // 2))
        fg.save(os.path.join(d, 'ic_launcher_foreground.png'))
    with open(os.path.join(res, 'values/ic_launcher_background.xml'), 'w') as f:
        f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#101419</color>\n</resources>\n')
    # 스플래시 (어두운 바탕 + 가운데 아이콘)
    for dirpath, _, files in os.walk(res):
        for fn in files:
            if fn == 'splash.png':
                p = os.path.join(dirpath, fn)
                w, h = Image.open(p).size
                sp = Image.new('RGB', (w, h), ICON_BG)
                s = min(w, h) // 3
                sp.paste(icon.resize((s, s), Image.LANCZOS), ((w - s) // 2, (h - s) // 2), icon.resize((s, s), Image.LANCZOS))
                sp.save(p)
    # 안드로이드 12+ 시스템 스플래시 바탕색
    st = os.path.join(res, 'values/styles.xml')
    x = open(st, encoding='utf-8').read()
    x = x.replace('<item name="android:background">@drawable/splash</item>',
                  '<item name="android:background">@drawable/splash</item>\n'
                  '        <item name="windowSplashScreenBackground">#101419</item>\n'
                  '        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>')
    open(st, 'w', encoding='utf-8').write(x)
    # 버전, 서명
    bg = os.path.join(HERE, 'android/app/build.gradle')
    g = open(bg, encoding='utf-8').read()
    code = int(version)
    g = re.sub(r'versionCode \d+', f'versionCode {code}', g)
    g = re.sub(r'versionName "[^"]*"', f'versionName "1.0.{code}"', g)
    g = g.replace('minifyEnabled true', 'minifyEnabled false')
    g += '''
android {
    signingConfigs {
        release {
            storeFile file(System.getenv("KS_FILE"))
            storePassword System.getenv("KS_PASS")
            keyAlias "t8frame"
            keyPassword System.getenv("KS_PASS")
        }
    }
    buildTypes { release { signingConfig signingConfigs.release } }
}
'''
    open(bg, 'w', encoding='utf-8').write(g)

if __name__ == '__main__':
    web() if sys.argv[1] == 'web' else android(sys.argv[2])
