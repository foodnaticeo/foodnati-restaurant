
/* ==========================================
   FOODNATI RESTAURANT DASHBOARD
   File: dashboard.js
   Store status: open / close
========================================== */

(function () {
  "use strict";

  const dashboard = document.getElementById(
    "foodnatiRestaurantDashboard"
  );

  const restaurantNameElement = document.getElementById(
    "fnDashboardRestaurantName"
  );

  const storeToggle = document.getElementById(
    "fnStoreToggle"
  );

  const sosButton = document.getElementById(
    "fnSosBtn"
  );

  if (
    !dashboard ||
    !restaurantNameElement ||
    !storeToggle
  ) {
    console.error("Restaurant dashboard HTML not found");
    return;
  }

  /* ========================================
     STORE STATUS TEXT UNDER TOGGLE
  ======================================== */

  let storeStatusText = document.getElementById(
    "fnStoreStatusText"
  );

  // Create label automatically if HTML doesn't have it
  if (!storeStatusText) {

    storeStatusText = document.createElement("span");

    storeStatusText.id = "fnStoreStatusText";
    storeStatusText.className = "fn-store-status-text";

    const storeControl = document.createElement("div");

    storeControl.className = "fn-store-control";

    storeToggle.parentNode.insertBefore(
      storeControl,
      storeToggle
    );

    storeControl.appendChild(storeToggle);
    storeControl.appendChild(storeStatusText);
  }

  /* ========================================
     STORE STATUS LABEL CSS
  ======================================== */

  if (!document.getElementById("fnStoreStatusStyles")) {

    const style = document.createElement("style");

    style.id = "fnStoreStatusStyles";

    style.textContent = `
      .fn-store-control {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        flex-shrink: 0;
      }

      .fn-store-status-text {
        font-family: Poppins, sans-serif;
        font-size: 11px;
        font-weight: 600;
        line-height: 1;
        color: #777777;
        text-align: center;
      }

      .fn-store-status-text.is-open {
        color: #16a34a;
      }
    `;

    document.head.appendChild(style);
  }

  let dashboardRequestId = 0;
  let currentRestaurant = null;
  let storeStatus = "close";
  let statusLoading = false;
  let openCloseHistory = null;

  /* ========================================
     SUPABASE CLIENT
  ======================================== */

  function getClient() {

    const client = window.foodnatiSupabase;

    if (!client || typeof client.from !== "function") {
      throw new Error("Supabase connection unavailable");
    }

    return client;
  }

  /* ========================================
     UPDATE TOGGLE + STATUS TEXT
  ======================================== */

  function updateStoreToggle() {

    const isOpen = storeStatus === "open";

    storeToggle.classList.toggle(
      "is-open",
      isOpen
    );

    storeToggle.setAttribute(
      "aria-checked",
      String(isOpen)
    );

    storeToggle.setAttribute(
      "aria-label",
      isOpen ? "Close store" : "Open store"
    );

    storeToggle.disabled = statusLoading;

    storeToggle.style.opacity =
      statusLoading ? ".6" : "1";

    // Update text below toggle
    if (storeStatusText) {

      storeStatusText.textContent =
        isOpen ? "Open" : "Close";

      storeStatusText.classList.toggle(
        "is-open",
        isOpen
      );
    }
  }

  function setStatusLoading(loading) {

    statusLoading = loading;

    updateStoreToggle();
  }

  /* ========================================
     LOAD RESTAURANT DATA FROM SUPABASE
  ======================================== */

  async function loadRestaurantData(requestId) {

    if (!currentRestaurant) return;

    const mobile = currentRestaurant.mobile_number;

    setStatusLoading(true);

    try {

      const client = getClient();

      const { data, error } = await client
        .from("patnersfoodnati")
        .select("restaurant_name,store_status,open_close")
        .eq("mobile_number", mobile)
        .limit(1)
        .maybeSingle();

      if (requestId !== dashboardRequestId) return;

      if (error) throw error;

      if (!data) {
        throw new Error("Restaurant not found");
      }

      restaurantNameElement.textContent =
        data.restaurant_name ||
        currentRestaurant.restaurant_name ||
        "Restaurant";

      storeStatus =
        data.store_status === "open"
          ? "open"
          : "close";

      openCloseHistory =
        data.open_close && typeof data.open_close === "object" &&
        !Array.isArray(data.open_close)
          ? data.open_close
          : null;

      console.log(
        "Store status loaded:",
        storeStatus
      );

    } catch (error) {

      if (requestId !== dashboardRequestId) return;

      console.error(
        "Restaurant data loading failed:",
        error
      );

      storeStatus = "close";

    } finally {

      if (requestId === dashboardRequestId) {
        setStatusLoading(false);
      }
    }
  }

  /* ========================================
     SAVE STORE STATUS TO SUPABASE
  ======================================== */

  // Dates are grouped by Indian local calendar day.
  function indiaDate(instant) {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(instant);
  }

  function buildOpenCloseHistory(existing, newStatus, now) {
    const history = existing && typeof existing === "object" &&
      !Array.isArray(existing)
        ? JSON.parse(JSON.stringify(existing))
        : {};

    if (!Array.isArray(history.daily_history)) {
      history.daily_history = [];
    }

    const timestamp = now.toISOString();
    const date = indiaDate(now);

    if (newStatus === "open") {
      let day = history.daily_history.find(entry => entry.date === date);
      if (!day) {
        day = { date, sessions: [] };
        history.daily_history.push(day);
      }
      if (!Array.isArray(day.sessions)) day.sessions = [];
      day.sessions.push({ opened_at: timestamp, closed_at: null });
      history.last_opened_at = timestamp;
    } else {
      // Close the latest unfinished session, even if opened yesterday.
      for (let i = history.daily_history.length - 1; i >= 0; i--) {
        const sessions = history.daily_history[i].sessions;
        if (!Array.isArray(sessions)) continue;
        const unfinished = [...sessions].reverse().find(
          session => session && session.opened_at && !session.closed_at
        );
        if (unfinished) {
          unfinished.closed_at = timestamp;
          break;
        }
      }
      history.last_closed_at = timestamp;
    }

    history.current_status = newStatus === "open" ? "open" : "closed";
    return history;
  }

  async function changeStoreStatus() {
    if (!currentRestaurant || statusLoading) return;

    const previousStatus = storeStatus;
    const previousHistory = openCloseHistory;
    const requestId = dashboardRequestId;
    const mobile = currentRestaurant.mobile_number;
    setStatusLoading(true);

    try {
      const client = getClient();

      // Refresh first, so we do not overwrite an older history snapshot.
      const { data: latest, error: readError } = await client
        .from("patnersfoodnati")
        .select("store_status,open_close")
        .eq("mobile_number", mobile)
        .limit(1)
        .maybeSingle();

      if (requestId !== dashboardRequestId) return;
      if (readError) throw readError;
      if (!latest) throw new Error("Restaurant not found");

      const actualStatus = latest.store_status === "open" ? "open" : "close";
      const newStatus = actualStatus === "open" ? "close" : "open";
      const history = buildOpenCloseHistory(
        latest.open_close, newStatus, new Date()
      );

      // Save status and its timestamp history in one database update.
      const { data, error } = await client
        .from("patnersfoodnati")
        .update({ store_status: newStatus, open_close: history })
        .eq("mobile_number", mobile)
        .eq("store_status", latest.store_status)
        .select("store_status,open_close")
        .single();

      if (requestId !== dashboardRequestId) return;
      if (error) throw error;
      if (!data) throw new Error("Store status was not updated");

      storeStatus = data.store_status === "open" ? "open" : "close";
      openCloseHistory = data.open_close;
      console.log("Store status and history saved:", storeStatus);
    } catch (error) {
      if (requestId !== dashboardRequestId) return;
      storeStatus = previousStatus;
      openCloseHistory = previousHistory;
      console.error("Store status update failed:", error);
      alert("Unable to update store status. Please try again.");
    } finally {
      if (requestId === dashboardRequestId) setStatusLoading(false);
    }
  }

  storeToggle.addEventListener(
    "click",
    changeStoreStatus
  );

  /* ========================================
     SOS BUTTON
  ======================================== */

  if (sosButton) {

    sosButton.addEventListener("click", function () {

      console.log("SOS button clicked");

    });
  }

  /* ========================================
     OPEN RESTAURANT DASHBOARD
  ======================================== */

  async function openRestaurantDashboard(restaurant) {

    if (!restaurant || !restaurant.mobile_number) {

      console.error("Restaurant details missing");
      return;
    }

    const requestId = ++dashboardRequestId;

    currentRestaurant = {
      restaurant_name: restaurant.restaurant_name,
      mobile_number: restaurant.mobile_number
    };

    storeStatus = "close";
    openCloseHistory = null;

    restaurantNameElement.textContent =
      restaurant.restaurant_name || "Loading...";

    const loginPage = document.getElementById(
      "loginPage"
    );

    if (loginPage) {
      loginPage.classList.remove("show");
    }

    dashboard.classList.add("show");
window.dispatchEvent(
  new CustomEvent("foodnatiRestaurantOpened", {
    detail: {
      mobile_number: restaurant.mobile_number
    }
  })
);
    updateStoreToggle();

    await loadRestaurantData(requestId);
  }

  /* ========================================
     INITIAL STATE
  ======================================== */

  
/* ========================================
   FOODNATI BOTTOM NAVIGATION
======================================== */

const bottomNavItems = document.querySelectorAll(
  "#foodnatiRestaurantDashboard .fn-bottom-nav-item"
);

const dashboardPages = {
  home: document.getElementById("fnHomePage"),
  items: document.getElementById("fnItemsPage"),
  profile: document.getElementById("fnProfilePage")
};

/* ========================================
   SHOW SELECTED PAGE
======================================== */

function showDashboardPage(pageName) {

  const selectedPage = dashboardPages[pageName];

  if (!selectedPage) {
    console.error("Dashboard page not found:", pageName);
    return;
  }

  // Hide other pages
  Object.values(dashboardPages).forEach((page) => {
    if (page) {
      page.classList.remove("active");
      page.style.display = "none";
    }
  });

  // Show selected page
  selectedPage.classList.add("active");
  selectedPage.style.display = "block";

  // Update navbar active state
  bottomNavItems.forEach((item) => {

    const isActive = item.dataset.fnTab === pageName;

    item.classList.toggle("active", isActive);

    if (isActive) {
      item.setAttribute("aria-current", "page");
    } else {
      item.removeAttribute("aria-current");
    }

  });

  // Scroll content to top
  const dashboardBody = document.querySelector(
    "#foodnatiRestaurantDashboard .fn-dashboard-body"
  );

  if (dashboardBody) {
    dashboardBody.scrollTop = 0;
  }

  console.log("Dashboard page:", pageName);
}

/* ========================================
   BOTTOM NAV BUTTON CLICKS
======================================== */

bottomNavItems.forEach((item) => {

  item.addEventListener("click", function () {

    const selectedTab = this.dataset.fnTab;

    showDashboardPage(selectedTab);

  });

});

/* ========================================
   INITIAL STATE
======================================== */

updateStoreToggle();

showDashboardPage("home");

window.openRestaurantDashboard =
  openRestaurantDashboard;

})();

/* ==========================================
   FOODNATI BOTTOM NAVIGATION
========================================== */

const bottomNavItems = document.querySelectorAll(
  "#foodnatiRestaurantDashboard .fn-bottom-nav-item"
);

bottomNavItems.forEach((item) => {

  item.addEventListener("click", function () {

    bottomNavItems.forEach((navItem) => {
      navItem.classList.remove("active");
      navItem.removeAttribute("aria-current");
    });

    this.classList.add("active");
    this.setAttribute("aria-current", "page");

    const selectedTab = this.dataset.fnTab;

    console.log("Selected tab:", selectedTab);

  });

});

/* ==========================================
   HOME ORDER FILTERS
========================================== */

const orderFilterButtons = document.querySelectorAll(
  "#fnOrderFilters .fn-order-filter"
);

let activeOrderFilter = "all";

orderFilterButtons.forEach((button) => {

  button.addEventListener("click", function () {

    activeOrderFilter = this.dataset.orderFilter;
    
window.dispatchEvent(
  new CustomEvent("foodnatiOrderFilterChanged", {
    detail: { filter: activeOrderFilter }
  })
);
    orderFilterButtons.forEach((item) => {
      item.classList.remove("active");
    });

    this.classList.add("active");

    // Keep selected filter visible when scrolling
    this.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "nearest"
    });

    console.log("Selected order filter:", activeOrderFilter);

    // Connect order filtering here later
  });

});
