#!/usr/bin/env python3
"""
GenRank 원본(캐시) + 공공 통계(검증 완료 값) → 프론트엔드용 data.json 생성.

- 입력: app/.cache/raw/*.json  (fetch_genrank.py 로 수집한 GenRank API v2 응답)
- 출력: app/data/data.json    (API 키·원문 응답 텍스트 없이, 화면에 필요한 수치만)
- 공공 통계는 아래 REALITY 에 출처·기준일과 함께 명시한다. 값은 모두 원문에서 확인한 수치다.
"""
import json
import os
import re
from datetime import datetime, timezone, timedelta

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
RAW = os.path.join(APP, ".cache", "raw")
OUT = os.path.join(APP, "data", "data.json")

KST = timezone(timedelta(hours=9))

SEOUL_GU = [
    "강남구", "강동구", "강북구", "강서구", "관악구", "광진구", "구로구", "금천구",
    "노원구", "도봉구", "동대문구", "동작구", "마포구", "서대문구", "서초구", "성동구",
    "성북구", "송파구", "양천구", "영등포구", "용산구", "은평구", "종로구", "중구", "중랑구",
]

# GenRank 엔티티 이름 매핑 (서울 자치구 25개)
GENRANK_NAME = {g: g for g in SEOUL_GU}
GENRANK_NAME["중구"] = "중구 (서울)"

# ─────────────────────────────────────────────────────────────────────────────
# 현실 통계 (공개 출처에서 확인한 값만. 지어낸 값 없음)
# ─────────────────────────────────────────────────────────────────────────────
# 1) 집값·전세: 국토교통부 실거래가 공개시스템, 계약일 2026년 11월(확정 신고분, 해제 거래 제외)
#    실거래가Pro 「2026년 11월 서울·경기 아파트 실거래 구별 리포트」(집계일 2026-12-30) 표에서 전사
#    단위: 평균 매매가/전세 평균 = 억원(소수 1자리, 원문 반올림 값), 3.3㎡당 = 만원
PRICE = {
    # gu: (avg sale 억, per pyeong 만원, jeonse avg 억)
    "강남구": (29.3, 11780, 10.7), "강동구": (11.8, 5940, 7.3), "강북구": (7.4, 3728, 4.8),
    "강서구": (9.9, 5008, 4.9), "관악구": (8.6, 4044, 5.4), "광진구": (14.6, 6591, 7.9),
    "구로구": (8.1, 3973, 4.6), "금천구": (6.7, 3217, 4.7), "노원구": (7.4, 4034, 3.9),
    "도봉구": (5.8, 2983, 3.8), "동대문구": (10.8, 4927, 5.8), "동작구": (15.3, 6775, 6.9),
    "마포구": (15.5, 7032, 7.3), "서대문구": (10.9, 4939, 6.2), "서초구": (24.2, 9860, 11.1),
    "성동구": (12.0, 7376, 7.8), "성북구": (9.1, 4698, 6.0), "송파구": (21.3, 9406, 8.4),
    "양천구": (13.2, 5756, 6.8), "영등포구": (13.4, 6079, 7.0), "용산구": (26.4, 8788, 8.8),
    "은평구": (8.6, 3979, 5.1), "종로구": (13.5, 5369, 6.9), "중구": (12.6, 6308, 6.5),
    "중랑구": (6.8, 3457, 4.3),
}

# 2) 치안: 경찰청 「범죄 발생 지역별 통계」(2024년) ÷ 행정안전부 주민등록인구(2025년 12월) = 인구 10만 명당 범죄 건수
#    전체 범죄(강력·절도·폭력·지능·풍속·마약 등) 합산 기준.
#    수치는 동네스코어 「서울 치안 순위」(2026-10-04 갱신) 표에서 전사.
CRIME_PER_100K = {
    "강남구": 5699, "강동구": 2257, "강북구": 3090, "강서구": 2742, "관악구": 3463,
    "광진구": 2960, "구로구": 3055, "금천구": 4015, "노원구": 2069, "도봉구": 2119,
    "동대문구": 3124, "동작구": 2424, "마포구": 3772, "서대문구": 2483, "서초구": 4159,
    "성동구": 3204, "성북구": 2167, "송파구": 2848, "양천구": 2322, "영등포구": 4165,
    "용산구": 5318, "은평구": 2353, "종로구": 7308, "중구": 8420, "중랑구": 2851,
}
# 동네스코어 치안 점수(전국 229개 시군구 상대 0~100) — 참고용
SAFETY_SCORE_NATIONAL = {
    "강남구": 0, "강동구": 84, "강북구": 44, "강서구": 59, "관악구": 29, "광진구": 50,
    "구로구": 46, "금천구": 10, "노원구": 96, "도봉구": 93, "동대문구": 43, "동작구": 75,
    "마포구": 18, "서대문구": 72, "서초구": 6, "성동구": 39, "성북구": 90, "송파구": 55,
    "양천구": 81, "영등포구": 6, "용산구": 0, "은평구": 79, "종로구": 0, "중구": 0, "중랑구": 54,
}

# 3) 학군: 서울특별시교육청 「서울교육통계연보 2025」 사설학원 수(학원법 등록 학원, 교습소 제외)
#    서울 열린데이터광장 게시 자료. 서울 총계 15,886곳. (2025년 기준)
ACADEMY = {
    "강남구": 2921, "강동구": 750, "강북구": 209, "강서구": 813, "관악구": 460,
    "광진구": 428, "구로구": 464, "금천구": 237, "노원구": 740, "도봉구": 293,
    "동대문구": 438, "동작구": 518, "마포구": 818, "서대문구": 413, "서초구": 1387,
    "성동구": 304, "성북구": 478, "송파구": 1154, "양천구": 1166, "영등포구": 526,
    "용산구": 143, "은평구": 590, "종로구": 218, "중구": 110, "중랑구": 308,
}

# 4) 교통: 서울교통공사 「자치구별 지하철역 정보」(서울 열린데이터광장 OA-22493, 2025-08-04 파일)
#    서울교통공사 관리 289개 역 기준(1~8호선 등). 역은 환승 노선별로 각각 1건씩 집계됨.
STATIONS = {
    "강남구": 21, "강동구": 15, "강북구": 3, "강서구": 9, "관악구": 4, "광진구": 11,
    "구로구": 7, "금천구": 1, "노원구": 13, "도봉구": 3, "동대문구": 6, "동작구": 12,
    "마포구": 16, "서대문구": 5, "서초구": 12, "성동구": 14, "성북구": 9, "송파구": 28,
    "양천구": 5, "영등포구": 11, "용산구": 10, "은평구": 13, "종로구": 15, "중구": 23,
    "중랑구": 8,
}

SOURCES = {
    "price": {
        "name": "국토교통부 실거래가 공개시스템 (아파트 매매·전월세 신고)",
        "detail": "실거래가Pro 「2026년 11월 서울·경기 아파트 실거래 구별 리포트」 집계표 (집계일 2026-12-30)",
        "asOf": "계약일 2026년 11월 (확정 신고분, 해제 거래 제외)",
        "url": "https://silgorae.com/reports/monthly/2026-11/",
        "note": "평균 매매가·전세 평균은 그 달 거래의 산술평균(원문 억 단위 반올림), 3.3㎡당은 거래별 전용면적당 가격 평균입니다. 전세는 월세 0원 순수 전세 기준이며, 전세가율은 전세 평균÷매매 평균(원문 반올림 값 기준)으로 이 앱에서 계산했습니다.",
    },
    "safety": {
        "name": "경찰청 범죄 발생 지역별 통계 (2024년) · 행정안전부 주민등록인구 (2025년 12월)",
        "detail": "동네스코어 「서울 치안 순위」 (2026-10-04 갱신) — 인구 10만 명당 범죄 건수",
        "asOf": "범죄 2024년 / 인구 2025년 12월",
        "url": "https://dongnescore.com/ranking/safety/seoul/",
        "note": "전체 범죄(강력·절도·폭력·지능·풍속·마약 등) 발생 건수를 주민등록인구로 나눈 값입니다. 유동인구가 많은 도심·상업지역은 거주 인구 대비 건수가 높게 나오므로 해석에 주의하세요.",
    },
    "school": {
        "name": "서울특별시교육청 서울교육통계연보 2025 (사설학원 수)",
        "detail": "서울 열린데이터광장 게시 '학생 1만명당 사설학원수' 원자료의 자치구별 학원 수 (서울 합계 15,886곳)",
        "asOf": "2025년",
        "url": "https://bokduckbbang.com/rank/2025-seoul-gu-academy-per-student/",
        "note": "학원법에 따라 등록된 학원 수(교습소 제외)입니다. 학원 수는 학군의 대리 지표일 뿐 대입 실적·학교 품질 자체가 아닙니다.",
    },
    "transit": {
        "name": "서울교통공사 자치구별 지하철역 정보 (서울 열린데이터광장 OA-22493)",
        "detail": "서울교통공사 관리 289개 역 기준, 자치구별 역개수 (2025-08-04 파일)",
        "asOf": "2025년 8월 기준 자료",
        "url": "https://data.seoul.go.kr/dataList/OA-22493/S/1/datasetView.do",
        "note": "서울교통공사가 관리하는 역(1~8호선 등) 기준이며, 코레일 구간·일부 민자 노선 역은 빠져 있습니다. 환승역은 노선별로 각각 1건씩 집계되었습니다.",
    },
    "genrank": {
        "name": "GenRank.com API v2 — 동네 및 주거 지역(places-realestate)",
        "detail": "AI 서비스 6곳(GPT-6 Luna, 네이버 AI 브리핑, Claude Haiku 5.5, Gemini 3.5 Flash-Lite, 구글 AI 개요, 네이버 AI 탭) 응답 분석",
        "asOf": "에디션 {week} — 방법론 v{method}".format(week="__WEEK__", method="__METHOD__"),
        "url": "https://www.genrank.com/ko-kr/c/places-realestate",
    },
}


def load(name):
    with open(os.path.join(RAW, name + ".json"), encoding="utf-8") as f:
        return json.load(f)


def percentile_rank(values, higher_is_better):
    """값 리스트 → 1위부터 25위 순위 dict (동점은 같은 순위, 다음 순위 건너뜀)."""
    items = sorted(values.items(), key=lambda kv: (-kv[1] if higher_is_better else kv[1]))
    ranks = {}
    prev_val = None
    prev_rank = 0
    for i, (k, v) in enumerate(items, 1):
        if prev_val is not None and v == prev_val:
            ranks[k] = prev_rank
        else:
            ranks[k] = i
            prev_rank = i
        prev_val = v
    return ranks


def main():
    rankings_all = load("rankings_all")
    matrix = load("matrix_top30")
    history = load("history_top20")
    citations = load("citations")
    questions_raw = load("questions")
    cat = load("category")["category"]
    meta = load("rankings_top100")["meta"]

    rank_by_name = {r["name"]: r for r in rankings_all}
    ent_by_name = {r["name"]: r for r in rankings_all}

    # 서울 25개 구 기본 정보
    gu = {}
    for g in SEOUL_GU:
        r = ent_by_name[GENRANK_NAME[g]]
        gu[g] = {
            "name": g,
            "slug": r["slug"],
            "id": r["id"],
            "genrank": {
                "rank": r["rank"],
                "score": round(r["score"], 2),
                "previousRank": r["previous_rank"],
                "delta": (r["previous_rank"] - r["rank"]) if r["previous_rank"] else None,
                "url": "https://www.genrank.com/ko-kr/e/" + r["slug"].replace(" ", "%20"),
            },
            "history": [],
            "matrix": None,
        }

    # 8주 순위 추이
    pts = {}
    for p in history.get("points", []):
        pts.setdefault(p.get("entity_id"), {})[p["week_start"]] = p.get("rank")
    weeks = [w["week_start"] for w in history["weeks"]]
    for g in SEOUL_GU:
        pm = pts.get(gu[g]["id"], {})
        gu[g]["history"] = [{"week": w, "rank": pm.get(w)} for w in weeks]

    # 4주 창 모델별 언급 수 (상위 30개만 제공됨)
    surfaces = [{"modelId": s["model_id"], "name": s["name"], "weight": s["weight"]} for s in matrix["surfaces"]]
    for row in matrix["rows"]:
        for g in SEOUL_GU:
            if row["name"] == GENRANK_NAME[g]:
                gu[g]["matrix"] = {
                    "mentions": row["total"]["mentions"],
                    "trials": row["total"]["trials"],
                    "cells": {c["model_id"]: c["mentions"] for c in row["cells"]},
                }

    # 질문별·모델별 언급/평균순위 (cells_4w)
    qmeta = []
    for q in questions_raw["questions"]:
        slug = q["slug"]
        qmeta.append({
            "slug": slug,
            "text": q["text"],
            "score": q["rank"]["score"] if q.get("rank") else None,
            "url": "https://www.genrank.com/ko-kr/q/" + slug,
        })
    qmeta.sort(key=lambda x: -(x["score"] or 0))

    gu_cells = {g: {} for g in SEOUL_GU}  # g -> slug -> {modelId: {mentions, meanRank, trials}}
    model_picks = {}  # slug -> {modelId: [{name, rank}]}
    q_entities_rank = {}
    for qm in qmeta:
        slug = qm["slug"]
        d = load("q_" + slug)
        id_to_gu = {}
        for g in SEOUL_GU:
            id_to_gu[gu[g]["id"]] = g
        # per-model cells
        agg = {}
        for c in d["cells_4w"]["cells"]:
            g = id_to_gu.get(c["entity_id"])
            if not g:
                continue
            agg.setdefault(g, {}).setdefault(c["model_id"], {"mentions": 0, "trials": 0, "meanRank": None})
            a = agg[g][c["model_id"]]
            a["mentions"] += c["mentions"]
            a["trials"] += c["trials"]
            if c.get("mean_rank") is not None:
                a["meanRank"] = c["mean_rank"]
        for g, v in agg.items():
            gu_cells[g][slug] = v
        # per-model answer picks (latest week response entities)
        picks = {}
        for resp in d["responses"]:
            mid = resp["model_id"]
            ents = resp.get("entities") or []
            picks[mid] = [{"name": e["name"], "rank": e.get("rank")} for e in ents[:10]]
        model_picks[slug] = picks
        # question top entities (aggregate mentions)
        tot = {}
        for c in d["cells_4w"]["cells"]:
            ent = next((e for e in d["entities"] if e["id"] == c["entity_id"]), None)
            if not ent:
                continue
            t = tot.setdefault(c["entity_id"], {"name": ent["name"], "slug": ent["slug"], "mentions": 0, "models": set()})
            t["mentions"] += c["mentions"]
            if c["mentions"]:
                t["models"].add(c["model_id"])
        top = sorted(tot.values(), key=lambda x: -x["mentions"])[:8]
        q_entities_rank[slug] = [
            {"name": t["name"], "slug": t["slug"], "mentions": t["mentions"], "models": len(t["models"])} for t in top
        ]

    for g in SEOUL_GU:
        gu[g]["questionCells"] = gu_cells[g]

    # ── 현실 지표 계산 ──────────────────────────────────────────────
    price_per_pyeong = {g: PRICE[g][1] for g in SEOUL_GU}
    sale = {g: PRICE[g][0] for g in SEOUL_GU}
    jeonse = {g: PRICE[g][2] for g in SEOUL_GU}
    ratio = {g: round(PRICE[g][2] / PRICE[g][0] * 100, 1) for g in SEOUL_GU}

    rank_cheap = percentile_rank(price_per_pyeong, higher_is_better=False)  # 저렴할수록 상위(1)
    rank_jeonse_low = percentile_rank(jeonse, higher_is_better=False)
    rank_ratio = percentile_rank(ratio, higher_is_better=True)  # 전세가율 높을수록 갭 작음
    rank_safe = percentile_rank(CRIME_PER_100K, higher_is_better=False)
    rank_school = percentile_rank(ACADEMY, higher_is_better=True)
    rank_transit = percentile_rank(STATIONS, higher_is_better=True)

    def score_from_rank(rank):
        # 1위=100, 25위=0 선형
        return round((25 - rank) / 24 * 100, 1)

    for g in SEOUL_GU:
        gu[g]["reality"] = {
            "price": {
                "saleEok": sale[g],
                "perPyeong": price_per_pyeong[g],
                "jeonseEok": jeonse[g],
                "jeonseRatio": ratio[g],
                "cheapRank": rank_cheap[g],
                "jeonseRank": rank_jeonse_low[g],
                "ratioRank": rank_ratio[g],
            },
            "safety": {
                "crimePer100k": CRIME_PER_100K[g],
                "nationalScore": SAFETY_SCORE_NATIONAL[g],
                "rank": rank_safe[g],
            },
            "school": {"academies": ACADEMY[g], "rank": rank_school[g]},
            "transit": {"stations": STATIONS[g], "rank": rank_transit[g]},
        }

    # ── 페르소나별 현실 점수 ────────────────────────────────────────
    personas = {
        "parent": {
            "id": "parent", "label": "중·고등 학부모", "short": "학부모",
            "desc": "학군(학원가) 45% · 치안 25% · 교통 15% · 집값 부담 15%",
            "weights": {"school": 45, "safety": 25, "transit": 15, "price": 15},
            "basis": "학군은 사설학원 수, 치안은 인구 10만 명당 범죄 건수, 교통은 지하철역 수, 집값 부담은 3.3㎡당 매매가(낮을수록 좋음) 기준",
        },
        "worker": {
            "id": "worker", "label": "직장인 1인", "short": "직장인",
            "desc": "교통 45% · 전세 부담 25% · 치안 15% · 학원가 15%",
            "weights": {"transit": 45, "jeonse": 25, "safety": 15, "school": 15},
            "basis": "교통은 지하철역 수, 전세 부담은 순수 전세 평균가(낮을수록 좋음), 치안은 인구 10만 명당 범죄 건수, 학원가는 사설학원 수 기준",
        },
        "value": {
            "id": "value", "label": "전세·가성비", "short": "전세·가성비",
            "desc": "집값 부담 40% · 전세 부담 30% · 전세가율 15% · 교통 15%",
            "weights": {"price": 40, "jeonse": 30, "ratio": 15, "transit": 15},
            "basis": "집값 부담은 3.3㎡당 매매가, 전세 부담은 순수 전세 평균가(낮을수록 좋음), 전세가율은 전세÷매매(높을수록 갭이 작음), 교통은 지하철역 수 기준",
        },
        "safety": {
            "id": "safety", "label": "치안·안심 최우선", "short": "치안",
            "desc": "치안 60% · 교통 15% · 집값 부담 15% · 학원가 10%",
            "weights": {"safety": 60, "transit": 15, "price": 15, "school": 10},
            "basis": "치안은 인구 10만 명당 범죄 건수(낮을수록 좋음), 교통은 지하철역 수, 집값 부담은 3.3㎡당 매매가, 학원가는 사설학원 수 기준",
        },
    }

    metric_scores = {}
    for g in SEOUL_GU:
        metric_scores[g] = {
            "price": score_from_rank(rank_cheap[g]),
            "jeonse": score_from_rank(rank_jeonse_low[g]),
            "ratio": score_from_rank(rank_ratio[g]),
            "safety": score_from_rank(rank_safe[g]),
            "school": score_from_rank(rank_school[g]),
            "transit": score_from_rank(rank_transit[g]),
        }

    # AI 서울 순위 (서울 25개 구 안에서의 GenRank 순위)
    ai_order = sorted(SEOUL_GU, key=lambda g: gu[g]["genrank"]["rank"])
    ai_rank_seoul = {g: i + 1 for i, g in enumerate(ai_order)}
    for g in SEOUL_GU:
        gu[g]["aiSeoulRank"] = ai_rank_seoul[g]

    for pid, p in personas.items():
        totals = {}
        for g in SEOUL_GU:
            s = sum(metric_scores[g][k] * w for k, w in p["weights"].items()) / 100
            totals[g] = round(s, 1)
        order = sorted(SEOUL_GU, key=lambda g: (-totals[g], gu[g]["genrank"]["rank"]))
        ranks = {g: i + 1 for i, g in enumerate(order)}
        p["results"] = [
            {
                "gu": g,
                "score": totals[g],
                "rank": ranks[g],
                "aiSeoulRank": ai_rank_seoul[g],
                "change": ai_rank_seoul[g] - ranks[g],
            }
            for g in order
        ]

    # AI 추천 이름(동 단위 포함) → 자치구 매핑 (GenRank 상위 100 중 서울 관련)
    dong_map = {
        "신림": "관악구", "봉천": "관악구", "낙성대": "관악구", "서울대입구": "관악구",
        "봉천동": "관악구", "신림동": "관악구", "남현동": "관악구",
        "사당동": "동작구", "노량진동": "동작구", "상도동": "동작구", "신대방동": "동작구", "보라매": "동작구",
        "응암동": "은평구", "불광동": "은평구", "녹번동": "은평구", "연신내": "은평구", "증산동": "은평구",
        "수유동": "강북구", "미아동": "강북구", "미아사거리": "강북구",
        "방학동": "도봉구", "창동": "도봉구", "쌍문동": "도봉구",
        "월계동": "노원구", "공릉동": "노원구", "하계동": "노원구", "중계동": "노원구",
        "면목동": "중랑구", "상봉동": "중랑구", "신내동": "중랑구",
        "답십리동": "동대문구", "전농동": "동대문구", "장안동": "동대문구",
        "길음동": "성북구", "종암동": "성북구", "돈암동": "성북구",
        "옥수동": "성동구", "금호동": "성동구", "응봉동": "성동구", "마장동": "성동구",
        "구의동": "광진구", "군자동": "광진구", "자양동": "광진구", "건대입구": "광진구",
        "천호동": "강동구", "길동": "강동구", "암사동": "강동구",
        "신월동": "양천구", "신정": "양천구", "\uc5fc\ucc3d\ub3d9": "강서구", "\ub4f1\ucd0c\ub3d9": "강서구",
        "여의도동": "영등포구", "영등포동": "영등포구", "신길동": "영등포구", "당산동": "영등포구",
        "창신동": "종로구", "혜화동": "종로구", "종로": "종로구",
        "\uc744\uc9c0\ub85c": "중구", "\uc2e0\ub2f9\ub3d9": "중구", "\uc2e0\ub2f9": "중구",
        "서울숲": "성동구", "\uc131\uc218": "성동구",
        "공덕": "마포구", "아현": "마포구", "망원": "마포구", "합정": "마포구",
        "마포구 서교동": "마포구", "마포": "마포구",
        "가양3동": "강서구", "화곡동": "강서구", "화곡": "강서구", "화곡1동": "강서구",
        "강서구 화곡1동": "강서구", "가양": "강서구", "마곡": "강서구", "발산": "강서구",
        "왕십리": "성동구", "성수동": "성동구",
        "목동": "양천구", "신정동": "양천구",
        "노량진": "동작구", "흑석동": "동작구", "사당동": "동작구",
        "구로디지털단지": "구로구",
        "송파2동": "송파구", "송파": "송파구", "잠실": "송파구",
        "고덕강일": "강동구", "고덕": "강동구", "상일": "강동구",
        "중구 신당5동": "중구", "서울 중구 명동": "중구", "명동": "중구",
        "문래": "영등포구", "여의도": "영등포구",
        "상계동": "노원구", "중계동": "노원구", "노원구 중계동": "노원구",
        "개포2동": "강남구", "강남": "강남구", "세곡지구": "강남구", "강남구 세곡지구": "강남구",
        "한남동": "용산구", "이태원동": "용산구", "용산": "용산구",
        "서래마을": "서초구", "서초": "서초구", "서초 내곡지구": "서초구",
        "행당동": "성동구", "응암동": "은평구", "불광동": "은평구",
        "군자": "광진구", "구의": "광진구", "등촌": "강서구",
        "송파구 송파1동": "송파구", "양천구 목동": "양천구", "강서구 가양3동": "강서구",
        "서울 강서구 가양3동": "강서구", "서울-강서구-가양3동": "강서구",
    }
    # 모델별·질문별 대표 픽 (응답 엔티티 원문 이름 유지 + 자치구 매핑)
    model_names = {
        "openai/gpt-6-luna": "GPT-6 Luna (ChatGPT)",
        "serpapi/naver-ai-overview": "네이버 AI 브리핑",
        "anthropic/claude-haiku-5.5": "Claude Haiku 5.5",
        "google/gemini-3.5-flash-lite": "Gemini 3.5 Flash-Lite",
        "serpapi/google-ai-overview": "구글 AI 개요",
        "serpapi/naver-ai-mode": "네이버 AI 탭",
    }
    model_panel = [
        {"modelId": s["modelId"], "name": model_names.get(s["modelId"], s["name"]), "weight": s["weight"]}
        for s in surfaces
    ]
    for slug, picks in model_picks.items():
        for mid, arr in picks.items():
            for it in arr:
                nm = it["name"]
                it["gu"] = dong_map.get(nm) or (nm if nm in SEOUL_GU else None)

    # AI 상위 100 중 서울 자치구/동 (서울 관련) — "AI가 밀어준 서울 동네"
    ai_top_seoul = []
    seen = set()
    for r in rankings_all[:150]:
        nm = r["name"]
        g = dong_map.get(nm) or (nm if nm in SEOUL_GU else None)
        if nm == "중구 (서울)":
            g = "중구"
        if not g:
            continue
        key = (nm, r["rank"])
        if key in seen:
            continue
        seen.add(key)
        ai_top_seoul.append({
            "name": nm, "rank": r["rank"], "score": round(r["score"], 1),
            "previousRank": r["previous_rank"], "gu": g,
            "isGu": nm == g or nm == "중구 (서울)",
            "slug": r["slug"],
            "url": "https://www.genrank.com/ko-kr/e/" + r["slug"].replace(" ", "%20"),
        })

    out = {
        "meta": {
            "title": "AI가 밀어준 동네, 진짜 살 만할까?",
            "builtAt": datetime.now(KST).strftime("%Y-%m-%d %H:%M KST"),
            "genrank": {
                "categoryKey": cat["key"],
                "categoryName": cat["name_ko"],
                "totalEntities": cat["brands"],
                "questions": cat["questions"],
                "weekStart": meta["week_start"],
                "previousWeek": load("rankings_top100").get("previous_week"),
                "methodologyVersion": meta["methodology_version"],
                "generatedAt": meta["generated_at"],
                "categoryUrl": "https://www.genrank.com/ko-kr/c/places-realestate",
                "matrixWindow": matrix["window"],
            },
            "counts": {"seoulGu": len(SEOUL_GU), "models": len(surfaces), "questions": len(qmeta)},
        },
        "sources": SOURCES,
        "modelPanel": model_panel,
        "questions": [
            dict(q, top=q_entities_rank.get(q["slug"], [])) for q in qmeta
        ],
        "modelPicks": model_picks,
        "aiTopSeoul": ai_top_seoul,
        "aiSeoulOrder": ai_order,
        "personas": personas,
        "metricScores": metric_scores,
        "gu": gu,
        "citations": {
            "week": citations["week_start"],
            "domains": [
                {"domain": d["domain"], "type": d["type"], "responses": d["responses"], "models": d["models"]}
                for d in citations["domains"][:12]
            ],
        },
    }

    # 주간 자동 갱신 때 에디션·방법론 표기가 최신 주로 바뀌도록 동적 치환
    _w = out["meta"]["genrank"]["weekStart"]; _m = out["meta"]["genrank"]["methodologyVersion"]
    out["sources"] = json.loads(json.dumps(out["sources"], ensure_ascii=False).replace("__WEEK__", _w).replace("__METHOD__", _m))

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print("wrote", OUT, os.path.getsize(OUT), "bytes")
    # 콘솔 요약
    print("\n[AI 서울 순위 vs 페르소나별 반전]")
    for pid, p in personas.items():
        print("\n#", p["label"])
        for r in p["results"][:8]:
            print(f"  {r['rank']:2d}. {r['gu']} (AI서울 {r['aiSeoulRank']}, Δ{r['change']:+d}) {r['score']}")


if __name__ == "__main__":
    main()
