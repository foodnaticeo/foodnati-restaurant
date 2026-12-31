
(function () {
  "use strict";

  /* ============================================
     FOODNATI PROFILE ITEMS - V7
     Independent from main items.js
  ============================================ */

  const PARTNER_TABLE = "patnersfoodnati";
  const CATALOG_TABLE = "foodnati";
  const PRICE_MARGIN = 10;

  let page = null;
  let list = null;
  let products = [];
  let catalog = new Map();

  let loading = false;
  let saving = false;
  let loadVersion = 0;
  let searchText = "";
  let activeCategory = "";
  let observer = null;
  const PAGE_SIZE = 12;
  function categoryOf(product) {
    return String(getProductInfo(product).category || product.category || "Other Items").trim() || "Other Items";
  }

  /* ============================================
     HELPERS
  ============================================ */

  function escapeHTML(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[char])
    );
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function getClient() {
    const db = window.foodnatiSupabase;

    if (!db || typeof db.from !== "function") {
      throw new Error("Supabase connection unavailable");
    }

    return db;
  }

  function getMobile() {
    const saved = localStorage.getItem("foodnati_mobile");

    if (saved) {
      return String(saved).replace(/\D/g, "").slice(-10);
    }

    const element = document.getElementById(
      "fnRestaurantMobile"
    );

    const digits = String(
      element?.textContent || ""
    ).replace(/\D/g, "");

    return digits.length >= 10
      ? digits.slice(-10)
      : "";
  }

  function isOpen() {
    return Boolean(
      page?.classList.contains("fn-proitems-visible")
    );
  }

  function getProductInfo(product) {
    return catalog.get(String(product.product_id)) || {};
  }

  function getFoodType(product) {
    const info = getProductInfo(product);

    const value = String(
      info.veg_or_nonveg ??
      product.veg_or_nonveg ??
      ""
    ).trim().toLowerCase();

    if (
      ["yes", "veg", "vegetarian", "true"].includes(value)
    ) {
      return "veg";
    }

    if (
      ["no", "nonveg", "non-veg", "nonvegetarian", "false"].includes(value)
    ) {
      return "nonveg";
    }

    return "unknown";
  }

  function getProductName(product) {
    const info = getProductInfo(product);

    return String(
      info.product_name ||
      product.product_name ||
      "Product name unavailable"
    );
  }

  /* ============================================
     CREATE PAGE
  ============================================ */

  function createPage() {
    page = document.getElementById("fnProItemsPage");

    if (page) {
      list = document.getElementById("fnProItemsList");
      return;
    }

    page = document.createElement("section");
    page.id = "fnProItemsPage";
    page.className = "fn-proitems-page";

    page.innerHTML = `
      <header class="fn-proitems-header">
        <button
          type="button"
          id="fnProItemsBack"
          class="fn-proitems-back"
          aria-label="Back to Profile"
        >
          <i class="fa-solid fa-arrow-left"></i>
        </button>

        <h2 class="fn-proitems-header-title">
          Items
        </h2>
      </header>

      <!-- STICKY SEARCH BAR -->
      <div class="fn-proitems-search-wrap">
        <div class="fn-proitems-search-box">
          <i class="fa-solid fa-magnifying-glass"></i>

          <input
            type="search"
            id="fnProItemsSearch"
            class="fn-proitems-search-input"
            placeholder="Search menu items..."
            autocomplete="off"
            spellcheck="false"
          >

          <button
            type="button"
            id="fnProItemsClear"
            class="fn-proitems-search-clear"
            aria-label="Clear search"
            hidden
          >
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      </div>

      <div class="fn-proitems-categories" id="fnProItemsCategories"></div>
      <!-- SCROLLABLE CONTENT -->
      <div class="fn-proitems-scroll">

        <div class="fn-proitems-stats">

          <div class="fn-proitems-total">
            <span>Total Items</span>
            <strong id="fnProItemsTotal">0</strong>
          </div>

          <div class="fn-proitems-stats-grid">

            <div class="fn-proitems-stat">
              <span class="fn-proitems-dot veg"></span>
              <span>Veg Items</span>
              <strong id="fnProItemsVeg">0</strong>
            </div>

            <div class="fn-proitems-stat">
              <span class="fn-proitems-dot nonveg"></span>
              <span>Non-Veg Items</span>
              <strong id="fnProItemsNonveg">0</strong>
            </div>

          </div>
        </div>

        <div id="fnProItemsList"></div>
      </div>
    `;

    document.body.appendChild(page);

    list = document.getElementById("fnProItemsList");

    document.getElementById("fnProItemsBack")
      .addEventListener("click", closePage);

    const searchInput = document.getElementById(
      "fnProItemsSearch"
    );

    const clearButton = document.getElementById(
      "fnProItemsClear"
    );

    searchInput.addEventListener("input", function () {
      searchText = this.value.trim().toLowerCase();
      clearButton.hidden = !this.value;

      if (!loading) {
        renderProducts();
      }
    });

    clearButton.addEventListener("click", function () {
      searchInput.value = "";
      searchText = "";
      clearButton.hidden = true;
      renderProducts();
      searchInput.focus();
    });
  }

  /* ============================================
     CSS
  ============================================ */

  function createStyles() {
    if (document.getElementById("fnProItemsStyles")) {
      return;
    }

    const style = document.createElement("style");
    style.id = "fnProItemsStyles";

    style.textContent = `
      #fnProItemsPage {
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
        font-family: Poppins, sans-serif;
      }

      #fnProItemsPage.fn-proitems-visible {
        display: flex;
      }

      #fnProItemsPage * {
        box-sizing: border-box;
      }

      .fn-proitems-header {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        gap: 13px;
        min-height: 62px;
        padding:
          calc(env(safe-area-inset-top, 0px) + 12px)
          18px
          12px;
        background: white;
        border-bottom: 1px solid #e9edf2;
      }

      .fn-proitems-back {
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

      .fn-proitems-header-title {
        margin: 0;
        font-size: 17px;
        font-weight: 600;
      }

      /* STICKY SEARCH */
      .fn-proitems-search-wrap {
        flex-shrink: 0;
        width: 100%;
        padding: 11px 14px;
        background: #fff;
        border-bottom: 1px solid #edf0f3;
        z-index: 10;
      }

      .fn-proitems-search-box {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        height: 43px;
        padding: 0 13px;
        background: #f5f7f9;
        border: 1px solid #e8ecf1;
        border-radius: 10px;
      }

      .fn-proitems-search-box > i {
        color: #8994a2;
        font-size: 14px;
      }

      .fn-proitems-search-input {
        flex: 1;
        min-width: 0;
        height: 100%;
        padding: 0;
        border: none;
        outline: none;
        background: transparent;
        color: #17243b;
        font-family: Poppins, sans-serif;
        font-size: 12px;
      }

      .fn-proitems-search-input::placeholder {
        color: #9aa3ae;
      }

      .fn-proitems-search-clear {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 26px;
        height: 26px;
        padding: 0;
        border: none;
        background: transparent;
        color: #8994a2;
        cursor: pointer;
      }

      .fn-proitems-search-clear[hidden] {
        display: none !important;
      }

      .fn-proitems-scroll {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        -webkit-overflow-scrolling: touch;
        padding:
          16px 14px
          calc(30px + env(safe-area-inset-bottom, 0px));
      }

      #fnProItemsCategories {display:flex; flex-shrink:0; gap:8px; overflow-x:auto; padding:10px 14px; background:white; scrollbar-width:none;}
      #fnProItemsCategories button {flex-shrink:0; border:1px solid #dfe5ec; border-radius:20px; padding:8px 13px; background:white; color:#17243b; font:600 12px Poppins,sans-serif;}
      #fnProItemsCategories button.active {background:#17243b;color:white;border-color:#17243b;}
      .fn-proitems-category-title {font:600 14px Poppins,sans-serif;margin:18px 0 12px;}
      .fn-proitems-next {display:flex;justify-content:center;padding:16px;}
      .fn-proitems-next .fn-proitems-spinner {width:24px;height:24px;}
      /* COUNTS */
      .fn-proitems-stats {
        margin-bottom: 18px;
      }

      .fn-proitems-total {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 17px;
        margin-bottom: 10px;
        border: 1px solid #e6ebf0;
        border-radius: 12px;
        background: white;
      }

      .fn-proitems-total span {
        font-size: 13px;
        font-weight: 600;
      }

      .fn-proitems-total strong {
        font-size: 19px;
        font-weight: 600;
      }

      .fn-proitems-stats-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
      }

      .fn-proitems-stat {
        display: flex;
        align-items: center;
        gap: 7px;
        min-width: 0;
        padding: 13px 10px;
        border: 1px solid #e6ebf0;
        border-radius: 11px;
        background: white;
      }

      .fn-proitems-stat span:not(.fn-proitems-dot) {
        flex: 1;
        font-size: 11px;
      }

      .fn-proitems-stat strong {
        font-size: 16px;
      }

      .fn-proitems-dot {
        display: inline-block;
        width: 9px;
        height: 9px;
        flex-shrink: 0;
        border-radius: 50%;
      }

      .fn-proitems-dot.veg {
        background: #18a558;
      }

      .fn-proitems-dot.nonveg {
        background: #d33b3b;
      }

      /* PRODUCT CARD */
      .fn-proitems-card {
        margin-bottom: 13px;
        padding: 16px;
        background: #fff;
        border: 1px solid #e6ebf0;
        border-radius: 13px;
      }

      .fn-proitems-card-top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 10px;
        margin-bottom: 17px;
      }

      /* NAME + QUANTITY STACK */
      .fn-proitems-name-details {
        display: flex;
        flex-direction: column;
        gap: 5px;
        min-width: 0;
      }

      .fn-proitems-name-wrap {
        display: flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
      }

      .fn-proitems-name {
        margin: 0;
        color: #17243b;
        font-size: 14px;
        font-weight: 600;
        overflow-wrap: anywhere;
      }

      .fn-proitems-type-dot {
        display: inline-block;
        width: 10px;
        height: 10px;
        flex-shrink: 0;
        border-radius: 50%;
        background: #c9cdd3;
      }

      .fn-proitems-type-dot.veg {
        background: #18a558;
      }

      .fn-proitems-type-dot.nonveg {
        background: #d33b3b;
      }

      /* QUANTITY UNDER PRODUCT NAME */
      .fn-proitems-quantity {
        margin: 0 0 0 19px;
        color: #55749A;
        font-family: Poppins, sans-serif;
        font-size: 11px;
        font-weight: 500;
        line-height: 1.5;
      }

      /* INPUTS */
      .fn-proitems-field {
        margin-bottom: 15px;
      }

      .fn-proitems-label {
        display: block;
        margin-bottom: 7px;
        color: #526072;
        font-size: 11px;
        font-weight: 600;
      }

      .fn-proitems-input,
      .fn-proitems-textarea {
        display: block;
        width: 100%;
        min-width: 0;
        padding: 11px 12px;
        border: 1px solid #dfe5ec;
        border-radius: 9px;
        outline: none;
        background: #fff;
        color: #17243b;
        font-family: Poppins, sans-serif;
        font-size: 12px;
      }

      #fnProItemsPage .fn-proitems-rupee { font-family: Arial, sans-serif; font-weight: 600; }
      #fnProItemsPage .fn-proitems-edit-price { font-family: Poppins, sans-serif; font-weight: 600; }

      .fn-proitems-input:focus,
      .fn-proitems-textarea:focus {
        border-color: #557ba6;
      }

      .fn-proitems-textarea {
        min-height: 95px;
        resize: vertical;
        line-height: 1.7;
      }

      /* STOCK */
      .fn-proitems-stock-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 14px 0;
        border-top: 1px solid #eef1f4;
      }

      .fn-proitems-stock-title {
        font-size: 12px;
        font-weight: 600;
      }

      .fn-proitems-stock-subtitle {
        margin-top: 4px;
        color: #8993a1;
        font-size: 10px;
      }

      .fn-proitems-switch {
        position: relative;
        display: inline-block;
        width: 46px;
        height: 26px;
        flex-shrink: 0;
      }

      .fn-proitems-switch input {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        margin: 0;
        opacity: 0;
        cursor: pointer;
      }

      .fn-proitems-switch-track {
        position: absolute;
        inset: 0;
        border-radius: 30px;
        background: #d4dbe3;
        pointer-events: none;
        transition: background .2s;
      }

      .fn-proitems-switch-track::before {
        content: "";
        position: absolute;
        top: 3px;
        left: 3px;
        width: 20px;
        height: 20px;
        border-radius: 50%;
        background: white;
        box-shadow: 0 1px 3px #0002;
        transition: transform .2s;
      }

      .fn-proitems-switch input:checked +
      .fn-proitems-switch-track {
        background: #17a35a;
      }

      .fn-proitems-switch input:checked +
      .fn-proitems-switch-track::before {
        transform: translateX(20px);
      }

      /* SAVE */
      .fn-proitems-save {
        display: block;
        width: 100%;
        min-height: 43px;
        margin-top: 7px;
        border: none;
        border-radius: 9px;
        background: #17243b;
        color: white;
        font-family: Poppins, sans-serif;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }

      .fn-proitems-save:disabled {
        opacity: .6;
        cursor: not-allowed;
      }

      .fn-proitems-message {
        margin-top: 10px;
        font-size: 11px;
      }

      .fn-proitems-message.success {
        color: #13864b;
      }

      .fn-proitems-message.error {
        color: #d33232;
      }

      /* LOADING */
      .fn-proitems-loading {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        min-height: 260px;
        gap: 13px;
        color: #87909d;
        font-size: 12px;
      }

      .fn-proitems-spinner {
        width: 35px;
        height: 35px;
        border: 3px solid #e5eaf0;
        border-top-color: #17243b;
        border-radius: 50%;
        animation: fnProItemsSpin .25s linear infinite;
      }

      @keyframes fnProItemsSpin {
        to { transform: rotate(360deg); }
      }

      .fn-proitems-empty {
        padding: 45px 15px;
        text-align: center;
        color: #8290a0;
        font-size: 12px;
        line-height: 1.8;
      }

      .fn-proitems-retry {
        margin-top: 12px;
        padding: 10px 18px;
        border: 1px solid #dce3ea;
        border-radius: 8px;
        background: white;
        color: #17243b;
        font-size: 12px;
        cursor: pointer;
      }

      @media (min-width: 768px) {
        .fn-proitems-scroll {
          padding-left: max(20px, calc((100% - 780px)/2));
          padding-right: max(20px, calc((100% - 780px)/2));
        }
      }
    `;

    document.head.appendChild(style);
  }

  /* ============================================
     OPEN / CLOSE
  ============================================ */

  function openPage() {
    createPage();
    createStyles();

    page.classList.add("fn-proitems-visible");
    page.setAttribute("aria-hidden", "false");

    const input = document.getElementById("fnProItemsSearch");
    const clear = document.getElementById("fnProItemsClear");

    input.value = "";
    searchText = "";
    clear.hidden = true;

    activeCategory = "";
    loadProducts();
  }

  function closePage() {
    if (!page) return;

    page.classList.remove("fn-proitems-visible");
    page.setAttribute("aria-hidden", "true");
  }

  document.addEventListener("click", event => {
    const trigger = event.target.closest("#fnItemsMenu");

    if (!trigger) return;

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    openPage();
  }, true);

  document.addEventListener("keydown", event => {
    if (
      event.target.closest("#fnItemsMenu") &&
      (event.key === "Enter" || event.key === " ")
    ) {
      event.preventDefault();
      event.stopImmediatePropagation();
      openPage();
    }

    if (event.key === "Escape" && isOpen()) {
      closePage();
    }
  }, true);

  /* ============================================
     COUNTS
  ============================================ */

  function updateCounts() {
    const veg = products.filter(
      p => getFoodType(p) === "veg"
    ).length;

    const nonveg = products.filter(
      p => getFoodType(p) === "nonveg"
    ).length;

    document.getElementById("fnProItemsTotal")
      .textContent = products.length;

    document.getElementById("fnProItemsVeg")
      .textContent = veg;

    document.getElementById("fnProItemsNonveg")
      .textContent = nonveg;
  }

  /* ============================================
     RENDER PRODUCTS
  ============================================ */

  function renderProducts() {
    if (observer) observer.disconnect();
    updateCounts();
    const bar = document.getElementById("fnProItemsCategories");
    const counts = new Map();
    products.forEach(p => {const c=categoryOf(p); counts.set(c,(counts.get(c)||0)+1);});
    bar.replaceChildren();
    for (const [name,count] of [["",products.length],...counts]) {
      const b=document.createElement("button"); b.type="button";
      b.textContent=(name || "All")+" ("+count+")";
      b.classList.toggle("active",name===activeCategory);
      b.setAttribute("aria-pressed",String(name===activeCategory));
      b.onclick=()=>{if(saving||loading)return;activeCategory=name;renderProducts();};
      bar.appendChild(b);
    }
    const filtered = products
      .map((product, index) => ({ product, index }))
      .filter(({ product }) => {
        if (activeCategory && categoryOf(product)!==activeCategory) return false;
        if (!searchText) return true;

        const name = getProductName(product).toLowerCase();
        const type = getFoodType(product);

        return name.includes(searchText) ||
          type.includes(searchText);
      });

    if (!filtered.length) {
      list.innerHTML = `
        <div class="fn-proitems-empty">
          ${searchText
            ? "No matching items found."
            : "No products found for this restaurant."}
        </div>
      `;
      return;
    }

    const cardHTML = ({ product, index }) => {
      const info = getProductInfo(product);
      const name = getProductName(product);
      const quantity = info.quantity ?? product.quantity;
      const foodType = getFoodType(product);
      const stockOn = product.stock_status === "on";

      return `
        <article
          class="fn-proitems-card"
          data-fn-proitems-index="${index}"
        >

          <!-- NAME + QUANTITY -->
          <div class="fn-proitems-card-top">

            <div class="fn-proitems-name-details">

              <div class="fn-proitems-name-wrap">

                <span
                  class="fn-proitems-type-dot ${foodType}"
                  title="${foodType === "veg"
                    ? "Veg"
                    : foodType === "nonveg"
                      ? "Non-Veg"
                      : "Unknown"}"
                ></span>

                <h3 class="fn-proitems-name">
                  ${escapeHTML(name)}
                </h3>

              </div>

              ${quantity !== undefined && quantity !== null
                ? `<div class="fn-proitems-quantity">
                     ${escapeHTML(quantity)}
                   </div>`
                : ""}

            </div>

          </div>

          <!-- RESTAURANT PRICE -->
          <div class="fn-proitems-field">
            <label class="fn-proitems-label">
              Restaurant Price (<span class="fn-proitems-rupee">₹</span>)
            </label>

            <input
              type="number"
              min="0"
              step="0.01"
              class="fn-proitems-input fn-proitems-edit-price"
              value="${escapeHTML(
                product.current_restaurant_price ?? ""
              )}"
              placeholder="Enter price"
            >
          </div>

          <!-- DESCRIPTION -->
          <div class="fn-proitems-field">
            <label class="fn-proitems-label">
              Description
            </label>

            <textarea
              class="fn-proitems-textarea fn-proitems-edit-description"
              maxlength="2000"
              placeholder="Add product description"
            >${escapeHTML(product.description ?? "")}</textarea>
          </div>

          <!-- STOCK -->
          <div class="fn-proitems-stock-row">

            <div>
              <div class="fn-proitems-stock-title">
                Stock Status
              </div>

              <div class="fn-proitems-stock-subtitle">
                ${stockOn ? "Available" : "Out of stock"}
              </div>
            </div>

            <label class="fn-proitems-switch">
              <input
                type="checkbox"
                class="fn-proitems-edit-stock"
                ${stockOn ? "checked" : ""}
              >

              <span class="fn-proitems-switch-track"></span>
            </label>

          </div>

          <!-- SAVE -->
          <button
            type="button"
            class="fn-proitems-save"
          >
            Save Changes
          </button>

          <div
            class="fn-proitems-message"
            aria-live="polite"
          ></div>

        </article>
      `;
    };
    const groups=new Map();
    filtered.forEach(row=>{const c=categoryOf(row.product);if(!groups.has(c))groups.set(c,[]);groups.get(c).push(row);});
    const pending=[...groups.values()].flat();
    list.replaceChildren();
    const sentinel=document.createElement("div"); sentinel.className="fn-proitems-next";
    list.appendChild(sentinel);
    let cursor=0,lastCategory=null,busy=false;
    const append=()=>{
      if(busy||!sentinel.isConnected||cursor>=pending.length)return;
      busy=true;
      sentinel.innerHTML='<div class="fn-proitems-spinner"></div>';
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        if(!sentinel.isConnected)return;
        for(const row of pending.slice(cursor,cursor+PAGE_SIZE)){
          const c=categoryOf(row.product);
          if(c!==lastCategory){const h=document.createElement("h3");h.className="fn-proitems-category-title";h.textContent=c+" ("+groups.get(c).length+")";sentinel.before(h);lastCategory=c;}
          sentinel.insertAdjacentHTML("beforebegin",cardHTML(row));
        }
        cursor+=PAGE_SIZE;busy=false;sentinel.replaceChildren();
        if(cursor>=pending.length){observer?.disconnect();sentinel.remove();}
        else if(sentinel.getBoundingClientRect().top<page.querySelector(".fn-proitems-scroll").getBoundingClientRect().bottom+120)append();
      }));
    };
    observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))append();},{root:page.querySelector(".fn-proitems-scroll"),rootMargin:"120px"});
    observer.observe(sentinel);append();
  }

  /* ============================================
     LOAD PRODUCTS FROM SUPABASE
  ============================================ */

  async function loadProducts() {
    const version = ++loadVersion;
    const mobile = getMobile();

    loading = true;
    observer?.disconnect();
    document.getElementById("fnProItemsCategories").replaceChildren();

    document.getElementById("fnProItemsTotal")
      .textContent = "—";

    document.getElementById("fnProItemsVeg")
      .textContent = "—";

    document.getElementById("fnProItemsNonveg")
      .textContent = "—";

    list.innerHTML = `
      <div class="fn-proitems-loading">
        <div class="fn-proitems-spinner"></div>

      </div>
    `;

    try {
      if (!/^[6-9]\d{9}$/.test(mobile)) {
        throw new Error("Restaurant mobile number not found");
      }

      const db = getClient();

      /* RESTAURANT PRODUCTS */
      const { data: partner, error: partnerError } =
        await db
          .from(PARTNER_TABLE)
          .select("products")
          .eq("mobile_number", mobile)
          .maybeSingle();

      if (partnerError) throw partnerError;

      if (!partner) {
        throw new Error("Restaurant not found");
      }

      const loadedProducts = Array.isArray(partner.products)
        ? clone(partner.products)
        : [];

      /* PRODUCT CATALOG */
      const ids = [
        ...new Set(
          loadedProducts
            .map(p => p.product_id)
            .filter(id => id !== undefined && id !== null)
        )
      ];

      const loadedCatalog = new Map();

      for (let offset=0;offset<ids.length;offset+=100) {
        const { data: rows, error: catalogError } =
          await db
            .from(CATALOG_TABLE)
            .select("id,product_name,quantity,veg_or_nonveg,category")
            .in("id", ids.slice(offset,offset+100));

        if (catalogError) throw catalogError;

        (rows || []).forEach(row => {
          loadedCatalog.set(String(row.id), row);
        });
      }

      if (version !== loadVersion) return;

      products = loadedProducts;
      catalog = loadedCatalog;

      renderProducts();

    } catch (error) {
      if (version !== loadVersion) return;

      console.error("Profile Items load error:", error);

      list.innerHTML = `
        <div class="fn-proitems-empty">
          ${escapeHTML(error.message || "Unable to load items")}

          <div>
            <button
              type="button"
              id="fnProItemsRetry"
              class="fn-proitems-retry"
            >
              Try Again
            </button>
          </div>
        </div>
      `;

    } finally {
      if (version === loadVersion) {
        loading = false;
      }
    }
  }

  /* ============================================
     SAVE PRODUCT
  ============================================ */

  async function saveProduct(card) {
    if (saving || loading) return;

    const index = Number(card.dataset.fnProitemsIndex);
    const original = products[index];

    if (!original) return;

    const priceInput = card.querySelector(
      ".fn-proitems-edit-price"
    );

    const descriptionInput = card.querySelector(
      ".fn-proitems-edit-description"
    );

    const stockInput = card.querySelector(
      ".fn-proitems-edit-stock"
    );

    const button = card.querySelector(
      ".fn-proitems-save"
    );

    const message = card.querySelector(
      ".fn-proitems-message"
    );

    const priceText = priceInput.value.trim();

    const newPrice =
      priceText === "" ? null : Number(priceText);

    const newDescription =
      descriptionInput.value.trim();

    const newStock =
      stockInput.checked ? "on" : "off";

    message.className = "fn-proitems-message";
    message.textContent = "";

    if (
      newPrice !== null &&
      (!Number.isFinite(newPrice) || newPrice < 0)
    ) {
      message.classList.add("error");
      message.textContent = "Enter a valid price.";
      return;
    }

    const oldPrice = original.current_restaurant_price;

    const priceChanged =
      newPrice !== null &&
      (oldPrice == null || Number(oldPrice) !== newPrice);

    const descriptionChanged =
      newDescription !== String(original.description ?? "");

    const stockChanged =
      newStock !== (original.stock_status ?? "off");

    if (!priceChanged && !descriptionChanged && !stockChanged) {
      message.textContent = "No changes to save.";
      return;
    }

    saving = true;
    button.disabled = true;
    button.textContent = "Saving...";

    try {
      const mobile = getMobile();
      const db = getClient();

      const { data, error: readError } =
        await db
          .from(PARTNER_TABLE)
          .select("products")
          .eq("mobile_number", mobile)
          .maybeSingle();

      if (readError) throw readError;

      if (!data || !Array.isArray(data.products)) {
        throw new Error("Products not found");
      }

      const updatedProducts = clone(data.products);

      const productIndex = updatedProducts.findIndex(
        p => String(p.product_id) === String(original.product_id)
      );

      if (productIndex < 0) {
        throw new Error("Product not found");
      }

      const updated = updatedProducts[productIndex];

      /* PRICE */
      if (priceChanged) {
        const previousPrice =
          Number(updated.current_restaurant_price);

        updated.current_restaurant_price = newPrice;

        if (!Array.isArray(updated.price_history)) {
          updated.price_history = [];
        }

        updated.price_history.push({
          price: newPrice,
          changed_at: new Date().toISOString()
        });

        /* Increase Foodnati price by ₹10 */
        if (
          !Number.isFinite(previousPrice) ||
          newPrice > previousPrice
        ) {
          updated.foodnati_price =
            Math.round((newPrice + PRICE_MARGIN) * 100) / 100;
        }
      }

      /* DESCRIPTION */
      if (descriptionChanged) {
        updated.description = newDescription;
      }

      /* STOCK */
      if (stockChanged) {
        updated.stock_status = newStock;
      }

      /* UPDATE ONLY RESTAURANT JSONB */
      const { data: saved, error: saveError } =
        await db
          .from(PARTNER_TABLE)
          .update({ products: updatedProducts })
          .eq("mobile_number", mobile)
          .select("mobile_number");

      if (saveError) throw saveError;

      if (!saved?.length) {
        throw new Error("No rows updated");
      }

      products[index] = clone(updated);

      const subtitle = card.querySelector(
        ".fn-proitems-stock-subtitle"
      );

      if (subtitle) {
        subtitle.textContent =
          newStock === "on"
            ? "Available"
            : "Out of stock";
      }

      message.classList.add("success");
      message.textContent = "Changes saved successfully.";

    } catch (error) {
      console.error("Profile Items save error:", error);

      message.classList.add("error");
      message.textContent =
        error.message || "Unable to save changes.";

    } finally {
      saving = false;
      button.disabled = false;
      button.textContent = "Save Changes";
    }
  }

  /* ============================================
     EVENTS
  ============================================ */

  document.addEventListener("click", event => {
    if (!isOpen()) return;

    if (event.target.closest("#fnProItemsRetry")) {
      loadProducts();
      return;
    }

    const save = event.target.closest(".fn-proitems-save");

    if (!save) return;

    const card = save.closest(".fn-proitems-card");

    if (card) {
      saveProduct(card);
    }
  });

  document.addEventListener("change", event => {
    if (!isOpen()) return;

    if (!event.target.matches(".fn-proitems-edit-stock")) {
      return;
    }

    const card = event.target.closest(".fn-proitems-card");

    const subtitle = card?.querySelector(
      ".fn-proitems-stock-subtitle"
    );

    if (subtitle) {
      subtitle.textContent =
        event.target.checked
          ? "Available"
          : "Out of stock";
    }
  });

  /* ============================================
     SWIPE RIGHT TO CLOSE
  ============================================ */

  let startX = 0;
  let startY = 0;
  let tracking = false;

  document.addEventListener("touchstart", event => {
    if (!isOpen() || !page.contains(event.target)) return;
    if (event.touches.length !== 1) return;

    if (event.target.closest("input,textarea,button,select")) {
      tracking = false;
      return;
    }

    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;

    tracking = true;
  }, { passive: true });

  document.addEventListener("touchend", event => {
    if (!tracking || !isOpen()) return;

    tracking = false;

    const touch = event.changedTouches[0];

    if (!touch) return;

    const dx = touch.clientX - startX;
    const dy = touch.clientY - startY;

    if (dx > 75 && Math.abs(dy) < 70) {
      closePage();
    }
  }, { passive: true });

  /* ============================================
     INITIALIZE
  ============================================ */

  function init() {
    createStyles();
    createPage();

    console.log("Foodnati Profile Items v7 initialized");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, {
      once: true
    });
  } else {
    init();
  }

})();
