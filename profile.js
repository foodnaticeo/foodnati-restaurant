(function () {
  "use strict";
  const TABLE = "patnersfoodnati";
  let requestVersion = 0;
  let currentMobile = "";

  function setText(id, value) {
    const element = document.getElementById(id);
    if (!element) return;
    element.textContent = value !== null && value !== undefined && String(value).trim() !== "" ? String(value) : "—";
  }

  function getRestaurantImage(data) {
    const fields = ["restaurant_image", "restaurant_image_url", "restaurant_photo", "restaurant_photo_url", "restaurant_logo", "restaurant_logo_url", "image_url", "image"];
    for (const field of fields) {
      let value = data[field];
      if (typeof value === "string") {
        value = value.trim();
        if (value.startsWith("{") || value.startsWith('"')) {
          try { value = JSON.parse(value); } catch { continue; }
        }
      }
      if (value && typeof value === "object") value = value.current;
      if (typeof value === "string" && value.trim()) {
        try {
          const url = new URL(value.trim(), document.baseURI);
          if (url.protocol === "https:" || url.protocol === "http:") return url.href;
        } catch { /* Invalid image URL */ }
      }
    }
    return "";
  }

  function setRestaurantImage(data) {
    const avatar = document.getElementById("fnRestaurantAvatar");
    if (!avatar) return;
    const name = String(data.restaurant_name || "R").trim();
    const initial = name.charAt(0).toUpperCase() || "R";
    const imageUrl = getRestaurantImage(data);
    avatar.replaceChildren();
    const fallback = () => { avatar.replaceChildren(); avatar.textContent = initial; };
    if (!imageUrl) { fallback(); return; }
    const img = document.createElement("img");
    img.alt = name + " Restaurant";
    img.loading = "lazy";
    img.decoding = "async";
    img.style.width = "100%";
    img.style.height = "100%";
    img.style.objectFit = "cover";
    img.style.display = "block";
    img.style.borderRadius = "inherit";
    img.onerror = () => { if (img.parentNode === avatar) fallback(); };
    avatar.style.overflow = "hidden";
    avatar.appendChild(img);
    img.src = imageUrl;
  }

  function setRestaurantProfile(data) {
    setText("fnRestaurantName", data.restaurant_name);
    setText("fnRestaurantId", data.restaurant_id);
    setText("fnOwnerName", data.owner_name);
    setText("fnRestaurantMobile", data.mobile_number);
    setText("fnRestaurantAddress", data.restaurant_address);
    setRestaurantImage(data);
  }

  async function loadRestaurantProfile(mobile) {
    const version = ++requestVersion;
    const page = document.getElementById("fnProfilePage");
    if (!page) return;
    const supabase = window.foodnatiSupabase;
    if (!supabase || typeof supabase.from !== "function") {
      console.error("Profile: Supabase not connected"); return;
    }
    const number = String(mobile || "").trim();
    if (!number) { console.warn("Profile: Restaurant mobile missing"); return; }
    currentMobile = number;
    setText("fnRestaurantName", "Loading...");
    try {
      const { data, error } = await supabase.from(TABLE).select("*").eq("mobile_number", number).limit(1).maybeSingle();
      if (version !== requestVersion) return;
      if (error) throw error;
      if (!data) { setText("fnRestaurantName", "Restaurant not found"); return; }
      setRestaurantProfile(data);
      console.log("Restaurant Profile Loaded:", data.restaurant_id);
    } catch (error) {
      if (version !== requestVersion) return;
      console.error("Profile loading failed:", error);
      setText("fnRestaurantName", "Unable to load restaurant");
    }
  }
  window.addEventListener("foodnatiRestaurantOpened", event => {
    const mobile = event.detail?.mobile_number;
    if (!mobile) return;
    loadRestaurantProfile(mobile);
  });
  window.loadRestaurantProfile = function () {
    if (currentMobile) return loadRestaurantProfile(currentMobile);
  };
    // ==========================================
  // FOODNATI RESTAURANT LOGOUT
  // ==========================================

  let logoutInProgress = false;

  async function logoutRestaurant() {
    if (logoutInProgress) return;

    logoutInProgress = true;

    const logoutBtn =
      document.getElementById("fnProfileLogout");

    if (logoutBtn) {
      logoutBtn.style.pointerEvents = "none";
      logoutBtn.innerHTML = `
        <i class="fa-solid fa-spinner fa-spin"></i>
      `;
    }

    // Cancel pending profile requests
    requestVersion++;
    currentMobile = "";

    // Clear restaurant session
    try {
      localStorage.removeItem("foodnati_partner_session");
      localStorage.removeItem("foodnati_mobile");
    } catch (error) {
      console.warn(error);
    }

    // Firebase logout
    try {
      if (window.firebase?.apps?.length) {
        await window.firebase.auth().signOut();
      }
    } catch (error) {
      console.warn("Firebase logout:", error);
    }

    // Native floating bubble logout
    try {
      window.FoodnatiNativeBubble?.logout?.();
    } catch (error) {
      console.warn("Native logout:", error);
    }

    // Clear all website session data
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (error) {
      console.warn("Storage clear:", error);
    }

    // Return to first screen
    window.location.replace(
      window.location.origin + "/"
    );
  }

  // Logout click
  document.addEventListener("click", function (event) {
    const button = event.target.closest("#fnProfileLogout");

    if (!button) return;

    event.preventDefault();
    logoutRestaurant();
  });

  // Keyboard accessibility
  document.addEventListener("keydown", function (event) {
    if (
      event.target.id === "fnProfileLogout" &&
      (event.key === "Enter" || event.key === " ")
    ) {
      event.preventDefault();
      logoutRestaurant();
    }
  });
})();
