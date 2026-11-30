# 서울 히스토리맵, 1919년 3월 그날의 발자취

OpenLayers와 OpenStreetMap 기반 3·1운동 인터랙티브 스토리맵.
1919년 서울 3·1운동의 배경, 시위 전개, 인물, 유산을 6개 섹션의 지도·타임라인 결합 스크롤 형식으로 시각화함.

- 웹페이지: https://march-first-storymap.vercel.app
- 사업 구분: 서울시 매력일자리 사업 – AI활용 공간정보구축사업
- 사료 출처: 서울역사편찬원 『1919년 3월 1일 그날을 걷다』

<br>

## Tech Stack

| 구분     | 기술                                                           |
| -------- | -------------------------------------------------------------- |
| Language | HTML, CSS, JavaScript (ES Modules)                             |
| Map      | OpenLayers 10.11.0, OpenStreetMap 타일                         |
| UI       | Swiper.js 11, Pretendard·Noto Serif KR·Playfair Display 웹폰트 |
| Data     | 로컬 GeoJSON (스마트서울맵 테마 데이터 11100550, 100173)       |
| CRS      | EPSG:4326 (데이터), EPSG:3857 (지도 표시)                      |
| Deploy   | Vercel                                                         |

<br>

## Architecture

```
[assets/data/*.geojson]          [사료 원문 (GeoJSON 미반영)]
          │                                  │
  js/data/geojsonLoader.js         js/data/history-data.js
  (fetch, 지오메트리 평탄화, 캐시)           │
          └────────────────┬─────────────────┘
                           ▼
               GeoJSON FeatureCollection
                           │
            ┌──────────────┴──────────────┐
       width > 768px                 width ≤ 768px
   pc-sections (OpenLayers)      mobile-sections (Swiper)
```

- 지도 데이터는 로컬 GeoJSON 파일 2종만 사용, 외부 지도 API 호출 없음
- GeoJSON 미반영 사료(섹션 1·6 일부)는 `history-data.js` 정적 데이터로 관리
- 파일별 1회 요청 후 Promise 캐시, PC·모바일 섹션이 동일 데이터 공유
- 768px 기준선 통과 리사이즈 시 페이지 재로드로 모듈 재초기화

<br>

## Core Features

### 1. GeoJSON 로드 및 정제

- `GeometryCollection` 단일 지오메트리를 `Point`·`LineString`으로 평탄화
- 지오메트리 누락 시 `COORD_X`·`COORD_Y` 기준 `Point` 생성
- `SUB_ID` 기준 분류: `1` 거점 / `3` 시위 장소 / `4` 중요 지점 / `5` 인물
- 섹션 2 거점·섹션 3 경로는 `CONTENTS_NAME` 기준 표시 순서 배열(`S2_STEP_NAMES`, `S3_ROUTE_NAMES`)로 매칭
- 인물 상세 정보는 `NAME_xx` 라벨 키워드로 대응 `VALUE_xx` 조회

```js
function flattenGeometry(feature) {
    const geometry = feature.geometry || {};
    if (geometry.type === "GeometryCollection") return geometry.geometries?.[0] || null;
    if (geometry.type) return geometry;
    const { COORD_X, COORD_Y } = feature.properties || {};
    if (!COORD_X || !COORD_Y) return null;
    return { type: "Point", coordinates: [parseFloat(COORD_X), parseFloat(COORD_Y)] };
}
```

### 2. 패럴렉스 스크롤링 (Scrollytelling)

- `IntersectionObserver`로 섹션·스텝 진입 감지
- 진입 스텝 기준 좌측 카드 내용, 마커 활성 상태, 경로선, 지도 시점 동시 갱신
- 섹션 진입 시 마커 순차 렌더링, `.reveal → .active` 클래스 전환 방식 등장 애니메이션 적용

```js
const observer = new IntersectionObserver(
    (entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) updateSection3(entry.target.getAttribute("data-feature-id"));
        });
    },
    { threshold: 0.5, rootMargin: "-20% 0px -20% 0px" },
);
document.querySelectorAll(".sc3-scroll-step").forEach((step) => observer.observe(step));
```

### 3. HTML 마커·팝업 (ol.Overlay)

- 마커·팝업을 `ol.Overlay` DOM 요소로 생성, CSS 애니메이션·클래스 상태 전환 유지
- `size`·`anchor` 옵션으로 마커 크기·기준점 지정
- 팝업 닫기 버튼, 지도 클릭 시 닫기 옵션 지원

### 4. 펄스(Pulse) 애니메이션

- 주요 거점 마커에 CSS `@keyframes` 기반 파동 효과 적용
- `scale(1 → 4)`, `opacity(1 → 0)` 2초 무한 반복

```css
@keyframes pulse-ring {
    0% {
        transform: translate(-50%, -50%) scale(1);
        opacity: 1;
    }
    100% {
        transform: translate(-50%, -50%) scale(4);
        opacity: 0;
    }
}
```

### 5. 시위 경로 애니메이션

- 활성 경로: 빨간 점선 + Canvas `lineDashOffset` 기반 dash 흐름 애니메이션
- 공용 `requestAnimationFrame` 루프에서 등록 벡터 레이어 매 프레임 재렌더링
- 비활성 경로: 반투명 처리, 출발·도착 라벨 마커 표시
- 섹션 2 거점 연결선: 2차 베지어 곡선 경로 생성 유틸(`generateCurvedPath`) 적용

```js
const { layer: routeLayer } = createVectorLayer(map, {
    style: (feature) => {
        if (feature.get("routeId") !== activeId) return INACTIVE_STYLE;
        activeStroke.setLineDashOffset(getDashOffset());
        return [TRAIL_STYLE, ACTIVE_STYLE];
    },
});
startDashAnimation(routeLayer);
```

### 6. 인물 검색

- 독립운동가 94명 지도 마커 + 하단 캐러셀
- 이름 검색 및 한글 초성 필터, 신분·사건개요·판결일·죄명 상세 팝업

### 7. 모바일 UI

- Swiper 풀스크린 카드, 세로형 타임라인
- 시위 경로 카드별 조작 비활성 정적 지도 (화면 진입 시 지연 생성)
- 인물 2열 그리드, 하단 시트·상세 모달

<br>

## Exception Handling & Correction Logic

| 항목             | 문제                                      | 적용 내용                                                              |
| ---------------- | ----------------------------------------- | ---------------------------------------------------------------------- |
| X·Y축 오프셋     | PC 좌측 고정 카드·범례가 지도 마커를 가림 | 목표 줌 해상도 × 픽셀 오프셋만큼 중심 좌표 이동 후 `view.animate`      |
| 기본도 흑백 처리 | 필터 적용 시 마커·경로까지 흑백 전환      | 타일 레이어 `className: "map-basemap"` 분리, 기본도 캔버스만 필터 적용 |
| 이미지 404       | 외부 이미지 누락 시 `onerror` 반복 호출   | `onerror`에서 img 제거·숨김, 인물 카드 이름 첫 글자 모노그램 대체      |
| Mixed Content    | HTTPS 페이지에서 HTTP 사료 이미지 차단    | HTTP 외부 이미지 프록시(weserv) 경유 호출                              |
| 데이터 로드 실패 | GeoJSON 요청 실패 시 섹션 렌더링 중단     | 빈 FeatureCollection 반환, 캐시 제거 후 재요청 허용                    |
| 지도 로드 지연   | 모바일 섹션 3 지도 타일 로드 전 빈 화면   | SVG 경로 그림 우선 표시, `rendercomplete` 이후 페이드아웃              |
| 섹션 초기화 오류 | 한 섹션 오류 시 이후 섹션 초기화 중단     | 섹션 단위 try/catch 및 Promise catch 격리                              |
| OSM 출처 표기    | OSM 타일 이용 약관상 출처 표기 필수       | 전체 지도 우측 하단 `ol.control.Attribution` 고정 표시                 |

```js
// X·Y축 오프셋
export function getOffsetCenter(map, lonLat, zoom, dx = 0, dy = 0) {
    const resolution = map.getView().getResolutionForZoom(zoom);
    const [x, y] = toMapCoord(lonLat);
    return [x + dx * resolution, y - dy * resolution];
}
```

<br>

## Directory Structure

```
MARCH-FIRST-STORYMAP/
├── assets/
│   ├── data/
│   │   ├── time-travel.geojson    # 3·1운동 시간여행 (거점·시위 장소·중요 지점·경로)
│   │   └── daily-life.geojson     # 3·1운동 생활 속 현장 (인물)
│   └── images/
│       ├── history/               # 사료 이미지
│       └── markers/               # 커스텀 마커 아이콘
├── css/
│   ├── mobile-sections/
│   │   ├── index-mobile.css       # 모바일 공통 스타일
│   │   └── mobile-section1~6.css  # 모바일 섹션별 스타일
│   ├── pc-sections/
│   │   └── section0~6.css         # PC 섹션별 스타일
│   ├── global.css                 # 공통 레이아웃·컴포넌트 스타일
│   ├── map.css                    # OpenLayers 기본도·출처 표기·마커·팝업 스타일
│   └── tokens.css                 # 디자인 토큰 (컬러, 폰트 변수)
├── js/
│   ├── data/
│   │   ├── geojsonLoader.js       # GeoJSON 로드·정제, 표시 순서, 속성 헬퍼
│   │   └── history-data.js        # GeoJSON 미반영 사료 정적 데이터
│   ├── mobile-sections/           # 모바일 섹션별 로직
│   ├── pc-sections/               # PC 섹션별 지도·애니메이션 로직
│   ├── utils/
│   │   ├── mapUtils.js            # 지도·마커·팝업·벡터 레이어 생성, 시점 이동, 곡선 경로
│   │   └── uiUtils.js             # 스크롤 옵저버, 초성 검색
│   └── index.js                   # 진입점, PC·모바일 분기
├── index.html
└── README.md
```

<br>

## Data Source

- 스마트서울맵 테마 데이터 (`3·1운동 시간여행` 11100550, `3·1운동 생활 속 현장` 100173) GeoJSON
- 서울역사편찬원 『1919년 3월 1일 그날을 걷다』 (GeoJSON 미반영 사료)
- 한국근대사료DB (인물 판결 정보 링크)
- OpenStreetMap contributors (배경지도)
