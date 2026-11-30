import { createMap, createMarker, createPopup, setViewWithOffset, refreshMapSize } from "/js/utils/mapUtils.js";
// Section 1: 시대의 부름 (OSM 지도 4개 + 자동 슬라이더, center: [경도, 위도])
export function initSection1() {
    const mapConfigsS1 = [
        {
            id: "map-s1-1",
            center: [126.985, 37.5562],
            zoom: 15,
            title: "남산 통감관저 터",
            address: "서울특별시 중구 예장동 2-1",
            desc: "1910년 <한일강제병합조약>을 조인했던 뼈아픈 역사의 현장입니다.",
            imgUrl: "/assets/images/history/march-first-movement/201-namsan-residence-past.jpg",
            caption: "남산 총독관저(옛 통감관저)",
        },
        {
            id: "map-s1-2",
            center: [126.976542945622, 37.5650416322942],
            zoom: 15,
            title: "덕수궁 대한문",
            address: "서울특별시 중구 세종대로 99",
            desc: "고종 황제의 장례일에 대한문 앞에 모인 사람들의 모습이다. 대한문은 고종 황제가 기거하던 덕수궁의 정문이다.",
            imgUrl: "/assets/images/history/march-first-movement/202-daehanmun-funeral.jpg",
            caption: "고종황제 장례식에 대한문 앞에 모인 사람들",
        },
        {
            id: "map-s1-3",
            center: [139.7544, 35.6989],
            zoom: 15,
            title: "도쿄 YMCA",
            address: "일본 도쿄도 지요다구 간다사루가쿠초 2-5-5",
            desc: "1919년 2월 8일 일본 도쿄의 기독교청년회관에서 조선인 유학생들이 발표한 독립선언서이다.<br>한일 병합조약 폐지와 조선의 독립 선언, 민족대회 소집과 만국평화회의에 민족대표 파견을 요구했다.",
            imgUrl: "/assets/images/history/march-first-movement/203-declaration-feb-8.jpg",
            caption: "2.8독립선언서",
        },
        {
            id: "map-s1-4",
            center: [2.3522, 48.8566],
            zoom: 8,
            title: "파리 강화 회의장",
            address: "프랑스 일드프랑스 파리 7구 케도르세 37",
            desc: "파리강화회의 한국대표 특사 김규식이 미국대통령 윌슨에게 보낸 편지이다.<br>일제의 주권 찬탈을 폭로하고, 한국 독립의 정당성과 당위성을 주장했다.",
            imgUrl: "/assets/images/history/march-first-movement/204-kim-kyusik-letter.jpg",
            caption: "김규식이 윌슨에게 보낸 편지",
        },
    ];
    const mapInstances = [];
    // 1. 지도 4개 생성 (펄스 마커 + 상시 노출 팝업)
    mapConfigsS1.forEach((config) => {
        if (!document.getElementById(config.id)) return;
        const map = createMap(config.id, { center: config.center, zoom: config.zoom });
        createMarker(map, config.center, { className: "custom-marker-wrapper", html: '<div class="map-pulse"></div>', size: [14, 14] });
        const popup = createPopup(map, { className: "sc1-map-popup", offset: [0, -10] });
        popup.open(config.center, `
      <div class="sc1-popup-inner">
        <h3>${config.title}</h3>
        <span class="sc1-pop-addr">${config.address}</span><br>
        <div class="sc1-pop-img-wrapper">
          <img src="${config.imgUrl}" alt="${config.title}" class="sc1-pop-img">
          <div class="sc1-img-overlay"><span>클릭하여 상세 정보 보기</span></div>
        </div>
      </div>
    `);
        // 팝업 사진 클릭 시 전역 모달 호출 (캡션: 제목 + 설명)
        const popupImg = popup.content.querySelector(".sc1-pop-img");
        if (popupImg && config.imgUrl) {
            popupImg.style.cursor = "pointer";
            popupImg.addEventListener("click", () => {
                const richCaption = `
          <div class="sc1-modal-caption">
            <strong class="sc1-modal-title">${config.caption || config.title}</strong>
            <p class="sc1-modal-desc">${config.desc}</p>
          </div>
        `;
                if (window.openGlobalModal) window.openGlobalModal(config.imgUrl, richCaption);
            });
        }
        // 팝업 공간 확보용 Y -70px 오프셋 (마커가 화면 중심 아래 표시)
        setViewWithOffset(map, config.center, config.zoom, { dy: -70 });
        mapInstances.push(map);
    });
    // 2. 슬라이드 및 타이머 제어
    const slides = document.querySelectorAll(".sc1-slide");
    const dots = document.querySelectorAll(".sc1-dot");
    const playPauseBtn = document.getElementById("sc1-play-pause");
    const playPauseIcon = playPauseBtn.querySelector(".material-symbols-outlined");
    let currentIdx = 0;
    let slideInterval;
    let isPlaying = true;
    function goToSlide(index) {
        slides[currentIdx].classList.remove("active");
        dots[currentIdx].classList.remove("active");
        currentIdx = index;
        slides[currentIdx].classList.add("active");
        dots[currentIdx].classList.add("active");
        setTimeout(() => {
            if (mapInstances[currentIdx]) refreshMapSize(mapInstances[currentIdx]);
        }, 1000);
    }
    function startAutoSlide() {
        slideInterval = setInterval(() => goToSlide((currentIdx + 1) % slides.length), 5000);
        isPlaying = true;
        playPauseIcon.textContent = "||";
    }
    function stopAutoSlide() {
        clearInterval(slideInterval);
        isPlaying = false;
        playPauseIcon.textContent = "▶";
    }
    playPauseBtn.addEventListener("click", () => {
        if (isPlaying) stopAutoSlide();
        else startAutoSlide();
    });
    dots.forEach((dot, index) => {
        dot.addEventListener("click", () => {
            goToSlide(index);
            if (isPlaying) {
                clearInterval(slideInterval);
                startAutoSlide();
            }
        });
    });
    startAutoSlide();
}