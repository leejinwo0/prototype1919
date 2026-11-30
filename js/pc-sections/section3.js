import { loadTimeTravelData, S3_ROUTE_NAMES, findByName, clean } from "/js/data/geojsonLoader.js";
import { createMap, createMarker, createVectorLayer, createLineFeature, fitLonLats, refreshMapSize, getDashOffset, startDashAnimation } from "/js/utils/mapUtils.js";
// 비활성 경로: 반투명 검정 실선
const INACTIVE_STYLE = new ol.style.Style({ stroke: new ol.style.Stroke({ color: "rgba(0, 0, 0, 0.2)", width: 4 }), zIndex: 1 });
// 활성 경로 하단 실선 (점선 이동 중 경로 형태 유지)
const TRAIL_STYLE = new ol.style.Style({ stroke: new ol.style.Stroke({ color: "rgba(255, 0, 0, 0.18)", width: 7 }), zIndex: 2 });
// 활성 경로: 빨간 점선 + 출발 → 도착 방향 흐름 (lineDashOffset 감소)
const activeStroke = new ol.style.Stroke({ color: "#ff0000", width: 7, lineDash: [15, 15], lineCap: "round", lineJoin: "round" });
const ACTIVE_STYLE = new ol.style.Style({ stroke: activeStroke, zIndex: 3 });
// Section 3: 함성의 궤적 (시위 경로 라인)
export async function initSection3() {
    const mapContainer = document.getElementById("map-s3");
    if (!mapContainer) return;
    const mapS3 = createMap("map-s3", { center: [126.978, 37.568], zoom: 15 });
    let activeId = null;
    let activeMarkers = [];
    const { layer: routeLayer, source: routeSource } = createVectorLayer(mapS3, {
        style: (feature) => {
            if (feature.get("routeId") !== activeId) return INACTIVE_STYLE;
            activeStroke.setLineDashOffset(getDashOffset());
            return [TRAIL_STYLE, ACTIVE_STYLE];
        },
    });
    try {
        const sc3Data = await loadTimeTravelData();
        const scrollTrack = document.getElementById("sc3-scroll-track");
        const cardContent = document.getElementById("sc3-card-content");
        const sideNav = document.getElementById("sc3-side-nav");
        scrollTrack.innerHTML = "";
        sideNav.innerHTML = "";
        const timelineData = [];
        S3_ROUTE_NAMES.forEach((routeName, index) => {
            const feature = findByName(sc3Data.features, routeName, "LineString");
            if (!feature) return console.warn(`[Section3] 경로 데이터 없음: ${routeName}`);
            const props = feature.properties;
            const id = `s3-${index + 1}`;
            const coords = feature.geometry.coordinates;
            routeSource.addFeature(createLineFeature(coords, { routeId: id }));
            timelineData.push({
                id,
                coords,
                title: clean(props.CONTENTS_NAME) || "제목 없음",
                val1: clean(props.VALUE_01),
                val2: clean(props.VALUE_03).replace(/\n/g, "<br>"),
            });
        });
        timelineData.forEach((item, index) => {
            scrollTrack.insertAdjacentHTML("beforeend", `<div class="sc3-scroll-step" data-feature-id="${item.id}" id="sc3-step-${item.id}"></div>`);
            sideNav.insertAdjacentHTML("beforeend", `<button class="sc3-nav-btn" data-feature-id="${item.id}">${index + 1}</button>`);
        });
        // 전체 경로 범위 맞춤 (PC 좌측 padding 730px: 고정 카드 영역 제외)
        setTimeout(() => {
            refreshMapSize(mapS3);
            const isMobile = window.innerWidth <= 768;
            fitLonLats(mapS3, timelineData.flatMap((item) => item.coords), {
                padding: isMobile ? [30, 30, 150, 30] : [50, 50, 50, 730],
                maxZoom: 17,
            });
        }, 500);
        const navBtns = document.querySelectorAll(".sc3-nav-btn");
        function updateSection3(nextId) {
            if (activeId === nextId) return;
            activeId = nextId;
            navBtns.forEach((btn) => btn.classList.toggle("active", btn.getAttribute("data-feature-id") === nextId));
            const item = timelineData.find((d) => d.id === nextId);
            routeLayer.changed();
            startDashAnimation(routeLayer);
            activeMarkers.forEach((marker) => marker.remove());
            activeMarkers = [];
            if (!item) return;
            cardContent.classList.add("fade-out");
            setTimeout(() => {
                cardContent.innerHTML = `
          <h3 class="sc3-item-title">${item.title}</h3>
          ${item.val1 ? `<div class="sc3-route-box"><p class="sc3-route-val">${item.val1}</p></div>` : ""}
          ${item.val2 ? `<div class="sc3-desc-box"><p class="sc3-item-desc">${item.val2}</p></div>` : ""}
        `;
                cardContent.classList.remove("fade-out");
            }, 300);
            // 출발·도착 라벨 마커
            const pointMarker = (lonLat, type, label) =>
                createMarker(mapS3, lonLat, { className: `sc3-point-marker ${type}`, html: `<div class="sc3-point-label">${label}</div><div class="sc3-point-dot"></div>`, size: [40, 40], anchor: [20, 33] });
            activeMarkers.push(pointMarker(item.coords[0], "start", "출발"));
            activeMarkers.push(pointMarker(item.coords[item.coords.length - 1], "end", "도착"));
        }
        const mapUpdateObserver = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) updateSection3(entry.target.getAttribute("data-feature-id"));
                });
            },
            { threshold: 0.5, rootMargin: "-20% 0px -20% 0px" },
        );
        document.querySelectorAll(".sc3-scroll-step").forEach((item) => mapUpdateObserver.observe(item));
        navBtns.forEach((btn) => {
            btn.addEventListener("click", () => {
                document.getElementById(`sc3-step-${btn.getAttribute("data-feature-id")}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
            });
        });
    } catch (error) {
        console.error("Section 3 에러:", error);
    }
}