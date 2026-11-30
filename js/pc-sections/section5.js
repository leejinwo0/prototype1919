import { loadDailyLifeData, clean, toImageUrl, getLabeledValue, getHistoryUrl } from "/js/data/geojsonLoader.js";
import { createMap, createMarker, createPopup, setViewWithOffset, fitLonLats, refreshMapSize } from "/js/utils/mapUtils.js";
import { getInitialConsonant } from "/js/utils/uiUtils.js";
// Section 5: 독립의 별들 (생활 속 현장 SUB_ID '5' 인물 지도 + 하단 캐러셀 + 초성 검색)
export async function initSection5() {
    const mapContainer = document.getElementById("map-s5");
    if (!mapContainer) return;
    const DEFAULT_MAX_ZOOM = 17;
    const TARGET_ZOOM = 18;
    const FIT_PADDING = [50, 50, 200, 100];
    const mapS5 = createMap("map-s5", { center: [126.976897, 37.577613], zoom: DEFAULT_MAX_ZOOM });
    const popup = createPopup(mapS5, { className: "sc5-map-popup", offset: [0, -35], closeButton: true, closeOnMapClick: true });
    try {
        const geojsonData = await loadDailyLifeData();
        const trackContainer = document.getElementById("sc5-activist-list");
        const searchToggle = document.getElementById("sc5-search-toggle");
        const searchPanel = document.getElementById("sc5-search-panel");
        const searchInput = document.getElementById("sc5-search-input");
        const filterBtns = document.querySelectorAll(".sc5-filter-btn");
        const activists = geojsonData.features
            .filter((f) => clean(f.properties.SUB_ID) === "5" && f.geometry.type === "Point")
            .sort((a, b) => clean(a.properties.CONTENTS_NAME).localeCompare(clean(b.properties.CONTENTS_NAME), "ko-KR"));
        const activistItems = [];
        const allLonLats = [];
        const fitDefault = (duration = 0) => fitLonLats(mapS5, allLonLats, { padding: FIT_PADDING, maxZoom: DEFAULT_MAX_ZOOM, duration });
        activists.forEach((feature) => {
            const props = feature.properties;
            const lonLat = feature.geometry.coordinates;
            const name = clean(props.CONTENTS_NAME) || "무명 열사";
            const shortAddr = clean(props.ADDR_NEW) || clean(props.ADDR_OLD) || "활동 지역 불명";
            const imgUrl = toImageUrl(props.IMG_MAIN_URL);
            const historyUrl = getHistoryUrl(props, name);
            allLonLats.push(lonLat);
            const card = document.createElement("div");
            card.className = "sc5-card";
            card.innerHTML = `
        <div class="sc5-card-img"><img src="${imgUrl}" alt="${name} 사진" onerror="this.style.display='none';"></div>
        <div class="sc5-card-info"><h4>${name}</h4></div>
      `;
            trackContainer.appendChild(card);
            const marker = createMarker(mapS5, lonLat, { className: "sc5-marker-wrapper", html: '<div class="sc5-custom-pin"></div>', size: [40, 40], anchor: [20, 40] });
            // 상세 정보: GeoJSON NAME_xx 라벨 매칭 값
            const rows = [
                ["신분", getLabeledValue(props, "신분")],
                ["사건개요", getLabeledValue(props, "사건개요")],
                ["판결날", getLabeledValue(props, "판결날")],
                ["죄명", getLabeledValue(props, "죄명")],
            ].filter(([, value]) => value);
            const popupContent = `
        <div class="sc5-popup-inner">
          <h3>${name}</h3>
          <span class="sc5-pop-addr">${shortAddr}</span>
          <div class="sc5-pop-desc">
            <div class="sc5-pop-info-list">
              ${rows.map(([label, value]) => `<div class="info-row"><span class="info-label">${label}</span><span class="info-val">${value}</span></div>`).join("") || '<div class="info-row"><span class="info-val">등록된 상세 정보가 없습니다.</span></div>'}
            </div>
          </div>
          <div class="sc5-pop-btns">
            <a href="${historyUrl}" target="_blank" rel="noopener noreferrer" class="sc5-btn history-btn">일제감시대상인물카드</a>
          </div>
        </div>
      `;
            // 카드·마커 클릭 공용 토글 (선택 시 확대 / 재클릭 시 초기 시점 복귀)
            const activateItem = () => {
                if (card.classList.contains("active")) {
                    card.classList.remove("active");
                    popup.close();
                    fitDefault(500);
                    return;
                }
                document.querySelectorAll(".sc5-card").forEach((c) => c.classList.remove("active"));
                card.classList.add("active");
                popup.open(lonLat, popupContent);
                card.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
                setViewWithOffset(mapS5, lonLat, TARGET_ZOOM, { dy: -60, duration: 500 });
            };
            card.addEventListener("click", activateItem);
            marker.element.addEventListener("click", activateItem);
            activistItems.push({ name, initial: getInitialConsonant(name), card, marker });
        });
        if (allLonLats.length > 0) {
            setTimeout(() => {
                refreshMapSize(mapS5);
                fitDefault();
            }, 500);
        }
        const resetBtn = document.getElementById("sc5-reset-btn");
        mapS5.on("moveend", () => resetBtn.classList.toggle("show", mapS5.getView().getZoom() > DEFAULT_MAX_ZOOM + 0.01));
        resetBtn.addEventListener("click", () => {
            fitDefault();
            popup.close();
            document.querySelectorAll(".sc5-card").forEach((c) => c.classList.remove("active"));
        });
        searchToggle.addEventListener("click", () => searchPanel.classList.toggle("show"));
        function applyFilters() {
            const searchText = searchInput.value.trim().toLowerCase();
            const filterValue = document.querySelector(".sc5-filter-btn.active")?.getAttribute("data-filter") || "all";
            activistItems.forEach((item) => {
                const visible = (searchText === "" || item.name.toLowerCase().includes(searchText)) && (filterValue === "all" || item.initial === filterValue);
                item.card.style.display = visible ? "block" : "none";
                item.marker.setVisible(visible);
            });
            trackContainer.scrollTo({ left: 0, behavior: "smooth" });
            popup.close();
        }
        searchInput.addEventListener("input", () => {
            filterBtns.forEach((b) => b.classList.remove("active"));
            document.querySelector('.sc5-filter-btn[data-filter="all"]').classList.add("active");
            applyFilters();
        });
        filterBtns.forEach((btn) => {
            btn.addEventListener("click", () => {
                filterBtns.forEach((b) => b.classList.remove("active"));
                btn.classList.add("active");
                searchInput.value = "";
                applyFilters();
            });
        });
        document.getElementById("sc5-btn-prev").addEventListener("click", () => trackContainer.scrollBy({ left: -300, behavior: "smooth" }));
        document.getElementById("sc5-btn-next").addEventListener("click", () => trackContainer.scrollBy({ left: 300, behavior: "smooth" }));
    } catch (error) {
        console.error("Section 5 에러:", error);
    }
    const sc5RevealObserver = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) entry.target.classList.add("active");
            });
        },
        { threshold: 0.15, rootMargin: "0px 0px -10% 0px" },
    );
    document.querySelectorAll(".sc5-reveal").forEach((el) => sc5RevealObserver.observe(el));
}