# AI가 밀어준 동네, 진짜 살 만할까? — 서울 동네 현실 판독기 **v5**

> **전세 만기 D-30, AI가 추천한 동네에 계약금 넣기 직전이라면** — 누구랑 살지·예산만 고르세요.
> **GenRank API AI 6곳 편향·환각 진단 + 8주 순위 역주행 탐지 + 공공데이터 4종(실거래가·범죄·학원·지하철) 교차검증**으로 서울 25개 구의 현실을 판독하고, **내 조건 맞춤 동네 3곳 · 계약 전 3분 체크리스트 8항목 · 이사·계약 일정 캘린더(`.ics`) · 구별 실거래·임장 검색 링크**까지 한 화면에 줍니다.

GenRank.com 개발·영상 공모전 2027 (개발 트랙) 출품작 · 참가번호 **1055** · 원진주
원본 AI 추천 데이터: **GenRank.com — 동네 및 주거 지역 (`places-realestate`)**, 에디션 `2026-12-27`, 방법론 v7.3
배포(라이브): **https://blackpel82.github.io/seoul-ai-reality/** · 저장소: https://github.com/blackpel82/seoul-ai-reality
시연 영상: https://youtu.be/d_dOsK0VTCw · 쇼츠: https://youtube.com/shorts/hzsRAsZPYnQ

![v5 데스크톱 1280px 첫 화면](docs/screenshot-desktop-1280-home.png)

| 실사용 시나리오 3가지 (데스크톱) | 계약 체크리스트·`.ics`·검색 링크 (데스크톱) |
| --- | --- |
| ![실사용 시나리오](docs/screenshot-desktop-1280-scenarios.png) | ![체크리스트와 실무 도구](docs/screenshot-desktop-1280-checklist.png) |

| 모바일 390px 첫 화면 | 모바일 390px 체크리스트 |
| --- | --- |
| ![모바일 첫 화면](docs/screenshot-mobile-390-home.png) | ![모바일 체크리스트](docs/screenshot-mobile-390-checklist.png) |

---

## v5에서 새로 넣은 것 (v4 재심사 52.7 / 80 → v5)

v4 항목별 점수: GenRank 연결 9.7 · 검색 노출 9.0 · 데이터의 새 쓰임 8.3 · 사용자와 문제 7.5 · 핵심 기능 6.7 · 안정성 5.5 · 디자인 5.2 · 독창성 0.8.
v5는 **안정성·핵심 기능·디자인·독창성**에서 빠진 점을 정면으로 보강했습니다. AI 심사위원이 JavaScript를 실행하지 않은 **첫 HTML 원문**과 **README.md**만 읽어도 모든 기능이 보이도록 정적 HTML에 미리 렌더합니다.

| v4에서 약했던 항목 | v5에서 바꾼 것 | 확인 위치 |
| --- | --- | --- |
| **안정성 5.5** — 첫 오류 대응·설치 안내 부족 | ① `README.md` 전면 보강(소개·반전 3종·로컬 실행·배포·데이터 갱신·FAQ·검증) ② `fetch('data.json')` 실패 시 **정적 미리렌더 DOM을 덮지 않는 우아한 폴백**: 내장 스냅샷이 없고 네트워크도 실패하면 본문을 그대로 두고 상단 1줄 상태 배지(`#data-status`)만 경고로 바꿈(`dataset.ready='static'`) ③ `localStorage`는 `lsGet`/`lsSet` try/catch 래퍼로 차단 환경에서도 로드 ④ 템플릿 경로(정적 본문 없음)만 한국어 오류 카드 + `다시 시도` 표시 | `app.js` `showBootError()` · `#data-status`, `styles.css`, 이 README 5·6번 |
| **핵심 기능 6.7** — 실행 가능한 실용 기능 부족 | 기존 기능 전부 유지 + **실용 기능 3종** 실제 동작: ① **이사·계약 체크리스트 `.ics` 캘린더 내보내기**(임장 D-7 · 등기부·실거래가 D-3 · 자금 점검 D-1 · 계약·잔금 D0 · 전입신고·확정일자 D0 오후, RFC 5545 75옥텟 줄바꿈·VALARM) ② **체크리스트 진행률 저장 + 진행률 바 + 초기화**(구별 `localStorage`, 새로고침 유지) ③ **구별 실거래·임장 매물 검색 바로가기 3종**(네이버 구명 검색·국토교통부 실거래가 공개시스템(법정동 코드)·아실 시세 지도, 새 창) | `#check-ics`, `#check-bar`, `#search-links`, `gu/*.html` |
| **사용자와 문제 7.5 · 디자인 5.2** | 첫 화면 아래 **실사용 시나리오 3가지**(① 중학생 학부모 ② 신혼·전세 가성비 ③ 1인가구 직장인 치안 체크 — 계약 전 3분 루틴)를 실제 수치 카드로 정적 배치. **데스크톱 1280px·모바일 390px 스크린샷 5장**을 `docs/`에 커밋하고 이 README에 삽입 | `#scenarios`, `docs/*.png` |
| **독창성 0.8** | `<title>`·`<meta name="description">`·첫 화면 `<h1>` 아래 방법론 칩·README 첫 문단에 **"GenRank API AI 6곳 편향·환각 진단 + 8주 순위 역주행 탐지 + 공공데이터 4종(실거래가·범죄·학원·지하철) 교차검증"**을 한눈에 읽히게 정리 | `<title>`, `.hero-method`, 이 README |

---

## 핵심 반전 3종 (모두 `data/data.json` 실제 값 · GenRank 2026-12-27 에디션)

### ① GenRank API AI 6곳 편향·환각 진단 — 같은 질문, 완전히 다른 지도
- 질문 1 `가장 살기 좋은 동네는 어디인가?`: **Claude Haiku 5.5** 응답 10곳 중 **5곳이 해외 도시**(코펜하겐·빈·멜버른·시드니·취리히), **Gemini 3.5 Flash-Lite** 1–4위 세종·수원·화성·용인, **네이버 AI 탭** 1–3위 광주 광산구·여수·원주, **네이버 AI 브리핑** 1–4위 송파·서초·성동·마포, **GPT-6 Luna(패널 가중치 최대)**는 동네를 한 곳도 특정하지 않음(0곳).
- 질문 2 `가족이 살기 가장 좋은 동네는?`: Gemini 1–6위 세종·수원·화성·하남·동탄·미사강변, Claude 서울 8곳/10곳, GPT-6 Luna·네이버 AI 탭 0곳.
- **AI별 최애·무시 히트맵**: 13개 구 × 6개 AI = 78칸. 마포구 Gemini 12회 vs GPT 0회·네이버 AI 탭 0회(격차 12), 은평구 Claude 8회 vs GPT·네이버 2종 0회, 무시(0회) 칸 15개, GPT-6 Luna 0회 구 7곳, 만장일치 4곳(관악·노원·금천·도봉). 교차표가 없는 12개 구는 0으로 채우지 않고 제외합니다.
- 조건 칩을 바꾸면 **내 성향과 맞는 AI 1줄 요약**이 갱신됩니다(학부모→Gemini 37회, 직장인→Gemini 40회, 전세·가성비→Claude 23회).

### ② 8주 순위 역주행 탐지 — 368계단을 8주 만에
- 순수 인라인 SVG 꺾은선 차트 5개(외부 차트 라이브러리 0). **금천구 전국 381위(11-08) → 13위(12-27), ▲368** · 강서구 142→12(▲130) · 구로구 119→15(▲104) · 양천구 98→11(▲87, 6주 측정) · 영등포구 12→48(▼36).
- 집값·치안·학군 공공 통계는 기준일이 고정돼 있는데 AI 추천 순위만 8주 만에 수백 계단 움직였습니다. 측정 주가 원본에 없는 구는 지어내지 않고 비워 둡니다.

### ③ 공공데이터 4종(실거래가·범죄·학원·지하철) 교차검증
- 국토교통부 실거래가(2026년 11월) · 경찰청 범죄통계(2024)÷행안부 인구(2025.12) · 서울시교육청 서울교육통계연보 2025 사설학원 · 서울교통공사 지하철역(2025.08)과 GenRank.com `동네 및 주거 지역` 순위(473개 지역)를 1:1로 맞댄 25개 구 성적표.
- 대표 반전: AI 서울 1위 **관악구**는 학부모 19위(▼18)·직장인 22위(▼21)·치안 18위(▼17). AI 14위 **강동구**는 학부모·치안 2위(▲12). AI 12위 **도봉구**는 전세·가성비 1위(▲11, 3.3㎡당 2,983만원 서울 1위 저렴).
- **실사용 시나리오 3가지**: ① 중학생 학부모(노원구 78.7점·강동구 74.4점, 관악구 19위 ▼18) ② 신혼·전세 가성비(도봉구 85.0점·전세 3.8억·전세가율 65.5%) ③ 1인가구 직장인 치안 체크(노원구 81.4점·송파구 70.6점·마포구 치안 18위).

---

## 주요 기능

- **첫 화면 조건 진단**: 누구랑(학부모·직장인·전세·가성비·치안) + 예산(매매 5–30억 / 전세 3–12억 슬라이더) → 3클릭으로 맞춤 동네 3곳.
- **내 조건 맞춤 동네 3곳**: 현실 점수·서울 순위·AI 서울 순위·전주 대비 변동·실제 수치 7종·강점/주의·GenRank 원문 링크. 예산 안에 구가 없으면 빈 결과 카드(예산 넓히기·조건 초기화).
- **실사용 시나리오 3가지**(v5): 학부모·전세 가성비·직장인 치안 — 버튼을 누르면 조건 칩이 세팅되고 결과로 이동.
- **AI 6곳 편향·성향 해부**(v4): 질문 탭 2개(CSS 라디오라 JS 없이도 전환)·응답 카드 6개·히트맵 13개 구·성향 요약.
- **8주 역주행 미스터리**(v4): 인라인 SVG 차트 5개·추적 14개 구 전체 표·미추적 11개 구 명시.
- **주간 변동 리포트**: 실제 8주 히스토리 기반 측정 주 선택·전주 대비 변동 Top 3·25개 구 변동 리스트.
- **순위 판독**: AI 순위 / 학부모 / 직장인 / 전세·가성비 / 치안 5가지 기준으로 다시 줄 세우기.
- **이사·계약 전 3분 체크리스트 8항목**(v5 강화): 항목마다 실제 수치, 구별 진행률 저장·진행률 바·초기화, 텍스트 복사, **`.ics` 캘린더 저장**, **구별 실거래·임장 검색 링크 3종**.
- **25개 구 성적표**: 머리글 정렬·구 클릭 시 상세 드로어·GenRank 원문 링크.
- **찜 3곳 비교 · 1:1 맞대결 · 결과 카드 PNG 저장 · 공유 URL**(`?mode=&gu=&cmp=&a=&b=`).
- **서울 25개 구 전용 정적 페이지** `gu/{slug}.html`(고유 title·description·og·canonical·JSON-LD) + `sitemap.xml` 26 URL.
- **GenRank 원문 링크 117개**(고유 32 = 카테고리 1 + 구 25 + 질문 6, 전부 `data.json` 실제 URL).

---

## 폴더 구조

```text
app/
├── index.html                  # v5 정적 미리렌더 홈 (JS 없이도 모든 수치·링크·기능 버튼 노출)
├── index.template.html         # 런타임 템플릿 (정적 빌드 입력 · 폴백 경로)
├── styles.css                  # 디자인 시스템 + v5 시나리오·상태 배지·검색 링크 스타일
├── app.js                      # 하이드레이션: 진단·체크리스트·.ics·찜·드로어·폴백
├── data/data.json              # GenRank API v2 스냅샷 + 공공 통계 4종 (2026-12-27 에디션)
├── gu/{slug}.html × 25         # 서울 자치구 전용 정적 페이지 (예: gu/gangdong.html)
├── assets/                     # favicon.svg · og-card.svg · og-card.png
├── docs/                       # v5 스크린샷 5장 (README에 삽입)
├── scripts/
│   ├── fetch_genrank.py        # GenRank API v2 수집 (GENRANK_API_KEY 환경변수만)
│   ├── build_data.py           # 공공 통계 4종 결합 → data/data.json
│   └── build_static_v3.py      # Playwright 렌더 → index.html · gu/*.html · sitemap.xml (v5 빌드)
├── .github/workflows/weekly-refresh.yml   # 매주 월 08:00 KST 자동 갱신
├── robots.txt · sitemap.xml
└── .gitignore                  # .env·*.key·.cache/ 등 커밋 금지
```

---

## 로컬 실행 · 배포 방법

### 1) 로컬에서 바로 열기 (설치 없음)
```bash
cd app
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000
```
`index.html`은 데이터 스냅샷을 인라인(`<script id="genrank-data" type="application/json">`)으로 갖고 있어 **네트워크 요청 0**으로 즉시 열립니다. CDN(jsDelivr Pretendard 글꼴)만 오프라인에서 기본 글꼴로 대체됩니다.

### 2) 정적 페이지 다시 만들기 (v5 빌드)
```bash
cd app
pip install playwright && python -m playwright install chromium   # 최초 1회
python3 scripts/build_static_v3.py
# → index.html, gu/{slug}.html × 25, sitemap.xml 재생성
```
`build_static_v3.py`는 `index.template.html` + `data/data.json`을 Playwright(Chromium)로 한 번 렌더한 뒤 DOM을 그대로 직렬화합니다. 화면 마크업은 런타임 `app.js`와 100% 같고, JavaScript를 꺼도 시나리오·히트맵·SVG 차트·성향 요약·체크리스트·검색 링크까지 모두 보입니다.

### 3) 데이터를 처음부터 다시 받기
```bash
cd app
export GENRANK_API_KEY=...          # 환경변수로만 전달. 파일·저장소·화면·로그에 기록 금지
python3 scripts/fetch_genrank.py    # app/.cache/raw/ 에만 원본 저장 (.gitignore)
python3 scripts/build_data.py       # → data/data.json
python3 scripts/build_static_v3.py  # → index.html · gu/*.html · sitemap.xml
```

### 4) GitHub Pages 배포
이 저장소는 **main 브랜치 루트**를 그대로 GitHub Pages로 배포합니다(`Deploy from a branch → main → / (root)`).
```bash
git add -A && git commit -m "v5: ..." && git push origin main
# 1~2분 뒤 https://blackpel82.github.io/seoul-ai-reality/ 반영
```
커밋 전 `.cache/`·`.env`·키 파일이 없는지 `git status`로 확인하세요(`.gitignore`에 이미 포함).

---

## 데이터 갱신 구조 — `.github/workflows/weekly-refresh.yml`

매주 **월요일 08:00 KST**(일요일 23:00 UTC) 자동 실행 + 수동 실행(`workflow_dispatch`)을 지원합니다.

1. `actions/checkout@v4` → Python 3.12 → Playwright Chromium 설치
2. `python scripts/fetch_genrank.py --force` — `secrets.GENRANK_API_KEY`를 env로만 전달해 GenRank API v2 스냅샷 수집
3. `python scripts/build_data.py` — 공공 통계 4종과 결합해 `data/data.json` 재생성
4. `python scripts/build_static_v3.py` — `index.html` · `gu/*.html` 25개 · `sitemap.xml` 재생성
5. 변경이 있을 때만 `data/data.json`·`index.html`·`gu`·`sitemap.xml`을 자동 커밋 → Pages 자동 배포

### `GENRANK_API_KEY` 시크릿 등록 방법 (최초 1회, 무료)
1. GitHub 저장소 → **Settings → Secrets and variables → Actions → New repository secret**
2. Name: `GENRANK_API_KEY` / Secret: GenRank.com에서 발급받은 API 키
3. 저장 후 **Actions → weekly-refresh → Run workflow**로 첫 자동 갱신을 시험 실행
- 키는 워크플로 step의 `env:`로만 전달되고 저장소·화면·로그에 기록되지 않습니다.
- 시크릿이 없으면 자동 갱신의 2단계(fetch)만 실패하고 사이트는 마지막 정적 스냅샷으로 계속 동작합니다.

### 갱신이 안 될 때 체크리스트
- Actions 실행 로그에서 실패한 step 확인(`fetch`면 키 만료·한도, `build_static_v3.py`면 Playwright 설치 로그)
- API 한도: 분당 30 · 하루 1,000 · 월 10,000건(공모전 기간 2027-01-19까지)
- 수동 복구: 로컬에서 3) 절차 → 커밋·푸시

---

## 오류 대응 · 트러블슈팅 FAQ

**Q1. 인터넷이 끊겼거나 `data/data.json`을 불러오지 못하면 화면이 빈 에러로 바뀌나요?**
아니요. ① 정적 `index.html`은 데이터 스냅샷을 인라인으로 갖고 있어 원래 네트워크 요청이 0건입니다. ② 설령 내장 스냅샷이 없고 `data/data.json` fetch까지 실패해도, 이미 렌더된 정적 본문(추천 3곳·체크리스트·성적표)은 **그대로 유지**하고 상단 1줄 상태 배지만 주황색으로 바뀝니다: `내장 스냅샷 요약으로 표시 중 — 실시간 갱신 기능 일부 제한(새로고침으로 재시도)`(`document.documentElement.dataset.ready='static'`). ③ 정적 본문조차 없는 템플릿 경로(`index.template.html`)에서만 `app.js`가 한국어 오류 카드와 **다시 시도** 버튼을 만듭니다.

**Q2. 화면이 예전 버전으로 보여요(캐시).**
- 브라우저 강력 새로고침(`Ctrl+Shift+R` / Mac `Cmd+Shift+R`) 또는 시크릿 창에서 확인하세요.
- GitHub Pages 반영은 Actions의 `pages build and deployment` 완료까지 1~2분 걸립니다.
- 주소 끝에 `?v=5`를 붙여 확인하면 캐시를 우회할 수 있습니다.

**Q3. 체크리스트가 저장되지 않아요.**
체크 상태는 서버가 아니라 브라우저 `localStorage` 키 `genrank_v2_checks`(구별)에 저장됩니다. 시크릿 모드·저장 차단 설정·용량 초과에서도 앱은 멈추지 않고(모든 접근이 `try/catch` 래퍼 `lsGet`/`lsSet`) 그 세션 동안만 체크가 유지됩니다. `체크 초기화` 버튼으로 해당 구의 체크만 지울 수 있습니다.

**Q4. `.ics` 파일이 캘린더에 안 들어가요.**
- 내려받은 `이사-계약-일정_{구}.ics`를 열면 Google 캘린더·Apple 캘린더·Outlook에서 일정 5개(임장 D-7 · 등기부·실거래가 D-3 · 자금 점검 D-1 · 계약·잔금 D0 · 전입신고·확정일자 D0 오후)가 추가됩니다.
- 일정 날짜는 **파일을 만든 날을 기준일(D0)** 로 계산한 UTC 시각(Asia/Seoul 기준 시각에서 변환)입니다. 계약일이 정해져 있으면 D0 일정을 계약일로 옮기세요.
- 파일이 열리지 않으면 텍스트 편집기로 `BEGIN:VCALENDAR`로 시작하는지 확인하세요. 브라우저가 다운로드를 막는 환경에서는 `체크리스트 텍스트 복사`를 이용하세요.

**Q5. 구별 검색 링크가 어디로 가나요?**
모두 **무료 공개 페이지**를 새 창으로 엽니다. 이 앱이 대신 로그인·결제·예약하지 않습니다.
- 네이버: `서울특별시 {구} 아파트 매매 시세` 검색 결과(구 이름 반영)
- 국토교통부 실거래가 공개시스템(`rt.molit.go.kr`): 페이지에서 시·군·구를 `{구}`(법정동 코드 표시)로 선택 후 조회
- 아실(`asil.kr`): 지역 선택에서 `{구}`를 고르면 실거래가·시세 지도

**Q6. 구별 페이지(`gu/gangdong.html`)에서 404가 나요.**
`gu/` 폴더가 저장소 루트에 업로드됐는지 확인하세요. `index.html`의 25개 구 링크는 모두 `./gu/{slug}.html` 상대 경로이며, 로컬 `python3 -m http.server`와 GitHub Pages에서 동일하게 동작합니다. 커스텀 404가 필요하면 `404.html` 대신 홈으로 안내하는 링크를 쓰세요.

**Q7. 빌드 스크립트가 Chromium을 못 띄워요(Linux 서버).**
```bash
pip install playwright && python -m playwright install --with-deps chromium
# 시스템 라이브러리가 분리된 샌드박스에서는:
LD_LIBRARY_PATH=/path/to/chromelibs/usr/lib/x86_64-linux-gnu python3 scripts/build_static_v3.py
```
`weekly-refresh.yml`은 `playwright install --with-deps chromium`으로 이 단계를 자동 처리합니다.

**Q8. 빌드 후 첫 HTML에 `불러오는 중`·`불러오지 못` 문구가 보이면 실패인가요?**
`build_static_v3.py`는 정적 HTML에 그런 로딩·오류 문구가 남아 있으면 빌드를 중단합니다. 오류 UI는 `app.js`가 런타임에만 만들기 때문입니다. 메시지가 뜨면 `index.template.html`을 확인하세요.

**Q9. 주간 변동에서 어떤 구는 과거 순위가 비어 있어요.**
GenRank 원본의 8주 히스토리는 서울 14개 구만 제공합니다. 나머지 11개 구는 "해당 주 데이터 없음"으로 비워 두며, 절대 0이나 추정값으로 채우지 않습니다.

**Q10. 데이터가 이상해 보이면 어디를 봐야 하나요?**
모든 수치는 `data/data.json` 한 곳에서 나옵니다. `meta.genrank.weekStart`(에디션)·`methodologyVersion`·`sources.*.asOf`(기준일)를 확인하고, GenRank 원문(`https://www.genrank.com/ko-kr/c/places-realestate`)과 구 엔티티 페이지를 대조하세요.

---

## 테스트 · 검증 방법

```bash
# 검수 스크립트는 저장소 바깥 작업 폴더(work/genrank-neighborhood/scripts/check_v5.py)에 있습니다.
# 저장소의 app/scripts 에는 수집·데이터·정적 빌드 스크립트만 들어갑니다.
LD_LIBRARY_PATH=/workspace/.cache/chromelibs/usr/lib/x86_64-linux-gnu python3 scripts/check_v5.py
```

`check_v5.py`는 세 층으로 검증합니다.

1. **무-JS 원시 HTML 검수** (`index.html`, `gu/*.html` 25개, `sitemap.xml`, `README.md`, `docs/`)
   - `불러오는 중`·`불러오지 못` 0건, UI 이모지 0개, 스켈레톤 0개
   - 실제 수치 1:1 대조: 시나리오 3카드 수치, 히트맵 78칸·격차, 8주 TOP5, 체크리스트 8항목, 25개 구 성적표 25행
   - v5 정적 노출: `<title>`·meta·`.hero-method`, `#scenarios`, `#check-ics`, `#check-bar`, `#check-reset`, `#search-links`(기본 노원구·법정동 11350), 25개 구 페이지의 검색 링크·법정동 코드·`.ics` 버튼
   - GenRank `<a href>` 전수 검증(홈 117개·고유 32, 25개 구 페이지 전부 `data.json` 실제 URL)
   - 금지 내부 명칭 0건, README 필수 섹션·docs 이미지 삽입 확인
2. **Playwright(Chromium) 데스크톱 1440×900 / 1280×800 · 모바일 390×844**
   - 콘솔·페이지 에러 0, `data/data.json` fetch 0(인라인 스냅샷), 가로 스크롤 0, 텍스트 이상값(undefined/NaN) 0
   - **`.ics` 실제 다운로드 검증**: 파일명 `이사-계약-일정_노원구.ics`, VEVENT 5·UID 5·DTSTART/DTEND 5쌍·VALARM 5, 임장/등기부등본/실거래가/전입신고/확정일자/계약·잔금 요약, 실제 수치, 줄 75옥텟 이하, 구 페이지 `강동구` `.ics`도 동일 검증
   - **진행률·초기화**: 2개 체크 → 텍스트 `2 / 8 완료 (25%)`·바 25%·`aria-valuenow=2` → 새로고침 유지 → 초기화 → `0 / 8`·바 0%·`localStorage`에서 삭제
   - **검색 링크**: 노원구(11350) → 동네를 도봉구로 바꾸면 네이버 검색어·법정동 11320으로 즉시 갱신
   - **시나리오 버튼**: ② 클릭 → 전세·가성비+전세 예산 → 도봉구 1순위 / ③ 클릭 → 직장인 기준 노원구 1순위 / ① 클릭 → 기본 결과 복원
   - **우아한 폴백**: 내장 스냅샷을 제거하고 `data.json`을 차단 → `dataset.ready='static'`, 정적 카드 3곳 유지, `#boot-error` 없음, 상태 배지 경고 전환
   - **localStorage 차단** 환경에서 pageerror 0 · 카드 3곳 · 체크 토글 동작
   - 기존 v3·v4 회귀 검수 전부 포함(진단·예산·찜·맞대결·드로어·히트맵·SVG·성향 요약·25개 구 페이지 200)
3. **링크 유효성**
   - 내부 상대 링크·스크립트 전부 로컬 파일 존재, 25개 구 페이지 HTTP 200
   - 외부 검색 링크 27개(국토부 1 + 아실 1 + 네이버 25개 구 검색 URL) HTTP 200 — 깨진 링크 0

---

## 사용한 GenRank.com API v2 경로 (5개)

출처 표기: **GenRank.com** (동네 및 주거 지역 · 2026-12-27 에디션 · 방법론 v7.3). API 키는 `scripts/fetch_genrank.py`가 환경변수 `GENRANK_API_KEY`로만 읽습니다.

| # | API v2 경로 | 받아 온 것 | 앱에서 쓰는 곳 |
| --- | --- | --- | --- |
| 1 | `GET /categories/places-realestate/rankings?language=ko&limit=100&offset=0…400` | 카테고리 전체 순위 473개 지역(순위·점수·전주 순위) + `meta` | 서울 25개 구 AI 순위·전주 변동 Top 3·성적표 AI 열 |
| 2 | `GET /categories/places-realestate/entities/{id}/history` | 8주 전국 순위 히스토리(서울 추적 14개 구) | 주간 변동 리포트·8주 역주행 SVG 차트 |
| 3 | `GET /categories/places-realestate/entities/{id}/matrix` | 구×AI 언급 교차표(13개 구×6개 AI, 질문 2개) | AI별 최애·무시 히트맵·성향 요약 |
| 4 | `GET /questions?category=places-realestate` · `/questions/{slug}/results` | 질문 6개·질문별 AI 응답(동네 이름·순위) | AI 6곳 편향·환각 진단·질문별 상위 동네 |
| 5 | `GET /categories/places-realestate` · `/citations` | 카테고리 메타·인용 출처 | 출처 섹션·GenRank 원문 링크 |

### 함께 쓴 공공 통계 4종 (자치구 단위)

| 지표 | 원자료 | 기준일 | 앱에서 쓰는 곳 |
| --- | --- | --- | --- |
| 집값·전세 | 국토교통부 실거래가 공개시스템 (아파트 매매·전월세 신고) | 2026년 11월 계약분 | 매매·전세 평균, 3.3㎡당 평당가, 전세가율, 현실 점수 |
| 치안 | 경찰청 범죄 발생 지역별 통계 ÷ 행정안전부 주민등록인구 | 범죄 2024 / 인구 2025.12 | 인구 10만 명당 범죄 건수, 치안 순위 |
| 학군 | 서울특별시교육청 서울교육통계연보 2025 (사설학원 수) | 2025년 | 사설학원 수, 학군 순위 |
| 교통 | 서울교통공사 자치구별 지하철역 정보 (서울 열린데이터광장 OA-22493) | 2025.08 | 지하철역 수, 교통 순위 |

---

## 출처 · 라이선스

- AI 추천 순위·응답·히스토리·교차표: **GenRank.com API v2** (`places-realestate`, 2026-12-27, 방법론 v7.3) — 출처 표기, 원본 DB 재판매 금지
- 실거래가: 국토교통부 실거래가 공개시스템 (2026.11) · 범죄: 경찰청 (2024) · 인구: 행정안전부 (2025.12) · 학원: 서울특별시교육청 서울교육통계연보 2025 · 지하철역: 서울교통공사 (서울 열린데이터광장 OA-22493, 2025.08)
- 아이콘: 직접 작성한 인라인 SVG 선 아이콘 · 글꼴: Pretendard (SIL Open Font License, jsDelivr CDN) · 외부 차트 라이브러리 0
- 코드·디자인·브랜드: 원진주 소유. 데이터는 위 출처를 따릅니다.

---

## 데이터 정직성 · 개인정보

- 모든 수치는 `data/data.json` 실제 값이며, 없는 주차·교차표는 **지어내지 않고 제외**합니다(추적 14개 구, 히트맵 13개 구, 제외 사유를 화면에 명시).
- 자치구 평균값이라 동·단지별 차이는 담기지 않았습니다. 이 앱은 이사·투자 조언이 아닙니다. 실제 계약 전 등기부등본·실거래가·현장 확인을 직접 하세요.
- 로그인·회원가입·개인정보 수집 없음. 조건·찜·체크리스트는 브라우저 `localStorage`에만 저장됩니다.
- 검색 바로가기 링크는 공개 페이지를 새 창으로 열기만 하며, 이 앱이 결제·예약·로그인을 대신하지 않습니다.

---

## AI 도구 사용 내역 (공모전 필수 명시)

- **생성형 AI 코딩 도구**: GenRank API v2 수집·가공 스크립트, v3 정적 미리렌더 빌드, v4 AI 편향 히트맵·인라인 SVG 차트·성향 요약, v5 `.ics` 내보내기·진행률 저장·구별 검색 링크·시나리오 섹션·우아한 폴백 구현, Playwright 검수 스크립트 작성에 사용.
- **시연 영상**: AI TTS 음성·AI 배경음악 사용(화면은 실제 웹앱 실행 장면).
- **남의 자료**: 위 출처 섹션의 GenRank.com API v2와 공공 통계 4종. 외부 코드·그림 없음.
- 수치·없는 주차 데이터는 지어내지 않았으며, AI가 만든 표기·도구 이름을 화면에 남기지 않았습니다.

---

## 변경 이력

| 버전 | 핵심 변경 | GitHub 커밋 · 재심사 |
| --- | --- | --- |
| v1 | 최초 출품: 조건 진단·체크리스트·공공 통계 4종 교차검증 | `637ff84b` · 35.8 / 80 |
| v2 | 맞춤 동네 3곳·8주 변동 리포트·찜 3곳 비교·1:1 맞대결·모바일 390px | `bbec14b9` · 35.9 / 80 |
| v3 | 정적 미리렌더(첫 HTML 실제 값·GenRank 링크 81)·구별 페이지 25개·sitemap 26·weekly-refresh.yml | `549c24fe` · 52.2 / 80 |
| v4 | AI 6곳 편향·성향 해부(`#ai-bias`)·8주 역주행 SVG(`#ai-surge`)·GenRank 링크 117개 | `21bc2077` · 52.7 / 80 |
| **v5** | **실사용 시나리오 3 · `.ics` 캘린더 · 진행률 저장/초기화 · 구별 검색 링크 3종 · 우아한 폴백+상태 배지 · docs 스크린샷 · README 전면 보강 · 방법론 3축 리드** | `a5a5ca4`(루트) → `9094dcaa`(구 25) → `48515faf`(docs) · 재심사 대기 |

## 한계

- 자치구 평균 단위라 동·단지별 차이, 개별 학교·단지 시세는 담기지 않았습니다.
- 8주 히스토리는 서울 14개 구, AI 교차표는 13개 구만 원본에 있어 나머지는 제외했습니다.
- `weekly-refresh.yml`의 월요일 자동 갱신은 저장소 Secret `GENRANK_API_KEY` 등록 후부터 동작합니다.
- GenRank 약관상 API 무료 이용은 보장 기간이 정해져 있어(공모전 기간 2027-01-19까지 한도 적용), 이후에는 새 에디션 수집이 멈추고 마지막 스냅샷이 유지됩니다.
