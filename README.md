# 철권8 프레임표

철권8 43명, 6,688개 기술의 발생·가드·히트 프레임을 캐릭터별로 보는 웹앱입니다. 폰에서 "홈 화면에 추가"로 설치할 수 있고, 한 번 열면 인터넷 없이도 볼 수 있습니다.

## 데이터 출처

- 프레임 데이터: [tekkendocs.com](https://tekkendocs.com) (`pbruvoll/tekkendocs` 저장소의 `data/t8/wavu`)
- 원본: [Wavu Wiki](https://wavu.wiki) 기여자
- 은어·한글 기술명: [나무위키](https://namu.wiki) 캐릭터 기술 문서와 기술 문서(풍신권, 나락쓸기, 섬광열권 등)
- tekkendocs.com 안내에 따라 tekkendocs.com과 rbnorway.org를 출처로 표기합니다.

비공식 팬 제작 도구이며, 게임 패치에 따라 값이 다를 수 있습니다. 이 저장소의 코드는 tekkendocs의 코드를 쓰지 않고 새로 작성했습니다.

## 데이터 갱신

```sh
python3 tools/convert_wavu.py <tekkendocs>/data/t8/wavu data
```

## 은어(별칭) 추가

검색창에 `초스카이`, `붕권`, `초풍`처럼 커뮤니티에서 부르는 이름을 넣으면 그 기술이 나옵니다. 은어는 `tools/nicknames/<캐릭터>.txt`에 한 줄씩 적습니다.

```
@hwoarang
3RK = 미클
[rff] RP RK = 투포          # [자세 약칭] 뒤에 한국식 커맨드
id:Hwoarang-f,n,df#4 = 초스카이, 초스카   # 커맨드로 안 좁혀질 때는 기술 ID
```

고친 뒤 `node tools/build_nicknames.js`를 실행하면 `data/nicknames.json`이 다시 만들어집니다. 맞는 기술을 못 찾은 줄은 화면에 표시됩니다. `sw.js`의 `CACHE` 값도 바꿔 주세요.
