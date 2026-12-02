# 에이전트 운영 노트

한 대의 컴퓨터에서 여러 코딩 에이전트를 병렬로 돌리고, 검증·리뷰를 자동화하고, Rust로 실패를 앞당기는 과정을 캡처 153장으로 정리한 정적 페이지입니다.

- 공개 사이트: https://dogebi.github.io/agent-ops-notes/
- 로컬 미리보기: `python -m http.server 8231` → http://127.0.0.1:8231/
- 본문: `index.html` · 화면 동작: `app.js` · 스타일: `style.css`
- 갤러리 데이터: `js/data.js` (생성물)

## 구성

원본 캡처 153장은 `C:\Users\BS-AI\Pictures\1202`에서 가져왔습니다. 슬라이드와 실행 화면이 섞여 있고, 캡션은 각 이미지에서 Windows OCR(`ko`)로 읽힌 문구 중 제목에 해당하는 줄을 그대로 옮겼습니다. 해석은 본문에만 넣었습니다.

```
assets/full/001..153.webp    표시용 1600px, quality 82  (5.8 MB)
assets/thumb/001..153.webp   갤러리용 480px, quality 74  (1.3 MB)
js/data.js                   {i, cap, ch, src, lines, kw} 배열
tools/build_data.py          OCR 결과 → js/data.js 재생성
tests/e2e.mjs                Playwright E2E (렌더·필터·검색·라이트박스·반응형)
```

## 재생성

```bash
python tools/build_data.py                       # 캡션·주제 다시 뽑기
python -m http.server 8231                       # 로컬 서버
NODE_PATH="$(npm root -g)" node tests/e2e.mjs    # 로컬 E2E
NODE_PATH="$(npm root -g)" node tests/e2e.mjs https://dogebi.github.io/agent-ops-notes/  # 배포 E2E
```

`build_data.py`는 OCR 출력(`%TEMP%\ocr_ko.jsonl`)과 파일 매핑(`%TEMP%\imgmap.csv`)을 읽습니다. 원본 폴더를 다시 넣을 때는 같은 형식으로 두 파일을 먼저 만들면 됩니다.

## 디자인 기준

- 색은 바탕 `#16150f` · 잉크 `#f2eee3` · 강조 `#e08050` 세 가지와 경계선 하나. 그라데이션·그림자·발광 없음.
- 강조색은 링크·버튼·현재 항목·캡션 번호에만 사용합니다.
- 캡처는 테두리 한 줄로만 구분하고, 원본은 새 탭으로 엽니다.
- 움직임은 160~400ms 한 번, `prefers-reduced-motion`에서 모두 끕니다.
- 이미지에는 항상 `width`/`height`(또는 `aspect-ratio`)를 주어 레이아웃 이동을 막습니다.

## 검증

`tests/e2e.mjs`는 다음을 확인합니다: 제목·h1, 인라인 figure 27장 디코딩, 갤러리 153장, 주제 필터, 캡션 검색, 빈 결과 안내, 라이트박스 열기·이동·닫기, 1440px·390px 가로 넘침 없음, 모바일 2열, alt 속성, 콘솔·네트워크 오류 없음.
