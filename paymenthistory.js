
(function () {
  "use strict";

  /* =========================================
     FOODNATI RESTAURANT PARTNER
     PAYMENT HISTORY - COMPLETE JS
     FONT AWESOME FIXED
  ========================================= */

  const MENU_ID = "fnPaymentHistoryMenu";
  const PAGE_ID = "fnPaymentHistoryPage";
  const STYLE_ID = "fnPaymentHistoryPageStyles";

  const TABLE = "foodnati_orders";
  const PARTNER_TABLE = "patnersfoodnati";
  const PAGE_SIZE = 500;

  let page = null;
  let orders = [];
  let searchValue = "";
  let selectedDate = "";
  let loading = false;
  let loadVersion = 0;

  const expanded = new Set();

  /* =========================================
     FONT AWESOME LOADER
  ========================================= */

  function ensureFontAwesome() {
    const existing = Array.from(
      document.querySelectorAll(
        'link[rel="stylesheet"]'
      )
    ).some(link =>
      /font-awesome|fontawesome|all\.min\.css/i.test(
        link.href || ""
      )
    );

    if (existing) return;

    const link = document.createElement("link");

    link.rel = "stylesheet";
    link.href =
      "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css";

    link.crossOrigin = "anonymous";

    document.head.appendChild(link);
  }

  /* =========================================
     HELPERS
  ========================================= */

  function escapeHTML(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[char]
    );
  }

  function parseJSON(value) {
    if (typeof value !== "string") {
      return value;
    }

    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }

  function number(value) {
    if (
      value === null ||
      value === undefined ||
      value === ""
    ) {
      return 0;
    }

    const n = Number(value);

    return Number.isFinite(n) ? n : 0;
  }

  function money(value) {
    return "₹" + number(value).toLocaleString(
      "en-IN",
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }
    );
  }

  function moneyOrDash(value) {
    if (
      value === null ||
      value === undefined ||
      value === ""
    ) {
      return "—";
    }

    return money(value);
  }

  function getDB() {
    return (
      window.foodnatiSupabase ||
      window.foodnatiAdmin?.getSupabase?.() ||
      null
    );
  }

  function normalizeMobile(value) {
    const digits = String(value ?? "")
      .replace(/\D/g, "")
      .slice(-10);

    return /^[6-9]\d{9}$/.test(digits)
      ? digits
      : "";
  }

  /* =========================================
     LOGIN MOBILE DETECTION
  ========================================= */

  function getMobile() {
    try {
      const session = parseJSON(
        localStorage.getItem(
          "foodnati_partner_session"
        )
      );

      if (
        session &&
        typeof session === "object"
      ) {
        const values = [
          session.mobile_number,
          session.mobile,
          session.phone,
          session.phone_number,
          session.user?.mobile_number,
          session.user?.mobile,
          session.restaurant?.mobile_number,
          session.partner?.mobile_number
        ];

        for (const value of values) {
          const mobile = normalizeMobile(value);

          if (mobile) return mobile;
        }
      }

      const saved = normalizeMobile(
        localStorage.getItem("foodnati_mobile")
      );

      if (saved) return saved;

    } catch (error) {
      console.warn(
        "Foodnati session error:",
        error
      );
    }

    const selectors = [
      "#fnRestaurantMobile",
      "#mobileNumber",
      "#mobile_number",
      "#phoneNumber",
      'input[name="mobile_number"]',
      'input[name="mobile"]',
      'input[type="tel"]'
    ];

    for (const selector of selectors) {
      const element =
        document.querySelector(selector);

      const mobile = normalizeMobile(
        element?.value ||
        element?.textContent
      );

      if (mobile) return mobile;
    }

    return "";
  }

  /* =========================================
     RESTAURANT ID
  ========================================= */

  function getProfileRestaurantId() {
    const element =
      document.getElementById(
        "fnRestaurantId"
      );

    const value = String(
      element?.value ||
      element?.textContent ||
      ""
    ).trim();

    if (
      value &&
      value !== "—" &&
      value.toLowerCase() !== "loading"
    ) {
      return value;
    }

    return "";
  }

  async function getRestaurantId(db) {
    const mobile = getMobile();

    if (mobile) {
      const { data, error } = await db
        .from(PARTNER_TABLE)
        .select("restaurant_id")
        .eq("mobile_number", mobile)
        .maybeSingle();

      if (error) {
        console.error(
          "Restaurant lookup error:",
          error
        );
      } else if (
        data?.restaurant_id !== null &&
        data?.restaurant_id !== undefined &&
        data?.restaurant_id !== ""
      ) {
        return String(data.restaurant_id);
      }
    }

    const profileId =
      getProfileRestaurantId();

    if (profileId) return profileId;

    throw new Error(
      "Restaurant ID unavailable. Please login again."
    );
  }

  /* =========================================
     ORDER HELPERS
  ========================================= */

  function getSettlement(order) {
    const data = parseJSON(
      order.settlement
    );

    return data &&
      typeof data === "object" &&
      !Array.isArray(data)
      ? data
      : {};
  }

  function getOrderItems(order) {
    const data = parseJSON(order.items);

    return Array.isArray(data)
      ? data
      : [];
  }

  function getOrderId(order) {
    return String(
      order.order_id ??
      order.id ??
      ""
    );
  }

  function getCharges(settlement) {
    const data = parseJSON(
      settlement.foodnati_charges
    );

    return data &&
      typeof data === "object" &&
      !Array.isArray(data)
      ? data
      : {};
  }

  function isSettled(order) {
    return String(
      getSettlement(order).status || ""
    ).toLowerCase() === "settled";
  }

  function getFoodType(item) {
    const value = String(
      item.veg_or_nonveg ?? ""
    ).trim().toLowerCase();

    if (
      [
        "no",
        "nonveg",
        "non-veg",
        "false"
      ].includes(value)
    ) {
      return "nonveg";
    }

    if (
      [
        "yes",
        "veg",
        "vegetarian",
        "true"
      ].includes(value)
    ) {
      return "veg";
    }

    return "unknown";
  }

  function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "—";
    }

    return date.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    });
  }

  function dateKey(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "";
    }

    const parts =
      new Intl.DateTimeFormat(
        "en-GB",
        {
          timeZone: "Asia/Kolkata",
          year: "numeric",
          month: "2-digit",
          day: "2-digit"
        }
      ).formatToParts(date);

    const get = type =>
      parts.find(
        part => part.type === type
      )?.value || "";

    return [
      get("year"),
      get("month"),
      get("day")
    ].join("-");
  }

  function getBody() {
    return document.getElementById(
      "fnPaymentHistoryBody"
    );
  }

  /* =========================================
     COMPLETE CSS
  ========================================= */

  function createStyles() {
    let style =
      document.getElementById(STYLE_ID);

    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }

    style.textContent = `

      /* MAIN PAGE */

      #${PAGE_ID} {
        position: fixed;
        inset: 0;
        z-index: 100000;
        display: none;
        flex-direction: column;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        overflow: hidden;
        background: #f7f9fb;
        color: #17243b;
        font-family: Arial, Helvetica, sans-serif;
        font-weight: 400;
      }

      #${PAGE_ID}.fn-payment-visible {
        display: flex;
      }

      #${PAGE_ID} *,
      #${PAGE_ID} *::before,
      #${PAGE_ID} *::after {
        box-sizing: border-box;
        letter-spacing: normal;
      }

      /* NORMAL FONT - TEXT ONLY */

      #${PAGE_ID} :not(i):not(.fa):not(.fas):not(.far):not(.fab):not(.fa-solid):not(.fa-regular):not(.fa-brands) {
        font-family: Arial, Helvetica, sans-serif !important;
      }

      /* FONT AWESOME ICON FIX */

      #${PAGE_ID} i.fa-solid,
      #${PAGE_ID} i.fas,
      #${PAGE_ID} i.fa-solid::before,
      #${PAGE_ID} i.fas::before {
        font-family: "Font Awesome 6 Free" !important;
        font-weight: 900 !important;
        font-style: normal !important;
        line-height: 1;
      }

      #${PAGE_ID} i.fa-regular,
      #${PAGE_ID} i.far,
      #${PAGE_ID} i.fa-regular::before,
      #${PAGE_ID} i.far::before {
        font-family: "Font Awesome 6 Free" !important;
        font-weight: 400 !important;
        font-style: normal !important;
        line-height: 1;
      }

      #${PAGE_ID} i.fa-brands,
      #${PAGE_ID} i.fab,
      #${PAGE_ID} i.fa-brands::before,
      #${PAGE_ID} i.fab::before {
        font-family: "Font Awesome 6 Brands" !important;
        font-weight: 400 !important;
        font-style: normal !important;
      }

      /* NAVBAR */

      #${PAGE_ID} .fn-payment-header {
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

      #${PAGE_ID} .fn-payment-back {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 34px;
        height: 36px;
        padding: 0;
        border: none;
        background: transparent;
        color: #17243b;
        font-size: 19px;
        cursor: pointer;
      }

      #${PAGE_ID} .fn-payment-title {
        margin: 0;
        color: #17243b;
        font-size: 18px;
        font-weight: 600;
      }

      /* FILTERS */

      #${PAGE_ID} .fn-payment-filters {
        flex-shrink: 0;
        width: 100%;
        padding: 12px 14px;
        background: #fff;
        border-bottom: 1px solid #edf0f3;
        z-index: 10;
      }

      #${PAGE_ID} .fn-payment-filter-row {
        display: flex;
        align-items: center;
        gap: 9px;
        width: 100%;
      }

      #${PAGE_ID} .fn-payment-search-box {
        display: flex;
        align-items: center;
        gap: 9px;
        flex: 1;
        min-width: 0;
        height: 44px;
        padding: 0 12px;
        background: #f5f7f9;
        border: 1px solid #e8ecf1;
        border-radius: 10px;
      }

      #${PAGE_ID} .fn-payment-search-box > i {
        color: #8994a2;
        font-size: 14px;
      }

      #${PAGE_ID} .fn-payment-search-input {
        flex: 1;
        min-width: 0;
        width: 100%;
        height: 100%;
        padding: 0;
        border: none;
        outline: none;
        background: transparent;
        color: #17243b;
        font-size: 13px;
        font-weight: 400;
      }

      #${PAGE_ID} .fn-payment-search-input::placeholder {
        color: #9aa3ae;
      }

      #${PAGE_ID} .fn-payment-search-clear {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        padding: 0;
        border: none;
        background: transparent;
        color: #8994a2;
        cursor: pointer;
      }

      #${PAGE_ID} .fn-payment-search-clear[hidden] {
        display: none !important;
      }

      /* CALENDAR */

      #${PAGE_ID} .fn-payment-calendar-wrap {
        position: relative;
        flex-shrink: 0;
      }

      #${PAGE_ID} .fn-payment-calendar-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 44px;
        height: 44px;
        border: 1px solid #e8ecf1;
        border-radius: 10px;
        background: #f5f7f9;
        color: #526780;
        font-size: 17px;
        cursor: pointer;
        pointer-events: none;
      }

      #${PAGE_ID} .fn-payment-calendar-btn.active {
        color: #1684c9;
        border-color: #b8dfff;
        background: #edf7ff;
      }

      #${PAGE_ID} .fn-payment-date-input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        opacity: 0;
        cursor: pointer;
      }

      #${PAGE_ID} .fn-payment-selected-date {
        display: none;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-top: 10px;
        padding: 9px 12px;
        background: #edf7ff;
        border-radius: 8px;
        color: #24618d;
        font-size: 11px;
      }

      #${PAGE_ID} .fn-payment-selected-date.visible {
        display: flex;
      }

      #${PAGE_ID} .fn-payment-reset-date {
        border: none;
        background: transparent;
        color: #1684c9;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
      }

      /* SCROLL */

      #${PAGE_ID} .fn-payment-scroll {
        flex: 1;
        min-height: 0;
        overflow-y: auto !important;
        overflow-x: hidden;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior-y: contain;
        touch-action: pan-y;
        padding:
          16px 14px
          calc(30px + env(safe-area-inset-bottom, 0px));
      }

      /* ORDER CARDS */

      #${PAGE_ID} .fn-ph-card {
        margin-bottom: 11px;
        background: #fff;
        border: 1px solid #e6ebf0;
        border-radius: 12px;
        overflow: hidden;
      }

      #${PAGE_ID} .fn-ph-card-button {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        width: 100%;
        padding: 17px 15px;
        border: none;
        background: #fff;
        text-align: left;
        cursor: pointer;
      }

      #${PAGE_ID} .fn-ph-order-info {
        flex: 1;
        min-width: 0;
      }

      #${PAGE_ID} .fn-ph-order-id {
        display: block;
        color: #17243b;
        font-size: 14px;
        font-weight: 600;
        overflow-wrap: anywhere;
      }

      #${PAGE_ID} .fn-ph-order-date {
        display: block;
        margin-top: 5px;
        color: #8a97a6;
        font-size: 11px;
        font-weight: 400;
      }

      #${PAGE_ID} .fn-ph-right {
        display: flex;
        align-items: center;
        gap: 12px;
        flex-shrink: 0;
      }

      #${PAGE_ID} .fn-ph-amount {
        color: #159653;
        font-size: 16px;
        font-weight: 600;
        white-space: nowrap;
        font-variant-numeric: normal;
      }

      #${PAGE_ID} .fn-ph-arrow {
        color: #8c98a6;
        font-size: 12px;
        transition: transform .2s;
      }

      #${PAGE_ID} .fn-ph-card.open .fn-ph-arrow {
        transform: rotate(180deg);
      }

      /* DROPDOWN */

      #${PAGE_ID} .fn-ph-details {
        display: none;
        padding: 0 15px 15px;
        border-top: 1px solid #edf0f3;
      }

      #${PAGE_ID} .fn-ph-card.open .fn-ph-details {
        display: block;
      }

      #${PAGE_ID} .fn-ph-section-title {
        margin: 17px 0 10px;
        color: #17243b;
        font-size: 13px;
        font-weight: 600;
      }

      /* ORDER ITEMS */

      #${PAGE_ID} .fn-ph-items {
        border: 1px solid #edf0f3;
        border-radius: 10px;
        overflow: hidden;
      }

      #${PAGE_ID} .fn-ph-item {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        padding: 13px 11px;
        background: #fff;
      }

      #${PAGE_ID} .fn-ph-item + .fn-ph-item {
        border-top: 1px solid #f0f2f5;
      }

      #${PAGE_ID} .fn-ph-item-left {
        display: flex;
        align-items: flex-start;
        gap: 9px;
        min-width: 0;
        flex: 1;
      }

      #${PAGE_ID} .fn-ph-food-dot {
        position: relative;
        display: inline-block;
        width: 13px;
        height: 13px;
        margin-top: 3px;
        border: 1px solid #b9c2cc;
        border-radius: 3px;
        flex-shrink: 0;
      }

      #${PAGE_ID} .fn-ph-food-dot::after {
        content: "";
        position: absolute;
        width: 6px;
        height: 6px;
        top: 2.5px;
        left: 2.5px;
        border-radius: 50%;
        background: #b9c2cc;
      }

      #${PAGE_ID} .fn-ph-food-dot.veg {
        border-color: #18a558;
      }

      #${PAGE_ID} .fn-ph-food-dot.veg::after {
        background: #18a558;
      }

      #${PAGE_ID} .fn-ph-food-dot.nonveg {
        border-color: #d33b3b;
      }

      #${PAGE_ID} .fn-ph-food-dot.nonveg::after {
        background: #d33b3b;
      }

      #${PAGE_ID} .fn-ph-item-info {
        min-width: 0;
        flex: 1;
      }

      #${PAGE_ID} .fn-ph-item-name {
        color: #17243b;
        font-size: 13px;
        font-weight: 500;
        line-height: 1.5;
        overflow-wrap: anywhere;
      }

      #${PAGE_ID} .fn-ph-item-meta {
        margin-top: 5px;
        color: #8995a4;
        font-size: 11px;
        font-weight: 400;
        line-height: 1.6;
      }

      #${PAGE_ID} .fn-ph-item-total {
        color: #17243b;
        font-size: 13px;
        font-weight: 500;
        white-space: nowrap;
      }

      #${PAGE_ID} .fn-ph-items-total {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        padding: 12px;
        border-top: 1px solid #edf0f3;
        background: #f8fafc;
      }

      #${PAGE_ID} .fn-ph-items-total span {
        color: #64748b;
        font-size: 12px;
        font-weight: 500;
      }

      #${PAGE_ID} .fn-ph-items-total .fn-ph-money {
        color: #17243b;
        font-size: 13px;
        font-weight: 600;
      }

      /* SETTLEMENT LINES */

      #${PAGE_ID} .fn-ph-line {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 14px;
        padding: 11px 0;
        border-bottom: 1px solid #f0f2f5;
      }

      #${PAGE_ID} .fn-ph-line span {
        color: #778698;
        font-size: 12px;
        font-weight: 400;
      }

      #${PAGE_ID} .fn-ph-line strong {
        color: #17243b;
        font-size: 12px;
        font-weight: 500;
        text-align: right;
        overflow-wrap: anywhere;
      }

      #${PAGE_ID} .fn-ph-line strong.green {
        color: #159653;
      }

      #${PAGE_ID} .fn-ph-line strong.blue {
        color: #168bd1;
      }

      /* FINAL SETTLEMENT */

      #${PAGE_ID} .fn-ph-total {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-top: 15px;
        padding: 14px;
        border-radius: 9px;
        background: #eefaf3;
      }

      #${PAGE_ID} .fn-ph-total span {
        color: #287b4c;
        font-size: 12px;
        font-weight: 500;
      }

      #${PAGE_ID} .fn-ph-total .fn-ph-money {
        color: #159653;
        font-size: 16px;
        font-weight: 600;
      }

      /* LOADING / EMPTY / ERROR */

      #${PAGE_ID} .fn-ph-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 230px;
        gap: 12px;
        color: #8794a3;
        font-size: 12px;
        text-align: center;
        padding: 15px;
      }

      #${PAGE_ID} .fn-ph-spinner {
        width: 32px;
        height: 32px;
        border: 3px solid #e5eaf0;
        border-top-color: #17243b;
        border-radius: 50%;
        animation: fnPHSpin .75s linear infinite;
      }

      @keyframes fnPHSpin {
        to {
          transform: rotate(360deg);
        }
      }

      #${PAGE_ID} .fn-ph-retry {
        padding: 10px 18px;
        border: 1px solid #dfe5ec;
        border-radius: 8px;
        background: #fff;
        color: #17243b;
        font-size: 12px;
        cursor: pointer;
      }

      @media (min-width: 768px) {
        #${PAGE_ID} .fn-payment-filters,
        #${PAGE_ID} .fn-payment-scroll {
          padding-left:
            max(20px, calc((100% - 780px) / 2));
          padding-right:
            max(20px, calc((100% - 780px) / 2));
        }
      }

    `;
  }

  /* =========================================
     CREATE PAGE
  ========================================= */

  function createPage() {
    page = document.getElementById(PAGE_ID);

    if (page) return;

    page = document.createElement("section");

    page.id = PAGE_ID;
    page.className = "fn-payment-page";
    page.setAttribute("aria-hidden", "true");

    page.innerHTML = `

      <header class="fn-payment-header">

        <button
          type="button"
          id="fnPaymentHistoryBack"
          class="fn-payment-back"
          aria-label="Back"
        >
          <i class="fa-solid fa-arrow-left"></i>
        </button>

        <h2 class="fn-payment-title">
          Payment History
        </h2>

      </header>

      <div class="fn-payment-filters">

        <div class="fn-payment-filter-row">

          <div class="fn-payment-search-box">

            <i class="fa-solid fa-magnifying-glass"></i>

            <input
              type="search"
              id="fnPaymentHistorySearch"
              class="fn-payment-search-input"
              placeholder="Search Order ID..."
              autocomplete="off"
              spellcheck="false"
            >

            <button
              type="button"
              id="fnPaymentHistoryClear"
              class="fn-payment-search-clear"
              aria-label="Clear search"
              hidden
            >
              <i class="fa-solid fa-xmark"></i>
            </button>

          </div>

          <div class="fn-payment-calendar-wrap">

            <button
              type="button"
              id="fnPaymentCalendarBtn"
              class="fn-payment-calendar-btn"
              aria-label="Select date"
            >
              <i class="fa-regular fa-calendar"></i>
            </button>

            <input
              type="date"
              id="fnPaymentHistoryDate"
              class="fn-payment-date-input"
              aria-label="Filter by date"
            >

          </div>

        </div>

        <div
          class="fn-payment-selected-date"
          id="fnPaymentSelectedDate"
        >
          <span id="fnPaymentDateLabel"></span>

          <button
            type="button"
            id="fnPaymentResetDate"
            class="fn-payment-reset-date"
          >
            Clear
          </button>
        </div>

      </div>

      <div
        class="fn-payment-scroll"
        id="fnPaymentHistoryBody"
      ></div>

    `;

    document.body.appendChild(page);

    setupEvents();
  }

  /* =========================================
     FILTER EVENTS
  ========================================= */

  function notifyFilters() {
    window.dispatchEvent(
      new CustomEvent(
        "foodnatiPaymentHistoryFilter",
        {
          detail: {
            search: searchValue,
            date: selectedDate
          }
        }
      )
    );
  }

  function setupEvents() {
    const search = document.getElementById(
      "fnPaymentHistorySearch"
    );

    const clear = document.getElementById(
      "fnPaymentHistoryClear"
    );

    const date = document.getElementById(
      "fnPaymentHistoryDate"
    );

    const dateLabel = document.getElementById(
      "fnPaymentDateLabel"
    );

    const selectedDateBox =
      document.getElementById(
        "fnPaymentSelectedDate"
      );

    const calendarBtn =
      document.getElementById(
        "fnPaymentCalendarBtn"
      );

    document.getElementById(
      "fnPaymentHistoryBack"
    ).addEventListener(
      "click",
      closePage
    );

    search.addEventListener(
      "input",
      function () {
        searchValue =
          this.value.trim().toLowerCase();

        clear.hidden = !this.value;

        renderOrders();
        notifyFilters();
      }
    );

    clear.addEventListener(
      "click",
      function () {
        search.value = "";
        searchValue = "";
        clear.hidden = true;

        renderOrders();
        notifyFilters();

        search.focus();
      }
    );

    date.addEventListener(
      "change",
      function () {
        selectedDate = date.value;

        if (selectedDate) {
          const [year, month, day] =
            selectedDate
              .split("-")
              .map(Number);

          dateLabel.textContent =
            new Date(
              year,
              month - 1,
              day
            ).toLocaleDateString(
              "en-IN",
              {
                day: "2-digit",
                month: "short",
                year: "numeric"
              }
            );

          selectedDateBox.classList.add(
            "visible"
          );

          calendarBtn.classList.add(
            "active"
          );

        } else {
          dateLabel.textContent = "";

          selectedDateBox.classList.remove(
            "visible"
          );

          calendarBtn.classList.remove(
            "active"
          );
        }

        renderOrders();
        notifyFilters();
      }
    );

    document.getElementById(
      "fnPaymentResetDate"
    ).addEventListener(
      "click",
      function () {
        date.value = "";

        date.dispatchEvent(
          new Event("change")
        );
      }
    );

    /* ORDER DROPDOWN */

    getBody().addEventListener(
      "click",
      function (event) {
        const retry =
          event.target.closest(
            ".fn-ph-retry"
          );

        if (retry) {
          loadPayments();
          return;
        }

        const button =
          event.target.closest(
            ".fn-ph-card-button"
          );

        if (!button) return;

        const card =
          button.closest(
            ".fn-ph-card"
          );

        const id =
          button.dataset.orderId;

        if (expanded.has(id)) {
          expanded.delete(id);
        } else {
          expanded.add(id);
        }

        const open = expanded.has(id);

        card.classList.toggle(
          "open",
          open
        );

        button.setAttribute(
          "aria-expanded",
          String(open)
        );
      }
    );
  }

  /* =========================================
     SETTLEMENT DETAIL ROW
  ========================================= */

  function detailLine(
    label,
    value,
    color = ""
  ) {
    return `

      <div class="fn-ph-line">

        <span>
          ${escapeHTML(label)}
        </span>

        <strong class="${color}">
          ${escapeHTML(value)}
        </strong>

      </div>

    `;
  }

  /* =========================================
     ORDER ITEMS
  ========================================= */

  function renderItems(order) {
    const items = getOrderItems(order);

    if (!items.length) {
      return `

        <div class="fn-ph-items">
          <div class="fn-ph-item">
            <span class="fn-ph-item-meta">
              No order items available
            </span>
          </div>
        </div>

      `;
    }

    let total = 0;

    const html = items.map(item => {
      const name = String(
        item.product_name ||
        "Unnamed item"
      ).trim();

      const quantity =
        number(item.quantity);

      const unitPrice =
        number(item.unit_price);

      const lineTotal =
        item.line_total !== undefined &&
        item.line_total !== null
          ? number(item.line_total)
          : quantity * unitPrice;

      const unit = String(
        item.unit || ""
      ).trim();

      const foodType =
        getFoodType(item);

      total += lineTotal;

      return `

        <div class="fn-ph-item">

          <div class="fn-ph-item-left">

            <span
              class="fn-ph-food-dot ${foodType}"
            ></span>

            <div class="fn-ph-item-info">

              <div class="fn-ph-item-name">
                ${escapeHTML(name)}
              </div>

              <div class="fn-ph-item-meta">

                ${escapeHTML(quantity)}
                × ${money(unitPrice)}

                ${
                  unit
                    ? ` · ${escapeHTML(unit)}`
                    : ""
                }

              </div>

            </div>

          </div>

          <span class="fn-ph-item-total">
            ${money(lineTotal)}
          </span>

        </div>

      `;
    }).join("");

    return `

      <div class="fn-ph-items">

        ${html}

        <div class="fn-ph-items-total">

          <span>Items Total</span>

          <span class="fn-ph-money">
            ${money(total)}
          </span>

        </div>

      </div>

    `;
  }

  /* =========================================
     ORDER CARD
  ========================================= */

  function orderCard(order) {
    const id = getOrderId(order);

    const settlement =
      getSettlement(order);

    const charges =
      getCharges(settlement);

    const open =
      expanded.has(id);

    const amount = moneyOrDash(
      settlement.restaurant_settlement_amount
    );

    return `

      <article
        class="fn-ph-card ${open ? "open" : ""}"
      >

        <button
          type="button"
          class="fn-ph-card-button"
          data-order-id="${escapeHTML(id)}"
          aria-expanded="${open}"
        >

          <div class="fn-ph-order-info">

            <span class="fn-ph-order-id">
              Order #${escapeHTML(id)}
            </span>

            <span class="fn-ph-order-date">
              ${escapeHTML(
                formatDate(
                  settlement.settled_at
                )
              )}
            </span>

          </div>

          <div class="fn-ph-right">

            <span class="fn-ph-amount">
              ${amount}
            </span>

            <i
              class="fa-solid fa-chevron-down fn-ph-arrow"
            ></i>

          </div>

        </button>

        <div class="fn-ph-details">

          <div class="fn-ph-section-title">
            Order Items
          </div>

          ${renderItems(order)}

          <div class="fn-ph-section-title">
            Settlement Details
          </div>

          ${detailLine(
            "Customer Final Bill",
            moneyOrDash(
              settlement.customer_final_bill
            )
          )}

          ${detailLine(
            "Restaurant Settlement",
            amount,
            "green"
          )}

          ${detailLine(
            "Foodnati Charges",
            moneyOrDash(charges.total),
            "blue"
          )}

          ${detailLine(
            "Delivery Partner Fee",
            moneyOrDash(
              settlement.delivery_partner_fee
            )
          )}

          ${detailLine(
            "GST",
            moneyOrDash(settlement.gst)
          )}

          <div class="fn-ph-section-title">
            Foodnati Charges Breakdown
          </div>

          ${detailLine(
            "Foodnati Extra Price",
            moneyOrDash(
              charges.foodnati_extra_price
            )
          )}

          ${detailLine(
            "Restaurant Commission",
            moneyOrDash(
              charges.restaurant_commission
            )
          )}

          ${detailLine(
            "Total Foodnati Charges",
            moneyOrDash(charges.total),
            "blue"
          )}

          ${detailLine(
            "Commission Percentage",
            settlement.commission_percentage == null
              ? "—"
              : String(
                  settlement.commission_percentage
                ) + "%"
          )}

          <div class="fn-ph-section-title">
            Transaction Information
          </div>

          ${detailLine(
            "Transaction ID",
            settlement.transaction_id || "—"
          )}

          ${detailLine(
            "Settlement Date",
            formatDate(
              settlement.settled_at
            )
          )}

          <div class="fn-ph-total">

            <span>
              Restaurant Settlement Amount
            </span>

            <span class="fn-ph-money">
              ${amount}
            </span>

          </div>

        </div>

      </article>

    `;
  }

  /* =========================================
     SEARCH AND DATE FILTER
  ========================================= */

  function filteredOrders() {
    return orders.filter(order => {
      const settlement =
        getSettlement(order);

      const itemNames =
        getOrderItems(order)
          .map(
            item =>
              item.product_name || ""
          )
          .join(" ");

      const text = [
        getOrderId(order),
        settlement.transaction_id || "",
        itemNames
      ].join(" ").toLowerCase();

      const matchesSearch =
        text.includes(searchValue);

      const matchesDate =
        !selectedDate ||
        dateKey(
          settlement.settled_at
        ) === selectedDate;

      return (
        matchesSearch &&
        matchesDate
      );
    });
  }

  function renderOrders() {
    if (loading) return;

    const body = getBody();

    if (!body) return;

    const filtered =
      filteredOrders();

    if (!filtered.length) {
      body.innerHTML = `

        <div class="fn-ph-state">
          No payment history found.
        </div>

      `;

      return;
    }

    body.innerHTML =
      filtered
        .map(orderCard)
        .join("");
  }

  /* =========================================
     SUPABASE FETCH
  ========================================= */

  async function fetchSettledOrders(
    db,
    restaurantId
  ) {
    const result = [];

    let from = 0;

    while (true) {
      const { data, error } = await db
        .from(TABLE)
        .select(
          "order_id,items,restaurant_details,settlement"
        )
        .eq(
          "restaurant_details->>restaurant_id",
          restaurantId
        )
        .eq(
          "settlement->>status",
          "settled"
        )
        .order(
          "order_id",
          {
            ascending: false
          }
        )
        .range(
          from,
          from + PAGE_SIZE - 1
        );

      if (error) throw error;

      const rows = data || [];

      result.push(...rows);

      if (rows.length < PAGE_SIZE) {
        break;
      }

      from += PAGE_SIZE;
    }

    return result;
  }

  /* =========================================
     LOAD PAYMENTS
  ========================================= */

  async function loadPayments() {
    const version = ++loadVersion;

    loading = true;
    orders = [];
    expanded.clear();

    const body = getBody();

    if (!body) {
      loading = false;
      return;
    }

    body.innerHTML = `

      <div class="fn-ph-state">
        <div class="fn-ph-spinner"></div>
      </div>

    `;

    try {
      const db = getDB();

      if (
        !db ||
        typeof db.from !== "function"
      ) {
        throw new Error(
          "Supabase connection unavailable"
        );
      }

      const restaurantId =
        await getRestaurantId(db);

      const rows =
        await fetchSettledOrders(
          db,
          restaurantId
        );

      if (version !== loadVersion) {
        return;
      }

      orders =
        rows.filter(isSettled);

      orders.sort((a, b) => {
        const dateA =
          new Date(
            getSettlement(a).settled_at || 0
          ).getTime() || 0;

        const dateB =
          new Date(
            getSettlement(b).settled_at || 0
          ).getTime() || 0;

        return dateB - dateA;
      });

    } catch (error) {
      if (version !== loadVersion) {
        return;
      }

      console.error(
        "Foodnati Payment History Error:",
        error
      );

      loading = false;

      body.innerHTML = `

        <div class="fn-ph-state">

          <span>
            ${escapeHTML(
              error.message ||
              "Unable to load payment history"
            )}
          </span>

          <button
            type="button"
            class="fn-ph-retry"
          >
            Try Again
          </button>

        </div>

      `;

      return;
    }

    if (version !== loadVersion) {
      return;
    }

    loading = false;

    renderOrders();
  }

  /* =========================================
     OPEN / CLOSE
  ========================================= */

  function openPage() {
    ensureFontAwesome();
    createStyles();
    createPage();

    page.classList.add(
      "fn-payment-visible"
    );

    page.setAttribute(
      "aria-hidden",
      "false"
    );

    searchValue = "";
    selectedDate = "";

    const search =
      document.getElementById(
        "fnPaymentHistorySearch"
      );

    const date =
      document.getElementById(
        "fnPaymentHistoryDate"
      );

    search.value = "";
    date.value = "";

    document.getElementById(
      "fnPaymentHistoryClear"
    ).hidden = true;

    document.getElementById(
      "fnPaymentSelectedDate"
    ).classList.remove(
      "visible"
    );

    document.getElementById(
      "fnPaymentCalendarBtn"
    ).classList.remove(
      "active"
    );

    loadPayments();
  }

  function closePage() {
    if (!page) return;

    ++loadVersion;
    loading = false;

    page.classList.remove(
      "fn-payment-visible"
    );

    page.setAttribute(
      "aria-hidden",
      "true"
    );
  }

  function isOpen() {
    return Boolean(
      page?.classList.contains(
        "fn-payment-visible"
      )
    );
  }

  /* =========================================
     MENU CLICK
  ========================================= */

  document.addEventListener(
    "click",
    function (event) {
      const trigger =
        event.target instanceof Element
          ? event.target.closest(
              "#" + MENU_ID
            )
          : null;

      if (!trigger) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      openPage();
    },
    true
  );

  document.addEventListener(
    "keydown",
    function (event) {
      const trigger =
        event.target instanceof Element
          ? event.target.closest(
              "#" + MENU_ID
            )
          : null;

      if (
        trigger &&
        (
          event.key === "Enter" ||
          event.key === " "
        )
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();

        openPage();
        return;
      }

      if (
        event.key === "Escape" &&
        isOpen()
      ) {
        closePage();
      }
    },
    true
  );

  /* =========================================
     INITIALIZE
  ========================================= */

  function init() {
    ensureFontAwesome();
    createStyles();
    createPage();

    console.log(
      "Foodnati Payment History Ready - Font Awesome Fixed"
    );
  }

  if (
    document.readyState === "loading"
  ) {
    document.addEventListener(
      "DOMContentLoaded",
      init,
      {
        once: true
      }
    );
  } else {
    init();
  }

  window.foodnatiPaymentHistoryPage = {
    open: openPage,
    close: closePage,
    reload: loadPayments
  };

})();
