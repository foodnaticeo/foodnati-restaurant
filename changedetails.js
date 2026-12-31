
(function () {
  "use strict";

  const TABLE_NAME = "patnersfoodnati";

  const SELECT_COLUMNS =
    "restaurant_address, restaurant_name, owner_name, delivery_time, cuisines, fssai_number, restaurant_location, restaurant_latitude, restaurant_longitude";

  const FIELDS = [
    { key: "restaurant_name", label: "Restaurant Name", placeholder: "Enter restaurant name", type: "text" },
    { key: "owner_name", label: "Owner Name", placeholder: "Enter owner name", type: "text" },
    { key: "delivery_time", label: "Delivery Time", placeholder: "Example: 20-25 mins", type: "text" },
    { key: "cuisines", label: "Cuisines", placeholder: "Example: South Indian, Biryani", type: "text" },
    { key: "fssai_number", label: "FSSAI Number", placeholder: "Enter FSSAI number", type: "text" },
    { key: "restaurant_address", label: "Restaurant Address", placeholder: "Enter restaurant address (maximum 20 words)", type: "textarea" }
  ];

  function initChangeDetails() {
    const menu = document.getElementById("fnChangeDetailsMenu");

    if (!menu || document.getElementById("fnChangeDetailsPage")) {
      return;
    }

    const style = document.createElement("style");
    style.id = "fnChangeDetailsStyles";

    style.textContent = `
      #fnChangeDetailsPage {
        position: fixed;
        inset: 0;
        z-index: 100001;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        display: none;
        flex-direction: column;
        overflow: hidden;
        background: #ffffff;
        color: #252525;
        font-family: 'Poppins', sans-serif;
        box-sizing: border-box;
      }

      #fnChangeDetailsPage *,
      #fnChangeDetailsPage *::before,
      #fnChangeDetailsPage *::after {
        box-sizing: border-box;
      }

      #fnChangeDetailsPage.fn-change-active {
        display: flex;
      }

      /* TOP NAVBAR */

      .fn-change-header {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        gap: 17px;
        width: 100%;
        padding: 16px 20px;
        padding-top: calc(16px + env(safe-area-inset-top, 0px));
        background: #ffffff;
        border-bottom: 1px solid #eeeeee;
        z-index: 3;
      }

      .fn-change-back {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 30px;
        padding: 0;
        border: none;
        background: transparent;
        color: #333333;
        font-size: 18px;
        cursor: pointer;
      }

      .fn-change-heading {
        margin: 0;
        color: #222222;
        font-size: 16px;
        font-weight: 600;
      }

      /* STICKY NOTE */

      .fn-change-note {
        flex-shrink: 0;
        display: flex;
        align-items: flex-start;
        gap: 10px;
        width: 100%;
        padding: 12px 18px;
        background: #fff8e8;
        border-bottom: 1px solid #f4e8c8;
        z-index: 2;
      }

      .fn-change-note-icon {
        flex-shrink: 0;
        color: #b7791f;
        font-size: 15px;
        margin-top: 2px;
      }

      .fn-change-note-text {
        margin: 0;
        color: #805a1e;
        font-size: 11px;
        font-weight: 400;
        line-height: 1.7;
      }

      .fn-change-note-text strong {
        font-weight: 600;
      }

      /* SCROLLABLE BODY */

      .fn-change-body {
        flex: 1;
        min-height: 0;
        overflow-y: auto !important;
        overflow-x: hidden;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior-y: contain;
        touch-action: pan-y;
        padding: 20px 16px 40px;
      }

      .fn-change-container {
        width: 100%;
        max-width: 680px;
        margin: 0 auto;
      }

      /* DETAIL CARDS */

      .fn-change-card {
        padding: 17px 16px;
        margin-bottom: 13px;
        border: 1px solid #ededed;
        border-radius: 12px;
        background: #ffffff;
      }

      .fn-change-card-top {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 12px;
      }

      .fn-change-card-info {
        flex: 1;
        min-width: 0;
      }

      .fn-change-label {
        margin-bottom: 8px;
        font-size: 12px;
        font-weight: 600;
        color: #777777;
      }

      .fn-change-value {
        font-size: 14px;
        font-weight: 500;
        line-height: 1.7;
        color: #282828;
        overflow-wrap: anywhere;
        white-space: pre-wrap;
      }

      .fn-change-value.fn-empty {
        color: #aaaaaa;
      }

      /* CHANGE BUTTON */

      .fn-change-edit-btn {
        flex-shrink: 0;
        padding: 7px 13px;
        border: 1px solid #f5c8d8;
        border-radius: 7px;
        background: #fff4f8;
        color: #d81b60;
        font-family: inherit;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }

      /* EDIT MODE */

      .fn-change-edit-area {
        display: none;
        margin-top: 15px;
      }

      .fn-change-card.fn-editing .fn-change-edit-area {
        display: block;
      }

      .fn-change-card.fn-editing .fn-change-value,
      .fn-change-card.fn-editing .fn-change-edit-btn {
        display: none;
      }

      .fn-change-input {
        display: block;
        width: 100%;
        min-height: 44px;
        padding: 11px 12px;
        border: 1px solid #dedede;
        border-radius: 8px;
        outline: none;
        background: #ffffff;
        color: #222222;
        font-family: inherit;
        font-size: 13px;
        font-weight: 500;
      }

      textarea.fn-change-input {
        min-height: 100px;
        resize: vertical;
        line-height: 1.7;
      }

      .fn-change-input:focus {
        border-color: #e91e63;
      }

      .fn-change-word-count {
        margin-top: 7px;
        text-align: right;
        color: #888888;
        font-size: 11px;
      }

      .fn-change-word-count.fn-limit {
        color: #d32f2f;
      }

      /* SAVE AND CANCEL */

      .fn-change-actions {
        display: flex;
        gap: 10px;
        margin-top: 12px;
      }

      .fn-change-save,
      .fn-change-cancel {
        flex: 1;
        min-height: 40px;
        border-radius: 8px;
        font-family: inherit;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }

      .fn-change-save {
        border: 1px solid #e91e63;
        background: #e91e63;
        color: #ffffff;
      }

      .fn-change-cancel {
        border: 1px solid #e5e5e5;
        background: #ffffff;
        color: #555555;
      }

      .fn-change-save:disabled,
      .fn-change-cancel:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }

      /* MESSAGES */

      .fn-change-error {
        margin-top: 9px;
        color: #d32f2f;
        font-size: 11px;
        line-height: 1.6;
      }

      .fn-change-loading {
        padding: 30px 12px;
        text-align: center;
        color: #777777;
        font-size: 13px;
      }

      .fn-change-status {
        margin: 0 0 15px;
        font-size: 12px;
        line-height: 1.7;
        color: #d32f2f;
      }

      .fn-change-status:empty {
        display: none;
      }

      /* Additional location UI; original card design remains unchanged */
      .fn-address-note, .fn-location-note {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        margin-top: 12px;
        color: #777;
        font-size: 11px;
        line-height: 1.7;
      }
      .fn-address-note i, .fn-location-note i { margin-top: 3px; flex-shrink: 0; }
      .fn-location-section { margin: 18px 0 10px; }
      .fn-location-heading {
        font-size: 14px;
        font-weight: 600;
        color: #282828;
        margin: 0 0 12px;
      }
      .fn-location-card {
        border: 1px solid #ededed;
        border-radius: 12px;
        padding: 17px 16px;
        background: #fff;
      }
      .fn-location-label { font-size: 12px; font-weight: 600; color: #777; margin-bottom: 8px; }
      .fn-location-value { font-size: 14px; font-weight: 500; line-height: 1.7; overflow-wrap: anywhere; }
      .fn-location-map-btn {
        margin-top: 14px;
        padding: 11px 14px;
        width: 100%;
        border: 1px solid #f5c8d8;
        border-radius: 8px;
        background: #fff4f8;
        color: #d81b60;
        font: 600 12px 'Poppins', sans-serif;
        cursor: pointer;
      }
      #fnChangeMapPage {
        position: fixed;
        inset: 0;
        z-index: 100002;
        display: none;
        flex-direction: column;
        height: 100vh;
        height: 100dvh;
        background: white;
        font-family: 'Poppins', sans-serif;
      }
      #fnChangeMapPage.fn-map-active { display: flex; }
      #fnChangeMapPage * { box-sizing: border-box; }
      .fn-map-header {
        flex-shrink: 0;
        display: flex;
        align-items: center;
        gap: 17px;
        padding: 16px 20px;
        padding-top: calc(16px + env(safe-area-inset-top, 0px));
        border-bottom: 1px solid #eee;
        background: #fff;
      }
      .fn-map-back { width: 28px; height: 30px; border: 0; background: none; font-size: 18px; color: #333; }
      .fn-map-title { font-size: 16px; font-weight: 600; color: #222; margin: 0; }
      .fn-map-area { position: relative; flex: 1; min-height: 0; }
      #fnRestaurantGoogleMap { width: 100%; height: 100%; }
      .fn-map-hint {
        position: absolute; left: 50%; top: 14px; transform: translateX(-50%);
        background: #fff; padding: 10px 14px; border-radius: 22px;
        box-shadow: 0 3px 14px #0002; font-size: 11px; text-align: center;
        max-width: calc(100% - 28px); width: max-content; pointer-events: none;
      }
      .fn-map-footer {
        flex-shrink: 0; padding: 16px;
        padding-bottom: calc(16px + env(safe-area-inset-bottom, 0px));
        border-top: 1px solid #eee; background: #fff;
      }
      .fn-map-selected-label { font-size: 11px; color: #888; margin-bottom: 5px; }
      .fn-map-selected-address { font-size: 12px; min-height: 35px; line-height: 1.6; margin-bottom: 12px; overflow-wrap: anywhere; }
      .fn-map-confirm {
        width: 100%; min-height: 48px; border: none; border-radius: 10px;
        background: #e91e63; color: #fff; font: 600 14px 'Poppins', sans-serif;
      }
      .fn-map-confirm:disabled { opacity: .6; }
      .fn-map-error { color: #d32f2f; font-size: 11px; margin-top: 8px; }
      /* MAP SEARCH BAR - isolated styling, no changes to existing cards */
      .fn-map-search {
        position: absolute;
        z-index: 5;
        top: 15px;
        left: 14px;
        right: 14px;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 6px 7px 6px 13px;
        border-radius: 11px;
        background: #fff;
        box-shadow: 0 3px 16px rgba(0,0,0,.16);
      }
      .fn-map-search-input {
        flex: 1;
        width: 0;
        min-width: 0;
        border: 0;
        outline: 0;
        background: transparent;
        font: 400 13px 'Poppins', sans-serif;
        color: #222;
      }
      .fn-map-search-btn {
        flex-shrink: 0;
        border: 0;
        border-radius: 8px;
        padding: 10px 13px;
        background: #e91e63;
        color: #fff;
        font: 600 12px 'Poppins', sans-serif;
        cursor: pointer;
      }
      .fn-map-search-msg {
        position: absolute;
        top: 75px;
        left: 14px;
        right: 14px;
        z-index: 5;
        padding: 8px 11px;
        border-radius: 8px;
        background: #fff;
        color: #c62828;
        font-size: 11px;
        box-shadow: 0 2px 10px #0002;
        display: none;
      }
      .fn-map-search-msg:not(:empty) { display: block; }
      #fnChangeMapPage .fn-map-hint { top: 80px; }
      .fn-map-pin-center{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none;z-index:3}
      .fn-map-pin-center i{position:absolute;bottom:0;left:0;transform:translateX(-50%);font-size:46px;color:#e91e63;filter:drop-shadow(0 3px 3px #0003)}
      .fn-map-wave{position:absolute;width:76px;height:76px;left:-38px;top:-38px;border:2px solid #e91e63;border-radius:50%;animation:fnMapWave 2s infinite ease-out;background:#e91e6310}
      .fn-map-wave:nth-child(2){animation-delay:-1s}
      @keyframes fnMapWave{0%{transform:scale(.15);opacity:.8}100%{transform:scale(1);opacity:0}}
      .fn-map-footer{border-radius:20px 20px 0 0;box-shadow:0 -4px 20px #0001;z-index:6}
      .fn-map-location-row{display:flex;align-items:flex-start;gap:12px}.fn-map-location-row>i{background:#fff0f5;color:#e91e63;padding:10px;border-radius:9px;font-size:19px}.fn-map-location-row>div{flex:1;min-width:0}
      .fn-map-selected-label{font-weight:600;color:#333}.fn-map-selected-address.is-loading{font-size:0}.fn-map-selected-address.is-loading:before,.fn-map-selected-address.is-loading:after{content:'';display:block;height:10px;margin:5px 0;border-radius:4px;background:linear-gradient(90deg,#eee 25%,#fafafa 50%,#eee 75%);background-size:200% 100%;animation:fnMapShimmer 1.2s linear infinite}.fn-map-selected-address.is-loading:after{width:70%}@keyframes fnMapShimmer{to{background-position:-200% 0}}
      .fn-map-zoom-hint{display:flex;align-items:center;gap:10px;padding:6px 10px;background:#fcebed;color:#df4667;border-radius:10px;font:500 11px Poppins,sans-serif}.fn-map-zoom-hint span{flex:1}.fn-map-mini{position:relative;width:42px;height:42px;border-radius:50%;overflow:hidden;flex:none;border:1px solid #ddd}.fn-map-mini svg{width:100%;height:100%;animation:fnMiniZoom 2s ease-in-out infinite alternate}.fn-map-mini i{position:absolute;left:50%;top:50%;transform:translate(-50%,-65%);color:#e91e63;font-size:17px}@keyframes fnMiniZoom{to{transform:scale(1.8)}}
      .fn-map-zoom-hint[hidden],.fn-map-confirm[hidden]{display:none!important}
      @media(prefers-reduced-motion:reduce){.fn-map-wave,.fn-map-mini svg,.fn-map-selected-address.is-loading:before,.fn-map-selected-address.is-loading:after{animation:none}}

    `;

    document.head.appendChild(style);

    /* CREATE PAGE */

    const page = document.createElement("section");
    page.id = "fnChangeDetailsPage";

    page.innerHTML = `
      <header class="fn-change-header">
        <button
          type="button"
          class="fn-change-back"
          id="fnChangeDetailsBack"
          aria-label="Go back"
        >
          <i class="fa-solid fa-arrow-left"></i>
        </button>

        <h2 class="fn-change-heading">
          Change Details
        </h2>
      </header>

      <!-- FIXED NOTE -->
      <div class="fn-change-note" role="note">
        <i class="fa-solid fa-circle-info fn-change-note-icon"></i>

        <p class="fn-change-note-text">
          <strong>Note:</strong>
          Any changes you make to your restaurant details
          will automatically be updated in the Foodnati app.
          Please review your changes carefully before saving.
        </p>
      </div>

      <!-- SCROLLABLE DETAILS -->
      <main class="fn-change-body">
        <div class="fn-change-container">

          <div
            id="fnChangeStatus"
            class="fn-change-status"
            role="status"
            aria-live="polite"
          ></div>

          <div id="fnChangeFields">
            <div class="fn-change-loading">
              Loading restaurant details...
            </div>
          </div>

        </div>
      </main>
    `;

    document.body.appendChild(page);

    const mapPage = document.createElement("section");
    mapPage.id = "fnChangeMapPage";
    mapPage.innerHTML = `
      <header class="fn-map-header">
        <button type="button" class="fn-map-back" id="fnChangeMapBack" aria-label="Go back">
          <i class="fa-solid fa-arrow-left"></i>
        </button>
        <h2 class="fn-map-title">Select Your Address</h2>
      </header>
      <div class="fn-map-area">
        <div id="fnRestaurantGoogleMap"></div>
        <form class="fn-map-search" id="fnMapSearchForm" role="search">
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
          <input class="fn-map-search-input" id="fnMapSearchInput"
                 type="search" placeholder="Search area, address or landmark"
                 aria-label="Search map location" autocomplete="off" />
          <button class="fn-map-search-btn" type="submit" id="fnMapSearchButton">Search</button>
        </form>
        <div class="fn-map-search-msg" id="fnMapSearchMessage" role="status"></div>
        <div class="fn-map-pin-center" aria-hidden="true"><span class="fn-map-wave"></span><span class="fn-map-wave"></span><i class="fa-solid fa-location-dot"></i></div>
      </div>
      <div class="fn-map-footer">
        <div class="fn-map-location-row"><i class="fa-solid fa-location-dot" aria-hidden="true"></i><div><div class="fn-map-selected-label">Delivery Location</div><div class="fn-map-selected-address" id="fnMapSelectedAddress">Loading map...</div></div></div>
        <div class="fn-map-zoom-hint" id="fnMapZoomHint"><span>Zoom in to place the pin at exact delivery location</span><div class="fn-map-mini" aria-hidden="true"><svg viewBox="0 0 60 60"><rect width="60" height="60" fill="#eae7dc"/><path d="M48 0H60V60H48Z" fill="#abd6ed"/><path d="M4 4H16V18H4ZM28 39H40V54H28Z" fill="#b9dba8"/><path d="M20 0V60M0 21H60M0 42H48M39 0V35" stroke="white" stroke-width="3"/></svg><i class="fa-solid fa-location-dot"></i></div></div>
        <button type="button" class="fn-map-confirm" id="fnMapConfirmAddress">Confirm Address</button>
        <div class="fn-map-error" id="fnMapError" role="status"></div>
      </div>`;
    document.body.appendChild(mapPage);

    const fieldsContainer = document.getElementById("fnChangeFields");
    const statusElement = document.getElementById("fnChangeStatus");

    let restaurant = null;
    let restaurantMobile = "";
    let requestVersion = 0;
    let saving = false;
    let map = null, marker = null, geocoder = null;
    let selectedPosition = null, selectedAddress = "";
    let mapOpeningVersion = 0, geocodeVersion = 0, mapSaving = false;
    const mapAddress = document.getElementById("fnMapSelectedAddress");
    const mapError = document.getElementById("fnMapError");
    const mapConfirm = document.getElementById("fnMapConfirmAddress");
    const mapSearchForm = document.getElementById("fnMapSearchForm");
    const mapSearchInput = document.getElementById("fnMapSearchInput");
    const mapSearchButton = document.getElementById("fnMapSearchButton");
    const mapSearchMessage = document.getElementById("fnMapSearchMessage");
    let mapSearchVersion = 0;
    let mapSettled = false;
    const zoomHint = document.getElementById("fnMapZoomHint");
    function updateMapConfirm() {
      const closeEnough = !!map && map.getZoom() >= 19;
      zoomHint.hidden = closeEnough;
      mapConfirm.hidden = !closeEnough;
      mapConfirm.disabled = !closeEnough || !mapSettled || !selectedAddress || mapSaving;
    }
    function addressLoading(on) { mapAddress.classList.toggle("is-loading", on); }


    function getSupabase() {
      return window.foodnatiSupabase || null;
    }

    function getMobile() {
      const input = document.getElementById("fnRestaurantMobile");

      const candidates = [
        localStorage.getItem("foodnati_mobile"),
        input ? input.value : "",
        input ? input.textContent : ""
      ];

      for (const candidate of candidates) {
        const digits = String(candidate || "").replace(/\D/g, "");

        if (digits.length === 10) {
          return digits;
        }

        if (digits.length === 12 && digits.startsWith("91")) {
          return digits.slice(2);
        }
      }

      return "";
    }

    function escapeHTML(value) {
      return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function displayValue(value) {
      if (Array.isArray(value)) {
        return value.join(", ");
      }

      if (value === null || value === undefined || value === "") {
        return "";
      }

      return String(value);
    }

    function countWords(value) {
      const text = String(value || "").trim();

      if (!text) return 0;

      return text.split(/\s+/).length;
    }

    function limitWords(value, maximum) {
      const text = String(value || "");

      const words = text.trim().split(/\s+/).filter(Boolean);

      if (words.length <= maximum) return text;

      return words.slice(0, maximum).join(" ");
    }

    function showStatus(message) {
      statusElement.textContent = message || "";
    }

    /* DISPLAY CURRENT DATABASE VALUES */

    function renderFields() {
      if (!restaurant) return;

      fieldsContainer.innerHTML = FIELDS.map(field => {
        const value = displayValue(restaurant[field.key]);
        const isEmpty = !value.trim();

        const inputHTML = field.type === "textarea"
          ? `
            <textarea
              class="fn-change-input"
              placeholder="${escapeHTML(field.placeholder)}"
              rows="3"
            ></textarea>

            <div class="fn-change-word-count">
              0 / 20 words
            </div>
          `
          : `
            <input
              class="fn-change-input"
              type="text"
              placeholder="${escapeHTML(field.placeholder)}"
              autocomplete="off"
            >
          `;

        return `
          <div class="fn-change-card"
               data-field="${field.key}">

            <div class="fn-change-card-top">
              <div class="fn-change-card-info">

                <div class="fn-change-label">
                  ${escapeHTML(field.label)}
                </div>

                <div class="fn-change-value ${isEmpty ? "fn-empty" : ""}">
                  ${isEmpty ? "Not provided" : escapeHTML(value)}
                </div>

              </div>

              <button
                type="button"
                class="fn-change-edit-btn"
                data-action="edit"
              >
                Change
              </button>
            </div>

            <div class="fn-change-edit-area">

              ${inputHTML}

              <div class="fn-change-actions">

                <button
                  type="button"
                  class="fn-change-cancel"
                  data-action="cancel"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  class="fn-change-save"
                  data-action="save"
                >
                  Save
                </button>

              </div>

              <div
                class="fn-change-error"
                aria-live="polite"
              ></div>

            </div>
            ${field.key === "restaurant_address" ? `
              <div class="fn-address-note">
                <i class="fa-solid fa-circle-info"></i>
                <span>This address is only for display in the Foodnati customer app.</span>
              </div>` : ""}
          </div>
        `;
      }).join("") + renderLocationSection();
    }

    function renderLocationSection() {
      const lat = Number(restaurant.restaurant_latitude);
      const lng = Number(restaurant.restaurant_longitude);
      const valid = restaurant.restaurant_latitude != null &&
        restaurant.restaurant_longitude != null &&
        Number.isFinite(lat) && Number.isFinite(lng) &&
        Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
      const name = displayValue(restaurant.restaurant_location).trim();
      const shown = name || (valid ? `${lat.toFixed(6)}, ${lng.toFixed(6)}` : "Location not added yet");
      return `
        <section class="fn-location-section">
          <h3 class="fn-location-heading">Exact Location of Business</h3>
          <div class="fn-location-card">
            <div class="fn-location-label">Current Business Location</div>
            <div class="fn-location-value">${escapeHTML(shown)}</div>
            <button type="button" class="fn-location-map-btn" data-action="map">
              <i class="fa-solid fa-map-location-dot"></i> Add from Map
            </button>
            <div class="fn-location-note">
              <i class="fa-solid fa-circle-info"></i>
              <span>This location is used to calculate delivery fees and will be verified by the Foodnati team.</span>
            </div>
          </div>
        </section>`;
    }

    /* LOAD RESTAURANT FROM SUPABASE */

    async function loadRestaurant() {
      const version = ++requestVersion;

      restaurant = null;
      saving = false;

      fieldsContainer.innerHTML = `
        <div class="fn-change-loading">
          Loading restaurant details...
        </div>
      `;

      showStatus("");

      const supabase = getSupabase();
      restaurantMobile = getMobile();

      if (!supabase) {
        showStatus("Supabase connection unavailable. Please try again.");
        fieldsContainer.innerHTML = "";
        return;
      }

      if (!restaurantMobile) {
        showStatus("Restaurant login session not found. Please log in again.");
        fieldsContainer.innerHTML = "";
        return;
      }

      try {
        const { data, error } = await supabase
          .from(TABLE_NAME)
          .select(SELECT_COLUMNS)
          .eq("mobile_number", restaurantMobile)
          .limit(1)
          .maybeSingle();

        if (version !== requestVersion) return;

        if (error) throw error;

        if (!data) {
          showStatus("Restaurant details not found.");
          fieldsContainer.innerHTML = "";
          return;
        }

        restaurant = data;
        renderFields();

      } catch (error) {
        if (version !== requestVersion) return;

        console.error("Change Details load error:", error);
        showStatus("Unable to load restaurant details. Please try again.");
        fieldsContainer.innerHTML = "";
      }
    }

    /* CHANGE BUTTON */

    function startEditing(card) {
      if (saving || !restaurant) return;

      fieldsContainer
        .querySelectorAll(".fn-change-card.fn-editing")
        .forEach(other => {
          other.classList.remove("fn-editing");

          const oldInput = other.querySelector(".fn-change-input");
          const oldError = other.querySelector(".fn-change-error");

          if (oldInput) oldInput.value = "";
          if (oldError) oldError.textContent = "";
        });

      const input = card.querySelector(".fn-change-input");
      const error = card.querySelector(".fn-change-error");
      const counter = card.querySelector(".fn-change-word-count");

      input.value = "";
      error.textContent = "";

      if (counter) {
        counter.textContent = "0 / 20 words";
        counter.classList.remove("fn-limit");
      }

      card.classList.add("fn-editing");
      input.focus();
    }

    /* CANCEL BUTTON */

    function cancelEditing(card) {
      if (saving) return;

      const input = card.querySelector(".fn-change-input");
      const error = card.querySelector(".fn-change-error");
      const counter = card.querySelector(".fn-change-word-count");

      input.value = "";
      error.textContent = "";

      if (counter) {
        counter.textContent = "0 / 20 words";
        counter.classList.remove("fn-limit");
      }

      card.classList.remove("fn-editing");
    }

    /* ADDRESS WORD LIMIT */

    fieldsContainer.addEventListener("input", function (event) {
      const input = event.target.closest(".fn-change-input");

      if (!input) return;

      const card = input.closest(".fn-change-card");

      if (!card || card.dataset.field !== "restaurant_address") {
        return;
      }

      const counter = card.querySelector(".fn-change-word-count");

      if (countWords(input.value) > 20) {
        input.value = limitWords(input.value, 20);
      }

      const total = countWords(input.value);

      counter.textContent = `${total} / 20 words`;
      counter.classList.toggle("fn-limit", total >= 20);
    });

    /* FIELD VALIDATION */

    function validateField(key, value) {
      if (!value.trim()) {
        return "Please enter a value.";
      }

      if (key === "restaurant_address" && countWords(value) > 20) {
        return "Restaurant address must not exceed 20 words.";
      }

      if (key === "restaurant_name" && value.length > 150) {
        return "Restaurant name is too long.";
      }

      if (key === "owner_name" && value.length > 100) {
        return "Owner name is too long.";
      }

      if (key === "delivery_time" && value.length > 50) {
        return "Please enter a shorter delivery time.";
      }

      if (key === "cuisines" && value.length > 250) {
        return "Cuisines text is too long.";
      }

      if (key === "fssai_number" && !/^\d{14}$/.test(value)) {
        return "Please enter a valid 14-digit FSSAI number.";
      }

      return "";
    }

    /* SAVE TO SUPABASE */

    async function saveField(card) {
      if (saving || !restaurant) return;

      const key = card.dataset.field;
      const input = card.querySelector(".fn-change-input");
      const errorElement = card.querySelector(".fn-change-error");
      const saveButton = card.querySelector(".fn-change-save");
      const cancelButton = card.querySelector(".fn-change-cancel");

      const value = input.value.trim();
      const validationError = validateField(key, value);

      errorElement.textContent = validationError;

      if (validationError) return;

      const supabase = getSupabase();

      if (!supabase || !restaurantMobile) {
        errorElement.textContent = "Connection unavailable.";
        return;
      }

      saving = true;
      saveButton.disabled = true;
      cancelButton.disabled = true;
      saveButton.textContent = "Saving...";

      try {
        const updateValue = {
          [key]: key === "cuisines" &&
            Array.isArray(restaurant.cuisines)
              ? value.split(",").map(item => item.trim()).filter(Boolean)
              : value
        };

        const { data, error } = await supabase
          .from(TABLE_NAME)
          .update(updateValue)
          .eq("mobile_number", restaurantMobile)
          .select(SELECT_COLUMNS)
          .limit(1)
          .maybeSingle();

        if (error) throw error;

        if (!data) {
          throw new Error("No restaurant row was updated.");
        }

        restaurant = data;
        renderFields();
        showStatus("");

      } catch (error) {
        console.error("Change Details save error:", error);

        errorElement.textContent =
          "Unable to save changes. Please try again.";

      } finally {
        saving = false;

        if (saveButton.isConnected) {
          saveButton.disabled = false;
          cancelButton.disabled = false;
          saveButton.textContent = "Save";
        }
      }
    }

    /* GOOGLE MAPS - exact business location */
    function storedPosition() {
      if (!restaurant) return null;
      const lat = restaurant.restaurant_latitude;
      const lng = restaurant.restaurant_longitude;
      if (lat == null || lng == null || lat === "" || lng === "") return null;
      const a = Number(lat), b = Number(lng);
      if (!Number.isFinite(a) || !Number.isFinite(b) ||
          Math.abs(a) > 90 || Math.abs(b) > 180) return null;
      return { lat: a, lng: b };
    }

    async function waitForMaps() {
      for (let i = 0; i < 80; i++) {
        if (window.google?.maps?.Map && window.google?.maps?.Geocoder) return;
        await new Promise(resolve => setTimeout(resolve, 150));
      }
      throw new Error("Google Maps is not available");
    }

    function getDevicePosition() {
      return new Promise((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error("GPS unavailable"));
        navigator.geolocation.getCurrentPosition(
          p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
          reject,
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
        );
      });
    }

    function selectPosition(pos) {
      selectedPosition = { lat: pos.lat, lng: pos.lng };
      selectedAddress = "";
      mapError.textContent = "";
      mapAddress.textContent = "Finding address...";
      addressLoading(true);
      updateMapConfirm();
      if (marker) marker.setPosition(selectedPosition);
      const version = ++geocodeVersion;
      geocoder.geocode({ location: selectedPosition }, (results, status) => {
        if (version !== geocodeVersion) return;
        selectedAddress = status === "OK" && results?.[0]?.formatted_address
          ? results[0].formatted_address
          : `${pos.lat.toFixed(6)}, ${pos.lng.toFixed(6)}`;
        mapAddress.textContent = selectedAddress;
        addressLoading(false);
        updateMapConfirm();
      });
    }

    function makeMarker(pos) { if (map) map.panTo(pos); }

    /* Search by place, street, landmark or address using existing Google Geocoder.
       No extra Google Maps API script or Places library is required. */
    function searchMapLocation(event) {
      if (event) event.preventDefault();
      const query = mapSearchInput.value.trim();
      if (!query) {
        mapSearchMessage.textContent = "Enter a location to search.";
        mapSearchInput.focus();
        return;
      }
      if (!map || !geocoder) {
        mapSearchMessage.textContent = "Please wait for the map to load.";
        return;
      }
      const version = ++mapSearchVersion;
      mapSearchMessage.textContent = "";
      mapSearchButton.disabled = true;
      mapSearchButton.textContent = "Searching...";
      mapSearchInput.blur();
      geocoder.geocode({ address: query }, (results, status) => {
        if (version !== mapSearchVersion) return;
        mapSearchButton.disabled = false;
        mapSearchButton.textContent = "Search";
        if (!mapPage.classList.contains("fn-map-active")) return;
        if (status !== "OK" || !results || !results.length || !results[0].geometry) {
          mapSearchMessage.textContent = "Location not found. Try a more specific address.";
          return;
        }
        const result = results[0];
        const point = result.geometry.location;
        const pos = { lat: point.lat(), lng: point.lng() };
        map.setCenter(pos);
        if (result.geometry.viewport) map.fitBounds(result.geometry.viewport);
        else map.setZoom(17);
        makeMarker(pos);
      });
    }

    mapSearchForm.addEventListener("submit", searchMapLocation);
    mapSearchInput.addEventListener("input", () => {
      mapSearchMessage.textContent = "";
    });

    async function openMap() {
      if (!restaurant || saving || mapSaving) return;
      const version = ++mapOpeningVersion;
      mapPage.classList.add("fn-map-active");
      mapSearchInput.value = "";
      mapSearchMessage.textContent = "";
      mapAddress.textContent = "Loading map...";
      mapSettled = false;
      addressLoading(true);
      updateMapConfirm();
      mapError.textContent = "";
      mapConfirm.disabled = true;
      try {
        await waitForMaps();
        let pos = storedPosition();
        if (!pos) {
          try { pos = await getDevicePosition(); }
          catch (_) { /* user may choose manually */ }
        }
        if (version !== mapOpeningVersion || !mapPage.classList.contains("fn-map-active")) return;
        if (!map) {
          map = new google.maps.Map(document.getElementById("fnRestaurantGoogleMap"), {
            center: pos || { lat: 20.5937, lng: 78.9629 },
            zoom: pos ? 17 : 5,
            mapTypeControl: false, streetViewControl: false,
            fullscreenControl: false, clickableIcons: false, zoomControl: true,
            gestureHandling: "greedy"
          });
          geocoder = new google.maps.Geocoder();
          map.addListener("bounds_changed", () => {
            if (!mapPage.classList.contains("fn-map-active") || mapSaving) return;
            mapSettled = false;
            ++geocodeVersion;
            selectedAddress = "";
            addressLoading(true);
            updateMapConfirm();
          });
          map.addListener("idle", () => {
            if (!mapPage.classList.contains("fn-map-active") || mapSaving) return;
            const center = map.getCenter();
            if (!center) return;
            mapSettled = true;
            selectPosition({lat:center.lat(),lng:center.lng()});
          });
          map.addListener("click", e => { if (!mapSaving && e.latLng) map.panTo(e.latLng); });
        }
        map.setCenter(pos || { lat: 20.5937, lng: 78.9629 });
        map.setZoom(pos ? 17 : 5);
        if (pos) {
          makeMarker(pos);
          selectPosition(pos);
        } else {
          if (marker) marker.setMap(null);
          selectedPosition = null;
          selectedAddress = "";
          mapAddress.textContent = "Tap the map to select your restaurant location.";
        }
        setTimeout(() => {
          if (mapPage.classList.contains("fn-map-active")) {
            google.maps.event.trigger(map, "resize");
            if (selectedPosition) map.setCenter(selectedPosition);
          }
        }, 100);
      } catch (err) {
        if (version !== mapOpeningVersion) return;
        console.error("Map loading error:", err);
        addressLoading(false);
        mapAddress.textContent = "Unable to load Google Maps.";
        mapError.textContent = "Check your internet connection and Maps API configuration.";
      }
    }

    function closeMap() {
      if (mapSaving) return;
      ++mapSearchVersion;
      mapSearchButton.disabled = false;
      mapSearchButton.textContent = "Search";
      ++mapOpeningVersion;
      ++geocodeVersion;
      mapPage.classList.remove("fn-map-active");
      mapError.textContent = "";
    }

    async function confirmMapLocation() {
      if (mapSaving || !mapSettled || !map || map.getZoom() < 19 || !selectedAddress || !selectedPosition || !restaurant || !restaurantMobile) return;
      const supabase = getSupabase();
      if (!supabase) {
        mapError.textContent = "Supabase connection unavailable.";
        return;
      }
      mapSaving = true;
      mapConfirm.disabled = true;
      mapConfirm.textContent = "Saving location...";
      mapError.textContent = "";
      const lat = selectedPosition.lat, lng = selectedPosition.lng;
      const location = selectedAddress || `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
      try {
        const { data, error } = await supabase
          .from(TABLE_NAME)
          .update({
            restaurant_location: location,
            restaurant_latitude: lat,
            restaurant_longitude: lng
          })
          .eq("mobile_number", restaurantMobile)
          .select(SELECT_COLUMNS)
          .limit(1)
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error("No restaurant row was updated.");
        restaurant = data;
        renderFields();
        mapPage.classList.remove("fn-map-active");
        showStatus("");
      } catch (err) {
        console.error("Location save error:", err);
        mapError.textContent = "Unable to save location. Please try again.";
      } finally {
        mapSaving = false;
        updateMapConfirm();
        mapConfirm.textContent = "Confirm Address";
      }
    }

    document.getElementById("fnChangeMapBack").addEventListener("click", closeMap);
    mapConfirm.addEventListener("click", confirmMapLocation);

    /* BUTTON EVENTS */

    fieldsContainer.addEventListener("click", function (event) {
      const button = event.target.closest("button[data-action]");

      if (!button) return;

      const action = button.dataset.action;
      if (action === "map") {
        openMap();
        return;
      }
      const card = button.closest(".fn-change-card");
      if (!card) return;

      if (action === "edit") {
        startEditing(card);
      } else if (action === "cancel") {
        cancelEditing(card);
      } else if (action === "save") {
        saveField(card);
      }
    });

    /* PAGE NAVIGATION */

    function openPage() {
      page.classList.add("fn-change-active");
      loadRestaurant();
    }

    function closePage() {
      if (saving || mapSaving) return;
      if (mapPage.classList.contains("fn-map-active")) {
        closeMap();
        return;
      }
      ++requestVersion;
      page.classList.remove("fn-change-active");
    }

    menu.addEventListener("click", openPage);

    menu.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openPage();
      }
    });

    document.getElementById("fnChangeDetailsBack")
      .addEventListener("click", closePage);

    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      if (mapPage.classList.contains("fn-map-active")) closeMap();
      else if (page.classList.contains("fn-change-active")) closePage();
    });

    /* ANDROID WEBVIEW BACK SUPPORT */

    window.foodnatiChangeDetailsBack = function () {
      if (mapPage.classList.contains("fn-map-active")) {
        if (!mapSaving) closeMap();
        return true;
      }
      if (!page.classList.contains("fn-change-active")) return false;
      if (!saving) closePage();
      return true;
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initChangeDetails,
      { once: true }
    );
  } else {
    initChangeDetails();
  }
})();
