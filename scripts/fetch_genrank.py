#!/usr/bin/env python3
"""
GenRank.com API v2 수집 스크립트 (동네 및 주거 지역 = places-realestate 중심)

- API 키는 환경변수 GENRANK_API_KEY 에서만 읽는다. (코드/저장소/프론트엔드에 절대 기록하지 않음)
- 응답은 app/.cache/raw/ 에만 저장하고(.gitignore), 프론트엔드가 쓰는 공개 데이터는
  build_data.py 가 별도로 app/data/*.json 으로 정제한다.
- 재실행 시 이미 받은 파일은 건너뛴다(쿼터 절약). --force 로 다시 받는다.

사용:
  python3 scripts/fetch_genrank.py            # 기본 대상 전부
  python3 scripts/fetch_genrank.py rankings   # 특정 대상만
  python3 scripts/fetch_genrank.py --list
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

BASE = "https://www.genrank.com/api/v2"
HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(HERE)
CACHE = os.path.join(APP, ".cache", "raw")
os.makedirs(CACHE, exist_ok=True)

# 수집 대상: (로컬 파일명, API 경로)
# - rankings: 동네·주거 지역 전체 순위(상위 100)
# - matrix: 상위 30개 동네의 AI 모델(6개 surface)별 언급/시도 횟수 (4주 창)
# - questions: 카테고리 질문 목록
# - q_<slug>: 질문별 6개 AI 모델의 실제 응답 텍스트·언급 엔티티·인용 출처
# - regions: 지역 인덱스(서울 자치구 단위 질문 존재 여부 확인)
# - history: 상위 20개 동네 최근 8주 순위 추이
# - citations: AI 응답이 인용한 출처 도메인
# - category: 카테고리 상세
TARGETS = [
    ("rankings_top100", "/categories/places-realestate/rankings?language=ko&limit=100"),
    ("matrix_top30", "/categories/places-realestate/matrix?language=ko&limit=30"),
    ("questions", "/categories/places-realestate/questions?language=ko&limit=50"),
    ("q_neighborhoods-live-ko", "/questions/neighborhoods-live-ko/results?language=ko"),
    ("q_places-live-families-ko", "/questions/places-live-families-ko/results?language=ko"),
    ("q_areas-offer-value-homebuyers-ko", "/questions/areas-offer-value-homebuyers-ko/results?language=ko"),
    ("q_realestate-best-general", "/questions/realestate-best-general/results?language=ko"),
    ("q_realestate-best-general-2", "/questions/realestate-best-general-2/results?language=ko"),
    ("q_realestate-best-general-3", "/questions/realestate-best-general-3/results?language=ko"),
    ("regions", "/regions?language=ko"),
    ("history_top20", "/categories/places-realestate/history?language=ko&top=20&weeks=8"),
    ("citations", "/categories/places-realestate/citations?language=ko&limit=20&urls=3"),
    ("category", "/categories/places-realestate?language=ko"),
    # 생활 연계 카테고리(주거지 선택에 참고) — 국단위 카테고리 순위
    ("cafes_rankings", "/categories/places-cafes/rankings?language=ko&limit=10"),
    ("study_cafes_rankings", "/categories/places-study-cafes/rankings?language=ko&limit=10"),
]


def call(path):
    key = os.environ.get("GENRANK_API_KEY")
    if not key:
        raise SystemExit("GENRANK_API_KEY environment variable is not set (Vault secret).")
    req = urllib.request.Request(
        BASE + path,
        headers={
            "Authorization": "Bearer " + key,
            "Accept": "application/json",
            "User-Agent": "genrank-neighborhood-app/1.0 (data snapshot)",
        },
    )
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                info = {
                    "remaining_day": r.headers.get("X-Quota-Remaining"),
                    "remaining_month": r.headers.get("X-Quota-Month-Remaining"),
                    "remaining_minute": r.headers.get("X-RateLimit-Remaining"),
                }
                return json.loads(r.read().decode("utf-8")), info
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")[:300]
            if e.code in (429, 503):
                wait = int(e.headers.get("Retry-After") or 15) + 1
                print(f"  {e.code} on {path}, sleeping {wait}s", flush=True)
                time.sleep(min(wait, 90))
                continue
            raise RuntimeError(f"HTTP {e.code} {path}: {body}")
    raise RuntimeError("gave up " + path)


def fetch_rankings_all(force=False):
    """전체 순위(473개 지역)를 limit=100 페이지로 나눠 받아 rankings_all.json 하나로 병합한다.
    build_data.py 가 서울 25개 구의 전국 순위·전주 순위를 읽는 원본이다."""
    fp = os.path.join(CACHE, "rankings_all.json")
    if os.path.exists(fp) and os.path.getsize(fp) > 100 and not force:
        print("skip rankings_all")
        return
    rows, offset, total = [], 0, None
    while True:
        data, info = call(f"/categories/places-realestate/rankings?language=ko&limit=100&offset={offset}")
        batch = data.get("rankings") or []
        total = int(data.get("total") or 0)
        rows.extend(batch)
        offset += len(batch)
        print(f"  rankings_all offset {offset}/{total} quota_day={info.get('remaining_day')}", flush=True)
        if not batch or offset >= total:
            break
        time.sleep(2.1)
    if len(rows) < total:
        raise RuntimeError(f"rankings_all: got {len(rows)} of {total}")
    with open(fp, "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False)
    print("ok rankings_all", len(rows), "rows")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    force = "--force" in sys.argv
    if "--list" in sys.argv:
        for name, path in TARGETS:
            print(name, path)
        print("rankings_all", "/categories/places-realestate/rankings?language=ko&limit=100&offset=0..N (전체 페이지 병합)")
        return
    if not args or "rankings_all" in args:
        fetch_rankings_all(force)
    picked = [t for t in TARGETS if (not args or t[0] in args) and t[0] != "rankings_all"]
    new = 0
    for name, path in picked:
        fp = os.path.join(CACHE, name + ".json")
        if os.path.exists(fp) and os.path.getsize(fp) > 100 and not force:
            print("skip", name)
            continue
        data, info = call(path)
        with open(fp, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False)
        new += 1
        print("ok", name, json.dumps(info, ensure_ascii=False), flush=True)
        time.sleep(2.1)
    print("new requests:", new)


if __name__ == "__main__":
    main()
