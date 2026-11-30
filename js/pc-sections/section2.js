import { loadTimeTravelData, S2_STEP_NAMES, findByName, clean, toImageUrl } from "/js/data/geojsonLoader.js";
import { createMap, createMarker, createPopup, createVectorLayer, createLineFeature, setLineCoords, setViewWithOffset, refreshMapSize, generateCurvedPath } from "/js/utils/mapUtils.js";
// 설명 문자열 줄바꿈·목록 기호 → HTML 줄바꿈
const toDescHtml = (value) => (value ? value.replace(/\n/g, "<br>").replace(/ - /g, "<br>- ") : "");
// Section 2: 거사의 맹세 (스크롤 연동 타임라인, .sc2-scroll-step 진입 시 카드·마커·경로선 갱신)
export async function initSection2() {
    const mapContainer = document.getElementById("map-s2");
    if (!mapContainer) return;
    const defaultCenter = [126.985, 37.5759];
    const DEFAULT_ZOOM = 16;
    const TARGET_ZOOM = 18;
    // PC: 좌측 고정 카드 영역에 마커가 가려지지 않도록 X축 오프셋 적용
    const getOffsetX = () => (window.innerWidth <= 768 ? 0 : -350);
    const mapS2 = createMap("map-s2", { center: defaultCenter, zoom: DEFAULT_ZOOM });
    new ResizeObserver(() => refreshMapSize(mapS2)).observe(mapContainer);
    const pathStyle = new ol.style.Style({ stroke: new ol.style.Stroke({ color: "#000000", width: 3, lineDash: [8, 8], lineJoin: "round" }) });
    const { source: pathSource } = createVectorLayer(mapS2, { style: pathStyle });
    const pathLine = createLineFeature([]);
    pathSource.addFeature(pathLine);
    let isMarkerClicked = false;
    try {
        const geojsonData = await loadTimeTravelData();
        const timelineData = [];
        S2_STEP_NAMES.forEach((stepName, index) => {
            const feature = findByName(geojsonData.features, stepName, "Point");
            if (!feature) return console.warn(`[Section2] 거점 데이터 없음: ${stepName}`);
            const props = feature.properties;
            const val01 = toDescHtml(clean(props.VALUE_01));
            const val03 = toDescHtml(clean(props.VALUE_03));
            const title = clean(props.CONTENTS_NAME) || "지명 없음";
            timelineData.push({
                id: `s2-${index + 1}`,
                title,
                desc: [val01, val03].filter(Boolean).join("<br><br>") || "상세 설명이 없습니다.",
                imgUrl: toImageUrl(props.IMG_MAIN_URL),
                addrNew: clean(props.ADDR_NEW) || "현재 주소 정보 없음",
                addrOld: clean(props.ADDR_OLD) || "옛 주소 정보 없음",
                pos: feature.geometry.coordinates,
            });
        });
        const stepIds = timelineData.map((item) => item.id);
        const scrollTrack = document.getElementById("sc2-scroll-track");
        const cardContent = document.getElementById("sc2-card-content");
        const sideNav = document.getElementById("sc2-side-nav");
        scrollTrack.innerHTML = "";
        sideNav.innerHTML = "";
        timelineData.forEach((item, index) => {
            scrollTrack.insertAdjacentHTML("beforeend", `<div class="sc2-scroll-step" data-marker="${item.id}" id="step-${item.id}"></div>`);
            sideNav.insertAdjacentHTML("beforeend", `<button class="sc2-nav-btn" data-marker="${item.id}" aria-label="${index + 1}번째 장소">${index + 1}</button>`);
        });
        const navBtns = document.querySelectorAll(".sc2-nav-btn");
        let currentCardId = null;
        const scrollToStep = (id) => document.getElementById(`step-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
        navBtns.forEach((btn) => btn.addEventListener("click", () => scrollToStep(btn.getAttribute("data-marker"))));
        function updateCardContent(activeId) {
            if (currentCardId === activeId) return;
            currentCardId = activeId;
            const item = timelineData.find((d) => d.id === activeId);
            if (!item) return;
            navBtns.forEach((btn) => btn.classList.toggle("active", btn.getAttribute("data-marker") === activeId));
            cardContent.classList.add("fade-out");
            setTimeout(() => {
                const imageHTML = item.imgUrl ? `<img src="${item.imgUrl}" alt="${item.title}" class="sc2-item-img">` : "";
                const sajeokLink = `http://sajeok.i815.or.kr/i815/search_list?keyword=${encodeURIComponent(item.title)}`;
                cardContent.innerHTML = `
          <h4 class="sc2-pop-title sc2-card-title">${item.title}</h4>
          ${imageHTML}
          <div class="sc2-pop-info sc2-card-info">
            <p><strong>현재:</strong> ${item.addrNew}</p>
            <p><strong>옛지명:</strong> ${item.addrOld}</p>
          </div>
          <div class="sc2-pop-desc sc2-card-desc">${item.desc}</div>
          <div class="sc2-pop-btns sc2-card-btns">
            <a href="${sajeokLink}" target="_blank" rel="noopener noreferrer" class="sc2-btn history-btn">독립운동 사적지</a>
          </div>
        `;
                cardContent.classList.remove("fade-out");
                const currentImg = cardContent.querySelector(".sc2-item-img");
                if (!currentImg) return;
                // 로드 실패(404 등) 시 숨김 처리
                currentImg.addEventListener("error", () => {
                    console.warn(`[Section2] 이미지 로드 실패: ${item.title}`, item.imgUrl);
                    currentImg.style.display = "none";
                });
                currentImg.addEventListener("click", () => {
                    if (window.openGlobalModal) window.openGlobalModal(currentImg.src, item.title);
                });
            }, 300);
        }
        // 번호 마커 + 장소명 미니 팝업 (마커별 개별 팝업)
        const markers = {};
        timelineData.forEach((item, index) => {
            const marker = createMarker(mapS2, item.pos, {
                className: "custom-div-icon",
                html: `<div class='sc2-marker-wrapper sc2-marker-dimmed' id='map-marker-container-${item.id}'><div class='sc2-marker-circle'>${index + 1}</div></div>`,
                size: [30, 30],
            });
            const popup = createPopup(mapS2, { className: "sc2-map-popup", offset: [0, -15] });
            popup.setContent(`<div class="sc2-popup-inner sc2-popup-mini"><h4 class="sc2-pop-title">${item.title}</h4></div>`);
            marker.element.addEventListener("click", () => {
                isMarkerClicked = true;
                scrollToStep(item.id);
                setTimeout(() => popup.open(item.pos), 10);
                // 같은 마커 재클릭 시 기본 줌 복귀, 그 외 확대 줌 적용
                const targetZoom = mapS2.getView().getZoom() > DEFAULT_ZOOM && currentCardId === item.id ? DEFAULT_ZOOM : TARGET_ZOOM;
                setViewWithOffset(mapS2, item.pos, targetZoom, { dx: getOffsetX(), duration: 800 });
                setTimeout(() => {
                    isMarkerClicked = false;
                }, 900);
            });
            markers[item.id] = { marker, popup, pos: item.pos };
        });
        const setActiveMarker = (activeId) => {
            stepIds.forEach((id) => {
                const container = document.getElementById(`map-marker-container-${id}`);
                container?.classList.toggle("sc2-marker-active", id === activeId);
                container?.classList.toggle("sc2-marker-dimmed", id !== activeId);
                if (id === activeId) {
                    if (!markers[id].popup.isOpen()) markers[id].popup.open(markers[id].pos);
                } else if (markers[id].popup.isOpen()) markers[id].popup.close();
            });
        };
        setLineCoords(pathLine, generateCurvedPath(timelineData.map((item) => item.pos)));
        // 스크롤 스텝 진입 감지 → 카드·마커 상태·경로선 갱신 (마커 클릭 이동 중에는 이동 생략)
        const markerObserver = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting) return;
                    const activeId = String(entry.target.getAttribute("data-marker"));
                    const activeIndex = stepIds.indexOf(activeId);
                    updateCardContent(activeId);
                    setActiveMarker(activeId);
                    setLineCoords(pathLine, generateCurvedPath(timelineData.slice(0, activeIndex + 1).map((item) => item.pos)));
                    if (activeIndex >= 0 && !isMarkerClicked) {
                        refreshMapSize(mapS2);
                        setViewWithOffset(mapS2, timelineData[activeIndex].pos, mapS2.getView().getZoom(), { dx: getOffsetX(), duration: 800 });
                    }
                });
            },
            { threshold: 0.5, rootMargin: "-20% 0px -20% 0px" },
        );
        document.querySelectorAll(".sc2-scroll-step").forEach((item) => markerObserver.observe(item));
        if (timelineData.length > 0) {
            const first = timelineData[0];
            updateCardContent(first.id);
            setViewWithOffset(mapS2, first.pos, DEFAULT_ZOOM, { dx: getOffsetX() });
            setTimeout(() => setActiveMarker(first.id), 300);
        }
    } catch (error) {
        console.error("Section 2 에러:", error);
    }
}