
/* ==========================================
   FOODNATI RESTAURANT LIVE ORDERS
   SMOOTH LEFT-IN / RIGHT-OUT ANIMATIONS
   File: order.js
========================================== */

(function () {
  "use strict";

  const container = document.getElementById(
    "fnHomeOrdersContent"
  );

  if (!container) return;

  const REFRESH_INTERVAL = 5000;

  let restaurantId = null;
  let activeFilter = "all";
  let allOrders = [];
  let productTypes = {};
  let partnerProfiles = {};

  let sessionVersion = 0;
  let loading = false;
  let refreshQueued = false;
  let realtimeChannel = null;
  let refreshTimer = null;
  let initialized = false;


  let openBillCard = null;
  let billTimer = null;
  function closeBill() {
    clearTimeout(billTimer);
    const section = openBillCard?.querySelector(".fn-order-bill-section");
    section?.classList.remove("is-open");
    section?.querySelector("[data-bill-toggle]")?.setAttribute("aria-expanded", "false");
    openBillCard = null;
  }
  container.addEventListener("click", event => {
    const button = event.target.closest("[data-bill-toggle]");
    if (!button) return;
    const card = button.closest(".fn-order-card");
    if (openBillCard === card) { closeBill(); return; }
    closeBill();
    openBillCard = card;
    button.closest(".fn-order-bill-section").classList.add("is-open");
    button.setAttribute("aria-expanded", "true");
    billTimer = setTimeout(closeBill, 7000);
  });

  const acceptingOrders = new Set();
  const exitingOrders = new Set();

  function db() {
    if (!window.foodnatiSupabase) {
      throw new Error("Supabase not connected");
    }

    return window.foodnatiSupabase;
  }

  function esc(value) {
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

  function json(value, fallback) {
    if (value && typeof value === "object") {
      return value;
    }

    if (typeof value === "string") {
      try {
        return JSON.parse(value);
      } catch (_) {}
    }

    return fallback;
  }

  function norm(value) {
    return String(value ?? "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
  }

  function money(value) {
    const n = Number(value ?? 0);

    return "₹" + (
      Number.isFinite(n) ? n : 0
    ).toLocaleString("en-IN", {
      maximumFractionDigits: 2
    });
  }

  function time(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      hour12: true
    });
  }

  function message(value) {
    if (value === "Loading orders..." || value === "No orders found") {
      const empty = value === "No orders found";
      // Loader only inside the order cards area, below the filter bar.
      container.innerHTML = `
        <div class="fn-order-loading-wrap ${empty ? "fn-order-message fn-order-searching-empty" : ""}" role="status" aria-label="Searching for orders">
          <div class="fn-order-search-art">
            <img src="https://restaurant.foodnati.com/bag.png" alt="" class="fn-order-search-bag" onerror="this.style.visibility='hidden'">
            <span class="fn-order-custom-loader" aria-hidden="true"></span>
          </div>
        </div>
      `;
      return;
    }
    container.innerHTML = `
      <div class="fn-order-message${value === "No orders found" ? " fn-order-empty-centered" : ""}">${esc(value)}</div>
    `;
  }

  function status(order) {
    return norm(order.restaurant_accept_status);
  }

  function deliveryStatus(order) {
    return norm(order.order_status);
  }

  function isCancelled(order) {
    return ["cancelled", "canceled"].includes(deliveryStatus(order));
  }

  function isDelivered(order) {
    return ["delivered", "order_delivered"].includes(deliveryStatus(order));
  }

  function isOnTheWay(order) {
    return ["picked_up", "pickedup", "pickup", "on_the_way", "out_for_delivery"].includes(deliveryStatus(order));
  }

  function displayStatus(order) {
    // Customer cancellation always takes priority, even before acceptance.
    if (isCancelled(order)) return "Cancelled";
    if (isDelivered(order)) return "Delivered";
    if (isOnTheWay(order)) return "On the Way";

    const s = status(order);
    if (s === "accepted") return "Accepted";
    if (s === "rejected" || s === "declined") return "Rejected";
    return "Order Placed";
  }

  function foodType(item) {
    const value =
      productTypes[String(item.product_id)] ??
      item.veg_or_nonveg;

    const v = norm(value);

    if (
      ["yes", "veg", "vegetarian"].includes(v)
    ) {
      return "veg";
    }

    if (
      [
        "no",
        "nonveg",
        "non_veg",
        "non_vegetarian"
      ].includes(v)
    ) {
      return "nonveg";
    }

    return "unknown";
  }

  /*
    FETCH VEG / NON-VEG
    foodnati table:
    Yes = Veg
    No = Non-Veg
  */

  async function fetchProductTypes(orders, id) {
    const ids = new Set();

    orders.forEach(order => {
      const items = json(order.items, []);

      if (!Array.isArray(items)) return;

      items.forEach(item => {
        if (item.product_id != null) {
          ids.add(item.product_id);
        }
      });
    });

    if (!ids.size) return {};

    const { data, error } = await db()
      .from("foodnati")
      .select(
        "product_id,restaurant_id,veg_or_nonveg"
      )
      .eq("restaurant_id", id)
      .in("product_id", [...ids]);

    if (error) {
      console.warn(
        "Food type lookup failed:",
        error.message
      );

      return {};
    }

    const result = {};

    (data || []).forEach(row => {
      result[String(row.product_id)] =
        row.veg_or_nonveg;
    });

    return result;
  }

  // Match assigned delivery partner using the order's partner ID or mobile.
  const cleanPhone = value => String(value ?? "").replace(/\D/g, "").slice(-10);

  function partnerInfo(order) {
    const rawId = order.delivery_partner_id ?? order.partner_id ?? order.delivery_boy_id;
    const lookupId = String(rawId ?? "").trim();
    const phone = String(order.delivery_boy_mobile_number ?? order.delivery_boy_mobile ?? order.delivery_partner_mobile ?? "").trim();
    const profile = partnerProfiles["mobile:" + cleanPhone(phone)] || partnerProfiles[lookupId] || {};
    const details = json(profile.patner_details, {});
    return {
      // The actual public.delierypatner.partner_id, NOT the row's id primary key.
      id: String(profile.partner_id ?? "").trim(),
      name: String(order.delivery_name || order.delivery_partner_name || details.name || profile.name || "Delivery Partner").trim(),
      phone: phone || String(details.mobile_number || profile.mobile_number || "").trim(),
      photo: String(profile.profile_photo || profile.profile_photo_url || profile.face_photo || profile.face_image || details.profile_photo || details.profile_photo_url || details.face_photo || details.face_image || details.face_photo_url || "").trim()
    };
  }

  async function fetchPartnerProfiles(orders) {
    const ids = [...new Set(orders.map(o => o.delivery_partner_id ?? o.partner_id ?? o.delivery_boy_id).filter(v => v != null && String(v).trim()).map(String))];
    const phones = [...new Set(orders.map(o => cleanPhone(o.delivery_boy_mobile_number ?? o.delivery_boy_mobile ?? o.delivery_partner_mobile)).filter(Boolean))];
    const profiles = {};
    if (!ids.length && !phones.length) return profiles;
    const add = p => {
      if (!p) return;
      if (p.id != null) profiles[String(p.id)] = p;
      if (p.partner_id != null) profiles[String(p.partner_id)] = p;
      const phone = cleanPhone(json(p.patner_details, {}).mobile_number || p.mobile_number);
      if (phone) profiles["mobile:" + phone] = p;
    };
    try {
      // Partner ID is a distinct column in delierypatner; do not confuse with row id.
      if (ids.length) {
        const byPartnerId = await db().from("delierypatner").select("*").in("partner_id", ids);
        if (byPartnerId.error) console.warn("Partner ID lookup:", byPartnerId.error.message);
        (byPartnerId.data || []).forEach(add);
        // Existing orders may still store the row primary key in delivery_partner_id.
        const byRowId = await db().from("delierypatner").select("*").in("id", ids.filter(v => /^\d+$/.test(v)));
        if (byRowId.error) console.warn("Partner row lookup:", byRowId.error.message);
        (byRowId.data || []).forEach(add);
      }
      if (phones.length) {
        const variants = [...new Set(phones.flatMap(phone => [phone, "91" + phone, "+91" + phone]))];
        const byPhone = await db().from("delierypatner").select("*").in("patner_details->>mobile_number", variants);
        if (byPhone.error) console.warn("Partner mobile lookup:", byPhone.error.message);
        (byPhone.data || []).forEach(add);
        const missing = phones.some(phone => !profiles["mobile:" + phone]);
        if (missing) {
          const fallback = await db().from("delierypatner").select("*").limit(1000);
          if (fallback.error) console.warn("Partner fallback lookup:", fallback.error.message);
          (fallback.data || []).forEach(p => {
            if (phones.includes(cleanPhone(json(p.patner_details, {}).mobile_number || p.mobile_number))) add(p);
          });
        }
      }
    } catch (error) { console.warn("Foodnati partner profile lookup:", error); }
    return profiles;
  }

  function isPartnerAssigned(order) {
    const assignment = norm(order.delivery_accept_status ?? order.delivery_partner_accept_status ?? order.partner_accept_status);
    const stage = norm(order.order_status);
    if (["rejected","declined","unassigned","not_assigned","no","false"].includes(assignment)) return false;
    const hasPartnerIdentity = Boolean(
      order.delivery_partner_id || order.partner_id || order.delivery_boy_id ||
      order.delivery_boy_mobile_number || order.delivery_boy_mobile || order.delivery_partner_mobile ||
      order.delivery_name || order.delivery_partner_name
    );
    if (!hasPartnerIdentity) return false;
    if (["accepted","assigned","yes","true","picked_up","on_the_way"].includes(assignment)) return true;
    if (["picked_up","pickedup","pickup","on_the_way","out_for_delivery","delivered","order_delivered"].includes(stage)) return true;
    // Assignment status can remain pending in some integrations. Only treat as assigned
    // if the order has a concrete delivery partner identity and no explicit rejection.
    return hasPartnerIdentity && !["pending"].includes(assignment);
  }

  function maskedId(value) {
    const v = String(value || "");
    return v ? "#" + "•".repeat(Math.min(v.length, 4)) : "";
  }

  function partnerHTML(order) {
    if (!(status(order) === "accepted" && !isCancelled(order) && !isDelivered(order)) && !isOnTheWay(order)) return "";
    if (!isPartnerAssigned(order)) return "";
    const p = partnerInfo(order);
    const key = String(order.order_id);
    const photo = /^https?:\/\//i.test(p.photo) ? `<img class="fn-partner-photo" src="${esc(p.photo)}" alt="Delivery partner profile" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'">` : "";
    return `<div class="fn-partner-details">
      <div class="fn-partner-details-heading">Delivery Partner Details</div>
      <div class="fn-partner-details-row">
        <div class="fn-partner-identity"><button type="button" class="fn-partner-avatar-trigger" data-partner-photo="${esc(key)}" data-photo-url="${esc(/^https?:\/\//i.test(p.photo) ? p.photo : '')}" data-partner-name="${esc(p.name)}" aria-label="View delivery partner profile photo">${photo}<span class="fn-partner-avatar-fallback"${photo ? ' style="display:none"' : ''}>${esc(p.name.charAt(0).toUpperCase() || "P")}</span></button>
          <div class="fn-partner-name-block"><div class="fn-partner-name">${esc(p.name)}</div>
            ${p.id ? `<span class="fn-partner-reveal" aria-label="Partner ID">${esc('#' + p.id)}</span>` : `<span class="fn-partner-id-unavailable">Partner ID unavailable</span>`}
          </div></div>
        <div class="fn-partner-phone-block"><span class="fn-partner-phone-label">Mobile Number</span>
          <span class="fn-partner-reveal fn-partner-phone-clear">${esc(p.phone || "—")}</span>
        </div>
      </div>
    </div>`;
  }

  /*
    ORDER FILTERS
  */

  const indiaDate = new Intl.DateTimeFormat("en-CA", {timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit"});

  function orderFilterKey(order) {
    if (isCancelled(order)) return "cancelled";
    if (isDelivered(order)) return "delivered";
    if (isOnTheWay(order)) return "on_the_way";
    const s = status(order);
    if (s === "rejected" || s === "declined") return "rejected";
    if (s === "accepted") return "accepted";
    if (s === "pending") return "all";
    return "";
  }

  function ordersForFilter(filter) {
    const today = indiaDate.format(new Date());
    return allOrders.filter(order => {
      if (orderFilterKey(order) !== filter) return false;
      if (filter === "all") return true;
      if (!order.created_at) return false;
      const date = new Date(order.created_at);
      return !Number.isNaN(date.getTime()) && indiaDate.format(date) === today;
    });
  }

  function updateOrderCounts() {
    document.querySelectorAll("#fnOrderFilters [data-order-filter]").forEach(button => {
      const count = ordersForFilter(button.dataset.orderFilter).length;
      let badge = button.querySelector(".fn-order-count");
      if (!count) { if (badge) badge.remove(); return; }
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "fn-order-count";
        button.appendChild(badge);
      }
      const label = ` (${count})`;
      if (badge.textContent !== label) badge.textContent = label;
    });
  }

  function filteredOrders() {
    return ordersForFilter(activeFilter);
  }

  /*
    ORDER CARD HTML
  */

  // Calculate the ordered serving amount from foodnati_orders.items.
  function orderedUnit(unitValue, quantityValue) {
    const unit = String(unitValue ?? "").trim();
    if (!unit) return "Not Found";
    const quantity = Number(quantityValue);
    if (!Number.isFinite(quantity) || quantity <= 0) return unit;

    // Numeric measurements: 6 x 250 grams = 1500 grams; 6 x 1 plate = 6 plates.
    const numeric = unit.match(/^([\d.]+)\s*(.*)$/);
    if (numeric && numeric[2]) {
      const amount = Number(numeric[1]) * quantity;
      const rawLabel = numeric[2].trim();
      const normalized = rawLabel.toLowerCase();
      const plural = { plate: "plates", piece: "pieces", pc: "pcs", cup: "cups", bowl: "bowls", packet: "packets", pack: "packs", glass: "glasses", portion: "portions", serving: "servings", bottle: "bottles", litre: "litres", liter: "liters" };
      const singular = { plates: "plate", pieces: "piece", cups: "cup", bowls: "bowl", packets: "packet", packs: "pack", glasses: "glass", portions: "portion", servings: "serving", bottles: "bottle", litres: "litre", liters: "liter" };
      const label = amount === 1 ? (singular[normalized] || rawLabel) : (plural[normalized] || rawLabel);
      return `${Number(amount.toFixed(3))} ${label}`;
    }

    // Named serving sizes: 6 x Half Biryani = 6 Half Biryanis.
    if (quantity === 1) return unit;
    const lower = unit.toLowerCase();
    if (lower === "half" || lower === "full") return `${quantity} ${unit} plates`;
    const pluralWords = { plate: "plates", piece: "pieces", cup: "cups", bowl: "bowls", glass: "glasses", biryani: "biryanis", portion: "portions", serving: "servings" };
    const words = unit.split(/\s+/);
    const last = words[words.length - 1];
    words[words.length - 1] = pluralWords[last.toLowerCase()] || last;
    return `${quantity} ${words.join(" ")}`;
  }

  function billBreakdownHTML(order) {
    const bill = json(order.bill_details, {}) || {};
    const items = json(order.items, []);
    const cents = v => Number.isFinite(Number(v)) ? Math.round(Number(v)*100) : 0;
    const qty = Array.isArray(items) ? items.reduce((a,i)=>a+(Number(i.quantity ?? i.qty)||0),0) : 0;
    const total = cents(bill.final_total ?? order.total_amount);
    let sum = 0;
    const rows = [];
    const fmt = v => (v < 0 ? "-" : "") + "₹" + (Math.abs(v)/100).toFixed(2);
    function add(label, value, always=false) {
      if (!value && !always) return;
      sum += value;
      rows.push(`<div class="fn-bill-row${value<0?' fn-bill-discount':''}"><span>${esc(label)}</span><span>${fmt(value)}</span></div>`);
    }
    add(`Items × ${qty}`, cents(bill.subtotal), true);
    add("Delivery Fee", cents(bill.delivery_charge));
    add("GST", cents(bill.gst));
    const coupon = json(bill.coupon, bill.coupon);
    const explicit = bill.coupon_discount ?? bill.coupon_discount_amount ?? coupon?.discount_amount ?? coupon?.discount ?? coupon?.amount ?? (typeof coupon === "number" ? coupon : null);
    const referral = Math.abs(cents(bill.referral_points_used));
    const applied = coupon != null && coupon !== false && coupon !== "" && coupon !== "null";
    const discount = Math.abs(cents(explicit ?? (applied ? bill.displayed_discount : 0)));
    add("Coupon Discount", -discount);
    add("Referral Points", -referral);
    add("Others", total-sum);
    return `<div class="fn-bill-breakdown">${rows.join("")}<div class="fn-bill-row fn-bill-final"><span>Total</span><span>${fmt(total)}</span></div></div>`;
  }

  function cardHTML(order) {
    const items = json(order.items, []);

    const foodItems = Array.isArray(items)
      ? items
      : [];

    const bill = json(
      order.bill_details,
      {}
    );

    const prefs = json(
      order.customer_preferences,
      {}
    );

    // Customer and drop-off address are stored together in delivery_location.
    const deliveryLocation = json(order.delivery_location, {});
    const recipientName = String(deliveryLocation.recipient_name ?? "").trim();
    const recipientPhone = String(deliveryLocation.recipient_phone ?? "").trim();
    const deliveryAddress = String(deliveryLocation.address ?? "").trim();
    // Count this customer's orders at this restaurant, not total restaurant orders.
    // Use the same recipient mobile as the customer identity.
    const customerOrderCount = recipientPhone
      ? allOrders.filter(other => {
          const location = json(other.delivery_location, {});
          return String(location.recipient_phone ?? "").replace(/\D/g, "") ===
            recipientPhone.replace(/\D/g, "");
        }).length
      : 0;

    const preferenceRows = [];

    if (prefs.cutlery_needed === true) {
      preferenceRows.push(
        "Cutlery Needed: Yes"
      );
    }

    if (
      String(
        prefs.cooking_request ?? ""
      ).trim()
    ) {
      preferenceRows.push(
        "Cooking Request: " +
        prefs.cooking_request
      );
    }

    if (
      String(
        prefs.delivery_instruction ?? ""
      ).trim()
    ) {
      preferenceRows.push(
        "Delivery Instruction: " +
        prefs.delivery_instruction
      );
    }

    const total =
      bill.final_total ??
      order.total_amount ??
      0;

    const key = String(order.order_id);

    const canAccept =
      status(order) === "pending" && !isCancelled(order);

    const isAccepting =
      acceptingOrders.has(key);

    return `
      <div class="fn-order-card-top">

        <div class="fn-order-heading">
          <span class="fn-order-id">Order ID: #${esc(order.order_id)}</span>
          <span class="fn-order-status">${esc(displayStatus(order))}</span>
          ${["accepted", "delivered"].includes(orderFilterKey(order)) ? `<span class="fn-order-time fn-pos-header-time">${esc(time(order.created_at))}</span>` : ""}
        </div>
        ${["accepted", "delivered"].includes(orderFilterKey(order)) ? `
          <button type="button" class="fn-pos-billing-btn fn-pos-header-btn" data-pos-order="${esc(order.order_id)}" title="POS Billing" aria-label="POS Billing"><img src="bill.png" class="fn-pos-bill-icon" alt="Bill"></button>
        ` : `<span class="fn-order-time">${esc(time(order.created_at))}</span>`}

      </div>

      ${(recipientName || recipientPhone || deliveryAddress) ? `
        <div class="fn-order-customer-delivery">
          <div class="fn-order-customer-left">
            <span class="fn-order-detail-label">Ordered By</span>
            ${recipientName ? `<span class="fn-order-customer-name">${esc(recipientName)}${customerOrderCount ? ` <span class="fn-order-customer-count">- ${customerOrderCount} ${customerOrderCount === 1 ? "order" : "orders"} with you</span>` : ""}</span>` : ""}
            ${recipientPhone ? `<span class="fn-order-customer-mobile">${esc(recipientPhone)}</span>` : ""}
          </div>
          <div class="fn-order-address-right">
            <span class="fn-order-detail-label">Delivery Address</span>
            <span class="fn-order-address-value">${esc(deliveryAddress || "—")}</span>
          </div>
        </div>
      ` : ""}

      <div class="fn-order-items">

        ${foodItems.map(item => {
          const type = foodType(item);

          const qty = Number(
            item.quantity ?? 0
          );

          const price =
            item.line_total ??
            Number(item.unit_price ?? 0) * qty;

          return `
            <div class="fn-order-item">

              <div class="fn-order-item-name">

                ${type !== "unknown" ? `
                  <span class="fn-food-dot ${type}"></span>
                ` : ""}

                <span>
                  ${esc(qty)} ×
                  ${esc(item.product_name)}
                  <small style="display:block;font-size:11px;color:#777;font-weight:400;margin-top:3px;">${esc(orderedUnit(item.unit, qty))}</small>
                </span>

              </div>

              <span class="fn-order-item-price">
                ${money(price)}
              </span>

            </div>
          `;
        }).join("")}

      </div>

      ${preferenceRows.length ? `
        <div class="fn-order-preferences">

          <div class="fn-order-preferences-title">
            Customer Preferences
          </div>

          ${preferenceRows.map(row => `
            <div class="fn-order-preference-text">
              ${esc(row)}
            </div>
          `).join("")}

        </div>
      ` : ""}

      <div class="fn-order-bill-section">
        <button type="button" class="fn-order-total" data-bill-toggle aria-expanded="false"><span>Total Bill: ${money(total)}</span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button>
        <div class="fn-bill-expand"><div class="fn-bill-inner">${billBreakdownHTML(order)}</div></div>
      </div>

      ${partnerHTML(order)}

     ${canAccept ? `
  <div class="fn-order-actions">

    <button
      type="button"
      class="fn-accept-order-btn"
      data-accept-order="${esc(order.order_id)}"
      ${isAccepting ? 'disabled aria-label="Accepting order" aria-busy="true"' : ""}>
      ${isAccepting ? '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i>' : "Accept Order"}
    </button>

    <button
      type="button"
      class="fn-pos-billing-btn"
      data-pos-order="${esc(order.order_id)}"
      title="POS Billing"
      aria-label="POS Billing">
    <img src="bill.png" class="fn-pos-bill-icon" alt="Bill">
    </button>

  </div>
` : ""}
    `;
  }

  /*
    ANIMATIONS
    CSS INJECTED FROM JS
  */

  const style = document.createElement("style");

  style.textContent = `
    .fn-order-heading .fn-pos-header-time{display:block;margin-top:5px;white-space:normal;text-align:left;align-self:flex-start}
    .fn-order-card-top .fn-pos-header-btn{display:flex;align-items:center;justify-content:center;flex:0 0 48px;width:48px;height:43px;padding:0;border:1px solid #16803c;border-radius:8px;background:#fff;align-self:center;margin-left:auto}
    .fn-pos-header-btn .fn-pos-bill-icon{width:24px;height:24px;object-fit:contain;pointer-events:none}

    .fn-order-bill-section .fn-order-total{display:flex;align-items:center;justify-content:space-between;width:100%;padding:13px 0;border:0;border-top:1px solid #f0f0f0;background:transparent;color:#17243b;font:500 13px Arial,sans-serif;cursor:pointer;-webkit-tap-highlight-color:transparent}
    .fn-order-total i{font-size:12px;color:#777;transition:transform .25s ease}
    .fn-order-bill-section.is-open .fn-order-total i{transform:rotate(180deg)}
    .fn-bill-expand{display:grid;grid-template-rows:0fr;opacity:0;visibility:hidden;transition:grid-template-rows .3s ease,opacity .25s ease,visibility .3s}
    .fn-order-bill-section.is-open .fn-bill-expand{grid-template-rows:1fr;opacity:1;visibility:visible}
    .fn-bill-inner{min-height:0;overflow:hidden}
    .fn-bill-breakdown{background:#f7f8fa;border-radius:8px;padding:12px;margin-bottom:12px}
    .fn-bill-row{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:5px 0;font:500 12px Arial,sans-serif;color:#555}
    .fn-bill-row span:last-child{white-space:nowrap}
    .fn-bill-discount{color:#16803c}
    .fn-bill-final{border-top:1px dashed #d5d5d5;margin-top:7px;padding-top:10px;color:#17243b;font-size:13px}
    @media(prefers-reduced-motion:reduce){.fn-bill-expand,.fn-order-total i{transition:none}}

    .fn-order-count{white-space:nowrap;font:inherit;color:inherit;}
    .fn-accept-order-btn .fa-solid{font-size:18px;line-height:1;display:inline-block;}
    .fn-accept-order-btn.fn-accept-success{opacity:1!important;}
    .fn-order-loading-wrap{display:flex;align-items:center;justify-content:center;width:100%;height:calc(100dvh - 235px);min-height:300px;max-height:680px;padding:0 0 30px;box-sizing:border-box;position:relative;clear:both;}
    .fn-order-custom-loader{--color-1:#fff;--size:0.55px;width:calc(48 * var(--size));height:calc(48 * var(--size));display:block;margin:calc(20 * var(--size)) auto;position:relative;border:calc(3 * var(--size)) solid var(--color-1);border-radius:50%;box-sizing:border-box;animation:fnOrderCustomAnimloader 2s linear infinite;}
    .fn-order-custom-loader::after{content:'';box-sizing:border-box;width:calc(6 * var(--size));height:calc(24 * var(--size));background:var(--color-1);transform:rotate(-45deg);position:absolute;bottom:calc(-20 * var(--size));left:calc(46 * var(--size));}
    @keyframes fnOrderCustomAnimloader{0%{transform:translate(calc(-10 * var(--size)),calc(-10 * var(--size)))}25%{transform:translate(calc(-10 * var(--size)),calc(10 * var(--size)))}50%{transform:translate(calc(10 * var(--size)),calc(10 * var(--size)))}75%{transform:translate(calc(10 * var(--size)),calc(-10 * var(--size)))}100%{transform:translate(calc(-10 * var(--size)),calc(-10 * var(--size)))}}
    /* The supplied loader uses white; a subtle grey disc makes it visible on the light grey order background. */
    .fn-order-loading-wrap .fn-order-custom-loader{background:#84908b;border-color:#fff;box-shadow:0 0 0 7px #84908b;border-radius:50%;}
    .fn-order-search-art{position:relative;width:150px;height:150px;display:grid;place-items:center;}
    .fn-order-search-bag{width:140px;height:140px;object-fit:contain;display:block;}
    .fn-order-search-art .fn-order-custom-loader{position:absolute;left:55%;top:43%;margin:0;--size:.72px;z-index:1;}
    #fnHomeOrdersContent .fn-order-searching-empty{background:transparent;border:0;}
    @media(prefers-reduced-motion:reduce){.fn-order-search-art .fn-order-custom-loader{animation:none;}}
    /* Seamless edge-to-edge grey backdrop, not a rounded inner box */
    #fnHomeOrdersContent{background:#f3f4f6!important;padding:12px!important;border-radius:0!important;min-height:160px;box-sizing:border-box;margin-left:-12px!important;margin-right:-12px!important;width:calc(100% + 24px)!important;box-shadow:none!important}
    #fnHomeOrdersContent .fn-order-card{background:#fff!important;border-radius:12px;}
    /* Center only the empty orders message below the tabs; preserve all other states. */
    #fnHomeOrdersContent .fn-order-empty-centered{display:flex;align-items:center;justify-content:center;text-align:center;width:100%;min-height:clamp(280px,calc(100dvh - 260px),760px);margin:0;padding:20px 12px;box-sizing:border-box;color:#777;font:500 13px Poppins,Arial,sans-serif;}
    /* Keep order filter tabs visible while the page scrolls */
    #fnOrderFilters,[data-foodnati-order-filters]{position:sticky!important;top:0;z-index:110;background:#fff;padding-top:8px;padding-bottom:8px;isolation:isolate}
    @supports(padding:env(safe-area-inset-top)){#fnOrderFilters,[data-foodnati-order-filters]{scroll-margin-top:env(safe-area-inset-top)}}
    .fn-order-customer-delivery{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:12px;align-items:start;padding:12px 0;margin:8px 0 4px;border-top:1px solid #ededed;border-bottom:1px solid #ededed;font-family:Poppins,Arial,sans-serif}
    .fn-order-customer-left,.fn-order-address-right{display:flex;flex-direction:column;min-width:0;gap:3px}
    .fn-order-address-right{text-align:right;align-items:flex-end}
    .fn-order-detail-label{font-size:10px;font-weight:600;color:#888}
    .fn-order-customer-name{font-size:12px;font-weight:700;color:#222;overflow-wrap:anywhere}
    .fn-order-customer-count{font-size:10px;font-weight:500;color:#777;white-space:normal}
    .fn-order-customer-mobile{font-size:12px;font-weight:600;color:#17764a;white-space:nowrap}
    .fn-order-address-value{font-size:11px;line-height:1.5;font-weight:500;color:#333;overflow-wrap:anywhere}
    @media(max-width:360px){.fn-order-customer-delivery{gap:8px;grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.fn-order-address-value{font-size:10px}}
    .fn-partner-avatar-trigger{display:grid;place-items:center;width:39px;height:39px;flex:0 0 39px;padding:0;border:0;border-radius:50%;overflow:hidden;background:transparent;cursor:pointer}
    .fn-partner-avatar-trigger .fn-partner-photo,.fn-partner-avatar-trigger .fn-partner-avatar-fallback{width:39px;height:39px;border-radius:50%}
    .fn-partner-photo-viewer{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:22px;background:rgba(0,0,0,.78);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .22s ease,visibility .22s ease}
    .fn-partner-photo-viewer.is-open{opacity:1;visibility:visible;pointer-events:auto}
    .fn-partner-photo-viewer-circle{width:min(78vw,340px);height:min(78vw,340px);aspect-ratio:1;border-radius:50%;overflow:hidden;display:grid;place-items:center;background:#e9f6ef;border:4px solid #fff;box-shadow:0 15px 50px rgba(0,0,0,.32);transform:scale(.88);transition:transform .26s cubic-bezier(.2,.8,.2,1)}
    .fn-partner-photo-viewer.is-open .fn-partner-photo-viewer-circle{transform:scale(1)}
    .fn-partner-photo-viewer-circle img{width:100%;height:100%;object-fit:cover;display:block}
    .fn-partner-photo-viewer-initial{font:700 clamp(70px,24vw,145px)/1 Poppins,Arial,sans-serif;color:#17764a}
    @media(prefers-reduced-motion:reduce){.fn-partner-photo-viewer,.fn-partner-photo-viewer-circle{transition:none!important}}
    .fn-partner-id-unavailable{font-size:10px;color:#888}
    .fn-partner-details{margin-top:14px;padding-top:13px;border-top:1px solid #ececec;font-family:Poppins,Arial,sans-serif}
    .fn-partner-details-heading{font-size:12px;font-weight:700;color:#505050;margin-bottom:11px}
    .fn-partner-details-row{display:flex;align-items:center;justify-content:space-between;gap:10px}
    .fn-partner-identity{display:flex;align-items:center;gap:9px;min-width:0;flex:1}
    .fn-partner-avatar-fallback{width:37px;height:37px;border-radius:50%;background:#e9f6ef;color:#17764a;display:grid;place-items:center;font-weight:700;flex-shrink:0}
    .fn-partner-photo{width:37px;height:37px;border-radius:50%;object-fit:cover;flex-shrink:0}
    .fn-partner-photo+.fn-partner-avatar-fallback{display:none}
    .fn-partner-name-block{min-width:0}
    .fn-partner-name{font-size:12px;font-weight:700;color:#222;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .fn-partner-phone-block{display:flex;flex-direction:column;align-items:flex-end;min-width:0}
    .fn-partner-phone-label{font-size:10px;color:#888;white-space:nowrap}
    .fn-partner-reveal{display:inline-block;background:none;border:0;padding:3px 0;color:#187a52;font-size:11px;font-weight:600;cursor:pointer;text-align:inherit;white-space:nowrap}
    .fn-partner-reveal:focus-visible{outline:2px solid #187a52;border-radius:3px}

    @keyframes fnOrderSlideFromLeft {
      from {
        opacity: 0;
        transform: translateX(-65px);
      }

      to {
        opacity: 1;
        transform: translateX(0);
      }
    }

    @keyframes fnOrderSlideToRight {
      from {
        opacity: 1;
        transform: translateX(0);
      }

      to {
        opacity: 0;
        transform: translateX(110%);
      }
    }

    .fn-order-card.fn-new-order {
      animation: fnOrderSlideFromLeft
        450ms cubic-bezier(.2,.8,.2,1) both;
    }

    .fn-order-card.fn-order-exiting {
      animation: fnOrderSlideToRight
        450ms cubic-bezier(.4,0,.7,1) forwards;
      pointer-events: none;
    }

    #fnHomeOrdersContent {
      overflow-x: hidden;
    }

    @media (prefers-reduced-motion: reduce) {
      .fn-order-card.fn-new-order,
      .fn-order-card.fn-order-exiting {
        animation-duration: 1ms;
      }
    }
  `;

  document.head.appendChild(style);

  // The dashboard may place the tabs in a wrapper rather than on the ID itself.
  // Mark only the existing filter bar, without changing its buttons or events.
  const filterButtons = document.querySelectorAll('[data-order-filter]');
  if (filterButtons.length) {
    const filterBar = document.getElementById('fnOrderFilters') || filterButtons[0].parentElement;
    if (filterBar) filterBar.setAttribute('data-foodnati-order-filters', '');
  }


  /*
    SMOOTH REMOVE CARD
  */

  function removeCardSmoothly(card, key) {
    if (
      !card ||
      exitingOrders.has(key)
    ) {
      return;
    }

    if (openBillCard === card) closeBill();
    exitingOrders.add(key);

    card.classList.remove("fn-new-order");
    card.classList.add("fn-order-exiting");

    let removed = false;

    const finish = () => {
      if (removed) return;

      removed = true;
      card.remove();
      exitingOrders.delete(key);

      // Show empty message only after
      // the final card exits.
      const list = container.querySelector(
        ".fn-orders-list"
      );

      if (
        list &&
        !list.querySelector(".fn-order-card")
      ) {
        list.remove();
        if (!filteredOrders().length) message("No orders found");
        else renderOrders();
      }
    };

    card.addEventListener(
      "animationend",
      finish,
      { once: true }
    );

    setTimeout(finish, 550);
  }

  /*
    SMART RENDER
    NO FULL CONTAINER REPLACEMENT
  */

  function renderOrders() {
    if (restaurantId === null) return;

    if (window.foodnatiBubbleSync) window.foodnatiBubbleSync(restaurantId, allOrders.filter(o => status(o) === "pending" && !isCancelled(o)).map(o => String(o.order_id)));
    updateOrderCounts();
    const orders = filteredOrders();

    // Data is ready: remove the loading animation before showing cards.
    const loader = container.querySelector(".fn-order-loading-wrap");
    if (loader && (!loader.classList.contains("fn-order-searching-empty") || orders.length)) loader.remove();

    let list = container.querySelector(
      ".fn-orders-list"
    );

    if (!orders.length && !list) {
      const existingMessage = container.querySelector(".fn-order-message");
      if (!existingMessage || !existingMessage.classList.contains("fn-order-searching-empty")) {
        message("No orders found");
      }
      return;
    }

    if (orders.length) {
      const empty = container.querySelector(
        ".fn-order-message"
      );

      if (empty) empty.remove();

      if (!list) {
        list = document.createElement("div");
        list.className = "fn-orders-list";
        container.appendChild(list);
      }
    }

    if (!list) return;

    const existing = new Map();

    list.querySelectorAll(
      ".fn-order-card[data-order-key]"
    ).forEach(card => {
      existing.set(
        card.dataset.orderKey,
        card
      );
    });

    const visibleKeys = new Set();

    orders.forEach((order, index) => {
      const key = String(order.order_id);

      visibleKeys.add(key);

      const html = cardHTML(order);

      let card = existing.get(key);

      if (!card) {
        card = document.createElement("article");
        card.className = "fn-order-card";
        card.dataset.orderKey = key;
        card.innerHTML = html;
        card.dataset.renderHash = html;

        if (initialized) {
          card.classList.add("fn-new-order");

          card.addEventListener(
            "animationend",
            () => {
              card.classList.remove(
                "fn-new-order"
              );
            },
            { once: true }
          );
        }
      } else if (
        !exitingOrders.has(key) && !acceptingOrders.has(key) &&
        card.dataset.renderHash !== html
      ) {
        card.innerHTML = html;
        card.dataset.renderHash = html;
        if (openBillCard === card) {
          card.querySelector(".fn-order-bill-section")?.classList.add("is-open");
          card.querySelector("[data-bill-toggle]")?.setAttribute("aria-expanded", "true");
        }
      }

      if (exitingOrders.has(key)) return;

      const current = list.children[index];

      if (current !== card) {
        list.insertBefore(
          card,
          current || null
        );
      }
    });

    existing.forEach((card, key) => {
      if (!visibleKeys.has(key) && !acceptingOrders.has(key)) {
        removeCardSmoothly(card, key);
      }
    });

    initialized = true;
  }

  /*
    FETCH ORDERS SILENTLY
    NO BLINK
  */

  async function loadOrders(showLoader = false) {
    if (restaurantId === null) return;

    if (loading) {
      refreshQueued = true;
      return;
    }

    loading = true;

    const version = sessionVersion;
    const id = restaurantId;

    if (
      showLoader &&
      !initialized
    ) {
      message("Loading orders...");
    }

    try {
      const { data, error } = await db()
        .from("foodnati_orders")
        .select("*")
        .filter(
          "restaurant_details->>restaurant_id",
          "eq",
          String(id)
        )
        .order("created_at", {
          ascending: false
        })
        .limit(1000);

      if (version !== sessionVersion) return;

      if (error) throw error;

      const matched = (data || []).filter(order => {
        const details = json(
          order.restaurant_details,
          {}
        );

        return String(
          details.restaurant_id ?? ""
        ) === String(id);
      });

      const [types, profiles] = await Promise.all([
        fetchProductTypes(matched, id),
        fetchPartnerProfiles(matched)
      ]);

      if (version !== sessionVersion) return;

      allOrders = matched;
      productTypes = types;
      partnerProfiles = profiles;

      renderOrders();

    } catch (error) {
      if (version !== sessionVersion) return;

      console.error(
        "Order refresh failed:",
        error
      );

      if (
        !initialized &&
        !allOrders.length
      ) {
        message("Unable to load orders");
      }

    } finally {
      loading = false;

      if (refreshQueued) {
        refreshQueued = false;
        loadOrders(false);
      }
    }
  }

  /*
    SUPABASE REALTIME
  */

  function startRealtime() {
    if (realtimeChannel) {
      db().removeChannel(realtimeChannel);
    }

    realtimeChannel = db()
      .channel(
        "foodnati-orders-" +
        String(restaurantId)
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "foodnati_orders"
        },
        () => {
          loadOrders(false);
        }
      )
      .subscribe(status => {
        console.log(
          "Foodnati Realtime:",
          status
        );
      });
  }

  /*
    5 SECOND AUTO REFRESH
  */

  function startAutoRefresh() {
    if (refreshTimer) {
      clearInterval(refreshTimer);
    }

    refreshTimer = setInterval(() => {
      if (
        restaurantId !== null &&
        !document.hidden
      ) {
        loadOrders(false);
      }
    }, REFRESH_INTERVAL);
  }

  /*
    RESTAURANT LOGIN
  */

  async function openOrdersForRestaurant(mobile) {
    closeBill();
    sessionVersion++;

    const version = sessionVersion;

    restaurantId = null;
    allOrders = [];
    updateOrderCounts();
    productTypes = {};
    partnerProfiles = {};
    initialized = false;

    acceptingOrders.clear();
    exitingOrders.clear();

    if (refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }

    if (realtimeChannel) {
      db().removeChannel(realtimeChannel);
      realtimeChannel = null;
    }

    message("Loading orders...");

    try {
      const { data, error } = await db()
        .from("patnersfoodnati")
        .select("restaurant_id")
        .eq("mobile_number", mobile)
        .limit(1)
        .maybeSingle();

      if (version !== sessionVersion) return;

      if (error) throw error;

      if (
        !data ||
        data.restaurant_id == null
      ) {
        throw new Error(
          "Restaurant ID not found"
        );
      }

      restaurantId = data.restaurant_id;

      startRealtime();
      startAutoRefresh();

      await loadOrders(true);

    } catch (error) {
      if (version !== sessionVersion) return;

      console.error(error);
      message(
        "Unable to identify restaurant"
      );
    }
  }

  /*
    ACCEPT ORDER
    NO SPINNER

    Success:
    card slides smoothly to right.
  */

  async function acceptOrder(orderId, button) {
    if (restaurantId === null) return;

    const key = String(orderId);

    if (acceptingOrders.has(key)) return;

    const order = allOrders.find(
      item => String(item.order_id) === key
    );

    if (
      !order ||
      status(order) !== "pending" ||
      isCancelled(order)
    ) {
      return;
    }

    const version = sessionVersion;

    acceptingOrders.add(key);

    button.disabled = true;
    button.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i>';
    button.setAttribute("aria-busy", "true");
    button.setAttribute("aria-label", "Accepting order");

    try {
      const { data, error } = await db()
        .from("foodnati_orders")
        .update({
          restaurant_accept_status: "accepted"
        })
        .eq("order_id", orderId)
        .eq(
          "restaurant_accept_status",
          "pending"
        )
        // Don't accept an order that customer already cancelled.
        .or("order_status.is.null,order_status.not.in.(cancelled,canceled)")
        .filter(
          "restaurant_details->>restaurant_id",
          "eq",
          String(restaurantId)
        )
        .select(
          "order_id,restaurant_accept_status,order_status"
        );

      if (version !== sessionVersion) return;

      if (error) throw error;

      if (!data || data.length !== 1) {
        // Could be cancelled while restaurant was pressing Accept.
        await loadOrders(false);
        throw new Error("Order is no longer pending or was cancelled");
      }

      // Show success only after the database confirms acceptance.
      const successButton = container.querySelector(
        `.fn-order-card[data-order-key="${CSS.escape(key)}"] [data-accept-order]`
      );
      if (successButton) {
        successButton.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i>';
        successButton.removeAttribute("aria-busy");
        successButton.setAttribute("aria-label", "Order accepted");
        successButton.classList.add("fn-accept-success");
        await new Promise(resolve => setTimeout(resolve, 450));
      }
      if (version !== sessionVersion) return;
      // Update local status immediately.
      order.restaurant_accept_status = "accepted";
      order.order_status = data[0].order_status;

      acceptingOrders.delete(key);
      // Render removes accepted card
      // with right-slide animation.
      renderOrders();

      // Sync latest database orders.
      loadOrders(false);

    } catch (error) {
      if (version !== sessionVersion) return;

      console.error(
        "Accept order failed:",
        error
      );

      const card = container.querySelector(
        `.fn-order-card[data-order-key="${CSS.escape(key)}"]`
      );

      const currentButton = card?.querySelector(
        "[data-accept-order]"
      );

      if (currentButton) {
        currentButton.disabled = false;
        currentButton.textContent = "Accept Order";
        currentButton.removeAttribute("aria-busy");
        currentButton.removeAttribute("aria-label");
      }

      alert(
        "Unable to accept order. Please try again."
      );

    } finally {
      acceptingOrders.delete(key);
      if (version === sessionVersion) renderOrders();
    }
  }


  container.addEventListener("click", event => {
    const button = event.target.closest("[data-pos-order]");
    if (!button || button.disabled) return;
    const order = allOrders.find(o => String(o.order_id) === button.dataset.posOrder);
    if (!order || !window.foodnatiPOS) return;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem("foodnati_partner_session") || "{}") || {}; } catch (_) {}
    window.foodnatiPOS.print(button, order, {restaurant_id: restaurantId, mobile_number: saved.mobile_number || localStorage.getItem("foodnati_mobile"), restaurant_name: saved.restaurant_name});
  });

  // Instagram-style circular partner photo: tap outside the circle to close.
  // No close X and no automatic five-second timeout.
  const partnerPhotoViewer = document.createElement("div");
  partnerPhotoViewer.className = "fn-partner-photo-viewer";
  partnerPhotoViewer.setAttribute("role", "dialog");
  partnerPhotoViewer.setAttribute("aria-label", "Delivery partner profile photo");
  partnerPhotoViewer.setAttribute("aria-hidden", "true");
  partnerPhotoViewer.innerHTML = '<div class="fn-partner-photo-viewer-circle"></div>';
  document.body.appendChild(partnerPhotoViewer);

  function showPartnerPhoto(trigger) {
    const photoUrl = trigger.dataset.photoUrl || "";
    const name = trigger.dataset.partnerName || "Delivery Partner";
    const circle = partnerPhotoViewer.querySelector(".fn-partner-photo-viewer-circle");
    circle.replaceChildren();
    if (/^https?:\/\//i.test(photoUrl)) {
      const img = document.createElement("img");
      img.src = photoUrl;
      img.alt = name + " profile photo";
      img.onerror = () => {
        circle.replaceChildren();
        const initial = document.createElement("span");
        initial.className = "fn-partner-photo-viewer-initial";
        initial.textContent = name.charAt(0).toUpperCase() || "P";
        circle.appendChild(initial);
      };
      circle.appendChild(img);
    } else {
      const initial = document.createElement("span");
      initial.className = "fn-partner-photo-viewer-initial";
      initial.textContent = name.charAt(0).toUpperCase() || "P";
      circle.appendChild(initial);
    }
    partnerPhotoViewer.classList.add("is-open");
    partnerPhotoViewer.setAttribute("aria-hidden", "false");
  }

  partnerPhotoViewer.addEventListener("click", event => {
    if (event.target !== partnerPhotoViewer) return;
    partnerPhotoViewer.classList.remove("is-open");
    partnerPhotoViewer.setAttribute("aria-hidden", "true");
  });

  container.addEventListener("click", event => {
    const trigger = event.target.closest("[data-partner-photo]");
    if (trigger) showPartnerPhoto(trigger);
  });

  /*
    ACCEPT BUTTON CLICK
  */

  container.addEventListener(
    "click",
    event => {
      const button = event.target.closest(
        "[data-accept-order]"
      );

      if (
        !button ||
        button.disabled
      ) {
        return;
      }

      acceptOrder(
        button.dataset.acceptOrder,
        button
      );
    }
  );

  /*
    DASHBOARD FILTER EVENT
  */

  window.addEventListener(
    "foodnatiOrderFilterChanged",
    event => {
      activeFilter =
        event.detail?.filter || "all";

      initialized = false;
      renderOrders();
    }
  );

  /*
    RESTAURANT OPEN EVENT
  */

  window.addEventListener(
    "foodnatiRestaurantOpened",
    event => {
      const mobile =
        event.detail?.mobile_number;

      if (!mobile) return;

      openOrdersForRestaurant(mobile);
    }
  );

  /*
    REFRESH WHEN APP RETURNS
  */

  document.addEventListener(
    "visibilitychange",
    () => {
      if (
        !document.hidden &&
        restaurantId !== null
      ) {
        loadOrders(false);
      }
    }
  );

  window.addEventListener(
    "online",
    () => {
      if (restaurantId !== null) {
        loadOrders(false);
      }
    }
  );

})();
