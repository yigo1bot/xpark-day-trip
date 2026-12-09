/**
 * XPARK一日遊 — 互動時間軸、周邊停車標示與 Leaflet 地圖核心邏輯
 */
(function () {
  "use strict";

  const STORAGE_KEY = "xpark_day_trip_itinerary_v1";

  // Application State
  const state = {
    activeStopId: ITINERARY_STOPS[0].id,
    activeParkingId: null,
    filter: "all",
    parkingTypeFilter: "all",
    showReturnRoute: true,
    showParkingMarkers: true,
    notes: {},
    done: {},
    dismissedAlerts: {}
  };

  // Leaflet References
  let map = null;
  let outboundLine = null;
  let returnLine = null;
  let parkingLayerGroup = null;
  const markerByGroup = new Map();
  const parkingMarkerById = new Map();

  // DOM References
  const els = {
    header: document.getElementById("siteHeader"),
    tripTitle: document.getElementById("tripTitle"),
    tripDateLabel: document.getElementById("tripDateLabel"),
    introRouteFlow: document.getElementById("introRouteFlow"),
    progressText: document.getElementById("progressText"),
    progressBarFill: document.getElementById("progressBarFill"),
    fullRouteBtn: document.getElementById("fullRouteBtn"),
    resetDataBtn: document.getElementById("resetDataBtn"),
    alertsContainer: document.getElementById("alertsContainer"),
    timelineList: document.getElementById("timelineList"),
    parkingDirectory: document.getElementById("parkingDirectory"),
    parkingCardsGrid: document.getElementById("parkingCardsGrid"),
    fitAllBtn: document.getElementById("fitAllBtn"),
    focusQingpuBtn: document.getElementById("focusQingpuBtn"),
    toggleParkingBtn: document.getElementById("toggleParkingBtn"),
    toggleReturnRouteBtn: document.getElementById("toggleReturnRouteBtn"),
    prevStopBtn: document.getElementById("prevStopBtn"),
    nextStopBtn: document.getElementById("nextStopBtn"),
    activeBarStep: document.getElementById("activeBarStep"),
    activeBarTime: document.getElementById("activeBarTime"),
    activeBarName: document.getElementById("activeBarName"),
    activeBarAddr: document.getElementById("activeBarAddr"),
    activeBarGmaps: document.getElementById("activeBarGmaps"),
    toast: document.getElementById("toast"),
    mapColumn: document.querySelector(".map-column")
  };

  /* --------------------------------------------------------------------------
     Utilities
     -------------------------------------------------------------------------- */

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.notes && typeof parsed.notes === "object") state.notes = parsed.notes;
      if (parsed.done && typeof parsed.done === "object") state.done = parsed.done;
      if (parsed.dismissedAlerts && typeof parsed.dismissedAlerts === "object") {
        state.dismissedAlerts = parsed.dismissedAlerts;
      }
    } catch (err) {
      console.warn("讀取本地儲存失敗：", err);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          notes: state.notes,
          done: state.done,
          dismissedAlerts: state.dismissedAlerts
        })
      );
    } catch (err) {
      console.warn("寫入本地儲存失敗：", err);
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function buildGoogleMapsNavUrl(place, forcedMode) {
    const destination = encodeURIComponent(place.mapQuery || place.address);
    const mode = forcedMode || (place.travelMode === "walking" ? "walking" : "driving");
    return `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=${mode}`;
  }

  function buildFullRouteUrl() {
    const origin = encodeURIComponent(ITINERARY_STOPS[0].mapQuery);
    const destination = encodeURIComponent(ITINERARY_STOPS[ITINERARY_STOPS.length - 1].mapQuery);
    // Driving waypoint: 青園國小（一次停車點）
    const waypoints = [ITINERARY_STOPS[1].mapQuery].map(encodeURIComponent).join("|");
    return `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&waypoints=${waypoints}&travelmode=driving`;
  }

  let toastTimer = null;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove("is-show");
    }, 2200);
  }

  function autoResizeTextarea(textarea) {
    textarea.style.height = "auto";
    textarea.style.height = Math.max(44, textarea.scrollHeight) + "px";
  }

  function syncStickyOffsets() {
    if (!els.header || !els.mapColumn) return;
    const h = Math.round(els.header.getBoundingClientRect().height);
    document.documentElement.style.setProperty("--header-h", `${h}px`);
    if (window.innerWidth >= 960) {
      els.mapColumn.style.top = `${h + 18}px`;
    } else if (document.body.dataset.mobileView === "split") {
      els.mapColumn.style.top = `${h}px`;
    } else {
      els.mapColumn.style.top = "0px";
    }
  }

  function getParkingById(id) {
    return NEARBY_PARKING_SPOTS.find((p) => p.id === id);
  }

  /* --------------------------------------------------------------------------
     Render Alerts & Progress
     -------------------------------------------------------------------------- */

  function renderAlerts() {
    const activeAlerts = (TRIP_META.alerts || []).filter((a) => !state.dismissedAlerts[a.id]);
    if (activeAlerts.length === 0) {
      els.alertsContainer.innerHTML = "";
      els.alertsContainer.style.display = "none";
      return;
    }

    els.alertsContainer.style.display = "flex";
    els.alertsContainer.innerHTML = activeAlerts
      .map((alert) => {
        const isWarning = alert.level === "warning";
        const iconSvg = isWarning
          ? `<svg class="alert-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3L2 20h20L12 3Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>
              <line x1="12" y1="9.5" x2="12" y2="14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              <circle cx="12" cy="17.2" r="1.1" fill="currentColor"/>
            </svg>`
          : `<svg class="alert-icon" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="1.9"/>
              <line x1="12" y1="10.5" x2="12" y2="16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              <circle cx="12" cy="7.5" r="1.1" fill="currentColor"/>
            </svg>`;
        return `
          <div class="alert-card ${isWarning ? "alert-card--warning" : ""}" role="note">
            ${iconSvg}
            <div class="alert-body">
              <strong>${escapeHtml(alert.title)}</strong>
              <span>${escapeHtml(alert.message)}</span>
            </div>
            <button type="button" class="alert-dismiss" data-dismiss-alert="${escapeHtml(alert.id)}" aria-label="關閉提醒">
              <svg class="icon" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
            </button>
          </div>
        `;
      })
      .join("");
  }

  function updateProgress() {
    const total = ITINERARY_STOPS.length;
    const completed = ITINERARY_STOPS.filter((s) => Boolean(state.done[s.id])).length;
    const pct = Math.round((completed / total) * 100);
    els.progressText.textContent = `已完成 ${completed} / ${total} 站`;
    els.progressBarFill.style.width = `${pct}%`;
  }

  /* --------------------------------------------------------------------------
     Render Timeline Cards & Nearby Parking Strips
     -------------------------------------------------------------------------- */

  function getFilteredStops() {
    if (state.filter === "qingpu") {
      return ITINERARY_STOPS.filter((s) => s.area === "桃園青埔");
    }
    if (state.filter === "remaining") {
      return ITINERARY_STOPS.filter((s) => !state.done[s.id]);
    }
    if (state.filter === "parking") {
      return [];
    }
    return ITINERARY_STOPS;
  }

  function renderLegHtml(leg) {
    if (!leg) return "";
    const isWalk = leg.mode === "walking";
    const iconSvg = isWalk
      ? `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="13" cy="4.5" r="1.8" fill="currentColor"/><path d="M10.5 21l1.5-5.5 2.5 2v3.5M9 12.5l2.2-3.5 3.3 1.2 1.8 2.8M7.5 16.5l2-3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      : `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 17h14M6 12l1.6-4.5A2 2 0 0 1 9.5 6h5a2 2 0 0 1 1.9 1.5L18 12m-13 0h14a1.5 1.5 0 0 1 1.5 1.5V16a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1v-2.5A1.5 1.5 0 0 1 5 12Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    return `
      <div class="leg-connector" aria-label="${escapeHtml(leg.label)} ${escapeHtml(leg.estimate)}">
        <div class="leg-pill ${isWalk ? "leg-pill--walk" : ""}">
          ${iconSvg}
          <span>${escapeHtml(leg.label)}</span>
          <span class="leg-estimate">${escapeHtml(leg.estimate)}</span>
        </div>
      </div>
    `;
  }

  function renderInlineParkingHtml(stop) {
    if (!stop.parkingIds || stop.parkingIds.length === 0) return "";
    const items = stop.parkingIds
      .map(getParkingById)
      .filter(Boolean);
    if (items.length === 0) return "";

    const rowsHtml = items
      .map((p) => {
        const navUrl = buildGoogleMapsNavUrl(p, "driving");
        const walkInfo =
          stop.id === "stop-4" ? p.walkToCalligraphy : p.walkToXpark;
        return `
          <div class="nearby-parking-row">
            <div class="nearby-parking-info">
              <div class="nearby-parking-top">
                <span class="ptype-badge ptype-badge--${p.type}">${escapeHtml(p.typeLabel)}</span>
                <span>${escapeHtml(p.shortName)}</span>
              </div>
              <div class="nearby-parking-sub">${escapeHtml(walkInfo)}</div>
            </div>
            <div class="nearby-parking-btns">
              <button
                type="button"
                class="mini-action-btn"
                data-focus-parking="${p.id}"
                title="在地圖上查看此停車點"
              >
                地圖 ${escapeHtml(p.code)}
              </button>
              <a
                class="mini-action-btn mini-action-btn--nav"
                href="${navUrl}"
                target="_blank"
                rel="noopener noreferrer"
                data-stop-propagation="true"
                title="開啟 Google Maps 導航至停車地點"
              >
                導航
              </a>
            </div>
          </div>
        `;
      })
      .join("");

    return `
      <div class="nearby-parking-box">
        <p class="nearby-parking-title">
          <span class="legend-badge-p">P</span>
          <span>附近方便停車推薦（含路邊停車）</span>
        </p>
        <div class="nearby-parking-list">
          ${rowsHtml}
        </div>
      </div>
    `;
  }

  function renderTimeline() {
    const isParkingOnly = state.filter === "parking";
    els.timelineList.classList.toggle("is-hidden", isParkingOnly);

    const showParkingDir = state.filter === "all" || state.filter === "parking";
    els.parkingDirectory.classList.toggle("is-hidden", !showParkingDir);
    els.parkingDirectory.classList.toggle("is-solo", isParkingOnly);

    if (isParkingOnly) {
      renderParkingDirectory();
      return;
    }

    const stops = getFilteredStops();

    if (stops.length === 0) {
      els.timelineList.innerHTML = `
        <li class="empty-filter-state">
          太棒了！目前所有行程站點都已造訪完成 🎉<br />
          點擊上方「全部行程」可重新檢視完整手札。
        </li>
      `;
      return;
    }

    const html = stops
      .map((stop, idx) => {
        const isActive = stop.id === state.activeStopId && !state.activeParkingId;
        const isDone = Boolean(state.done[stop.id]);
        const noteValue = Object.prototype.hasOwnProperty.call(state.notes, stop.id)
          ? state.notes[stop.id]
          : stop.defaultNote;
        const isEdited =
          Object.prototype.hasOwnProperty.call(state.notes, stop.id) &&
          state.notes[stop.id] !== stop.defaultNote;
        const navUrl = buildGoogleMapsNavUrl(stop);
        const navLabel =
          stop.travelMode === "walking" ? "Google Maps 步行導航" : "Google Maps 導航";
        const showConnector = idx < stops.length - 1 && state.filter === "all";

        return `
        <li class="timeline-item" data-stop-item="${stop.id}">
          <article
            class="stop-card ${isActive ? "is-active" : ""} ${isDone ? "is-done" : ""}"
            data-stop-id="${stop.id}"
            tabindex="0"
            aria-current="${isActive ? "true" : "false"}"
          >
            <div class="card-header">
              <div class="card-title-group">
                <div class="step-badge step-badge--${stop.category}" aria-hidden="true">${stop.order}</div>
                <div class="card-heading">
                  <div class="card-meta-line">
                    <span class="stop-time">${escapeHtml(stop.time)}</span>
                    <span class="category-tag category-tag--${stop.category}">${escapeHtml(stop.categoryLabel)}</span>
                    <span class="area-tag">${escapeHtml(stop.area)}</span>
                  </div>
                  <h2 class="stop-name">${escapeHtml(stop.name)}</h2>
                </div>
              </div>

              <button
                type="button"
                class="done-toggle ${isDone ? "is-checked" : ""}"
                data-toggle-done="${stop.id}"
                aria-pressed="${isDone ? "true" : "false"}"
                title="${isDone ? "取消已造訪標記" : "標記為已造訪"}"
              >
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
                <span>${isDone ? "已造訪" : "打卡"}</span>
              </button>
            </div>

            <div class="card-details">
              <div class="detail-row">
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 21s-7-5.5-7-11a7 7 0 1 1 14 0c0 5.5-7 11-7 11Z" fill="none" stroke="currentColor" stroke-width="1.8"/>
                  <circle cx="12" cy="10" r="2.4" fill="none" stroke="currentColor" stroke-width="1.8"/>
                </svg>
                <span class="address-text">${escapeHtml(stop.address)}</span>
                <button
                  type="button"
                  class="copy-addr-btn"
                  data-copy-addr="${escapeHtml(stop.address)}"
                  title="複製地址"
                >
                  複製
                </button>
              </div>

              <div class="stay-pill-row">
                <span class="info-chip">
                  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><polyline points="12 7 12 12 15.5 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
                  <span>停留時間：<strong>${escapeHtml(stop.duration)}</strong></span>
                </span>
                ${
                  stop.hours
                    ? `<span class="info-chip">
                        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><line x1="12" y1="8" x2="12" y2="12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="15.5" r="0.9" fill="currentColor"/></svg>
                        <span>${escapeHtml(stop.hours)}</span>
                      </span>`
                    : ""
                }
              </div>

              ${
                stop.warningBadge
                  ? `<div class="inline-warning">
                      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3L2 20h20L12 3Z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><line x1="12" y1="9.5" x2="12" y2="14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17.2" r="1.1" fill="currentColor"/></svg>
                      <span>${escapeHtml(stop.warningBadge)}</span>
                    </div>`
                  : ""
              }

              ${renderInlineParkingHtml(stop)}

              <div class="note-box">
                <div class="note-header">
                  <label class="note-label" for="note-${stop.id}">
                    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
                    手札備註（可自由編輯）
                  </label>
                  <div class="note-actions">
                    <span class="note-saved-hint" id="saved-${stop.id}">已儲存</span>
                    ${
                      isEdited
                        ? `<button type="button" class="note-reset-btn" data-reset-note="${stop.id}">恢復預設</button>`
                        : ""
                    }
                  </div>
                </div>
                <textarea
                  id="note-${stop.id}"
                  class="note-textarea"
                  data-note-input="${stop.id}"
                  rows="2"
                  placeholder="輸入停車格號碼、門票資訊、想吃餐廳或隨手筆記..."
                >${escapeHtml(noteValue)}</textarea>
              </div>
            </div>

            <div class="card-actions">
              <a
                class="btn btn--gmaps"
                href="${navUrl}"
                target="_blank"
                rel="noopener noreferrer"
                data-stop-propagation="true"
              >
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                  <polygon points="3 11 22 2 13 21 11 13 3 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
                </svg>
                <span>${navLabel}</span>
              </a>
              <button
                type="button"
                class="btn btn--locate"
                data-locate-stop="${stop.id}"
                title="在地圖上定位此景點"
              >
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.9"/>
                  <path d="M12 2v3m0 14v3M2 12h3m14 0h3" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
                </svg>
                <span>地圖定位</span>
              </button>
            </div>
          </article>
          ${showConnector ? renderLegHtml(stop.nextLeg) : ""}
        </li>
      `;
      })
      .join("");

    els.timelineList.innerHTML = html;
    els.timelineList.querySelectorAll(".note-textarea").forEach(autoResizeTextarea);

    if (showParkingDir) {
      renderParkingDirectory();
    }
  }

  /* --------------------------------------------------------------------------
     Render Dedicated Parking Directory Cards
     -------------------------------------------------------------------------- */

  function renderParkingDirectory() {
    const spots =
      state.parkingTypeFilter === "all"
        ? NEARBY_PARKING_SPOTS
        : NEARBY_PARKING_SPOTS.filter((p) => p.type === state.parkingTypeFilter);

    els.parkingCardsGrid.innerHTML = spots
      .map((p) => {
        const isActive = state.activeParkingId === p.id;
        const navUrl = buildGoogleMapsNavUrl(p, "driving");
        return `
          <article
            class="parking-card ${isActive ? "is-active" : ""}"
            data-parking-card="${p.id}"
            tabindex="0"
          >
            <div class="parking-card-top">
              <div class="parking-code-badge parking-code-badge--${p.type}" aria-hidden="true">${escapeHtml(p.code)}</div>
              <div class="parking-card-head">
                <div class="parking-tags">
                  <span class="ptype-badge ptype-badge--${p.type}">${escapeHtml(p.typeLabel)}</span>
                  <span class="parking-highlight-tag">${escapeHtml(p.badge)}</span>
                </div>
                <h3 class="parking-name">${escapeHtml(p.name)}</h3>
              </div>
            </div>

            <div class="parking-meta-list">
              <div class="detail-row">
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 21s-7-5.5-7-11a7 7 0 1 1 14 0c0 5.5-7 11-7 11Z" fill="none" stroke="currentColor" stroke-width="1.8"/>
                  <circle cx="12" cy="10" r="2.4" fill="none" stroke="currentColor" stroke-width="1.8"/>
                </svg>
                <span class="address-text">${escapeHtml(p.address)}</span>
              </div>
              <div>費率參考：<strong>${escapeHtml(p.rate)}</strong></div>
              <div class="parking-distances">
                <span class="dist-pill">🐠 ${escapeHtml(p.walkToXpark)}</span>
                <span class="dist-pill">🖌️ ${escapeHtml(p.walkToCalligraphy)}</span>
              </div>
              <p class="parking-tip">${escapeHtml(p.tip)}</p>
            </div>

            <div class="parking-card-actions">
              <a
                class="btn btn--primary"
                href="${navUrl}"
                target="_blank"
                rel="noopener noreferrer"
                data-stop-propagation="true"
              >
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                  <polygon points="3 11 22 2 13 21 11 13 3 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
                </svg>
                <span>Google Maps 導航</span>
              </a>
              <button
                type="button"
                class="btn btn--ghost"
                data-focus-parking="${p.id}"
              >
                地圖定位
              </button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  /* --------------------------------------------------------------------------
     Leaflet Interactive Map (OpenStreetMap)
     -------------------------------------------------------------------------- */

  function createMarkerIcon(stop, isActive, isDone) {
    return L.divIcon({
      className: "custom-marker-wrapper",
      html: `<div class="custom-pin custom-pin--${stop.category} ${isActive ? "is-active" : ""} ${
        isDone ? "is-done" : ""
      }"><span class="custom-pin__label">${escapeHtml(stop.markerLabel)}</span></div>`,
      iconSize: [36, 36],
      iconAnchor: [18, 36],
      popupAnchor: [0, -34]
    });
  }

  function createParkingIcon(parking, isActive) {
    return L.divIcon({
      className: "custom-marker-wrapper",
      html: `<div class="parking-pin parking-pin--${parking.type} ${isActive ? "is-active" : ""}">${escapeHtml(
        parking.code
      )}</div>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      popupAnchor: [0, -14]
    });
  }

  function buildStopPopupHtml(stop) {
    const navUrl = buildGoogleMapsNavUrl(stop);
    const siblings = ITINERARY_STOPS.filter((s) => s.markerGroup === stop.markerGroup);
    const otherStop = siblings.find((s) => s.id !== stop.id);

    return `
      <div class="popup-card">
        <div class="popup-kicker">
          <span>第 ${stop.order} 站 · ${escapeHtml(stop.time)}</span>
          <span>· ${escapeHtml(stop.categoryLabel)}</span>
        </div>
        <h3 class="popup-title">${escapeHtml(stop.name)}</h3>
        <p class="popup-addr">${escapeHtml(stop.address)}</p>
        <div class="popup-stay">⏱ ${escapeHtml(stop.duration)}</div>
        <div class="popup-footer">
          <a class="popup-nav-link" href="${navUrl}" target="_blank" rel="noopener noreferrer">
            Google Maps 導航
          </a>
          ${
            otherStop
              ? `<button type="button" class="popup-switch-btn" data-popup-switch="${otherStop.id}">
                  看第 ${otherStop.order} 站
                </button>`
              : ""
          }
        </div>
      </div>
    `;
  }

  function buildParkingPopupHtml(parking) {
    const navUrl = buildGoogleMapsNavUrl(parking, "driving");
    return `
      <div class="popup-card">
        <div class="popup-kicker popup-kicker--parking">
          <span>${escapeHtml(parking.code)} · ${escapeHtml(parking.typeLabel)}</span>
          <span>· ${escapeHtml(parking.badge)}</span>
        </div>
        <h3 class="popup-title">${escapeHtml(parking.name)}</h3>
        <p class="popup-addr">${escapeHtml(parking.address)}</p>
        <div class="popup-stay">${escapeHtml(parking.walkToXpark)}<br/>${escapeHtml(parking.walkToCalligraphy)}</div>
        <div class="popup-footer">
          <a class="popup-nav-link" href="${navUrl}" target="_blank" rel="noopener noreferrer">
            導航至此停車點
          </a>
        </div>
      </div>
    `;
  }

  function initMap() {
    if (typeof L === "undefined") {
      document.getElementById("map").innerHTML =
        '<div style="padding:24px;text-align:center;color:#516166;">地圖載入中或網路離線，請確認網路連線後重新整理。</div>';
      return;
    }

    map = L.map("map", {
      center: TRIP_META.defaultCenter,
      zoom: TRIP_META.defaultZoom,
      zoomControl: false,
      scrollWheelZoom: true
    });

    L.control.zoom({ position: "topright" }).addTo(map);

    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(map);

    // Outbound polyline: Stop 1 (住家) -> Stop 2 (青園國小停車) -> Stop 3 (Xpark) -> Stop 4 (橫山書法藝術館)
    const outboundCoords = ITINERARY_STOPS.slice(0, 4).map((s) => s.coords);
    outboundLine = L.polyline(outboundCoords, {
      color: "#1A566B",
      weight: 4,
      opacity: 0.85,
      lineJoin: "round"
    }).addTo(map);

    // Return polyline: Stop 4 (橫山書法藝術館) -> Stop 2 (青園國小取車) -> Stop 5 (新莊住家)
    const returnCoords = [
      ITINERARY_STOPS[3].coords,
      ITINERARY_STOPS[1].coords,
      ITINERARY_STOPS[4].coords
    ];
    returnLine = L.polyline(returnCoords, {
      color: "#C6673E",
      weight: 3.5,
      opacity: 0.8,
      dashArray: "7 8",
      lineJoin: "round"
    }).addTo(map);

    // Nearby Parking LayerGroup
    parkingLayerGroup = L.layerGroup().addTo(map);
    NEARBY_PARKING_SPOTS.forEach((parking) => {
      const pMarker = L.marker(parking.coords, {
        icon: createParkingIcon(parking, false),
        zIndexOffset: 240
      });

      pMarker.bindPopup(buildParkingPopupHtml(parking), {
        maxWidth: 260,
        closeButton: true,
        autoPanPaddingTopLeft: L.point(16, 92),
        autoPanPaddingBottomRight: L.point(16, 26)
      });

      pMarker.on("click", () => {
        selectParking(parking.id, { fly: false, scrollCard: true, openPopup: true });
      });

      pMarker.addTo(parkingLayerGroup);
      parkingMarkerById.set(parking.id, pMarker);
    });

    // Main Itinerary Stop Markers (one per unique markerGroup)
    const seenGroups = new Set();
    ITINERARY_STOPS.forEach((stop) => {
      if (seenGroups.has(stop.markerGroup)) return;
      seenGroups.add(stop.markerGroup);

      const marker = L.marker(stop.coords, {
        icon: createMarkerIcon(stop, stop.id === state.activeStopId, Boolean(state.done[stop.id])),
        zIndexOffset: stop.id === state.activeStopId ? 600 : 350
      }).addTo(map);

      marker.bindPopup(buildStopPopupHtml(stop), {
        maxWidth: 255,
        closeButton: true,
        autoPanPaddingTopLeft: L.point(16, 92),
        autoPanPaddingBottomRight: L.point(16, 26)
      });

      marker.on("click", () => {
        const groupStops = ITINERARY_STOPS.filter((s) => s.markerGroup === stop.markerGroup);
        const currentIsInGroup = groupStops.some((s) => s.id === state.activeStopId);
        const target = currentIsInGroup
          ? groupStops.find((s) => s.id === state.activeStopId)
          : groupStops[0];
        selectStop(target.id, { fly: false, scrollCard: true, openPopup: true });
      });

      markerByGroup.set(stop.markerGroup, marker);
    });

    // Listen for popup button clicks (shared home marker 1·5)
    map.on("popupopen", (e) => {
      const popupEl = e.popup.getElement();
      if (!popupEl) return;
      const switchBtn = popupEl.querySelector("[data-popup-switch]");
      if (switchBtn) {
        switchBtn.addEventListener("click", (evt) => {
          evt.stopPropagation();
          const targetId = switchBtn.getAttribute("data-popup-switch");
          selectStop(targetId, { fly: true, scrollCard: true, openPopup: true });
        });
      }
    });

    fitAllStops(false);
    updateActiveBarForStop(ITINERARY_STOPS[0]);
  }

  function refreshMarkerStyles() {
    if (!map) return;
    const activeStop = ITINERARY_STOPS.find((s) => s.id === state.activeStopId) || ITINERARY_STOPS[0];

    markerByGroup.forEach((marker, group) => {
      const groupStops = ITINERARY_STOPS.filter((s) => s.markerGroup === group);
      const isActiveGroup = !state.activeParkingId && activeStop.markerGroup === group;
      const displayStop = isActiveGroup ? activeStop : groupStops[0];
      const allDone = groupStops.every((s) => Boolean(state.done[s.id]));

      marker.setIcon(createMarkerIcon(displayStop, isActiveGroup, allDone));
      marker.setZIndexOffset(isActiveGroup ? 700 : 350);
    });

    parkingMarkerById.forEach((marker, parkingId) => {
      const parking = getParkingById(parkingId);
      if (!parking) return;
      const isActive = state.activeParkingId === parkingId;
      marker.setIcon(createParkingIcon(parking, isActive));
      marker.setZIndexOffset(isActive ? 720 : 240);
    });
  }

  function fitAllStops(animate = true) {
    if (!map) return;
    const bounds = L.latLngBounds(ITINERARY_STOPS.map((s) => s.coords));
    map.fitBounds(bounds, {
      paddingTopLeft: [28, 66],
      paddingBottomRight: [28, 34],
      animate
    });
    els.fitAllBtn.classList.add("is-active");
    els.focusQingpuBtn.classList.remove("is-active");
  }

  function focusQingpuArea() {
    if (!map) return;
    const qingpuCoords = [
      ...ITINERARY_STOPS.filter((s) => s.area === "桃園青埔").map((s) => s.coords),
      ...NEARBY_PARKING_SPOTS.map((p) => p.coords)
    ];
    const bounds = L.latLngBounds(qingpuCoords);
    map.fitBounds(bounds, {
      paddingTopLeft: [34, 66],
      paddingBottomRight: [34, 38],
      maxZoom: 16,
      animate: true
    });
    els.focusQingpuBtn.classList.add("is-active");
    els.fitAllBtn.classList.remove("is-active");
  }

  function setParkingLayerVisible(visible) {
    state.showParkingMarkers = visible;
    els.toggleParkingBtn.setAttribute("aria-pressed", String(visible));
    els.toggleParkingBtn.classList.toggle("is-active", visible);
    if (!map || !parkingLayerGroup) return;
    if (visible) {
      if (!map.hasLayer(parkingLayerGroup)) {
        parkingLayerGroup.addTo(map);
      }
    } else if (map.hasLayer(parkingLayerGroup)) {
      map.removeLayer(parkingLayerGroup);
    }
  }

  function updateActiveBarForStop(stop) {
    const idx = ITINERARY_STOPS.findIndex((s) => s.id === stop.id);
    els.activeBarStep.textContent = `#${stop.order}`;
    els.activeBarTime.textContent = stop.time;
    els.activeBarName.textContent = stop.name;
    els.activeBarAddr.textContent = stop.address;
    els.activeBarGmaps.href = buildGoogleMapsNavUrl(stop);
    els.prevStopBtn.disabled = idx <= 0;
    els.nextStopBtn.disabled = idx >= ITINERARY_STOPS.length - 1;
  }

  function updateActiveBarForParking(parking) {
    els.activeBarStep.textContent = parking.code;
    els.activeBarTime.textContent = parking.typeLabel;
    els.activeBarName.textContent = parking.shortName;
    els.activeBarAddr.textContent = parking.address;
    els.activeBarGmaps.href = buildGoogleMapsNavUrl(parking, "driving");
    const idx = ITINERARY_STOPS.findIndex((s) => s.id === state.activeStopId);
    els.prevStopBtn.disabled = idx <= 0;
    els.nextStopBtn.disabled = idx >= ITINERARY_STOPS.length - 1;
  }

  function selectStop(stopId, options = {}) {
    const { fly = true, scrollCard = false, openPopup = true } = options;
    const stop = ITINERARY_STOPS.find((s) => s.id === stopId);
    if (!stop) return;

    state.activeStopId = stop.id;
    state.activeParkingId = null;

    document.querySelectorAll(".stop-card").forEach((card) => {
      const match = card.dataset.stopId === stop.id;
      card.classList.toggle("is-active", match);
      card.setAttribute("aria-current", match ? "true" : "false");
    });

    document.querySelectorAll(".parking-card").forEach((card) => {
      card.classList.remove("is-active");
    });

    updateActiveBarForStop(stop);
    refreshMarkerStyles();
    els.fitAllBtn.classList.remove("is-active");
    els.focusQingpuBtn.classList.remove("is-active");

    if (map) {
      const marker = markerByGroup.get(stop.markerGroup);
      if (marker) {
        marker.setPopupContent(buildStopPopupHtml(stop));
      }

      if (fly) {
        map.flyTo(stop.coords, stop.zoom || 16, {
          duration: 0.72,
          easeLinearity: 0.25
        });
      }

      if (openPopup && marker) {
        const isCompactSplit =
          window.innerWidth < 960 && document.body.dataset.mobileView === "split";
        if (isCompactSplit) {
          map.closePopup();
        } else {
          setTimeout(() => {
            if (state.activeStopId === stop.id && !state.activeParkingId) {
              marker.openPopup();
            }
          }, fly ? 320 : 0);
        }
      }
    }

    if (scrollCard) {
      const cardEl = document.querySelector(`.stop-card[data-stop-id="${stop.id}"]`);
      if (cardEl) {
        cardEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }

  function selectParking(parkingId, options = {}) {
    const { fly = true, scrollCard = false, openPopup = true } = options;
    const parking = getParkingById(parkingId);
    if (!parking) return;

    state.activeParkingId = parking.id;

    if (!state.showParkingMarkers) {
      setParkingLayerVisible(true);
    }

    document.querySelectorAll(".stop-card").forEach((card) => {
      card.classList.remove("is-active");
      card.setAttribute("aria-current", "false");
    });

    document.querySelectorAll(".parking-card").forEach((card) => {
      card.classList.toggle("is-active", card.dataset.parkingCard === parking.id);
    });

    updateActiveBarForParking(parking);
    refreshMarkerStyles();
    els.fitAllBtn.classList.remove("is-active");
    els.focusQingpuBtn.classList.remove("is-active");

    if (map) {
      const pMarker = parkingMarkerById.get(parking.id);
      if (fly) {
        map.flyTo(parking.coords, parking.zoom || 17, {
          duration: 0.7,
          easeLinearity: 0.25
        });
      }

      if (openPopup && pMarker) {
        const isCompactSplit =
          window.innerWidth < 960 && document.body.dataset.mobileView === "split";
        if (isCompactSplit) {
          map.closePopup();
        } else {
          setTimeout(() => {
            if (state.activeParkingId === parking.id) {
              pMarker.openPopup();
            }
          }, fly ? 320 : 0);
        }
      }
    }

    if (scrollCard) {
      const pCard = document.querySelector(`.parking-card[data-parking-card="${parking.id}"]`);
      if (pCard) {
        pCard.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  }

  /* --------------------------------------------------------------------------
     Mobile View Mode Switcher
     -------------------------------------------------------------------------- */

  function setMobileView(mode) {
    document.body.dataset.mobileView = mode;
    document.querySelectorAll(".seg-btn").forEach((btn) => {
      const active = btn.dataset.view === mode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });

    syncStickyOffsets();

    if (map && mode !== "list") {
      if (mode === "split" && window.innerWidth < 960) {
        map.closePopup();
      }
      setTimeout(() => {
        map.invalidateSize();
      }, 120);
    }
  }

  /* --------------------------------------------------------------------------
     Event Binding
     -------------------------------------------------------------------------- */

  function bindEvents() {
    // Mobile view segmented buttons
    document.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setMobileView(btn.dataset.view);
      });
    });

    // Map toolbar buttons
    els.fitAllBtn.addEventListener("click", () => fitAllStops(true));
    els.focusQingpuBtn.addEventListener("click", () => focusQingpuArea());

    els.toggleParkingBtn.addEventListener("click", () => {
      setParkingLayerVisible(!state.showParkingMarkers);
      showToast(state.showParkingMarkers ? "已顯示周邊 6 處停車標記" : "已隱藏停車標記");
    });

    els.toggleReturnRouteBtn.addEventListener("click", () => {
      state.showReturnRoute = !state.showReturnRoute;
      els.toggleReturnRouteBtn.setAttribute("aria-pressed", String(state.showReturnRoute));
      els.toggleReturnRouteBtn.classList.toggle("is-active", state.showReturnRoute);
      if (map && returnLine) {
        if (state.showReturnRoute) {
          returnLine.addTo(map);
        } else {
          map.removeLayer(returnLine);
        }
      }
    });

    // Prev / Next buttons on Map Active Bar
    els.prevStopBtn.addEventListener("click", () => {
      const idx = ITINERARY_STOPS.findIndex((s) => s.id === state.activeStopId);
      if (idx > 0) {
        selectStop(ITINERARY_STOPS[idx - 1].id, {
          fly: true,
          scrollCard: window.innerWidth >= 960,
          openPopup: true
        });
      }
    });

    els.nextStopBtn.addEventListener("click", () => {
      const idx = ITINERARY_STOPS.findIndex((s) => s.id === state.activeStopId);
      if (idx < ITINERARY_STOPS.length - 1) {
        selectStop(ITINERARY_STOPS[idx + 1].id, {
          fly: true,
          scrollCard: window.innerWidth >= 960,
          openPopup: true
        });
      }
    });

    // Timeline filter pills
    document.querySelectorAll(".filter-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        state.filter = pill.dataset.filter;
        document.querySelectorAll(".filter-pill").forEach((p) =>
          p.classList.toggle("is-active", p === pill)
        );
        renderTimeline();

        if (state.filter === "parking") {
          setParkingLayerVisible(true);
          focusQingpuArea();
        } else if (state.filter === "qingpu") {
          focusQingpuArea();
        }
      });
    });

    // Parking type sub-filters
    document.querySelectorAll(".ptype-chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.parkingTypeFilter = chip.dataset.ptype;
        document.querySelectorAll(".ptype-chip").forEach((c) =>
          c.classList.toggle("is-active", c === chip)
        );
        renderParkingDirectory();
      });
    });

    // Alert dismiss
    els.alertsContainer.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-dismiss-alert]");
      if (!btn) return;
      const alertId = btn.getAttribute("data-dismiss-alert");
      state.dismissedAlerts[alertId] = true;
      saveState();
      renderAlerts();
    });

    // Reset all user saved data
    els.resetDataBtn.addEventListener("click", () => {
      const confirmed = window.confirm("確定要重設所有已造訪勾選與自訂手札備註嗎？");
      if (!confirmed) return;
      state.notes = {};
      state.done = {};
      state.dismissedAlerts = {};
      saveState();
      renderAlerts();
      renderTimeline();
      updateProgress();
      refreshMarkerStyles();
      showToast("已恢復預設旅遊手札內容");
    });

    // Timeline event delegation
    els.timelineList.addEventListener("click", (e) => {
      // 1. Focus inline nearby parking button
      const focusParkBtn = e.target.closest("[data-focus-parking]");
      if (focusParkBtn) {
        e.stopPropagation();
        const parkingId = focusParkBtn.getAttribute("data-focus-parking");
        if (window.innerWidth < 960 && document.body.dataset.mobileView === "list") {
          setMobileView("split");
          setTimeout(() => selectParking(parkingId, { fly: true, scrollCard: false, openPopup: true }), 150);
        } else {
          selectParking(parkingId, { fly: true, scrollCard: false, openPopup: true });
        }
        return;
      }

      // 2. Copy Address
      const copyBtn = e.target.closest("[data-copy-addr]");
      if (copyBtn) {
        e.stopPropagation();
        const addr = copyBtn.getAttribute("data-copy-addr");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard
            .writeText(addr)
            .then(() => showToast("已複製地址到剪貼簿"))
            .catch(() => showToast("地址：" + addr));
        } else {
          showToast("已選取地址");
        }
        return;
      }

      // 3. Toggle Done
      const doneBtn = e.target.closest("[data-toggle-done]");
      if (doneBtn) {
        e.stopPropagation();
        const stopId = doneBtn.getAttribute("data-toggle-done");
        state.done[stopId] = !state.done[stopId];
        saveState();
        updateProgress();
        refreshMarkerStyles();
        renderTimeline();
        showToast(state.done[stopId] ? "已標記此站為已造訪 ✓" : "已取消造訪標記");
        return;
      }

      // 4. Reset Note
      const resetNoteBtn = e.target.closest("[data-reset-note]");
      if (resetNoteBtn) {
        e.stopPropagation();
        const stopId = resetNoteBtn.getAttribute("data-reset-note");
        delete state.notes[stopId];
        saveState();
        renderTimeline();
        showToast("已恢復此站預設備註");
        return;
      }

      // 5. Explicit Locate Button
      const locateBtn = e.target.closest("[data-locate-stop]");
      if (locateBtn) {
        e.stopPropagation();
        const stopId = locateBtn.getAttribute("data-locate-stop");
        if (window.innerWidth < 960 && document.body.dataset.mobileView === "list") {
          setMobileView("split");
          setTimeout(() => selectStop(stopId, { fly: true, scrollCard: false, openPopup: true }), 150);
        } else {
          selectStop(stopId, { fly: true, scrollCard: false, openPopup: true });
        }
        return;
      }

      // Ignore clicks directly inside textarea or external links
      if (e.target.closest("textarea") || e.target.closest("[data-stop-propagation]")) {
        return;
      }

      // 6. Clicking anywhere else on a Stop Card -> focus map to this stop
      const card = e.target.closest(".stop-card");
      if (card) {
        const stopId = card.dataset.stopId;
        selectStop(stopId, { fly: true, scrollCard: false, openPopup: true });
      }
    });

    // Parking directory event delegation
    els.parkingCardsGrid.addEventListener("click", (e) => {
      if (e.target.closest("[data-stop-propagation]")) {
        return;
      }

      const focusBtn = e.target.closest("[data-focus-parking]");
      const card = e.target.closest(".parking-card");
      const parkingId = focusBtn
        ? focusBtn.getAttribute("data-focus-parking")
        : card
        ? card.dataset.parkingCard
        : null;

      if (!parkingId) return;

      if (window.innerWidth < 960 && document.body.dataset.mobileView === "list") {
        setMobileView("split");
        setTimeout(() => selectParking(parkingId, { fly: true, scrollCard: false, openPopup: true }), 150);
      } else {
        selectParking(parkingId, { fly: true, scrollCard: false, openPopup: true });
      }
    });

    // Keyboard activation for Stop Cards & Parking Cards
    els.timelineList.addEventListener("keydown", (e) => {
      if (e.target.tagName === "TEXTAREA" || e.target.tagName === "BUTTON" || e.target.tagName === "A") {
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        const card = e.target.closest(".stop-card");
        if (card) {
          e.preventDefault();
          selectStop(card.dataset.stopId, { fly: true, scrollCard: false, openPopup: true });
        }
      }
    });

    els.parkingCardsGrid.addEventListener("keydown", (e) => {
      if (e.target.tagName === "BUTTON" || e.target.tagName === "A") return;
      if (e.key === "Enter" || e.key === " ") {
        const card = e.target.closest(".parking-card");
        if (card) {
          e.preventDefault();
          selectParking(card.dataset.parkingCard, { fly: true, scrollCard: false, openPopup: true });
        }
      }
    });

    // Editable Notes auto-save + auto-resize
    const savedTimers = new Map();
    els.timelineList.addEventListener("input", (e) => {
      const textarea = e.target.closest("[data-note-input]");
      if (!textarea) return;
      const stopId = textarea.getAttribute("data-note-input");
      autoResizeTextarea(textarea);
      state.notes[stopId] = textarea.value;
      saveState();

      const hint = document.getElementById(`saved-${stopId}`);
      if (hint) {
        hint.classList.add("is-visible");
        clearTimeout(savedTimers.get(stopId));
        savedTimers.set(
          stopId,
          setTimeout(() => hint.classList.remove("is-visible"), 1400)
        );
      }
    });

    // Resize listener
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        syncStickyOffsets();
        if (map) {
          map.invalidateSize();
          if (state.activeParkingId) {
            const p = getParkingById(state.activeParkingId);
            if (p) map.panTo(p.coords, { animate: false });
          } else {
            const active = ITINERARY_STOPS.find((s) => s.id === state.activeStopId);
            if (active) map.panTo(active.coords, { animate: false });
          }
        }
      }, 140);
    });
  }

  /* --------------------------------------------------------------------------
     Bootstrap
     -------------------------------------------------------------------------- */

  function init() {
    loadState();

    els.tripTitle.textContent = TRIP_META.title;
    els.tripDateLabel.textContent = TRIP_META.dateLabel;
    els.introRouteFlow.textContent = TRIP_META.routeSummary;
    els.fullRouteBtn.href = buildFullRouteUrl();

    renderAlerts();
    renderTimeline();
    updateProgress();
    syncStickyOffsets();
    initMap();
    bindEvents();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
