import { loadTimeTravelData, S3_ROUTE_NAMES, findByName, clean } from "/js/data/geojsonLoader.js";
import { createMap, createVectorLayer, createLineFeature, fitLonLats, toMapCoord, getDashOffset, startDashAnimation } from "/js/utils/mapUtils.js";
// SVG 뷰박스 크기 (CSS에서 width 100%)
const SVG_W = 320;
const SVG_H = 140;
const SVG_PAD = 22;
// Mobile Card 4: 함성의 궤적 시위 경로 카드 (PC section3와 동일 데이터, 카드 화면 진입 시 OSM 정적 지도 생성, 로드 전 SVG 경로 표시)
export async function initMobileSection3() {
    const routeList = document.getElementById("mobile-s3-routes");
    if (!routeList) return;
    try {
        const sc3Data = await loadTimeTravelData();
        // 1. 표시 순서대로 경로 데이터 구성
        const timelineData = S3_ROUTE_NAMES.map((routeName) => findByName(sc3Data.features, routeName, "LineString"))
            .filter(Boolean)
            .map((feature, index) => ({
                id: `s3-${index + 1}`,
                title: clean(feature.properties.CONTENTS_NAME) || "제목 없음",
                val1: clean(feature.properties.VALUE_01),
                val2: clean(feature.properties.VALUE_03).replace(/\n/g, "<br>"),
                coords: feature.geometry.coordinates,
            }));
        if (timelineData.length === 0) throw new Error("경로 데이터 없음");
        routeList.innerHTML = "";
        // 2. 경로 카드 렌더링
        timelineData.forEach((item, index) => {
            const stops = parseStops(item.val1);
            const stopsHTML = stops.length
                ? `<ol class="route-stops">${stops
                    .map(
                        (s, i) => `
            <li class="route-stop${i === 0 ? " is-start" : ""}${i === stops.length - 1 ? " is-end" : ""}">
              <span class="route-stop-name">${s}</span>
              ${i === 0 ? '<span class="route-stop-tag">출발</span>' : ""}
              ${i === stops.length - 1 ? '<span class="route-stop-tag">도착</span>' : ""}
            </li>`,
                    )
                    .join("")}
          </ol>`
                : "";
            const descHTML = item.val2 ? `<details class="route-desc"><summary>상세 설명</summary><p>${item.val2}</p></details>` : "";
            const card = document.createElement("article");
            card.className = "mobile-route-card";
            card.dataset.featureId = item.id;
            card.innerHTML = `
        <header class="route-head">
          <span class="route-num">${String(index + 1).padStart(2, "0")}</span>
          <h3 class="route-title">${item.title}</h3>
          ${stops.length ? `<span class="route-count">${stops.length}곳 경유</span>` : ""}
        </header>
        <div class="route-map">
          ${buildRouteSketch(timelineData, index)}
          <div class="route-map-canvas"></div>
        </div>
        ${stopsHTML}
        ${descHTML}
      `;
            routeList.appendChild(card);
        });
        // 3. 카드별 지도 지연 생성
        observeRouteMaps(routeList, timelineData);
    } catch (error) {
        console.error("모바일 Section 3 데이터를 불러오는 중 오류 발생:", error);
        routeList.innerHTML = '<p class="mobile-empty-msg">데이터를 불러올 수 없습니다.</p>';
    }
}
// IntersectionObserver: 카드가 화면에 들어올 때 1회 생성 (지도 7개 동시 로드 방지)
function observeRouteMaps(routeList, timelineData) {
    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                observer.unobserve(entry.target);
                const index = [...routeList.children].indexOf(entry.target);
                const canvas = entry.target.querySelector(".route-map-canvas");
                if (canvas && timelineData[index]) createRouteMap(canvas, timelineData, index);
            });
        },
        { rootMargin: "120px 0px" },
    );
    routeList.querySelectorAll(".mobile-route-card").forEach((card) => observer.observe(card));
}
// 정적 경로 지도 (조작 비활성: Swiper 스와이프·목록 스크롤 제스처 충돌 방지)
function createRouteMap(canvas, timelineData, activeIndex) {
    const active = timelineData[activeIndex].coords;
    const map = createMap(canvas, { center: active[0], zoom: 15, interactive: false });
    const otherStyle = new ol.style.Style({ stroke: new ol.style.Stroke({ color: "rgba(0, 0, 0, 0.2)", width: 3 }) });
    const activeStroke = new ol.style.Stroke({ color: "#ff0000", width: 4, lineDash: [10, 8], lineCap: "round" });
    const activeStyle = new ol.style.Style({ stroke: activeStroke });
    const pointStyle = (color) => new ol.style.Style({ image: new ol.style.Circle({ radius: 6, fill: new ol.style.Fill({ color }), stroke: new ol.style.Stroke({ color: "#ffffff", width: 2 }) }) });
    // 다른 경로: 반투명 검정 (PC section3 비활성 경로 스타일과 동일)
    const { source: otherSource } = createVectorLayer(map, { style: otherStyle, zIndex: 1 });
    timelineData.forEach((d, i) => {
        if (i !== activeIndex) otherSource.addFeature(createLineFeature(d.coords));
    });
    // 해당 경로: 빨간 점선 + dash 흐름 애니메이션
    const { layer: activeLayer, source: activeSource } = createVectorLayer(map, {
        zIndex: 2,
        style: () => {
            activeStroke.setLineDashOffset(getDashOffset() * 0.48);
            return activeStyle;
        },
    });
    activeSource.addFeature(createLineFeature(active));
    startDashAnimation(activeLayer);
    // 출발(골드)·도착(레드) 지점
    const { source: pointSource } = createVectorLayer(map, { zIndex: 3 });
    [["#b8922e", active[0]], ["#a83228", active[active.length - 1]]].forEach(([color, lonLat]) => {
        const point = new ol.Feature({ geometry: new ol.geom.Point(toMapCoord(lonLat)) });
        point.setStyle(pointStyle(color));
        pointSource.addFeature(point);
    });
    fitLonLats(map, active, { padding: [24, 24, 24, 24], maxZoom: 18 });
    map.once("rendercomplete", () => canvas.closest(".route-map").classList.add("is-map-ready"));
}
// 경유지 문자열 → 배열 (예: "파고다 공원 - 동쪽 - 창덕궁 앞" → ['파고다 공원', '동쪽', '창덕궁 앞'])
function parseStops(raw) {
    if (!raw) return [];
    return String(raw)
        .replace(/^"|"$/g, "")
        .split(/\s+-\s+|→|->|\n/)
        .map((s) => s.trim())
        .filter(Boolean);
}
// 경로 형태 SVG 생성 (지도 로드 전 자리 표시, 배경: 다른 경로 회색 / 전경: 해당 경로 빨간 점선 + 출발·도착점)
function buildRouteSketch(timelineData, activeIndex) {
    const coords = timelineData[activeIndex].coords;
    const project = createProjector(coords);
    const toPath = (line) => line.map((c, i) => `${i === 0 ? "M" : "L"}${project(c).join(" ")}`).join(" ");
    const [sx, sy] = project(coords[0]);
    const [ex, ey] = project(coords[coords.length - 1]);
    return `
    <svg class="route-sketch" viewBox="0 0 ${SVG_W} ${SVG_H}" aria-hidden="true">
      ${timelineData.map((d, i) => (i === activeIndex ? "" : `<path d="${toPath(d.coords)}" class="route-sketch-bg" />`)).join("")}
      <path d="${toPath(coords)}" class="route-sketch-active" />
      <circle cx="${sx}" cy="${sy}" r="5" class="route-sketch-start" />
      <circle cx="${ex}" cy="${ey}" r="5" class="route-sketch-end" />
    </svg>
  `;
}
// 경도·위도 → SVG 좌표 변환 함수 생성 (기준 경로 범위를 뷰박스에 맞춤, 위도 보정 cos φ 적용)
function createProjector(pts) {
    const lngs = pts.map((p) => p[0]);
    const lats = pts.map((p) => p[1]);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const kx = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
    const spanX = (maxLng - minLng) * kx || 1e-6;
    const spanY = maxLat - minLat || 1e-6;
    const scale = Math.min((SVG_W - SVG_PAD * 2) / spanX, (SVG_H - SVG_PAD * 2) / spanY);
    const offX = (SVG_W - spanX * scale) / 2;
    const offY = (SVG_H - spanY * scale) / 2;
    return ([lng, lat]) => [+(offX + (lng - minLng) * kx * scale).toFixed(1), +(offY + (maxLat - lat) * scale).toFixed(1)];
}