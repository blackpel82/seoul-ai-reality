/* =====================================================================
   동네 현실 판독기 — app.js
   데이터: data/data.json (build_data.py 가 GenRank API 응답과 공공 통계로 생성)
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

  const state = {
    data: null,
    mode: "ai",      // 'ai' | 'parent' | 'worker' | 'value' | 'safety'
    showAll: false,
    sortKey: "aiSeoulRank",
    sortDir: 1,
    drawer: null,
    duelA: "관악구",
    duelB: "강동구",
  };

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const nf = (n) => Number(n).toLocaleString("ko-KR");

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("is-show"), 2200);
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
  function personaResult(mode, gu) {
    const p = state.data.personas[mode];
    if (!p) return null;
    return p.results.find((r) => r.gu === gu) || null;
  }
  function guData(name) { return state.data.gu[name]; }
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
  function modeLabel(mode) {
    if (mode === "ai") return "AI 추천 그대로";
    return state.data.personas[mode].label.replace(/^\S+\s/, "");
  }
  function personaEmojiLabel(mode) {
    return state.data.personas[mode].label;
  }

  /* ───────────────────────── 인트로 / 메타 ───────────────────────── */
  function fillMeta() {
    const d = state.data;
    $("#stat-entities").textContent = nf(d.meta.genrank.totalEntities);
    $("#stat-questions").textContent = d.meta.genrank.questions;
    $("#stat-models").textContent = d.meta.counts.models + "곳";
    $("#issue-tag").textContent = "에디션 " + d.meta.genrank.weekStart + " · v" + d.meta.genrank.methodologyVersion;
  }

  /* ───────────────────────── 01 페르소나 바 ───────────────────────── */
  function renderPersonaBar() {
    const d = state.data;
    const el = $("#persona-bar");
    const items = [
      `<button class="persona-btn persona-ai" role="tab" data-mode="ai" aria-selected="false"><strong>AI 추천 그대로</strong><small>GenRank 순위 · 473개 지역 중</small></button>`,
    ].concat(
      PERSONA_ORDER.map((pid) => {
        const p = d.personas[pid];
        const w = Object.values(p.weights).join(" · ");
        return `<button class="persona-btn" role="tab" data-mode="${pid}" aria-selected="false"><strong>${esc(p.label)}</strong><small>${esc(p.desc.split(" · ").map((x) => x.replace(/%/g, "")).join(" · "))}</small></button>`;
      })
    );
    el.innerHTML = items.join("");
    el.addEventListener("click", (e) => {
      const btn = e.target.closest(".persona-btn");
      if (!btn) return;
      setMode(btn.dataset.mode);
    });
  }

  function setMode(mode) {
    if (!state.data.personas[mode] && mode !== "ai") return;
    state.mode = mode;
    $$("#persona-bar .persona-btn").forEach((b) => {
      const on = b.dataset.mode === mode;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    renderRanking({ animate: true });
    renderSummary();
    renderDuel();
    updateUrl();
  }

  /* ───────────────────────── 01 랭킹 리스트 ───────────────────────── */
  function rowHtml(guName, mode, animateIn) {
    const g = guData(guName);
    const isPersona = mode !== "ai";
    const res = isPersona ? personaResult(mode, guName) : null;
    const pos = isPersona ? res.rank : g.aiSeoulRank;
    const score = isPersona ? res.score : g.genrank.score;
    const barW = isPersona ? Math.max(4, res.score) : Math.max(4, (g.genrank.score / 94.09) * 100);
    const r = g.reality;
    const chips = [
      `<span class="chip">평당 ${nf(r.price.perPyeong)}만</span>`,
      `<span class="chip">범죄 ${nf(r.safety.crimePer100k)}건</span>`,
      `<span class="chip">학원 ${nf(r.school.academies)}</span>`,
      `<span class="chip">역 ${r.transit.stations}</span>`,
    ].join("");

    let badges = "";
    let sub = "";
    let cap = isPersona ? mode === "ai" ? "" : "현실" : "AI";
    let scoreCap = isPersona ? "점수" : "GenRank";

    if (!isPersona) {
      const prev = g.genrank.previousRank;
      const dlt = prev ? prev - g.genrank.rank : 0;
      const dltTxt = dlt > 0 ? `전주보다 ▲${dlt}` : dlt < 0 ? `전주보다 ▼${-dlt}` : "전주와 동일";
      badges = g.aiSeoulRank <= 3 ? `<span class="badge badge-ai">AI 픽 TOP 3</span>` : "";
      sub = `전국 ${g.genrank.rank}위 · GenRank ${g.genrank.score} · ${dltTxt} · 4주 언급 ${totalMentions(g)}회`;
    } else {
      const ch = res.change;
      const dCls = ch > 0 ? "delta-up" : ch < 0 ? "delta-down" : "delta-flat";
      const dTxt = ch > 0 ? `▲ +${ch}위` : ch < 0 ? `▼ ${ch}위` : "— 0위";
      badges = `<span class="delta ${dCls}">${dTxt}</span>`;
      if (g.aiSeoulRank <= 5 && res.rank >= 10) badges += `<span class="badge badge-bubble">AI 거품 주의</span>`;
      else if (res.rank - g.aiSeoulRank >= 8) badges += `<span class="badge badge-bubble">AI 거품 주의</span>`;
      if (g.aiSeoulRank >= 10 && res.rank <= 6) badges += `<span class="badge badge-gem">숨은 알짜</span>`;
      else if (g.aiSeoulRank - res.rank >= 8) badges += `<span class="badge badge-gem">숨은 알짜</span>`;
      sub = `AI 서울 ${g.aiSeoulRank}위(전국 ${g.genrank.rank}위·${g.genrank.score}점) → <b>현실 ${res.rank}위</b> · 4주 언급 ${totalMentions(g)}회`;
    }

    return `
      <article class="rank-row ${isPersona ? "is-persona" : ""} ${pos <= 3 ? "is-top" : ""}" data-gu="${esc(guName)}" tabindex="0" role="button" aria-label="${esc(guName)} 현실 성적표 열기">
        <div class="rank-pos"><span class="rank-num">${pos}</span><span class="rank-cap">${cap === "AI" ? "AI 서울" : "현실 순위"}</span></div>
        <div class="rank-main">
          <div class="rank-title"><h3>${esc(guName)}</h3>${badges}</div>
          <div class="rank-sub">${sub}</div>
          <div class="rank-metrics">${chips}</div>
          <div class="rank-bar"><span style="width:${barW.toFixed(1)}%"></span></div>
        </div>
        <div class="rank-score"><strong>${isPersona ? score.toFixed(1) : score.toFixed(1)}</strong><small>${scoreCap}</small></div>
      </article>`;
  }

  function rankingOrder() {
    if (state.mode === "ai") return state.data.aiSeoulOrder;
    return state.data.personas[state.mode].results.map((r) => r.gu);
  }

  function renderRanking(opts) {
    opts = opts || {};
    const list = $("#rank-list");
    const old = {};
    $$(".rank-row", list).forEach((el) => { old[el.dataset.gu] = el.getBoundingClientRect().top; });

    const order = rankingOrder();
    const shown = state.showAll ? order : order.slice(0, 12);
    list.innerHTML = shown.map((g) => rowHtml(g, state.mode)).join("");

    // 헤더
    if (state.mode === "ai") {
      $("#rank-panel-title").textContent = "AI 추천 서울 순위";
      $("#rank-panel-sub").textContent = "GenRank.com '동네 및 주거 지역' · 서울 25개 구 기준 (전국 473개 지역 중)";
    } else {
      const p = state.data.personas[state.mode];
      $("#rank-panel-title").textContent = modeLabel(state.mode) + " 기준 현실 순위";
      $("#rank-panel-sub").textContent = p.desc + " — " + p.basis;
    }

    // FLIP 애니메이션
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
        if (state.mode !== "ai") {
          el.classList.add("is-new");
          setTimeout(() => el.classList.remove("is-new"), 500);
        }
      });
    }

    // 더보기 버튼
    const more = $("#rank-more");
    if (order.length <= 12) {
      more.hidden = true;
    } else {
      more.hidden = false;
      more.textContent = state.showAll ? "상위 12개만 보기" : `서울 25개 구 전체 보기 (${order.length}곳)`;
      more.setAttribute("aria-expanded", state.showAll ? "true" : "false");
    }
  }

  /* ───────────────────────── 01 요약 카드 ───────────────────────── */
  function renderSummary() {
    const d = state.data;
    const el = $("#summary-card");
    const isAi = state.mode === "ai";
    let html = "";

    if (isAi) {
      const top = d.aiSeoulOrder.slice(0, 5).map((g) => {
        const x = guData(g);
        return `<li><span class="st-rank">${x.aiSeoulRank}</span><span class="st-name">${esc(g)}</span><span class="st-ai">전국 ${x.genrank.rank}위 · ${x.genrank.score}점</span><span class="st-delta st-flat">AI</span></li>`;
      }).join("");
      html = `
        <p class="sum-kicker">지금 보고 있는 기준</p>
        <h3>AI가 뽑은 서울 TOP 5</h3>
        <p class="sum-desc">GenRank.com 점수 · 2026-12-27 에디션 (방법론 v${esc(d.meta.genrank.methodologyVersion)})</p>
        <ul class="sum-top">${top}</ul>
        <p class="sum-insight">AI 1위 <b>관악구</b>는 서울 다른 구보다 <b>지하철역이 4개(22위)</b>뿐이고 사설학원도 460곳(14위)입니다. 조건을 골라 현실 순위로 뒤집어 보세요.</p>
        <div class="sum-share">
          <button class="btn btn-primary" type="button" data-share="png">결과 카드 PNG 저장</button>
          <div class="sum-share-row">
            <button class="btn btn-ghost" type="button" data-share="url">공유 URL 복사</button>
            <button class="btn btn-ghost" type="button" data-share="text">공유 문구 복사</button>
          </div>
        </div>`;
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
      html = `
        <p class="sum-kicker">지금 보고 있는 기준</p>
        <h3>${esc(p.label)} 기준 1위는 ${esc(res[0].gu)}</h3>
        <p class="sum-desc">${esc(p.desc)}</p>
        <ul class="sum-top">${top}</ul>
        <p class="sum-insight">가장 크게 오른 곳은 <b>${esc(riser.gu)}</b>(AI 서울 ${riser.aiSeoulRank}위 → ${riser.rank}위, ${riser.change > 0 ? "+" + riser.change : riser.change}계단), 가장 밀려난 곳은 <b>${esc(faller.gu)}</b>(${faller.aiSeoulRank}위 → ${faller.rank}위, ${faller.change}계단).${guanakTxt}</p>
        <div class="sum-share">
          <button class="btn btn-primary" type="button" data-share="png">결과 카드 PNG 저장</button>
          <div class="sum-share-row">
            <button class="btn btn-ghost" type="button" data-share="url">공유 URL 복사</button>
            <button class="btn btn-ghost" type="button" data-share="text">공유 문구 복사</button>
          </div>
        </div>`;
    }
    el.innerHTML = html;
    el.addEventListener("click", onShareClick);
  }

  /* ───────────────────────── 02 AI 6곳 비교 ───────────────────────── */
  function renderMatrix() {
    const d = state.data;
    const rows = d.aiSeoulOrder.filter((g) => guData(g).matrix);
    const head = `<thead><tr><th class="gu-cell">서울 자치구</th>${d.modelPanel
      .map((m) => `<th>${esc(MODEL_SHORT[m.modelId] || m.name)}<small>${esc(MODEL_SUB[m.modelId] || "")} · 가중치 ${m.weight}</small></th>`)
      .join("")}<th>합계<small>언급</small></th></tr></thead>`;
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
          txt = picks.slice(0, 2).map((p) => `<b>${esc(p.name)}</b>`).join(", ") + ` <span class="empty">(서울 자치구 없음)</span>`;
        } else {
          txt = `<span class="empty">응답에서 동네를 특정하지 않음</span>`;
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

  /* ───────────────────────── 03 성적표 표 ───────────────────────── */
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

  function renderScoreTable() {
    const tbody = $("#score-tbody");
    tbody.innerHTML = scoreRows().map((r) => {
      const top3 = r.aiSeoulRank <= 3 ? "ai-top" : "";
      return `<tr class="${top3}" data-gu="${esc(r.gu)}">
        <td class="gu"><span class="gu-dot"></span>${esc(r.gu)}</td>
        <td>${r.aiSeoulRank}</td>
        <td>${r.sale.toFixed(1)}</td>
        <td>${nf(r.perPyeong)}</td>
        <td>${r.jeonse.toFixed(1)}</td>
        <td>${r.ratio.toFixed(1)}</td>
        <td>${nf(r.crime)}</td>
        <td>${nf(r.academy)}</td>
        <td>${r.stations}</td>
        <td>${r.parent}</td>
      </tr>`;
    }).join("");
    $$("#score-table thead th.sortable").forEach((th) => {
      th.classList.toggle("is-sorted", th.dataset.sort === state.sortKey);
      th.classList.toggle("asc", th.dataset.sort === state.sortKey && state.sortDir === 1);
      th.setAttribute("aria-sort", th.dataset.sort === state.sortKey ? (state.sortDir === 1 ? "ascending" : "descending") : "none");
    });
  }

  /* ───────────────────────── 04 1:1 맞대결 ───────────────────────── */
  function renderDuel() {
    const d = state.data;
    const mode = state.mode === "ai" ? "parent" : state.mode;
    const p = d.personas[mode];
    const a = state.duelA, b = state.duelB;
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
        <h3>${esc(X.name)}</h3>
        <div class="duel-rank">AI 서울 ${X.aiSeoulRank}위 · GenRank 전국 ${X.genrank.rank}위 (${X.genrank.score}점)</div>
        <div class="duel-score">${r.score.toFixed(1)}<small>${esc(p.short)} 현실 점수 · 서울 ${r.rank}위</small></div>
        <div class="duel-verdict">${esc(duelVerdict(X, r))}</div>
      </div>`;

    $("#duel-board").innerHTML = side(A, ra, false) + `<div class="duel-mid">${mid}</div>` + side(B, rb, true) + banner;
  }

  function duelVerdict(X, r) {
    const rank = (n) => (n <= 5 ? "상위권" : n <= 12 ? "중상위권" : n <= 20 ? "중하위권" : "하위권");
    const m = X.reality;
    const parts = [];
    parts.push(`집값 ${rank(m.price.cheapRank)}(${m.price.cheapRank}위)`);
    parts.push(`치안 ${rank(m.safety.rank)}`);
    parts.push(`학군 ${rank(m.school.rank)}`);
    parts.push(`교통 ${rank(m.transit.rank)}`);
    return parts.join(" · ");
  }

  function fillDuelSelects() {
    const names = Object.keys(state.data.gu).sort((a, b) => a.localeCompare(b, "ko"));
    [["#duel-a", state.duelA], ["#duel-b", state.duelB]].forEach(([sel, val]) => {
      const el = $(sel);
      el.innerHTML = names.map((n) => `<option value="${esc(n)}" ${n === val ? "selected" : ""}>${esc(n)}</option>`).join("");
    });
    $("#duel-a").addEventListener("change", (e) => { state.duelA = e.target.value; renderDuel(); updateUrl(); });
    $("#duel-b").addEventListener("change", (e) => { state.duelB = e.target.value; renderDuel(); updateUrl(); });
    $("#duel-swap").addEventListener("click", () => {
      const t = state.duelA; state.duelA = state.duelB; state.duelB = t;
      $("#duel-a").value = state.duelA; $("#duel-b").value = state.duelB;
      renderDuel(); updateUrl();
    });
  }

  /* ───────────────────────── 05 출처·방법 ───────────────────────── */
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

  /* ───────────────────────── DRAWER ───────────────────────── */
  function rankClass(n) { return n <= 5 ? "good" : n >= 20 ? "bad" : ""; }

  function sparkline(g) {
    const h = (g.history || []).filter((x) => x.rank != null);
    if (h.length < 2) return "";
    const max = Math.max(...h.map((x) => x.rank));
    const cols = g.history.map((x) => {
      if (x.rank == null) return `<div class="sp-col"><span class="sp-bar" style="height:2%"></span><span class="sp-rank">–</span></div>`;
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
    const mode = state.mode === "ai" ? "parent" : state.mode;
    const p = d.personas[mode];
    const res = personaResult(mode, guName);
    const ch = res.change;
    const chTxt = ch > 0 ? `▲ ${ch}계단 상승` : ch < 0 ? `▼ ${-ch}계단 하락` : "변동 없음";
    const allP = PERSONA_ORDER.map((pid) => {
      const pr = personaResult(pid, guName);
      const pp = d.personas[pid];
      return `<span class="chip">${esc(pp.short)} ${pr.rank}위</span>`;
    }).join("");

    const metrics = [
      { rank: "집값·전세", rk: r.price.cheapRank, rkTxt: `서울 ${r.price.cheapRank}위(저렴)`, val: `${r.price.saleEok.toFixed(1)}<small>억 · 평균 매매</small>`, sub: `3.3㎡당 ${nf(r.price.perPyeong)}만원 · 전세 ${r.price.jeonseEok.toFixed(1)}억 (전세가율 ${r.price.jeonseRatio}%)`, src: "국토교통부 실거래가 2026.11" },
      { rank: "치안", rk: r.safety.rank, rkTxt: `서울 ${r.safety.rank}위(적을수록 안전)`, val: `${nf(r.safety.crimePer100k)}<small>건 / 10만명</small>`, sub: `동네스코어 전국 치안 점수 ${r.safety.nationalScore}점`, src: "경찰청 범죄통계 2024" },
      { rank: "학군", rk: r.school.rank, rkTxt: `서울 ${r.school.rank}위`, val: `${nf(r.school.academies)}<small>곳 · 사설학원</small>`, sub: `교습소 제외, 학원법 등록 학원 기준`, src: "서울교육통계연보 2025" },
      { rank: "교통", rk: r.transit.rank, rkTxt: `서울 ${r.transit.rank}위`, val: `${r.transit.stations}<small>개 · 지하철역</small>`, sub: `서울교통공사 관리 289개 역 기준`, src: "서울교통공사 2025.08" },
    ];
    const cards = metrics.map((m) => `
      <div class="metric-card">
        <div class="mc-top"><h4>${m.rank}</h4><span class="mc-rank ${rankClass(m.rk)}">${m.rkTxt}</span></div>
        <div class="mc-val">${m.val}</div>
        <div class="mc-sub">${m.sub}</div>
        <div class="mc-src">${m.src}</div>
      </div>`).join("");

    // AI 모델별 언급
    const mm = modelMentions(g);
    const maxM = Math.max(1, ...Object.values(mm));
    const bars = d.modelPanel.map((m) => `<div class="model-bar"><span>${esc(MODEL_SHORT[m.modelId] || m.name)}</span><span class="mb"><i style="width:${((mm[m.modelId] || 0) / maxM * 100).toFixed(0)}%"></i></span><b>${mm[m.modelId] || 0}</b></div>`).join("");

    // 질문별 언급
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

    // 한 줄 판정
    const strength = metrics.slice().sort((a, b) => a.rk - b.rk)[0];
    const weakness = metrics.slice().sort((a, b) => b.rk - a.rk)[0];
    let verdict;
    if (res.rank <= 3) verdict = `${p.short} 기준 <b>서울 ${res.rank}위</b>. ${strength.rank}이 ${strength.rk}위로 강점이고, 약점은 ${weakness.rank}(${weakness.rk}위)입니다.`;
    else if (ch <= -8) verdict = `AI 서울 ${g.aiSeoulRank}위였지만 ${p.short} 기준 <b>${res.rank}위</b>로 밀립니다. ${weakness.rank}이 ${weakness.rk}위로 발목을 잡습니다.`;
    else if (ch >= 8) verdict = `AI 서울 ${g.aiSeoulRank}위에 머문 숨은 알짜. ${p.short} 기준 <b>${res.rank}위</b>로 ${ch}계단 올라섭니다. ${strength.rank} ${strength.rk}위가 이유입니다.`;
    else verdict = `${p.short} 기준 <b>서울 ${res.rank}위</b> (AI 서울 ${g.aiSeoulRank}위 대비 ${chTxt}). 강점은 ${strength.rank} ${strength.rk}위, 약점은 ${weakness.rank} ${weakness.rk}위입니다.`;

    $("#drawer-body").innerHTML = `
      <div class="dr-head">
        <p class="dr-kicker">동네 현실 성적표 · 2026-12-27 에디션</p>
        <h2 id="drawer-title">${esc(guName)}</h2>
        <p class="dr-ai-line">AI 추천: GenRank 전국 <b>${g.genrank.rank}위</b> (서울 ${g.aiSeoulRank}위) · 점수 ${g.genrank.score} · 전주 ${g.genrank.previousRank}위 · <a href="${esc(g.genrank.url)}" target="_blank" rel="noopener">GenRank에서 보기 ↗</a></p>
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
        <h3>AI 추천 8주 순위 추이 <small>GenRank 전국 473개 지역 중</small></h3>
        ${sparkline(g) || '<p class="dr-foot">8주 추이 자료가 없습니다.</p>'}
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

  function openDrawer(guName) {
    state.drawer = guName;
    renderDrawer(guName);
    const drawer = $("#drawer"), bd = $("#drawer-backdrop");
    drawer.hidden = false; bd.hidden = false;
    requestAnimationFrame(() => { drawer.classList.add("is-open"); bd.classList.add("is-open"); });
    document.body.style.overflow = "hidden";
    $("#drawer-close").focus({ preventScroll: true });
  }

  function closeDrawer() {
    state.drawer = null;
    const drawer = $("#drawer"), bd = $("#drawer-backdrop");
    drawer.classList.remove("is-open"); bd.classList.remove("is-open");
    document.body.style.overflow = "";
    setTimeout(() => { if (!state.drawer) { drawer.hidden = true; bd.hidden = true; } }, 300);
  }

  /* ───────────────────────── 공유 ───────────────────────── */
  function shareUrl() {
    const base = location.origin + location.pathname;
    const params = new URLSearchParams();
    if (state.mode !== "ai") params.set("mode", state.mode);
    if (state.duelA !== "관악구" || state.duelB !== "강동구") { params.set("a", state.duelA); params.set("b", state.duelB); }
    const q = params.toString();
    return base + (q ? "?" + q : "") + "#explorer";
  }

  function shareText() {
    const d = state.data;
    const isAi = state.mode === "ai";
    const lines = [];
    if (isAi) {
      lines.push("[AI가 밀어준 동네, 진짜 살 만할까?]");
      lines.push("GenRank.com 동네 및 주거 지역 — AI 6곳이 뽑은 서울 TOP 5");
      d.aiSeoulOrder.slice(0, 5).forEach((g, i) => lines.push(`${i + 1}. ${g} (전국 ${guData(g).genrank.rank}위 · ${guData(g).genrank.score}점)`));
      lines.push("→ 조건을 고르면 순위가 뒤집힙니다. AI 1위 관악구는 학부모 기준 19위!");
    } else {
      const p = d.personas[state.mode];
      lines.push(`[AI가 밀어준 동네, 진짜 살 만할까?]`);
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
    const mode = state.mode === "ai" ? "parent" : state.mode;
    const p = d.personas[mode];
    const W = 1080, H = 1350;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const x = c.getContext("2d");
    const F = '"Pretendard Variable", Pretendard, "Noto Sans KR", sans-serif';

    x.fillStyle = "#f3efe6"; x.fillRect(0, 0, W, H);
    // header band
    x.fillStyle = "#0f2136"; x.fillRect(0, 0, W, 156);
    x.fillStyle = "#d4452a"; x.fillRect(0, 156, W, 6);
    x.fillStyle = "#fff8ea"; x.font = `800 40px ${F}`; x.fillText("동네 현실 판독기", 64, 82);
    x.fillStyle = "#9fb1c5"; x.font = `600 24px ${F}`;
    x.fillText(`GENRANK.COM · 동네 및 주거 지역 · ${d.meta.genrank.weekStart} 에디션 · 방법론 v${d.meta.genrank.methodologyVersion}`, 64, 122);

    // title
    x.fillStyle = "#0f2136"; x.font = `800 88px ${F}`; x.fillText("AI가 밀어준 동네,", 64, 300);
    x.fillStyle = "#d4452a"; x.font = `800 88px ${F}`; x.fillText("진짜 살 만할까?", 64, 404);

    // persona pill
    x.fillStyle = "#0f2136"; roundRect(x, 64, 448, 640, 64, 32); x.fill();
    x.fillStyle = "#fff8ea"; x.font = `800 30px ${F}`; x.fillText(`기준: ${p.label}`, 96, 490);
    x.fillStyle = "#9fb1c5"; x.font = `600 22px ${F}`; x.fillText(p.desc, 64, 556);

    // columns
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

    // insight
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

  /* ───────────────────────── URL 동기화 ───────────────────────── */
  function updateUrl() {
    const params = new URLSearchParams();
    if (state.mode !== "ai") params.set("mode", state.mode);
    if (state.duelA !== "관악구" || state.duelB !== "강동구") { params.set("a", state.duelA); params.set("b", state.duelB); }
    const q = params.toString();
    history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash);
  }

  function readUrl() {
    const params = new URLSearchParams(location.search);
    const m = params.get("mode");
    if (m && (m === "ai" || state.data.personas[m])) state.mode = m;
    const a = params.get("a"), b = params.get("b");
    if (a && state.data.gu[a]) state.duelA = a;
    if (b && state.data.gu[b]) state.duelB = b;
  }

  /* ───────────────────────── 이벤트 바인딩 ───────────────────────── */
  function bind() {
    $("#rank-list").addEventListener("click", (e) => {
      const row = e.target.closest(".rank-row");
      if (row) openDrawer(row.dataset.gu);
    });
    $("#rank-list").addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const row = e.target.closest(".rank-row");
      if (row) { e.preventDefault(); openDrawer(row.dataset.gu); }
    });
    $("#rank-more").addEventListener("click", () => {
      state.showAll = !state.showAll;
      renderRanking({ animate: false });
    });

    $("#score-tbody").addEventListener("click", (e) => {
      const tr = e.target.closest("tr");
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

    $("#drawer-close").addEventListener("click", closeDrawer);
    $("#drawer-backdrop").addEventListener("click", closeDrawer);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && state.drawer) closeDrawer(); });

    $("#hero-share").addEventListener("click", () => downloadShareCard());
  }

  /* ───────────────────────── BOOT ───────────────────────── */
  async function boot() {
    const res = await fetch("data/data.json");
    if (!res.ok) throw new Error("data.json load failed: " + res.status);
    state.data = await res.json();
    readUrl();
    fillMeta();
    renderPersonaBar();
    renderSummary();
    renderMatrix();
    renderPicks();
    renderQuestions();
    renderScoreTable();
    renderSources();
    fillDuelSelects();
    bind();
    // 초기 모드 반영
    $$("#persona-bar .persona-btn").forEach((b) => {
      const on = b.dataset.mode === state.mode;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    renderRanking({ animate: false });
    renderDuel();
    document.documentElement.dataset.ready = "1";
  }

  boot().catch((err) => {
    console.error(err);
    document.body.insertAdjacentHTML("afterbegin", '<p style="padding:20px;background:#fbe6df;color:#8a2c18;font-weight:700">데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>');
  });
})();
