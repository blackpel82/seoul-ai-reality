#!/usr/bin/env python3
"""
GenRank 동네 현실 판독기 v5 — 정적 미리렌더 빌드 스크립트

  입력 : index.template.html · data/data.json · app.js · styles.css
  출력 : index.html                 (홈 + 실사용 시나리오 3가지(#scenarios) + 기본 조건 추천 3곳 + v4 AI 편향·성향
                                     해부(#ai-bias) + 368계단 역주행(#ai-surge) + 주간 변동 Top 3
                                     + 체크리스트 8항목(진행률·초기화·.ics 저장·구별 검색 링크) + 25개 구 성적표
                                     + GenRank 원문 링크 + 구별 페이지 링크 25개)
         gu/{slug}.html × 25       (서울 자치구 전용 정적 페이지 — 고유 title/description/og/canonical + 검색 링크 + .ics)
         sitemap.xml               (홈 + 25개 구 = 26개 정적 URL)

  렌더 방식: Playwright(Chromium)로 index.template.html 을 실제로 한 번 렌더한 뒤
  DOM 을 그대로 직렬화한다. 그래서 화면에 보이는 수치·마크업은 런타임 app.js 와 100% 같고,
  결과 HTML 은 JavaScript 없이도 모든 수치·링크가 그대로 들어 있다.
  데이터 스냅샷(data/data.json)은 index.html 안의
  <script id="genrank-data" type="application/json"> 에 인라인되어 네트워크 요청이 0건이다.

  사용:
    cd app
    python3 scripts/build_static_v3.py
    (이 샌드박스처럼 Chromium 시스템 라이브러리가 분리된 환경에서는
     LD_LIBRARY_PATH=/workspace/.cache/chromelibs/usr/lib/x86_64-linux-gnu 를 앞에 붙인다)

  매주 자동 갱신: .github/workflows/weekly-refresh.yml 이
    fetch_genrank.py → build_data.py → 이 스크립트 → 변경 시 자동 커밋
  순서로 돌린다.
"""
import functools
import json
import os
import re
import shutil
import threading
import urllib.parse
from datetime import datetime, timezone, timedelta
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
DATA_PATH = os.path.join(APP, "data", "data.json")
TEMPLATE = os.path.join(APP, "index.template.html")
TMP_NAME = "__build_index.html"
GU_DIR = os.path.join(APP, "gu")
PORT = 8791
BASE_URL = "https://blackpel82.github.io/seoul-ai-reality/"
KST = timezone(timedelta(hours=9))

SLUG = {
    "강남구": "gangnam", "강동구": "gangdong", "강북구": "gangbuk", "강서구": "gangseo", "관악구": "gwanak",
    "광진구": "gwangjin", "구로구": "guro", "금천구": "geumcheon", "노원구": "nowon", "도봉구": "dobong",
    "동대문구": "dongdaemun", "동작구": "dongjak", "마포구": "mapo", "서대문구": "seodaemun", "서초구": "seocho",
    "성동구": "seongdong", "성북구": "seongbuk", "송파구": "songpa", "양천구": "yangcheon", "영등포구": "yeongdeungpo",
    "용산구": "yongsan", "은평구": "eunpyeong", "종로구": "jongno", "중구": "jung", "중랑구": "jungnang",
}

# 서울 25개 구 법정동 코드(행정표준코드 앞 5자리) — 국토교통부 실거래가 조회 기준
GU_CODE = {
    "종로구": "11110", "중구": "11140", "용산구": "11170", "성동구": "11200", "광진구": "11215",
    "동대문구": "11230", "중랑구": "11260", "성북구": "11290", "강북구": "11305", "도봉구": "11320",
    "노원구": "11350", "은평구": "11380", "서대문구": "11410", "마포구": "11440", "양천구": "11470",
    "강서구": "11500", "구로구": "11530", "금천구": "11545", "영등포구": "11560", "동작구": "11590",
    "관악구": "11620", "서초구": "11650", "강남구": "11680", "송파구": "11710", "강동구": "11740",
}


def nf(n):
    return f"{int(n):,}"


def search_links_html(gu):
    """구별 실거래·임장 검색 바로가기 3종(무료 공개 페이지, 새 창)."""
    code = GU_CODE.get(gu, "")
    q = urllib.parse.quote(f"서울특별시 {gu} 아파트 매매 시세")
    return (
        f'<a id="sl-naver" href="https://search.naver.com/search.naver?where=nexearch&amp;query={q}" target="_blank" rel="noopener">네이버 — {esc(gu)} 아파트 매매·전세 시세 검색 ↗</a>'
        f'<a id="sl-molit" href="https://rt.molit.go.kr/pt/xls/xls.do" target="_blank" rel="noopener">국토교통부 실거래가 공개시스템 — {esc(gu)}(법정동 {code}) 선택 후 조회 ↗</a>'
        f'<a id="sl-asil" href="https://asil.kr/asil/index.jsp" target="_blank" rel="noopener">아실 — {esc(gu)} 아파트 실거래가·시세 지도 ↗</a>'
    )


def esc(s):
    return (str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
            .replace('"', "&quot;").replace("'", "&#39;"))


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve():
    handler = functools.partial(QuietHandler, directory=APP)
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def gu_meta(data, gu):
    """구별 title / description / canonical / og — 모든 값은 data.json 실제 수치."""
    g = data["gu"][gu]
    r = g["reality"]
    week = data["meta"]["genrank"]["weekStart"]
    slug = SLUG[gu]
    url = f"{BASE_URL}gu/{slug}.html"
    title = (f"{gu} 진짜 살 만할까? — AI 서울 {g['aiSeoulRank']}위 · 3.3㎡당 {nf(r['price']['perPyeong'])}만원 · "
             f"계약 전 체크리스트 8항목 | 동네 현실 판독기")
    desc = (f"{gu} 현실 성적표: AI 서울 {g['aiSeoulRank']}위(GenRank 전국 {g['genrank']['rank']}위·{g['genrank']['score']}점, {week} 주) · "
            f"평균 매매 {r['price']['saleEok']:.1f}억 · 3.3㎡당 {nf(r['price']['perPyeong'])}만원(서울 {r['price']['cheapRank']}위 저렴) · "
            f"전세 {r['price']['jeonseEok']:.1f}억(전세가율 {r['price']['jeonseRatio']}%) · 인구 10만 명당 범죄 {nf(r['safety']['crimePer100k'])}건(서울 {r['safety']['rank']}위) · "
            f"사설학원 {nf(r['school']['academies'])}곳(서울 {r['school']['rank']}위) · 지하철역 {r['transit']['stations']}개. "
            f"공공 통계 4종으로 맞댄 {gu} 현실 지표, AI 추천 8주 추이, 이사·계약 전 체크리스트와 GenRank.com 원문 링크.")
    return {"title": title, "desc": desc, "url": url, "slug": slug, "week": week}


def weekly_html(data, gu):
    """이번 주 전주 대비 변동 + (추적 대상 구는) 8주 전국 순위. 원본에 없는 값은 지어내지 않는다."""
    g = data["gu"][gu]
    gr = g["genrank"]
    total = data["meta"]["genrank"]["totalEntities"]
    week = data["meta"]["genrank"]["weekStart"]
    prev = gr.get("previousRank")
    parts = []
    if prev is not None and prev > total:
        parts.append(f"<b>{week} 주</b>: 전주 순위권 밖(전국 {total}개 지역 밖)에서 이번 주 <b>전국 {gr['rank']}위</b>로 <b>신규 진입</b>했습니다.")
    elif prev is not None:
        d = prev - gr["rank"]
        if d > 0:
            move = f"<b>▲{d}계단 상승</b>"
        elif d < 0:
            move = f"<b>▼{-d}계단 하락</b>"
        else:
            move = "<b>순위 유지</b>"
        parts.append(f"<b>{week} 주</b>: 전주 전국 {prev}위 → 이번 주 <b>전국 {gr['rank']}위</b> ({move}).")
    else:
        parts.append(f"<b>{week} 주</b>: 전국 <b>{gr['rank']}위</b> · 점수 {gr['score']}점.")
    hist = [h for h in (g.get("history") or []) if h.get("rank") is not None]
    if hist:
        chain = " → ".join(f"{h['week'][5:].replace('-', '/')} {h['rank']}위" for h in hist)
        parts.append(f"GenRank 8주 히스토리(전국 {total}개 지역 중): {chain}.")
    else:
        parts.append("이 구는 GenRank 8주 히스토리 추적 대상(서울 14개 구)에 들어 있지 않아 과거 주 전국 순위가 원본에 없습니다. 없는 주 데이터는 지어내지 않고 비워 둡니다. 이번 주 순위와 전주 순위는 GenRank 원본에서 그대로 확인했습니다.")
    return " ".join(parts)


def neighbors_html(data, gu):
    order = data["aiSeoulOrder"]
    i = order.index(gu)
    picks = []
    for d in (-1, 1, -2, 2):
        j = i + d
        if 0 <= j < len(order):
            picks.append(order[j])
    out = []
    for nb in picks:
        g = data["gu"][nb]
        out.append(f'<a href="{SLUG[nb]}.html">{esc(nb)} <small>AI 서울 {g["aiSeoulRank"]}위</small></a>')
    return "".join(out)


def build_gu_page(data, gu, drawer_body, chk):
    m = gu_meta(data, gu)
    g = data["gu"][gu]
    r = g["reality"]
    gr = g["genrank"]
    week = m["week"]
    method = data["meta"]["genrank"]["methodologyVersion"]
    cat_url = data["meta"]["genrank"]["categoryUrl"]
    q_links = "".join(
        f'<li><a href="{esc(q["url"])}" target="_blank" rel="noopener">질문: {esc(q["text"])} <small>GenRank.com</small></a></li>'
        for q in data["questions"]
    )
    sources = data["sources"]
    src_links = "".join(
        f'<li><a href="{esc(sources[k]["url"])}" target="_blank" rel="noopener">{esc(sources[k]["name"])} <small>{esc(sources[k]["asOf"])}</small></a></li>'
        for k in ("price", "safety", "school", "transit")
        if sources.get(k)
    )
    ld = {
        "@context": "https://schema.org",
        "@type": "WebPage",
        "name": m["title"],
        "description": m["desc"],
        "url": m["url"],
        "inLanguage": "ko-KR",
        "isPartOf": {"@type": "WebSite", "name": "동네 현실 판독기 — AI가 밀어준 동네, 진짜 살 만할까?", "url": BASE_URL},
        "about": {"@type": "Place", "name": f"서울특별시 {gu}"},
        "isBasedOn": cat_url,
        "citation": [sources[k]["url"] for k in ("price", "safety", "school", "transit") if sources.get(k)],
    }
    ld_json = json.dumps(ld, ensure_ascii=False).replace("</", "<\\/")

    html = GU_TEMPLATE
    repl = {
        "@@TITLE@@": esc(m["title"]),
        "@@DESC@@": esc(m["desc"]),
        "@@URL@@": m["url"],
        "@@LD@@": ld_json,
        "@@WEEK@@": week,
        "@@METHOD@@": method,
        "@@GU@@": esc(gu),
        "@@AI@@": str(g["aiSeoulRank"]),
        "@@NAT@@": str(gr["rank"]),
        "@@SCORE@@": str(gr["score"]),
        "@@PP@@": nf(r["price"]["perPyeong"]),
        "@@RATIO@@": str(r["price"]["jeonseRatio"]),
        "@@CRIME@@": nf(r["safety"]["crimePer100k"]),
        "@@RKSAFE@@": str(r["safety"]["rank"]),
        "@@ACAD@@": nf(r["school"]["academies"]),
        "@@ST@@": str(r["transit"]["stations"]),
        "@@DRAWER@@": drawer_body,
        "@@CHK_TITLE@@": esc(chk["title"]),
        "@@CHK_SUB@@": chk["sub"],
        "@@CHK_ITEMS@@": chk["itemsHtml"],
        "@@SEARCH_LINKS@@": search_links_html(gu),
        "@@CODE@@": GU_CODE.get(gu, ""),
        "@@SLUG@@": m["slug"],
        "@@SALE@@": f"{r['price']['saleEok']:.1f}",
        "@@JEONSE@@": f"{r['price']['jeonseEok']:.1f}",
        "@@N_ITEMS@@": str(len(chk["items"])),
        "@@TOTAL@@": str(data["meta"]["genrank"]["totalEntities"]),
        "@@CAT_URL@@": esc(cat_url),
        "@@ENT_URL@@": esc(gr["url"]),
        "@@Q_LINKS@@": q_links,
        "@@SRC_LINKS@@": src_links,
        "@@NEIGHBORS@@": neighbors_html(data, gu),
        "@@WEEKLY@@": weekly_html(data, gu),
        "@@ORD@@": str(g["aiSeoulRank"]),
        "@@PREV@@": (str(gr["previousRank"]) if gr.get("previousRank") and gr["previousRank"] <= data["meta"]["genrank"]["totalEntities"] else "순위권 밖"),
    }
    for k, v in repl.items():
        html = html.replace(k, v)
    return html


GU_TEMPLATE = """<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>@@TITLE@@</title>
  <meta name="description" content="@@DESC@@">
  <meta name="robots" content="index,follow">
  <meta name="theme-color" content="#0f2136">
  <link rel="canonical" href="@@URL@@">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="동네 현실 판독기">
  <meta property="og:locale" content="ko_KR">
  <meta property="og:title" content="@@TITLE@@">
  <meta property="og:description" content="@@DESC@@">
  <meta property="og:url" content="@@URL@@">
  <meta property="og:image" content="https://blackpel82.github.io/seoul-ai-reality/assets/og-card.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="@@TITLE@@">
  <meta name="twitter:description" content="@@DESC@@">
  <meta name="twitter:image" content="https://blackpel82.github.io/seoul-ai-reality/assets/og-card.png">
  <link rel="icon" href="../assets/favicon.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css">
  <link rel="stylesheet" href="../styles.css">
  <script type="application/ld+json">@@LD@@</script>
</head>
<body class="gu-page">
  <a class="skip-link" href="#checklist">체크리스트 바로가기</a>
  <header class="site-header gu-page-header">
    <div class="header-inner">
      <a class="brand" href="../index.html" aria-label="동네 현실 판독기 홈">
        <span class="brand-mark" aria-hidden="true">判</span>
        <span class="brand-text"><strong>동네 현실 판독기</strong><small>GENRANK · SEOUL EDITION</small></span>
      </a>
      <nav class="site-nav" aria-label="주요 메뉴">
        <a href="../index.html#result">내 동네 3곳</a>
        <a href="../index.html#weekly">주간 리포트</a>
        <a href="../index.html#explorer">순위 판독</a>
        <a href="../index.html#checklist">체크리스트</a>
        <a href="../index.html#scorecards">25개 구</a>
        <a href="../index.html#duel">맞대결</a>
      </nav>
      <span class="issue-tag">@@WEEK@@ 주 · v@@METHOD@@</span>
    </div>
  </header>

  <div class="data-status" id="data-status" role="status" aria-live="polite"><span class="ds-dot" aria-hidden="true"></span><span id="data-status-text">정적 미리렌더 스냅샷 · GenRank @@WEEK@@ 에디션 · 서버 요청 0으로 즉시 표시 · 출처: GenRank.com</span></div>

  <nav class="gu-crumb" aria-label="위치">
    <ol>
      <li><a href="../index.html">홈 · 동네 현실 판독기</a></li>
      <li><a href="../index.html#scorecards">서울 25개 구 성적표</a></li>
      <li aria-current="page">@@GU@@</li>
    </ol>
  </nav>

  <main class="gu-main">
    <section class="gu-hero" aria-labelledby="gu-title">
      <div>
        <p class="dr-kicker">서울 자치구 현실 성적표 · @@WEEK@@ 주 에디션</p>
        <h1 id="gu-title">@@GU@@, 진짜 살 만할까?</h1>
        <p class="gu-lede">AI 서울 <b>@@AI@@위</b>(GenRank 전국 @@NAT@@위·@@SCORE@@점) vs 3.3㎡당 <b>@@PP@@만원</b> · 전세가율 @@RATIO@@% · 인구 10만 명당 범죄 @@CRIME@@건(서울 @@RKSAFE@@위) · 사설학원 @@ACAD@@곳 · 지하철역 @@ST@@개. 숫자는 모두 공공 통계와 GenRank.com @@WEEK@@ 주 에디션 실제 값입니다.</p>
        <p class="hero-source">출처: GenRank.com · GenRank API v2 ‘동네 및 주거 지역’ 순위와 공공 통계 4종을 교차 검증</p>
      </div>
      <div class="gu-cta">
        <a class="btn btn-primary btn-sm" href="../index.html#result">내 조건으로 동네 3곳 찾기</a>
        <a class="btn btn-ghost btn-sm" href="../index.html#scorecards">25개 구 성적표 전체</a>
      </div>
    </section>

    <section class="gu-sheet" aria-label="@@GU@@ 상세 성적표">
      <div class="drawer-body">@@DRAWER@@</div>
      <section class="dr-section" id="weekly">
        <h3>주간 변동 요약 <small>GenRank 전국 @@TOTAL@@개 지역 중 순위 · @@WEEK@@ 주 에디션</small></h3>
        <p class="check-sub">@@WEEKLY@@</p>
      </section>
      <div class="dr-section gu-check-card" id="checklist">
        <h3>@@CHK_TITLE@@ <small>항목 속 숫자는 모두 실제 공공 통계·GenRank 값</small></h3>
        <p class="check-sub">@@CHK_SUB@@</p>
        <div class="check-progress" aria-live="polite">
          <span class="cp-text" id="check-progress-text">0 / @@N_ITEMS@@ 완료</span>
          <div class="cp-bar" role="progressbar" aria-valuemin="0" aria-valuemax="@@N_ITEMS@@" aria-valuenow="0" id="check-bar"><i style="width:0%"></i></div>
        </div>
        <ol class="check-list" id="check-list">@@CHK_ITEMS@@</ol>
        <div class="check-actions">
          <button class="btn btn-primary" id="gu-ics" type="button">캘린더(.ics) 저장</button>
          <a class="btn btn-ghost" href="../index.html#checklist">메인 체크리스트와 이어서 하기</a>
        </div>
        <div class="search-links" id="search-links" aria-label="구별 실거래·임장 검색 바로가기">
          <p class="sl-title">@@GU@@ 실거래·임장 검색 바로가기 <small>법정동 코드 @@CODE@@ · 새 창으로 열림</small></p>
          <div class="sl-grid">@@SEARCH_LINKS@@</div>
        </div>
        <p class="caveat">※ 체크한 내용은 이 브라우저(localStorage)에만 저장되고 메인 페이지의 같은 체크리스트와 이어집니다. 캘린더(.ics) 저장은 임장 D-7 · 등기부·실거래가 D-3 · 자금 점검 D-1 · 계약·잔금 D0 · 전입신고·확정일자 D0 오후 일정 5개를 만들어 줍니다. 체크리스트 속 수치는 자치구 평균값이라 동·단지별 차이는 담기지 않았습니다. 실제 계약 전 등기부등본·실거래가·현장 확인을 직접 하세요. 출처: GenRank.com · 국토교통부 실거래가(2026.11) · 경찰청 범죄통계(2024) · 서울교육통계연보 2025 · 서울교통공사(2025.08)</p>
      </div>
      <p class="dr-foot">출처: GenRank.com (places-realestate, @@WEEK@@, 방법론 v@@METHOD@@) · 국토교통부 실거래가 공개시스템(2026년 11월 계약분) · 경찰청 범죄 발생 지역별 통계(2024) / 행정안전부 주민등록인구(2025.12) · 서울특별시교육청 서울교육통계연보 2025 · 서울교통공사 자치구별 지하철역 정보(2025-08-04 파일). 자치구 평균값이며 동·단지별 차이는 담기지 않습니다.</p>
    </section>

    <div class="gu-also">
      <section class="gu-card">
        <h2>GenRank.com 원문에서 직접 확인하기</h2>
        <ul class="gu-links">
          <li><a href="@@CAT_URL@@" target="_blank" rel="noopener">'동네 및 주거 지역' 카테고리 AI 순위 473개 지역 <small>GenRank.com</small></a></li>
          <li><a href="@@ENT_URL@@" target="_blank" rel="noopener">GenRank — @@GU@@ 엔티티 순위·점수·주간 추이 <small>GenRank.com</small></a></li>
          @@Q_LINKS@@
        </ul>
      </section>
      <section class="gu-card">
        <h2>현실 지표 원자료</h2>
        <ul class="gu-links">
          @@SRC_LINKS@@
        </ul>
        <p style="margin-top:10px">AI 추천 순위는 AI가 그 동네를 <b>얼마나 자주·앞에서</b> 언급했는지의 점수이고, 현실 지표는 국토교통부 실거래가·경찰청 범죄통계·서울교육통계연보·서울교통공사 통계입니다. 두 값을 1:1로 맞댄 표가 위 성적표입니다.</p>
      </section>
      <section class="gu-card">
        <h2>홈 · 가까운 구 (AI 서울 순위 이웃)</h2>
        <p>AI 서울 순위가 @@ORD@@위인 @@GU@@ 옆 순위의 구입니다. (전주 GenRank 전국 순위: @@PREV@@위 → 이번 주 @@NAT@@위)</p>
        <div class="gu-neighbors">@@NEIGHBORS@@</div>
        <p style="margin-top:10px"><a href="../index.html" style="font-weight:700;color:var(--navy)">← 동네 현실 판독기 홈으로</a> · <a href="../index.html#duel" style="font-weight:700;color:var(--navy)">@@GU@@ 1:1 맞대결</a> · <a href="../index.html#checklist" style="font-weight:700;color:var(--navy)">체크리스트 모음</a></p>
      </section>
    </div>

    <footer class="site-footer gu-foot">
      <div class="footer-inner">
        <div>
          <p class="footer-brand">동네 현실 판독기 <span>·</span> 「AI가 밀어준 동네, 진짜 살 만할까?」</p>
          <p class="footer-meta">출처: GenRank.com · <a href="@@CAT_URL@@" target="_blank" rel="noopener">GenRank 순위 원문</a> · 국토교통부 실거래가 공개시스템 · 경찰청 범죄 발생 지역별 통계 · 서울특별시교육청 서울교육통계연보 2025 · 서울교통공사 자치구별 지하철역 정보(서울 열린데이터광장 OA-22493)</p>
          <p class="footer-meta">GenRank.com 개발·영상 공모전 2027 개발 트랙 출품작 · 참가번호 1055 · 원진주</p>
        </div>
        <div class="footer-links">
          <a href="../index.html">홈으로</a>
          <a href="../index.html#scorecards">서울 25개 구 성적표</a>
          <a href="@@CAT_URL@@" target="_blank" rel="noopener">GenRank 원본 순위 ↗</a>
        </div>
      </div>
    </footer>
  </main>

  <script>
  /* 구별 페이지 체크리스트 저장 — 메인 앱(app.js)과 같은 localStorage 키(genrank_v2_checks)를 쓴다 */
  (function () {
    var GU = "@@GU@@", KEY = "genrank_v2_checks";
    function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; } }
    function save(all) { try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {} }
    var inputs = Array.prototype.slice.call(document.querySelectorAll("#check-list input[data-check-id]"));
    if (!inputs.length) return;
    var mine = (load()[GU]) || {};
    function paint() {
      var done = inputs.filter(function (i) { return i.checked; }).length;
      var total = inputs.length || 1, pct = Math.round((done / total) * 100);
      var t = document.getElementById("check-progress-text");
      if (t) t.textContent = done + " / " + total + " 완료 (" + pct + "%)";
      var bar = document.getElementById("check-bar");
      if (bar) { bar.setAttribute("aria-valuenow", String(done)); var f = bar.querySelector("i"); if (f) f.style.width = pct + "%"; }
    }
    inputs.forEach(function (cb) {
      if (mine[cb.dataset.checkId]) cb.checked = true;
      cb.addEventListener("change", function () {
        var cur = load(); cur[GU] = cur[GU] || {};
        if (cb.checked) cur[GU][cb.dataset.checkId] = true; else delete cur[GU][cb.dataset.checkId];
        save(cur); paint();
      });
    });
    paint();
  })();

  /* v5: 구별 페이지 캘린더(.ics) 저장 — 임장 D-7 · 등기부·실거래가 D-3 · 자금 점검 D-1 · 계약·잔금 D0 · 전입신고·확정일자 D0 오후 */
  (function () {
    var GU = "@@GU@@", CODE = "@@CODE@@", btn = document.getElementById("gu-ics");
    if (!btn) return;
    function esc(s) { return String(s).replace(/\\\\/g, "\\\\\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\\r?\\n/g, "\\\\\\\\n"); }
    function fold(line) {
      var enc = new TextEncoder(), out = [], cur = "", n = 0;
      for (var i = 0; i < line.length; i++) {
        var ch = line[i], b = enc.encode(ch).length;
        if (n + b > 75) { out.push(cur); cur = " " + ch; n = 1 + b; } else { cur += ch; n += b; }
      }
      if (cur) out.push(cur);
      return out.join("\\r\\n");
    }
    function pad(x) { return (x < 10 ? "0" : "") + x; }
    function fmt(d) { return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + "T" + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + "00Z"; }
    function kst(base, off, hh, mm) { var k = new Date(base.getTime() + 9 * 3600000); return new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() + off, hh - 9, mm, 0)); }
    btn.addEventListener("click", function () {
      var now = new Date(), stamp = fmt(now);
      var ev = [
        [-7, 9, 30, 90, "[" + GU + "] 임장 — 후보 단지·학원가·야간 귀가 동선 실측", "평균 매매 @@SALE@@억 · 3.3㎡당 @@PP@@만원 · 사설학원 @@ACAD@@곳 · 인구 10만 명당 범죄 @@CRIME@@건(서울 @@RKSAFE@@위) · 지하철역 @@ST@@개. 현장에서 통학·야간 귀가·도보 동선을 확인하세요."],
        [-3, 9, 0, 30, "[" + GU + "] 등기부등본 갑구·을구 + 국토교통부 실거래가 확인", "등기부등본과 국토교통부 실거래가 공개시스템(법정동 코드 " + CODE + ")에서 최근 거래를 대조하세요. 전세가율 @@RATIO@@% · 전세 @@JEONSE@@억 ÷ 매매 @@SALE@@억."],
        [-1, 20, 0, 30, "[" + GU + "] 계약 전 최종 점검 — 초기 자금·전세가율 계산", "평균 매매 @@SALE@@억 기준 취득세·중개보수·이사비 포함 초기 자금과 깡통전세 위험을 점검하세요."],
        [0, 10, 0, 60, "[" + GU + "] 계약·잔금 — 특약·등기부 재확인", "계약 당일 등기부등본을 다시 떼어 변동이 없는지 확인하고 잔금과 동시에 열쇠·등기필증을 받으세요."],
        [0, 15, 0, 60, "[" + GU + "] 전입신고 + 확정일자 — 대항력·우선변제권 확보", "잔금 당일 주민센터 또는 정부24에서 전입신고와 확정일자를 받으세요. 임대차계약 신고는 30일 이내."]
      ];
      var lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Dongne Hyeonsil Pandokgi//GenRank 1055 v5//KO", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:" + esc("이사·계약 일정 — " + GU), "X-WR-TIMEZONE:Asia/Seoul"];
      ev.forEach(function (e, i) {
        var st = kst(now, e[0], e[1], e[2]), en = new Date(st.getTime() + e[3] * 60000);
        lines.push("BEGIN:VEVENT", "UID:genrank-v5-@@SLUG@@-" + e[0] + "-" + i + "-" + stamp + "@seoul-ai-reality", "DTSTAMP:" + stamp, "DTSTART:" + fmt(st), "DTEND:" + fmt(en), "SUMMARY:" + esc(e[4]), "DESCRIPTION:" + esc(e[5]), "LOCATION:" + esc("서울특별시 " + GU), "BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY", "DESCRIPTION:" + esc(e[4]), "END:VALARM", "END:VEVENT");
      });
      lines.push("END:VCALENDAR");
      var text = lines.map(fold).join("\\r\\n") + "\\r\\n";
      try {
        var url = URL.createObjectURL(new Blob([text], { type: "text/calendar;charset=utf-8" }));
        var a = document.createElement("a"); a.href = url; a.download = "이사-계약-일정_" + GU + ".ics";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      } catch (err) {}
    });
  })();
  </script>
</body>
</html>
"""


def build_sitemap(data):
    week = data["meta"]["genrank"]["weekStart"]
    today = datetime.now(KST).strftime("%Y-%m-%d")
    rows = [
        f'  <url><loc>{BASE_URL}</loc><lastmod>{today}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>'
    ]
    for gu in data["aiSeoulOrder"]:
        rows.append(
            f'  <url><loc>{BASE_URL}gu/{SLUG[gu]}.html</loc><lastmod>{today}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>'
        )
    return ('<?xml version="1.0" encoding="UTF-8"?>\n'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            f'  <!-- GenRank 동네 현실 판독기 v5 — 정적 URL {len(rows)}개 (홈 1 + 서울 25개 구 전용 페이지). '
            f'GenRank 에디션 {week} 기준, build_static_v3.py 생성 -->\n'
            + "\n".join(rows) + "\n</urlset>\n")


def main():
    data = json.load(open(DATA_PATH, encoding="utf-8"))
    tpl = open(TEMPLATE, encoding="utf-8").read()

    inline = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    data_tag = f'  <script id="genrank-data" type="application/json">{inline}</script>\n'
    anchor = '  <script src="app.js"></script>'
    if anchor not in tpl:
        raise SystemExit("index.template.html 에 app.js 스크립트 태그가 없습니다")
    tmp_html = tpl.replace(anchor, data_tag + anchor)
    tmp_path = os.path.join(APP, TMP_NAME)
    with open(tmp_path, "w", encoding="utf-8") as f:
        f.write(tmp_html)

    srv = serve()
    try:
        with sync_playwright() as p:
            b = p.chromium.launch()
            ctx = b.new_context(viewport={"width": 1440, "height": 900}, locale="ko-KR")
            ctx.add_init_script("try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}")

            # ── 1) 홈: 템플릿을 렌더한 DOM 을 그대로 직렬화 ──
            pg = ctx.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.goto(f"http://127.0.0.1:{PORT}/{TMP_NAME}", wait_until="load")
            pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=15000)
            pg.evaluate("""() => {
              document.documentElement.removeAttribute('data-ready');
              document.querySelectorAll('[aria-busy]').forEach(el => el.removeAttribute('aria-busy'));
              const rr = document.getElementById('resume-row'); if (rr) { rr.hidden = true; rr.innerHTML = ''; }
            }""")
            index_html = pg.evaluate("() => '<!doctype html>\\n' + document.documentElement.outerHTML")
            if errs:
                raise SystemExit("홈 렌더 중 페이지 오류: " + "; ".join(errs))
            for bad in ("불러오는 중", "불러오지 못"):
                if bad in index_html:
                    raise SystemExit(f"index.html 에 금지 문구가 남아 있습니다: {bad}")
            pg.close()

            # ── 2) 구별 전용 페이지 25개 ──
            os.makedirs(GU_DIR, exist_ok=True)
            for old in os.listdir(GU_DIR):
                if old.endswith(".html"):
                    os.remove(os.path.join(GU_DIR, old))
            gu_pages = {}
            for gu in data["aiSeoulOrder"]:
                pg = ctx.new_page()
                gerr = []
                pg.on("pageerror", lambda e: gerr.append(str(e)))
                pg.goto(f"http://127.0.0.1:{PORT}/{TMP_NAME}?gu={urllib.parse.quote(gu)}", wait_until="load")
                pg.wait_for_function("document.documentElement.dataset.ready === '1'", timeout=15000)
                pg.wait_for_function("!document.getElementById('drawer').hidden", timeout=8000)
                payload = pg.evaluate("""(gu) => {
                  const clone = document.getElementById('drawer-body').cloneNode(true);
                  clone.querySelectorAll('.dr-actions').forEach(e => e.remove());
                  clone.querySelectorAll('[data-heart]').forEach(e => e.remove());
                  clone.querySelectorAll('button.gu-open').forEach(b => { const s = document.createElement('span'); s.innerHTML = b.innerHTML; b.replaceWith(s); });
                  const chk = window.GENRANK_V3.checklistFor(gu);
                  return { body: clone.innerHTML, chk };
                }""", gu)
                if gerr:
                    raise SystemExit(f"{gu} 렌더 오류: {gerr}")
                page = build_gu_page(data, gu, payload["body"], payload["chk"])
                gu_pages[gu] = page
                with open(os.path.join(GU_DIR, SLUG[gu] + ".html"), "w", encoding="utf-8") as f:
                    f.write(page)
                pg.close()
            b.close()
    finally:
        srv.shutdown()
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

    # ── 3) index.html · sitemap.xml ──
    with open(os.path.join(APP, "index.html"), "w", encoding="utf-8") as f:
        f.write(index_html)
    with open(os.path.join(APP, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write(build_sitemap(data))

    # ── 4) 요약 ──
    links = len(re.findall(r'href="https://www\.genrank\.com/', index_html))
    print(f"index.html  {len(index_html):,} chars · genrank.com 링크 {links}개")
    print(f"gu/*.html   {len(gu_pages)}개 · 각 {min(len(v) for v in gu_pages.values()):,}~{max(len(v) for v in gu_pages.values()):,} chars")
    print("sitemap.xml 26 URL · data week", data["meta"]["genrank"]["weekStart"])


if __name__ == "__main__":
    main()
