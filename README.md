# 철권8 프레임표

철권8 43명, 6,688개 기술의 발생·가드·히트 프레임을 캐릭터별로 보는 웹앱입니다. 폰에서 "홈 화면에 추가"로 설치할 수 있고, 한 번 열면 인터넷 없이도 볼 수 있습니다.

## 데이터 출처

- 프레임 데이터: [tekkendocs.com](https://tekkendocs.com) (`pbruvoll/tekkendocs` 저장소의 `data/t8/wavu`)
- 원본: [Wavu Wiki](https://wavu.wiki) 기여자
- tekkendocs.com 안내에 따라 tekkendocs.com과 rbnorway.org를 출처로 표기합니다.

비공식 팬 제작 도구이며, 게임 패치에 따라 값이 다를 수 있습니다. 이 저장소의 코드는 tekkendocs의 코드를 쓰지 않고 새로 작성했습니다.

## 데이터 갱신

```sh
python3 tools/convert_wavu.py <tekkendocs>/data/t8/wavu data
```
