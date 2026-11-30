// OpenLayers 10 공통 지도 유틸 (전역 ol: index.html CDN 로드, 좌표 입력은 [경도, 위도])
const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';
// [경도, 위도] → EPSG:3857 지도 좌표
export const toMapCoord = (lonLat) => ol.proj.fromLonLat(lonLat);
// OSM 기본도 지도 생성 (interactive false: 드래그·줌 비활성 정적 지도)
export function createMap(target, { center = [126.978, 37.5665], zoom = 12, interactive = true, attribution = true, maxZoom = 19 } = {}) {
    const baseLayer = new ol.layer.Tile({
        className: "map-basemap",
        source: new ol.source.OSM({ attributions: OSM_ATTRIBUTION, maxZoom: 19 }),
    });
    return new ol.Map({
        target,
        layers: [baseLayer],
        controls: attribution ? [new ol.control.Attribution({ collapsible: false })] : [],
        interactions: interactive ? ol.interaction.defaults.defaults({ mouseWheelZoom: false, altShiftDragRotate: false, pinchRotate: false }) : [],
        view: new ol.View({ center: toMapCoord(center), zoom, maxZoom }),
    });
}
// HTML 마커 오버레이 (size·anchor: Leaflet divIcon iconSize·iconAnchor와 동일 기준)
export function createMarker(map, lonLat, { html = "", className = "", size = [30, 30], anchor = [size[0] / 2, size[1] / 2] } = {}) {
    const element = document.createElement("div");
    element.className = `map-marker ${className}`.trim();
    element.style.width = `${size[0]}px`;
    element.style.height = `${size[1]}px`;
    element.innerHTML = html;
    const overlay = new ol.Overlay({ element, position: toMapCoord(lonLat), positioning: "top-left", offset: [-anchor[0], -anchor[1]], stopEvent: true });
    map.addOverlay(overlay);
    return {
        element,
        overlay,
        lonLat,
        setVisible(visible) {
            overlay.setPosition(visible ? toMapCoord(lonLat) : undefined);
        },
        isVisible: () => overlay.getPosition() !== undefined,
        remove: () => map.removeOverlay(overlay),
    };
}
// 팝업 오버레이 (말풍선 하단 꼬리, offset: 기준 좌표 대비 픽셀 이동)
export function createPopup(map, { className = "", offset = [0, 0], closeButton = false, closeOnMapClick = false } = {}) {
    const element = document.createElement("div");
    element.className = `map-popup ${className}`.trim();
    element.innerHTML = `${closeButton ? '<button type="button" class="map-popup-close" aria-label="닫기">&times;</button>' : ""}<div class="map-popup-content"></div><div class="map-popup-tip"></div>`;
    const content = element.querySelector(".map-popup-content");
    const overlay = new ol.Overlay({ element, className: "ol-overlay-container ol-selectable map-popup-layer", positioning: "bottom-center", offset: [offset[0], offset[1] - 10], stopEvent: true });
    map.addOverlay(overlay);
    const popup = {
        element,
        content,
        open(lonLat, html) {
            if (html !== undefined) content.innerHTML = html;
            overlay.setPosition(toMapCoord(lonLat));
        },
        setContent(html) {
            content.innerHTML = html;
        },
        close: () => overlay.setPosition(undefined),
        isOpen: () => overlay.getPosition() !== undefined,
    };
    element.querySelector(".map-popup-close")?.addEventListener("click", popup.close);
    if (closeOnMapClick) map.on("click", popup.close);
    return popup;
}
// 줌 기준 픽셀 오프셋 적용 중심 좌표 (dx 음수: 마커가 화면 중심 오른쪽, dy 음수: 마커가 화면 중심 아래)
export function getOffsetCenter(map, lonLat, zoom, dx = 0, dy = 0) {
    const resolution = map.getView().getResolutionForZoom(zoom);
    const [x, y] = toMapCoord(lonLat);
    return [x + dx * resolution, y - dy * resolution];
}
// 픽셀 오프셋 적용 시점 이동 (duration ms, 0: 즉시)
export function setViewWithOffset(map, lonLat, zoom, { dx = 0, dy = 0, duration = 0 } = {}) {
    const view = map.getView();
    const center = getOffsetCenter(map, lonLat, zoom, dx, dy);
    view.cancelAnimations();
    if (duration > 0) view.animate({ center, zoom, duration });
    else {
        view.setCenter(center);
        view.setZoom(zoom);
    }
}
// 좌표 목록 범위 맞춤 (padding: [상, 우, 하, 좌] px)
export function fitLonLats(map, lonLats, { padding = [30, 30, 30, 30], maxZoom = 19, duration = 0 } = {}) {
    if (!lonLats.length) return;
    const extent = ol.extent.boundingExtent(lonLats.map(toMapCoord));
    map.getView().fit(extent, { padding, maxZoom, duration });
}
// 지도 영역 크기 변경 반영 (Leaflet invalidateSize 대응)
export const refreshMapSize = (map) => map.updateSize();
// 벡터 레이어 생성 (zIndex: 기본도 위 표시 순서)
export function createVectorLayer(map, { style, zIndex = 1 } = {}) {
    const source = new ol.source.Vector();
    const layer = new ol.layer.Vector({ source, style, zIndex, updateWhileAnimating: true, updateWhileInteracting: true });
    map.addLayer(layer);
    return { layer, source };
}
// [경도, 위도] 배열 → LineString Feature
export function createLineFeature(lonLats, properties = {}) {
    const feature = new ol.Feature({ geometry: new ol.geom.LineString(lonLats.map(toMapCoord)) });
    feature.setProperties(properties);
    return feature;
}
// LineString Feature 좌표 갱신 (Leaflet setLatLngs 대응)
export function setLineCoords(feature, lonLats) {
    feature.getGeometry().setCoordinates(lonLats.map(toMapCoord));
}
// 점선 흐름 애니메이션: 공용 requestAnimationFrame 루프, 등록 레이어 매 프레임 재렌더링
const dashLayers = new Set();
let dashOffset = 0;
let dashFrame = null;
let lastTime = 0;
function tickDash(time) {
    const delta = lastTime ? time - lastTime : 16;
    lastTime = time;
    dashOffset = (dashOffset - delta * 0.0375) % 3000;
    dashLayers.forEach((layer) => layer.changed());
    dashFrame = dashLayers.size ? requestAnimationFrame(tickDash) : null;
    if (!dashFrame) lastTime = 0;
}
// 현재 점선 오프셋 (Stroke lineDashOffset 값, 0.8초당 30px 이동)
export const getDashOffset = () => dashOffset;
export function startDashAnimation(layer) {
    dashLayers.add(layer);
    if (!dashFrame) dashFrame = requestAnimationFrame(tickDash);
}
export function stopDashAnimation(layer) {
    dashLayers.delete(layer);
}
// 곡선 경로 생성기 (입력·출력 [경도, 위도], 2차 베지어 구간별 20분할, 섹션 2용)
export function generateCurvedPath(coords) {
    if (coords.length < 2) return coords;
    const curvedCoords = [];
    for (let i = 0; i < coords.length - 1; i++) {
        const [lng1, lat1] = coords[i];
        const [lng2, lat2] = coords[i + 1];
        const midLat = (lat1 + lat2) / 2;
        const midLng = (lng1 + lng2) / 2;
        const intensity = 0.2;
        const direction = i === 0 || i === 1 || i === 4 ? 1 : -1;
        const cpLat = midLat - (lng2 - lng1) * (intensity * direction);
        const cpLng = midLng + (lat2 - lat1) * (intensity * direction);
        for (let step = 0; step <= 20; step++) {
            if (i > 0 && step === 0) continue;
            const t = step / 20;
            const lat = (1 - t) * (1 - t) * lat1 + 2 * (1 - t) * t * cpLat + t * t * lat2;
            const lng = (1 - t) * (1 - t) * lng1 + 2 * (1 - t) * t * cpLng + t * t * lng2;
            curvedCoords.push([lng, lat]);
        }
    }
    return curvedCoords;
}