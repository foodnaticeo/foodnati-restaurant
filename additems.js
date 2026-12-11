
(function () {
  "use strict";

  const MENU_ID = "fnAddItemsMenu";
  const PAGE_ID = "fnAddItemsPage";
  const STYLE_ID = "fnAddItemsPageStyles";
  const TABLE = "patnersfoodnati";

  const categories = ["Biryani", "Starters", "Curries", "Fried Rice", "Noodles", "Snacks", "Desserts", "Beverages"];
  function syncCategory() {
    const other = getField("fnAICategory").value === "__other__";
    getField("fnAIOtherWrap").hidden = !other;
    getField("fnAIOtherCategory").required = other;
  }
  let page = null;
  let items = [];
  let editingId = null;
  let saving = false;
  let loading = false;
  let loadVersion = 0;

  const wait = ms =>
    new Promise(resolve => setTimeout(resolve, ms));

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[c]);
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

  function getMobile() {
    try {
      const session = JSON.parse(
        localStorage.getItem("foodnati_partner_session") || "null"
      );

      const values = [
        session?.mobile_number,
        session?.mobile,
        session?.phone,
        session?.phone_number,
        session?.user?.mobile_number,
        session?.restaurant?.mobile_number,
        session?.partner?.mobile_number,
        localStorage.getItem("foodnati_mobile")
      ];

      for (const value of values) {
        const mobile = normalizeMobile(value);
        if (mobile) return mobile;
      }
    } catch (error) {
      console.warn("Foodnati session:", error);
    }

    return "";
  }

  function getField(id) {
    return document.getElementById(id);
  }

  function showMessage(message, type = "") {
    const el = getField("fnAddItemsMessage");
    if (!el) return;

    el.textContent = message;
    el.className = "fn-ai-message " + type;
    el.hidden = !message;
  }

  function createStyles() {
    if (getField(STYLE_ID)) return;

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
        overflow: hidden;
        background: #f7f9fb;
        color: #17243b;
        font-family: Arial, Helvetica, sans-serif;
      }

      #${PAGE_ID}.fn-additems-visible {
        display: flex;
      }

      #${PAGE_ID} *,
      #${PAGE_ID} *::before,
      #${PAGE_ID} *::after {
        box-sizing: border-box;
      }

      /* NAVBAR */

      #${PAGE_ID} .fn-ai-header {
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

      #${PAGE_ID} .fn-ai-back {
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

      #${PAGE_ID} i.fa-solid,
      #${PAGE_ID} i.fa-solid::before {
        font-family: "Font Awesome 6 Free" !important;
        font-weight: 900 !important;
        font-style: normal !important;
      }

      #${PAGE_ID} .fn-ai-title {
        margin: 0;
        font-size: 18px;
        font-weight: 600;
        color: #17243b;
      }

      /* BODY */

      #${PAGE_ID} .fn-ai-body {
        flex: 1;
        min-height: 0;
        overflow-y: auto !important;
        overflow-x: hidden;
        -webkit-overflow-scrolling: touch;
        touch-action: pan-y;
        overscroll-behavior-y: contain;
        padding: 16px 14px
          calc(32px + env(safe-area-inset-bottom, 0px));
      }

      #${PAGE_ID} .fn-ai-container {
        max-width: 780px;
        margin: 0 auto;
      }

      #${PAGE_ID} .fn-ai-panel {
        padding: 18px 15px;
        background: #fff;
        border: 1px solid #e6ebf0;
        border-radius: 12px;
        margin-bottom: 17px;
      }

      #${PAGE_ID} .fn-ai-section-title {
        margin: 0 0 17px;
        font-size: 15px;
        font-weight: 600;
        color: #17243b;
      }

      #${PAGE_ID} .fn-ai-field {
        margin-bottom: 15px;
      }

      #${PAGE_ID} .fn-ai-label {
        display: block;
        margin-bottom: 7px;
        font-size: 12px;
        font-weight: 500;
        color: #526176;
      }

      #${PAGE_ID} .fn-ai-input {
        width: 100%;
        height: 46px;
        border: 1px solid #dfe5ec;
        border-radius: 9px;
        outline: none;
        background: #fff;
        padding: 0 13px;
        font-size: 14px;
        color: #17243b;
        font-family: inherit;
      }

      #${PAGE_ID} .fn-ai-input:focus {
        border-color: #168bd1;
      }

      #${PAGE_ID} .fn-ai-input::placeholder {
        color: #a0a9b4;
      }

      #${PAGE_ID} .fn-ai-two-fields {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
      }

      /* ADD BUTTON */

      #${PAGE_ID} .fn-ai-submit {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 9px;
        width: 100%;
        height: 46px;
        border: none;
        border-radius: 9px;
        background: #17243b;
        color: #fff;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        transition: background .2s ease;
      }

      #${PAGE_ID} .fn-ai-submit.is-success {
        background: #159653;
      }

      #${PAGE_ID} .fn-ai-btn-spinner {
        width: 18px;
        height: 18px;
        border: 2.5px solid rgba(255,255,255,.3);
        border-top-color: #fff;
        border-radius: 50%;
        animation: fnAISpin .7s linear infinite;
      }

      #${PAGE_ID} .fn-ai-btn-tick {
        font-size: 18px;
        animation: fnAITickPop .3s ease-out both;
      }

      @keyframes fnAISpin {
        to { transform: rotate(360deg); }
      }

      @keyframes fnAITickPop {
        0% {
          transform: scale(.4);
          opacity: 0;
        }
        70% {
          transform: scale(1.2);
          opacity: 1;
        }
        100% {
          transform: scale(1);
          opacity: 1;
        }
      }

      #${PAGE_ID} button:disabled {
        opacity: .65;
        cursor: not-allowed;
      }

      #${PAGE_ID} .fn-ai-submit.is-success:disabled {
        opacity: 1;
      }

      #${PAGE_ID} .fn-ai-cancel {
        display: none;
        width: 100%;
        height: 42px;
        margin-top: 9px;
        border: 1px solid #dfe5ec;
        border-radius: 9px;
        background: #fff;
        color: #526176;
        font-size: 13px;
        cursor: pointer;
      }

      #${PAGE_ID} .fn-ai-cancel.visible {
        display: block;
      }

      #${PAGE_ID} .fn-ai-message {
        margin: 12px 0 0;
        font-size: 12px;
        line-height: 1.5;
        color: #526176;
      }

      #${PAGE_ID} .fn-ai-message.success {
        color: #159653;
      }

      #${PAGE_ID} .fn-ai-message.error {
        color: #d33b3b;
      }

      #${PAGE_ID} .fn-ai-message[hidden] {
        display: none;
      }

      /* ADDED ITEMS */

      #${PAGE_ID} .fn-ai-list-title {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        margin: 0 0 13px;
      }

      #${PAGE_ID} .fn-ai-list-title h3 {
        margin: 0;
        font-size: 15px;
        font-weight: 600;
      }

      #${PAGE_ID} .fn-ai-count {
        padding: 5px 10px;
        background: #eaf3fb;
        color: #2477a9;
        border-radius: 20px;
        font-size: 11px;
        font-weight: 600;
      }

      #${PAGE_ID} .fn-ai-card {
        background: #fff;
        border: 1px solid #e6ebf0;
        border-radius: 11px;
        padding: 15px;
        margin-bottom: 10px;
      }

      #${PAGE_ID} .fn-ai-card-top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
      }

      #${PAGE_ID} .fn-ai-item-name {
        margin: 0;
        font-size: 14px;
        font-weight: 600;
        color: #17243b;
        overflow-wrap: anywhere;
      }

      #${PAGE_ID} .fn-ai-item-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 8px 14px;
        margin-top: 10px;
        font-size: 12px;
        color: #7c8998;
      }

      #${PAGE_ID} .fn-ai-price {
        color: #159653;
        font-size: 15px;
        font-weight: 600;
        white-space: nowrap;
      }

      #${PAGE_ID} .fn-ai-actions {
        display: flex;
        gap: 9px;
        margin-top: 15px;
        padding-top: 13px;
        border-top: 1px solid #eef1f4;
      }

      #${PAGE_ID} .fn-ai-edit,
      #${PAGE_ID} .fn-ai-delete {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        flex: 1;
        height: 36px;
        border-radius: 8px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
      }

      #${PAGE_ID} .fn-ai-edit {
        background: #edf7ff;
        color: #1684c9;
        border: 1px solid #d4ebfc;
      }

      #${PAGE_ID} .fn-ai-delete {
        background: #fff1f1;
        color: #d33b3b;
        border: 1px solid #ffdddd;
      }

      #${PAGE_ID} .fn-ai-empty {
        padding: 45px 15px;
        text-align: center;
        background: #fff;
        border: 1px dashed #dfe5ec;
        border-radius: 12px;
        color: #8a97a6;
        font-size: 13px;
        line-height: 1.7;
      }

      #${PAGE_ID} .fn-ai-loader {
        width: 28px;
        height: 28px;
        margin: 0 auto 12px;
        border: 3px solid #e5eaf0;
        border-top-color: #17243b;
        border-radius: 50%;
        animation: fnAISpin .75s linear infinite;
      }
    `;

    document.head.appendChild(style);
  }

  function createPage() {
    page = getField(PAGE_ID);
    if (page) return;

    page = document.createElement("section");
    page.id = PAGE_ID;
    page.setAttribute("aria-hidden", "true");

    page.innerHTML = `
      <header class="fn-ai-header">
        <button
          type="button"
          id="fnAddItemsBack"
          class="fn-ai-back"
          aria-label="Back"
        >
          <i class="fa-solid fa-arrow-left"></i>
        </button>

        <h2 class="fn-ai-title">Add Items</h2>
      </header>

      <main class="fn-ai-body" id="fnAddItemsBody">
        <div class="fn-ai-container">

          <section class="fn-ai-panel">
            <h3 class="fn-ai-section-title" id="fnAIFormTitle">
              Add New Item
            </h3>

            <form id="fnAddItemsForm">

              <div class="fn-ai-field">
                <label class="fn-ai-label" for="fnAIName">
                  Item Name
                </label>
                <input
                  class="fn-ai-input"
                  type="text"
                  id="fnAIName"
                  placeholder="Enter item name"
                  maxlength="100"
                  required
                >
              </div>

              <div class="fn-ai-field">
                <label class="fn-ai-label" for="fnAICategory">Category</label>
                <select class="fn-ai-input" id="fnAICategory" required>
                  <option value="">Select category</option>
                  ${categories.map(c => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join("")}
                  <option value="__other__">Other</option>
                </select>
              </div>
              <div class="fn-ai-field" id="fnAIOtherWrap" hidden>
                <label class="fn-ai-label" for="fnAIOtherCategory">Custom Category</label>
                <input class="fn-ai-input" id="fnAIOtherCategory" type="text" maxlength="100" placeholder="Enter category name">
              </div>
              <div class="fn-ai-two-fields">
                <div class="fn-ai-field">
                  <label class="fn-ai-label" for="fnAIPrice">
                    Price (₹)
                  </label>
                  <input
                    class="fn-ai-input"
                    type="number"
                    id="fnAIPrice"
                    placeholder="0"
                    min="0.01"
                    step="0.01"
                    required
                  >
                </div>

                <div class="fn-ai-field">
                  <label class="fn-ai-label" for="fnAIQuantity">
                    Quantity
                  </label>
                  <input
                    class="fn-ai-input"
                    type="number"
                    id="fnAIQuantity"
                    placeholder="0"
                    min="0"
                    step="1"
                    required
                  >
                </div>
              </div>

              <button
                type="submit"
                class="fn-ai-submit"
                id="fnAISubmit"
              >
                Add Item
              </button>

              <button
                type="button"
                class="fn-ai-cancel"
                id="fnAICancel"
              >
                Cancel Editing
              </button>

              <p
                id="fnAddItemsMessage"
                class="fn-ai-message"
                hidden
              ></p>

            </form>
          </section>

          <div class="fn-ai-list-title">
            <h3>Added Items</h3>
            <span class="fn-ai-count" id="fnAICount">
              0 Items
            </span>
          </div>

          <div id="fnAIList"></div>

        </div>
      </main>
    `;

    document.body.appendChild(page);
    setupEvents();
  }

  function setFormDisabled(disabled) {
    [
      "fnAICategory",
      "fnAIOtherCategory",
      "fnAIName",
      "fnAIPrice",
      "fnAIQuantity",
      "fnAISubmit",
      "fnAICancel"
    ].forEach(id => {
      const el = getField(id);
      if (el) el.disabled = disabled;
    });
  }

  function resetForm() {
    editingId = null;
    getField("fnAddItemsForm").reset();
    syncCategory();
    getField("fnAIFormTitle").textContent = "Add New Item";
    getField("fnAISubmit").textContent = "Add Item";
    getField("fnAISubmit").classList.remove("is-success");
    getField("fnAICancel").classList.remove("visible");
  }

  function formatPrice(value) {
    return "₹" + Number(value || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function renderItems() {
    const list = getField("fnAIList");
    const count = getField("fnAICount");
    if (!list || !count) return;

    count.textContent =
      items.length + (items.length === 1 ? " Item" : " Items");

    if (!items.length) {
      list.innerHTML = `
        <div class="fn-ai-empty">
          <i class="fa-solid fa-box-open"
             style="font-size:25px;margin-bottom:12px"></i>
          <div>No items added yet</div>
          <div>Add your first item above</div>
        </div>
      `;
      return;
    }

    list.innerHTML = items.map(item => `
      <article class="fn-ai-card">
        <div class="fn-ai-card-top">
          <h4 class="fn-ai-item-name">
            ${escapeHTML(item.name)}
          </h4>

          <span class="fn-ai-price">
            ${formatPrice(item.price)}
          </span>
        </div>

        <div class="fn-ai-item-meta">
          <span>
            Quantity: ${escapeHTML(item.quantity)}
          </span>
          <span>Category: ${escapeHTML(item.category || "—")}
          </span>
        </div>

        <div class="fn-ai-actions">
          <button
            type="button"
            class="fn-ai-edit"
            data-action="edit"
            data-id="${escapeHTML(item.item_id)}"
            ${saving ? "disabled" : ""}
          >
            <i class="fa-solid fa-pen"></i>
            Edit
          </button>

          <button
            type="button"
            class="fn-ai-delete"
            data-action="delete"
            data-id="${escapeHTML(item.item_id)}"
            ${saving ? "disabled" : ""}
          >
            <i class="fa-solid fa-trash"></i>
            Delete
          </button>
        </div>
      </article>
    `).join("");
  }

  function parseItems(value) {
    if (Array.isArray(value)) return value;

    if (typeof value === "string") {
      try {
        const parsed = JSON.parse(value);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }

    return [];
  }

  async function loadItems() {
    const version = ++loadVersion;
    loading = true;

    getField("fnAIList").innerHTML = `
      <div class="fn-ai-empty">
        <div class="fn-ai-loader"></div>
        Loading items...
      </div>
    `;

    setFormDisabled(true);
    showMessage("");

    try {
      const db = getDB();
      const mobile = getMobile();

      if (!db) {
        throw new Error("Supabase connection unavailable.");
      }

      if (!mobile) {
        throw new Error("Please login again.");
      }

      const { data, error } = await db
        .from(TABLE)
        .select("newitems")
        .eq("mobile_number", mobile)
        .single();

      if (error) throw error;
      if (version !== loadVersion) return;

      items = parseItems(data.newitems);
      renderItems();

    } catch (error) {
      if (version !== loadVersion) return;

      items = [];
      renderItems();
      showMessage(
        error.message || "Unable to load items.",
        "error"
      );

    } finally {
      if (version === loadVersion) {
        loading = false;
        setFormDisabled(false);
      }
    }
  }

  function newItemId() {
    if (window.crypto?.randomUUID) {
      return window.crypto.randomUUID();
    }

    return "item_" + Date.now() + "_" +
      Math.random().toString(36).slice(2, 10);
  }

  function setButtonLoading() {
    const btn = getField("fnAISubmit");
    btn.classList.remove("is-success");

    btn.innerHTML = `
      <span class="fn-ai-btn-spinner"></span>
      <span>Saving...</span>
    `;
  }

  function setButtonSuccess(text) {
    const btn = getField("fnAISubmit");
    btn.classList.add("is-success");

    btn.innerHTML = `
      <i class="fa-solid fa-check fn-ai-btn-tick"></i>
      <span>${escapeHTML(text)}</span>
    `;
  }

  async function saveItems(
    nextItems,
    successMessage,
    action = "add"
  ) {
    if (saving || loading) return false;

    const db = getDB();
    const mobile = getMobile();

    if (!db || !mobile) {
      showMessage("Please login again.", "error");
      return false;
    }

    saving = true;
    setFormDisabled(true);
    renderItems();
    showMessage("");

    if (action !== "delete") {
      setButtonLoading();
    }

    try {
      const { data, error } = await db
        .from(TABLE)
        .update({ newitems: nextItems })
        .eq("mobile_number", mobile)
        .select("newitems");

      if (error) throw error;

      if (!data || data.length !== 1) {
        throw new Error("Unable to save item.");
      }

      items = parseItems(data[0].newitems);
      renderItems();

      if (action !== "delete") {
        setButtonSuccess(
          action === "edit" ? "Item Updated" : "Item Added"
        );
      }

      showMessage(successMessage, "success");

      if (action !== "delete") {
        await wait(1500);
      }

      resetForm();
      return true;

    } catch (error) {
      showMessage(
        error.message || "Unable to save item.",
        "error"
      );
      return false;

    } finally {
      saving = false;
      setFormDisabled(false);

      const btn = getField("fnAISubmit");
      btn.classList.remove("is-success");
      btn.textContent =
        editingId !== null ? "Save Changes" : "Add Item";

      renderItems();
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving || loading) return;

    const name = getField("fnAIName").value.trim();
    const price = Number(getField("fnAIPrice").value);
    const quantity = Number(getField("fnAIQuantity").value);

    if (!name) {
      showMessage("Please enter item name.", "error");
      return;
    }

    if (!Number.isFinite(price) || price <= 0) {
      showMessage("Please enter a valid price.", "error");
      return;
    }

    if (!Number.isSafeInteger(quantity) || quantity < 0) {
      showMessage("Please enter a valid quantity.", "error");
      return;
    }

    const selectedCategory = getField("fnAICategory").value;
    const category = selectedCategory === "__other__" ? getField("fnAIOtherCategory").value.trim() : selectedCategory;
    if (!category || category.length > 100) {
      showMessage("Please enter a valid category.", "error");
      return;
    }
    const isEditing = editingId !== null;
    let nextItems;

    if (isEditing) {
      nextItems = items.map(item =>
        String(item.item_id) === String(editingId)
          ? { ...item, name, price, quantity, category }
          : item
      );
    } else {
      const newItem = {
        item_id: newItemId(),
        name,
        price,
        quantity,
        food_type: "veg",
        category,
        description: "",
        stock_status: quantity > 0 ? "on" : "off",
        image_url: "",
        created_at: new Date().toISOString()
      };

      nextItems = [...items, newItem];
    }

    await saveItems(
      nextItems,
      isEditing
        ? "Item updated successfully."
        : "Item added successfully.",
      isEditing ? "edit" : "add"
    );
  }

  function editItem(id) {
    if (saving || loading) return;

    const item = items.find(
      item => String(item.item_id) === String(id)
    );

    if (!item) return;

    editingId = item.item_id;

    const category = String(item.category || "");
    getField("fnAICategory").value = categories.includes(category) ? category : category ? "__other__" : "";
    getField("fnAIOtherCategory").value = categories.includes(category) ? "" : category;
    syncCategory();
    getField("fnAIName").value = item.name || "";
    getField("fnAIPrice").value = item.price ?? "";
    getField("fnAIQuantity").value = item.quantity ?? "";

    getField("fnAIFormTitle").textContent = "Edit Item";
    getField("fnAISubmit").textContent = "Save Changes";
    getField("fnAICancel").classList.add("visible");

    showMessage("");

    getField("fnAddItemsBody").scrollTo({
      top: 0,
      behavior: "smooth"
    });

    getField("fnAIName").focus();
  }

  async function deleteItem(id) {
    if (saving || loading) return;

    const item = items.find(
      item => String(item.item_id) === String(id)
    );

    if (!item) return;

    if (!window.confirm('Delete "' + item.name + '"?')) {
      return;
    }

    const nextItems = items.filter(
      item => String(item.item_id) !== String(id)
    );

    await saveItems(
      nextItems,
      "Item deleted successfully.",
      "delete"
    );
  }

  function setupEvents() {
    getField("fnAICategory").addEventListener("change", syncCategory);
    getField("fnAddItemsBack").addEventListener(
      "click",
      closePage
    );

    getField("fnAddItemsForm").addEventListener(
      "submit",
      handleSubmit
    );

    getField("fnAICancel").addEventListener(
      "click",
      function () {
        resetForm();
        showMessage("");
      }
    );

    getField("fnAIList").addEventListener(
      "click",
      function (event) {
        const button = event.target.closest("[data-action]");
        if (!button) return;

        const id = button.dataset.id;

        if (button.dataset.action === "edit") {
          editItem(id);
        } else if (button.dataset.action === "delete") {
          deleteItem(id);
        }
      }
    );
  }

  function openPage() {
    createStyles();
    createPage();

    page.classList.add("fn-additems-visible");
    page.setAttribute("aria-hidden", "false");

    resetForm();
    loadItems();
  }

  function closePage() {
    if (!page || saving) return;

    ++loadVersion;
    loading = false;

    page.classList.remove("fn-additems-visible");
    page.setAttribute("aria-hidden", "true");
  }

  function isOpen() {
    return Boolean(
      page?.classList.contains("fn-additems-visible")
    );
  }

  document.addEventListener(
    "click",
    function (event) {
      const trigger = event.target instanceof Element
        ? event.target.closest("#" + MENU_ID)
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
      const trigger = event.target instanceof Element
        ? event.target.closest("#" + MENU_ID)
        : null;

      if (
        trigger &&
        (event.key === "Enter" || event.key === " ")
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        openPage();
        return;
      }

      if (event.key === "Escape" && isOpen()) {
        closePage();
      }
    },
    true
  );

  function init() {
    createStyles();
    createPage();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, {
      once: true
    });
  } else {
    init();
  }

  window.foodnatiAddItemsPage = {
    open: openPage,
    close: closePage,
    reload: loadItems
  };

})();
