// 로컬 GeoJSON 로더: GeometryCollection 단일 지오메트리 평탄화, 파일별 1회 요청 후 캐시
const DATA_PATHS = {
    timeTravel: "/assets/data/time-travel.geojson",
    dailyLife: "/assets/data/daily-life.geojson",
};
const cache = {};
// GeometryCollection → 첫 번째 지오메트리, 좌표 누락 시 COORD_X·COORD_Y 기준 Point 생성
function flattenGeometry(feature) {
    const geometry = feature.geometry || {};
    if (geometry.type === "GeometryCollection") return geometry.geometries?.[0] || null;
    if (geometry.type) return geometry;
    const { COORD_X, COORD_Y } = feature.properties || {};
    if (!COORD_X || !COORD_Y) return null;
    return { type: "Point", coordinates: [parseFloat(COORD_X), parseFloat(COORD_Y)] };
}
// 문자열 속성 앞뒤 공백·따옴표 제거
export function clean(value) {
    return String(value ?? "").trim().replace(/^"|"$/g, "").trim();
}
// 상대경로 이미지 → 스마트서울맵 서버 https 절대경로, http 외부 이미지 → weserv 프록시
export function toImageUrl(url) {
    const value = clean(url);
    if (!value || value === "null") return "";
    if (value.startsWith("http://map.seoul.go.kr")) return value.replace("http://", "https://");
    if (value.startsWith("http://")) return "https://images.weserv.nl/?url=" + encodeURIComponent(value);
    if (value.startsWith("http")) return value;
    return "https://map.seoul.go.kr" + (value.startsWith("/") ? "" : "/") + value;
}
// NAME_xx 라벨 키워드 매칭 → 대응 VALUE_xx 반환
export function getLabeledValue(props, keyword) {
    for (let i = 1; i <= 20; i++) {
        const no = String(i).padStart(2, "0");
        if (clean(props[`NAME_${no}`]).includes(keyword)) {
            const value = clean(props[`VALUE_${no}`]);
            if (value && value !== "null") return value;
        }
    }
    return "";
}
async function loadGeoJSON(key) {
    if (!cache[key]) {
        cache[key] = fetch(encodeURI(DATA_PATHS[key]))
            .then((response) => {
                if (!response.ok) throw new Error(`GeoJSON 로드 실패: ${DATA_PATHS[key]} (${response.status})`);
                return response.json();
            })
            .then((data) => ({
                type: "FeatureCollection",
                features: (data.features || [])
                    .map((feature) => ({ ...feature, geometry: flattenGeometry(feature) }))
                    .filter((feature) => feature.geometry),
            }))
            .catch((error) => {
                console.error(error);
                delete cache[key];
                return { type: "FeatureCollection", features: [] };
            });
    }
    return cache[key];
}
// 3·1운동 시간여행 (거점 SUB_ID 1, 시위 장소 3, 중요 지점 4, 경로 LineString)
export const loadTimeTravelData = () => loadGeoJSON("timeTravel");
// 3·1운동 생활 속 현장 (인물 SUB_ID 5)
export const loadDailyLifeData = () => loadGeoJSON("dailyLife");
// 섹션 2 거점 표시 순서 (CONTENTS_NAME 기준, SUB_ID 1)
export const S2_STEP_NAMES = [
    "3·1운동 단일화 합의 장소 - 김성수 숙소 터",
    "중앙고보 숙직실 터",
    "옛 천도교 중앙총부 터",
    "손병희 집터",
    "승동교회",
    "보성사 터",
    "이종일 집터 - 3·1독립선언서 배포지",
    "태화관 터",
    "탑골공원",
    "보신각 앞 3·1운동 만세시위지/한성정부 선포지",
];
// 섹션 3 시위 경로 표시 순서 (CONTENTS_NAME 기준, LineString)
export const S3_ROUTE_NAMES = [
    "동쪽 1대 시위 동선",
    "동쪽 2대 시위 동선",
    "서쪽 1대 시위 동선",
    "서쪽2-㉠대 시위 동선",
    "서쪽 2-㉡대 시위 동선",
    "3월5일 1대 시위 동선",
    "3월5일 2대 시위경로",
];
// CONTENTS_NAME 일치 Feature 조회 (공백 차이 무시)
export function findByName(features, name, geometryType) {
    const key = clean(name).replace(/\s+/g, "");
    return features.find((f) => clean(f.properties.CONTENTS_NAME).replace(/\s+/g, "") === key && (!geometryType || f.geometry.type === geometryType));
}
// 사료 링크: EXTRA_DATA_02 미존재 시 한국근대사료DB 이름 검색 링크
export function getHistoryUrl(props, name) {
    const url = clean(props.EXTRA_DATA_02);
    if (!url.startsWith("http")) return `https://db.history.go.kr/modern/ia/level.do?nameKr=${encodeURIComponent(name)}&orderColumn=person_id&recordCountPerPage=20&pageIndex=1`;
    return url.replace("http://", "https://");
}