(function () {
  "use strict";

  const PAGE_ID = "fnItemsPage";
  const STYLE_ID = "fnItemsPageStyles";
  const TOP_NAV_SELECTORS = ["#fnTopNavbar", ".fn-top-navbar", ".fn-dashboard-header", "#fnDashboardNavbar", ".fn-dashboard-navbar", "#fnTopNav", ".fn-top-nav"];
  let currentRestaurantImage = "";
  let currentMobile = "";
  let currentRestaurantId = "";
  let currentRestaurantName = "";
  let activeItemsFilter = "items";
  let requestVersion = 0;
  let pageObserver = null;
  let products = [];
  let originalProducts = [];
  let saving = false;
  let productNames = {};
  let productUnits = {};
  let productCategories = {};
  let renderVersion = 0;
  let batchObserver = null;
  let resumeBatch = null;
  let activeCategory = "";
  const PAGE_SIZE = 12;
  let itemsLoadState = "waiting";
  let itemsLoadMessage = "";

  const getPage = () => document.getElementById(PAGE_ID);
  const getClient = () => window.mithaiSupabase || window.foodnatiSupabase;
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
  const parseArray = value => {
    if (Array.isArray(value)) return value;
    if (typeof value === "string") {
      try { const parsed = JSON.parse(value); return Array.isArray(parsed) ? parsed : []; }
      catch (_) { return []; }
    }
    return [];
  };
  const money = value => "₹" + Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const stockOn = product => String(product.stock_status || "on").toLowerCase() === "on";

  function addStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #fnItemsPage{padding:0!important;margin:0!important;background:#fff;height:100dvh;max-height:100dvh;box-sizing:border-box;overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain;-webkit-overflow-scrolling:touch;padding-bottom:calc(80px + env(safe-area-inset-bottom))!important;font-family:Poppins,Arial,sans-serif}
      #fnItemsRestaurantBanner{position:relative;width:100%;height:230px;min-height:0;max-height:230px;background:#f3f4f6;overflow:hidden}
      #fnItemsRestaurantImage{display:block;width:100%;height:100%;object-fit:cover;object-position:center}
      #fnItemsRestaurantImage:not([src]){visibility:hidden}
      @media(max-width:600px){#fnItemsRestaurantBanner{height:190px;max-height:190px}}
      body.fn-items-page-open .fn-top-navbar,body.fn-items-page-open #fnTopNavbar,body.fn-items-page-open .fn-dashboard-header,body.fn-items-page-open #fnDashboardNavbar,body.fn-items-page-open .fn-dashboard-navbar,body.fn-items-page-open #fnTopNav,body.fn-items-page-open .fn-top-nav{display:none!important}
      #fnItemsPage #fnItemsRestaurantBanner{margin-top:0!important;top:0!important}
      #fnItemsPage .fn-items-filter-bar{display:flex;gap:10px;align-items:center;padding:14px 14px 12px;background:#fff;position:sticky;top:0;z-index:20;box-shadow:0 2px 8px rgba(0,0,0,.035)}
      #fnItemsPage .fn-items-filter-btn{flex:1;border:1px solid #e5e7eb;background:#fff;color:#444;border-radius:10px;padding:11px 10px;font:600 13px Poppins,Arial,sans-serif;cursor:pointer;transition:background .2s,color .2s,border-color .2s}
      #fnItemsPage .fn-items-filter-btn.is-active{background:#16814e;color:#fff;border-color:#16814e}
      #fnItemsPage .fn-items-filter-btn:focus-visible{outline:2px solid #16814e;outline-offset:2px}
      #fnItemsPage .fn-items-filter-content{min-height:60px;padding:0 14px 20px}
      #fnItemsPage .fn-item-card{border:1px solid #e9ecea;border-radius:12px;padding:14px;margin:0 0 12px;background:#fff;transition:transform .34s ease,opacity .34s ease,max-height .34s ease,margin .34s ease,padding .34s ease,border-width .34s ease;max-height:650px;overflow:hidden;will-change:transform,opacity}
      #fnItemsPage .fn-item-card.fn-item-sliding-out{transform:translateX(105%);opacity:0;max-height:0;margin-bottom:0;padding-top:0;padding-bottom:0;border-width:0;pointer-events:none}
      @media(prefers-reduced-motion:reduce){#fnItemsPage .fn-item-card{transition:none!important}}
      #fnItemsPage .fn-item-top{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}
      #fnItemsPage .fn-item-title{font-size:14px;font-weight:700;color:#252525;overflow-wrap:anywhere}
      #fnItemsPage .fn-item-sub{font-size:11px;color:#888;margin-top:4px}
      #fnItemsPage .fn-item-description{font-size:11px;color:#777;line-height:1.5;margin-top:8px}
      #fnItemsPage .fn-item-price-line{display:flex;align-items:end;gap:10px;margin-top:13px;flex-wrap:wrap}
      #fnItemsPage .fn-item-price-field{display:flex;flex-direction:column;gap:4px;font-size:11px;color:#666;flex:1;min-width:130px}
      #fnItemsPage .fn-price-symbol{font-family:Arial,"Noto Sans",sans-serif!important;font-weight:600!important;font-size:12px;line-height:1}
      #fnItemsPage .fn-item-price-input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #d7ded9;border-radius:9px;font-family:Poppins,Arial,sans-serif!important;font-size:14px;font-weight:600!important;font-variant-numeric:normal;color:#222;background:#fff}
      #fnItemsPage .fn-item-save{background:#16814e;color:white;border:0;border-radius:9px;padding:11px 15px;font:600 12px Poppins,Arial,sans-serif;cursor:pointer}
      #fnItemsPage .fn-item-save:disabled{opacity:.75;cursor:wait}
      #fnItemsPage .fn-item-save{min-width:102px;display:inline-flex;align-items:center;justify-content:center;gap:7px;white-space:nowrap}
      #fnItemsPage .fn-save-spinner{display:inline-block;width:14px;height:14px;border:2px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;animation:fnSaveSpin .65s linear infinite}
      @keyframes fnSaveSpin{to{transform:rotate(360deg)}}
      #fnItemsPage .fn-save-check{width:17px;height:17px;stroke:#fff;stroke-width:3;fill:none;stroke-linecap:round;stroke-linejoin:round}
      #fnItemsPage .fn-item-stock{display:flex;align-items:center;gap:8px;flex-shrink:0;font-size:11px;font-weight:600;color:#555}
      #fnItemsPage .fn-item-switch{position:relative;width:42px;height:24px;border:0;border-radius:20px;background:#bbb;cursor:pointer;transition:background .2s}
      #fnItemsPage .fn-item-switch[aria-checked="true"]{background:#16814e}
      #fnItemsPage .fn-item-switch:after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .2s}
      #fnItemsPage .fn-item-switch[aria-checked="true"]:after{transform:translateX(18px)}
      #fnItemsPage .fn-item-switch:disabled{opacity:.55;cursor:wait}
      #fnItemsPage .fn-item-message{text-align:center;padding:28px 12px;color:#888;font-size:13px}
      #fnItemsPage .fn-category-bar{display:flex;gap:8px;overflow-x:auto;padding:10px 14px;scrollbar-width:none;background:#fff}
      #fnItemsPage .fn-category-bar button{white-space:nowrap;border:1px solid #ddd;border-radius:20px;background:#fff;padding:8px 12px;font:600 12px Poppins,Arial,sans-serif}
      #fnItemsPage .fn-category-bar button.is-active{background:#16814e;color:#fff;border-color:#16814e}
      #fnItemsPage .fn-category-heading{font-size:15px;font-weight:600;margin:18px 0 12px;color:#252525}
      #fnItemsPage .fn-load-wrap{display:flex;justify-content:center;padding:22px}
      #fnItemsPage .fn-load-spinner{width:23px;height:23px;box-sizing:border-box;border:3px solid #e6eee9;border-top-color:#16814e;border-bottom-color:#16814e;border-radius:50%;animation:fnSaveSpin .25s linear infinite}
      #fnItemsPage .fn-item-error{font-size:11px;color:#b42318;margin-top:8px}
    `;
    document.head.appendChild(style);
  }

  function buildItemsPage() {
    const page = getPage();
    if (!page) return;
    const heading = page.querySelector("h2");
    if (heading && heading.textContent.trim() === "Items") heading.remove();
    let banner = page.querySelector("#fnItemsRestaurantBanner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "fnItemsRestaurantBanner";
      const img = document.createElement("img");
      img.id = "fnItemsRestaurantImage";
      img.alt = "Restaurant image";
      img.decoding = "async";
      img.onerror = () => console.warn("Foodnati: restaurant image URL could not be loaded", img.src);
      banner.appendChild(img);
      page.prepend(banner);
    }
    if (!page.querySelector(".fn-items-filter-bar")) {
      const bar = document.createElement("div");
      bar.className = "fn-items-filter-bar";
      bar.setAttribute("role", "group");
      bar.setAttribute("aria-label", "Item availability filters");
      bar.innerHTML = '<button type="button" class="fn-items-filter-btn" data-items-filter="items">Items</button><button type="button" class="fn-items-filter-btn" data-items-filter="out_of_stock">Out of Stock</button>';
      banner.insertAdjacentElement("afterend", bar);
    }
    if (!page.querySelector("#fnItemsProductsContent")) {
      const content = document.createElement("div");
      content.id = "fnItemsProductsContent";
      content.className = "fn-items-filter-content";
      page.querySelector(".fn-items-filter-bar").insertAdjacentElement("afterend", content);
    }
    if (!page.querySelector('.fn-category-bar')) {
      const bar = document.createElement('div'); bar.className = 'fn-category-bar';
      page.querySelector('#fnItemsProductsContent').before(bar);
    }
    updateItemsFilter();
    if (currentRestaurantImage) setRestaurantImage(currentRestaurantImage);
  }

  function updateItemsFilter() {
    const page = getPage();
    if (!page) return;
    page.querySelectorAll("[data-items-filter]").forEach(btn => {
      const active = btn.dataset.itemsFilter === activeItemsFilter;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    page.dataset.activeItemsFilter = activeItemsFilter;
  }

  function changeItemsFilter(filter) {
    if (!["items", "out_of_stock"].includes(filter)) return;
    if (saving) return;
    activeItemsFilter = filter;
    activeCategory = "";
    updateItemsFilter();
    renderProducts();
    window.dispatchEvent(new CustomEvent("foodnatiItemsFilterChanged", { detail: { filter: activeItemsFilter } }));
  }

  function imageURL(value) {
    if (Array.isArray(value)) return imageURL(value[0]);
    if (value && typeof value === "object") {
      if (Object.prototype.hasOwnProperty.call(value, "current")) return imageURL(value.current);
      return imageURL(value.url || value.publicUrl || value.src || value.path);
    }
    if (typeof value !== "string") return "";
    const trimmed = value.trim();
    if (!trimmed) return "";
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      try { return imageURL(JSON.parse(trimmed)); } catch (_) { return ""; }
    }
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (trimmed.startsWith("/")) return new URL(trimmed, window.location.origin).href;
    return trimmed;
  }


  function setRestaurantImage(value) {
    const url = imageURL(value);
    currentRestaurantImage = url;
    const img = document.getElementById("fnItemsRestaurantImage");
    if (!img) return;
    if (url) img.src = url;
    else img.removeAttribute("src");
  }

  function isItemsPageOpen() {
    const page = getPage();
    if (!page || page.hidden) return false;
    const style = window.getComputedStyle(page);
    return style.display !== "none" && style.visibility !== "hidden";
  }

  function updateNavbar() {
    const isOpen = isItemsPageOpen();
    document.body.classList.toggle("fn-items-page-open", isOpen);
    TOP_NAV_SELECTORS.forEach(selector => {
      document.querySelectorAll(selector).forEach(nav => {
        if (isOpen) {
          if (!nav.hasAttribute("data-fn-original-display")) nav.setAttribute("data-fn-original-display", nav.style.display || "");
          nav.style.display = "none";
        } else if (nav.hasAttribute("data-fn-original-display")) {
          nav.style.display = nav.getAttribute("data-fn-original-display");
          nav.removeAttribute("data-fn-original-display");
        }
      });
    });
  }

  function renderProducts() {
    const content = document.getElementById("fnItemsProductsContent");
    if (!content) return;
    batchObserver?.disconnect(); resumeBatch = null;
    const version = ++renderVersion;
    const bar = getPage()?.querySelector('.fn-category-bar');
    const spinner = '<div class="fn-load-wrap" role="status" aria-label="Loading items"><span class="fn-load-spinner"></span></div>';
    if (itemsLoadState === 'loading') { if(bar) bar.replaceChildren(); content.innerHTML = spinner; return; }
    const visible = products.map((p, index) => ({ p, index })).filter(({ p }) => activeItemsFilter === "items" ? stockOn(p) : !stockOn(p));
    const categoryOf = p => String(productCategories[String(p.product_id)] || p.category || 'Other Items').trim() || 'Other Items';
    const groups = new Map();
    for (const row of visible) { const name = categoryOf(row.p); const key = name.toLowerCase(); if (!groups.has(key)) groups.set(key,{name,rows:[]}); groups.get(key).rows.push(row); }
    if (!groups.has(activeCategory)) activeCategory = '';
    if (bar) { bar.replaceChildren(); for (const [key,name] of [['','All'], ...Array.from(groups, ([k,g])=>[k,g.name])]) { if(!groups.size) break; const b=document.createElement('button'); b.type='button'; b.textContent=name+' ('+(key ? groups.get(key).rows.length : visible.length)+')'; b.classList.toggle('is-active',key===activeCategory); b.setAttribute('aria-pressed',String(key===activeCategory)); b.onclick=()=>{if(saving)return;activeCategory=key;renderProducts();}; bar.append(b); } }
    if (!visible.length) {
      let msg;
      if (itemsLoadState === "waiting") msg = "Waiting for restaurant login...";
      else if (itemsLoadState === "loading") msg = "Loading items...";
      else if (itemsLoadState === "error") msg = "Unable to load items: " + itemsLoadMessage;
      else if (itemsLoadState === "missing") msg = "Restaurant account not found for this login.";
      else if (!products.length) msg = "No products saved in products for this restaurant.";
      else msg = activeItemsFilter === "items" ? "All products are out of stock. Check Out of Stock tab." : "No out of stock items";
      content.innerHTML = `<div class="fn-item-message">${esc(msg)}</div>`;
      return;
    }
    const cardHTML = ({ p, index }) => {
      const name = productNames[String(p.product_id)] || p.product_name || p.name || `Product #${p.product_id ?? index + 1}`;
      const price = Number(p.current_restaurant_price ?? 0);
      return `<article class="fn-item-card" data-product-index="${index}">
        <div class="fn-item-top">
          <div><div class="fn-item-title">${esc(name)}</div><div class="fn-item-sub">${esc(productUnits[String(p.product_id)] || p.quantity || "Unit unavailable")}</div></div>
          <div class="fn-item-stock"><span>${stockOn(p) ? "ON" : "OFF"}</span><button type="button" class="fn-item-switch" role="switch" aria-label="Toggle ${esc(name)} stock" aria-checked="${stockOn(p)}" data-stock-index="${index}" ${saving ? "disabled" : ""}></button></div>
        </div>
        ${p.description ? `<div class="fn-item-description">${esc(p.description)}</div>` : ""}
        <div class="fn-item-price-line"><label class="fn-item-price-field"><span>Restaurant Price (<span class="fn-price-symbol">₹</span>)</span><input class="fn-item-price-input" type="number" min="0" step="0.01" inputmode="decimal" data-price-index="${index}" value="${esc(price)}" ${saving ? "disabled" : ""}></label><button type="button" class="fn-item-save" data-save-index="${index}" ${saving ? "disabled" : ""}>Save Price</button></div>
      </article>`;
    };
    const pending = [...groups].filter(([key])=>!activeCategory || key===activeCategory).flatMap(([key,g])=>g.rows.map(row=>({key,g,row})));
    content.replaceChildren();
    const sections = new Map(); let cursor=0; let busy=false;
    function appendBatch() {
      if (version!==renderVersion || busy || saving || cursor>=pending.length) return;
      busy=true; sentinel.innerHTML=spinner;
      requestAnimationFrame(()=>requestAnimationFrame(()=>{
        if(version!==renderVersion)return;
        for(const {key,g,row} of pending.slice(cursor,cursor+PAGE_SIZE)) {
          if(!sections.has(key)){const section=document.createElement('section'); const heading=document.createElement('h3'); heading.className='fn-category-heading'; heading.textContent=g.name+' ('+g.rows.length+')'; section.append(heading); content.insertBefore(section,sentinel);sections.set(key,section);}
          sections.get(key).insertAdjacentHTML('beforeend',cardHTML(row));
        }
        cursor+=PAGE_SIZE;busy=false;sentinel.innerHTML='';
        if(cursor>=pending.length){observer.disconnect();sentinel.remove();} else if(sentinel.getBoundingClientRect().top < getPage().getBoundingClientRect().bottom+180) appendBatch();
      }));
    }
    const sentinel=document.createElement('div'); content.append(sentinel);
    const observer=new IntersectionObserver(entries=>{if(version!==renderVersion){observer.disconnect();return;}if(entries.some(e=>e.isIntersecting))appendBatch();},{root:getPage(),rootMargin:'180px'});
    batchObserver = observer; resumeBatch = appendBatch;
    observer.observe(sentinel); appendBatch();
  }

  async function loadProductNames(rows, id, version) {
    productNames = {};
    productUnits = {};
    productCategories = {};
    const ids = [...new Set(rows.map(p => p.product_id).filter(v => v != null))];
    if (!ids.length || !id) return;
    try {
      // Optional: names are not stored in the supplied products JSON.
      // A missing product-name column must never prevent the items page from loading.
      const batches = [];
      for(let i=0;i<ids.length;i+=100) batches.push(ids.slice(i,i+100));
      const results = await Promise.all(batches.map(batch=>getClient().from("foodnati").select("id,product_name,quantity,category").in("id",batch)));
      const error = results.find(r=>r.error)?.error;
      const data = results.flatMap(r=>r.data || []);
      if (error) throw error;
      if (version !== requestVersion) return;
      (data || []).forEach(row => {
        const name = row.product_name || row.food_name || row.name || row.item_name;
        if (row.category) productCategories[String(row.id)] = row.category;
        if (name) productNames[String(row.id)] = name;
        if (row.quantity != null && String(row.quantity).trim()) productUnits[String(row.id)] = String(row.quantity);
      });
    } catch (error) {
      console.warn("Foodnati: optional product names unavailable", error);
    }
  }

  async function fetchRestaurant(mobile) {
    if (saving) return;
    const client = getClient();
    if (!client) { itemsLoadState = "error"; itemsLoadMessage = "Supabase client not ready"; renderProducts(); return; }
    const version = ++requestVersion;
    itemsLoadState = "loading";
    renderProducts();
    try {
      // Select all columns so that an optional column never breaks the query.
      // The logged-in restaurant must be identified by its mobile number.
      let query = client.from("patnersfoodnati")
        .select("restaurant_id,restaurant_name,restaurant_image,products");
      if (mobile) query = query.eq("mobile_number", mobile);
      else if (currentRestaurantId) query = query.eq("restaurant_id", currentRestaurantId);
      else throw new Error("Restaurant login not available");
      let response = await query.limit(1).maybeSingle();
      if (version !== requestVersion) return;
      if (response.error) throw response.error;
      let data = response.data;
      if (!data) {
        itemsLoadState = "missing";
        products = []; originalProducts = []; productNames = {};
        renderProducts();
        console.warn("Foodnati Items: no matching restaurant for mobile", mobile);
        return;
      }
      currentRestaurantId = String(data.restaurant_id ?? "");
      currentRestaurantName = String(data.restaurant_name ?? "");
      setRestaurantImage(data.restaurant_image);
      // Some Supabase rows may contain JSON text rather than a JSONB array.
      products = parseArray(data.products);
      originalProducts = JSON.parse(JSON.stringify(products));
      productNames = {};
      await loadProductNames(products, currentRestaurantId, version);
      if (version !== requestVersion) return;
      itemsLoadState = "loaded";
      if (!Object.prototype.hasOwnProperty.call(data, "products")) {
        itemsLoadState = "error";
        itemsLoadMessage = "products column not returned by Supabase. Check table column and SELECT policy.";
      }
      renderProducts();
      console.info("Foodnati Items:", { restaurantId: currentRestaurantId, productsCount: products.length, hasProductsrow: Object.prototype.hasOwnProperty.call(data, "products"), productsType: typeof data.products });

    } catch (error) {
      if (version !== requestVersion) return;
      console.error("Foodnati Items fetch failed:", error);
      products = []; originalProducts = [];
      itemsLoadState = "error";
      itemsLoadMessage = error?.message || "Unknown database error";
      renderProducts();
    }
  }

  async function updateProduct(index, patch, isPriceSave = false) {
    if (saving || itemsLoadState !== "loaded" || (!currentMobile && !currentRestaurantId) || !products[index]) return;
    const client = getClient();
    if (!client) return;
    const oldProducts = JSON.parse(JSON.stringify(products));
    const nextProducts = JSON.parse(JSON.stringify(products));
    const wasOn = stockOn(products[index]);
    const isStockChange = Object.prototype.hasOwnProperty.call(patch, "stock_status") &&
      wasOn !== (String(patch.stock_status).toLowerCase() === "on");
    const card = getPage()?.querySelector(`.fn-item-card[data-product-index="${index}"]`);
    const saveButton = isPriceSave ? card?.querySelector(".fn-item-save") : null;
    const priceInput = isPriceSave ? card?.querySelector(".fn-item-price-input") : null;
    let saveSucceeded = false;
    if (saveButton) {
      saveButton.innerHTML = '<span class="fn-save-spinner" aria-hidden="true"></span>';
      saveButton.setAttribute("aria-label", "Updating price");
    }
    Object.assign(nextProducts[index], patch);
    saving = true;
    // Do not replace the cards while saving: replacing DOM causes blinking.
    getPage()?.querySelectorAll(".fn-item-save,.fn-item-switch").forEach(el => { el.disabled = true; });
    try {
      const { data, error } = await client.from("patnersfoodnati")
        .update({ products: nextProducts })
        .eq("restaurant_id", currentRestaurantId)
        .select("products")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("No row updated. Check Supabase UPDATE policy.");
      products = parseArray(data.products);
      originalProducts = JSON.parse(JSON.stringify(products));
      saveSucceeded = true;
      if (saveButton && saveButton.isConnected) {
        saveButton.innerHTML = '<svg class="fn-save-check" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l5 5L20 6"/></svg>';
        saveButton.setAttribute("aria-label", "Price updated successfully");
        await new Promise(resolve => setTimeout(resolve, 1100));
      }
      if (isStockChange && card && card.isConnected) {
        // Animate only the affected card; the other cards stay in place.
        card.classList.add("fn-item-sliding-out");
        await new Promise(resolve => setTimeout(resolve, 360));
      }
    } catch (error) {
      products = oldProducts;
      console.error("Foodnati: product save failed", error);
      if (saveButton && saveButton.isConnected) {
        saveButton.textContent = "Try Again";
        saveButton.removeAttribute("aria-label");
      }
      alert("Unable to save item. Please refresh and try again.");
    } finally {
      saving = false;
      resumeBatch?.();
      if (isPriceSave && card && card.isConnected) {
        // Keep the card and input DOM in place: no blink or focus loss.
        if (saveButton && saveButton.isConnected) {
          saveButton.textContent = "Save Price";
          saveButton.removeAttribute("aria-label");
        }
        if (saveSucceeded && priceInput) priceInput.value = String(products[index]?.current_restaurant_price ?? "");
        getPage()?.querySelectorAll(".fn-item-save,.fn-item-switch").forEach(el => { el.disabled = false; });
      } else {
        renderProducts();
      }
    }
  }

  function loadRestaurant(restaurant) {
    if (!restaurant) return;
    buildItemsPage();
    const mobile = String(restaurant.mobile_number || restaurant.mobile || "").trim();
    const id = String(restaurant.restaurant_id ?? "").trim();
    if (id) currentRestaurantId = id;
    if (mobile || id) {
      currentMobile = mobile;
      activeCategory = "";
      fetchRestaurant(mobile);
    } else if (restaurant.restaurant_image || restaurant.restaurant_image_url) {
      setRestaurantImage(restaurant.restaurant_image || restaurant.restaurant_image_url);
    }
  }

  function init() {
    if (!getPage()) return;
    addStyles();
    buildItemsPage();
    getPage().addEventListener("click", event => {
      const filterButton = event.target.closest("[data-items-filter]");
      if (filterButton) { changeItemsFilter(filterButton.dataset.itemsFilter); return; }
      const stockButton = event.target.closest("[data-stock-index]");
      if (stockButton) {
        const index = Number(stockButton.dataset.stockIndex);
        updateProduct(index, { stock_status: stockOn(products[index]) ? "off" : "on" });
        return;
      }
      const saveButton = event.target.closest("[data-save-index]");
      if (saveButton) {
        const index = Number(saveButton.dataset.saveIndex);
        const input = getPage().querySelector(`[data-price-index="${index}"]`);
        const value = Number(input?.value);
        if (!input || input.value.trim() === "" || !Number.isFinite(value) || value < 0) {
          alert("Enter a valid restaurant price"); return;
        }
        // Fixed Foodnati markup of ₹10, hidden from the partner UI.
        updateProduct(index, { current_restaurant_price: value, foodnati_price: Math.round((value + 10) * 100) / 100,
          price_history: [...parseArray(products[index].price_history), { price: value, changed_at: new Date().toISOString() }] }, true);
      }
    });
    if (pageObserver) pageObserver.disconnect();
    pageObserver = new MutationObserver(updateNavbar);
    pageObserver.observe(getPage(), { attributes: true, attributeFilter: ["class", "style", "hidden"] });
    updateNavbar();
    if (currentMobile || currentRestaurantId) fetchRestaurant(currentMobile);
    else renderProducts();
  }

  window.setItemsRestaurantImage = setRestaurantImage;
  window.setFoodnatiItemsFilter = changeItemsFilter;
  window.loadItemsRestaurant = loadRestaurant;
  window.refreshItemsPage = function () {
    buildItemsPage(); updateNavbar();
    if (currentMobile || currentRestaurantId) fetchRestaurant(currentMobile);
    else renderProducts();
  };
  window.addEventListener("foodnatiRestaurantOpened", event => {
    const mobile = String(event.detail?.mobile_number || "").trim();
    const id = String(event.detail?.restaurant_id ?? "").trim();
    if (!mobile && !id) return;
    if (id) currentRestaurantId = id;
    if (mobile !== currentMobile) {
      currentRestaurantImage = "";
      setRestaurantImage("");
      products = []; originalProducts = []; productNames = {};
    }
    currentMobile = mobile;
    buildItemsPage();
    fetchRestaurant(mobile);
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
