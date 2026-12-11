
/* ============================================
   FOODNATI RESTAURANT PARTNER - YOUR EARNINGS
   COMPLETE JS - NESTED ORDER DROPDOWNS
============================================ */

(function () {
  "use strict";

  const PAGE_ID = "fnRestaurantYourEarningsPage";
  const STYLE_ID = "fnRestaurantYourEarningsStyles";
  const TIMEZONE = "Asia/Kolkata";

  const $ = id => document.getElementById(id);

  const ICONS = {
    back: `<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>`,
    left: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>`,
    right: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`,
    down: `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`,
    calendar: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>`
  };

  let currentFilter = "day";
  let selectedDate = todayKey();

  let restaurantCache = null;
  let ordersCache = null;
  let requestVersion = 0;
  let previousFocus = null;

  // Each order has its own dropdown state.
  const expandedOrders = new Set();

  /* ============================================
     HELPERS
  ============================================ */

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

  function sameId(a, b) {
    if (a == null || b == null) return false;

    const first = String(a).trim();
    const second = String(b).trim();

    return first !== "" && first === second;
  }

  function numeric(value) {
    if (value == null || value === "") return null;

    const n = Number(value);

    return Number.isFinite(n) ? n : null;
  }

  function money(value) {
    return "₹" + Number(value).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function indiaDateKey(date) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: TIMEZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(date);

    const values = {};

    parts.forEach(part => {
      values[part.type] = part.value;
    });

    return `${values.year}-${values.month}-${values.day}`;
  }

  function todayKey() {
    return indiaDateKey(new Date());
  }

  function dateFromKey(key) {
    return new Date(key + "T12:00:00");
  }

  function keyFromDate(date) {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");
  }

  function addDays(key, count) {
    const date = dateFromKey(key);
    date.setDate(date.getDate() + count);

    return keyFromDate(date);
  }

  function addMonths(key, count) {
    const date = dateFromKey(key);

    date.setDate(1);
    date.setMonth(date.getMonth() + count);

    return keyFromDate(date);
  }

  function getPeriod() {
    if (currentFilter === "day") {
      return {
        start: selectedDate,
        end: selectedDate
      };
    }

    if (currentFilter === "week") {
      const date = dateFromKey(selectedDate);

      const offset = (date.getDay() + 6) % 7;

      date.setDate(date.getDate() - offset);

      const start = keyFromDate(date);

      return {
        start,
        end: addDays(start, 6)
      };
    }

    const start = selectedDate.slice(0, 7) + "-01";

    const date = dateFromKey(start);

    date.setMonth(date.getMonth() + 1);
    date.setDate(0);

    return {
      start,
      end: keyFromDate(date)
    };
  }

  function formatDate(key, options) {
    return dateFromKey(key).toLocaleDateString(
      "en-IN",
      options
    );
  }

  function getPeriodLabel() {
    const period = getPeriod();

    if (currentFilter === "month") {
      return formatDate(selectedDate, {
        month: "long",
        year: "numeric"
      });
    }

    if (currentFilter === "week") {
      return formatDate(period.start, {
        day: "numeric",
        month: "short"
      }) + " - " + formatDate(period.end, {
        day: "numeric",
        month: "short",
        year: "numeric"
      });
    }

    return formatDate(selectedDate, {
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  }

  /* ============================================
     SUPABASE
  ============================================ */

  function getDB() {
    const db =
      window.foodnatiSupabase ||
      window.supabaseClient ||
      window.supabaseDB;

    if (!db || typeof db.from !== "function") {
      throw new Error("Supabase connection unavailable");
    }

    return db;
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

  function getRestaurantSessionId() {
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

  /* ============================================
     RESTAURANT DATA
  ============================================ */

  async function fetchRestaurant() {
    const db = getDB();

    const mobile = getMobile();
    const sessionId = getRestaurantSessionId();

    let query = db
      .from("patnersfoodnati")
      .select(
        "restaurant_id,restaurant_name,mobile_number,products"
      );

    if (mobile) {
      query = query.eq("mobile_number", mobile);
    } else if (sessionId != null) {
      query = query.eq("restaurant_id", sessionId);
    } else {
      throw new Error("Restaurant login details missing");
    }

    const { data, error } = await query.limit(2);

    if (error) throw error;

    if (!data?.length) {
      throw new Error("Restaurant not found");
    }

    if (data.length > 1) {
      throw new Error("Multiple restaurant records");
    }

    const row = data[0];

    if (row.restaurant_id == null) {
      throw new Error("Restaurant ID missing");
    }

    const products = parseJSON(row.products, []);

    if (!Array.isArray(products)) {
      throw new Error("Invalid products JSON");
    }

    return {
      id: row.restaurant_id,
      name: row.restaurant_name || "",
      mobile: row.mobile_number || "",
      products
    };
  }

  /* ============================================
     ORDERS DATA
  ============================================ */

  async function fetchDeliveredOrders() {
    const db = getDB();

    const orders = [];
    const pageSize = 500;

    for (
      let offset = 0;
      ;
      offset += pageSize
    ) {
      const { data, error } = await db
        .from("foodnati_orders")
        .select("*")
        .eq("order_status", "delivered")
        .range(
          offset,
          offset + pageSize - 1
        );

      if (error) throw error;

      orders.push(...(data || []));

      if (!data || data.length < pageSize) {
        break;
      }
    }

    return orders;
  }

  function getOrderRestaurant(order) {
    const details = parseJSON(
      order.restaurant_details,
      {}
    );

    return details &&
      typeof details === "object" &&
      !Array.isArray(details)
        ? details
        : {};
  }

  function getOrderItems(order) {
    const items = parseJSON(order.items, []);

    return Array.isArray(items) ? items : [];
  }

  function getRestaurantItems(order, restaurant) {
    const details = getOrderRestaurant(order);
    const items = getOrderItems(order);

    if (!items.length) return [];

    const matched = items.filter(item =>
      sameId(item.restaurant_id, restaurant.id)
    );

    if (matched.length) return matched;

    if (!sameId(details.restaurant_id, restaurant.id)) {
      return [];
    }

    return items.filter(item =>
      item.restaurant_id == null ||
      String(item.restaurant_id).trim() === ""
    );
  }

  function getOrderDate(order) {
    const value =
      order.delivered_at ||
      order.delivery_completed_at ||
      order.updated_at ||
      order.created_at ||
      order.ordered_at;

    if (!value) return null;

    const date = new Date(value);

    return Number.isNaN(date.getTime())
      ? null
      : indiaDateKey(date);
  }

  function getOrderId(order) {
    return (
      order.order_id ??
      order.id ??
      order.order_number ??
      "—"
    );
  }

  /* ============================================
     PRODUCT PRICE
  ============================================ */

  function getRestaurantPrice(productId, products) {
    const product = products.find(p =>
      sameId(p.product_id, productId)
    );

    if (!product) return null;

    const price = numeric(
      product.current_restaurant_price
    );

    if (price == null || price < 0) {
      return null;
    }

    return price;
  }

  /* ============================================
     EARNINGS CALCULATION
  ============================================ */

  function calculateOrder(order, restaurant) {
    const items = getRestaurantItems(
      order,
      restaurant
    );

    if (!items.length) return null;

    const productDetails = [];

    let earnings = 0;
    let incomplete = false;

    for (const item of items) {
      const quantity = numeric(item.quantity);

      const price = getRestaurantPrice(
        item.product_id,
        restaurant.products
      );

      if (
        quantity == null ||
        quantity <= 0 ||
        price == null
      ) {
        incomplete = true;

        console.warn(
          "Restaurant earnings: missing item data",
          {
            order_id: getOrderId(order),
            product_id: item.product_id
          }
        );

        continue;
      }

      const itemTotal = quantity * price;

      productDetails.push({
        product_id: item.product_id,
        product_name: String(
          item.product_name || "Product"
        ),
        quantity,
        price,
        total: itemTotal
      });

      earnings += itemTotal;
    }

    return {
      id: getOrderId(order),
      date: getOrderDate(order),
      earnings: incomplete ? null : earnings,
      items: productDetails,
      incomplete
    };
  }

  function calculatePeriodData(restaurant, orders) {
    const period = getPeriod();

    const completed = [];

    for (const order of orders) {
      if (
        String(order.order_status || "").trim() !==
        "delivered"
      ) {
        continue;
      }

      const result = calculateOrder(
        order,
        restaurant
      );

      if (!result || !result.date) continue;

      if (
        result.date < period.start ||
        result.date > period.end
      ) {
        continue;
      }

      // Preserve existing incomplete-order handling.
      if (result.incomplete) continue;

      completed.push(result);
    }

    return completed;
  }

  /* ============================================
     CSS
  ============================================ */

  function createStyles() {
    if ($(STYLE_ID)) return;

    const style = document.createElement("style");

    style.id = STYLE_ID;

    style.textContent = `

      #${PAGE_ID} {
        position: fixed;
        inset: 0;
        z-index: 100000;
        display: none;
        flex-direction: column;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        background: #f7f9fb;
        color: #17243b;
        overflow: hidden;
        font-family: Arial, Helvetica, sans-serif;
      }

      #${PAGE_ID}.fn-re-open {
        display: flex;
      }

      #${PAGE_ID} *,
      #${PAGE_ID} *::before,
      #${PAGE_ID} *::after {
        box-sizing: border-box;
        font-family: Arial, Helvetica, sans-serif;
      }

      #${PAGE_ID} svg {
        display: block;
        flex-shrink: 0;
      }

      #${PAGE_ID} button {
        font-family: Arial, Helvetica, sans-serif;
        cursor: pointer;
      }

      /* HEADER */

      #${PAGE_ID} .fn-re-header {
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

      #${PAGE_ID} .fn-re-back {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 34px;
        height: 36px;
        padding: 0;
        border: 0;
        background: transparent;
        color: #17243b;
      }

      #${PAGE_ID} .fn-re-header-title {
        margin: 0;
        font-size: 17px;
        font-weight: 600;
      }

      /* SCROLL CONTENT */

      #${PAGE_ID} .fn-re-content {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior-y: contain;
        touch-action: pan-y;
        padding:
          16px 14px
          calc(30px + env(safe-area-inset-bottom, 0px));
      }

      /* FILTERS */

      #${PAGE_ID} .fn-re-filters {
        display: flex;
        gap: 10px;
        margin-bottom: 16px;
      }

      #${PAGE_ID} .fn-re-filter {
        flex: 1;
        height: 43px;
        border: 1px solid #e1e6ed;
        border-radius: 11px;
        background: #fff;
        color: #707b8b;
        font-size: 13px;
        font-weight: 500;
      }

      #${PAGE_ID} .fn-re-filter.active {
        background: #e2f0ff;
        border-color: #84b9ef;
        color: #327bb8;
        font-weight: 600;
      }

      /* TOTAL CARD */

      #${PAGE_ID} .fn-re-total-card {
        padding: 20px 16px 24px;
        background: #fff;
        border: 1px solid #e6ebf0;
        border-radius: 13px;
      }

      #${PAGE_ID} .fn-re-date-wrap {
        position: relative;
        display: flex;
        justify-content: center;
      }

      #${PAGE_ID} .fn-re-date-button {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 9px;
        max-width: 100%;
        padding: 5px 8px;
        border: 0;
        background: transparent;
        color: #334155;
        font-size: 13px;
        font-weight: 500;
      }

      #${PAGE_ID} .fn-re-calendar-icon {
        color: #327bb8;
      }

      #${PAGE_ID} .fn-re-date-chevron {
        color: #64748b;
      }

      #${PAGE_ID} .fn-re-date-input {
        position: absolute;
        width: 1px;
        height: 1px;
        opacity: 0;
        pointer-events: none;
      }

      #${PAGE_ID} .fn-re-total-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-top: 20px;
        padding-top: 18px;
        border-top: 1px solid #f0f2f5;
      }

      #${PAGE_ID} .fn-re-arrow {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 38px;
        height: 38px;
        border: 0;
        border-radius: 50%;
        background: #f4f7fb;
        color: #64748b;
      }

      #${PAGE_ID} .fn-re-arrow:disabled {
        opacity: .3;
        cursor: not-allowed;
      }

      #${PAGE_ID} .fn-re-total-center {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 9px;
        text-align: center;
      }

      #${PAGE_ID} .fn-re-total-label {
        font-size: 14px;
        font-weight: 600;
        color: #252525;
      }

      #${PAGE_ID} .fn-re-total-amount {
        font-size: 30px;
        font-weight: 600;
        color: #171717;
        font-variant-numeric: tabular-nums;
      }

      /* MAIN ORDER EARNINGS DROPDOWN */

      #${PAGE_ID} .fn-re-order-card {
        margin-top: 12px;
        background: #fff;
        border: 1px solid #e6ebf0;
        border-radius: 13px;
        overflow: hidden;
      }

      #${PAGE_ID} .fn-re-order-toggle {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        width: 100%;
        min-height: 65px;
        padding: 16px;
        border: 0;
        background: transparent;
        text-align: left;
      }

      #${PAGE_ID} .fn-re-order-title {
        font-size: 14px;
        font-weight: 600;
        color: #252525;
      }

      #${PAGE_ID} .fn-re-order-right {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      #${PAGE_ID} .fn-re-order-amount {
        font-size: 16px;
        font-weight: 600;
        color: #171717;
        white-space: nowrap;
      }

      #${PAGE_ID} .fn-re-order-chevron {
        color: #64748b;
        transition: transform .2s;
      }

      #${PAGE_ID} .fn-re-order-card.open
      .fn-re-order-chevron {
        transform: rotate(180deg);
      }

      #${PAGE_ID} .fn-re-order-details {
        padding: 0 16px 12px;
        border-top: 1px solid #f0f0f0;
      }

      #${PAGE_ID} .fn-re-order-details[hidden] {
        display: none !important;
      }

      /* INDIVIDUAL ORDER DROPDOWN */

      #${PAGE_ID} .fn-re-order-item {
        border-bottom: 1px solid #f2f2f2;
      }

      #${PAGE_ID} .fn-re-order-item:last-child {
        border-bottom: none;
      }

      #${PAGE_ID} .fn-re-order-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: 100%;
        min-height: 60px;
        padding: 14px 0;
        border: 0;
        background: transparent;
        text-align: left;
      }

      #${PAGE_ID} .fn-re-order-id {
        flex: 1;
        min-width: 0;
        font-size: 12px;
        font-weight: 600;
        color: #252525;
        overflow-wrap: anywhere;
      }

      #${PAGE_ID} .fn-re-order-item-right {
        display: flex;
        align-items: center;
        gap: 9px;
        flex-shrink: 0;
      }

      #${PAGE_ID} .fn-re-order-money {
        font-size: 13px;
        font-weight: 600;
        color: #171717;
        white-space: nowrap;
      }

      #${PAGE_ID} .fn-re-item-chevron {
        color: #64748b;
        transition: transform .2s;
      }

      #${PAGE_ID} .fn-re-order-item.open
      .fn-re-item-chevron {
        transform: rotate(180deg);
      }

      /* PRODUCT DETAILS */

      #${PAGE_ID} .fn-re-item-products {
        padding: 0 0 12px;
      }

      #${PAGE_ID} .fn-re-item-products[hidden] {
        display: none !important;
      }

      #${PAGE_ID} .fn-re-product-box {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        padding: 9px 10px;
        margin-bottom: 5px;
        background: #f8fafc;
        border-radius: 7px;
      }

      #${PAGE_ID} .fn-re-product-left {
        flex: 1;
        min-width: 0;
      }

      #${PAGE_ID} .fn-re-product-name {
        font-size: 12px;
        font-weight: 500;
        color: #334155;
        line-height: 1.5;
        overflow-wrap: anywhere;
      }

      #${PAGE_ID} .fn-re-product-calculation {
        margin-top: 3px;
        font-size: 12px;
        color: #7b8794;
        font-variant-numeric: tabular-nums;
      }

      #${PAGE_ID} .fn-re-product-total {
        font-size: 12px;
        font-weight: 600;
        color: #334155;
        white-space: nowrap;
      }

      /* LOADER */

      #${PAGE_ID} .fn-re-loading {
        display: inline-block;
        width: 105px;
        height: 32px;
        border-radius: 8px;
        background: linear-gradient(
          100deg,
          #edf2f7 20%,
          #dce9f7 40%,
          #edf2f7 60%
        );
        background-size: 200% 100%;
        animation: fnReShimmer 1.2s linear infinite;
      }

      @keyframes fnReShimmer {
        to {
          background-position-x: -200%;
        }
      }

      @media (min-width: 768px) {
        #${PAGE_ID} .fn-re-content {
          padding-left:
            max(20px, calc((100% - 780px)/2));
          padding-right:
            max(20px, calc((100% - 780px)/2));
        }
      }
    `;

    document.head.appendChild(style);
  }

  /* ============================================
     CREATE PAGE
  ============================================ */

  function createPage() {
    if ($(PAGE_ID)) return;

    createStyles();

    const page = document.createElement("section");

    page.id = PAGE_ID;

    page.setAttribute(
      "aria-label",
      "Your Earnings"
    );

    page.innerHTML = `

      <header class="fn-re-header">

        <button
          type="button"
          class="fn-re-back"
          id="fnReBack"
          aria-label="Back"
        >
          ${ICONS.back}
        </button>

        <h2 class="fn-re-header-title">
          Your Earnings
        </h2>

      </header>

      <main class="fn-re-content">

        <div class="fn-re-filters">

          <button
            type="button"
            class="fn-re-filter active"
            data-re-filter="day"
          >
            Day
          </button>

          <button
            type="button"
            class="fn-re-filter"
            data-re-filter="week"
          >
            Week
          </button>

          <button
            type="button"
            class="fn-re-filter"
            data-re-filter="month"
          >
            Month
          </button>

        </div>

        <div class="fn-re-total-card">

          <div class="fn-re-date-wrap">

            <button
              type="button"
              class="fn-re-date-button"
              id="fnReDateButton"
            >

              <span class="fn-re-calendar-icon">
                ${ICONS.calendar}
              </span>

              <span id="fnReDateText"></span>

              <span class="fn-re-date-chevron">
                ${ICONS.down}
              </span>

            </button>

            <input
              type="date"
              class="fn-re-date-input"
              id="fnReDayPicker"
            >

            <input
              type="month"
              class="fn-re-date-input"
              id="fnReMonthPicker"
            >

          </div>

          <div class="fn-re-total-row">

            <button
              type="button"
              class="fn-re-arrow"
              id="fnRePrevious"
              aria-label="Previous"
            >
              ${ICONS.left}
            </button>

            <div class="fn-re-total-center">

              <span class="fn-re-total-label">
                Total Earnings
              </span>

              <strong
                class="fn-re-total-amount"
                id="fnReTotalAmount"
              >
                ₹0.00
              </strong>

            </div>

            <button
              type="button"
              class="fn-re-arrow"
              id="fnReNext"
              aria-label="Next"
            >
              ${ICONS.right}
            </button>

          </div>

        </div>

        <!-- MAIN DROPDOWN -->

        <div
          class="fn-re-order-card"
          id="fnReOrderCard"
        >

          <button
            type="button"
            class="fn-re-order-toggle"
            id="fnReOrderToggle"
            aria-expanded="false"
          >

            <span class="fn-re-order-title">
              Order Earnings
            </span>

            <span class="fn-re-order-right">

              <strong
                class="fn-re-order-amount"
                id="fnReOrderAmount"
              >
                ₹0.00
              </strong>

              <span class="fn-re-order-chevron">
                ${ICONS.down}
              </span>

            </span>

          </button>

          <!-- INDIVIDUAL ORDER DROPDOWNS -->

          <div
            class="fn-re-order-details"
            id="fnReOrderDetails"
            hidden
          >
            <div id="fnReOrderList"></div>
          </div>

        </div>

      </main>
    `;

    document.body.appendChild(page);

    setupEvents();
  }

  /* ============================================
     CREATE PRODUCT ROW
  ============================================ */

  function createProductRow(product) {
    const productBox = document.createElement("div");

    productBox.className = "fn-re-product-box";

    const productLeft = document.createElement("div");

    productLeft.className = "fn-re-product-left";

    const name = document.createElement("div");

    name.className = "fn-re-product-name";

    name.textContent = product.product_name;

    const calculation = document.createElement("div");

    calculation.className =
      "fn-re-product-calculation";

    calculation.textContent =
      product.quantity + " × " + money(product.price);

    const itemTotal = document.createElement("strong");

    itemTotal.className = "fn-re-product-total";

    itemTotal.textContent = money(product.total);

    productLeft.append(
      name,
      calculation
    );

    productBox.append(
      productLeft,
      itemTotal
    );

    return productBox;
  }

  /* ============================================
     CREATE INDIVIDUAL ORDER DROPDOWN
  ============================================ */

  function createOrderRow(order, index) {
    const key = String(index);

    const isExpanded = expandedOrders.has(key);

    const row = document.createElement("div");

    row.className = "fn-re-order-item";

    row.dataset.orderKey = key;

    row.classList.toggle("open", isExpanded);

    // ORDER HEADER BUTTON

    const top = document.createElement("button");

    top.type = "button";

    top.className = "fn-re-order-top";

    top.setAttribute(
      "aria-expanded",
      String(isExpanded)
    );

    const orderLabel = document.createElement("span");

    orderLabel.className = "fn-re-order-id";

    orderLabel.textContent =
      "Order ID: " + order.id;

    const right = document.createElement("span");

    right.className = "fn-re-order-item-right";

    const orderAmount = document.createElement("strong");

    orderAmount.className = "fn-re-order-money";

    orderAmount.textContent = money(order.earnings);

    const chevron = document.createElement("span");

    chevron.className = "fn-re-item-chevron";

    chevron.innerHTML = ICONS.down;

    right.append(
      orderAmount,
      chevron
    );

    top.append(
      orderLabel,
      right
    );

    // PRODUCTS CONTAINER

    const products = document.createElement("div");

    products.className = "fn-re-item-products";

    products.hidden = !isExpanded;

    for (const product of order.items) {
      products.appendChild(
        createProductRow(product)
      );
    }

    // ORDER CLICK

    top.addEventListener("click", () => {
      const open = products.hidden;

      products.hidden = !open;

      row.classList.toggle("open", open);

      top.setAttribute(
        "aria-expanded",
        String(open)
      );

      if (open) {
        expandedOrders.add(key);
      } else {
        expandedOrders.delete(key);
      }
    });

    row.append(
      top,
      products
    );

    return row;
  }

  /* ============================================
     RENDER EARNINGS
  ============================================ */

  function renderEarnings(orders) {
    const total = orders.reduce(
      (sum, order) => sum + order.earnings,
      0
    );

    $("fnReTotalAmount").classList.remove(
      "fn-re-loading"
    );

    $("fnReTotalAmount").textContent = money(total);

    $("fnReOrderAmount").textContent = money(total);

    const list = $("fnReOrderList");

    list.replaceChildren();

    // Every order has its own dropdown.
    orders.forEach((order, index) => {
      list.appendChild(
        createOrderRow(order, index)
      );
    });
  }

  /* ============================================
     LOAD EARNINGS
  ============================================ */

  async function loadEarnings(force = false) {
    const version = ++requestVersion;

    const total = $("fnReTotalAmount");

    total.textContent = "";

    total.classList.add("fn-re-loading");

    $("fnReOrderAmount").textContent = "—";

    $("fnReOrderList").replaceChildren();

    expandedOrders.clear();

    try {
      if (
        force ||
        !restaurantCache ||
        !ordersCache
      ) {
        const restaurant = await fetchRestaurant();

        const orders = await fetchDeliveredOrders();

        if (version !== requestVersion) return;

        restaurantCache = restaurant;
        ordersCache = orders;
      }

      const completed = calculatePeriodData(
        restaurantCache,
        ordersCache
      );

      if (version !== requestVersion) return;

      renderEarnings(completed);

    } catch (error) {
      if (version !== requestVersion) return;

      console.error(
        "Foodnati Restaurant Earnings:",
        error
      );

      total.classList.remove("fn-re-loading");

      total.textContent = "—";

      $("fnReOrderAmount").textContent = "—";
    }
  }

  /* ============================================
     DATE UI
  ============================================ */

  function updateDateUI(load = true) {
    const today = todayKey();

    if (selectedDate > today) {
      selectedDate = today;
    }

    $("fnReDateText").textContent = getPeriodLabel();

    $("fnReDayPicker").value = selectedDate;

    $("fnReDayPicker").max = today;

    $("fnReMonthPicker").value =
      selectedDate.slice(0, 7);

    $("fnReMonthPicker").max =
      today.slice(0, 7);

    $("fnReNext").disabled =
      getPeriod().end >= today;

    document.querySelectorAll(
      `#${PAGE_ID} .fn-re-filter`
    ).forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.reFilter === currentFilter
      );
    });

    if (load) {
      loadEarnings();
    }
  }

  /* ============================================
     CALENDAR
  ============================================ */

  function openPicker(input) {
    if (!input) return;

    try {
      if (typeof input.showPicker === "function") {
        input.showPicker();
        return;
      }
    } catch {}

    input.focus();
    input.click();
  }

  /* ============================================
     EVENTS
  ============================================ */

  function setupEvents() {
    $("fnReBack").addEventListener(
      "click",
      closePage
    );

    // DAY / WEEK / MONTH

    document.querySelectorAll(
      `#${PAGE_ID} .fn-re-filter`
    ).forEach(button => {
      button.addEventListener("click", () => {
        currentFilter = button.dataset.reFilter;

        updateDateUI();
      });
    });

    // DATE PICKER

    $("fnReDateButton").addEventListener(
      "click",
      () => {
        openPicker(
          currentFilter === "month"
            ? $("fnReMonthPicker")
            : $("fnReDayPicker")
        );
      }
    );

    $("fnReDayPicker").addEventListener(
      "change",
      event => {
        if (!event.target.value) return;

        selectedDate = event.target.value;

        updateDateUI();
      }
    );

    $("fnReMonthPicker").addEventListener(
      "change",
      event => {
        if (!event.target.value) return;

        selectedDate = event.target.value + "-01";

        updateDateUI();
      }
    );

    // PREVIOUS DATE

    $("fnRePrevious").addEventListener(
      "click",
      () => {
        if (currentFilter === "month") {
          selectedDate = addMonths(
            selectedDate,
            -1
          );
        } else if (currentFilter === "week") {
          selectedDate = addDays(
            selectedDate,
            -7
          );
        } else {
          selectedDate = addDays(
            selectedDate,
            -1
          );
        }

        updateDateUI();
      }
    );

    // NEXT DATE

    $("fnReNext").addEventListener(
      "click",
      () => {
        if ($("fnReNext").disabled) return;

        if (currentFilter === "month") {
          selectedDate = addMonths(
            selectedDate,
            1
          );
        } else if (currentFilter === "week") {
          selectedDate = addDays(
            selectedDate,
            7
          );
        } else {
          selectedDate = addDays(
            selectedDate,
            1
          );
        }

        updateDateUI();
      }
    );

    // MAIN ORDER EARNINGS DROPDOWN

    $("fnReOrderToggle").addEventListener(
      "click",
      () => {
        const details = $("fnReOrderDetails");

        const card = $("fnReOrderCard");

        const open = details.hidden;

        details.hidden = !open;

        card.classList.toggle(
          "open",
          open
        );

        $("fnReOrderToggle").setAttribute(
          "aria-expanded",
          String(open)
        );
      }
    );
  }

  /* ============================================
     OPEN PAGE
  ============================================ */

  function openPage() {
    createPage();

    previousFocus = document.activeElement;

    const page = $(PAGE_ID);

    page.classList.add("fn-re-open");

    page.setAttribute(
      "aria-hidden",
      "false"
    );

    currentFilter = "day";

    selectedDate = todayKey();

    expandedOrders.clear();

    // Start with main dropdown closed.
    $("fnReOrderDetails").hidden = true;

    $("fnReOrderCard").classList.remove("open");

    $("fnReOrderToggle").setAttribute(
      "aria-expanded",
      "false"
    );

    updateDateUI(false);

    loadEarnings(true);
  }

  /* ============================================
     CLOSE PAGE
  ============================================ */

  function closePage() {
    const page = $(PAGE_ID);

    if (!page) return;

    ++requestVersion;

    page.classList.remove("fn-re-open");

    page.setAttribute(
      "aria-hidden",
      "true"
    );

    if (previousFocus?.focus) {
      previousFocus.focus();
    }
  }

  /* ============================================
     PROFILE MENU TRIGGER
  ============================================ */

  document.addEventListener(
    "click",
    event => {
      const button =
        event.target instanceof Element
          ? event.target.closest("#fnEarningsMenu")
          : null;

      if (!button) return;

      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();

      openPage();
    },
    true
  );

  /* ============================================
     KEYBOARD
  ============================================ */

  document.addEventListener(
    "keydown",
    event => {
      if (
        event.key === "Escape" &&
        $(PAGE_ID)?.classList.contains("fn-re-open")
      ) {
        closePage();
        return;
      }

      const trigger =
        event.target instanceof Element
          ? event.target.closest("#fnEarningsMenu")
          : null;

      if (
        (event.key === "Enter" || event.key === " ") &&
        trigger
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();

        openPage();
      }
    },
    true
  );

  /* ============================================
     PUBLIC FUNCTIONS
  ============================================ */

  window.foodnatiOpenRestaurantEarnings = openPage;

  window.foodnatiCloseRestaurantEarnings = closePage;

  window.foodnatiRefreshRestaurantEarnings =
    function () {
      restaurantCache = null;
      ordersCache = null;

      if (
        $(PAGE_ID)?.classList.contains("fn-re-open")
      ) {
        return loadEarnings(true);
      }

      return Promise.resolve();
    };

})();
