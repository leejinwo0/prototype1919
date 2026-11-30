import { loadTimeTravelData, clean } from "/js/data/geojsonLoader.js";
// Mobile Card 5: 역사의 현장 장소 목록 + 상세 모달 (SUB_ID '4' 중요 지점 hub / '3' 시위 장소 site, 탭 필터 + 하단 시트 모달)
const CATEGORY_LABEL = { hub: "중요 지점", site: "시위 장소" };
export async function initMobileSection4() {
    const placeList = document.getElementById("mobile-s4-list");
    const tabs = document.querySelectorAll(".mobile-place-tab");
    if (!placeList) return;
    const modal = createPlaceModal();
    const modalBody = modal.querySelector(".mobile-modal-body");
    try {
        const geojsonData = await loadTimeTravelData();
        // 1. 장소 데이터 분류 (PC section4와 동일 필드·기본 문구)
        const places = { hub: [], site: [] };
        geojsonData.features.forEach((feature) => {
            const props = feature.properties;
            const subId = clean(props.SUB_ID);
            if (feature.geometry.type !== "Point") return;
            const name = clean(props.CONTENTS_NAME) || "알 수 없는 장소";
            const address = clean(props.ADDR_NEW) || clean(props.ADDR_OLD) || "주소 정보 없음";
            const desc = clean(props.VALUE_03) || clean(props.VALUE_01) || "상세 설명이 없습니다.";
            const place = { name, address, desc };
            if (subId === "4") places.hub.push(place);
            else if (subId === "3") places.site.push(place);
        });
        // 2. 탭 라벨에 장소 수 표시
        tabs.forEach((tab) => {
            const count = tab.querySelector(".mobile-place-count");
            if (count) count.textContent = places[tab.dataset.filter].length;
        });
        // 3. 목록 렌더링
        const renderList = (key) => {
            placeList.innerHTML = "";
            placeList.dataset.category = key;
            if (places[key].length === 0) {
                placeList.innerHTML =
                    '<li class="mobile-empty-msg">표시할 장소가 없습니다.</li>';
                return;
            }
            places[key].forEach((place, index) => {
                const li = document.createElement("li");
                li.className = "mobile-place-item";
                li.innerHTML = `
          <button type="button" class="mobile-place-btn">
            <span class="mobile-place-num">${String(index + 1).padStart(2, "0")}</span>
            <span class="mobile-place-text">
              <strong class="mobile-place-name">${place.name}</strong>
              <span class="mobile-place-addr">${place.address}</span>
            </span>
            <span class="mobile-place-arrow" aria-hidden="true">›</span>
          </button>
        `;
                li.querySelector("button").addEventListener("click", () =>
                    openPlace(place, key),
                );
                placeList.appendChild(li);
            });
        };
        // 4. 상세 모달 (PC 팝업과 동일 구성: 이름·주소·설명·외부 링크)
        const openPlace = (place, key) => {
            modalBody.innerHTML = `
        <div class="mobile-place-detail" data-category="${key}">
          <span class="mobile-place-badge">${CATEGORY_LABEL[key]}</span>
          <h3 class="mobile-modal-title">${place.name}</h3>
          <p class="mobile-place-detail-addr">${place.address}</p>
          <div class="mobile-place-detail-desc">${place.desc.replace(/\n/g, "<br>")}</div>
          <div class="mobile-card-btns">
            <a href="https://history.seoul.go.kr/" target="_blank" rel="noopener noreferrer" class="mobile-btn history-btn">역사편찬원</a>
          </div>
        </div>
      `;
            modal.classList.add("active");
        };
        // 5. 탭 전환 (aria-selected 동기화)
        tabs.forEach((tab) => {
            tab.addEventListener("click", () => {
                tabs.forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
                renderList(tab.dataset.filter);
                placeList.scrollTop = 0;
            });
        });
        renderList("hub");
    } catch (error) {
        console.error("모바일 Section 4 데이터를 불러오는 중 오류 발생:", error);
        placeList.innerHTML =
            '<li class="mobile-empty-msg">데이터를 불러올 수 없습니다.</li>';
    }
}
// 장소 상세 모달(하단 시트) 마크업 1회 생성 / 스타일: index-mobile.css 공통 하단 시트 모달 클래스 재사용
function createPlaceModal() {
    let modal = document.getElementById("mobile-place-modal");
    if (modal) return modal;
    document.body.insertAdjacentHTML(
        "beforeend",
        `
    <div id="mobile-place-modal" class="mobile-modal-overlay">
      <div class="mobile-modal-container">
        <button type="button" class="mobile-modal-close" aria-label="닫기">&times;</button>
        <div class="mobile-modal-body"></div>
      </div>
    </div>
  `,
    );
    modal = document.getElementById("mobile-place-modal");
    const close = () => modal.classList.remove("active");
    modal.querySelector(".mobile-modal-close").addEventListener("click", close);
    modal.addEventListener("click", (e) => {
        if (e.target === modal) close();
    }); // 시트 바깥 탭 시 닫기
    return modal;
}