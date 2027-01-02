/* =====================================================================
   동네 현실 판독기 v3 — app.js (정적 미리렌더 HTML 위에 하이드레이션)
   데이터: data/data.json (GenRank API v2 응답 + 공공 통계 4종)
   - 히어로 첫 화면 진단(누구랑·예산) → 맞춤 동네 3곳 + 체크리스트
   - 실제 8주 히스토리 기반 측정 주 선택 + 주간 변동 리포트
   - 이사·계약 전 3분 체크리스트 (localStorage 저장 · 텍스트 복사)
   - 찜 최대 3곳 비교 바구니 · 1:1 맞대결 · 공유 URL(?mode=&gu=&cmp=)
   - 첫 HTML(index.html·gu/*.html)은 scripts/build_static_v3.py 가 미리 렌더한 정적 문서.
     이 스크립트는 그 위에 조건 선택·필터·찜·체크리스트·드로어 인터랙션만 입힌다.
   - 데이터는 index.html 안의 <script id="genrank-data" type="application/json"> 에서 읽고,
     없으면 data/data.json 을 fetch 한다. (로딩·오류 문구는 이 파일의 런타임에만 존재)
   ===================================================================== */
(function () {
  "use strict";

  const PERSONA_ORDER = ["parent", "worker", "value", "safety"];
  const Q_SHORT = {
    "neighborhoods-live-ko": "살기 좋은 동네",
    "places-live-families-ko": "가족 살기 좋은 곳",
    "areas-offer-value-homebuyers-ko": "가성비 내 집 마련",
    "realestate-best-general": "사회초년생 자취",
    "realestate-best-general-2": "신혼부부 동네",
    "realestate-best-general-3": "전원주택",
  };
  const MODEL_SHORT = {
    "openai/gpt-6-luna": "ChatGPT",
    "serpapi/naver-ai-overview": "네이버 AI 브리핑",
    "anthropic/claude-haiku-5.5": "Claude",
    "google/gemini-3.5-flash-lite": "Gemini",
    "serpapi/google-ai-overview": "구글 AI 개요",
    "serpapi/naver-ai-mode": "네이버 AI 탭",
  };
  const MODEL_SUB = {
    "openai/gpt-6-luna": "GPT-6 Luna",
    "serpapi/naver-ai-overview": "Naver AI Briefing",
    "anthropic/claude-haiku-5.5": "Haiku 5.5",
    "google/gemini-3.5-flash-lite": "3.5 Flash-Lite",
    "serpapi/google-ai-overview": "Google AI Overviews",
    "serpapi/naver-ai-mode": "Naver AI Tab",
  };
  const MODEL_TINY = {
    "openai/gpt-6-luna": "GPT",
    "serpapi/naver-ai-overview": "네이버<br>브리핑",
    "anthropic/claude-haiku-5.5": "Claude",
    "google/gemini-3.5-flash-lite": "Gemini",
    "serpapi/google-ai-overview": "구글<br>개요",
    "serpapi/naver-ai-mode": "네이버<br>탭",
  };
  /* 단색 인라인 SVG 선 아이콘 (stroke 1.7) — 이모지 아이콘 없음 */
  const ICON_PATHS = {
    price: '<path d="M20 12l-8 8-9-9V3h8l9 9z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
    registry: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>',
    gap: '<circle cx="12" cy="12" r="9"/><path d="M8.5 8l3.5 4 3.5-4"/><path d="M8 12.5h8"/><path d="M8 15.5h8"/><path d="M12 12v5.5"/>',
    school: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19a2 2 0 0 0 2 2h13v-4"/>',
    night: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    station: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14"/><circle cx="9" cy="13.5" r="1"/><circle cx="15" cy="13.5" r="1"/><path d="M8 21l2-3.5M16 21l-2-3.5"/>',
    cost: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    ai: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 4v4"/><circle cx="12" cy="3" r="1"/><circle cx="9.5" cy="13" r="1"/><circle cx="15.5" cy="13" r="1"/><path d="M9.5 16.5h5"/>',
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    heart: '<path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.5a4.3 4.3 0 0 1 7.5 2.8c0 5.6-7.5 10.2-7.5 10.2z"/>',
    spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  };
  function ico(name, size) {
    const sz = size || 16;
    return `<svg class="ico" viewBox="0 0 24 24" width="${sz}" height="${sz}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ""}</svg>`;
  }
  const CHECK_META = {
    price: { icon: "price", title: "실거래가 비교" },
    registry: { icon: "registry", title: "등기부등본 권리관계" },
    gap: { icon: "gap", title: "갭·전세가율 계산" },
    school: { icon: "school", title: "학군·통학 동선 실측" },
    night: { icon: "night", title: "야간 귀가 치안 확인" },
    station: { icon: "station", title: "지하철 도보 실측" },
    cost: { icon: "cost", title: "초기 자금 총액 계산" },
    ai: { icon: "ai", title: "AI 추천 교차 확인" },
  };
  const CHECK_ORDER = {
    parent: ["school", "night", "price", "registry", "gap", "station", "cost", "ai"],
    worker: ["station", "cost", "gap", "registry", "price", "night", "school", "ai"],
    value: ["price", "gap", "registry", "cost", "station", "night", "school", "ai"],
    safety: ["night", "price", "registry", "gap", "station", "school", "cost", "ai"],
  };
  const GU_HASH = {
    강남구: "gangnam", 강동구: "gangdong", 강북구: "gangbuk", 강서구: "gangseo", 관악구: "gwanak",
    광진구: "gwangjin", 구로구: "guro", 금천구: "geumcheon", 노원구: "nowon", 도봉구: "dobong",
    동대문구: "dongdaemun", 동작구: "dongjak", 마포구: "mapo", 서대문구: "seodaemun", 서초구: "seocho",
    성동구: "seongdong", 성북구: "seongbuk", 송파구: "songpa", 양천구: "yangcheon", 영등포구: "yeongdeungpo",
    용산구: "yongsan", 은평구: "eunpyeong", 종로구: "jongno", 중구: "jung", 중랑구: "jungnang",
  };
  const HASH_TO_GU = Object.keys(GU_HASH).reduce((o, g) => { o[GU_HASH[g]] = g; return o; }, {});
  /* v5: 서울 25개 구 법정동 코드(행정표준코드 앞 5자리) — 국토교통부 실거래가 조회 기준 */
  const GU_CODE = {
    종로구: "11110", 중구: "11140", 용산구: "11170", 성동구: "11200", 광진구: "11215",
    동대문구: "11230", 중랑구: "11260", 성북구: "11290", 강북구: "11305", 도봉구: "11320",
    노원구: "11350", 은평구: "11380", 서대문구: "11410", 마포구: "11440", 양천구: "11470",
    강서구: "11500", 구로구: "11530", 금천구: "11545", 영등포구: "11560", 동작구: "11590",
    관악구: "11620", 서초구: "11650", 강남구: "11680", 송파구: "11710", 강동구: "11740",
  };
  /* v5: 구별 실거래·임장 매물 검색 바로가기 — 모두 무료 공개 페이지(로그인·결제 없음) */
  function searchLinks(gu) {
    const code = GU_CODE[gu] || "";
    const q = encodeURIComponent("서울특별시 " + gu + " 아파트 매매 시세");
    return {
      naver: "https://search.naver.com/search.naver?where=nexearch&query=" + q,
      molit: "https://rt.molit.go.kr/pt/xls/xls.do",
      asil: "https://asil.kr/asil/index.jsp",
      code: code,
    };
  }
  function guPageHref(gu) { return "gu/" + (GU_HASH[gu] || "") + ".html"; }
  function guPageUrl(gu) {
    const base = (BASE_META.canonical || location.href).split("?")[0].split("#")[0].replace(/\/+$/, "");
    return base + "/gu/" + (GU_HASH[gu] || "") + ".html";
  }
  const BUDGET = {
    sale: { min: 5, max: 30, step: 0.5, def: 15, label: "매매", field: "saleEok", hint: "평균 매매가 기준" },
    jeonse: { min: 3, max: 12, step: 0.5, def: 7, label: "전세", field: "jeonseEok", hint: "순수 전세 평균가 기준" },
  };
  const LS_KEY = {
    cond: "genrank_v2_cond",
    basket: "genrank_v2_basket",
    checks: "genrank_v2_checks",
    checklistGu: "genrank_v2_checklist_gu",
    week: "genrank_v2_week",
    recent: "genrank_v3_recent",
  };

  /* ───────── localStorage 안전 래퍼 (차단 환경에서는 세션 메모리로 대체) ───────── */
  const memStore = {};
  function lsGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw == null) return Object.prototype.hasOwnProperty.call(memStore, key) ? JSON.parse(memStore[key]) : fallback;
      const v = JSON.parse(raw);
      return v == null ? fallback : v;
    } catch (e) {
      try { return Object.prototype.hasOwnProperty.call(memStore, key) ? JSON.parse(memStore[key]) : fallback; } catch (e2) { return fallback; }
    }
  }
  function lsSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {
      try { memStore[key] = JSON.stringify(val); } catch (e2) { /* 저장 불가 환경 무시 */ }
    }
  }

  const state = {
    data: null,
    mode: "ai",              // 'ai' | 'parent' | 'worker' | 'value' | 'safety' (순위 판독 탭)
    persona: "parent",       // 히어로 진단 '누구랑 사나요?'
    budgetType: "sale",      // 'sale' | 'jeonse'
    budgets: { sale: 15, jeonse: 7 },
    week: null,
    latestWeek: null,
    weeks: [],
    tracked: [],
    untracked: [],
    totalEntities: 473,
    weekCache: {},
    showAll: false,
    sortKey: "aiSeoulRank",
    sortDir: 1,
    drawer: null,
    duelA: "관악구",
    duelB: "강동구",
    basket: [],
    checklistGu: null,
    pendingGu: null,
    bound: false,
  };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const nf = (n) => Number(n).toLocaleString("ko-KR");

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function fmtBudget(n) {
    const v = Math.round(Number(n) * 10) / 10;
    return Number.isInteger(v) ? String(v) : v.toFixed(1);
  }
  function clampBudget(type, v) {
    const cfg = BUDGET[type] || BUDGET.sale;
    const n = Number(v);
    if (!isFinite(n)) return cfg.def;
    const snapped = Math.round(n / cfg.step) * cfg.step;
    return Math.min(cfg.max, Math.max(cfg.min, Math.round(snapped * 10) / 10));
  }
  function curBudget() { return state.budgets[state.budgetType]; }
  function saveCond() {
    lsSet(LS_KEY.cond, { persona: state.persona, budgetType: state.budgetType, budgets: state.budgets });
  }

  function toast(msg) {
    const t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("is-show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("is-show"), 2400);
  }

  async function copyText(text, okMsg) {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch (e) { ok = false; }
    if (!ok) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "0";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        ta.remove();
      } catch (e) { ok = false; }
    }
    toast(ok ? okMsg : "복사에 실패했어요. 직접 선택해 복사해 주세요.");
    return ok;
  }

  /* ───────────────────────── 데이터 헬퍼 ───────────────────────── */
  function guData(name) { return state.data ? state.data.gu[name] : null; }
  function personaResult(mode, gu) {
    const p = state.data.personas[mode];
    if (!p) return null;
    return p.results.find((r) => r.gu === gu) || null;
  }
  function modelMentions(g) {
    const out = {};
    state.data.modelPanel.forEach((m) => (out[m.modelId] = 0));
    const qc = g.questionCells || {};
    Object.keys(qc).forEach((slug) => {
      Object.keys(qc[slug]).forEach((mid) => {
        out[mid] = (out[mid] || 0) + (qc[slug][mid].mentions || 0);
      });
    });
    return out;
  }
  function totalMentions(g) {
    const mm = modelMentions(g);
    return Object.values(mm).reduce((a, b) => a + b, 0);
  }

  function buildDerived() {
    const d = state.data;
    const hist = d.gu[d.aiSeoulOrder[0]].history || [];
    state.weeks = hist.map((h) => h.week).sort();
    state.latestWeek = d.meta.genrank.weekStart;
    if (!state.weeks.includes(state.latestWeek)) state.weeks.push(state.latestWeek);
    state.totalEntities = d.meta.genrank.totalEntities;
    state.tracked = Object.keys(d.gu)
      .filter((g) => (d.gu[g].history || []).some((h) => h.rank != null))
      .sort((a, b) => d.gu[a].aiSeoulRank - d.gu[b].aiSeoulRank);
    state.untracked = d.aiSeoulOrder.filter((g) => !state.tracked.includes(g));
    state.weekCache = {};
  }

  function prevWeek(w) {
    const i = state.weeks.indexOf(w);
    return i > 0 ? state.weeks[i - 1] : null;
  }
  function histRank(gu, w) {
    if (!w) return null;
    const x = (state.data.gu[gu].history || []).find((h) => h.week === w);
    return x && x.rank != null ? x.rank : null;
  }

  // 선택한 측정 주의 실제 순위 데이터만 계산 (없는 주는 지어내지 않음)
  function weekInfo(w) {
    if (state.weekCache[w]) return state.weekCache[w];
    const isLatest = w === state.latestWeek;
    const prevW = prevWeek(w);
    const rows = [];
    if (isLatest) {
      state.data.aiSeoulOrder.forEach((gu) => {
        const gr = state.data.gu[gu].genrank;
        const prevRaw = gr.previousRank;
        const prev = prevRaw != null && prevRaw <= state.totalEntities ? prevRaw : null;
        const isNew = prevRaw != null && prevRaw > state.totalEntities;
        rows.push({
          gu, seoulRank: state.data.gu[gu].aiSeoulRank, natRank: gr.rank,
          prev, delta: prev != null ? prev - gr.rank : null, isNew,
          score: gr.score, isLatest: true,
        });
      });
    } else {
      const tracked = state.tracked
        .map((gu) => ({ gu, r: histRank(gu, w) }))
        .filter((o) => o.r != null)
        .sort((a, b) => a.r - b.r);
      tracked.forEach((o, i) => {
        const prevR = prevW ? histRank(o.gu, prevW) : null;
        rows.push({
          gu: o.gu, seoulRank: i + 1, natRank: o.r, prev: prevR,
          delta: prevR != null ? prevR - o.r : null, isNew: false, score: null, isLatest: false,
        });
      });
    }
    const info = { week: w, isLatest, prevWeek: prevW, rows };
    state.weekCache[w] = info;
    return info;
  }

  function moverGroups(rows) {
    const withDelta = rows.filter((r) => r.delta != null && r.delta !== 0);
    const group = (list, asc) => {
      const by = new Map();
      list.forEach((r) => { if (!by.has(r.delta)) by.set(r.delta, []); by.get(r.delta).push(r); });
      return Array.from(by.entries())
        .sort((a, b) => (asc ? a[0] - b[0] : b[0] - a[0]))
        .map(([delta, items]) => ({ delta, items }));
    };
    return {
      ups: group(withDelta.filter((r) => r.delta > 0), false),
      downs: group(withDelta.filter((r) => r.delta < 0), true),
    };
  }

  function deltaBadge(row) {
    if (row.isNew) return '<span class="delta delta-new">신규 진입</span>';
    if (row.delta == null) return '<span class="delta delta-flat">—</span>';
    if (row.delta > 0) return `<span class="delta delta-up">▲${row.delta}</span>`;
    if (row.delta < 0) return `<span class="delta delta-down">▼${-row.delta}</span>`;
    return '<span class="delta delta-flat">유지</span>';
  }

  function heartBtn(gu, opts) {
    opts = opts || {};
    const on = state.basket.includes(gu);
    const compact = !!opts.compact;
    return `<button class="heart-btn ${compact ? "compact" : ""} ${on ? "is-on" : ""}" type="button" data-heart="${esc(gu)}" aria-pressed="${on}" aria-label="${esc(gu)} 찜하기 (최대 3곳)"><span class="h-ic" aria-hidden="true">${ico("heart", compact ? 20 : 16)}</span>${compact ? "" : `<span class="h-tx">${on ? "찜함" : "찜"}</span>`}</button>`;
  }

  function refreshHearts() {
    $$("[data-heart]").forEach((btn) => {
      const gu = btn.dataset.heart;
      const on = state.basket.includes(gu);
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      const tx = btn.querySelector(".h-tx");
      if (tx) tx.textContent = on ? "찜함" : "찜";
    });
  }

  /* ───────────────────────── 메타 / 스켈레톤 / 에러 ───────────────────────── */
  const BASE_META = {};

  function captureBaseMeta() {
    BASE_META.title = document.title;
    BASE_META.desc = $('meta[name="description"]') ? $('meta[name="description"]').content : "";
    BASE_META.ogTitle = $('meta[property="og:title"]') ? $('meta[property="og:title"]').content : "";
    BASE_META.ogDesc = $('meta[property="og:description"]') ? $('meta[property="og:description"]').content : "";
    BASE_META.ogUrl = $('meta[property="og:url"]') ? $('meta[property="og:url"]').content : "";
    BASE_META.canonical = $('link[rel="canonical"]') ? $('link[rel="canonical"]').href : location.href;
  }
  function setMeta(attr, key, val) {
    const el = document.querySelector(`meta[${attr}="${key}"]`);
    if (el) el.setAttribute("content", val);
  }
  function prodGuUrl(gu) {
    const base = (BASE_META.canonical || location.href).split("?")[0].split("#")[0];
    return base + "?gu=" + encodeURIComponent(gu);
  }
  function setGuMeta(gu) {
    const g = guData(gu);
    if (!g) return;
    const r = g.reality;
    const title = `${gu} 현실 성적표 — AI 서울 ${g.aiSeoulRank}위 vs 3.3㎡당 ${nf(r.price.perPyeong)}만원 | 동네 현실 판독기`;
    const desc = `${gu}: AI 서울 ${g.aiSeoulRank}위(GenRank 전국 ${g.genrank.rank}위, ${state.latestWeek} 주) · 평균 매매 ${r.price.saleEok.toFixed(1)}억 · 3.3㎡당 ${nf(r.price.perPyeong)}만원 · 전세가율 ${r.price.jeonseRatio}% · 인구 10만 명당 범죄 ${nf(r.safety.crimePer100k)}건(서울 ${r.safety.rank}위) · 사설학원 ${nf(r.school.academies)}곳 · 지하철역 ${r.transit.stations}개. 공공 통계 4종으로 판독한 ${gu} 성적표와 이사·계약 전 체크리스트.`;
    document.title = title;
    setMeta("name", "description", desc);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", desc);
    setMeta("property", "og:url", guPageUrl(gu));
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", desc);
    /* v3: 구별 전용 정적 페이지가 생겨 canonical 은 메인 주소를 그대로 둔다 */
  }
  function resetMeta() {
    if (!BASE_META.title) return;
    document.title = BASE_META.title;
    setMeta("name", "description", BASE_META.desc);
    setMeta("property", "og:title", BASE_META.ogTitle);
    setMeta("property", "og:description", BASE_META.ogDesc);
    setMeta("property", "og:url", BASE_META.ogUrl);
    setMeta("name", "twitter:title", BASE_META.ogTitle);
    setMeta("name", "twitter:description", BASE_META.ogDesc);
    const link = $('link[rel="canonical"]');
    if (link) link.setAttribute("href", BASE_META.canonical);
  }

  const SK_CARD_RESULT = '<div class="sk-card" aria-hidden="true"><span class="sk" style="height:14px;width:34%"></span><span class="sk" style="height:26px;width:58%"></span><span class="sk" style="height:12px;width:92%"></span><span class="sk" style="height:48px;width:100%"></span><span class="sk" style="height:36px;width:70%"></span></div>';
  const SK_CARD_MOVER = '<div class="sk-card" aria-hidden="true"><span class="sk" style="height:14px;width:40%"></span><span class="sk" style="height:28px;width:64%"></span><span class="sk" style="height:12px;width:80%"></span></div>';
  const SK_CARD_ROW = '<div class="sk-card" aria-hidden="true"><span class="sk" style="height:12px;width:90%"></span></div>';

  function renderSkeletons() {
    const set = (id, html) => { const el = $(id); if (el) { el.innerHTML = html; el.setAttribute("aria-busy", "true"); } };
    set("#result-summary", '<div class="sk-row"><span class="sk" style="height:30px;width:220px"></span><span class="sk" style="height:16px;width:60%"></span></div>');
    set("#result-cards", SK_CARD_RESULT + SK_CARD_RESULT + SK_CARD_RESULT);
    set("#movers-strip", SK_CARD_MOVER + SK_CARD_MOVER + SK_CARD_MOVER);
    set("#weekly-list", SK_CARD_ROW + SK_CARD_ROW + SK_CARD_ROW + SK_CARD_ROW + SK_CARD_ROW);
    set("#weekly-insight", '<div class="sk-row"><span class="sk" style="height:14px;width:40%"></span><span class="sk" style="height:60px;width:100%"></span><span class="sk" style="height:14px;width:80%"></span></div>');
    set("#rank-list", SK_CARD_ROW + SK_CARD_ROW + SK_CARD_ROW + SK_CARD_ROW + SK_CARD_ROW);
    const sc = $("#summary-card"); if (sc) sc.innerHTML = '<div class="sk-row"><span class="sk" style="height:14px;width:40%"></span><span class="sk" style="height:22px;width:70%"></span><span class="sk" style="height:120px;width:100%"></span></div>';
    const ra = $("#result-actions"); if (ra) ra.innerHTML = "";
  }
  function hideBootError() {
    const el = $("#boot-error");
    if (el) el.hidden = true;
    document.documentElement.dataset.ready = "";
  }
  function setDataStatus(text, warn) {
    const el = $("#data-status");
    const tx = $("#data-status-text");
    if (tx && text) tx.textContent = text;
    if (el) el.classList.toggle("is-warn", !!warn);
  }
  function showBootError(hasStatic) {
    /* v5: 이미 정적 미리렌더된 본문이 있으면 DOM을 건드리지 않고 1줄 상태 배지로만 알린다 */
    if (hasStatic) {
      setDataStatus("내장 스냅샷 요약으로 표시 중 — 실시간 갱신 기능 일부 제한(새로고침으로 재시도) · 출처: GenRank.com", true);
      document.documentElement.dataset.ready = "static";
      ["#result-summary", "#result-cards", "#movers-strip", "#weekly-list", "#rank-list", "#weekly-insight"].forEach((id) => {
        const x = $(id); if (x) x.setAttribute("aria-busy", "false");
      });
      return;
    }
    let el = $("#boot-error");
    if (!el) {
      /* 오류 안내는 정적 HTML 본문에 두지 않고, 데이터 로드가 실제로 실패했을 때만 이 스크립트가 만든다. */
      el = document.createElement("div");
      el.id = "boot-error"; el.className = "boot-error"; el.setAttribute("role", "alert");
      el.innerHTML = '<strong>데이터를 불러오지 못했어요.</strong><p>인터넷 연결을 확인한 뒤 <b>다시 시도</b>를 눌러 주세요. 문제가 계속되면 잠시 후 새로고침해 주세요.</p><button class="btn btn-primary" id="retry-btn" type="button">다시 시도</button>';
      const main = document.querySelector("main") || document.body;
      main.insertBefore(el, main.firstChild);
      const rb = el.querySelector("#retry-btn");
      if (rb) rb.addEventListener("click", () => { boot(); });
    }
    el.hidden = false;
    document.documentElement.dataset.ready = "error";
    ["#result-summary", "#result-cards", "#movers-strip", "#weekly-list", "#rank-list", "#weekly-insight"].forEach((id) => {
      const x = $(id); if (x) x.setAttribute("aria-busy", "false");
    });
  }

  /* ───────────────────────── URL / 저장 상태 ───────────────────────── */
  function buildShareUrl(opts) {
    opts = opts || {};
    const base = location.origin + location.pathname;
    const p = new URLSearchParams();
    const gu = opts.gu !== undefined ? opts.gu : state.drawer;
    if (gu) p.set("gu", gu);
    if (state.mode !== "ai") p.set("mode", state.mode);
    if (state.basket.length) p.set("cmp", state.basket.join(","));
    if (state.duelA !== "관악구" || state.duelB !== "강동구") { p.set("a", state.duelA); p.set("b", state.duelB); }
    const q = p.toString();
    return base + (q ? "?" + q : "");
  }
  function shareUrl() { return buildShareUrl({ gu: null }); }
  function updateUrl() {
    if (!state.data) return;
    try { history.replaceState(null, "", buildShareUrl()); } catch (e) { /* ignore */ }
  }

  function initStateFromStorageAndUrl() {
    const saved = lsGet(LS_KEY.cond, null);
    if (saved && typeof saved === "object") {
      if (state.data.personas[saved.persona]) state.persona = saved.persona;
      if (saved.budgetType === "sale" || saved.budgetType === "jeonse") state.budgetType = saved.budgetType;
      if (saved.budgets && typeof saved.budgets === "object") {
        ["sale", "jeonse"].forEach((t) => {
          if (saved.budgets[t] != null) state.budgets[t] = clampBudget(t, saved.budgets[t]);
        });
      }
    }
    const params = new URLSearchParams(location.search);
    const m = params.get("mode");
    if (m === "ai") state.mode = "ai";
    else if (m && state.data.personas[m]) { state.mode = m; state.persona = m; }

    const sw = lsGet(LS_KEY.week, null);
    state.week = sw && state.weeks.includes(sw) ? sw : state.latestWeek;

    const cmp = params.get("cmp");
    if (cmp) {
      const list = cmp.split(",").map((s) => s.trim())
        .filter((g, i, arr) => guData(g) && arr.indexOf(g) === i).slice(0, 3);
      if (list.length) state.basket = list;
    } else {
      const sb = lsGet(LS_KEY.basket, []);
      if (Array.isArray(sb)) {
        state.basket = sb.filter((g, i, arr) => guData(g) && arr.indexOf(g) === i).slice(0, 3);
      }
    }

    const a = params.get("a"), b = params.get("b");
    if (a && guData(a)) state.duelA = a;
    if (b && guData(b)) state.duelB = b;
    if (!a && !b && state.basket.length >= 2) { state.duelA = state.basket[0]; state.duelB = state.basket[1]; }

    const cg = lsGet(LS_KEY.checklistGu, null);
    if (cg && guData(cg)) state.checklistGu = cg;

    let guParam = params.get("gu");
    if (guParam) { try { guParam = decodeURIComponent(guParam); } catch (e) { /* ignore */ } }
    if (!guParam || !guData(guParam)) {
      let h = (location.hash || "").replace(/^#/, "");
      try { h = decodeURIComponent(h); } catch (e) { /* ignore */ }
      if (h) {
        if (guData(h)) guParam = h;
        else if (HASH_TO_GU[h]) guParam = HASH_TO_GU[h];
      }
    }
    state.pendingGu = guParam && guData(guParam) ? guParam : null;
  }

  /* ───────────────────────── 히어로 진단 ───────────────────────── */
  function renderDiag() {
    if (!state.data) return;
    const p = state.data.personas[state.persona];
    $$("#diag-persona .p-chip").forEach((b) => b.setAttribute("aria-pressed", b.dataset.persona === state.persona ? "true" : "false"));
    const desc = $("#diag-persona-desc");
    if (desc) desc.textContent = p ? p.desc : "";
    $$(".seg-btn").forEach((b) => b.setAttribute("aria-pressed", b.dataset.ptype === state.budgetType ? "true" : "false"));
    const cfg = BUDGET[state.budgetType];
    const range = $("#budget-range");
    range.min = cfg.min; range.max = cfg.max; range.step = cfg.step;
    range.value = curBudget();
    range.setAttribute("aria-valuetext", `${cfg.label} 예산 ${fmtBudget(curBudget())}억 이하`);
    const out = $("#budget-out");
    out.textContent = `${cfg.label} ${fmtBudget(curBudget())}억 이하`;
    const hint = $("#diag-budget-hint");
    if (hint) hint.textContent = cfg.hint;
    renderBiasMatch();
  }

  function budgetView() {
    const p = state.data.personas[state.persona];
    const cfg = BUDGET[state.budgetType];
    const b = curBudget();
    const within = [], outside = [];
    p.results.forEach((r) => {
      const price = guData(r.gu).reality.price[cfg.field];
      if (price <= b + 1e-9) within.push(r); else outside.push({ r, price });
    });
    outside.sort((a, b2) => a.price - b2.price);
    return { persona: p, cfg, budget: b, within, outside, cheapestOutside: outside[0] || null };
  }
  function widenBudget(price) {
    const cfg = BUDGET[state.budgetType];
    return clampBudget(state.budgetType, Math.ceil(price / cfg.step - 1e-9) * cfg.step);
  }

  function emptyStateHtml(view) {
    const co = view.cheapestOutside;
    const cfg = view.cfg;
    if (!co) {
      return `<div class="empty-state"><div class="es-ic" aria-hidden="true">${ico("home", 40)}</div><h3>조건에 맞는 동네가 없어요</h3><p>예산을 넓히거나 조건을 초기화해 보세요.</p><div class="es-actions"><button class="btn btn-primary" type="button" data-empty-act="reset">조건 초기화</button></div></div>`;
    }
    const newB = widenBudget(co.price);
    const add = Math.round((newB - view.budget) * 10) / 10;
    return `<div class="empty-state" id="result-empty">
      <div class="es-ic" aria-hidden="true">${ico("home", 40)}</div>
      <h3>이 예산 안에는 맞는 동네가 없어요</h3>
      <p>예산을 조금 넓히면 <b>${esc(co.r.gu)}</b>(평균 ${cfg.label}가 ${co.price.toFixed(1)}억)부터 들어와요. 지금 예산 ${fmtBudget(view.budget)}억 → <b>${fmtBudget(newB)}억</b>으로 넓혀 보세요.</p>
      <div class="es-actions">
        <button class="btn btn-primary" type="button" data-empty-act="widen">예산 넓히기 (+${fmtBudget(add)}억)</button>
        <button class="btn btn-ghost" type="button" data-empty-act="reset">조건 초기화</button>
      </div>
    </div>`;
  }

  const METRIC_KEYS = {
    price: "집값", jeonse: "전세", ratio: "전세가율", safety: "치안", school: "학군", transit: "교통",
  };
  function realityRanks(g) {
    const m = g.reality;
    return { price: m.price.cheapRank, jeonse: m.price.jeonseRank, ratio: m.price.ratioRank, safety: m.safety.rank, school: m.school.rank, transit: m.transit.rank };
  }

  function resultCardHtml(r, idx, view) {
    const gu = r.gu;
    const g = guData(gu);
    const m = g.reality;
    const p = view.persona;
    const gr = g.genrank;
    const prev = gr.previousRank != null && gr.previousRank <= state.totalEntities ? gr.previousRank : null;
    const isNew = gr.previousRank != null && gr.previousRank > state.totalEntities;
    const dlt = prev != null ? prev - gr.rank : null;
    let dHtml;
    if (isNew) dHtml = '<span class="delta delta-new">신규 진입</span>';
    else if (dlt == null) dHtml = '<span class="delta delta-flat">—</span>';
    else if (dlt > 0) dHtml = `<span class="delta delta-up">▲${dlt}</span>`;
    else if (dlt < 0) dHtml = `<span class="delta delta-down">▼${-dlt}</span>`;
    else dHtml = '<span class="delta delta-flat">유지</span>';

    const diff = g.aiSeoulRank - r.rank;
    const diffTxt = diff > 0 ? `현실에서 ▲${diff}계단` : diff < 0 ? `현실에서 ▼${-diff}계단` : "같은 순위";
    const rr = realityRanks(g);
    const keys = Object.keys(p.weights).sort((a, b) => rr[a] - rr[b]);
    const best = keys[0], worst = keys[keys.length - 1];
    const metrics = [
      ["평균 매매", `${m.price.saleEok.toFixed(1)}억`],
      ["3.3㎡당", `${nf(m.price.perPyeong)}만`],
      ["전세", `${m.price.jeonseEok.toFixed(1)}억`],
      ["전세가율", `${m.price.jeonseRatio}%`],
      ["범죄/10만", `${nf(m.safety.crimePer100k)}건`],
      ["사설학원", `${nf(m.school.academies)}곳`],
      ["지하철역", `${m.transit.stations}개`],
    ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");

    return `<article class="res-card ${idx === 0 ? "is-first" : ""}" data-gu="${esc(gu)}">
      <div class="rc-top">
        <span class="rc-rank">추천 ${idx + 1}순위</span>
        <span class="rc-score"><b>${r.score.toFixed(1)}</b>점 <small>${esc(p.short)} 기준 · 서울 ${r.rank}위</small></span>
      </div>
      <div class="rc-title">
        <h3><button class="gu-open" type="button" data-gu="${esc(gu)}">${esc(gu)}</button></h3>
        <span class="wk-badge">${state.latestWeek} 주</span>
        ${dHtml}
      </div>
      <p class="rc-ai">AI 서울 <b>${g.aiSeoulRank}위</b> → 현실 <b>${r.rank}위</b> (${diffTxt}) · <a class="gr-link" href="${esc(gr.url)}" target="_blank" rel="noopener">GenRank 원문 ↗</a></p>
      <dl class="rc-metrics">${metrics}</dl>
      <p class="rc-why"><b>강점</b> ${METRIC_KEYS[best]} 서울 ${rr[best]}위 · <b>주의</b> ${METRIC_KEYS[worst]} 서울 ${rr[worst]}위 — 가중치 ${p.weights[best]}% / ${p.weights[worst]}%</p>
      <div class="rc-actions">
        <button class="btn btn-primary btn-sm" type="button" data-r-act="check" data-gu="${esc(gu)}">체크리스트 만들기</button>
        <button class="btn btn-ghost btn-sm" type="button" data-r-act="open" data-gu="${esc(gu)}">성적표</button>
        ${heartBtn(gu)}
      </div>
    </article>`;
  }

  function renderResult() {
    if (!state.data) return;
    const view = budgetView();
    const p = view.persona;
    const cfg = view.cfg;
    const sum = $("#result-summary"), cardsEl = $("#result-cards"), actionsEl = $("#result-actions");
    sum.setAttribute("aria-busy", "false");
    cardsEl.setAttribute("aria-busy", "false");
    sum.innerHTML = `<div class="result-cond">
        <span class="rc-pill">${esc(p.label)}</span>
        <span class="rc-pill">${cfg.label} 예산 ${fmtBudget(view.budget)}억 이하</span>
        <span class="rc-pill ${view.within.length ? "rc-ok" : "rc-empty"}">예산 안 ${view.within.length}곳 / 25곳</span>
      </div>` + (view.within.length
      ? `<p class="result-lead">예산 ${fmtBudget(view.budget)}억 이하에서 <b>${esc(p.short)} 기준</b> 상위 ${Math.min(3, view.within.length)}곳을 골랐습니다. 카드의 <b>체크리스트 만들기</b>를 누르면 실제 수치가 들어간 계약 전 점검표가 바로 열립니다.</p>`
      : "");
    if (!view.within.length) {
      cardsEl.innerHTML = emptyStateHtml(view);
      actionsEl.innerHTML = "";
      return;
    }
    cardsEl.innerHTML = view.within.slice(0, 3).map((r, i) => resultCardHtml(r, i, view)).join("");
    actionsEl.innerHTML = `<button class="btn btn-ghost" type="button" data-r-act="all">${esc(p.short)} 기준 25개 구 전체 순위 보기 ↓</button><span class="ra-note">조건·찜·체크리스트는 이 브라우저에만 저장됩니다.</span>`;
  }

  /* ───────────────────────── 주간 변동 리포트 ───────────────────────── */
  function weekOptionLabel(w) {
    if (w === state.latestWeek) return `${w} 주 (최신)`;
    return w === state.weeks[0] ? `${w} 주 (8주 전)` : `${w} 주`;
  }
  function buildWeekSelects() {
    const opts = state.weeks.slice().reverse().map((w) => `<option value="${w}">${esc(weekOptionLabel(w))}</option>`).join("");
    $$(".js-week-select").forEach((sel) => { sel.innerHTML = opts; sel.value = state.week; });
  }
  function syncWeekSelects() {
    $$(".js-week-select").forEach((sel) => {
      if (sel.id === "week-select-1") {
        // 순위 판독 탭이 'AI 추천 그대로'일 때만 측정 주를 바꿀 수 있음(현실 순위는 최신 공표 통계 고정)
        const isAi = state.mode === "ai";
        sel.value = isAi ? state.week : state.latestWeek;
        sel.disabled = !isAi;
        sel.title = isAi ? "AI 순위 측정 주 선택" : "현실 기준 순위는 최신 공표 통계 기준이라 측정 주와 무관합니다";
      } else {
        sel.value = state.week;
      }
    });
  }

  function moverCardHtml(g, pos) {
    const list = g.items.map((r) => {
      const gr = guData(r.gu).genrank;
      return `<li><button class="gu-open" type="button" data-gu="${esc(r.gu)}">${esc(r.gu)}</button><span class="ml-rank">전국 ${r.prev}위 → <b>${r.natRank}위</b></span> <a class="gr-link" href="${esc(gr.url)}" target="_blank" rel="noopener">원문 ↗</a></li>`;
    }).join("");
    return `<article class="mover-card up">
      <div class="mc-head"><span class="mc-pos">${pos}</span><span class="mc-delta">▲${g.delta}</span><span class="wk-badge">${state.week} 주</span></div>
      <ul class="mc-list">${list}</ul>
    </article>`;
  }

  function renderWeekly() {
    if (!state.data) return;
    syncWeekSelects();
    const info = weekInfo(state.week);
    const p = state.data.personas[state.persona];
    const groups = moverGroups(info.rows);
    const topUps = groups.ups.slice(0, 3);

    // 제목
    const mTitle = $("#movers-title"), mSub = $("#movers-sub");
    mTitle.childNodes[0].nodeValue = (info.isLatest ? "이번 주 AI 추천 변동 Top 3 " : `${state.week} 주 AI 추천 변동 Top 3 `);
    mSub.textContent = info.prevWeek ? `전주(${info.prevWeek}) 대비 · GenRank 전국 순위` : "";

    // 변동 Top 3 스트립
    const strip = $("#movers-strip");
    strip.setAttribute("aria-busy", "false");
    if (!info.prevWeek) {
      strip.innerHTML = `<div class="movers-empty">첫 측정 주(${state.week})라 직전 주 순위가 없어 변동(▲/▼)을 계산하지 않았어요. 다음 주부터 이 자리에 상승 Top 3가 표시됩니다.</div>`;
    } else if (!topUps.length) {
      strip.innerHTML = `<div class="movers-empty">${state.week} 주에는 전주 대비 상승한 구가 없습니다.</div>`;
    } else {
      strip.innerHTML = topUps.map((g, i) => moverCardHtml(g, i + 1)).join("");
    }

    // 전체 변동 리스트 — 변동이 큰 순(신규 진입 → |변동| 큰 순 → 전국 순위)
    const listEl = $("#weekly-list");
    listEl.setAttribute("aria-busy", "false");
    const meta = $("#weekly-meta");
    meta.textContent = info.isLatest ? `${state.week} 주 · 25개 구 전체 · 변동 큰 순` : `${state.week} 주 · 8주 추적 ${info.rows.length}개 구 · 변동 큰 순`;
    const sortedRows = info.rows.slice().sort((a, b) => {
      const ka = a.isNew ? 100000 : (a.delta == null ? -1 : Math.abs(a.delta));
      const kb = b.isNew ? 100000 : (b.delta == null ? -1 : Math.abs(b.delta));
      return kb - ka || a.natRank - b.natRank;
    });
    listEl.innerHTML = sortedRows.map((r) => {
      const g = guData(r.gu);
      const pr = personaResult(state.persona, r.gu);
      const rankTxt = r.isLatest
        ? `전국 ${r.prev != null ? r.prev + "위 → " : ""}<b>${r.natRank}위</b>`
        : `전국 ${r.prev != null ? r.prev + "위 → " : ""}<b>${r.natRank}위</b>`;
      return `<div class="wl-row" data-gu="${esc(r.gu)}">
        <div class="wl-gu"><button class="gu-open" type="button" data-gu="${esc(r.gu)}">${esc(r.gu)}</button>${r.isNew ? '<span class="delta delta-new">전주 순위권 밖</span>' : deltaBadge(r)}</div>
        <span class="wl-rank">${rankTxt}</span>
        <span class="wl-real">내 기준 <b>${pr ? pr.rank + "위" : "—"}</b></span>
        <a class="gr-link" href="${esc(g.genrank.url)}" target="_blank" rel="noopener">원문 ↗</a>
      </div>`;
    }).join("");

    // 데이터 범위 안내 (정직 표기)
    const note = $("#weekly-note");
    if (info.isLatest) {
      note.innerHTML = `<b>읽는 법</b> · ${state.week} 최신 주는 25개 구 전체의 전국 순위와 전주 순위(<code>previous_rank</code>)가 GenRank 원본에 있습니다. 전주 순위가 ${state.totalEntities + 1}(전체 ${state.totalEntities}개 지역 밖)이면 변동 수치 대신 <b>신규 진입</b>으로 표시합니다. 8주 히스토리(${state.weeks[0]}~)는 추적 대상 ${state.tracked.length}개 구만 제공되어, 과거 주를 고르면 그 ${state.tracked.length}개 구만 표시합니다.`;
    } else {
      note.innerHTML = `<b>데이터 범위</b> · ${state.week} 주는 GenRank 8주 히스토리 추적 대상 <b>${state.tracked.length}개 구</b>의 전국 순위만 원본에 있습니다. 추적 대상이 아닌 ${state.untracked.length}개 구(${state.untracked.join("·")})는 이 주 순위 데이터가 없어 표시하지 않았습니다.${info.prevWeek ? "" : " 첫 측정 주라 직전 주 순위가 없어 변동(▲/▼)은 비워 두었습니다."}`;
    }

    // 요약 카드
    const rowsWithDelta = info.rows.filter((r) => r.delta != null);
    const nUp = rowsWithDelta.filter((r) => r.delta > 0).length;
    const nDown = rowsWithDelta.filter((r) => r.delta < 0).length;
    const nFlat = rowsWithDelta.filter((r) => r.delta === 0).length;
    const nNew = info.rows.filter((r) => r.isNew).length;
    const top1 = info.rows[0];
    const topUp = groups.ups[0], topDown = groups.downs[0];
    const myTop = state.data.personas[state.persona].results[0];
    const myTopG = guData(myTop.gu);
    const pct = state.data.personas[state.persona];
    const upTxt = topUp ? topUp.items.map((r) => `${r.gu} ▲${topUp.delta}`).join(" · ") : "—";
    const downTxt = topDown ? topDown.items.map((r) => `${r.gu} ▼${-topDown.delta}`).join(" · ") : "—";
    let items = "";
    if (info.prevWeek) {
      items += `<li><span class="wi-tag up">상승</span><span>${esc(upTxt)}</span></li>`;
      items += `<li><span class="wi-tag down">하락</span><span>${esc(downTxt)}</span></li>`;
      items += `<li><span class="wi-tag">흐름</span><span>상승 <b>${nUp}</b>곳 · 하락 <b>${nDown}</b>곳 · 유지 <b>${nFlat}</b>곳${nNew ? ` · 신규 진입 <b>${nNew}</b>곳` : ""}</span></li>`;
    } else {
      items += `<li><span class="wi-tag">첫 주</span><span>${state.week}는 첫 측정 주라 전주 비교가 없습니다.</span></li>`;
    }
    if (top1) {
      items += `<li><span class="wi-tag">AI 1위</span><span><b>${esc(top1.gu)}</b> 전국 ${top1.natRank}위${top1.score != null ? ` · ${top1.score}점` : ""}${info.isLatest ? "" : " (서울 추적 구 중)"}</span></li>`;
    }
    items += `<li><span class="wi-tag mine">내 조건 1위</span><span><b>${esc(myTop.gu)}</b> — ${esc(pct.short)} 현실 ${myTop.rank}위(${myTop.score.toFixed(1)}점) · AI 서울 ${myTopG.aiSeoulRank}위</span></li>`;
    const wi = $("#weekly-insight");
    wi.innerHTML = `<p class="wi-kicker">주간 리포트 요약</p>
      <h3>${state.week} 주${info.isLatest ? " · 최신 에디션" : " · 히스토리"}</h3>
      <ul class="wi-list">${items}</ul>
      <p class="wi-foot">출처: GenRank.com 8주 히스토리(전국 473개 지역 중 순위) · ${info.isLatest ? "전주 순위는 previous_rank 기준" : "추적 " + state.tracked.length + "개 구 기준"}. 내 조건(${esc(p.label)})은 최신 공표 공공 통계 기준이라 측정 주와 무관합니다.</p>`;

    // 히어로 한 줄 (항상 최신 주 기준)
    const hwl = $("#hero-week-line");
    if (hwl) {
      const li = weekInfo(state.latestWeek);
      const lg = moverGroups(li.rows);
      const u = lg.ups[0], d = lg.downs[0];
      const newNames = li.rows.filter((r) => r.isNew).map((r) => r.gu);
      hwl.innerHTML = u
        ? `${state.latestWeek} 주 변동 — 최다 상승 <b>${esc(u.items.map((r) => r.gu).join("·"))}</b> <span class="hwl-delta">▲${u.delta}</span> (전국 ${u.items[0].prev}→${u.items[0].natRank}위)${newNames.length ? ` · 신규 진입 ${esc(newNames.join("·"))}` : ""} · 하락 ${esc(d.items.map((r) => r.gu).join("·"))} ▼${-d.delta}`
        : `${state.latestWeek} 주 변동 데이터를 불러오지 못했어요.`;
    }
  }

  function setWeek(w) {
    if (!state.data || !state.weeks.includes(w)) return;
    state.week = w;
    lsSet(LS_KEY.week, w);
    syncWeekSelects();
    renderWeekly();
    if (state.mode === "ai") {
      state.showAll = false;
      renderRanking({ animate: false });
      renderSummary();
    }
  }

  /* ───────────────────────── 03 순위 판독 (페르소나 바 + 랭킹 + 요약) ───────────────────────── */
  function renderPersonaBar() {
    const d = state.data;
    const el = $("#persona-bar");
    const items = [
      `<button class="persona-btn persona-ai" role="tab" data-mode="ai" aria-selected="false"><strong>${ico("spark", 15)}AI 추천 그대로</strong><small>GenRank 순위 · 선택한 측정 주</small></button>`,
    ].concat(PERSONA_ORDER.map((pid) => {
      const p = d.personas[pid];
      return `<button class="persona-btn" role="tab" data-mode="${pid}" aria-selected="false"><strong>${esc(p.label)}</strong><small>${esc(p.desc.split(" · ").map((x) => x.replace(/%/g, "")).join(" · "))}</small></button>`;
    }));
    el.innerHTML = items.join("");
  }
  function syncPersonaBar() {
    $$("#persona-bar .persona-btn").forEach((b) => {
      const on = b.dataset.mode === state.mode;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
  }

  function setMode(mode) {
    if (!state.data) return;
    if (mode !== "ai" && !state.data.personas[mode]) return;
    state.mode = mode;
    if (mode !== "ai") {
      state.persona = mode;
      saveCond();
      renderDiag();
      renderResult();
      renderWeekly();
      renderChecklist();
    }
    syncPersonaBar();
    state.showAll = false;
    syncWeekSelects();
    renderRanking({ animate: true });
    renderSummary();
    renderDuel();
    updateUrl();
  }

  function setPersona(id) {
    if (!state.data || !state.data.personas[id]) return;
    state.persona = id;
    saveCond();
    if (state.mode !== "ai" && state.mode !== id) state.mode = id;
    renderDiag();
    renderResult();
    renderWeekly();
    renderChecklist();
    if (state.mode !== "ai") {
      syncPersonaBar();
      syncWeekSelects();
      renderRanking({ animate: true });
      renderSummary();
      renderDuel();
    }
    updateUrl();
  }

  function setBudgetType(t) {
    if (!BUDGET[t] || t === state.budgetType) return;
    state.budgetType = t;
    saveCond();
    renderDiag();
    renderResult();
    renderChecklist();
  }

  function setBudget(v) {
    state.budgets[state.budgetType] = clampBudget(state.budgetType, v);
    saveCond();
    renderDiag();
    renderResult();
    renderChecklist();
  }

  function aiRowHtml(r) {
    const gu = r.gu;
    const g = guData(gu);
    const m = g.reality;
    const chips = [
      `<span class="chip">평당 ${nf(m.price.perPyeong)}만</span>`,
      `<span class="chip">범죄 ${nf(m.safety.crimePer100k)}건</span>`,
      `<span class="chip">학원 ${nf(m.school.academies)}</span>`,
      `<span class="chip">역 ${m.transit.stations}</span>`,
    ].join("");
    const topN = r.isLatest ? 3 : 3;
    const badge = (r.isLatest && g.aiSeoulRank <= topN) ? '<span class="badge badge-ai">AI 픽 TOP 3</span>' : "";
    const sub = r.isLatest
      ? `전국 ${r.natRank}위 · GenRank ${r.score.toFixed(1)}점 · 4주 언급 ${totalMentions(g)}회`
      : `전국 ${r.natRank}위 · 8주 히스토리${r.prev == null ? " · 전주 데이터 없음" : ""}`;
    const scoreMain = r.isLatest ? r.score.toFixed(1) : r.natRank;
    const scoreCap = r.isLatest ? "GenRank" : "전국 순위";
    const maxSeoul = r.isLatest ? 25 : Math.max(1, weekInfo(state.week).rows.length);
    const barW = r.isLatest ? Math.max(4, (r.score / 94.09) * 100) : Math.max(6, ((maxSeoul - r.seoulRank + 1) / maxSeoul) * 100);
    return `<article class="rank-row ${r.seoulRank <= 3 ? "is-top" : ""}" data-gu="${esc(gu)}">
      <div class="rank-pos"><span class="rank-num">${r.seoulRank}</span><span class="rank-cap">${r.isLatest ? "AI 서울" : "추적 구 중"}</span></div>
      <div class="rank-main">
        <div class="rank-title">
          <h3><button class="gu-open" type="button" data-gu="${esc(gu)}">${esc(gu)}</button></h3>
          <span class="wk-badge">${state.week} 주</span>${deltaBadge(r)}${badge}
          <a class="gr-link" href="${esc(g.genrank.url)}" target="_blank" rel="noopener">GenRank 원문 ↗</a>
        </div>
        <div class="rank-sub">${sub}</div>
        <div class="rank-metrics">${chips}</div>
        <div class="rank-bar"><span style="width:${barW.toFixed(1)}%"></span></div>
      </div>
      <div class="rank-side">
        <div class="rank-score"><strong>${scoreMain}</strong><small>${scoreCap}</small></div>
        ${heartBtn(gu, { compact: true })}
      </div>
    </article>`;
  }

  function personaRowHtml(gu, mode) {
    const g = guData(gu);
    const m = g.reality;
    const res = personaResult(mode, gu);
    const gr = g.genrank;
    const chips = [
      `<span class="chip">평당 ${nf(m.price.perPyeong)}만</span>`,
      `<span class="chip">범죄 ${nf(m.safety.crimePer100k)}건</span>`,
      `<span class="chip">학원 ${nf(m.school.academies)}</span>`,
      `<span class="chip">역 ${m.transit.stations}</span>`,
    ].join("");
    const ch = res.change;
    const dCls = ch > 0 ? "delta-up" : ch < 0 ? "delta-down" : "delta-flat";
    const dTxt = ch > 0 ? `▲ +${ch}위` : ch < 0 ? `▼ ${ch}위` : "— 0위";
    let badges = `<span class="delta ${dCls}">${dTxt}</span>`;
    if (g.aiSeoulRank <= 5 && res.rank >= 10) badges += '<span class="badge badge-bubble">AI 거품 주의</span>';
    else if (res.rank - g.aiSeoulRank >= 8) badges += '<span class="badge badge-bubble">AI 거품 주의</span>';
    if (g.aiSeoulRank >= 10 && res.rank <= 6) badges += '<span class="badge badge-gem">숨은 알짜</span>';
    else if (g.aiSeoulRank - res.rank >= 8) badges += '<span class="badge badge-gem">숨은 알짜</span>';
    const barW = Math.max(4, res.score);
    return `<article class="rank-row is-persona ${res.rank <= 3 ? "is-top" : ""}" data-gu="${esc(gu)}">
      <div class="rank-pos"><span class="rank-num">${res.rank}</span><span class="rank-cap">현실 순위</span></div>
      <div class="rank-main">
        <div class="rank-title">
          <h3><button class="gu-open" type="button" data-gu="${esc(gu)}">${esc(gu)}</button></h3>
          <span class="wk-badge">${state.latestWeek} 주</span>${badges}
          <a class="gr-link" href="${esc(gr.url)}" target="_blank" rel="noopener">GenRank 원문 ↗</a>
        </div>
        <div class="rank-sub">AI 서울 ${g.aiSeoulRank}위(전국 ${gr.rank}위·${gr.score}점) → <b>현실 ${res.rank}위</b> · 4주 언급 ${totalMentions(g)}회</div>
        <div class="rank-metrics">${chips}</div>
        <div class="rank-bar"><span style="width:${barW.toFixed(1)}%"></span></div>
      </div>
      <div class="rank-side">
        <div class="rank-score"><strong>${res.score.toFixed(1)}</strong><small>현실 점수</small></div>
        ${heartBtn(gu, { compact: true })}
      </div>
    </article>`;
  }

  function renderRanking(opts) {
    if (!state.data) return;
    opts = opts || {};
    const list = $("#rank-list");
    const old = {};
    $$(".rank-row", list).forEach((el) => { old[el.dataset.gu] = el.getBoundingClientRect().top; });

    const isAi = state.mode === "ai";
    const info = isAi ? weekInfo(state.week) : null;
    const rows = isAi ? info.rows : state.data.personas[state.mode].results;
    const total = rows.length;
    const shown = state.showAll ? rows : rows.slice(0, 12);

    list.setAttribute("aria-busy", "false");
    list.innerHTML = shown.map((r) => isAi ? aiRowHtml(r) : personaRowHtml(r.gu, state.mode)).join("");

    const titleEl = $("#rank-panel-title"), subEl = $("#rank-panel-sub");
    if (isAi) {
      titleEl.textContent = info.isLatest ? "AI 추천 서울 순위" : `AI 추천 서울 순위 · ${state.week} 주`;
      subEl.textContent = info.isLatest
        ? `GenRank.com '동네 및 주거 지역' · 서울 25개 구 기준 (전국 ${state.totalEntities}개 지역 중) · 측정 주 ${state.week}`
        : `GenRank 8주 히스토리 추적 ${total}개 구의 전국 순위 기준 · ${state.week} 주 (최신 주는 ${state.latestWeek})`;
    } else {
      const p = state.data.personas[state.mode];
      titleEl.textContent = p.label.replace(/^\S+\s/, "") + " 기준 현실 순위";
      subEl.textContent = `${p.desc} — ${p.basis} · AI 참고 순위는 ${state.latestWeek} 주 기준`;
    }

    if (opts.animate) {
      $$(".rank-row", list).forEach((el) => {
        const o = old[el.dataset.gu];
        if (o != null) {
          const n = el.getBoundingClientRect().top;
          const dy = o - n;
          if (Math.abs(dy) > 1) {
            el.style.transition = "none";
            el.style.transform = `translateY(${dy}px)`;
            requestAnimationFrame(() => {
              el.style.transition = "transform .55s cubic-bezier(.2,.8,.2,1)";
              el.style.transform = "translateY(0)";
            });
          }
        }
        if (!isAi) {
          el.classList.add("is-new");
          setTimeout(() => el.classList.remove("is-new"), 500);
        }
      });
    }

    const more = $("#rank-more");
    if (total <= 12) {
      more.hidden = true;
    } else {
      more.hidden = false;
      const label = isAi ? (info.isLatest ? "서울 25개 구" : `추적 ${total}개 구`) : "서울 25개 구";
      more.textContent = state.showAll ? "상위 12개만 보기" : `${label} 전체 보기 (${total}곳)`;
      more.setAttribute("aria-expanded", state.showAll ? "true" : "false");
    }
  }

  /* ───────────────────────── 03 요약 카드 ───────────────────────── */
  function shareButtonsHtml() {
    return `<div class="sum-share">
      <button class="btn btn-primary" type="button" data-share="png">결과 카드 PNG 저장</button>
      <div class="sum-share-row">
        <button class="btn btn-ghost" type="button" data-share="url">공유 URL 복사</button>
        <button class="btn btn-ghost" type="button" data-share="text">공유 문구 복사</button>
      </div>
    </div>`;
  }

  function renderSummary() {
    if (!state.data) return;
    const d = state.data;
    const el = $("#summary-card");
    let html = "";
    if (state.mode === "ai") {
      const info = weekInfo(state.week);
      const top = info.rows.slice(0, 5).map((r) => {
        const cls = r.isNew ? "st-flat" : r.delta > 0 ? "st-up" : r.delta < 0 ? "st-down" : "st-flat";
        const dtxt = r.isNew ? "신규" : r.delta == null ? "—" : r.delta > 0 ? `▲${r.delta}` : r.delta < 0 ? `▼${-r.delta}` : "유지";
        return `<li><span class="st-rank">${r.seoulRank}</span><span class="st-name">${esc(r.gu)}</span><span class="st-ai">전국 ${r.natRank}위${r.score != null ? ` · ${r.score.toFixed(1)}점` : ""}</span><span class="st-delta ${cls}">${dtxt}</span></li>`;
      }).join("");
      const groups = moverGroups(info.rows);
      let insight;
      if (info.isLatest) {
        insight = `AI 1위 <b>관악구</b>는 서울 다른 구보다 <b>지하철역이 4개(22위)</b>뿐이고 사설학원도 460곳(14위)입니다. 이번 주 최다 상승은 <b>${esc(groups.ups[0] ? groups.ups[0].items.map((r) => r.gu).join("·") : "—")}</b> ▲${groups.ups[0] ? groups.ups[0].delta : 0}. 조건을 골라 현실 순위로 뒤집어 보세요.`;
      } else {
        insight = info.rows.length
          ? `${state.week} 주 서울 추적 1위는 <b>${esc(info.rows[0].gu)}</b>(전국 ${info.rows[0].natRank}위). 이 주에는 추적 대상 ${info.rows.length}개 구의 순위만 원본에 있습니다.`
          : `${state.week} 주에는 표시할 순위 데이터가 없습니다.`;
      }
      html = `<p class="sum-kicker">지금 보고 있는 기준</p>
        <h3>${info.isLatest ? "AI가 뽑은 서울 TOP 5" : `${state.week} 주 AI 서울 TOP 5`}</h3>
        <p class="sum-desc">GenRank.com ${info.isLatest ? `점수 · ${state.week} 주 · 방법론 v${esc(d.meta.genrank.methodologyVersion)}` : `전국 순위 · ${state.week} 주 (추적 ${info.rows.length}개 구)`}</p>
        <ul class="sum-top">${top}</ul>
        <p class="sum-insight">${insight}</p>
        ${shareButtonsHtml()}`;
    } else {
      const p = d.personas[state.mode];
      const res = p.results;
      const top = res.slice(0, 5).map((r) => {
        const cls = r.change > 0 ? "st-up" : r.change < 0 ? "st-down" : "st-flat";
        const txt = r.change > 0 ? `▲ +${r.change}` : r.change < 0 ? `▼ ${r.change}` : "— 0";
        return `<li><span class="st-rank">${r.rank}</span><span class="st-name">${esc(r.gu)}</span><span class="st-ai">AI 서울 ${r.aiSeoulRank}위</span><span class="st-delta ${cls}">${txt}</span></li>`;
      }).join("");
      const riser = res.reduce((a, b) => (b.change > a.change ? b : a), res[0]);
      const faller = res.reduce((a, b) => (b.change < a.change ? b : a), res[0]);
      const guanak = personaResult(state.mode, "관악구");
      const guanakTxt = guanak && guanak.rank >= 10 ? ` AI 1위 관악구는 <b>${guanak.rank}위</b>로 밀려났습니다.` : "";
      html = `<p class="sum-kicker">지금 보고 있는 기준</p>
        <h3>${esc(p.label)} 기준 1위는 ${esc(res[0].gu)}</h3>
        <p class="sum-desc">${esc(p.desc)}</p>
        <ul class="sum-top">${top}</ul>
        <p class="sum-insight">가장 크게 오른 곳은 <b>${esc(riser.gu)}</b>(AI 서울 ${riser.aiSeoulRank}위 → ${riser.rank}위, ${riser.change > 0 ? "+" + riser.change : riser.change}계단), 가장 밀려난 곳은 <b>${esc(faller.gu)}</b>(${faller.aiSeoulRank}위 → ${faller.rank}위, ${faller.change}계단).${guanakTxt}</p>
        ${shareButtonsHtml()}`;
    }
    el.innerHTML = html;
  }

  /* ───────────────────────── 04 체크리스트 ───────────────────────── */
  function getChecksAll() {
    const all = lsGet(LS_KEY.checks, {});
    return all && typeof all === "object" && !Array.isArray(all) ? all : {};
  }
  function getChecks(gu) {
    const all = getChecksAll();
    return all[gu] && typeof all[gu] === "object" ? all[gu] : {};
  }
  function setCheck(gu, id, on) {
    const all = getChecksAll();
    if (!all[gu] || typeof all[gu] !== "object") all[gu] = {};
    if (on) all[gu][id] = true; else delete all[gu][id];
    lsSet(LS_KEY.checks, all);
  }

  function checklistItems(gu) {
    const g = guData(gu);
    if (!g) return [];
    const r = g.reality, pr = g.reality.price, gr = g.genrank;
    const gap = Math.round((pr.saleEok - pr.jeonseEok) * 100) / 100;
    const cfg = BUDGET[state.budgetType];
    const budgetTxt = `${cfg.label} ${fmtBudget(curBudget())}억`;
    const prevTxt = gr.previousRank != null && gr.previousRank <= state.totalEntities
      ? `전주 ${gr.previousRank}위 → `
      : "전주 순위권 밖 → ";
    const high = pr.jeonseRatio >= 60 ? " 전세가율이 60% 이상이라 깡통전세 위험을 꼭 확인하세요." : "";
    const defs = {
      price: `국토교통부 실거래가(2026년 11월)에서 ${gu} 최근 거래를 확인하고, 평균 매매 ${pr.saleEok.toFixed(1)}억 · 3.3㎡당 ${nf(pr.perPyeong)}만원과 내 예산(${budgetTxt})을 비교했나요?`,
      registry: `계약 전 등기부등본 갑구·을구를 떼어 소유자·근저당·가압류·신탁 등기를 확인했나요? (${gu} 전세가율 ${pr.jeonseRatio}% · 전세 ${pr.jeonseEok.toFixed(1)}억 ÷ 매매 ${pr.saleEok.toFixed(1)}억)${high}`,
      gap: `매매 ${pr.saleEok.toFixed(1)}억 − 전세 ${pr.jeonseEok.toFixed(1)}억 = 갭 ${gap.toFixed(1)}억, 전세가율 ${pr.jeonseRatio}%. 내 자금으로 갭과 월세 전환 리스크를 감당할 수 있나요?`,
      school: `사설학원 ${nf(r.school.academies)}곳(서울 ${r.school.rank}위) — 아이 학교 후보에서 학원가까지 평일 오후 통학 동선을 직접 걸어/버스로 확인했나요?`,
      night: `인구 10만 명당 범죄 ${nf(r.safety.crimePer100k)}건(서울 ${r.safety.rank}위, 적을수록 안전) — 밤 10시 귀갓길을 직접 걸어 보고 가로등·CCTV·안심귀갓길을 확인했나요?`,
      station: `지하철역 ${r.transit.stations}개(서울 ${r.transit.rank}위) — 후보 단지에서 가장 가까운 역 출입구까지 실제 도보 시간을 재 봤나요?`,
      cost: `평균 매매 ${pr.saleEok.toFixed(1)}억 기준 취득세·중개보수·이사비까지 더한 초기 자금이 내 예산(${budgetTxt}) 안에 들어오나요?`,
      ai: `${gu}는 GenRank 전국 ${gr.rank}위(서울 ${g.aiSeoulRank}위, ${prevTxt}${gr.rank}위, ${state.latestWeek} 주). GenRank 원문에서 이번 주 순위와 AI 6곳 추천을 직접 확인했나요?`,
    };
    const order = CHECK_ORDER[state.persona] || CHECK_ORDER.parent;
    return order.map((id) => ({ id, icon: CHECK_META[id].icon, title: CHECK_META[id].title, text: defs[id] }));
  }

  function fillChecklistSelect() {
    const sel = $("#checklist-gu");
    const names = Object.keys(state.data.gu).sort((a, b) => a.localeCompare(b, "ko"));
    sel.innerHTML = names.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("");
  }

  function updateCheckProgress(gu) {
    const items = checklistItems(gu);
    const checks = getChecks(gu);
    const done = items.filter((it) => checks[it.id]).length;
    const total = items.length || 1;
    const pct = Math.round((done / total) * 100);
    const txt = $("#check-progress-text");
    if (txt) txt.textContent = `${done} / ${total} 완료 (${pct}%)`;
    const bar = $("#check-bar");
    if (bar) { bar.setAttribute("aria-valuemax", String(total)); bar.setAttribute("aria-valuenow", String(done)); const i = bar.querySelector("i"); if (i) i.style.width = pct + "%"; }
  }

  function renderChecklist() {
    if (!state.data) return;
    if (!state.checklistGu || !guData(state.checklistGu)) {
      const view = budgetView();
      state.checklistGu = view.within.length ? view.within[0].gu : state.data.aiSeoulOrder[0];
    }
    const gu = state.checklistGu;
    const g = guData(gu);
    const p = state.data.personas[state.persona];
    const cfg = BUDGET[state.budgetType];
    const sel = $("#checklist-gu");
    if (sel && !sel.options.length) fillChecklistSelect();
    if (sel) sel.value = gu;

    $("#check-title").textContent = `${gu} 이사·계약 전 체크리스트`;
    $("#check-sub").innerHTML = `조건: <b>${esc(p.label)}</b> · ${cfg.label} 예산 <b>${fmtBudget(curBudget())}억</b> 이하 · GenRank <b>${state.latestWeek} 주</b> · 항목 속 숫자는 모두 실제 공공 통계·GenRank 값입니다.`;
    const items = checklistItems(gu);
    const checks = getChecks(gu);
    $("#check-list").innerHTML = items.map((it, i) => `<li class="check-item">
        <input type="checkbox" id="ck-${it.id}" data-check-id="${it.id}" ${checks[it.id] ? "checked" : ""}>
        <label class="ci-box" for="ck-${it.id}" aria-label="${esc(it.title)} 체크"></label>
        <label class="ci-body" for="ck-${it.id}">
          <span class="ci-title"><span class="ci-no">${i + 1}</span><span class="ci-ic" aria-hidden="true">${ico(it.icon, 15)}</span>${esc(it.title)}</span>
          <span class="ci-text">${esc(it.text)}</span>
        </label>
      </li>`).join("");
    const grLink = $("#check-genrank");
    if (grLink) grLink.href = g.genrank.url;
    const dbtn = $("#check-drawer");
    if (dbtn) dbtn.dataset.gu = gu;
    const plink = $("#check-page");
    if (plink) plink.href = guPageHref(gu);
    /* v5: 구별 실거래·임장 검색 바로가기 링크 갱신 */
    const sl = searchLinks(gu);
    const nv = $("#sl-naver"), mo = $("#sl-molit"), as = $("#sl-asil");
    if (nv) { nv.href = sl.naver; nv.textContent = `네이버 — ${gu} 아파트 매매·전세 시세 검색 ↗`; }
    if (mo) { mo.href = sl.molit; mo.textContent = `국토교통부 실거래가 공개시스템 — ${gu}(법정동 ${sl.code}) 선택 후 조회 ↗`; }
    if (as) { as.href = sl.asil; as.textContent = `아실 — ${gu} 아파트 실거래가·시세 지도 ↗`; }
    const slTitle = $("#search-links .sl-title");
    if (slTitle) slTitle.innerHTML = `${esc(gu)} 실거래·임장 검색 바로가기 <small>법정동 코드 ${esc(sl.code)} · 새 창으로 열림</small>`;
    updateCheckProgress(gu);
    renderResume();
  }

  function checklistText(gu) {
    const items = checklistItems(gu);
    const checks = getChecks(gu);
    const p = state.data.personas[state.persona];
    const cfg = BUDGET[state.budgetType];
    const lines = [
      `[이사·계약 전 3분 체크리스트 — ${gu}]`,
      `조건: ${p.label} · ${cfg.label} 예산 ${fmtBudget(curBudget())}억 이하 · GenRank ${state.latestWeek} 주`,
      "",
    ];
    items.forEach((it, i) => lines.push(`${i + 1}. [${checks[it.id] ? "x" : " "}] ${it.title} — ${it.text}`));
    lines.push("");
    lines.push("출처: GenRank.com · 국토교통부 실거래가(2026.11) · 경찰청 범죄통계(2024) · 서울교육통계연보 2025 · 서울교통공사(2025.08)");
    return lines.join("\n");
  }

  function setChecklistGu(gu) {
    if (!state.data || !guData(gu)) return;
    state.checklistGu = gu;
    lsSet(LS_KEY.checklistGu, gu);
    renderChecklist();
  }

  /* ───────────────────────── v5: 캘린더(.ics) 내보내기 ───────────────────────── */
  function icsEsc(s) {
    return String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  }
  function icsFold(line) {
    /* RFC 5545: 한 줄 75옥텟 이하, 이어지는 줄은 공백 하나로 시작 */
    const enc = new TextEncoder();
    const out = [];
    let cur = "", bytes = 0;
    for (const ch of line) {
      const n = enc.encode(ch).length;
      if (bytes + n > 75) { out.push(cur); cur = " " + ch; bytes = 1 + n; }
      else { cur += ch; bytes += n; }
    }
    if (cur) out.push(cur);
    return out.join("\r\n");
  }
  function icsDate(d) {
    const p = (n) => String(n).padStart(2, "0");
    return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + "T" + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()) + "Z";
  }
  function kstAt(base, dayOffset, hh, mm) {
    /* KST(UTC+9) 기준 날짜·시각을 UTC Date로 변환 */
    const kst = new Date(base.getTime() + 9 * 3600 * 1000);
    return new Date(Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate() + dayOffset, hh - 9, mm, 0));
  }
  function icsEvents(gu, r) {
    const code = GU_CODE[gu] || "";
    return [
      { d: -7, h: 9, m: 30, mins: 90, sum: `[${gu}] 임장 — 후보 단지·학원가·야간 귀가 동선 실측`,
        desc: `평균 매매 ${r.price.saleEok.toFixed(1)}억 · 3.3㎡당 ${nf(r.price.perPyeong)}만원 · 사설학원 ${nf(r.school.academies)}곳(서울 ${r.school.rank}위) · 인구 10만 명당 범죄 ${nf(r.safety.crimePer100k)}건(서울 ${r.safety.rank}위) · 지하철역 ${r.transit.stations}개. 학군·통학 동선, 야간 귀가 치안, 지하철 도보 실측을 현장에서 확인하세요.` },
      { d: -3, h: 9, m: 0, mins: 30, sum: `[${gu}] 등기부등본 갑구·을구 + 국토교통부 실거래가 확인`,
        desc: `등기부등본(소유자·근저당·가압류·신탁)과 국토교통부 실거래가 공개시스템(법정동 코드 ${code})에서 최근 거래를 대조하세요. 전세가율 ${r.price.jeonseRatio}% · 전세 ${r.price.jeonseEok.toFixed(1)}억 ÷ 매매 ${r.price.saleEok.toFixed(1)}억.` },
      { d: -1, h: 20, m: 0, mins: 30, sum: `[${gu}] 계약 전 최종 점검 — 초기 자금·전세가율 계산`,
        desc: `평균 매매 ${r.price.saleEok.toFixed(1)}억 기준 취득세·중개보수·이사비 포함 초기 자금과 전세가율 ${r.price.jeonseRatio}%의 깡통전세 위험을 점검하세요.` },
      { d: 0, h: 10, m: 0, mins: 60, sum: `[${gu}] 계약·잔금 — 특약·등기부 재확인`,
        desc: `계약 당일 등기부등본을 다시 떼어 변동이 없는지 확인하고, 잔금과 동시에 열쇠·등기필증을 받으세요.` },
      { d: 0, h: 15, m: 0, mins: 60, sum: `[${gu}] 전입신고 + 확정일자 — 대항력·우선변제권 확보`,
        desc: `잔금 당일 주민센터 또는 정부24에서 전입신고와 확정일자를 받아 대항력을 확보하세요. 임대차계약 신고는 30일 이내.` },
    ];
  }
  function buildIcs(gu) {
    const g = guData(gu);
    if (!g) return "";
    const now = new Date();
    const stamp = icsDate(now);
    const lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Dongne Hyeonsil Pandokgi//GenRank 1055 v5//KO",
      "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "X-WR-CALNAME:" + icsEsc(`이사·계약 일정 — ${gu}`), "X-WR-TIMEZONE:Asia/Seoul",
    ];
    icsEvents(gu, g.reality).forEach((e, i) => {
      const start = kstAt(now, e.d, e.h, e.m);
      const end = new Date(start.getTime() + e.mins * 60000);
      lines.push("BEGIN:VEVENT");
      lines.push("UID:genrank-v5-" + (GU_HASH[gu] || "gu") + "-" + e.d + "-" + i + "-" + stamp + "@seoul-ai-reality");
      lines.push("DTSTAMP:" + stamp);
      lines.push("DTSTART:" + icsDate(start));
      lines.push("DTEND:" + icsDate(end));
      lines.push("SUMMARY:" + icsEsc(e.sum));
      lines.push("DESCRIPTION:" + icsEsc(e.desc));
      lines.push("LOCATION:" + icsEsc("서울특별시 " + gu));
      lines.push("BEGIN:VALARM"); lines.push("TRIGGER:-PT30M"); lines.push("ACTION:DISPLAY");
      lines.push("DESCRIPTION:" + icsEsc(e.sum)); lines.push("END:VALARM");
      lines.push("END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    return lines.map(icsFold).join("\r\n") + "\r\n";
  }
  function downloadIcs(gu) {
    const text = buildIcs(gu);
    if (!text) return;
    try {
      const blob = new Blob([text], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `이사-계약-일정_${gu}.ics`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      toast(`${gu} 이사·계약 일정 5개를 캘린더(.ics) 파일로 저장했습니다.`);
    } catch (e) {
      toast("이 브라우저에서는 파일 저장이 막혀 있어요. 체크리스트 텍스트 복사를 이용해 주세요.");
    }
  }

  /* ───────────────────────── 05 성적표 표 ───────────────────────── */
  function scoreRows() {
    const d = state.data;
    const rows = d.aiSeoulOrder.map((g) => {
      const x = guData(g);
      const r = x.reality;
      return {
        gu: g,
        aiSeoulRank: x.aiSeoulRank,
        sale: r.price.saleEok,
        perPyeong: r.price.perPyeong,
        jeonse: r.price.jeonseEok,
        ratio: r.price.jeonseRatio,
        crime: r.safety.crimePer100k,
        academy: r.school.academies,
        stations: r.transit.stations,
        parent: personaResult("parent", g).rank,
      };
    });
    const k = state.sortKey;
    rows.sort((a, b) => {
      if (k === "gu") return a.gu.localeCompare(b.gu, "ko") * state.sortDir;
      return (a[k] - b[k]) * state.sortDir || a.aiSeoulRank - b.aiSeoulRank;
    });
    return rows;
  }

  function latestDeltaBadge(gu) {
    const gr = guData(gu).genrank;
    const prev = gr.previousRank != null && gr.previousRank <= state.totalEntities ? gr.previousRank : null;
    const isNew = gr.previousRank != null && gr.previousRank > state.totalEntities;
    if (isNew) return '<span class="delta delta-new">신규</span>';
    if (prev == null) return "";
    const d = prev - gr.rank;
    if (d > 0) return `<span class="delta delta-up">▲${d}</span>`;
    if (d < 0) return `<span class="delta delta-down">▼${-d}</span>`;
    return '<span class="delta delta-flat">유지</span>';
  }

  function renderScoreTable() {
    const tbody = $("#score-tbody");
    tbody.innerHTML = scoreRows().map((r) => {
      const g = guData(r.gu);
      const top3 = r.aiSeoulRank <= 3 ? "ai-top" : "";
      return `<tr class="${top3}" data-gu="${esc(r.gu)}">
        <td class="gu-cell"><span class="t-label">자치구</span><button class="gu-open" type="button" data-gu="${esc(r.gu)}">${esc(r.gu)}</button></td>
        <td class="ai-cell"><span class="t-label">AI 서울 순위</span><span class="ai-line"><b>${r.aiSeoulRank}위</b> <span class="wk-badge">${state.latestWeek} 주</span> ${latestDeltaBadge(r.gu)} <a class="gr-link" href="${esc(g.genrank.url)}" target="_blank" rel="noopener">GenRank 원문 ↗</a></span></td>
        <td class="num"><span class="t-label">매매 평균(억)</span>${r.sale.toFixed(1)}</td>
        <td class="num"><span class="t-label">3.3㎡당(만원)</span>${nf(r.perPyeong)}</td>
        <td class="num"><span class="t-label">전세 평균(억)</span>${r.jeonse.toFixed(1)}</td>
        <td class="num"><span class="t-label">전세가율(%)</span>${r.ratio.toFixed(1)}</td>
        <td class="num"><span class="t-label">범죄(10만명당)</span>${nf(r.crime)}</td>
        <td class="num"><span class="t-label">사설학원(곳)</span>${nf(r.academy)}</td>
        <td class="num"><span class="t-label">지하철역(개)</span>${r.stations}</td>
        <td class="num"><span class="t-label">학부모 순위</span>${r.parent}</td>
      </tr>`;
    }).join("");
    $$("#score-table thead th.sortable").forEach((th) => {
      th.classList.toggle("is-sorted", th.dataset.sort === state.sortKey);
      th.classList.toggle("asc", th.dataset.sort === state.sortKey && state.sortDir === 1);
      th.setAttribute("aria-sort", th.dataset.sort === state.sortKey ? (state.sortDir === 1 ? "ascending" : "descending") : "none");
    });
  }

  /* ───────────────────────── 06 1:1 맞대결 ───────────────────────── */
  function duelMode() { return state.mode === "ai" ? state.persona : state.mode; }

  function renderDuel() {
    if (!state.data) return;
    const d = state.data;
    const mode = duelMode();
    const p = d.personas[mode];
    const a = state.duelA, b = state.duelB;
    if (!guData(a) || !guData(b)) return;
    const A = guData(a), B = guData(b);
    const ra = personaResult(mode, a), rb = personaResult(mode, b);

    const rows = [
      { label: "GenRank AI 점수", va: A.genrank.score, vb: B.genrank.score, fmt: (v) => v.toFixed(1) + "점", hi: true, big: true },
      { label: "AI 서울 순위", va: A.aiSeoulRank, vb: B.aiSeoulRank, fmt: (v) => v + "위", hi: false, inv: true, big: true },
      { label: "3.3㎡당 매매가 (낮을수록 부담↓)", va: A.reality.price.perPyeong, vb: B.reality.price.perPyeong, fmt: (v) => nf(v) + "만", hi: false },
      { label: "전세 평균 (낮을수록 부담↓)", va: A.reality.price.jeonseEok, vb: B.reality.price.jeonseEok, fmt: (v) => v.toFixed(1) + "억", hi: false },
      { label: "전세가율", va: A.reality.price.jeonseRatio, vb: B.reality.price.jeonseRatio, fmt: (v) => v.toFixed(1) + "%", hi: true },
      { label: "인구 10만 명당 범죄 (낮을수록 안전↑)", va: A.reality.safety.crimePer100k, vb: B.reality.safety.crimePer100k, fmt: (v) => nf(v) + "건", hi: false },
      { label: "사설학원 수", va: A.reality.school.academies, vb: B.reality.school.academies, fmt: (v) => nf(v) + "곳", hi: true },
      { label: "지하철역 수", va: A.reality.transit.stations, vb: B.reality.transit.stations, fmt: (v) => v + "개", hi: true },
      { label: `${esc(p.short)} 현실 점수`, va: ra.score, vb: rb.score, fmt: (v) => v.toFixed(1) + "점", hi: true, big: true },
    ];

    const mid = rows.map((r) => {
      const max = Math.max(r.va, r.vb) || 1;
      const wa = r.inv ? ((26 - r.va) / 25) * 100 : (r.va / max) * 100;
      const wb = r.inv ? ((26 - r.vb) / 25) * 100 : (r.vb / max) * 100;
      const aWin = r.hi ? r.va > r.vb : r.va < r.vb;
      const bWin = r.hi ? r.vb > r.va : r.vb < r.va;
      const tie = r.va === r.vb;
      return `<div class="duel-row ${r.big ? "dr-big" : ""}">
        <div class="dr-label">${r.label}</div>
        <div class="dr-values">
          <div class="dr-val ${!tie && aWin ? "win" : ""}"><span>${r.fmt(r.va)}</span><span class="b"><i style="width:${wa.toFixed(0)}%"></i></span></div>
          <span class="dr-vs">VS</span>
          <div class="dr-val right ${!tie && bWin ? "win" : ""}"><span class="b"><i style="width:${wb.toFixed(0)}%"></i></span><span>${r.fmt(r.vb)}</span></div>
        </div>
      </div>`;
    }).join("");

    const aiWinner = A.aiSeoulRank < B.aiSeoulRank ? a : B.aiSeoulRank < A.aiSeoulRank ? b : null;
    const realWinner = ra.rank < rb.rank ? a : rb.rank < ra.rank ? b : null;
    let banner;
    if (aiWinner && realWinner && aiWinner !== realWinner) {
      banner = `<div class="duel-banner"><span class="db-chip">AI 추천</span> <b>${esc(aiWinner)}</b> (서울 ${Math.min(A.aiSeoulRank, B.aiSeoulRank)}위 vs ${Math.max(A.aiSeoulRank, B.aiSeoulRank)}위) <span class="db-chip">${esc(p.short)} 기준 현실</span> <b>${esc(realWinner)}</b> 승 (${Math.min(ra.rank, rb.rank)}위 vs ${Math.max(ra.rank, rb.rank)}위) — <b>AI 추천이 뒤집혔습니다.</b></div>`;
    } else if (aiWinner && realWinner) {
      banner = `<div class="duel-banner"><span class="db-chip">AI 추천</span> <b>${esc(aiWinner)}</b> <span class="db-chip">${esc(p.short)} 기준 현실</span> <b>${esc(realWinner)}</b> — <b>AI와 현실이 같은 선택을 했습니다.</b></div>`;
    } else {
      banner = `<div class="duel-banner">두 동네의 순위가 같습니다.</div>`;
    }

    const side = (X, r, isRight) => `
      <div class="duel-side ${isRight ? "right" : ""}">
        <h3><button class="gu-open" type="button" data-gu="${esc(X.name)}">${esc(X.name)}</button></h3>
        <div class="duel-rank"><span class="wk-badge">${state.latestWeek} 주</span> AI 서울 ${X.aiSeoulRank}위 · GenRank 전국 ${X.genrank.rank}위 (${X.genrank.score}점)</div>
        <div class="duel-links"><a class="gr-link" href="${esc(X.genrank.url)}" target="_blank" rel="noopener">GenRank 원문 ↗</a> ${heartBtn(X.name)}</div>
        <div class="duel-score">${r.score.toFixed(1)}<small>${esc(p.short)} 현실 점수 · 서울 ${r.rank}위</small></div>
        <div class="duel-verdict">${esc(duelVerdict(X))}</div>
      </div>`;

    $("#duel-board").innerHTML = side(A, ra, false) + `<div class="duel-mid">${mid}</div>` + side(B, rb, true) + banner;
  }

  function duelVerdict(X) {
    const rank = (n) => (n <= 5 ? "상위권" : n <= 12 ? "중상위권" : n <= 20 ? "중하위권" : "하위권");
    const m = X.reality;
    return [
      `집값 ${rank(m.price.cheapRank)}(${m.price.cheapRank}위)`,
      `치안 ${rank(m.safety.rank)}`,
      `학군 ${rank(m.school.rank)}`,
      `교통 ${rank(m.transit.rank)}`,
    ].join(" · ");
  }

  function fillDuelSelects() {
    const names = Object.keys(state.data.gu).sort((a, b) => a.localeCompare(b, "ko"));
    [[$("#duel-a"), state.duelA], [$("#duel-b"), state.duelB]].forEach(([sel, val]) => {
      sel.innerHTML = names.map((n) => `<option value="${esc(n)}" ${n === val ? "selected" : ""}>${esc(n)}</option>`).join("");
      sel.value = val;
    });
  }
  function syncDuelSelects() {
    if ($("#duel-a")) $("#duel-a").value = state.duelA;
    if ($("#duel-b")) $("#duel-b").value = state.duelB;
  }

  /* ───────────────────────── 찜 바구니 ───────────────────────── */
  function renderBasketBar() {
    const bar = $("#basket-bar");
    if (!bar) return;
    const has = state.basket.length > 0;
    bar.hidden = !has;
    document.body.classList.toggle("has-basket", has);
    if (!has) return;
    $("#bb-count").textContent = state.basket.length;
    $("#bb-items").innerHTML = state.basket.map((g) =>
      `<span class="bb-chip"><button class="bb-gu" type="button" data-gu="${esc(g)}">${esc(g)}</button><button class="bb-x" type="button" data-bb-remove="${esc(g)}" aria-label="${esc(g)} 찜에서 빼기">✕</button></span>`
    ).join("");
    const duelBtn = $("#bb-duel");
    duelBtn.disabled = state.basket.length < 2;
    duelBtn.textContent = state.basket.length < 2 ? "1:1 맞대결 (2곳+)" : "1:1 맞대결";
  }

  function renderBasketCompare() {
    const el = $("#basket-compare");
    if (!el) return;
    if (state.basket.length < 2) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false;
    const list = state.basket;
    const p = state.data.personas[state.persona];
    const cfg = BUDGET[state.budgetType];
    const defs = [
      { label: "내 조건 점수", hi: true, val: (g) => personaResult(state.persona, g).score, fmt: (g) => { const r = personaResult(state.persona, g); return `<b>${r.score.toFixed(1)}점</b><br>${r.rank}위`; } },
      { label: "AI 서울 순위", hi: false, val: (g) => guData(g).aiSeoulRank, fmt: (g) => `${guData(g).aiSeoulRank}위` },
      { label: "3.3㎡당 매매", hi: false, val: (g) => guData(g).reality.price.perPyeong, fmt: (g) => `${nf(guData(g).reality.price.perPyeong)}만` },
      { label: "전세가율", hi: true, val: (g) => guData(g).reality.price.jeonseRatio, fmt: (g) => `${guData(g).reality.price.jeonseRatio}%` },
      { label: "범죄(10만명당)", hi: false, val: (g) => guData(g).reality.safety.crimePer100k, fmt: (g) => `${nf(guData(g).reality.safety.crimePer100k)}건` },
      { label: "사설학원", hi: true, val: (g) => guData(g).reality.school.academies, fmt: (g) => `${nf(guData(g).reality.school.academies)}곳` },
      { label: "지하철역", hi: true, val: (g) => guData(g).reality.transit.stations, fmt: (g) => `${guData(g).reality.transit.stations}개` },
    ];
    const head = `<tr><th scope="col"></th>${list.map((g) => `<th scope="col"><button class="gu-open bc-gu" type="button" data-gu="${esc(g)}">${esc(g)}</button></th>`).join("")}</tr>`;
    const body = defs.map((d) => {
      const vals = list.map(d.val);
      const best = d.hi ? Math.max.apply(null, vals) : Math.min.apply(null, vals);
      const allSame = vals.every((v) => v === vals[0]);
      return `<tr><th scope="row">${d.label}</th>${list.map((g, i) => `<td class="${!allSame && vals[i] === best ? "win" : ""}">${d.fmt(g)}</td>`).join("")}</tr>`;
    }).join("");
    el.innerHTML = `<h3>찜한 동네 ${list.length}곳 한눈에 비교 <small>내 조건: ${esc(p.label)} · ${cfg.label} 예산 ${fmtBudget(curBudget())}억 이하</small></h3>
      <table class="bc-table"><thead>${head}</thead><tbody>${body}</tbody></table>`;
  }

  function toggleBasket(gu) {
    if (!state.data || !guData(gu)) return;
    const i = state.basket.indexOf(gu);
    if (i >= 0) {
      state.basket.splice(i, 1);
      toast(`${gu} 찜을 뺐어요.`);
    } else if (state.basket.length >= 3) {
      toast("찜은 최대 3곳까지 담을 수 있어요. 하나를 빼고 담아 주세요.");
      return;
    } else {
      state.basket.push(gu);
      toast(`${gu} 찜했어요 (${state.basket.length}/3).`);
    }
    lsSet(LS_KEY.basket, state.basket);
    refreshHearts();
    renderBasketBar();
    renderBasketCompare();
    updateUrl();
  }

  function duelFromBasket() {
    if (state.basket.length < 2) { toast("두 곳 이상 찜해야 1:1 맞대결을 열 수 있어요."); return; }
    state.duelA = state.basket[0];
    state.duelB = state.basket[1];
    syncDuelSelects();
    renderDuel();
    updateUrl();
    const sec = $("#duel");
    if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
    toast(`${state.duelA} vs ${state.duelB} 맞대결을 열었어요.`);
  }

  /* ───────────────────────── 07 AI 6곳 비교 ───────────────────────── */
  function renderMatrix() {
    const d = state.data;
    const rows = d.aiSeoulOrder.filter((g) => guData(g).matrix);
    const head = `<thead><tr><th class="gu-cell">서울 자치구</th>${d.modelPanel.map((m) =>
      `<th><span class="th-full">${esc(MODEL_SHORT[m.modelId] || m.name)}<small>${esc(MODEL_SUB[m.modelId] || "")} · 가중치 ${m.weight}</small></span><span class="th-short">${MODEL_TINY[m.modelId] || esc(MODEL_SHORT[m.modelId] || m.name)}</span></th>`
    ).join("")}<th>합계<small>언급</small></th></tr></thead>`;
    const body = rows.map((g) => {
      const x = guData(g);
      const cells = d.modelPanel.map((m) => {
        const v = x.matrix.cells[m.modelId] || 0;
        const c = v === 0 ? "m0" : v <= 2 ? "m1" : v <= 5 ? "m2" : "m3";
        return `<td class="m ${c}">${v}</td>`;
      }).join("");
      return `<tr><td class="gu-cell">${esc(g)} <small>AI 서울 ${x.aiSeoulRank}위</small></td>${cells}<td class="total-cell">${x.matrix.mentions}</td></tr>`;
    }).join("");
    $("#matrix-table").innerHTML = head + `<tbody>${body}</tbody>`;
  }

  function renderPicks() {
    const d = state.data;
    const el = $("#pick-grid");
    el.innerHTML = d.modelPanel.map((m) => {
      const rows = d.questions.map((q) => {
        const picks = (d.modelPicks[q.slug] && d.modelPicks[q.slug][m.modelId]) || [];
        const seoul = picks.filter((p) => p.gu);
        let txt;
        if (seoul.length) {
          txt = seoul.slice(0, 3).map((p) => {
            const nm = esc(p.name);
            return p.name === p.gu ? `<b>${nm}</b>` : `<b>${nm}</b> <i>→ ${esc(p.gu)}</i>`;
          }).join(", ");
        } else if (picks.length) {
          txt = picks.slice(0, 2).map((p) => `<b>${esc(p.name)}</b>`).join(", ") + ' <span class="empty">(서울 자치구 없음)</span>';
        } else {
          txt = '<span class="empty">응답에서 동네를 특정하지 않음</span>';
        }
        return `<li><span class="q">${esc(Q_SHORT[q.slug] || q.text)}</span><span class="picks">${txt}</span></li>`;
      }).join("");
      return `<article class="pick-card"><h4>${esc(MODEL_SHORT[m.modelId] || m.name)} <small>${esc(MODEL_SUB[m.modelId] || "")} · 가중치 ${m.weight}</small></h4><ul>${rows}</ul></article>`;
    }).join("");
  }

  function renderQuestions() {
    const d = state.data;
    $("#question-grid").innerHTML = d.questions.map((q) => {
      const top = q.top.slice(0, 5).map((t, i) => `<li><span class="n">${i + 1}</span><span class="nm">${esc(t.name)}</span><span class="mm">${t.mentions}회 · ${t.models}개 모델</span></li>`).join("");
      return `<article class="question-card">
        <h4>${esc(q.text)}</h4>
        <p class="q-meta">질문 랭킹 점수 ${q.score} · 4주간 6개 모델 언급 기준</p>
        <ol>${top}</ol>
        <a class="q-link" href="${esc(q.url)}" target="_blank" rel="noopener">GenRank에서 이 질문 보기 ↗</a>
      </article>`;
    }).join("");
  }

  /* ═════════════════════════ v4 ① AI 6곳의 숨겨진 편향·성향 해부 ═════════════════════════ */
  const BIAS_QS = ["neighborhoods-live-ko", "places-live-families-ko"];
  function modelFull(mid) {
    const m = state.data.modelPanel.find((x) => x.modelId === mid);
    return m ? m.name : mid;
  }
  function matrixGuList() {
    return state.data.aiSeoulOrder.filter((g) => guData(g).matrix);
  }
  function biasPicks(slug, mid) {
    const q = state.data.modelPicks[slug] || {};
    return Array.isArray(q[mid]) ? q[mid] : [];
  }
  function pickChipHtml(p) {
    let tag = "";
    if (!p.gu) tag = '<small class="pc-tag pc-out">서울 25개 구 밖</small>';
    else if (p.name !== p.gu) tag = `<small class="pc-tag pc-gu">→ ${esc(p.gu)}</small>`;
    return `<li class="pc ${p.gu ? "pc-in" : "pc-outli"}"><span class="pc-r">${p.rank}</span><span class="pc-n">${esc(p.name)}</span>${tag}</li>`;
  }
  function biasPanelHtml(slug, idx) {
    const d = state.data;
    const q = d.questions.find((x) => x.slug === slug);
    if (!q) return "";
    const cards = d.modelPanel.map((m) => {
      const picks = biasPicks(slug, m.modelId);
      const inSeoul = picks.filter((p) => p.gu).length;
      const body = picks.length
        ? `<ol class="pick-chips">${picks.map(pickChipHtml).join("")}</ol>`
        : '<p class="bc-sum bc-none">응답에서 동네를 특정하지 않음 (0곳)</p>';
      const head3 = picks.slice(0, 3).map((p) => `${p.rank}위 ${p.name}${p.gu && p.name !== p.gu ? "→" + p.gu : ""}`).join(", ");
      const line = picks.length
        ? `<p class="bc-sum"><b>${esc(head3)}</b>${picks.length > 3 ? " 등" : ""} · 서울 25개 구 <b>${inSeoul}곳</b> / 응답 ${picks.length}곳</p>`
        : '<p class="bc-sum bc-none">이 질문에서 동네를 한 곳도 부르지 않았습니다.</p>';
      return `<article class="bias-card ${picks.length ? "" : "is-empty"}">
        <header class="bc-head"><h4>${esc(m.name)}</h4><span class="bc-w">가중치 ${m.weight}</span></header>
        ${body}${line}
      </article>`;
    }).join("");

    const bullets = d.modelPanel.map((m) => {
      const picks = biasPicks(slug, m.modelId);
      if (!picks.length) return `<li><b>${esc(m.name)}</b> — 응답에서 동네를 특정하지 않음(0곳).</li>`;
      const outs = picks.filter((p) => !p.gu);
      const ins = picks.length - outs.length;
      const outTxt = outs.length
        ? ` (${outs.slice(0, 5).map((p) => esc(p.name)).join(", ")}${outs.length > 5 ? " 등" : ""})`
        : "";
      return `<li><b>${esc(m.name)}</b> — 서울 25개 구 ${ins}곳 / 서울 밖 ${outs.length}곳${outTxt}</li>`;
    }).join("");

    const byWeight = d.modelPanel.slice().sort((a, b) => b.weight - a.weight)[0];
    const wpicks = biasPicks(slug, byWeight.modelId);
    const outMax = d.modelPanel.map((m) => ({ m, n: biasPicks(slug, m.modelId).filter((p) => !p.gu).length, t: biasPicks(slug, m.modelId).length }))
      .sort((a, b) => b.n - a.n)[0];
    const note = `패널 가중치 1위 ${esc(byWeight.name)}(${byWeight.weight}): 이 질문 응답 ${wpicks.length}곳. ` +
      (outMax.n ? `서울 25개 구 밖 추천이 가장 많은 AI: ${esc(outMax.m.name)} (${outMax.n}곳 / 응답 ${outMax.t}곳).` : "서울 25개 구 밖 추천은 없습니다.");

    return `<div class="bias-qbar">
        <p>GenRank.com 질문 <b>“${esc(q.text)}”</b> · 질문 랭킹 점수 ${q.score} · 6개 AI 응답을 그대로 옮겼습니다.</p>
        <a class="gr-link" href="${esc(q.url)}" target="_blank" rel="noopener">GenRank 질문 원문 보기 ↗</a>
      </div>
      <div class="bias-grid">${cards}</div>
      <div class="bias-finding">
        <h3>질문 ${idx + 1} 한눈에 <small>응답에 나온 동네를 서울 25개 구 기준으로 분류</small></h3>
        <ul class="bf-list">${bullets}</ul>
        <p class="bf-note">${note}</p>
      </div>`;
  }

  function heatmapHtml() {
    const d = state.data;
    const mat = matrixGuList();
    const mids = d.modelPanel.map((m) => m.modelId);
    const stats = mat.map((g) => {
      const c = guData(g).matrix.cells || {};
      let mx = 0, mn = Infinity, winners = [], zeros = [];
      mids.forEach((mid) => {
        const v = c[mid] || 0;
        if (v > mx) { mx = v; winners = [mid]; } else if (v === mx && v > 0) winners.push(mid);
        if (v < mn) mn = v;
        if (v === 0) zeros.push(mid);
      });
      return { gu: g, c, mx, mn, winners, zeros, spread: mx - mn };
    });
    const head = `<thead><tr><th class="gu-cell">서울 자치구</th>${d.modelPanel.map((m) =>
      `<th><span class="th-full">${esc(MODEL_SHORT[m.modelId] || m.name)}<small>${esc(MODEL_SUB[m.modelId] || "")} · 가중치 ${m.weight}</small></span><span class="th-short">${MODEL_TINY[m.modelId] || esc(MODEL_SHORT[m.modelId] || m.name)}</span></th>`
    ).join("")}<th>격차<small>최다−최소</small></th></tr></thead>`;
    const body = stats.map((s) => {
      const gr = guData(s.gu).genrank;
      const cells = d.modelPanel.map((m) => {
        const v = s.c[m.modelId] || 0;
        const cls = v === 0 ? "m0 zero" : v <= 2 ? "m1" : v <= 5 ? "m2" : "m3";
        const best = v > 0 && s.winners.includes(m.modelId) ? " ismax" : "";
        const lab = v === 0 ? `${MODEL_SHORT[m.modelId]} 0회 — 4주간 한 번도 언급하지 않음` : `${MODEL_SHORT[m.modelId]} ${v}회${best ? " (이 구 최다)" : ""}`;
        return `<td class="m ${cls}${best}" aria-label="${esc(lab)}">${v}</td>`;
      }).join("");
      return `<tr><td class="gu-cell"><a class="hm-gu" href="${esc(gr.url)}" target="_blank" rel="noopener">${esc(s.gu)}</a> <small>AI 서울 ${guData(s.gu).aiSeoulRank}위</small></td>${cells}<td class="hm-spread ${s.spread >= 8 ? "is-big" : ""}">${s.spread}</td></tr>`;
    }).join("");

    const gaps = stats.slice().sort((a, b) => b.spread - a.spread).slice(0, 3);
    const gapHtml = gaps.map((s) => `<li><b>${esc(s.gu)}</b> — ${esc(modelFull(s.winners[0]))} ${s.mx}회${s.zeros.length ? ` vs ${s.zeros.map((mid) => esc(MODEL_SHORT[mid]) + " 0회").join(" · ")}` : ""}</li>`).join("");
    const unanimous = stats.filter((s) => s.zeros.length === 0).map((s) => s.gu);
    const gptZero = stats.filter((s) => !(s.c["openai/gpt-6-luna"] || 0)).map((s) => s.gu);
    const winCount = {};
    stats.forEach((s) => s.winners.forEach((mid) => { winCount[mid] = (winCount[mid] || 0) + 1; }));
    const winTop = Object.keys(winCount).sort((a, b) => winCount[b] - winCount[a]).filter((mid) => winCount[mid] > 0)
      .map((mid) => `${esc(MODEL_SHORT[mid] || modelFull(mid))} ${winCount[mid]}개 구`).join(" · ");

    return `<div class="hm-wrap">
        <div class="matrix-head">
          <h3>13개 구 × 6개 AI 언급 횟수 <small>(4주 합계 · 구별 시도 144회 = 6개 질문 × 6개 AI × 4회)</small></h3>
          <p class="matrix-legend"><span class="lg lg-0">0</span><span class="lg lg-1">1–2</span><span class="lg lg-2">3–5</span><span class="lg lg-3">6+</span> 진할수록 최애 · 회색 <b>0</b>은 무시</p>
        </div>
        <p class="scroll-hint">← 표를 좌우로 넘겨 볼 수 있습니다 →</p>
        <div class="table-scroll matrix-scroll">
          <table class="matrix-table hm-table">${head}<tbody>${body}</tbody></table>
        </div>
        <p class="hm-note">구 이름을 누르면 GenRank.com의 해당 구 원문 순위가 새 창에서 열립니다. <b>0</b>은 4주간 6개 질문에서 한 번도 언급하지 않았다는 뜻이고, 테두리가 굵은 칸은 그 구를 가장 많이 부른 AI(최애)입니다.</p>
        <div class="hm-insights">
          <article class="hm-insight"><span class="hi-tag">가장 갈린 구 TOP 3</span><ul class="hi-list">${gapHtml}</ul></article>
          <article class="hm-insight"><span class="hi-tag">GPT-6 Luna가 한 번도 안 부른 구 ${gptZero.length}곳</span><p>${gptZero.length ? gptZero.map(esc).join("·") : "없음"} <small>패널 가중치 ${(d.modelPanel.find((m) => m.modelId === "openai/gpt-6-luna") || {}).weight || "-"}로 가장 큰 모델인데, 이 히트맵에서 0회인 구가 ${gptZero.length}곳입니다.</small></p></article>
          <article class="hm-insight"><span class="hi-tag">6곳 모두 언급한 만장일치 ${unanimous.length}곳</span><p>${unanimous.length ? unanimous.map(esc).join("·") : "없음"} <small>AI들이 이견 없이 함께 부른 구입니다.</small></p></article>
          <article class="hm-insight"><span class="hi-tag">구별 최다 언급 AI</span><p>${winTop} <small>동점은 모두 셌습니다.</small></p></article>
        </div>
        <p class="caveat">※ 히트맵은 GenRank.com이 모델별 언급 횟수 교차표(<code>matrix</code>, 측정 기간 ${esc(d.meta.genrank.matrixWindow ? d.meta.genrank.matrixWindow.from_week + "~" + d.meta.genrank.matrixWindow.to_week : d.meta.genrank.weekStart)})를 제공한 <b>상위 ${mat.length}개 구</b>만 표시합니다. 원본에 교차표가 없는 나머지 ${25 - mat.length}개 구(${d.aiSeoulOrder.filter((g) => !guData(g).matrix).map(esc).join("·")})는 <b>0으로 채우지 않고</b> 표에서 뺐습니다. 원본: <a href="${esc(d.meta.genrank.categoryUrl)}" target="_blank" rel="noopener">GenRank.com 동네 및 주거 지역</a>.</p>
      </div>`;
  }

  function biasMatchHtml() {
    const d = state.data;
    const p = d.personas[state.persona];
    if (!p) return "";
    const mat = matrixGuList();
    const top = p.results.map((r) => r.gu).filter((g) => mat.indexOf(g) >= 0).slice(0, 5);
    if (!top.length) return "";
    const scores = d.modelPanel.map((m) => {
      let total = 0, covered = 0;
      top.forEach((g) => { const v = (guData(g).matrix.cells || {})[m.modelId] || 0; total += v; if (v > 0) covered += 1; });
      return { m, total, covered };
    }).sort((a, b) => b.total - a.total || b.covered - a.covered);
    const best = scores[0], worst = scores[scores.length - 1];
    return `<span class="bm-kicker">내 성향과 맞는 AI 1줄 요약 <small>${esc(p.label)} 조건 · 히트맵 측정 ${mat.length}개 구 중 성향 상위 5개 구 기준</small></span>
      <p><b>${esc(best.m.name)}</b> — ${esc(p.label)} 상위 5개 구(${top.map(esc).join("·")})를 ${best.covered}/5곳에서 합쳐 <b>${best.total}회</b> 언급해 가장 잘 맞습니다. 가장 안 맞는 쪽은 <b>${esc(worst.m.name)}</b> — ${worst.covered}/5곳 · ${worst.total}회입니다.</p>
      <p class="bm-note">※ 조건 칩(학부모·직장인·전세·가성비·치안)을 바꾸면 이 요약도 바로 바뀝니다. 점수는 각 AI가 그 5개 구를 4주간 얼마나 자주 언급했는지(언급 횟수 합)이며, 높을수록 내 조건의 동네를 AI가 더 적극적으로 추천한다는 뜻입니다.</p>`;
  }

  function renderBiasMatch() {
    if (!state.data) return;
    const el = $("#bias-match");
    if (el) el.innerHTML = biasMatchHtml();
  }

  function renderBias() {
    const el = $("#bias-body");
    if (!el || !state.data) return;
    const panel1 = biasPanelHtml(BIAS_QS[0], 0);
    const panel2 = biasPanelHtml(BIAS_QS[1], 1);
    el.innerHTML = `<div class="bias-tabs">
        <input class="bias-r" type="radio" name="biasq" id="biasq-1" checked>
        <input class="bias-r" type="radio" name="biasq" id="biasq-2">
        <div class="bias-tabbar" role="tablist" aria-label="AI에 던진 질문 선택">
          <label class="bias-tab" for="biasq-1"><span class="bt-no">질문 1</span><span class="bt-tx"><b>가장 살기 좋은 동네는 어디인가?</b><small>6개 AI에게 같은 질문 · GenRank.com</small></span></label>
          <label class="bias-tab" for="biasq-2"><span class="bt-no">질문 2</span><span class="bt-tx"><b>가족이 살기 가장 좋은 동네는?</b><small>6개 AI에게 같은 질문 · GenRank.com</small></span></label>
        </div>
        <div class="bias-panel" id="biasp-1">${panel1}</div>
        <div class="bias-panel" id="biasp-2">${panel2}</div>
      </div>
      <h3 class="sub-h">AI별 최애·무시 동네 히트맵 <small>어느 AI가 어느 구를 부르고, 어느 구를 안 불렀나</small></h3>
      ${heatmapHtml()}
      <div class="bias-match" id="bias-match">${biasMatchHtml()}</div>`;
  }

  /* ═════════════════════════ v4 ② 8주 만에 368계단 — AI 역주행 미스터리 ═════════════════════════ */
  function surgeRows() {
    const d = state.data;
    return state.tracked.map((gu) => {
      const hist = d.gu[gu].history || [];
      const valid = hist.filter((h) => h.rank != null);
      const first = valid[0], last = valid[valid.length - 1];
      return { gu, hist, valid, first, last, delta: first.rank - last.rank, measured: valid.length };
    });
  }
  function surgeSvg(r) {
    const hist = r.hist;
    const W = 300, H = 158, L = 42, R = 44, T = 20, B = 40;
    const pw = W - L - R, ph = H - T - B;
    const ranks = r.valid.map((h) => h.rank);
    const mn = Math.min.apply(null, ranks), mx = Math.max.apply(null, ranks);
    const span = mx === mn ? 1 : mx - mn;
    const weeks = hist.map((h) => h.week);
    const n = weeks.length;
    const x = (i) => L + (n <= 1 ? pw / 2 : (i * pw) / (n - 1));
    const y = (v) => T + ((v - mn) / span) * ph;
    const pts = r.valid.map((h) => [x(weeks.indexOf(h.week)), y(h.rank), h]);
    const line = pts.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
    const up = r.delta > 0;
    const col = up ? "var(--coral)" : "var(--navy)";
    const mid = Math.round((mn + mx) / 2);
    const grid = [mn, mid, mx].filter((v, i, a) => a.indexOf(v) === i).map((v) =>
      `<line x1="${L}" y1="${y(v).toFixed(1)}" x2="${W - R + 6}" y2="${y(v).toFixed(1)}" class="ss-grid"/><text x="${L - 5}" y="${(y(v) + 3).toFixed(1)}" text-anchor="end" class="ss-axis">${v}</text>`
    ).join("");
    const firstW = r.valid[0].week, lastW = r.valid[r.valid.length - 1].week;
    const midW = r.valid[Math.floor((r.valid.length - 1) / 2)].week;
    const xl = [firstW, midW, lastW].filter((w, i, a) => a.indexOf(w) === i).map((w, i, arr) => {
      const xi = x(weeks.indexOf(w));
      const anchor = i === 0 ? "start" : i === arr.length - 1 ? "end" : "middle";
      return `<text x="${xi.toFixed(1)}" y="${H - 7}" text-anchor="${anchor}" class="ss-axis">${w.slice(5).replace("-", "/")}</text>`;
    }).join("");
    const dots = pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i === pts.length - 1 ? 4.2 : 2.5}" fill="${i === pts.length - 1 ? col : "var(--paper)"}" stroke="${col}" stroke-width="1.8"/>`).join("");
    const p0 = pts[0], p1 = pts[pts.length - 1];
    /* 시작 순위는 세로축 눈금(mn/mx)에 이미 표시되므로 점 위에 중복 표기하지 않는다 */
    const startLab = "";
    const endLab = `<text x="${(p1[0] + 7).toFixed(1)}" y="${(p1[1] + 4).toFixed(1)}" text-anchor="start" class="ss-end ss-endv">${r.last.rank}</text>`;
    const label = `${r.gu} 전국 순위 ${r.first.week} ${r.first.rank}위 → ${r.last.week} ${r.last.rank}위`;
    return `<svg class="surge-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${grid}<polyline points="${line}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>${dots}${startLab}${endLab}${xl}</svg>`;
  }
  function deltaHtml(d) {
    if (d > 0) return `<span class="delta delta-up">▲${d}</span>`;
    if (d < 0) return `<span class="delta delta-down">▼${-d}</span>`;
    return '<span class="delta delta-flat">유지</span>';
  }
  function renderSurge() {
    const el = $("#surge-body");
    if (!el || !state.data) return;
    const d = state.data;
    const rows = surgeRows();
    const ups = rows.filter((r) => r.delta > 0).sort((a, b) => b.delta - a.delta);
    const downs = rows.filter((r) => r.delta < 0).sort((a, b) => a.delta - b.delta);
    const top = ups.slice(0, 4).concat(downs.slice(0, 1));
    const hero = ups[0];
    const trackedAll = rows.slice().sort((a, b) => b.delta - a.delta);
    const totalWeeks = (rows[0] ? rows[0].hist.length : 8);
    const partial = rows.filter((r) => r.measured < totalWeeks);
    const untracked = state.untracked || [];

    const cards = top.map((r) => {
      const g = guData(r.gu), rl = g.reality, gr = g.genrank;
      const measuredTxt = r.measured < totalWeeks ? `${r.measured}주 측정(원본에 없는 ${totalWeeks - r.measured}주는 비움)` : `${totalWeeks}주 모두 측정`;
      const real = `3.3㎡당 ${nf(rl.price.perPyeong)}만원(서울 ${rl.price.cheapRank}위 저렴) · 인구 10만 명당 범죄 ${nf(rl.safety.crimePer100k)}건(${rl.safety.rank}위) · 사설학원 ${nf(rl.school.academies)}곳(${rl.school.rank}위) · 지하철역 ${rl.transit.stations}개(${rl.transit.rank}위)`;
      return `<article class="surge-card ${r.delta > 0 ? "is-up" : "is-down"}">
        <header class="sc-head">
          <button class="sc-gu gu-open" type="button" data-gu="${esc(r.gu)}">${esc(r.gu)}</button>
          ${deltaHtml(r.delta)}
        </header>
        <p class="sc-sub">전국 <b>${r.first.rank}위</b> → <b>${r.last.rank}위</b> · ${esc(r.first.week.slice(5).replace("-", "/"))}~${esc(r.last.week.slice(5).replace("-", "/"))} · ${measuredTxt}</p>
        ${surgeSvg(r)}
        <p class="sc-real">이 구의 공공 통계(기준일 고정): ${real}</p>
        <div class="sc-links">
          <a class="gr-link" href="${esc(gr.url)}" target="_blank" rel="noopener">GenRank ${esc(r.gu)} 원문 ↗</a>
          <a class="gr-link" href="${guPageHref(r.gu)}">구 성적표</a>
        </div>
      </article>`;
    }).join("");

    const allRows = trackedAll.map((r) => {
      const g = guData(r.gu);
      const short = r.measured < totalWeeks ? `<span class="sr-w">${r.measured}주</span>` : `<span class="sr-w">${totalWeeks}주</span>`;
      return `<div class="sr-row">
        <button class="gu-open sr-gu" type="button" data-gu="${esc(r.gu)}">${esc(r.gu)}</button>
        <span class="sr-from">${r.first.rank}위</span>
        <span class="sr-arrow" aria-hidden="true">→</span>
        <span class="sr-to">${r.last.rank}위</span>
        ${deltaHtml(r.delta)}${short}
        <a class="gr-link" href="${esc(g.genrank.url)}" target="_blank" rel="noopener">원문 ↗</a>
      </div>`;
    }).join("");

    el.innerHTML = `<div class="surge-hero">
        <div class="sh-num"><span class="sh-big">${hero.delta}</span><span class="sh-unit">계단 ↑</span></div>
        <div class="sh-tx">
          <h3>${esc(hero.gu)}, ${hero.first.week} 전국 ${hero.first.rank}위 → ${hero.last.week} 전국 ${hero.last.rank}위</h3>
          <p>집값·치안·학군 공공 통계는 그대로인데 AI 추천 순위만 8주 만에 수백 계단 뛰거나 떨어졌습니다. 그래서 AI 한 번 물어보고 계약금을 넣으면 위험합니다. ${esc(hero.gu)}의 공공 통계는 3.3㎡당 ${nf(guData(hero.gu).reality.price.perPyeong)}만원(서울 ${guData(hero.gu).reality.price.cheapRank}위 저렴) · 범죄 ${nf(guData(hero.gu).reality.safety.crimePer100k)}건 · 사설학원 ${nf(guData(hero.gu).reality.school.academies)}곳 · 지하철역 ${guData(hero.gu).reality.transit.stations}개로 기준일이 고정돼 있습니다.</p>
        </div>
        <a class="gr-link sh-link" href="${esc(d.meta.genrank.categoryUrl)}" target="_blank" rel="noopener">GenRank 카테고리 순위 원문 ↗</a>
      </div>
      <h3 class="sub-h">8주 변동폭 TOP ${top.length} <small>전국 ${nf(d.meta.genrank.totalEntities)}개 지역 중 순위 · 상승 ${Math.min(4, ups.length)}곳 + 하락 ${Math.min(1, downs.length)}곳</small></h3>
      <div class="surge-grid">${cards}</div>
      <h3 class="sub-h">8주 히스토리 추적 서울 ${rows.length}개 구 전체 <small>${esc(totalWeeks)}주(${esc(rows[0] ? rows[0].first.week : "")}~${esc(d.meta.genrank.weekStart)}) 전국 순위</small></h3>
      <div class="surge-all"><div class="sr-head"><span>자치구</span><span>${esc(totalWeeks)}주 전</span><span></span><span>이번 주</span><span>변화</span><span>측정</span><span>GenRank</span></div>${allRows}</div>
      ${partial.length ? `<p class="data-note">※ ${partial.map((r) => `${esc(r.gu)}(${r.measured}주 측정)`).join(" · ")}는 8주 중 원본에 없는 주가 있어 점을 찍지 않았습니다. 없는 주의 순위는 지어내지 않습니다.</p>` : ""}
      <p class="data-note">※ 국토교통부 실거래가·경찰청 범죄통계·서울교육통계연보·서울교통공사 통계는 자치구 단위 공표값이라 이 앱의 비교 기간 동안 같은 값(기준일: 집값 2026년 11월 · 치안 2024년 · 학군 2025년 · 교통 2025.08)을 씁니다. 과거 주 히스토리가 원본에 없는 ${untracked.length}개 구(${untracked.map(esc).join("·")})는 추적 대상에서 빠져 있습니다.</p>`;
  }

  function renderHeroHooks() {
    const el = $("#hero-hooks");
    if (!el || !state.data) return;
    const rows = surgeRows();
    const up = rows.filter((r) => r.delta > 0).sort((a, b) => b.delta - a.delta)[0];
    const claude = biasPicks("neighborhoods-live-ko", "anthropic/claude-haiku-5.5");
    const outs = claude.filter((p) => !p.gu);
    const items = [];
    if (up) {
      items.push(`<a class="hook-item hook-coral" href="#ai-surge"><span class="hook-big">${up.delta}<small>계단</small></span><span class="hook-tx"><b>8주 만에 ${up.delta}계단 역주행</b> ${esc(up.gu)} 전국 ${up.first.rank}위 → ${up.last.rank}위 — AI 추천 순위만.</span></a>`);
    }
    if (outs.length) {
      const names = outs.slice(0, 5).map((p) => esc(p.name.replace(/\s*\(Vienna\)/, ""))).join("·");
      items.push(`<a class="hook-item hook-navy" href="#ai-bias"><span class="hook-big">${outs.length}<small>곳</small></span><span class="hook-tx"><b>같은 질문에 Claude는 해외 도시?</b> '살기 좋은 동네' 응답 ${claude.length}곳 중 ${outs.length}곳이 ${names}.</span></a>`);
    }
    el.innerHTML = items.join("");
  }

  /* ───────────────────────── 08 출처 ───────────────────────── */
  function renderSources() {
    const d = state.data;
    const order = ["genrank", "price", "safety", "school", "transit"];
    const kinds = { genrank: "AI 추천 데이터", price: "현실 지표 ① 집값·전세", safety: "현실 지표 ② 치안", school: "현실 지표 ③ 학군", transit: "현실 지표 ④ 교통" };
    $("#source-grid").innerHTML = order.map((k) => {
      const s = d.sources[k];
      return `<article class="source-card">
        <p class="src-kind">${kinds[k]}</p>
        <h3>${esc(s.name)}</h3>
        <p class="src-detail">${esc(s.detail)}</p>
        <span class="src-asof">기준: ${esc(s.asOf)}</span>
        ${s.note ? `<p class="src-note">${esc(s.note)}</p>` : ""}
        <a href="${esc(s.url)}" target="_blank" rel="noopener">원문 보기 ↗</a>
      </article>`;
    }).join("");

    const metricNames = { price: "집값 부담(3.3㎡당)", jeonse: "전세 부담(전세 평균)", ratio: "전세가율(갭)", safety: "치안(범죄 건수)", school: "학군(사설학원)", transit: "교통(지하철역)" };
    $("#weight-grid").innerHTML = PERSONA_ORDER.map((pid) => {
      const p = d.personas[pid];
      const bars = Object.keys(p.weights).map((k) => `<div class="w-bar"><span>${metricNames[k]}</span><span class="wb"><i style="width:${p.weights[k]}%"></i></span><b>${p.weights[k]}%</b></div>`).join("");
      return `<article class="weight-card"><h4>${esc(p.label)}</h4><div class="w-bars">${bars}</div><p>${esc(p.basis)}</p></article>`;
    }).join("");

    const c = d.citations;
    $("#citation-list").innerHTML = c.domains.map((x) => `<span class="citation-pill">${esc(x.domain)} <small>${x.responses}개 답변 · ${x.models}개 모델</small></span>`).join("");
  }

  function fillMeta() {
    const d = state.data;
    $("#stat-entities").textContent = nf(d.meta.genrank.totalEntities);
    $("#stat-questions").textContent = d.meta.genrank.questions;
    $("#stat-models").textContent = d.meta.counts.models + "곳";
    $("#issue-tag").textContent = `${d.meta.genrank.weekStart} 주 · v${d.meta.genrank.methodologyVersion}`;
    $$(".js-week").forEach((el) => { el.textContent = d.meta.genrank.weekStart; });
    $$(".js-method").forEach((el) => { el.textContent = d.meta.genrank.methodologyVersion; });
    const first = (d.gu[d.aiSeoulOrder[0]].history || []).filter((h) => h.rank != null)[0];
    $$(".js-hist-first").forEach((el) => { el.textContent = first ? first.week : d.meta.genrank.weekStart; });
  }

  /* ───────────────────────── 히어로 헤드라인 · 다시 보기 (재방문 이유) ───────────────────────── */
  function renderHeadlines() {
    renderHeroHooks();
    const el = $("#hero-headlines");
    if (!el || !state.data) return;
    const items = [];
    const gk = guData("관악구");
    if (gk) {
      const p = personaResult("parent", "관악구"), w = personaResult("worker", "관악구");
      items.push(`<div class="headline-item"><span class="tag tag-coral">AI 거품 주의</span><p><strong>AI 서울 ${gk.aiSeoulRank}위 관악구</strong>가 학부모 기준 <b>${p ? p.rank + "위" : "—"}</b>, 직장인 기준 <b>${w ? w.rank + "위" : "—"}</b>로 밀려났습니다. 사설학원 ${nf(gk.reality.school.academies)}곳(${gk.reality.school.rank}위)·지하철역 ${gk.reality.transit.stations}개(${gk.reality.transit.rank}위).</p></div>`);
    }
    const gd = guData("도봉구");
    if (gd) {
      const v = personaResult("value", "도봉구");
      items.push(`<div class="headline-item"><span class="tag tag-emerald">숨은 알짜</span><p><strong>도봉구</strong>는 AI 서울 ${gd.aiSeoulRank}위였지만 전세·가성비 기준 <b>${v ? v.rank + "위" : "—"}</b>. 3.3㎡당 ${nf(gd.reality.price.perPyeong)}만원(서울 ${gd.reality.price.cheapRank}위 저렴)입니다.</p></div>`);
    }
    const ga = guData("강동구");
    if (ga) {
      const p = personaResult("parent", "강동구");
      items.push(`<div class="headline-item"><span class="tag tag-ink">AI와 현실 대조</span><p><strong>강동구</strong>는 AI 서울 ${ga.aiSeoulRank}위 → 학부모 기준 <b>${p ? p.rank + "위" : "—"}</b>${p && p.change > 0 ? ` (▲${p.change})` : ""} · 치안 서울 <b>${ga.reality.safety.rank}위</b>(10만명당 ${nf(ga.reality.safety.crimePer100k)}건).</p></div>`);
    }
    el.innerHTML = items.join("");
  }

  function renderResume() {
    const el = $("#resume-row");
    if (!el || !state.data) return;
    const parts = [];
    const all = getChecksAll();
    Object.keys(all).forEach((g) => {
      if (!guData(g) || !all[g] || typeof all[g] !== "object") return;
      const done = checklistItems(g).filter((it) => all[g][it.id]).length;
      if (done > 0) parts.push(`<button class="resume-chip" type="button" data-resume-gu="${esc(g)}">이어서 하기 · <b>${esc(g)}</b> 체크리스트 ${done}/8</button>`);
    });
    const recent = lsGet(LS_KEY.recent, []);
    if (Array.isArray(recent)) {
      recent.filter((g) => guData(g)).slice(0, 3).forEach((g) => {
        parts.push(`<a class="resume-chip" href="${guPageHref(g)}">최근 본 동네 · <b>${esc(g)}</b></a>`);
      });
    }
    el.hidden = !parts.length;
    el.innerHTML = parts.length ? `<span class="rs-label">다시 보기</span>${parts.join("")}` : "";
  }

  /* ───────────────────────── DRAWER ───────────────────────── */
  function drawRankClass(n) { return n <= 5 ? "good" : n >= 20 ? "bad" : ""; }

  function sparkline(g) {
    const h = (g.history || []).filter((x) => x.rank != null);
    if (!h.length) return "";
    const max = Math.max.apply(null, h.map((x) => x.rank));
    const cols = g.history.map((x) => {
      if (x.rank == null) return '<div class="sp-col"><span class="sp-rank">–</span><span class="sp-bar" style="height:3%"></span></div>';
      const pct = Math.max(6, ((max - x.rank + 1) / max) * 100);
      const now = x.week === g.history[g.history.length - 1].week;
      return `<div class="sp-col ${now ? "is-now" : ""}"><span class="sp-rank">${x.rank}</span><span class="sp-bar" style="height:${pct.toFixed(0)}%"></span></div>`;
    }).join("");
    const labels = g.history.map((x) => `<span>${x.week.slice(5).replace("-", "/")}</span>`).join("");
    return `<div class="spark" aria-hidden="true">${cols}</div><div class="spark-labels">${labels}</div>`;
  }

  function renderDrawer(guName) {
    const d = state.data;
    const g = guData(guName);
    const r = g.reality;
    const mode = duelMode();
    const p = d.personas[mode];
    const res = personaResult(mode, guName);
    const ch = res.change;
    const chTxt = ch > 0 ? `▲ ${ch}계단 상승` : ch < 0 ? `▼ ${-ch}계단 하락` : "변동 없음";
    const allP = PERSONA_ORDER.map((pid) => {
      const pr = personaResult(pid, guName);
      const pp = d.personas[pid];
      return `<span class="chip">${esc(pp.short)} ${pr.rank}위</span>`;
    }).join("");

    const gr = g.genrank;
    const prev = gr.previousRank != null && gr.previousRank <= state.totalEntities ? gr.previousRank : null;
    const isNew = gr.previousRank != null && gr.previousRank > state.totalEntities;
    let prevTxt;
    if (isNew) prevTxt = "전주 순위권 밖(신규 진입)";
    else if (prev == null) prevTxt = "전주 순위 없음";
    else {
      const dl = prev - gr.rank;
      prevTxt = `전주 ${prev}위 (${dl > 0 ? "▲" + dl : dl < 0 ? "▼" + (-dl) : "유지"})`;
    }

    const metrics = [
      { rank: "집값·전세", rk: r.price.cheapRank, rkTxt: `서울 ${r.price.cheapRank}위(저렴)`, val: `${r.price.saleEok.toFixed(1)}<small>억 · 평균 매매</small>`, sub: `3.3㎡당 ${nf(r.price.perPyeong)}만원 · 전세 ${r.price.jeonseEok.toFixed(1)}억 (전세가율 ${r.price.jeonseRatio}%)`, src: "국토교통부 실거래가 2026.11" },
      { rank: "치안", rk: r.safety.rank, rkTxt: `서울 ${r.safety.rank}위(적을수록 안전)`, val: `${nf(r.safety.crimePer100k)}<small>건 / 10만명</small>`, sub: `동네스코어 전국 치안 점수 ${r.safety.nationalScore}점`, src: "경찰청 범죄통계 2024" },
      { rank: "학군", rk: r.school.rank, rkTxt: `서울 ${r.school.rank}위`, val: `${nf(r.school.academies)}<small>곳 · 사설학원</small>`, sub: "교습소 제외, 학원법 등록 학원 기준", src: "서울교육통계연보 2025" },
      { rank: "교통", rk: r.transit.rank, rkTxt: `서울 ${r.transit.rank}위`, val: `${r.transit.stations}<small>개 · 지하철역</small>`, sub: "서울교통공사 관리 289개 역 기준", src: "서울교통공사 2025.08" },
    ];
    const cards = metrics.map((m) => `
      <div class="metric-card">
        <div class="mc-top"><h4>${m.rank}</h4><span class="mc-rank ${drawRankClass(m.rk)}">${m.rkTxt}</span></div>
        <div class="mc-val">${m.val}</div>
        <div class="mc-sub">${m.sub}</div>
        <div class="mc-src">${m.src}</div>
      </div>`).join("");

    const mm = modelMentions(g);
    const maxM = Math.max.apply(null, [1].concat(Object.values(mm)));
    const bars = d.modelPanel.map((m) => `<div class="model-bar"><span>${esc(MODEL_SHORT[m.modelId] || m.name)}</span><span class="mb"><i style="width:${(((mm[m.modelId] || 0) / maxM) * 100).toFixed(0)}%"></i></span><b>${mm[m.modelId] || 0}</b></div>`).join("");

    const qrows = d.questions.map((q) => {
      const cell = (g.questionCells || {})[q.slug] || {};
      let tot = 0, best = null;
      Object.keys(cell).forEach((mid) => {
        const c = cell[mid];
        tot += c.mentions || 0;
        if (c.mentions > 0 && c.meanRank != null && (!best || c.meanRank < best.rank)) best = { mid, rank: c.meanRank };
      });
      return `<tr><td class="q">${esc(Q_SHORT[q.slug])}</td><td class="${tot ? "" : "zero"}">${tot}</td><td>${best ? esc(MODEL_SHORT[best.mid]) + " " + best.rank + "위권" : '<span class="zero">–</span>'}</td></tr>`;
    }).join("");

    const strength = metrics.slice().sort((a, b) => a.rk - b.rk)[0];
    const weakness = metrics.slice().sort((a, b) => b.rk - a.rk)[0];
    let verdict;
    if (res.rank <= 3) verdict = `${esc(p.short)} 기준 <b>서울 ${res.rank}위</b>. ${strength.rank}이 ${strength.rk}위로 강점이고, 약점은 ${weakness.rank}(${weakness.rk}위)입니다.`;
    else if (ch <= -8) verdict = `AI 서울 ${g.aiSeoulRank}위였지만 ${esc(p.short)} 기준 <b>${res.rank}위</b>로 밀립니다. ${weakness.rank}이 ${weakness.rk}위로 발목을 잡습니다.`;
    else if (ch >= 8) verdict = `AI 서울 ${g.aiSeoulRank}위에 머문 숨은 알짜. ${esc(p.short)} 기준 <b>${res.rank}위</b>로 ${ch}계단 올라섭니다. ${strength.rank} ${strength.rk}위가 이유입니다.`;
    else verdict = `${esc(p.short)} 기준 <b>서울 ${res.rank}위</b> (AI 서울 ${g.aiSeoulRank}위 대비 ${chTxt}). 강점은 ${strength.rank} ${strength.rk}위, 약점은 ${weakness.rank} ${weakness.rk}위입니다.`;

    $("#drawer-body").innerHTML = `
      <div class="dr-head">
        <p class="dr-kicker">동네 현실 성적표 · ${state.latestWeek} 주 에디션</p>
        <h2 id="drawer-title">${esc(guName)}</h2>
        <p class="dr-ai-line"><span class="wk-badge">${state.latestWeek} 주</span> AI 추천: GenRank 전국 <b>${gr.rank}위</b> (서울 ${g.aiSeoulRank}위) · 점수 ${gr.score} · ${esc(prevTxt)} · <a href="${esc(gr.url)}" target="_blank" rel="noopener">GenRank 원문 ↗</a></p>
        <div class="dr-actions">
          <button class="btn btn-primary btn-sm" type="button" data-drawer-act="check" data-gu="${esc(guName)}">이 동네 체크리스트 만들기</button>
          <a class="btn btn-ghost btn-sm" href="${guPageHref(guName)}">${esc(guName)} 전용 페이지</a>
          ${heartBtn(guName)}
        </div>
      </div>
      <div class="dr-verdict">
        <p class="dv-label">한 줄 현실 판정 — ${esc(p.label)} 기준</p>
        <p>${verdict}</p>
        <small>조건별 순위: ${allP}</small>
      </div>

      <section class="dr-section">
        <h3>현실 성적표 <small>서울 25개 구 안에서의 순위</small></h3>
        <div class="metric-cards">${cards}</div>
      </section>

      <section class="dr-section">
        <h3>AI 추천 8주 순위 추이 <small>GenRank 전국 ${state.totalEntities}개 지역 중</small></h3>
        ${sparkline(g) || '<p class="dr-foot">이 구는 GenRank 8주 히스토리 추적 대상이 아니어서 주간 추이 자료가 없습니다(전국 순위 데이터 없음).</p>'}
      </section>

      <section class="dr-section">
        <h3>AI 모델별 언급 횟수 <small>4주 · 6개 질문 합산</small></h3>
        <div class="model-bars">${bars}</div>
      </section>

      <section class="dr-section">
        <h3>질문별 AI 반응 <small>언급 횟수 · 가장 앞선 모델 순위</small></h3>
        <table class="q-table">
          <thead><tr><th>질문</th><th>언급</th><th>가장 앞선 순위</th></tr></thead>
          <tbody>${qrows}</tbody>
        </table>
      </section>

      <p class="dr-foot">출처: GenRank.com (places-realestate, ${esc(d.meta.genrank.weekStart)}, 방법론 v${esc(d.meta.genrank.methodologyVersion)}) · 국토교통부 실거래가 공개시스템(2026년 11월 계약분) · 경찰청 범죄 발생 지역별 통계(2024) / 행정안전부 주민등록인구(2025.12) · 서울특별시교육청 서울교육통계연보 2025 · 서울교통공사 자치구별 지하철역 정보(2025-08-04 파일). 자치구 평균값이며 동·단지별 차이는 담기지 않습니다.</p>
    `;
  }

  function openDrawer(guName, opts) {
    if (!state.data || !guData(guName)) return;
    opts = opts || {};
    state.drawer = guName;
    const rec = lsGet(LS_KEY.recent, []).filter((g) => g && g !== guName);
    rec.unshift(guName);
    lsSet(LS_KEY.recent, rec.slice(0, 4));
    renderDrawer(guName);
    renderResume();
    const drawer = $("#drawer"), bd = $("#drawer-backdrop");
    drawer.hidden = false; bd.hidden = false;
    requestAnimationFrame(() => { drawer.classList.add("is-open"); bd.classList.add("is-open"); });
    document.body.style.overflow = "hidden";
    setGuMeta(guName);
    updateUrl();
    const closeBtn = $("#drawer-close");
    if (closeBtn && !opts.fromUrl) closeBtn.focus({ preventScroll: true });
  }

  function closeDrawer() {
    if (!state.drawer) return;
    state.drawer = null;
    const drawer = $("#drawer"), bd = $("#drawer-backdrop");
    drawer.classList.remove("is-open"); bd.classList.remove("is-open");
    document.body.style.overflow = "";
    setTimeout(() => { if (!state.drawer) { drawer.hidden = true; bd.hidden = true; } }, 300);
    resetMeta();
    updateUrl();
  }

  /* ───────────────────────── 공유 ───────────────────────── */
  function shareText() {
    const d = state.data;
    const lines = [];
    if (state.mode === "ai") {
      const info = weekInfo(state.week);
      lines.push("[AI가 밀어준 동네, 진짜 살 만할까?]");
      lines.push(`GenRank.com 동네 및 주거 지역 — ${state.week} 주 AI 서울 TOP 5`);
      info.rows.slice(0, 5).forEach((r, i) => lines.push(`${i + 1}. ${r.gu} (전국 ${r.natRank}위${r.score != null ? ` · ${r.score.toFixed(1)}점` : ""})`));
      lines.push("→ 내 조건(누구랑·예산)을 고르면 맞춤 동네 3곳과 계약 전 체크리스트를 받을 수 있습니다.");
      lines.push(`AI 1위 관악구는 학부모 기준 19위!`);
    } else {
      const p = d.personas[state.mode];
      lines.push("[AI가 밀어준 동네, 진짜 살 만할까?]");
      lines.push(`${p.label} 기준 서울 현실 순위 TOP 5 (${p.desc})`);
      p.results.slice(0, 5).forEach((r) => {
        const ch = r.change > 0 ? `▲+${r.change}` : r.change < 0 ? `▼${r.change}` : "—0";
        lines.push(`${r.rank}. ${r.gu} (AI 서울 ${r.aiSeoulRank}위 → ${ch})`);
      });
      const gr = personaResult(state.mode, "관악구");
      if (gr) lines.push(`AI 1위 관악구는 ${gr.rank}위.`);
    }
    lines.push(`내 조건으로 확인하기 → ${shareUrl()}`);
    lines.push("출처: GenRank.com · 국토교통부 실거래가 · 경찰청 범죄통계 · 서울교육통계연보 · 서울교통공사");
    return lines.join("\n");
  }

  function onShareClick(e) {
    const btn = e.target.closest("[data-share]");
    if (!btn) return;
    const kind = btn.dataset.share;
    if (kind === "url") copyText(shareUrl(), "공유 URL을 복사했습니다.");
    if (kind === "text") copyText(shareText(), "단톡방에 붙여넣을 공유 문구를 복사했습니다.");
    if (kind === "png") downloadShareCard();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function downloadShareCard() {
    const d = state.data;
    const mode = duelMode();
    const p = d.personas[mode];
    const W = 1080, H = 1350;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const x = c.getContext("2d");
    const F = '"Pretendard Variable", Pretendard, "Noto Sans KR", sans-serif';

    x.fillStyle = "#f3efe6"; x.fillRect(0, 0, W, H);
    x.fillStyle = "#0f2136"; x.fillRect(0, 0, W, 156);
    x.fillStyle = "#d4452a"; x.fillRect(0, 156, W, 6);
    x.fillStyle = "#fff8ea"; x.font = `800 40px ${F}`; x.fillText("동네 현실 판독기", 64, 82);
    x.fillStyle = "#9fb1c5"; x.font = `600 24px ${F}`;
    x.fillText(`GENRANK.COM · 동네 및 주거 지역 · ${d.meta.genrank.weekStart} 에디션 · 방법론 v${d.meta.genrank.methodologyVersion}`, 64, 122);

    x.fillStyle = "#0f2136"; x.font = `800 88px ${F}`; x.fillText("AI가 밀어준 동네,", 64, 300);
    x.fillStyle = "#d4452a"; x.font = `800 88px ${F}`; x.fillText("진짜 살 만할까?", 64, 404);

    x.fillStyle = "#0f2136"; roundRect(x, 64, 448, 640, 64, 32); x.fill();
    x.fillStyle = "#fff8ea"; x.font = `800 30px ${F}`; x.fillText(`기준: ${p.label}`, 96, 490);
    x.fillStyle = "#9fb1c5"; x.font = `600 22px ${F}`; x.fillText(p.desc, 64, 556);

    const colX = [64, 572];
    const colW = 444;
    const drawCol = (title, items, cx) => {
      x.fillStyle = "#64707f"; x.font = `800 24px ${F}`; x.fillText(title, cx, 620);
      x.fillStyle = "#c9bfa9"; x.fillRect(cx, 634, colW, 2);
      items.forEach((it, i) => {
        const y = 682 + i * 86;
        if (i % 2 === 0) { x.fillStyle = "rgba(255,253,248,.75)"; roundRect(x, cx, y - 44, colW, 74, 12); x.fill(); }
        x.fillStyle = "#d4452a"; x.font = `800 44px ${F}`; x.fillText(String(i + 1), cx + 14, y + 12);
        x.fillStyle = "#0f2136"; x.font = `800 40px ${F}`; x.fillText(it.name, cx + 64, y + 8);
        x.fillStyle = "#64707f"; x.font = `600 22px ${F}`; x.fillText(it.sub, cx + 64, y + 38);
        if (it.delta) {
          x.fillStyle = it.deltaUp ? "#0a7a5c" : "#d4452a"; x.font = `800 30px ${F}`;
          x.textAlign = "right"; x.fillText(it.delta, cx + colW - 16, y + 12); x.textAlign = "left";
        }
      });
    };

    const aiTop = d.aiSeoulOrder.slice(0, 5).map((g) => {
      const q = guData(g);
      return { name: g, sub: `전국 ${q.genrank.rank}위 · ${q.genrank.score}점` };
    });
    const realTop = p.results.slice(0, 5).map((r) => ({
      name: r.gu,
      sub: `AI 서울 ${r.aiSeoulRank}위 → 현실 ${r.rank}위`,
      delta: r.change > 0 ? `▲+${r.change}` : r.change < 0 ? `▼${r.change}` : "0",
      deltaUp: r.change > 0,
    }));
    drawCol("AI 6곳이 뽑은 서울 TOP 5", aiTop, colX[0]);
    drawCol(`${p.short} 기준 현실 TOP 5`, realTop, colX[1]);

    const riser = p.results.reduce((a, b) => (b.change > a.change ? b : a), p.results[0]);
    const faller = p.results.reduce((a, b) => (b.change < a.change ? b : a), p.results[0]);
    const ga = p.results.find((r) => r.gu === "관악구");
    x.fillStyle = "#0f2136"; roundRect(x, 64, 1150, 952, 110, 16); x.fill();
    x.fillStyle = "#fff8ea"; x.font = `800 26px ${F}`;
    x.fillText(`가장 크게 오른 곳 ${riser.gu} ${riser.change > 0 ? "+" + riser.change : riser.change}계단 · 가장 밀려난 곳 ${faller.gu} ${faller.change}계단`, 90, 1188);
    x.fillStyle = "#f2b29f"; x.font = `800 26px ${F}`;
    x.fillText(ga ? `AI 1위 관악구 → ${p.short} 기준 ${ga.rank}위` : "조건을 바꾸면 순위가 뒤집힙니다", 90, 1226);
    x.fillStyle = "#9fb1c5"; x.font = `600 19px ${F}`;
    x.fillText("출처: GenRank.com · 국토교통부 실거래가 · 경찰청 범죄통계 · 서울교육통계연보 · 서울교통공사", 64, 1306);
    x.fillText("GenRank.com 개발·영상 공모전 2027 출품작 · 참가번호 1055 · 원진주", 64, 1334);

    const url = c.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `동네-현실-판독기_${p.short}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast("결과 카드를 PNG로 저장했습니다.");
  }

  /* ───────────────────────── 이벤트 바인딩 (1회만) ───────────────────────── */
  function bindOnce() {
    if (state.bound) return;
    state.bound = true;

    // 전역: 찜 버튼은 어디서 눌러도 동작 (캡처 단계에서 먼저 처리해 행 클릭·드로어 열림을 막음)
    document.addEventListener("click", (e) => {
      const hb = e.target.closest("[data-heart]");
      if (hb) {
        e.preventDefault();
        e.stopPropagation();
        toggleBasket(hb.dataset.heart);
      }
    }, true);

    // 히어로 진단
    $("#diag-persona").addEventListener("click", (e) => {
      const b = e.target.closest("[data-persona]");
      if (b) setPersona(b.dataset.persona);
    });
    $("#diag").addEventListener("click", (e) => {
      const b = e.target.closest("[data-ptype]");
      if (b) setBudgetType(b.dataset.ptype);
    });
    $("#budget-range").addEventListener("input", (e) => setBudget(parseFloat(e.target.value)));
    $("#diag-cta").addEventListener("click", () => {
      if (!state.data) return;
      const view = budgetView();
      if (view.within.length) {
        setChecklistGu(view.within[0].gu);
        toast("내 조건 맞춤 동네 3곳과 체크리스트를 준비했어요.");
      } else {
        toast("조건에 맞는 동네가 없어요. 예산을 넓히거나 조건을 초기화해 보세요.");
      }
      const sec = $("#result");
      sec.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    $("#result-edit").addEventListener("click", () => {
      $("#diag").scrollIntoView({ behavior: "smooth", block: "center" });
      const first = $("#diag-persona .p-chip");
      if (first) first.focus({ preventScroll: true });
    });

    // 01 결과 카드
    $("#result-cards").addEventListener("click", (e) => {
      if (e.target.closest("a")) return;
      const emptyAct = e.target.closest("[data-empty-act]");
      if (emptyAct) {
        if (emptyAct.dataset.emptyAct === "widen") {
          const view = budgetView();
          if (view.cheapestOutside) {
            state.budgets[state.budgetType] = widenBudget(view.cheapestOutside.price);
            saveCond();
            renderDiag(); renderResult(); renderChecklist();
            toast(`예산을 ${fmtBudget(curBudget())}억으로 넓혔어요.`);
          }
        } else if (emptyAct.dataset.emptyAct === "reset") {
          state.persona = "parent";
          state.budgetType = "sale";
          state.budgets.sale = BUDGET.sale.def;
          saveCond();
          if (state.mode !== "ai") state.mode = state.persona;
          renderDiag(); renderResult(); renderWeekly(); renderChecklist();
          if (state.mode !== "ai") { syncPersonaBar(); renderRanking({ animate: true }); renderSummary(); renderDuel(); }
          updateUrl();
          toast("조건을 기본값(학부모 · 매매 15억)으로 되돌렸어요.");
        }
        return;
      }
      const act = e.target.closest("[data-r-act]");
      const guBtn = e.target.closest(".gu-open");
      if (act) {
        const gu = act.dataset.gu;
        if (act.dataset.rAct === "check") {
          setChecklistGu(gu);
          toast(`${gu} 체크리스트를 열었어요.`);
          $("#checklist").scrollIntoView({ behavior: "smooth", block: "start" });
        } else if (act.dataset.rAct === "open") {
          openDrawer(gu);
        } else if (act.dataset.rAct === "all") {
          setMode(state.persona);
          $("#explorer").scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }
      if (guBtn) openDrawer(guBtn.dataset.gu);
    });
    $("#result-actions").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-r-act='all']");
      if (btn) {
        setMode(state.persona);
        $("#explorer").scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });

    // 측정 주
    $$(".js-week-select").forEach((sel) => sel.addEventListener("change", () => setWeek(sel.value)));

    // 02 주간 리포트
    $("#movers-strip").addEventListener("click", (e) => {
      if (e.target.closest("a")) return;
      const b = e.target.closest("[data-gu]");
      if (b) openDrawer(b.dataset.gu);
    });
    $("#weekly-list").addEventListener("click", (e) => {
      if (e.target.closest("a")) return;
      const b = e.target.closest("[data-gu]");
      if (b) openDrawer(b.dataset.gu);
    });

    // 03 순위 판독
    $("#persona-bar").addEventListener("click", (e) => {
      const btn = e.target.closest(".persona-btn");
      if (btn) setMode(btn.dataset.mode);
    });
    $("#rank-list").addEventListener("click", (e) => {
      if (e.target.closest("a") || e.target.closest("[data-heart]")) return;
      const row = e.target.closest(".rank-row");
      if (row) openDrawer(row.dataset.gu);
    });
    $("#rank-more").addEventListener("click", () => {
      state.showAll = !state.showAll;
      renderRanking({ animate: false });
    });
    $("#summary-card").addEventListener("click", onShareClick);

    // 04 체크리스트
    $("#checklist-gu").addEventListener("change", (e) => setChecklistGu(e.target.value));
    $("#check-list").addEventListener("change", (e) => {
      const cb = e.target.closest("input[data-check-id]");
      if (!cb || !state.checklistGu) return;
      setCheck(state.checklistGu, cb.dataset.checkId, cb.checked);
      updateCheckProgress(state.checklistGu);
    });
    $("#check-copy").addEventListener("click", () => {
      if (!state.checklistGu) return;
      copyText(checklistText(state.checklistGu), "체크리스트를 텍스트로 복사했습니다.");
    });
    $("#check-reset").addEventListener("click", () => {
      if (!state.checklistGu) return;
      const all = getChecksAll();
      delete all[state.checklistGu];
      lsSet(LS_KEY.checks, all);
      renderChecklist();
      toast(`${state.checklistGu} 체크를 초기화했어요.`);
    });
    const icsBtn = $("#check-ics");
    if (icsBtn) icsBtn.addEventListener("click", () => {
      if (!state.checklistGu) return;
      downloadIcs(state.checklistGu);
    });
    /* v5: 실사용 시나리오 카드 → 조건 칩 세팅 후 결과 섹션으로 이동 */
    $$("[data-scen-persona]").forEach((btn) => btn.addEventListener("click", () => {
      if (!state.data) return;
      const p = btn.dataset.scenPersona;
      if (state.data.personas[p]) {
        state.persona = p;
        if (state.mode !== "ai") state.mode = p;
        if (btn.dataset.scenBudget === "jeonse") {
          state.budgetType = "jeonse";
          if (state.budgets.jeonse < 4) state.budgets.jeonse = 4;   // 시나리오 ② 문구의 '전세 예산 4억'
        }
        saveCond();
        renderDiag();
        if (state.mode !== "ai") {
          syncPersonaBar(); syncWeekSelects(); renderRanking({ animate: true }); renderSummary(); renderDuel();
        }
        renderResult(); renderWeekly(); renderChecklist(); renderBiasMatch(); updateUrl();
      }
      const sec = $("#result"); if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
    $("#check-drawer").addEventListener("click", () => {
      if (state.checklistGu) openDrawer(state.checklistGu);
    });

    // 05 성적표 표
    $("#score-tbody").addEventListener("click", (e) => {
      if (e.target.closest("a")) return;
      const tr = e.target.closest("tr[data-gu]");
      if (tr) openDrawer(tr.dataset.gu);
    });
    $$("#score-table thead th.sortable").forEach((th) => {
      th.tabIndex = 0;
      th.addEventListener("click", () => {
        const k = th.dataset.sort;
        if (state.sortKey === k) state.sortDir *= -1;
        else { state.sortKey = k; state.sortDir = 1; }
        renderScoreTable();
      });
      th.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); th.click(); } });
    });

    // 06 맞대결 + 찜 비교
    $("#duel-a").addEventListener("change", (e) => { state.duelA = e.target.value; renderDuel(); updateUrl(); });
    $("#duel-b").addEventListener("change", (e) => { state.duelB = e.target.value; renderDuel(); updateUrl(); });
    $("#duel-swap").addEventListener("click", () => {
      const t = state.duelA; state.duelA = state.duelB; state.duelB = t;
      syncDuelSelects(); renderDuel(); updateUrl();
    });
    $("#duel-board").addEventListener("click", (e) => {
      if (e.target.closest("a")) return;
      const b = e.target.closest(".gu-open");
      if (b) openDrawer(b.dataset.gu);
    });
    $("#basket-compare").addEventListener("click", (e) => {
      const b = e.target.closest(".gu-open");
      if (b) openDrawer(b.dataset.gu);
    });

    // 찜 바
    $("#basket-bar").addEventListener("click", (e) => {
      const rm = e.target.closest("[data-bb-remove]");
      if (rm) { toggleBasket(rm.dataset.bbRemove); return; }
      if (e.target.closest("#bb-duel")) { duelFromBasket(); return; }
      if (e.target.closest("#bb-copy")) { copyText(shareUrl(), "찜한 동네가 담긴 공유 URL을 복사했습니다."); return; }
      const guBtn = e.target.closest(".bb-gu");
      if (guBtn) openDrawer(guBtn.dataset.gu);
    });

    // v4: AI 편향 히트맵 · 역주행 카드의 구 이름 → 성적표 드로어
    ["#bias-body", "#surge-body"].forEach((sel) => {
      const box = $(sel);
      if (box) box.addEventListener("click", (e) => {
        if (e.target.closest("a")) return;
        const b = e.target.closest(".gu-open");
        if (b) openDrawer(b.dataset.gu);
      });
    });

    // 최근 본 동네 · 이어서 하기 칩
    const resumeEl = $("#resume-row");
    if (resumeEl) resumeEl.addEventListener("click", (e) => {
      const b = e.target.closest("[data-resume-gu]");
      if (!b) return;
      setChecklistGu(b.dataset.resumeGu);
      $("#checklist").scrollIntoView({ behavior: "smooth", block: "start" });
    });

    // 드로어
    $("#drawer-close").addEventListener("click", closeDrawer);
    $("#drawer-backdrop").addEventListener("click", closeDrawer);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && state.drawer) closeDrawer(); });
    $("#drawer").addEventListener("click", (e) => {
      const act = e.target.closest("[data-drawer-act='check']");
      if (act) {
        const gu = act.dataset.gu;
        setChecklistGu(gu);
        closeDrawer();
        toast(`${gu} 체크리스트를 열었어요.`);
        $("#checklist").scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });

    // 모바일 하단 내비 active
    $$(".mobile-nav a").forEach((a) => a.addEventListener("click", () => {
      $$(".mobile-nav a").forEach((x) => x.classList.remove("is-active"));
      a.classList.add("is-active");
    }));

    // 다시 시도 버튼은 오류 카드가 실제로 만들어질 때 showBootError() 가 연결한다.
  }

  /* ───────────────────────── BOOT ───────────────────────── */
  async function loadData() {
    /* 정적 빌드가 index.html 안에 넣어 둔 데이터 스냅샷을 먼저 쓴다(네트워크 요청 0). 없으면 data.json fetch. */
    const tag = document.getElementById("genrank-data");
    if (tag && tag.textContent && tag.textContent.length > 100) {
      return JSON.parse(tag.textContent);
    }
    const res = await fetch("data/data.json", { cache: "no-store" });
    if (!res.ok) throw new Error("data.json HTTP " + res.status);
    return res.json();
  }

  async function boot() {
    hideBootError();
    const alreadyRendered = !!document.querySelector("#result-cards .res-card, #result-cards .empty-state");
    if (!alreadyRendered) renderSkeletons();
    bindOnce();
    try {
      const data = await loadData();
      if (!data || !data.gu || !data.personas || !Array.isArray(data.aiSeoulOrder)) throw new Error("data.json 형식 오류");
      state.data = data;
      buildDerived();
      initStateFromStorageAndUrl();
      fillMeta();
      buildWeekSelects();
      renderDiag();
      renderHeadlines();
      renderBias();
      renderSurge();
      renderResult();
      renderWeekly();
      renderPersonaBar();
      syncPersonaBar();
      renderRanking({ animate: false });
      renderSummary();
      renderChecklist();
      renderScoreTable();
      fillDuelSelects();
      renderDuel();
      renderMatrix();
      renderPicks();
      renderQuestions();
      renderSources();
      renderBasketBar();
      renderBasketCompare();
      renderResume();
      updateUrl();
      setDataStatus(`내장 데이터 스냅샷 · GenRank ${state.latestWeek} 에디션 · 서버 요청 0으로 즉시 표시 · 출처: GenRank.com`, false);
      document.documentElement.dataset.ready = "1";
      if (state.pendingGu) {
        const g = state.pendingGu;
        state.pendingGu = null;
        openDrawer(g, { fromUrl: true });
      }
    } catch (err) {
      console.error("[genrank] 데이터 로드 실패:", err);
      showBootError(alreadyRendered);
    }
  }

  /* 정적 빌드 스크립트(build_static_v3.py)가 구별 전용 페이지를 만들 때 쓰는 읽기 전용 API */
  window.GENRANK_V3 = {
    slug: (gu) => GU_HASH[gu] || "",
    checklistFor: (gu) => {
      const items = checklistItems(gu);
      const p = state.data.personas[state.persona];
      const cfg = BUDGET[state.budgetType];
      return {
        title: `${gu} 이사·계약 전 체크리스트`,
        sub: `조건: <b>${esc(p.label)}</b> · ${cfg.label} 예산 <b>${fmtBudget(curBudget())}억</b> 이하 · GenRank <b>${state.latestWeek} 주</b> · 항목 속 숫자는 모두 실제 공공 통계·GenRank 값입니다.`,
        items: items.map((it) => ({ id: it.id, icon: it.icon, title: it.title, text: it.text })),
        itemsHtml: items.map((it, i) => `<li class="check-item">\n        <input type="checkbox" id="ck-${it.id}" data-check-id="${it.id}">\n        <label class="ci-box" for="ck-${it.id}" aria-label="${esc(it.title)} 체크"></label>\n        <label class="ci-body" for="ck-${it.id}">\n          <span class="ci-title"><span class="ci-no">${i + 1}</span><span class="ci-ic" aria-hidden="true">${ico(it.icon, 15)}</span>${esc(it.title)}</span>\n          <span class="ci-text">${esc(it.text)}</span>\n        </label>\n      </li>`).join(""),
        text: checklistText(gu),
      };
    },
  };

  captureBaseMeta();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
