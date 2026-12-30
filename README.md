# 🏠 AI가 밀어준 동네, 진짜 살 만할까?

> **AI 6곳이 추천한 서울 동네, 집값·치안·학군·교통으로 진짜 살 만한지 뒤집어 봅니다**

GenRank.com **개발·영상 공모전 2027 (개발 트랙)** 출품작 · 참가번호 **1055** · 원진주
원본 AI 추천 데이터: [GenRank.com — 동네 및 주거 지역(places-realestate)](https://www.genrank.com/ko-kr/c/places-realestate) (에디션 2026-12-27, 방법론 v7.3)

---

## 1. 기획 의도 — 왜 만들었나

"서울에서 살기 좋은 동네는 어디?"라고 AI에게 물으면, AI는 꽤 자신 있게 동네 이름을 줄줄이 뽑아 줍니다. 하지만 그 추천은 **AI가 그 이름을 얼마나 자주, 얼마나 앞에서 말했는가**를 점수로 바꾼 것이지, 그 동네가 **진짜 살기 좋은지**를 계산한 값은 아닙니다.

GenRank.com의 *동네 및 주거 지역* 순위는 6개 AI 서비스(GPT-6 Luna·네이버 AI 브리핑·Claude Haiku 5.5·Gemini 3.5 Flash-Lite·구글 AI 개요·네이버 AI 탭)가 6개 질문에 답한 내용을 4주간 반복 측정해 만든 **AI 편애 지도**입니다. 이 앱은 그 지도를 **현실 통계로 반대로 판독**합니다.

- AI가 1위로 밀어준 관악구는 학부모 기준 **19위**, 직장인 기준 **22위**로 밀려납니다. (사설학원 460곳=14위, 지하철역 4개=22위)
- AI가 서울 12위로만 언급한 도봉구는 전세·가성비 기준 **1위**로 올라섭니다. (3.3㎡당 2,983만원)
- AI가 7위로 뽑은 서초구는 전세·가성비 기준 **25위**로 내려갑니다. (3.3㎡당 9,860만원)

## 2. 사용자 문제 — 누구의 어떤 질문을 푸는가

| 사용자 상황 | 앱이 해 주는 일 |
| --- | --- |
| 중·고등 자녀를 둔 학부모 | 학군(학원가)·치안·교통·집값 부담을 가중한 **학부모 기준 순위**와 동네별 성적표 |
| 사회초년생·1인 직장인 | 교통·전세 부담 중심의 **직장인 기준 순위** |
| 예산이 빠듯한 전세·매수자 | 평당가·전세가·전세가율로 본 **전세·가성비 순위** |
| 안전을 최우선하는 사람 | 인구 10만 명당 범죄 건수 중심 **치안·안심 순위** |
| 두 동네를 고민하는 사람 | **1:1 맞대결 비교기** (예: 관악구 vs 강동구) |

핵심 인터랙션:

1. **첫 화면 훅 + 1클릭 필터** — 4가지 현실 기준 버튼을 누르는 순간 AI 추천 순위가 현실 순위로 **실시간 뒤집힘(FLIP 애니메이션)**. `▲ +12위`, `▼ -18위`, `AI 거품 주의`, `숨은 알짜` 배지가 붙습니다.
2. **AI 6곳 동네 추천 비교** — 6개 모델별·질문별 언급 횟수 히트맵, 모델별 '한 줄 추천'(질문마다 가장 먼저 부른 동네), 질문별 GenRank 상위 동네.
3. **동네별 현실 성적표 드로어** — AI 순위·점수·원본 링크 vs 집값·치안·학군·교통 + 8주 순위 추이 + 모델별 언급 + 질문별 반응 + **한 줄 현실 판정**.
4. **두 동네 1:1 맞대결** — AI 추천은 A, 현실은 B일 때 "AI 추천이 뒤집혔습니다" 배너까지.
5. **결과 공유** — `?mode=parent` 공유 URL 복사, 단톡방 공유 문구 복사, **Canvas PNG 결과 카드 저장**.

## 3. 데이터의 새 쓰임

GenRank의 AI 추천 순위는 원래 "AI가 무엇을 추천하는가"를 보여 주는 데이터입니다. 이 앱은 그 순위를 **서울 25개 자치구 × 공공 통계 4종**의 좌표계에 다시 올려서, 다음을 계산합니다.

- 지표별 서울 25개 구 순위 → 1위 100점·25위 0점 선형 점수
- 조건(페르소나)별 가중 합산 점수와 현실 순위
- **AI 서울 순위 − 현실 순위 = 순위 변동(Δ)** → `AI 거품 주의`(AI 상위 5위인데 현실 10위 밖, 또는 8계단 이상 하락), `숨은 알짜`(AI 10위 밖인데 현실 6위 안, 또는 8계단 이상 상승)
- 같은 동네의 8주 AI 순위 추이(GenRank history)와 모델별 언급 편중도

가중치(전부 공개, `data/data.json`·화면 05번 섹션에 동일 표기):

| 기준 | 집값 부담 | 전세 부담 | 전세가율 | 치안 | 학군 | 교통 |
| --- | --- | --- | --- | --- | --- | --- |
| 👨‍👩‍👧 중·고등 학부모 | 15% | – | – | 25% | 45% | 15% |
| 🧑‍💻 직장인 1인 | – | 25% | – | 15% | 15% | 45% |
| 💰 전세·가성비 | 40% | 30% | 15% | – | – | 15% |
| 🛡️ 치안·안심 최우선 | 15% | – | – | 60% | 10% | 15% |

## 4. 데이터 출처와 기준일

### 4.1 AI 추천 데이터 — GenRank.com API v2

| 항목 | 내용 |
| --- | --- |
| 카테고리 | `places-realestate` (동네 및 주거 지역), 473개 지역·엔티티 |
| 에디션 | `week_start` **2026-12-27** (주차 2026-53), 직전 에디션 2026-12-20 |
| 방법론 | `methodology_version` **7.3** |
| 질문 | 6개 — 가장 살기 좋은 동네는 어디인가? / 가족이 살기 가장 좋은 동네는? / 내 집 마련에 가성비 좋은 지역은? / 사회초년생이 자취하기 좋은 동네 추천해 줘 / 신혼부부가 살기 좋은 동네 어디야? / 전원주택 짓고 살기 좋은 지역 추천해 줘 |
| 측정 패널 | GPT-6 Luna(25) · 네이버 AI 브리핑(23) · Claude Haiku 5.5(19) · Gemini 3.5 Flash-Lite(16) · 구글 AI 개요(9) · 네이버 AI 탭(8) — 괄호는 가중치 |
| 원본 링크 | 카테고리 `https://www.genrank.com/ko-kr/c/places-realestate`, 엔티티 `https://www.genrank.com/ko-kr/e/{slug}`, 질문 `https://www.genrank.com/ko-kr/q/{slug}` |

수집한 API 응답(모두 실제 호출 결과, `app/.cache/raw/`에만 저장·git 제외):

- `/categories/places-realestate/rankings?language=ko` (offset 0~400, 473개 전체)
- `/categories/places-realestate/matrix?language=ko&limit=30` (상위 30개 × 6개 모델 언급/시도)
- `/categories/places-realestate/questions?language=ko` 및 6개 질문별 `/questions/{slug}/results?language=ko` (모델별 응답 텍스트·언급 엔티티·인용 출처·`cells_4w`)
- `/categories/places-realestate/history?language=ko&top=20&weeks=8` (8주 순위 추이)
- `/categories/places-realestate/citations?language=ko&limit=20&urls=3` (AI가 인용한 출처)
- `/categories/places-realestate`, `/regions?language=ko`(서울은 지역 인덱스 질문이 0개임을 확인)
- `/categories/places-cafes/rankings`, `/categories/places-study-cafes/rankings` (연계 카테고리 확인용)

### 4.2 현실 동네 지표 — 공공 통계 4종 (자치구 단위)

| 지표 | 원자료 | 기준일 | 이 앱에서 쓰는 값 | 원문/집계 링크 |
| --- | --- | --- | --- | --- |
| **집값·전세** | 국토교통부 실거래가 공개시스템 (아파트 매매·전월세 신고) | **계약일 2026년 11월** 확정 신고분, 해제 거래 제외 (집계일 2026-12-30) | 평균 매매가(억), 3.3㎡당 매매가(만원), 순수 전세 평균(억), 전세가율(=전세÷매매, 원문 반올림 값 기준) | 실거래가Pro 월간 리포트 `https://silgorae.com/reports/monthly/2026-11/` |
| **치안** | 경찰청 범죄 발생 지역별 통계(2024년) ÷ 행정안전부 주민등록인구(2025년 12월) | 범죄 **2024년** / 인구 **2025년 12월** | 인구 10만 명당 범죄 건수 (전체 범죄 합산), 동네스코어 전국 상대 점수(0~100) 참고값 | 동네스코어 서울 치안 순위 `https://dongnescore.com/ranking/safety/seoul/` (2026-10-04 갱신) |
| **학군** | 서울특별시교육청 **서울교육통계연보 2025** 사설학원 수 (학원법 등록 학원, 교습소 제외, 서울 합계 15,886곳) | **2025년** | 자치구별 사설학원 수 | 서울 열린데이터광장 '학생 1만명당 사설학원수' 게시 원자료 정리: `https://bokduckbbang.com/rank/2025-seoul-gu-academy-per-student/` |
| **교통** | 서울교통공사 **자치구별 지하철역 정보** (서울 열린데이터광장 OA-22493, 실제 CSV 내려받아 집계) | **2025-08-04 파일** (서울교통공사 관리 289개 역) | 자치구별 지하철역 수(환승 노선별 각 1건) | `https://data.seoul.go.kr/dataList/OA-22493/S/1/datasetView.do` |

**표기 원칙**
- 숫자는 하나도 지어내지 않았고, 모든 값은 위 원문 표/파일에서 확인한 값만 씁니다.
- 동 단위 추천(신림·봉천·잠실·가양3동 등)은 해당 **자치구(관악구·송파구·강서구 등) 기준**으로 판정하고, 화면에서 `신림 → 관악구`처럼 매핑을 그대로 보여 줍니다.
- 참고 한계(화면에도 표기): 실거래 평균은 그 달 거래 구성에 따라 흔들립니다. 범죄 건수는 주민등록인구로 나눠 유동인구가 많은 도심이 높게 나옵니다. 학원 수는 학군의 대리 지표일 뿐 대입 실적이 아닙니다. 지하철역 수는 서울교통공사 관리 역 기준이라 코레일·일부 민자 노선이 빠집니다. 자치구 평균이라 동·단지별 차이는 담기지 않습니다.

## 5. AI 도구 사용 내역 및 범위 (공모전 필수 명시)

| 구분 | 내용 |
| --- | --- |
| **AI가 한 일** | GenRank API v2 데이터 수집 스크립트(`scripts/fetch_genrank.py`)와 데이터 가공(`scripts/build_data.py`) 작성, 프론트엔드(HTML/CSS/JS) 구현, 카피·문장 다듬기, Playwright 검수 스크립트 작성. 개발 도구: Claude Code 계열 코딩 에이전트 + Playwright(Chromium) |
| **사람이 정한 것** | 출품 컨셉·제목·부제, 사용자 확정 문구("AI가 밀어준 동네 집값, 치안, 학군 진짜 어때"), 페르소나 4종과 가중치 설계 방향, 공공 통계 채택 기준(출처·기준일 표기 원칙), 제출 |
| **AI가 하지 않은 일** | 현실 지표 수치를 만들어 내거나 추정하지 않았습니다. 모든 현실 통계는 위 4.2의 공개 출처에서 확인한 값이며, 앱은 **GenRank.com API로 받은 AI 순위·점수·언급 수**와 **공공 통계**를 계산·시각화할 뿐입니다. 앱 실행 시점에 사용자의 질문을 AI에게 새로 보내 추천을 생성하는 기능은 없습니다(모든 AI 값은 2026-12-27 에디션 스냅샷). |
| **개인정보** | 로그인·회원가입·결제·광고 없음, 사용자 데이터 수집 없음. 공유 기능은 브라우저 로컬(클립보드·Canvas)에서만 동작합니다. |

## 6. 실행 방법

정적 사이트입니다. 빌드 도구·서버 런타임이 필요 없습니다.

```bash
cd app
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 접속
```

딥링크 예시: `/?mode=parent` (학부모 기준으로 바로 열기), `/?mode=value&a=관악구&b=강동구` (전세·가성비 기준 + 1:1 맞대결).

### 데이터 다시 만들기 (선택)

```bash
cd app
export GENRANK_API_KEY=...        # Vault의 GENRANK_API_KEY (셸 환경변수로만 주입. 파일·코드에 기록 금지)
python3 scripts/fetch_genrank.py  # app/.cache/raw/ 에만 원본 응답 저장 (git 제외)
python3 scripts/build_data.py     # app/data/data.json 생성 (프론트엔드용, 키·원문 응답 텍스트 없음)
```

- API 키는 `scripts/fetch_genrank.py`가 `os.environ["GENRANK_API_KEY"]`로만 읽습니다. 응답 헤더의 쿼터(`X-Quota-Remaining`)만 출력하고 키는 출력하지 않습니다.
- `app/.cache/`, `.env*`, `*.key`, `*.pyc`는 `.gitignore`로 제외했습니다. `data/data.json`에는 공개 가능한 수치만 들어갑니다.
- 쿼터: 30회/분 · 1,000회/일 · 10,000회/월(해커톤 개발 트랙 키 기준). `fetch_genrank.py`는 이미 받은 파일을 건너뛰어 재실행 시 호출을 아낍니다.

## 7. 배포 방법

정적 호스팅이면 어디든 됩니다(예: Cloudflare Pages, GitHub Pages, Netlify, Vercel). `app/` 폴더를 그대로 올리면 끝입니다.

- **현재 배포 (GitHub Pages, 무료)**: https://blackpel82.github.io/seoul-ai-reality/ — 저장소 `main` 브랜치 `/ (root)`, 공개 저장소 https://github.com/blackpel82/seoul-ai-reality

```bash
# 예시: Cloudflare Pages (wrangler)
npx wrangler pages deploy app --project-name genrank-neighborhood
```

배포 후 해 두면 좋은 것:
1. `index.html`의 `canonical`·`og:url`·`og:image`·`twitter:image`와 `sitemap.xml`, `robots.txt`의 도메인은 이미 `https://blackpel82.github.io/seoul-ai-reality/`로 반영되어 있습니다. 다른 도메인으로 옮기면 `scripts/set_pages_url.py`로 한 번에 바꿀 수 있습니다.
2. `og:image`는 `assets/og-card.svg`를 PNG(1200×630)로 내보내 `og-card.png`로 바꾸면 카카오톡·X 미리보기 호환성이 가장 좋습니다.
3. 공모전 제출 시 제출 폼에 배포 URL과 GitHub 저장소 URL을 기재합니다.

## 8. 폴더 구조

```
work/genrank-neighborhood/
├── app/                          # 제출·배포 대상 (정적 사이트)
│   ├── index.html                # 메인 페이지 (SEO·OG·JSON-LD WebApplication 스키마 포함)
│   ├── styles.css                # 서울 도시 매거진 / 부동산 리포트 톤 (아이보리·딥네이비·코랄·에메랄드)
│   ├── app.js                    # 랭킹 반전(FLIP), 성적표 드로어, 1:1 맞대결, 공유(URL·문구·Canvas PNG)
│   ├── data/data.json            # build_data.py 산출물 (GenRank 스냅샷 + 공공 통계)
│   ├── assets/favicon.svg, og-card.svg
│   ├── scripts/fetch_genrank.py  # GenRank API v2 수집 (GENRANK_API_KEY 환경변수만 사용)
│   ├── scripts/build_data.py     # 원본 + 공공 통계 → data/data.json
│   ├── robots.txt, sitemap.xml, .gitignore, README.md
│   └── .cache/                   # (git 제외) GenRank 원본 응답 캐시
├── preview/                      # 시각 검수 스크린샷 (데스크톱 1280 / 모바일 390) + 공유 카드 PNG
└── scripts/check.py, check2.py   # Playwright 검수 스크립트
```

## 9. 주요 화면

| 섹션 | 내용 |
| --- | --- |
| HERO | 「AI가 밀어준 동네, 진짜 살 만할까?」 + 이번 주 판독 헤드라인 3줄 + 스탯 스트립 + GenRank 원본 링크 |
| 01 순위 판독 | 4가지 기준 버튼 + AI 원본 순위. 클릭 시 순위 반전 애니메이션·변동 배지, 요약 카드(공유 버튼) |
| 02 AI 6곳 비교 | 모델별 언급 히트맵, 모델별 한 줄 추천, 질문별 GenRank 상위 동네 |
| 03 25개 구 성적표 | 정렬 가능한 지표 표 (클릭 시 상세 드로어) |
| 04 1:1 맞대결 | 두 구 선택·자리 바꾸기, 지표별 승자 표시, 판정 배너 |
| 05 데이터 출처 | 출처 카드 5장(기준일·한계·원문 링크), 가중치 표, AI 인용 출처 상위 |

## 10. 검수 결과

- Playwright(Chromium)로 데스크톱 1280×900 / 모바일 390×844에서 콘솔 에러 0건, 가로 스크롤 넘침 0건 확인 (표는 의도한 가로 스크롤 컨테이너 안에서만 스크롤).
- 스크린샷: `../preview/desktop_*.png`, `../preview/mobile_*.png`, 공유 카드 `../preview/share_card_parent.png`.
- 기능 확인: 필터 전환·딥링크(`?mode=parent&a=관악구&b=강동구`)·정렬·드로어·자리 바꾸기·PNG 다운로드·공유 문구 복사.

---

출처: **GenRank.com** (동네 및 주거 지역, 2026-12-27 에디션, 방법론 v7.3) · 국토교통부 실거래가 공개시스템 · 경찰청 범죄 발생 지역별 통계 · 행정안전부 주민등록인구 · 서울특별시교육청 서울교육통계연보 2025 · 서울교통공사 자치구별 지하철역 정보(서울 열린데이터광장 OA-22493)
