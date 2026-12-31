# AI가 밀어준 동네, 진짜 살 만할까? — 서울 동네 현실 판독기 (v3 · 정적 미리렌더)

> **전세 만기 D-30, AI가 추천한 동네에 계약금 넣기 직전이라면** — 누구랑 살지·예산만 고르세요.
> 서울 25개 구 중 **내 조건 맞춤 동네 3곳**, **이사·계약 전 3분 체크리스트 8항목**, **주간 변동 리포트**가 바로 나옵니다.

GenRank.com 개발·영상 공모전 2027 (개발 트랙) 출품작 · 참가번호 **1055** · 원진주
원본 AI 추천 데이터: **GenRank.com — 동네 및 주거 지역 (`places-realestate`)**, 에디션 `2026-12-27`, 방법론 v7.3
배포(라이브): **https://blackpel82.github.io/seoul-ai-reality/** · 저장소: https://github.com/blackpel82/seoul-ai-reality
시연 영상: https://youtu.be/d_dOsK0VTCw · 쇼츠: https://youtube.com/shorts/hzsRAsZPYnQ

---

## 0. 한눈에 — v2 심사평(35.9 / 80) 감점을 v3에서 어떻게 없앴나

| 심사에서 지적된 것 | v3에서 바꾼 것 | 증빙 위치 |
|---|---|---|
| **첫 HTML에 GenRank 링크가 1개뿐** — 구별 원문 링크가 JS로 붙음 | 빌드 타임 정적 미리렌더: `index.html` 첫 HTML에 **genrank.com 원문 `<a href>` 81개**(고유 32개: 카테고리·구 25·질문 6), 각 `gu/*.html`에 **11개**(고유 8개) | `index.html`, `gu/*.html`, `scripts/build_static_v3.py` |
| **새 주 자동 갱신 장치 없음** | `.github/workflows/weekly-refresh.yml` — 매주 월요일 08:00 KST 자동 수집 → `data.json` → 정적 HTML 재생성 → 바뀐 경우만 자동 커밋·배포 | `.github/workflows/weekly-refresh.yml` |
| **구별 별도 페이지 없음(`?gu=` 쿼리뿐)** | 서울 25개 구 **실제 정적 파일 `gu/{slug}.html`** (예: `gu/gangdong.html`). 구마다 고유 `<title>`·`description`·`og:*`·`canonical`·JSON-LD, 홈에서 `./gu/*.html` 직접 링크 25개, `sitemap.xml` = 홈 + 25개 구 = **26개 정적 URL** | `gu/`, `sitemap.xml` |
| **첫 HTML에 "불러오는 중…", "데이터를 불러오지 못했어요"가 그대로 있어 실패 화면으로 오판** | 정적 HTML에 로딩·스켈레톤·오류 문구를 **하나도 두지 않음**. 첫 HTML에 기본 결과(학부모·매매 15억 → 노원구·강동구·은평구) · 관악·강동·도봉 반전 요약 · 8주 변동 Top 3 · 체크리스트 8항목 실수치 · 25개 구 성적표 25행을 **실제 값으로 미리 렌더**. 오류 UI는 `app.js`가 런타임에만 생성 | `index.html` 0번 검수 참고 |
| **이모지를 아이콘으로 사용** | UI 이모지 **0개**. 단색 인라인 SVG 선 아이콘(stroke 1.7)으로 교체 — 조건 칩 4·체크리스트 8·모바일 내비 4·찜 하트·닫기·빈 상태 | `index.html`, `app.js`, `styles.css` |
| **모바일 화면 자료 부족** | 390×844 모바일 홈·체크리스트·구 페이지 스크린샷을 저장소에 포함(아래 6번) | `preview/v3_mobile_*.png` |
| **첫 화면이 뜨는 순간이 약하고 설명이 김** | 히어로를 "전세 만기 D-30 … 계약금 넣기 직전" 상황으로 좁히고 문단을 줄임. 재방문 이유 추가: **이어서 하기**(저장된 체크리스트 진행률) + **최근 본 동네** + 카드마다 전주 대비 변동 배지 | `#diag`, `#resume-row` |
| **빈 결과·느린 응답·오류 처리** | 인라인 데이터 스냅샷으로 **네트워크 요청 0**(즉시 렌더). 폴백 fetch 경로에만 스켈레톤 → 한국어 오류 카드 + "다시 시도". 예산 안 구가 없으면 빈 상태 카드(예산 넓히기/조건 초기화) | 4번 항목 |

---

## 1. 무엇인지

"서울에서 살기 좋은 동네는 어디?"라고 AI에게 물으면 AI는 자신 있게 동네 이름을 줄줄이 뽑습니다. 하지만 그건 **AI가 그 이름을 얼마나 자주, 앞에서 말했는지**를 점수로 바꾼 것이지, 그 동네가 **진짜 살기 좋은지**를 계산한 값이 아닙니다.

GenRank.com의 `동네 및 주거 지역` 순위(473개 지역, AI 6곳 × 질문 6개 × 4주)를 국토교통부 실거래가·경찰청 범죄통계·서울교육통계연보·서울교통공사 통계와 1:1로 맞대어, **"그래서 나는 어디로 가야 하고, 계약 전에 무엇을 확인해야 하는가"**까지 이어 주는 정적 웹앱입니다.

- AI가 1위로 밀어준 **관악구**는 학부모 기준 **19위**, 직장인 기준 **22위**로 밀려납니다(사설학원 460곳=14위, 지하철역 4개=22위).
- AI 서울 12위였던 **도봉구**는 전세·가성비 기준 **1위**, 3.3㎡당 2,983만원(서울 1위 저렴).
- AI 서울 14위 **강동구**는 학부모 기준 **2위**(▲12), 치안 4위(10만 명당 2,257건).
- 2026-12-27 주 AI 순위 최다 상승은 **종로구 ▲82**(전국 221→139위), 최다 하락은 **서대문구 ▼31**, **광진구**는 전국 141위로 신규 진입.

### 3번의 클릭으로 끝나는 흐름
1. **첫 화면(스크롤 없이)**: 누구랑 사나요?(학부모·직장인·전세·가성비·치안 4개 칩) + 예산(매매/전세 슬라이더) → `내 동네 3곳 + 체크리스트 받기`.
2. **결과 카드 3장**: 현실 점수·서울 순위·AI 서울 순위·전주 대비 변동·실제 수치 7종·강점/주의·GenRank 원문 링크 → 카드의 `체크리스트 만들기` / `성적표`(드로어) / `찜`.
3. **체크리스트 8항목**: 선택한 구의 실제 수치가 문장 안에 들어 있고, 체크는 `localStorage`에 저장(구별), 진행률 바·텍스트 복사. `찜` 2~3곳은 비교표와 1:1 맞대결로 이어짐.

---

## 2. 실행 방법 · 라이브 주소

정적 사이트입니다. 서버 런타임·데이터베이스가 없습니다.

- **라이브**: https://blackpel82.github.io/seoul-ai-reality/
- **구별 페이지 예시**: https://blackpel82.github.io/seoul-ai-reality/gu/gangdong.html
- **로컬 실행**:
  ```bash
  cd app
  python3 -m http.server 8000      # 브라우저에서 http://localhost:8000
  ```
  `index.html`은 데이터 스냅샷을 인라인으로 갖고 있어 네트워크 없이도 그대로 열립니다.

### 정적 페이지 다시 만들기 (v3 빌드)
```bash
cd app
python3 scripts/build_static_v3.py
# → index.html, gu/{slug}.html × 25, sitemap.xml 재생성
```
- `scripts/build_static_v3.py`는 `index.template.html` + `data/data.json`을 Playwright(Chromium)로 한 번 렌더한 뒤 **DOM을 그대로 직렬화**해 정적 HTML을 만듭니다. 화면 마크업은 런타임 `app.js`와 100% 동일하고, 결과 HTML에서 JavaScript를 꺼도 모든 수치·링크가 그대로 보입니다.
- 데이터를 처음부터 다시 받으려면(API 키는 환경변수로만):
  ```bash
  export GENRANK_API_KEY=...          # 절대 파일·저장소에 기록하지 않음
  python3 scripts/fetch_genrank.py    # app/.cache/raw/ 에만 원본 저장 (.gitignore)
  python3 scripts/build_data.py       # → data/data.json
  python3 scripts/build_static_v3.py  # → index.html · gu/*.html · sitemap.xml
  ```

### 검수 스크립트
```bash
# work/genrank-neighborhood 에서
LD_LIBRARY_PATH=/workspace/.cache/chromelibs/usr/lib/x86_64-linux-gnu python3 scripts/check_v3.py
```
- 무-JS 원시 HTML 검수(34개) + Playwright 데스크톱 1440×900 / 모바일 390×844 검수(57개) = **91개 전부 통과**. 결과는 9번 항목.

---

## 3. 사용한 GenRank.com API v2 경로 (5개)

출처 표기: **GenRank.com** (동네 및 주거 지역 · 2026-12-27 에디션 · 방법론 v7.3). API 키는 `scripts/fetch_genrank.py`가 환경변수 `GENRANK_API_KEY`로만 읽으며 저장소·화면·로그에 기록되지 않습니다.

| # | API v2 경로 | 받아 온 것 | 앱에서 쓰는 곳 |
|---|---|---|---|
| 1 | `GET /categories/places-realestate/rankings?language=ko&limit=100&offset=0…400` | 카테고리 전체 순위 473개 지역(순위·점수·전주 순위 `previous_rank`) + `meta` | 서울 25개 구 AI 순위·점수·전주 변동 Top 3·성적표 AI 열·구별 페이지 |
| 2 | `GET /categories/places-realestate/matrix?language=ko&limit=30` | AI 6개 surface별 4주 언급 횟수(상위 30개 지역) | "AI 6곳은 서로 다른 동네를 추천" 히트맵·성적표 상세 |
| 3 | `GET /categories/places-realestate/questions?language=ko&limit=50` · `GET /questions/{slug}/results?language=ko` (질문 6개: `neighborhoods-live-ko`, `places-live-families-ko`, `areas-offer-value-homebuyers-ko`, `realestate-best-general`, `realestate-best-general-2`, `realestate-best-general-3`) | 질문별 랭킹 점수·질문별 모델 언급/평균 순위·모델별 한 줄 추천 | 질문별 상위 동네 카드(질문 6개 원문 링크)·모델별 한 줄 추천·드로어 "질문별 AI 반응" |
| 4 | `GET /categories/places-realestate/history?language=ko&top=20&weeks=8` | 최근 8주(2026-11-08~2026-12-27) 전국 순위 추이(서울 추적 14개 구) | 측정 주 드롭다운·주간 변동 리포트·드로어 8주 스파크라인 |
| 5 | `GET /categories/places-realestate?language=ko` · `GET /categories/places-realestate/citations?language=ko&limit=20&urls=3` | 카테고리 상세(에디션·질문 수·엔티티 수) · AI가 인용한 출처 도메인 상위 | 카테고리 메타·"AI는 어디를 보고 추천했나" 인용 출처·출처 카드 |

- 원본 응답에는 `GET /regions?language=ko`(지역 인덱스)도 함께 받지만 화면 값에는 쓰지 않습니다.
- 앱의 모든 GenRank 링크(`/c/places-realestate`, `/e/{구}`, `/q/{질문}`)는 `data/data.json`에 저장된 **실제 URL 그대로**이며 가짜 슬러그가 없습니다(검수에서 전수 확인).
- 없는 주·구의 값은 지어내지 않습니다. 과거 7개 주는 히스토리 추적 14개 구만 원본에 있어 그 14개 구만 표시하고, 나머지 11개 구는 "전주 데이터 없음"으로 둡니다. `previous_rank = 474`(473개 지역 밖, 광진구)는 변동 수치 대신 "신규 진입"으로 표시합니다.

### 함께 쓴 공공 통계 4종 (자치구 단위)
| 지표 | 원자료 | 기준일 | 원문 |
|---|---|---|---|
| 집값·전세 | 국토교통부 실거래가 공개시스템 (아파트 매매·전월세 신고) | 2026년 11월 계약분 | https://silgorae.com/reports/monthly/2026-11/ |
| 치안 | 경찰청 범죄 발생 지역별 통계(2024) ÷ 행정안전부 주민등록인구(2025.12) | 2024년 / 2025년 12월 | https://dongnescore.com/ranking/safety/seoul/ |
| 학군 | 서울특별시교육청 서울교육통계연보 2025 — 사설학원 수(서울 15,886곳) | 2025년 | https://bokduckbbang.com/rank/2025-seoul-gu-academy-per-student/ |
| 교통 | 서울교통공사 자치구별 지하철역 정보 (서울 열린데이터광장 OA-22493, 289개 역) | 2025-08-04 파일 | https://data.seoul.go.kr/dataList/OA-22493/S/1/datasetView.do |

---

## 4. 빈 결과 · 느린 응답 · API 오류 처리

| 상황 | 처리 방식 | 어디서 |
|---|---|---|
| **느린 네트워크 / JS 로딩 중** | `index.html`에 데이터 스냅샷이 인라인이라 첫 화면은 HTML만 받으면 바로 완성되고, `data.json`을 기다리는 동안 스켈레톤이 보이는 일이 없습니다. 인라인 데이터가 없는 폴백 경로(예: `index.template.html` 단독)에서만 스켈레톤(결과 카드·변동 Top3·순위·주간 리스트, `aria-busy`)을 표시 | `scripts/build_static_v3.py`, `app.js` `renderSkeletons()` |
| **데이터 로드 실패** | 인라인 스냅샷이 없고 `data/data.json` fetch가 실패하면, 그때만 `app.js`가 오류 카드("데이터를 불러오지 못했어요" + 안내 + **다시 시도** 버튼)를 런타임에 만들어 보여 줍니다. 정적 HTML 본문에는 이 문구가 없습니다. "다시 시도"를 누르면 재요청 후 정상 복구 | `app.js` `showBootError()` / `boot()` |
| **조건에 맞는 동네가 0곳**(예: 전세 3억) | 빈 결과로 끝내지 않고 **빈 상태 카드**: "이 예산 안에는 맞는 동네가 없어요 → 가장 저렴한 구(도봉구, 평균 전세 3.8억)부터 들어와요" + **예산 넓히기(+0.5억)** 버튼(자동으로 가장 가까운 예산으로 조정) + **조건 초기화** 버튼 | `app.js` `emptyStateHtml()` |
| **없는 주·구 데이터** | 지어내지 않고 "해당 주 데이터 없음 / 추적 대상 14개 구" 안내 문구로 대체 | `app.js` `weekInfo()` · `renderWeekly()` |
| **localStorage 불가(시크릿 모드 등)** | 조건·찜·체크리스트 저장은 전부 `try/catch` 래퍼(`lsGet/lsSet`) — 저장이 안 돼도 앱은 그대로 동작 | `app.js` |
| **API 쿼터·일시 오류(429/503)** | `fetch_genrank.py`가 `Retry-After`만큼 최대 5회 재시도, 실패 시 그 상태를 남기고 종료(워크플로우도 실패로 표시) | `scripts/fetch_genrank.py` |

---

## 5. 주간 자동 갱신 — `.github/workflows/weekly-refresh.yml`

- **언제**: 매주 월요일 08:00 KST (`cron: "0 23 * * 0"`, UTC 일요일 23:00) + 수동 실행(`workflow_dispatch`).
- **무엇을**: ① `fetch_genrank.py --force` 로 GenRank API v2 새 에디션 수집(`secrets.GENRANK_API_KEY`) → ② `build_data.py` 로 `data/data.json` 재생성 → ③ `build_static_v3.py` 로 `index.html`·`gu/*.html` 25개·`sitemap.xml` 재생성 → ④ **바뀐 파일이 있을 때만** `chore(data): GenRank {주} 자동 갱신 — 정적 HTML·구별 페이지 재생성` 커밋으로 `main`에 push → GitHub Pages 자동 배포.
- **권한**: `permissions: contents: write` 만 사용. API 키는 워크플로우 `env`로만 전달됩니다.
- **준비**: 저장소 Settings → Secrets and variables → Actions → `GENRANK_API_KEY` 등록.
- 지난주 순위를 덮어쓰지 않고 `{YYYY-MM-DD} 주` 에디션으로 쌓이도록 `data.json`의 `meta.genrank.weekStart`·`gu[].history`를 그대로 따라갑니다. 새 데이터가 아직 공개되지 않아 값이 같으면 "변경 없음"으로 끝납니다.

---

## 6. 화면 스크린샷 (저장소 포함)

**데스크톱 1440×900 — 홈 (정적 미리렌더 첫 화면)**
![v3 데스크톱 홈](preview/v3_desktop_home.png)

**모바일 390×844 — 홈**
![v3 모바일 홈](preview/v3_mobile_home.png)

**구별 전용 정적 페이지 — `gu/gangdong.html` (데스크톱)**
![강동구 전용 페이지](preview/v3_gu_gangdong.png)

추가: `preview/v3_mobile_gu_gangdong.png`(모바일 강동구 전용 페이지), `preview/v3_desktop_checklist.png`(체크리스트 8항목). 전체 길이 캡처와 드로어·이어서 하기·폴백 오류 화면은 검수 산출물(`work/genrank-neighborhood/preview/v3_*.png`)에 있습니다.

---

## 7. 출처

- **AI 추천 순위: 출처: GenRank.com** — 동네 및 주거 지역(`places-realestate`), 2026-12-27 에디션(주차 2026-53), 방법론 v7.3, 473개 지역. GenRank.com API v2로 수집한 값만 사용했습니다.
- 국토교통부 실거래가 공개시스템 (2026년 11월 계약분)
- 경찰청 범죄 발생 지역별 통계 (2024년) / 행정안전부 주민등록인구 (2025년 12월)
- 서울특별시교육청 서울교육통계연보 2025 (사설학원 수)
- 서울교통공사 자치구별 지하철역 정보 (서울 열린데이터광장 OA-22493, 2025-08-04 파일)

※ 자치구 평균값이라 동·단지별 차이는 담기지 않았습니다. 이 앱은 이사를 권하거나 투자 조언을 하는 도구가 아니며, 실제 계약 전에는 등기부등본·실거래가·현장 확인을 직접 해야 합니다.

---

## 8. v3 정적 구조

| 경로 | 내용 |
|---|---|
| `index.html` | v3 홈 — 정적 미리렌더(218K자). 기본 조건 결과 3곳·반전 요약·주간 변동 Top 3·체크리스트 8항목·25개 구 성적표 25행·GenRank 원문 링크 81개·`gu/*.html` 링크 25개·인라인 데이터 스냅샷(`<script id="genrank-data">`) |
| `index.template.html` | 빌드 원본 템플릿(빈 컨테이너 골격). `build_static_v3.py`가 이걸 렌더해 `index.html`을 만듭니다 |
| `gu/{slug}.html` × 25 | 구별 전용 정적 페이지 — 고유 `title`·`description`·`og:*`·`canonical`·JSON-LD, AI 순위·전주 변동·8주 추이 스파크라인·현실 지표 4종·판정·체크리스트 8항목(같은 `localStorage` 키로 메인과 진행률 공유)·GenRank 원문 11개·홈/인근 구 링크 |
| `styles.css` | 서울 도시 매거진 톤 + v3 SVG 아이콘·구 페이지 스타일 |
| `app.js` | 정적 HTML 위에 입히는 인터랙션(조건·예산·찜·맞대결·체크리스트·드로어·공유) + 폴백 로더·오류 카드 |
| `sitemap.xml` | 홈 + `gu/*.html` 25개 = **26개 정적 URL** |
| `data/data.json` | GenRank 스냅샷 + 공공 통계 4종(키·원문 응답 없음) |
| `scripts/fetch_genrank.py` | GenRank API v2 수집(`GENRANK_API_KEY` 환경변수만) — `rankings_all` 전체 페이지 병합 포함 |
| `scripts/build_data.py` | 원본 + 공공 통계 → `data/data.json` |
| `scripts/build_static_v3.py` | **v3 정적 미리렌더 빌드** — `index.html`, `gu/*.html`, `sitemap.xml` |
| `.github/workflows/weekly-refresh.yml` | 주간 자동 갱신 워크플로우 |
| `preview/v3_*.png` | v3 데스크톱·모바일·구 페이지 스크린샷 |
| `assets/` · `robots.txt` · `.gitignore` | 파비콘·OG 카드, 크롤링 허용, `.cache/`·키 제외 |

### 구별 페이지 주소 (25개)
`gu/gangnam.html` 강남구 · `gu/gangdong.html` 강동구 · `gu/gangbuk.html` 강북구 · `gu/gangseo.html` 강서구 · `gu/gwanak.html` 관악구 · `gu/gwangjin.html` 광진구 · `gu/guro.html` 구로구 · `gu/geumcheon.html` 금천구 · `gu/nowon.html` 노원구 · `gu/dobong.html` 도봉구 · `gu/dongdaemun.html` 동대문구 · `gu/dongjak.html` 동작구 · `gu/mapo.html` 마포구 · `gu/seodaemun.html` 서대문구 · `gu/seocho.html` 서초구 · `gu/seongdong.html` 성동구 · `gu/seongbuk.html` 성북구 · `gu/songpa.html` 송파구 · `gu/yangcheon.html` 양천구 · `gu/yeongdeungpo.html` 영등포구 · `gu/yongsan.html` 용산구 · `gu/eunpyeong.html` 은평구 · `gu/jongno.html` 종로구 · `gu/jung.html` 중구 · `gu/jungnang.html` 중랑구

구 페이지 주소는 `gu/구-슬러그.html` 정적 파일이며, 기존 `?gu=구이름`·`#gangdong` 딥링크도 계속 동작합니다(드로어 열림 + 구 전용 페이지 링크 제공).

---

## 9. 검수 결과 (v3) — 91 / 91 통과

**무-JS 원시 HTML 검수** (`lxml`으로 JavaScript 없이 파싱)
- `index.html`: "불러오는 중" 0건 · "불러오지 못" 0건 · UI 이모지 0개 · 스켈레톤 0개
- genrank.com 원문 `<a href>` **81개**(고유 32) · `./gu/*.html` 링크 **25개**
- 실제 값: 기본 추천 3곳 노원구·강동구·은평구 카드 / 1순위 카드 4,034만·52.7%·2,069건·740곳·13개 / 변동 Top 3 종로구 ▲82·용산구 ▲41·강남구 ▲14 / 주간 변동 리스트 25행 / 체크리스트 8항목(실수치 포함) / 성적표 25행 / 반전 요약(관악구 19위·도봉구 2,983만원·강동구 2위 ▲12) / 인라인 데이터 스냅샷
- `gu/gangdong.html`·`gu/gwanak.html`: 이모지 0 · 고유 title/description/canonical · 실제 지표(5,940만·61.9%·2,257건·750곳·15개 / 4,044만·62.8%·3,463건·460곳·4개) · genrank.com 링크 11개 · 체크리스트 8항목 · 홈·인근 구 링크 · 주간 변동 섹션 · 관악구 8주 스파크라인 8주
- 25개 구 파일 전부: 고유 title 25 · description 25 · canonical 25 · 이모지 0
- `sitemap.xml`: 26개 정적 URL(`?gu=` 없음)

**Playwright 검수** (Chromium)
- 데스크톱 1440×900: 콘솔·페이지 에러 0 · `data.json` fetch 0건 · 가로 스크롤 0 · 이상값(undefined/NaN) 0 · SVG 선 아이콘 38개(stroke 1.7) · GenRank 링크 전부 `data.json` 실제 URL
- 인터랙션: 조건 칩(전세·가성비 → 도봉구 포함 3곳) · 예산 슬라이더(매매 8억 → 예산 안 구) · 전세 3억 빈 상태 → 예산 넓히기 → 조건 초기화 · 찜 2곳 → 찜 바·비교표 · 체크리스트 8항목·2/8 진행률·텍스트 복사 `[x]` · 새로고침 후 유지 · **이어서 하기** 칩 · 성적표 정렬(3.3㎡당 → 도봉구) · 측정 주 2026-12-20(추적 14개 구·금천구 ▲22) · 학부모 1위 노원구 · 순위 행 클릭 → 드로어 + 전용 페이지 링크 · **최근 본 동네** 칩
- 구 페이지: 25개 전부 HTTP 200 & h1 렌더 · 콘솔 에러 0 · 체크박스 2개 → 2/8 · 새로고침 유지 · **메인 앱과 체크리스트 진행률 공유**
- 폴백 경로(`index.template.html`): 스켈레톤 42개·`aria-busy` 6 · `data.json` 차단 시 런타임 오류 카드 + 다시 시도 → 정상 복구
- 모바일 390×844: 콘솔 에러 0 · 가로 스크롤 0 · 하단 내비 SVG 4개 · CTA 44px · 첫 화면 CTA 노출 · 칩 탭 동작 · 25개 구 페이지 200 · 구 페이지 가로 스크롤 0

---

## 10. 데이터 정직성 · 개인정보
- 숫자는 하나도 지어내지 않았고, 모든 지표에 원자료·기준일·한계를 화면에 표기했습니다.
- 동 단위 추천(신림·봉천·잠실 등)은 해당 자치구 기준으로 판정하고 `신림 → 관악구`처럼 매핑을 그대로 보여 줍니다.
- 로그인·회원가입·결제·광고·서버 전송 없음. 조건·찜·체크리스트·최근 본 동네는 브라우저 `localStorage`(`genrank_v2_cond`, `genrank_v2_basket`, `genrank_v2_checks`, `genrank_v2_checklist_gu`, `genrank_v2_week`, `genrank_v3_recent`)에만 저장되고, 공유는 클립보드·Canvas로만 동작합니다.
- API 키는 저장소 어디에도 없습니다(`.cache/`·`.env*`·`*.key`는 `.gitignore`).

## 11. AI 도구 사용 내역 (공모전 필수 명시)
- **AI가 한 일**: GenRank API v2 수집·가공 스크립트, v3 정적 미리렌더 빌드·프론트엔드(HTML/CSS/JS)·카피 다듬기, Playwright 검수 스크립트 작성. 개발 도구: Claude Code 계열 코딩 에이전트 + Playwright(Chromium).
- **사람이 정한 것**: 출품 컨셉·제목·부제, "전세 만기 D-30…" 히어로 문구 방향, 페르소나 4종과 가중치, 공공 통계 채택 기준, v2 심사평 반영 방향(v3 정적 미리렌더), 제출.
- **AI가 하지 않은 일**: 현실 지표 수치를 만들어 내거나 추정하지 않았고, 원본에 없는 주차의 순위·변동을 지어내지 않았습니다. 실행 시점에 AI에게 새 질문을 보내 추천을 생성하는 기능은 없습니다(모든 AI 값은 2026-12-27 에디션 스냅샷).
