/**
 * XPARK一日遊 — 行程與周邊停車資料
 * 依地理順路順序（新莊住家 → 青園國小停車 → 桃園 Xpark → 橫山書法藝術館 → 取車返家）編排
 * 所有經緯度皆對齊 OpenStreetMap 實際位置
 */
const TRIP_META = {
  title: "XPARK一日遊",
  subtitle: "新莊出發・青埔一次停車・水生公園與書法藝術慢旅自駕手札",
  date: "2026-12-10",
  dateLabel: "2026/12/10（週四）",
  transport: "單日・自駕汽車",
  departureTime: "10:00",
  defaultCenter: [25.027, 121.333],
  defaultZoom: 11,
  qingpuCenter: [25.0195, 121.2168],
  qingpuZoom: 16,
  routeSummary: "新莊住家 → 青園國小周邊路邊停車 → 步行逛 Xpark（含周邊午餐） → 步行遊橫山書法藝術館 → 取車平安返家",
  alerts: [
    {
      id: "thursday-tips",
      level: "info",
      title: "週四平日出遊小提醒：停車與入場時間",
      message:
        "2026/12/10 為星期四，橫山書法藝術館正常開館（週二休館，16:30 停止售票入場）。青園國小周邊（青昇路、大勇路）平日路邊車位相對好找，建議避開 12:00 與 16:00 放學接送尖峰並留意收費告示；若遇雨天也可改停置地廣場地下停車場（憑 Xpark 成人票可折抵 2 小時）。"
    }
  ]
};

/**
 * 行程附近推薦停車地點（含路邊停車與路外停車場）
 * type: "roadside" (路邊停車) | "garage" (地下/大型停車場)
 */
const NEARBY_PARKING_SPOTS = [
  {
    id: "park-qingyuan-dayong",
    code: "P1",
    type: "roadside",
    typeLabel: "路邊停車",
    badge: "首選・行程中心點",
    name: "青園國小周邊路邊停車格（青昇路・大勇路）",
    shortName: "青園國小路邊停車",
    address: "320桃園市中壢區青昇路123號／大勇路68號周邊",
    mapQuery: "桃園市中壢區青昇路123號",
    coords: [25.01932, 121.21935],
    zoom: 17,
    rate: "平日路邊收費約 $20/小時（以現場標示為準）",
    walkToXpark: "步行至 Xpark 約 7–9 分鐘",
    walkToCalligraphy: "步行至橫山書法館 約 4–5 分鐘",
    nearStops: ["stop-2", "stop-3", "stop-4"],
    tip: "位於 Xpark 與橫山書法藝術館中間，一次停妥即可步行串連兩大景點，免重複移車。請避開校門口家長接送紅黃線區。"
  },
  {
    id: "park-qingsheng-south",
    code: "P2",
    type: "roadside",
    typeLabel: "路邊停車",
    badge: "近 Xpark 備案",
    name: "青昇路南段路邊停車格（近青埔路）",
    shortName: "青昇路南段路邊",
    address: "320桃園市中壢區青昇路與青峰路一帶",
    mapQuery: "25.01694,121.21838",
    coords: [25.01694, 121.21838],
    zoom: 17,
    rate: "平日路邊收費約 $20/小時（另鄰近青昇平面停車場）",
    walkToXpark: "步行至 Xpark 約 6–7 分鐘",
    walkToCalligraphy: "步行至橫山書法館 約 7–8 分鐘",
    nearStops: ["stop-2", "stop-3"],
    tip: "若青園國小正前方停車格較滿，往青昇路南段延伸通常更容易找到路邊停車格，離 Xpark 入口也更近。"
  },
  {
    id: "park-dacheng-dafeng",
    code: "P3",
    type: "roadside",
    typeLabel: "路邊停車",
    badge: "近書法館",
    name: "大成路二段・大豐三街路邊停車格",
    shortName: "大成路二段路邊",
    address: "337桃園市大園區大成路二段與大豐三街周邊",
    mapQuery: "25.02225,121.21945",
    coords: [25.02225, 121.21945],
    zoom: 17,
    rate: "公有路邊收費停車格（約 $20/小時）",
    walkToXpark: "步行至 Xpark 約 11 分鐘",
    walkToCalligraphy: "步行至橫山書法館 約 2–4 分鐘",
    nearStops: ["stop-4"],
    tip: "緊鄰橫山書法藝術公園東側。提醒：館前「大仁路」與「大智路」多為紅線禁停，務必停放於大成路二段或大豐三街合法格位。"
  },
  {
    id: "park-landmark-plaza",
    code: "P4",
    type: "garage",
    typeLabel: "地下停車場",
    badge: "Xpark 共構・可折抵",
    name: "桃園置地廣場地下停車場（Xpark 共構）",
    shortName: "置地廣場停車場",
    address: "320桃園市中壢區春德路101號（由領航北路車道進入）",
    mapQuery: "桃園市中壢區春德路101號",
    coords: [25.01788, 121.21355],
    zoom: 17,
    rate: "半小時 $30；憑 Xpark 成人票可折抵 2 小時（每車限一張）",
    walkToXpark: "電梯直達 Xpark（約 1 分鐘）",
    walkToCalligraphy: "步行至橫山書法館 約 9–10 分鐘",
    nearStops: ["stop-3"],
    tip: "雨天或想少走路的最佳備案！離場前記得於停車場繳費機掃描 Xpark 成人票 QR Code 折抵 2 小時停車費。"
  },
  {
    id: "park-gloria-outlets",
    code: "P5",
    type: "garage",
    typeLabel: "大型停車場",
    badge: "平日優惠・可折抵",
    name: "華泰名品城停車場",
    shortName: "華泰名品城停車場",
    address: "320桃園市中壢區春德路189號（青埔路一段／洽溪路入口）",
    mapQuery: "華泰名品城停車場",
    coords: [25.01593, 121.21487],
    zoom: 17,
    rate: "平日 $30/小時；憑 Xpark 成人票可折抵 2 小時（或會員平日優惠）",
    walkToXpark: "步行連通至 Xpark 約 3–5 分鐘",
    walkToCalligraphy: "步行至橫山書法館 約 11–12 分鐘",
    nearStops: ["stop-3"],
    tip: "車位數充裕，若計畫中午在華泰名品城用餐逛街，可順便依當日消費或會員資格享停車折抵（依現場公告為準）。"
  },
  {
    id: "park-sunlight-theater",
    code: "P6",
    type: "garage",
    typeLabel: "地下停車場",
    badge: "平價・近書法館",
    name: "桃園陽光劇場／KIRI 園區地下停車場",
    shortName: "陽光劇場地下停車場",
    address: "337桃園市大園區領航北路四段216號（大豐四街入口）",
    mapQuery: "桃園陽光劇場地下停車場",
    coords: [25.02425, 121.21840],
    zoom: 17,
    rate: "每小時約 $20（汽車位約 260 格，限高 2.1 公尺）",
    walkToXpark: "步行至 Xpark 約 13 分鐘",
    walkToCalligraphy: "步行至橫山書法館 約 6–8 分鐘",
    nearStops: ["stop-4"],
    tip: "若下午想單獨開車移往橫山書法藝術館且路邊滿位，這裡空間寬敞、收費親民，並可順遊 KIRI 原住民族文創園區。"
  }
];

/**
 * 每一站行程資料
 * category: start | parking | attraction | secondary | return
 */
const ITINERARY_STOPS = [
  {
    id: "stop-1",
    order: 1,
    markerGroup: "home",
    markerLabel: "1·5",
    area: "新莊區",
    category: "start",
    categoryLabel: "出發起點",
    time: "10:00",
    name: "住家出發",
    shortName: "新莊住家",
    address: "242新北市新莊區文聖里建中街47號",
    mapQuery: "242新北市新莊區文聖里建中街47號",
    coords: [25.037055, 121.448254],
    zoom: 16,
    duration: "出發準備",
    travelMode: "driving",
    defaultNote:
      "預計 10:00 準時發車！出發前確認：Xpark 電子票券（如已預購）、行動電源、防風外套（青埔風較大）、雨具與零錢／行動支付。可走台 65 或國道一號接國道二號往大竹／青埔方向。",
    nextLeg: {
      mode: "driving",
      icon: "car",
      label: "自駕前往桃園青埔（青園國小周邊）",
      estimate: "約 40–50 分鐘・約 34 公里"
    }
  },
  {
    id: "stop-2",
    order: 2,
    markerGroup: "qingyuan",
    markerLabel: "2",
    area: "桃園青埔",
    category: "parking",
    categoryLabel: "停車地點",
    time: "10:50",
    name: "青園國小（周邊路邊停車）",
    shortName: "青園國小停車",
    address: "320桃園市中壢區青昇路123號（青園國小周邊路邊停車）",
    mapQuery: "桃園市中壢區青園國小",
    coords: [25.01873, 121.21865],
    zoom: 17,
    duration: "停放車輛（約 10 分鐘）",
    travelMode: "driving",
    hours: "路邊停車格全天開放・平日留意收費時段與校門接送區",
    parkingIds: ["park-qingyuan-dayong", "park-qingsheng-south"],
    defaultNote:
      "超順路停車點！青園國小剛好夾在 Xpark（步行 7–9 分鐘）與橫山書法藝術館（步行 4–5 分鐘）之間，停好車即可輕鬆步行玩整天。停妥後建議拍下路燈編號或門牌，回程取車更安心。",
    nextLeg: {
      mode: "walking",
      icon: "walk",
      label: "沿青昇路、春德路步行至 Xpark",
      estimate: "步行約 7–9 分鐘・約 550 公尺"
    }
  },
  {
    id: "stop-3",
    order: 3,
    markerGroup: "xpark",
    markerLabel: "3",
    area: "桃園青埔",
    category: "attraction",
    categoryLabel: "主要行程",
    time: "11:05",
    name: "桃園 Xpark 都會型水生公園",
    shortName: "桃園 Xpark",
    address: "320桃園市中壢區春德路105號（置地廣場・桃園）",
    mapQuery: "Xpark 桃園市中壢區春德路105號",
    coords: [25.01719, 121.21407],
    zoom: 17,
    duration: "建議停留 2.5 – 3 小時（含周邊午餐）",
    travelMode: "walking",
    hours: "週日至週五 10:00 – 18:00（17:00 停止入場）",
    parkingIds: ["park-qingyuan-dayong", "park-landmark-plaza", "park-gloria-outlets"],
    defaultNote:
      "館內共 13 大展區，必拍「福爾摩沙」巨型大水槽、「癒見水母」萬花筒光影與「企鵝奇遇」Xcafe 咖啡廳！逛完約 13:00 可直接在共構的置地廣場美食街，或步行 3 分鐘到華泰名品城享用午餐。",
    nextLeg: {
      mode: "walking",
      icon: "walk",
      label: "散步前往橫山書法藝術館（途經青園國小旁）",
      estimate: "步行約 9–11 分鐘・約 750 公尺"
    }
  },
  {
    id: "stop-4",
    order: 4,
    markerGroup: "calligraphy",
    markerLabel: "4",
    area: "桃園青埔",
    category: "secondary",
    categoryLabel: "次要行程",
    time: "14:15",
    name: "桃園橫山書法藝術館",
    shortName: "橫山書法藝術館",
    address: "337桃園市大園區大仁路100號（橫山書法藝術公園內）",
    mapQuery: "桃園市大園區大仁路100號 橫山書法藝術館",
    coords: [25.02098, 121.21851],
    zoom: 17,
    duration: "建議停留 1.5 – 2 小時",
    travelMode: "walking",
    hours: "09:30 – 17:00（16:30 停止售票・週二休館，12/10 正常開放）",
    warningBadge: "提醒：16:30 停止售票入場、17:00 閉館；若改開車至館旁，大仁路全線多為紅線禁停，請停大成路二段路邊格位或附近停車場。",
    parkingIds: ["park-qingyuan-dayong", "park-dacheng-dafeng", "park-sunlight-theater"],
    defaultNote:
      "全台首座官方經營的書法藝術主題館，建築以「硯台」與「墨池」為設計靈感，清水模倒映在埤塘水面上超有氣質！參觀完展覽可在湖畔步道散步拍照、喝杯咖啡放空，16:15 左右再慢慢走回青園國小取車。",
    nextLeg: {
      mode: "driving",
      icon: "car",
      label: "步行 4 分鐘回青園國小取車，開車返回新莊",
      estimate: "步行 4 分鐘 ＋ 自駕約 45–55 分鐘"
    }
  },
  {
    id: "stop-5",
    order: 5,
    markerGroup: "home",
    markerLabel: "1·5",
    area: "新莊區",
    category: "return",
    categoryLabel: "平安賦歸",
    time: "16:20",
    name: "回程・返抵住家",
    shortName: "返抵新莊住家",
    address: "242新北市新莊區文聖里建中街47號",
    mapQuery: "242新北市新莊區文聖里建中街47號",
    coords: [25.037055, 121.448254],
    zoom: 16,
    duration: "預計 17:15 抵達",
    travelMode: "driving",
    defaultNote:
      "約 16:20 由青園國小取車出發，趁傍晚尖峰塞車前上國道二號接國道一號北返，預計 17:15 左右返抵新莊住家。記得檢查路邊停車繳費單或行動支付扣款狀態，圓滿結束充實的一日遊！",
    nextLeg: null
  }
];
