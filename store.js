
/* ==========================================================
   FOODNATI RESTAURANT PARTNER
   STORE STATUS - V5

   TABLE: patnersfoodnati
   COLUMN: open_close

   - Your Earnings style date selector
   - Date picker with calendar
   - Previous / Next date
   - 12-hour AM/PM timings
   - Total daily open hours
   - Exact session timings
   - Live open duration
   - Midnight crossing supported
========================================================== */

(function () {
  "use strict";

  const PAGE_ID = "fnRestaurantStoreStatusPage";
  const STYLE_ID = "fnRestaurantStoreStatusStyles";
  const TZ = "Asia/Kolkata";
  const DAY_MS = 86400000;

  const $ = id => document.getElementById(id);

  const ICONS = {
    back: `<svg width="21" height="21" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" stroke-width="2"
      stroke-linecap="round" stroke-linejoin="round">
      <path d="M19 12H5"/>
      <path d="m12 19-7-7 7-7"/>
    </svg>`,

    left: `<svg width="18" height="18" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" stroke-width="2"
      stroke-linecap="round" stroke-linejoin="round">
      <path d="m15 18-6-6 6-6"/>
    </svg>`,

    right: `<svg width="18" height="18" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" stroke-width="2"
      stroke-linecap="round" stroke-linejoin="round">
      <path d="m9 18 6-6-6-6"/>
    </svg>`,

    down: `<svg width="17" height="17" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" stroke-width="2"
      stroke-linecap="round" stroke-linejoin="round">
      <path d="m6 9 6 6 6-6"/>
    </svg>`,

    calendar: `<svg width="18" height="18" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" stroke-width="2"
      stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="5" width="18" height="16" rx="2"/>
      <path d="M16 3v4M8 3v4M3 10h18"/>
    </svg>`,

    store: `<svg width="21" height="21" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" stroke-width="2"
      stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 10h18l-2-6H5l-2 6Z"/>
      <path d="M5 10v10h14V10"/>
      <path d="M9 20v-7h6v7"/>
    </svg>`
  };

  let storeData = null;
  let selectedDate = todayKey();
  let previousFocus = null;
  let requestVersion = 0;
  let refreshTimer = null;

  /* =====================================================
     DATE FUNCTIONS
  ===================================================== */

  function indiaDateKey(date) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(date);

    const values = {};

    for (const part of parts) {
      values[part.type] = part.value;
    }

    return (
      values.year + "-" +
      values.month + "-" +
      values.day
    );
  }

  function todayKey() {
    return indiaDateKey(new Date());
  }

  function parseDateKey(key) {
    const [year, month, day] =
      key.split("-").map(Number);

    return new Date(Date.UTC(year, month - 1, day));
  }

  function dateKeyUTC(date) {
    return [
      date.getUTCFullYear(),
      String(date.getUTCMonth() + 1).padStart(2, "0"),
      String(date.getUTCDate()).padStart(2, "0")
    ].join("-");
  }

  function addDays(key, count) {
    const date = parseDateKey(key);
    date.setUTCDate(date.getUTCDate() + count);
    return dateKeyUTC(date);
  }

  function formatDate(key) {
    return parseDateKey(key).toLocaleDateString(
      "en-IN",
      {
        timeZone: "UTC",
        day: "numeric",
        month: "long",
        year: "numeric"
      }
    );
  }

  function getDayBounds(key) {
    const start = Date.parse(
      key + "T00:00:00+05:30"
    );

    return {
      start,
      end: start + DAY_MS
    };
  }

  // Always 12-hour format with AM / PM.
  function formatTime(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "—";
    }

    return date.toLocaleTimeString("en-US", {
      timeZone: TZ,
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true
    });
  }

  function formatDateTime(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "—";
    }

    return date.toLocaleString("en-US", {
      timeZone: TZ,
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true
    });
  }

  function durationText(milliseconds) {
    const totalSeconds = Math.floor(
      Math.max(0, milliseconds) / 1000
    );

    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor(
      (totalSeconds % 3600) / 60
    );
    const seconds = totalSeconds % 60;

    const parts = [];

    if (hours) parts.push(hours + " hr");
    if (minutes) parts.push(minutes + " min");

    if (seconds || !parts.length) {
      parts.push(seconds + " sec");
    }

    return parts.join(" ");
  }

  /* =====================================================
     SUPABASE CONNECTION
  ===================================================== */

  function getDB() {
    const db =
      window.foodnatiSupabase ||
      window.supabaseClient ||
      window.supabaseDB;

    if (!db || typeof db.from !== "function") {
      throw new Error(
        "Supabase connection unavailable"
      );
    }

    return db;
  }

  function parseJSON(value, fallback) {
    if (value == null) return fallback;

    if (typeof value === "string") {
      try {
        return JSON.parse(value);
      } catch {
        return fallback;
      }
    }

    return value;
  }

  function getMobile() {
    const values = [
      window.verifiedRestaurant?.mobile_number,
      window.currentRestaurant?.mobile_number,
      window.foodnatiRestaurant?.mobile_number,
      localStorage.getItem("foodnati_mobile"),
      localStorage.getItem("foodnati_session_mobile"),
      localStorage.getItem("mobile_number"),
      $("fnRestaurantMobile")?.textContent
    ];

    for (const value of values) {
      const mobile = String(value || "")
        .replace(/\D/g, "")
        .slice(-10);

      if (/^[6-9]\d{9}$/.test(mobile)) {
        return mobile;
      }
    }

    return null;
  }

  function getRestaurantId() {
    const values = [
      window.verifiedRestaurant?.restaurant_id,
      window.currentRestaurant?.restaurant_id,
      window.foodnatiRestaurant?.restaurant_id
    ];

    for (const value of values) {
      if (
        value != null &&
        String(value).trim() !== ""
      ) {
        return value;
      }
    }

    return null;
  }

  async function fetchStoreStatus() {
    const db = getDB();

    const mobile = getMobile();
    const restaurantId = getRestaurantId();

    let query = db
      .from("patnersfoodnati")
      .select(
        "restaurant_id,restaurant_name,mobile_number,open_close"
      );

    if (mobile) {
      query = query.eq("mobile_number", mobile);
    } else if (restaurantId != null) {
      query = query.eq(
        "restaurant_id",
        restaurantId
      );
    } else {
      throw new Error(
        "Restaurant login details missing"
      );
    }

    const { data, error } = await query.limit(2);

    if (error) throw error;

    if (!data || data.length !== 1) {
      throw new Error(
        "Restaurant record not found or ambiguous"
      );
    }

    const record = parseJSON(
      data[0].open_close,
      {}
    );

    return {
      restaurantId: data[0].restaurant_id,
      restaurantName:
        data[0].restaurant_name || "",
      currentStatus: String(
        record.current_status || "closed"
      ).toLowerCase(),
      lastOpenedAt:
        record.last_opened_at || null,
      lastClosedAt:
        record.last_closed_at || null,
      dailyHistory:
        Array.isArray(record.daily_history)
          ? record.daily_history
          : []
    };
  }

  /* =====================================================
     ALL STORE SESSIONS
  ===================================================== */

  function getAllSessions() {
    if (!storeData) return [];

    const sessions = [];
    const seen = new Set();

    for (const entry of storeData.dailyHistory) {
      if (!Array.isArray(entry.sessions)) {
        continue;
      }

      for (const session of entry.sessions) {
        if (!session.opened_at) continue;

        const start = Date.parse(
          session.opened_at
        );

        const end = session.closed_at
          ? Date.parse(session.closed_at)
          : null;

        if (!Number.isFinite(start)) continue;

        if (
          end !== null &&
          (!Number.isFinite(end) || end < start)
        ) {
          continue;
        }

        const key =
          session.opened_at + "|" +
          (session.closed_at || "open");

        if (seen.has(key)) continue;

        seen.add(key);

        sessions.push({
          opened_at: session.opened_at,
          closed_at: session.closed_at || null,
          start,
          end
        });
      }
    }

    return sessions.sort(
      (a, b) => a.start - b.start
    );
  }

  /* =====================================================
     SELECTED DAY SESSIONS
  ===================================================== */

  function getDaySessions(key) {
    const bounds = getDayBounds(key);
    const now = Date.now();

    return getAllSessions()
      .map(session => {
        const end = session.end ?? now;

        const effectiveStart = Math.max(
          session.start,
          bounds.start
        );

        const effectiveEnd = Math.min(
          end,
          bounds.end
        );

        if (effectiveEnd <= effectiveStart) {
          return null;
        }

        return {
          ...session,
          duration:
            effectiveEnd - effectiveStart,
          effectiveStart,
          effectiveEnd,
          isOpen: session.end === null
        };
      })
      .filter(Boolean);
  }

  /* =====================================================
     CSS
  ===================================================== */

  function createStyles() {
    if ($(STYLE_ID)) return;

    const style = document.createElement("style");
    style.id = STYLE_ID;

    style.textContent = `
      #${PAGE_ID} {
        position: fixed;
        inset: 0;
        z-index: 100001;
        display: none;
        flex-direction: column;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        overflow: hidden;
        background: #f7f9fb;
        color: #17243b;
        font-family: Arial, Helvetica, sans-serif;
      }

      #${PAGE_ID}.fn-store-status-open {
        display: flex;
      }

      #${PAGE_ID} *,
      #${PAGE_ID} *::before,
      #${PAGE_ID} *::after {
        box-sizing: border-box;
        font-family: Arial, Helvetica, sans-serif;
      }

      #${PAGE_ID} button {
        font-family: inherit;
        cursor: pointer;
      }

      #${PAGE_ID} svg {
        display: block;
        flex-shrink: 0;
      }

      #${PAGE_ID} .fn-store-status-header {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        gap: 13px;
        min-height: 62px;
        padding:
          calc(env(safe-area-inset-top, 0px) + 12px)
          18px 12px;
        background: #fff;
        border-bottom: 1px solid #e9edf2;
      }

      #${PAGE_ID} .fn-store-status-back {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 34px;
        height: 36px;
        padding: 0;
        border: none;
        background: transparent;
        color: #17243b;
      }

      #${PAGE_ID} .fn-store-status-title {
        margin: 0;
        font-size: 17px;
        font-weight: 600;
      }

      #${PAGE_ID} .fn-store-status-content {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        -webkit-overflow-scrolling: touch;
        padding:
          16px 14px
          calc(30px + env(safe-area-inset-bottom, 0px));
      }

      #${PAGE_ID} .fn-ss-card {
        margin-bottom: 13px;
        padding: 17px;
        background: #fff;
        border: 1px solid #e6ebf0;
        border-radius: 13px;
      }

      #${PAGE_ID} .fn-ss-status-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      #${PAGE_ID} .fn-ss-label {
        margin-bottom: 8px;
        color: #8190a0;
        font-size: 12px;
      }

      #${PAGE_ID} .fn-ss-status-title {
        display: flex;
        align-items: center;
        gap: 9px;
        font-size: 18px;
        font-weight: 600;
      }

      #${PAGE_ID} .fn-ss-status-title.open {
        color: #178447;
      }

      #${PAGE_ID} .fn-ss-status-title.closed {
        color: #cc4545;
      }

      #${PAGE_ID} .fn-ss-status-badge {
        padding: 6px 12px;
        border-radius: 30px;
        font-size: 12px;
        font-weight: 600;
      }

      #${PAGE_ID} .fn-ss-status-badge.open {
        background: #e7f8ed;
        color: #178447;
      }

      #${PAGE_ID} .fn-ss-status-badge.closed {
        background: #ffeded;
        color: #cc4545;
      }

      #${PAGE_ID} .fn-ss-last-time {
        margin-top: 12px;
        color: #64748b;
        font-size: 12px;
        line-height: 1.6;
      }

      /* DATE SELECTOR - EARNINGS STYLE */

      #${PAGE_ID} .fn-ss-date-wrap {
        position: relative;
        display: flex;
        justify-content: center;
      }

      #${PAGE_ID} .fn-ss-date-button {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 9px;
        max-width: 100%;
        padding: 5px 8px;
        border: none;
        background: transparent;
        color: #334155;
        font-size: 13px;
        font-weight: 500;
      }

      #${PAGE_ID} .fn-ss-calendar-icon {
        color: #327bb8;
      }

      #${PAGE_ID} .fn-ss-date-chevron {
        color: #64748b;
      }

      #${PAGE_ID} .fn-ss-date-input {
        position: absolute;
        width: 1px;
        height: 1px;
        opacity: 0;
        pointer-events: none;
      }

      #${PAGE_ID} .fn-ss-total-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-top: 20px;
        padding-top: 18px;
        border-top: 1px solid #f0f2f5;
      }

      #${PAGE_ID} .fn-ss-arrow {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 38px;
        height: 38px;
        border: none;
        border-radius: 50%;
        background: #f4f7fb;
        color: #64748b;
      }

      #${PAGE_ID} .fn-ss-arrow:disabled {
        opacity: .3;
        cursor: not-allowed;
      }

      #${PAGE_ID} .fn-ss-total-center {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 9px;
        text-align: center;
      }

      #${PAGE_ID} .fn-ss-total-label {
        font-size: 14px;
        font-weight: 600;
        color: #252525;
      }

      #${PAGE_ID} .fn-ss-total-value {
        font-size: 24px;
        font-weight: 600;
        color: #178447;
        font-variant-numeric: tabular-nums;
      }

      /* DAILY SUMMARY */

      #${PAGE_ID} .fn-ss-summary {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
      }

      #${PAGE_ID} .fn-ss-summary-item {
        min-width: 0;
        padding: 12px;
        background: #f7f9fb;
        border-radius: 10px;
      }

      #${PAGE_ID} .fn-ss-summary-label {
        margin-bottom: 6px;
        font-size: 11px;
        color: #7b8794;
      }

      #${PAGE_ID} .fn-ss-summary-value {
        font-size: 15px;
        font-weight: 600;
        color: #27364a;
      }

      /* SESSION DETAILS */

      #${PAGE_ID} .fn-ss-detail-title {
        margin-bottom: 15px;
        font-size: 15px;
        font-weight: 600;
      }

      #${PAGE_ID} .fn-ss-session {
        padding: 15px 0;
        border-bottom: 1px solid #edf1f5;
      }

      #${PAGE_ID} .fn-ss-session:last-child {
        border-bottom: none;
      }

      #${PAGE_ID} .fn-ss-session-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 13px;
      }

      #${PAGE_ID} .fn-ss-session-name {
        font-size: 13px;
        font-weight: 600;
        color: #252525;
      }

      #${PAGE_ID} .fn-ss-session-duration {
        font-size: 12px;
        font-weight: 600;
        color: #178447;
        text-align: right;
      }

      #${PAGE_ID} .fn-ss-session-times {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin-top: 10px;
        color: #64748b;
        font-size: 12px;
      }

      #${PAGE_ID} .fn-ss-session-times strong {
        color: #334155;
        font-size: 12px;
        font-weight: 600;
        text-align: right;
        font-variant-numeric: tabular-nums;
      }

      #${PAGE_ID} .fn-ss-session-times strong.open {
        color: #178447;
      }

      #${PAGE_ID} .fn-ss-session-info {
        margin-top: 10px;
        font-size: 11px;
        color: #94a3b8;
        line-height: 1.6;
      }

      #${PAGE_ID} .fn-ss-no-data {
        padding: 15px 0;
        color: #94a3b8;
        font-size: 12px;
        text-align: center;
      }

      @media (min-width: 768px) {
        #${PAGE_ID} .fn-store-status-content {
          padding-left:
            max(20px, calc((100% - 780px)/2));
          padding-right:
            max(20px, calc((100% - 780px)/2));
        }
      }
    `;

    document.head.appendChild(style);
  }

  /* =====================================================
     CREATE PAGE
  ===================================================== */

  function createPage() {
    if ($(PAGE_ID)) return;

    createStyles();

    const page = document.createElement("section");
    page.id = PAGE_ID;
    page.setAttribute("aria-label", "Store Status");
    page.setAttribute("aria-hidden", "true");

    page.innerHTML = `
      <header class="fn-store-status-header">

        <button
          type="button"
          class="fn-store-status-back"
          id="fnStoreStatusBack"
          aria-label="Back"
        >
          ${ICONS.back}
        </button>

        <h2 class="fn-store-status-title">
          Store Status
        </h2>

      </header>

      <main class="fn-store-status-content">

        <!-- CURRENT STORE STATUS -->

        <div class="fn-ss-card">

          <div class="fn-ss-status-row">

            <div>
              <div class="fn-ss-label">
                Current Store Status
              </div>

              <div
                class="fn-ss-status-title"
                id="fnSsStatusTitle"
              >
                Loading...
              </div>
            </div>

            <span
              class="fn-ss-status-badge"
              id="fnSsStatusBadge"
            >
              —
            </span>

          </div>

          <div
            class="fn-ss-last-time"
            id="fnSsLastTime"
          ></div>

        </div>

        <!-- DATE SELECTOR -->

        <div class="fn-ss-card">

          <div class="fn-ss-date-wrap">

            <button
              type="button"
              class="fn-ss-date-button"
              id="fnSsDateButton"
            >
              <span class="fn-ss-calendar-icon">
                ${ICONS.calendar}
              </span>

              <span id="fnSsDateText"></span>

              <span class="fn-ss-date-chevron">
                ${ICONS.down}
              </span>
            </button>

            <input
              type="date"
              class="fn-ss-date-input"
              id="fnSsDatePicker"
            >

          </div>

          <div class="fn-ss-total-row">

            <button
              type="button"
              class="fn-ss-arrow"
              id="fnSsPrevious"
              aria-label="Previous date"
            >
              ${ICONS.left}
            </button>

            <div class="fn-ss-total-center">

              <span class="fn-ss-total-label">
                Total Open Time
              </span>

              <strong
                class="fn-ss-total-value"
                id="fnSsTotalTime"
              >
                0 sec
              </strong>

            </div>

            <button
              type="button"
              class="fn-ss-arrow"
              id="fnSsNext"
              aria-label="Next date"
            >
              ${ICONS.right}
            </button>

          </div>

        </div>

        <!-- DAILY SUMMARY -->

        <div class="fn-ss-card">

          <div class="fn-ss-summary">

            <div class="fn-ss-summary-item">
              <div class="fn-ss-summary-label">
                Times Opened
              </div>

              <div
                class="fn-ss-summary-value"
                id="fnSsTimesOpened"
              >
                0
              </div>
            </div>

            <div class="fn-ss-summary-item">
              <div class="fn-ss-summary-label">
                Active Sessions
              </div>

              <div
                class="fn-ss-summary-value"
                id="fnSsActiveSessions"
              >
                0
              </div>
            </div>

          </div>

        </div>

        <!-- SESSION DETAILS -->

        <div class="fn-ss-card">

          <div
            class="fn-ss-detail-title"
            id="fnSsDetailTitle"
          >
            Session Details
          </div>

          <div id="fnSsDetails"></div>

        </div>

      </main>
    `;

    document.body.appendChild(page);

    setupEvents();
  }

  /* =====================================================
     CURRENT STATUS
  ===================================================== */

  function renderCurrentStatus() {
    if (!storeData) return;

    const isOpen =
      storeData.currentStatus === "open";

    const title = $("fnSsStatusTitle");
    const badge = $("fnSsStatusBadge");

    title.className =
      "fn-ss-status-title " +
      (isOpen ? "open" : "closed");

    title.innerHTML =
      ICONS.store +
      (isOpen ? "Store Open" : "Store Closed");

    badge.className =
      "fn-ss-status-badge " +
      (isOpen ? "open" : "closed");

    badge.textContent =
      isOpen ? "Open" : "Closed";

    const lastTime = isOpen
      ? storeData.lastOpenedAt
      : storeData.lastClosedAt;

    $("fnSsLastTime").textContent = lastTime
      ? (isOpen
          ? "Last opened at "
          : "Last closed at ") +
        formatDateTime(lastTime)
      : "";
  }

  /* =====================================================
     DAILY DETAILS
  ===================================================== */

  function renderDayDetails() {
    const sessions = getDaySessions(
      selectedDate
    );

    const totalMs = sessions.reduce(
      (sum, session) =>
        sum + session.duration,
      0
    );

    $("fnSsTotalTime").textContent =
      durationText(totalMs);

    $("fnSsTimesOpened").textContent =
      sessions.filter(session => {
        const bounds = getDayBounds(
          selectedDate
        );

        return (
          session.start >= bounds.start &&
          session.start < bounds.end
        );
      }).length;

    $("fnSsActiveSessions").textContent =
      sessions.length;

    $("fnSsDetailTitle").textContent =
      "Session Details - " +
      formatDate(selectedDate);

    const container = $("fnSsDetails");
    container.replaceChildren();

    if (!sessions.length) {
      const empty = document.createElement("div");
      empty.className = "fn-ss-no-data";
      empty.textContent =
        "No store activity recorded";

      container.appendChild(empty);
      return;
    }

    sessions.forEach((session, index) => {
      const row = document.createElement("div");
      row.className = "fn-ss-session";

      const top = document.createElement("div");
      top.className = "fn-ss-session-top";

      const name = document.createElement("span");
      name.className = "fn-ss-session-name";
      name.textContent =
        "Session " + (index + 1);

      const duration = document.createElement("span");
      duration.className =
        "fn-ss-session-duration";

      duration.textContent =
        durationText(session.duration);

      top.append(name, duration);

      // OPENED TIME

      const openedRow = document.createElement("div");
      openedRow.className = "fn-ss-session-times";

      const openedLabel = document.createElement("span");
      openedLabel.textContent = "Opened";

      const openedValue = document.createElement("strong");
      openedValue.textContent =
        formatTime(session.effectiveStart);

      openedRow.append(openedLabel, openedValue);

      // CLOSED TIME

      const closedRow = document.createElement("div");
      closedRow.className = "fn-ss-session-times";

      const closedLabel = document.createElement("span");
      closedLabel.textContent = "Closed";

      const closedValue = document.createElement("strong");

      const isLive =
        session.isOpen &&
        selectedDate === todayKey();

      if (isLive) {
        closedValue.textContent = "Still Open";
        closedValue.classList.add("open");
      } else {
        closedValue.textContent =
          formatTime(session.effectiveEnd);
      }

      closedRow.append(closedLabel, closedValue);

      row.append(top, openedRow, closedRow);

      // MIDNIGHT CROSSING INFO

      const bounds = getDayBounds(selectedDate);
      const now = Date.now();

      const crossesDay =
        session.start < bounds.start ||
        (session.end ?? now) > bounds.end;

      if (crossesDay) {
        const info = document.createElement("div");
        info.className = "fn-ss-session-info";

        info.textContent =
          "Actual session: " +
          formatDateTime(session.opened_at) +
          " - " +
          (session.closed_at
            ? formatDateTime(session.closed_at)
            : "Still Open");

        row.appendChild(info);
      }

      container.appendChild(row);
    });
  }

  /* =====================================================
     UPDATE DATE UI
  ===================================================== */

  function updateDateUI() {
    const today = todayKey();

    if (selectedDate > today) {
      selectedDate = today;
    }

    $("fnSsDateText").textContent =
      formatDate(selectedDate);

    $("fnSsDatePicker").value =
      selectedDate;

    $("fnSsDatePicker").max =
      today;

    $("fnSsNext").disabled =
      selectedDate >= today;

    renderDayDetails();
  }

  /* =====================================================
     DATE PICKER
  ===================================================== */

  function openDatePicker() {
    const input = $("fnSsDatePicker");

    try {
      if (
        typeof input.showPicker === "function"
      ) {
        input.showPicker();
        return;
      }
    } catch {}

    input.focus();
    input.click();
  }

  /* =====================================================
     BUTTON EVENTS
  ===================================================== */

  function setupEvents() {
    $("fnStoreStatusBack").addEventListener(
      "click",
      closePage
    );

    $("fnSsPrevious").addEventListener(
      "click",
      () => {
        selectedDate = addDays(
          selectedDate,
          -1
        );

        updateDateUI();
      }
    );

    $("fnSsNext").addEventListener(
      "click",
      () => {
        if ($("fnSsNext").disabled) return;

        selectedDate = addDays(
          selectedDate,
          1
        );

        updateDateUI();
      }
    );

    $("fnSsDateButton").addEventListener(
      "click",
      openDatePicker
    );

    $("fnSsDatePicker").addEventListener(
      "change",
      event => {
        if (!event.target.value) return;

        selectedDate = event.target.value;

        updateDateUI();
      }
    );
  }

  /* =====================================================
     LOAD DATA
  ===================================================== */

  async function loadData() {
    const version = ++requestVersion;

    $("fnSsStatusTitle").textContent =
      "Loading...";

    $("fnSsStatusBadge").textContent = "—";
    $("fnSsLastTime").textContent = "";

    try {
      const data = await fetchStoreStatus();

      if (version !== requestVersion) {
        return;
      }

      storeData = data;

      renderCurrentStatus();
      updateDateUI();

    } catch (error) {
      if (version !== requestVersion) {
        return;
      }

      console.error(
        "Foodnati Store Status:",
        error
      );

      $("fnSsStatusTitle").textContent =
        "Unable to load";

      $("fnSsStatusBadge").textContent = "—";
    }
  }

  /* =====================================================
     LIVE TIMER
  ===================================================== */

  function startRefreshTimer() {
    stopRefreshTimer();

    refreshTimer = setInterval(() => {
      const page = $(PAGE_ID);

      if (
        !page?.classList.contains(
          "fn-store-status-open"
        )
      ) {
        return;
      }

      if (!storeData) return;

      renderDayDetails();
    }, 1000);
  }

  function stopRefreshTimer() {
    if (refreshTimer !== null) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }
  }

  /* =====================================================
     OPEN PAGE
  ===================================================== */

  function openPage() {
    createPage();

    previousFocus = document.activeElement;

    const page = $(PAGE_ID);

    page.classList.add(
      "fn-store-status-open"
    );

    page.setAttribute(
      "aria-hidden",
      "false"
    );

    selectedDate = todayKey();
    storeData = null;

    updateDateUI();
    loadData();
    startRefreshTimer();
  }

  /* =====================================================
     CLOSE PAGE
  ===================================================== */

  function closePage() {
    const page = $(PAGE_ID);
    if (!page) return;

    ++requestVersion;
    stopRefreshTimer();

    page.classList.remove(
      "fn-store-status-open"
    );

    page.setAttribute(
      "aria-hidden",
      "true"
    );

    if (previousFocus?.focus) {
      previousFocus.focus();
    }
  }

  /* =====================================================
     MENU CLICK
  ===================================================== */

  document.addEventListener(
    "click",
    event => {
      const menu = event.target.closest(
        "#fnStoreStatusMenu"
      );

      if (!menu) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      openPage();
    },
    true
  );

  /* =====================================================
     KEYBOARD
  ===================================================== */

  document.addEventListener(
    "keydown",
    event => {
      if (
        event.key === "Escape" &&
        $(PAGE_ID)?.classList.contains(
          "fn-store-status-open"
        )
      ) {
        closePage();
        return;
      }

      if (
        (event.key === "Enter" ||
         event.key === " ") &&
        event.target.closest(
          "#fnStoreStatusMenu"
        )
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();

        openPage();
      }
    },
    true
  );

  /* =====================================================
     PUBLIC FUNCTIONS
  ===================================================== */

  window.foodnatiOpenStoreStatus =
    openPage;

  window.foodnatiCloseStoreStatus =
    closePage;

  window.foodnatiRefreshStoreStatus =
    function () {
      if (
        $(PAGE_ID)?.classList.contains(
          "fn-store-status-open"
        )
      ) {
        return loadData();
      }

      return Promise.resolve();
    };

})();
