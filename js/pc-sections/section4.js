import { loadTimeTravelData, clean } from "/js/data/geojsonLoader.js";
import { createMap, createMarker, createPopup, setViewWithOffset } from "/js/utils/mapUtils.js";
// Section 4: 역사의 현장 (SUB_ID '4' 중요 지점 hub / '3' 시위 장소 site 필터 지도, 섹션 진입 시 마커 순차 렌더링)
export async function initSection4() {
    const mapContainer = document.getElementById("map-s4");
    if (!mapContainer) return;
    const defaultCenter = [126.976897, 37.577613];
    const DEFAULT_ZOOM = 13;
    const TARGET_ZOOM = 15;
    const mapS4 = createMap("map-s4", { center: [defaultCenter[0] - 0.04, defaultCenter[1] - 0.019], zoom: DEFAULT_ZOOM });
    const popup = createPopup(mapS4, { className: "sc4-map-popup", offset: [0, -15], closeButton: true, closeOnMapClick: true });
    const layers = { hub: [], site: [] };
    const layerVisible = { hub: true, site: true };
    let mapTriggered = false;
    const resetBtn = document.getElementById("sc4-reset-btn");
    const clearActiveItems = () => document.querySelectorAll(".sc4-loc-item").forEach((item) => item.classList.remove("active"));
    const resetView = () => {
        mapS4.getView().animate({ center: ol.proj.fromLonLat(defaultCenter), zoom: DEFAULT_ZOOM, duration: 800 });
        popup.close();
    };
    // 레이어 필터 ON/OFF (마커 표시 상태 일괄 전환)
    const setLayerVisible = (type, visible) => {
        layerVisible[type] = visible;
        layers[type].forEach((marker) => marker.setVisible(visible));
        if (!visible) popup.close();
    };
    mapS4.on("moveend", () => resetBtn.classList.toggle("show", mapS4.getView().getZoom() > DEFAULT_ZOOM + 0.01));
    resetBtn.addEventListener("click", () => {
        resetView();
        clearActiveItems();
    });
    try {
        const geojsonData = await loadTimeTravelData();
        const observerS4 = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting || mapTriggered) return;
                    mapTriggered = true;
                    mapS4.updateSize();
                    const delays = { hub: 0, site: 0 };
                    const listContainers = { hub: document.getElementById("sc4-hub-list"), site: document.getElementById("sc4-site-list") };
                    geojsonData.features.forEach((feature) => {
                        const props = feature.properties;
                        const subId = clean(props.SUB_ID);
                        const type = subId === "4" ? "hub" : subId === "3" ? "site" : null;
                        if (!type || feature.geometry.type !== "Point") return;
                        const lonLat = feature.geometry.coordinates;
                        const name = clean(props.CONTENTS_NAME) || "알 수 없는 장소";
                        const address = clean(props.ADDR_NEW) || clean(props.ADDR_OLD) || "주소 정보 없음";
                        const desc = clean(props.VALUE_03) || clean(props.VALUE_01) || "상세 설명이 없습니다.";
                        const popupContent = `
              <div class="sc4-popup-inner">
                <h3>${name}</h3>
                <span class="sc4-pop-addr">${address}</span>
                <div class="sc4-pop-desc">${desc.replace(/\n/g, "<br>")}</div>
                <div class="sc4-pop-btns">
                  <a href="https://history.seoul.go.kr/" target="_blank" rel="noopener noreferrer" class="sc4-btn history-btn">역사편찬원</a>
                </div>
              </div>
            `;
                        // 1. 마커 생성 (순차 등장 전까지 숨김)
                        const marker = createMarker(mapS4, lonLat, { className: "sc4-marker-wrapper", html: `<div class="sc4-pulse-${type}"></div>`, size: [40, 40] });
                        marker.setVisible(false);
                        layers[type].push(marker);
                        // 2. 범례 리스트 항목 생성
                        const li = document.createElement("li");
                        li.className = "sc4-loc-item";
                        li.innerText = name;
                        listContainers[type]?.appendChild(li);
                        // 3. 줌인/줌아웃 토글 (마커·리스트 클릭 공용)
                        const activateItem = (e) => {
                            e?.stopPropagation?.();
                            if (li.classList.contains("active")) {
                                li.classList.remove("active");
                                resetView();
                                return;
                            }
                            // 필터 OFF 상태면 해당 레이어 재활성화 후 확대
                            const parentCol = li.closest(".sc4-col");
                            if (parentCol && !parentCol.classList.contains("active")) {
                                parentCol.classList.add("active");
                                setLayerVisible(type, true);
                            }
                            clearActiveItems();
                            li.classList.add("active");
                            // 좌측 범례 패널을 피하도록 X -300px, 팝업 공간 확보용 Y -150px 오프셋
                            setViewWithOffset(mapS4, lonLat, TARGET_ZOOM, { dx: -300, dy: -150, duration: 800 });
                            setTimeout(() => popup.open(lonLat, popupContent), 300);
                        };
                        marker.element.addEventListener("click", activateItem);
                        li.addEventListener("click", activateItem);
                        // 순차 등장 연출: 마커별 150ms 간격 지연 적용
                        const delay = delays[type];
                        delays[type] += 150;
                        setTimeout(() => {
                            if (layerVisible[type]) marker.setVisible(true);
                        }, delay);
                    });
                });
            },
            { threshold: 0.3 },
        );
        observerS4.observe(mapContainer);
        // 범례 헤더 클릭 → 레이어 필터 ON/OFF
        document.querySelectorAll("#sc4-filter-list .sc4-col-header").forEach((header) => {
            header.addEventListener("click", () => {
                const item = header.closest(".sc4-col");
                const filterType = item.getAttribute("data-filter");
                const isActive = item.classList.contains("active");
                item.classList.toggle("active", !isActive);
                if (filterType in layers) setLayerVisible(filterType, !isActive);
                if (isActive) item.querySelectorAll(".sc4-loc-item").forEach((li) => li.classList.remove("active"));
            });
        });
    } catch (error) {
        console.error("Section 4 에러:", error);
    }
    const sc4RevealObserver = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) entry.target.classList.add("active");
            });
        },
        { threshold: 0.15, rootMargin: "0px 0px -10% 0px" },
    );
    document.querySelectorAll(".sc4-reveal").forEach((el) => sc4RevealObserver.observe(el));
}