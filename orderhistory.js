
(function () {
  "use strict";

  /* ==========================================
     FOODNATI RESTAURANT PARTNER
     ORDER HISTORY - FULL CODE
  ========================================== */

  const MENU_ID = "fnOrderHistoryMenu";
  const PAGE_ID = "fnOrderHistoryPage";
  const STYLE_ID = "fnOrderHistoryStyles";

  const TABLE = "foodnati_orders";
  const PARTNER_TABLE = "patnersfoodnati";
  const PAGE_SIZE = 500;
  const DELIVERY_TABLE = "delierypatner";

  const TABS = [
    "delivered",
    "cancelled",
    "refunded",
    "pending"
  ];

  let page = null;
  let orders = [];
  let activeTab = "delivered";
  let loading = false;
  let loadVersion = 0;

  const expanded = new Set();

  /* ==========================================
     HELPERS
  ========================================== */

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
    if (typeof value !== "string") return value;

    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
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

  /* ==========================================
     LOGIN MOBILE
  ========================================== */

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
        "Foodnati mobile session error:",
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
      const element = document.querySelector(selector);

      const mobile = normalizeMobile(
        element?.value ||
        element?.textContent
      );

      if (mobile) return mobile;
    }

    return "";
  }

  /* ==========================================
     RESTAURANT ID
  ========================================== */

  function getProfileRestaurantId() {
    const element = document.getElementById(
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

    const profileId = getProfileRestaurantId();

    if (profileId) return profileId;

    throw new Error(
      "Restaurant ID unavailable. Please login again."
    );
  }

  /* ==========================================
     ORDER HELPERS
  ========================================== */

  function getOrderId(order) {
    return String(
      order.order_id ?? order.id ?? ""
    );
  }

  function formatOrderDate(value) {
    if (!value || !Number.isFinite(Date.parse(value))) return "Time unavailable";
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit", hour12: true
    }).format(new Date(value));
  }

  async function attachDeliveryDates(db, rows, restaurantId) {
    const wanted = new Map(rows.filter(row => getStatus(row) === "delivered")
      .map(row => [getOrderId(row).trim(), row]));
    if (!wanted.size) return;
    try {
      for (let offset = 0; ; offset += PAGE_SIZE) {
        const { data, error } = await db.from(DELIVERY_TABLE)
          .select("order_details").order("id", { ascending: true })
          .range(offset, offset + PAGE_SIZE - 1);
        if (error) throw error;
        for (const partner of data || []) {
          const entries = parseJSON(partner.order_details);
          if (!Array.isArray(entries)) continue;
          for (const entry of entries) {
            if (!entry || String(entry.restaurant_id).trim() !== String(restaurantId).trim()) continue;
            const row = wanted.get(String(entry.order_id ?? "").trim());
            if (!row || !entry.delivered_at || !Number.isFinite(Date.parse(entry.delivered_at))) continue;
            if (!row._deliveryDate || Date.parse(entry.delivered_at) > Date.parse(row._deliveryDate)) {
              row._deliveryDate = entry.delivered_at;
            }
          }
        }
        if ((data || []).length < PAGE_SIZE || [...wanted.values()].every(row => row._deliveryDate)) break;
      }
    } catch (error) {
      console.warn("Foodnati delivery history lookup failed:", error.message || error);
    }
  }

  function getOrderItems(order) {
    const data = parseJSON(order.items);

    return Array.isArray(data)
      ? data
      : [];
  }

  function getStatus(order) {
    return String(
      order.order_status || ""
    ).trim().toLowerCase();
  }

  function getTabForStatus(status) {
    if (status === "delivered") {
      return "delivered";
    }

    if (
      status === "cancelled" ||
      status === "canceled"
    ) {
      return "cancelled";
    }

    if (status === "refunded") {
      return "refunded";
    }

    return "pending";
  }

  function getCounts() {
    const counts = {
      delivered: 0,
      cancelled: 0,
      refunded: 0,
      pending: 0
    };

    orders.forEach(order => {
      const tab = getTabForStatus(
        getStatus(order)
      );

      counts[tab]++;
    });

    return counts;
  }

  /* ==========================================
     PRICE HELPERS
  ========================================== */

  function getQuantity(item) {
    const quantity = Number(item.quantity);

    return Number.isFinite(quantity) &&
      quantity >= 0
      ? quantity
      : 1;
  }

  function getItemPrice(item) {
    const lineTotal = Number(item.line_total);

    if (
      item.line_total !== null &&
      item.line_total !== undefined &&
      item.line_total !== "" &&
      Number.isFinite(lineTotal)
    ) {
      return lineTotal;
    }

    const unitPrice = Number(item.unit_price);

    if (
      item.unit_price !== null &&
      item.unit_price !== undefined &&
      item.unit_price !== "" &&
      Number.isFinite(unitPrice)
    ) {
      return unitPrice * getQuantity(item);
    }

    return null;
  }

  function getTotalFare(order) {
    const billDetails =
      parseJSON(order.bill_details) || {};

    const raw = billDetails.final_total;

    if (
      raw === null ||
      raw === undefined ||
      raw === ""
    ) {
      return null;
    }

    const amount = Number(raw);

    return Number.isFinite(amount)
      ? amount
      : null;
  }

  function formatPrice(amount) {
    if (
      amount === null ||
      amount === undefined ||
      !Number.isFinite(Number(amount))
    ) {
      return "—";
    }

    return "₹" + Number(amount).toLocaleString(
      "en-IN",
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }
    );
  }

  /* ==========================================
     STYLES
  ========================================== */

  function createStyles() {
    let style = document.getElementById(STYLE_ID);

    if (!style) {
      style = document.createElement("style");
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }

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
        overflow: hidden;
        background: #f7f9fb;
        color: #17243b;
        font-family: Arial, Helvetica, sans-serif;
      }

      #${PAGE_ID}.fn-oh-visible {
        display: flex;
      }

      #${PAGE_ID} *,
      #${PAGE_ID} *::before,
      #${PAGE_ID} *::after {
        box-sizing: border-box;
        font-family: Arial, Helvetica, sans-serif;
      }

      /* NAVBAR */

      #${PAGE_ID} .fn-oh-header {
        display: flex;
        align-items: center;
        gap: 13px;
        min-height: 62px;
        padding:
          calc(env(safe-area-inset-top, 0px) + 12px)
          18px 12px;
        background: #fff;
        border-bottom: 1px solid #e9edf2;
        flex-shrink: 0;
      }

      #${PAGE_ID} .fn-oh-back {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 34px;
        height: 36px;
        padding: 0;
        border: none;
        background: transparent;
        color: #17243b;
        cursor: pointer;
      }

      #${PAGE_ID} .fn-oh-back svg {
        width: 21px;
        height: 21px;
        display: block;
      }

      #${PAGE_ID} .fn-oh-title {
        margin: 0;
        color: #17243b;
        font-size: 18px;
        font-weight: 600;
      }

      /* FOUR TABS */

      #${PAGE_ID} .fn-oh-tabs {
        display: flex;
        align-items: stretch;
        width: 100%;
        padding: 0 5px;
        background: #fff;
        border-bottom: 1px solid #e9edf2;
        flex-shrink: 0;
      }

      #${PAGE_ID} .fn-oh-tab {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: center;
        flex: 1;
        min-width: 0;
        min-height: 49px;
        padding: 10px 2px 12px;
        border: none;
        background: transparent;
        color: #84909f;
        font-size: 11.5px;
        font-weight: 500;
        white-space: nowrap;
        cursor: pointer;
      }

      #${PAGE_ID} .fn-oh-tab.active {
        color: #1684c9;
        font-weight: 600;
      }

      #${PAGE_ID} .fn-oh-tab.active::after {
        content: "";
        position: absolute;
        bottom: 0;
        left: 10%;
        right: 10%;
        height: 3px;
        background: #1684c9;
        border-radius: 3px 3px 0 0;
      }

      /* CONTENT */

      #${PAGE_ID} .fn-oh-content {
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

      /* ORDER CARD */

      #${PAGE_ID} .fn-oh-card {
        margin-bottom: 11px;
        background: #fff;
        border: 1px solid #e6ebf0;
        border-radius: 12px;
        overflow: hidden;
      }

      #${PAGE_ID} .fn-oh-card-button {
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

      #${PAGE_ID} .fn-oh-order-info {
        flex: 1;
        min-width: 0;
      }

      #${PAGE_ID} .fn-oh-order-id {
        display: block;
        color: #17243b;
        font-size: 14px;
        font-weight: 600;
        overflow-wrap: anywhere;
      }

      #${PAGE_ID} .fn-oh-card-right {
        display: flex;
        align-items: center;
        gap: 10px;
        flex-shrink: 0;
      }

      #${PAGE_ID} .fn-oh-status-stack {
        display: flex; flex-direction: column; align-items: flex-end; gap: 4px;
        min-width: 0; text-align: right;
      }
      #${PAGE_ID} .fn-oh-date {
        font-size: 10px; color: #8794a3; font-weight: 400; line-height: 1.4;
      }
      #${PAGE_ID} .fn-oh-card-right { flex-shrink: 1; min-width: 0; }

      #${PAGE_ID} .fn-oh-status {
        font-size: 11px;
        font-weight: 600;
        text-transform: capitalize;
        color: #64748b;
      }

      #${PAGE_ID} .fn-oh-status.delivered {
        color: #159653;
      }

      #${PAGE_ID} .fn-oh-status.cancelled {
        color: #d33b3b;
      }

      #${PAGE_ID} .fn-oh-status.refunded {
        color: #1684c9;
      }

      #${PAGE_ID} .fn-oh-status.pending {
        color: #b7791f;
      }

      #${PAGE_ID} .fn-oh-chevron {
        width: 15px;
        height: 15px;
        color: #8c98a6;
        flex-shrink: 0;
        transition: transform .2s ease;
      }

      #${PAGE_ID} .fn-oh-card.open .fn-oh-chevron {
        transform: rotate(180deg);
      }

      /* DROPDOWN */

      #${PAGE_ID} .fn-oh-details {
        display: none;
        padding: 0 15px 15px;
        border-top: 1px solid #edf0f3;
      }

      #${PAGE_ID} .fn-oh-card.open .fn-oh-details {
        display: block;
      }

      #${PAGE_ID} .fn-oh-section-title {
        margin: 15px 0 10px;
        color: #17243b;
        font-size: 13px;
        font-weight: 600;
      }

      /* PRODUCT ROW */

      #${PAGE_ID} .fn-oh-item {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        padding: 12px 0;
        border-bottom: 1px solid #f0f2f5;
      }

      #${PAGE_ID} .fn-oh-item-left {
        flex: 1;
        min-width: 0;
      }

      #${PAGE_ID} .fn-oh-item-name {
        display: block;
        color: #17243b;
        font-size: 13px;
        font-weight: 500;
        line-height: 1.5;
        overflow-wrap: anywhere;
      }

      #${PAGE_ID} .fn-oh-item-multiplier {
        color: #64748b;
        font-size: 12px;
        font-weight: 500;
      }

      #${PAGE_ID} .fn-oh-item-qty {
        display: block;
        margin-top: 4px;
        color: #8a97a6;
        font-size: 11px;
      }

      #${PAGE_ID} .fn-oh-item-price {
        flex-shrink: 0;
        color: #17243b;
        font-size: 13px;
        font-weight: 600;
        line-height: 1.5;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }

      /* TOTALS */

      #${PAGE_ID} .fn-oh-totals {
        margin-top: 14px;
        padding-top: 14px;
        border-top: 1px solid #e9edf2;
      }

      #${PAGE_ID} .fn-oh-total-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }

      #${PAGE_ID} .fn-oh-products-row {
        margin-bottom: 14px;
      }

      #${PAGE_ID} .fn-oh-products-label {
        color: #64748b;
        font-size: 13px;
        font-weight: 500;
      }

      #${PAGE_ID} .fn-oh-products-amount {
        color: #17243b;
        font-size: 13px;
        font-weight: 600;
        white-space: nowrap;
      }

      #${PAGE_ID} .fn-oh-fare-row {
        padding-top: 12px;
        border-top: 1px solid #edf0f3;
      }

      #${PAGE_ID} .fn-oh-fare-label {
        color: #17243b;
        font-size: 14px;
        font-weight: 700;
      }

      #${PAGE_ID} .fn-oh-fare-amount {
        color: #159653;
        font-size: 16px;
        font-weight: 700;
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }

      /* LOADING / EMPTY */

      #${PAGE_ID} .fn-oh-empty,
      #${PAGE_ID} .fn-oh-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 230px;
        padding: 15px;
        gap: 12px;
        color: #8794a3;
        font-size: 12px;
        text-align: center;
      }

      #${PAGE_ID} .fn-oh-spinner {
        width: 32px;
        height: 32px;
        border: 3px solid #e5eaf0;
        border-top-color: #17243b;
        border-radius: 50%;
        animation: fnOHSpin .75s linear infinite;
      }

      @keyframes fnOHSpin {
        to {
          transform: rotate(360deg);
        }
      }

      #${PAGE_ID} .fn-oh-retry {
        padding: 10px 18px;
        border: 1px solid #dfe5ec;
        border-radius: 8px;
        background: #fff;
        color: #17243b;
        font-size: 12px;
        cursor: pointer;
      }

      @media (max-width: 360px) {
        #${PAGE_ID} .fn-oh-tab {
          font-size: 10px;
          padding-left: 1px;
          padding-right: 1px;
        }
      }

      @media (min-width: 768px) {
        #${PAGE_ID} .fn-oh-content {
          padding-left:
            max(20px, calc((100% - 780px) / 2));
          padding-right:
            max(20px, calc((100% - 780px) / 2));
        }
      }
    `;
  }

  /* ==========================================
     CREATE PAGE
  ========================================== */

  function createPage() {
    page = document.getElementById(PAGE_ID);

    if (page) return;

    createStyles();

    page = document.createElement("section");
    page.id = PAGE_ID;
    page.setAttribute("aria-hidden", "true");

    page.innerHTML = `

      <header class="fn-oh-header">

        <button
          type="button"
          class="fn-oh-back"
          id="fnOrderHistoryBack"
          aria-label="Back"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M19 12H5"></path>
            <path d="m12 19-7-7 7-7"></path>
          </svg>
        </button>

        <h2 class="fn-oh-title">
          Order History
        </h2>

      </header>

      <div
        class="fn-oh-tabs"
        role="tablist"
        aria-label="Order status"
      >

        <button
          type="button"
          class="fn-oh-tab active"
          data-oh-tab="delivered"
          role="tab"
          aria-selected="true"
        >
          Delivered (<span id="fnOHDeliveredCount">0</span>)
        </button>

        <button
          type="button"
          class="fn-oh-tab"
          data-oh-tab="cancelled"
          role="tab"
          aria-selected="false"
        >
          Cancelled (<span id="fnOHCancelledCount">0</span>)
        </button>

        <button
          type="button"
          class="fn-oh-tab"
          data-oh-tab="refunded"
          role="tab"
          aria-selected="false"
        >
          Refunded (<span id="fnOHRefundedCount">0</span>)
        </button>

        <button
          type="button"
          class="fn-oh-tab"
          data-oh-tab="pending"
          role="tab"
          aria-selected="false"
        >
          Pending (<span id="fnOHPendingCount">0</span>)
        </button>

      </div>

      <main
        class="fn-oh-content"
        id="fnOrderHistoryContent"
      ></main>
    `;

    document.body.appendChild(page);

    document.getElementById(
      "fnOrderHistoryBack"
    ).addEventListener("click", closePage);

    page.querySelectorAll(".fn-oh-tab").forEach(tab => {
      tab.addEventListener("click", function () {
        setActiveTab(this.dataset.ohTab);
      });
    });

    document.getElementById(
      "fnOrderHistoryContent"
    ).addEventListener("click", function (event) {

      const retry = event.target.closest(
        ".fn-oh-retry"
      );

      if (retry) {
        loadOrders();
        return;
      }

      const button = event.target.closest(
        ".fn-oh-card-button"
      );

      if (!button) return;

      const card = button.closest(".fn-oh-card");
      const id = button.dataset.orderId;

      if (expanded.has(id)) {
        expanded.delete(id);
      } else {
        expanded.add(id);
      }

      const open = expanded.has(id);

      card.classList.toggle("open", open);

      button.setAttribute(
        "aria-expanded",
        String(open)
      );
    });
  }

  /* ==========================================
     UPDATE COUNTS
  ========================================== */

  function updateCounts() {
    const counts = getCounts();

    const ids = {
      delivered: "fnOHDeliveredCount",
      cancelled: "fnOHCancelledCount",
      refunded: "fnOHRefundedCount",
      pending: "fnOHPendingCount"
    };

    TABS.forEach(tab => {
      const element = document.getElementById(
        ids[tab]
      );

      if (element) {
        element.textContent = counts[tab];
      }
    });
  }

  /* ==========================================
     ITEMS + PRODUCTS TOTAL + TOTAL FARE
  ========================================== */

  function renderItems(order) {
    const items = getOrderItems(order);

    let productsTotal = 0;
    let hasMissingPrice = false;

    const itemRows = items.map(item => {
      const quantity = getQuantity(item);
      const price = getItemPrice(item);

      const name = String(
        item.product_name || "Unnamed item"
      ).trim();

      if (price !== null) {
        productsTotal += price;
      } else {
        hasMissingPrice = true;
      }

      return `
        <div class="fn-oh-item">

          <div class="fn-oh-item-left">

            <span class="fn-oh-item-name">
              ${escapeHTML(name)}
              <span class="fn-oh-item-multiplier">
                × ${escapeHTML(quantity)}
              </span>
            </span>

            <span class="fn-oh-item-qty">
              Qty: ${escapeHTML(quantity)}
            </span>

          </div>

          <span class="fn-oh-item-price">
            ${escapeHTML(formatPrice(price))}
          </span>

        </div>
      `;
    }).join("");

    const totalFare = getTotalFare(order);

    return `
      ${items.length
        ? itemRows
        : `
          <div
            class="fn-oh-empty"
            style="min-height:70px"
          >
            No items available
          </div>
        `
      }

      <div class="fn-oh-totals">

        <!-- PRODUCTS TOTAL -->

        <div class="
          fn-oh-total-row
          fn-oh-products-row
        ">

          <span class="fn-oh-products-label">
            Products Total
          </span>

          <span class="fn-oh-products-amount">
            ${items.length && !hasMissingPrice
              ? escapeHTML(formatPrice(productsTotal))
              : "—"}
          </span>

        </div>

        <!-- TOTAL FARE -->

        <div class="
          fn-oh-total-row
          fn-oh-fare-row
        ">

          <span class="fn-oh-fare-label">
            Total Fare
          </span>

          <span class="fn-oh-fare-amount">
            ${escapeHTML(formatPrice(totalFare))}
          </span>

        </div>

      </div>
    `;
  }

  /* ==========================================
     ORDER CARD
  ========================================== */

  function orderCard(order) {
    const id = getOrderId(order);
    const status = getStatus(order);
    const tab = getTabForStatus(status);
    const open = expanded.has(id);

    return `
      <article class="fn-oh-card ${open ? "open" : ""}">

        <button
          type="button"
          class="fn-oh-card-button"
          data-order-id="${escapeHTML(id)}"
          aria-expanded="${open}"
        >

          <div class="fn-oh-order-info">

            <span class="fn-oh-order-id">
              Order #${escapeHTML(id)}
            </span>

          </div>

          <div class="fn-oh-card-right">

            <div class="fn-oh-status-stack">
              <span class="fn-oh-status ${tab}">
                ${escapeHTML(status || "Pending")}
              </span>
              <span class="fn-oh-date">Placed: ${escapeHTML(formatOrderDate(order.created_at))}</span>
              ${tab === "delivered" ? `<span class="fn-oh-date">Delivered: ${escapeHTML(formatOrderDate(order._deliveryDate))}</span>` : ""}
            </div>

            <svg
              class="fn-oh-chevron"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <path d="m6 9 6 6 6-6"></path>
            </svg>

          </div>

        </button>

        <div class="fn-oh-details">

          <div class="fn-oh-section-title">
            Order Items
          </div>

          ${renderItems(order)}

        </div>

      </article>
    `;
  }

  /* ==========================================
     RENDER ORDERS
  ========================================== */

  function renderOrders() {
    if (loading) return;

    const content = document.getElementById(
      "fnOrderHistoryContent"
    );

    if (!content) return;

    const filtered = orders.filter(order =>
      getTabForStatus(getStatus(order)) === activeTab
    );

    if (!filtered.length) {
      content.innerHTML = `
        <div class="fn-oh-empty">
          No orders found.
        </div>
      `;
      return;
    }

    content.innerHTML = filtered
      .map(orderCard)
      .join("");
  }

  /* ==========================================
     TAB CHANGE
  ========================================== */

  function setActiveTab(tabName) {
    if (!TABS.includes(tabName)) return;

    activeTab = tabName;
    expanded.clear();

    const currentPage = document.getElementById(
      PAGE_ID
    );

    if (!currentPage) return;

    currentPage
      .querySelectorAll(".fn-oh-tab")
      .forEach(tab => {

        const active =
          tab.dataset.ohTab === activeTab;

        tab.classList.toggle("active", active);

        tab.setAttribute(
          "aria-selected",
          String(active)
        );
      });

    renderOrders();
  }

  /* ==========================================
     SUPABASE FETCH
  ========================================== */

  async function fetchOrders(db, restaurantId) {
    const result = [];
    let from = 0;

    while (true) {
      const { data, error } = await db
        .from(TABLE)
        .select(
          "order_id,order_status,items,restaurant_details,bill_details,created_at"
        )
        .eq(
          "restaurant_details->>restaurant_id",
          restaurantId
        )
        .order("order_id", {
          ascending: false
        })
        .range(
          from,
          from + PAGE_SIZE - 1
        );

      if (error) throw error;

      const rows = data || [];

      result.push(...rows);

      if (rows.length < PAGE_SIZE) break;

      from += PAGE_SIZE;
    }

    return result;
  }

  /* ==========================================
     LOAD ORDERS
  ========================================== */

  async function loadOrders() {
    const version = ++loadVersion;

    loading = true;
    orders = [];
    expanded.clear();

    updateCounts();

    const content = document.getElementById(
      "fnOrderHistoryContent"
    );

    if (!content) {
      loading = false;
      return;
    }

    content.innerHTML = `
      <div class="fn-oh-state">
        <div class="fn-oh-spinner"></div>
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

      const restaurantId = await getRestaurantId(db);

      const rows = await fetchOrders(
        db,
        restaurantId
      );

      if (version !== loadVersion) return;

      await attachDeliveryDates(db, rows, restaurantId);
      if (version !== loadVersion) return;
      orders = rows;

    } catch (error) {
      if (version !== loadVersion) return;

      loading = false;

      console.error(
        "Foodnati Order History Error:",
        error
      );

      content.innerHTML = `
        <div class="fn-oh-state">

          <span>
            ${escapeHTML(
              error.message ||
              "Unable to load order history"
            )}
          </span>

          <button
            type="button"
            class="fn-oh-retry"
          >
            Try Again
          </button>

        </div>
      `;

      return;
    }

    if (version !== loadVersion) return;

    loading = false;

    updateCounts();
    renderOrders();
  }

  /* ==========================================
     OPEN / CLOSE
  ========================================== */

  function openPage() {
    createStyles();
    createPage();

    page.classList.add("fn-oh-visible");

    page.setAttribute(
      "aria-hidden",
      "false"
    );

    setActiveTab("delivered");
    loadOrders();
  }

  function closePage() {
    if (!page) return;

    ++loadVersion;
    loading = false;

    page.classList.remove("fn-oh-visible");

    page.setAttribute(
      "aria-hidden",
      "true"
    );
  }

  /* ==========================================
     MENU CLICK
  ========================================== */

  document.addEventListener(
    "click",
    function (event) {
      const trigger =
        event.target instanceof Element
          ? event.target.closest("#" + MENU_ID)
          : null;

      if (!trigger) return;

      event.preventDefault();
      event.stopImmediatePropagation();

      openPage();
    },
    true
  );

  document.addEventListener(
    "keydown",
    function (event) {
      if (
        event.key === "Escape" &&
        page?.classList.contains("fn-oh-visible")
      ) {
        closePage();
      }
    },
    true
  );

  /* ==========================================
     INITIALIZE
  ========================================== */

  function init() {
    createStyles();
    createPage();

    console.log(
      "Foodnati Order History Ready"
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      init,
      { once: true }
    );
  } else {
    init();
  }

  window.foodnatiOrderHistory = {
    open: openPage,
    close: closePage,
    reload: loadOrders,
    setTab: setActiveTab
  };

})();
