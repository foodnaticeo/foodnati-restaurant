/* Foodnati saved-login restoration; loaded after login.js + dashboard.js. */
(function () {
  "use strict";
  const KEY = "foodnati_partner_session";
  const loader = document.getElementById("fnStartupLoader");
  let finished = false;
  function hideLoader() {
    if (finished) return;
    finished = true;
    if (loader) loader.classList.add("fn-ready");
  }
  // Never leave the screen covered if the network stalls.
  const fallback = setTimeout(hideLoader, 12000);
  function finish() { clearTimeout(fallback); hideLoader(); }
  async function restore() {
    let session;
    try { session = JSON.parse(localStorage.getItem(KEY) || "null"); }
    catch (_) { localStorage.removeItem(KEY); }
    if (!session || !/^[6-9]\d{9}$/.test(String(session.mobile_number || ""))) {
      finish();
      return;
    }
    try {
      // Confirm this restaurant still exists; do not silently sign in a deleted record.
      const client = window.foodnatiSupabase;
      if (!client || typeof client.from !== "function") throw new Error("Supabase unavailable");
      const request = client.from("patnersfoodnati")
        .select("restaurant_name,mobile_number")
        .eq("mobile_number", session.mobile_number).limit(1).maybeSingle();
      const result = await Promise.race([
        request,
        new Promise((_, reject) => setTimeout(() => reject(new Error("Connection timeout")), 8000))
      ]);
      if (result.error) throw result.error;
      if (!result.data) {
        localStorage.removeItem(KEY);
        localStorage.removeItem("foodnati_mobile");
        finish();
        return;
      }
      const restaurant = {
        restaurant_name: result.data.restaurant_name || session.restaurant_name || "Restaurant",
        mobile_number: session.mobile_number
      };
      localStorage.setItem("foodnati_mobile", restaurant.mobile_number);
      if (typeof window.openRestaurantDashboard !== "function") throw new Error("Dashboard unavailable");
      // Dashboard shows synchronously before its async store-status load.
      window.openRestaurantDashboard(restaurant);
      finish();
    } catch (error) {
      console.warn("Saved restaurant session could not be restored:", error);
      // Keep saved session on temporary network failure, so it can retry next launch.
      finish();
    }
  }
  // Explicit logout must clear the saved login.
  document.addEventListener("click", function (event) {
    if (event.target.closest("#fnProfileLogout")) {
      localStorage.removeItem(KEY);
      localStorage.removeItem("foodnati_mobile");
    }
  }, true);
  document.addEventListener("keydown", function (event) {
    if ((event.key === "Enter" || event.key === " ") &&
        event.target.closest("#fnProfileLogout")) {
      localStorage.removeItem(KEY);
      localStorage.removeItem("foodnati_mobile");
    }
  }, true);
  restore();
})();
