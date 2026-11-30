import { loadDailyLifeData, clean, toImageUrl, getLabeledValue, getHistoryUrl } from "/js/data/geojsonLoader.js";
import { getInitialConsonant } from "/js/utils/uiUtils.js";
// Mobile Card 6: 독립의 별들 인물 아카이브 (SUB_ID '5', 이름 검색 + 초성 필터, 상세 모달은 GeoJSON NAME_xx 라벨 값 표시)
const CONSONANTS = [
    "ㄱ",
    "ㄴ",
    "ㄷ",
    "ㄹ",
    "ㅁ",
    "ㅂ",
    "ㅅ",
    "ㅇ",
    "ㅈ",
    "ㅊ",
    "ㅋ",
    "ㅌ",
    "ㅍ",
    "ㅎ",
];
export async function initMobileSection5() {
    const grid = document.getElementById("mobile-activist-grid");
    if (!grid) return;
    const searchInput = document.getElementById("mobile-activist-search");
    const filterBar = document.getElementById("mobile-activist-filters");
    const countLabel = document.getElementById("mobile-activist-count");
    const modal = createActivistModal();
    const modalBody = modal.querySelector(".mobile-modal-body");
    try {
        const geojsonData = await loadDailyLifeData();
        const activists = geojsonData.features
            .filter((f) => clean(f.properties.SUB_ID) === "5" && f.geometry.type === "Point")
            .map((f) => toActivist(f.properties))
            .sort((a, b) => a.name.localeCompare(b.name, "ko-KR"));
        // 1. 초성 필터: 데이터에 존재하는 초성만 버튼 생성
        const usedInitials = new Set(activists.map((a) => a.initial));
        const filters = ["all", ...CONSONANTS.filter((c) => usedInitials.has(c))];
        filterBar.innerHTML = filters
            .map(
                (f) => `
      <button type="button" class="activist-filter" data-filter="${f}" aria-pressed="${f === "all"}">${f === "all" ? "전체" : f}</button>
    `,
            )
            .join("");
        // 상세 모달 열기
        const openProfile = (person) => {
            modalBody.innerHTML = renderProfile(person, person.detail);
            modal.classList.add("active");
        };
        // 2. 인물 카드 렌더링 (전체 1회 생성 후 필터 시 hidden 토글)
        grid.innerHTML = "";
        activists.forEach((person) => {
            const card = document.createElement("button");
            card.type = "button";
            card.className = "mobile-activist-card";
            card.innerHTML = `
        <span class="activist-portrait">
          <span class="activist-monogram" aria-hidden="true">${person.name.charAt(0)}</span>
          ${person.imgUrl
                    ? `<img src="${person.imgUrl}" alt="" loading="lazy" decoding="async"
            onerror="this.closest('.mobile-activist-card').classList.add('is-noimg'); this.remove();">`
                    : ""
                }
        </span>
        <span class="activist-name">${person.name}</span>
      `;
            if (!person.imgUrl) card.classList.add("is-noimg");
            card.addEventListener("click", () => openProfile(person));
            person.card = card;
            grid.appendChild(card);
        });
        // 3. 검색·초성 필터 적용
        let activeFilter = "all";
        const emptyMsg = document.createElement("p");
        emptyMsg.className = "mobile-empty-msg";
        emptyMsg.textContent = "검색 결과가 없습니다.";
        const applyFilter = () => {
            const keyword = searchInput.value.trim();
            let visible = 0;
            activists.forEach((person) => {
                const match =
                    (activeFilter === "all" || person.initial === activeFilter) &&
                    (!keyword || person.name.includes(keyword));
                person.card.hidden = !match;
                if (match) visible++;
            });
            countLabel.textContent = `${visible}명`;
            if (visible === 0) grid.appendChild(emptyMsg);
            else emptyMsg.remove();
        };
        filterBar.addEventListener("click", (e) => {
            const btn = e.target.closest(".activist-filter");
            if (!btn) return;
            activeFilter = btn.dataset.filter;
            filterBar
                .querySelectorAll(".activist-filter")
                .forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
            applyFilter();
        });
        searchInput.addEventListener("input", applyFilter);
        applyFilter();
    } catch (error) {
        console.error("모바일 독립운동가 데이터를 불러오는 중 오류 발생:", error);
        grid.innerHTML =
            '<p class="mobile-empty-msg">데이터를 불러올 수 없습니다.</p>';
    }
}
// GeoJSON 속성 → 인물 데이터 변환 (상세 항목: NAME_xx 라벨 매칭 값)
function toActivist(props) {
    const name = clean(props.CONTENTS_NAME) || "무명 열사";
    return {
        name,
        initial: getInitialConsonant(name),
        imgUrl: toImageUrl(props.IMG_MAIN_URL),
        historyUrl: getHistoryUrl(props, name),
        detail: {
            sinbun: getLabeledValue(props, "신분"),
            sagun: getLabeledValue(props, "사건개요"),
            pangyul: getLabeledValue(props, "판결날"),
            joemyung: getLabeledValue(props, "죄명"),
        },
    };
}
// 상세 모달 마크업
function renderProfile(person, detail) {
    const photo = `
    <div class="activist-profile-photo${person.imgUrl ? "" : " is-noimg"}">
      <span class="activist-monogram" aria-hidden="true">${person.name.charAt(0)}</span>
      ${person.imgUrl ? `<img src="${person.imgUrl}" alt="${person.name} 사진" onerror="this.parentNode.classList.add('is-noimg'); this.remove();">` : ""}
    </div>
  `;
    const rows = [
        ["사건 개요", detail.sagun],
        ["판결일", detail.pangyul],
        ["죄명", detail.joemyung],
    ].filter(([, v]) => v);
    const body = rows.length
        ? `<dl class="activist-profile-info">${rows.map(([k, v]) => `<div class="info-row"><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`
        : '<p class="mobile-modal-status">등록된 상세 정보가 없습니다.</p>';
    const sinbun = detail.sinbun ? `<p class="activist-profile-role">${detail.sinbun}</p>` : "";
    return `
    <article class="activist-profile">
      <header class="activist-profile-head">
        ${photo}
        <div class="activist-profile-meta">
          <span class="activist-profile-label">독립운동가</span>
          <h3 class="mobile-modal-title">${person.name}</h3>
          ${sinbun}
        </div>
      </header>
      ${body}
      <a href="${person.historyUrl}" target="_blank" rel="noopener noreferrer" class="mobile-btn nikh-btn activist-profile-link">한국근대사료DB 기록 보기</a>
    </article>
  `;
}
// 상세 모달(하단 시트) 마크업 1회 생성, 시트 바깥 탭 시 닫기
function createActivistModal() {
    let modal = document.getElementById("mobile-activist-modal");
    if (modal) return modal;
    document.body.insertAdjacentHTML(
        "beforeend",
        `
    <div id="mobile-activist-modal" class="mobile-modal-overlay">
      <div class="mobile-modal-container">
        <button type="button" class="mobile-modal-close" aria-label="닫기">&times;</button>
        <div class="mobile-modal-body"></div>
      </div>
    </div>
  `,
    );
    modal = document.getElementById("mobile-activist-modal");
    const close = () => modal.classList.remove("active");
    modal.querySelector(".mobile-modal-close").addEventListener("click", close);
    modal.addEventListener("click", (e) => {
        if (e.target === modal) close();
    });
    return modal;
}