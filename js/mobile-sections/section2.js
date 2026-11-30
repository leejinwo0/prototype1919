import { loadTimeTravelData, S2_STEP_NAMES, findByName, clean, toImageUrl } from "/js/data/geojsonLoader.js";
// 설명 문자열 줄바꿈·목록 기호 → HTML 줄바꿈
const toDescHtml = (value) => (value ? value.replace(/\n/g, "<br>").replace(/ - /g, "<br>- ") : "");
// Mobile Card 3: 거사의 맹세 세로 타임라인 (PC section2와 동일 데이터·순서, 지도 없이 카드 리스트 렌더링)
export async function initMobileSection2() {
    const timelineContainer = document.getElementById("mobile-s2-timeline");
    if (!timelineContainer) return;
    try {
        const geojsonData = await loadTimeTravelData();
        timelineContainer.innerHTML = "";
        let stepNum = 0;
        S2_STEP_NAMES.forEach((stepName) => {
            const feature = findByName(geojsonData.features, stepName, "Point");
            if (!feature) return;
            const props = feature.properties;
            const title = clean(props.CONTENTS_NAME) || "지명 없음";
            const addrNew = clean(props.ADDR_NEW) || "현재 주소 정보 없음";
            const addrOld = clean(props.ADDR_OLD) || "옛 주소 정보 없음";
            const imgUrl = toImageUrl(props.IMG_MAIN_URL);
            const combinedDesc = [toDescHtml(clean(props.VALUE_01)), toDescHtml(clean(props.VALUE_03))].filter(Boolean).join("<br><br>") || "상세 설명이 없습니다.";
            stepNum++;
            const itemNode = document.createElement("div");
            itemNode.className = "mobile-timeline-item";
            itemNode.innerHTML = `
        <div class="timeline-step">
          <span class="step-num">${String(stepNum).padStart(2, "0")}</span>
          <div class="step-line"></div>
        </div>
        <div class="timeline-content">
          <h3 class="timeline-title">${title}</h3>
          ${imgUrl ? `<img src="${imgUrl}" alt="${title}" class="timeline-img" onerror="this.style.display='none'">` : ""}
          <div class="timeline-addr">
            <p><strong>현재:</strong> ${addrNew}</p>
            <p><strong>옛지명:</strong> ${addrOld}</p>
          </div>
          <div class="timeline-desc">${combinedDesc}</div>
        </div>
      `;
            timelineContainer.appendChild(itemNode);
        });
    } catch (error) {
        console.error("모바일 Section 2 데이터를 불러오는 중 오류 발생:", error);
        timelineContainer.innerHTML = '<p class="mobile-empty-msg">데이터를 불러올 수 없습니다.</p>';
    }
}