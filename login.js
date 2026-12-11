
/* ==========================================
   FOODNATI RESTAURANT PARTNER LOGIN
   MOBILE CHECK + REAL OTP
   Supabase client from index.html
========================================== */

const loginPage = document.getElementById("loginPage");
const loginBtn = document.getElementById("loginBtn");
const backBtn = document.getElementById("backBtn");

const mobileNumberInput = document.getElementById("mobileNumber");
const mobileErrorText = document.getElementById("mobileError");
const nextBtn = document.getElementById("nextBtn");

const restaurantResult = document.getElementById("restaurantResult");
const restaurantNameText = document.getElementById("restaurantName");

const loginHeading = document.querySelector(
  ".foodnati-login-content h3"
);

const mobileField = document.querySelector(
  ".foodnati-mobile-field"
);

const loginContent = document.querySelector(
  ".foodnati-login-content"
);

const FIREBASE_CONFIG_URL = "https://cezooooo-backend.onrender.com/firebase-config";
let confirmationResult = null, recaptchaVerifier = null, authPromise = null;
let otpOperationPending = false;
async function getOtpAuth() {
  if (!authPromise) authPromise = (async () => {
    let config;
    try { config = JSON.parse(localStorage.getItem("foodnati_firebase_config") || "null"); } catch (_) {}
    if (!config || !config.apiKey || !config.authDomain || !config.projectId) {
      const response = await fetch(FIREBASE_CONFIG_URL, {cache:"no-store"});
      if (!response.ok) throw new Error("OTP configuration unavailable");
      config = await response.json();
      if (config.apiKey && config.authDomain && config.projectId) {
        try { localStorage.setItem("foodnati_firebase_config", JSON.stringify(config)); } catch (_) {}
      }
    }
    if (!config.apiKey || !config.authDomain || !config.projectId) throw new Error("Invalid OTP configuration");
    const app = firebase.apps.find(a => a.name === "foodnatiPartner") || firebase.initializeApp(config, "foodnatiPartner");
    const auth = app.auth();
    await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
    return auth;
  })().catch(e => {authPromise = null; throw e;});
  return authPromise;
}
function clearCaptcha() {
  if (recaptchaVerifier) { try {recaptchaVerifier.clear();} catch (_) {} }
  recaptchaVerifier = null;
  document.getElementById("firebaseRecaptchaContainer").replaceChildren();
}
async function sendRealOtp(resend = false) {
  if (checkingRestaurant || otpOperationPending || !verifiedRestaurant) return;
  otpOperationPending = true;
  const restaurant = verifiedRestaurant, version = ++otpVerifyVersion;
  showSpinner();
  resendOtpBtn.disabled = true;
  confirmationResult = null;
  try {
    const auth = await getOtpAuth();
    if (version !== otpVerifyVersion || restaurant !== verifiedRestaurant) return;
    clearCaptcha();
    recaptchaVerifier = new firebase.auth.RecaptchaVerifier("firebaseRecaptchaContainer", {size:"invisible"}, auth.app);
    const result = await auth.signInWithPhoneNumber("+91" + restaurant.mobile_number, recaptchaVerifier);
    if (version !== otpVerifyVersion || restaurant !== verifiedRestaurant) return;
    confirmationResult = result;
    showOtpScreen();
  } catch (e) {
    if (version !== otpVerifyVersion) return;
    const msg = e.code === "auth/too-many-requests" ? "Too many requests. Try again later." : "Unable to send OTP. Please try again.";
    if (resend) {otpError.textContent = msg; resendOtpBtn.disabled = false;} else mobileErrorText.textContent = msg;
    hideSpinner(resend ? "Verify" : "Proceed");
  } finally { clearCaptcha(); otpOperationPending = false; }
}
const RESEND_SECONDS = 30;

let verifiedRestaurant = null;
let lookupVersion = 0;
let checkingRestaurant = false;

let currentScreen = "mobile";
let otpTimer = null;
let otpSeconds = RESEND_SECONDS;
let otpVerifyVersion = 0;
let otpVerified = false;


/* ==========================================
   CREATE OTP UI
========================================== */

const otpSection = document.createElement("div");

otpSection.id = "foodnatiOtpSection";

otpSection.innerHTML = `
  <div class="fn-otp-inputs" id="fnOtpInputs">

    <input type="text" maxlength="1"
      inputmode="numeric"
      autocomplete="one-time-code"
      aria-label="OTP digit 1">

    <input type="text" maxlength="1"
      inputmode="numeric"
      aria-label="OTP digit 2">

    <input type="text" maxlength="1"
      inputmode="numeric"
      aria-label="OTP digit 3">

    <input type="text" maxlength="1"
      inputmode="numeric"
      aria-label="OTP digit 4">

    <input type="text" maxlength="1"
      inputmode="numeric"
      aria-label="OTP digit 5">

    <input type="text" maxlength="1"
      inputmode="numeric"
      aria-label="OTP digit 6">

  </div>

  <p class="fn-otp-error" id="fnOtpError"></p>

  <div class="fn-otp-resend">

    <span id="fnOtpTimerText">
      Resend OTP in 00:30
    </span>

    <button type="button"
      id="fnResendOtpBtn" disabled>
      Resend OTP
    </button>

  </div>

  <div class="fn-otp-success" id="fnOtpSuccess">

    <div class="fn-otp-success-circle">

      <svg viewBox="0 0 52 52">
        <path
          d="M14 27 L23 36 L39 17"
          fill="none"
          stroke="white"
          stroke-width="5"
          stroke-linecap="round"
          stroke-linejoin="round"/>
      </svg>

    </div>

    <p>OTP Verified Successfully</p>

  </div>
`;

loginContent.appendChild(otpSection);

const otpInputs = [
  ...otpSection.querySelectorAll(".fn-otp-inputs input")
];

const otpError = document.getElementById("fnOtpError");
const otpTimerText = document.getElementById("fnOtpTimerText");
const resendOtpBtn = document.getElementById("fnResendOtpBtn");
const otpSuccess = document.getElementById("fnOtpSuccess");


/* ==========================================
   OTP + SPINNER STYLES
========================================== */

if (!document.getElementById("foodnatiOtpStyles")) {

  const style = document.createElement("style");

  style.id = "foodnatiOtpStyles";

  style.textContent = `

    .foodnati-btn-spinner {
      display: inline-block;
      width: 19px;
      height: 19px;
      border: 2.5px solid rgba(255,255,255,.3);
      border-top-color: #fff;
      border-radius: 50%;
      animation: fnSpin .7s linear infinite;
      vertical-align: middle;
    }

    @keyframes fnSpin {
      to {
        transform: rotate(360deg);
      }
    }

    .foodnati-next-btn:disabled {
      opacity: .85;
      cursor: not-allowed;
    }

    #foodnatiOtpSection {
      display: none;
      width: 100%;
      padding-top: 2px;
      font-family: Poppins, sans-serif;
    }

    .fn-otp-inputs {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      width: 100%;
    }

    .fn-otp-inputs input {
      flex: 1;
      width: 0;
      min-width: 0;
      max-width: 60px;
      height: 53px;
      border: 1.5px solid #dedee2;
      border-radius: 9px;
      background: #fff;
      outline: none;
      text-align: center;
      font-family: Poppins, sans-serif;
      font-size: 21px;
      font-weight: 600;
      color: #17243B;
      transition: border-color .2s;
    }

    .fn-otp-inputs input:focus {
      border-color: #17243B;
    }

    .fn-otp-inputs input.fn-otp-invalid {
      border-color: #d32f2f;
    }

    .fn-otp-error {
      min-height: 17px;
      margin: 10px 0 0;
      color: #d32f2f;
      font-size: 11px;
    }

    .fn-otp-resend {
      margin-top: 17px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-size: 12px;
    }

    #fnOtpTimerText {
      color: #777;
    }

    #fnResendOtpBtn {
      border: 0;
      padding: 5px 0;
      background: transparent;
      color: #17243B;
      font-family: Poppins, sans-serif;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    #fnResendOtpBtn:disabled {
      opacity: .4;
      cursor: not-allowed;
    }

    .fn-otp-success {
      display: none;
      flex-direction: column;
      align-items: center;
      gap: 13px;
      margin-top: 25px;
    }

    .fn-otp-success-circle {
      width: 65px;
      height: 65px;
      display: flex;
      justify-content: center;
      align-items: center;
      border-radius: 50%;
      background: #19a65a;
      transform: scale(.4);
      opacity: 0;
      animation: fnSuccessPop .4s ease forwards;
    }

    .fn-otp-success-circle svg {
      width: 40px;
      height: 40px;
    }

    .fn-otp-success p {
      margin: 0;
      font-size: 13px;
      font-weight: 500;
      color: #19a65a;
    }

    @keyframes fnSuccessPop {
      to {
        opacity: 1;
        transform: scale(1);
      }
    }

    @media (max-width: 360px) {
      .fn-otp-inputs {
        gap: 6px;
      }

      .fn-otp-inputs input {
        height: 47px;
        font-size: 19px;
      }
    }

  `;

  document.head.appendChild(style);
}


/* ==========================================
   BUTTON LOADING
========================================== */

function showSpinner() {

  checkingRestaurant = true;
  nextBtn.disabled = true;

  nextBtn.innerHTML =
    '<span class="foodnati-btn-spinner" role="status" aria-label="Loading"></span>';

}

function hideSpinner(label = "Next") {

  checkingRestaurant = false;
  nextBtn.disabled = false;
  nextBtn.textContent = label;

}


/* ==========================================
   RESET LOGIN RESULT
========================================== */

function resetLoginResult() {

  lookupVersion++;
  otpVerifyVersion++;
  confirmationResult = null;

  verifiedRestaurant = null;

  mobileErrorText.textContent = "";
  restaurantResult.hidden = true;
  restaurantNameText.textContent = "";

  hideSpinner("Next");

}


/* ==========================================
   OPEN LOGIN PAGE
========================================== */

loginBtn.onclick = () => {

  resetEntireLogin();
  loginPage.classList.add("show");



};


/* ==========================================
   BACK BUTTON
========================================== */

backBtn.onclick = () => {

  if (currentScreen === "otp") {

    resetEntireLogin();
    return;

  }

  loginPage.classList.remove("show");

  mobileNumberInput.blur();

  resetEntireLogin();



};


/* ==========================================
   MOBILE NUMBER INPUT
========================================== */

mobileNumberInput.addEventListener("input", function () {

  this.value = this.value
    .replace(/\D/g, "")
    .slice(0, 10);

  resetLoginResult();

});


/* ==========================================
   SUPABASE CLIENT
========================================== */

function getFoodnatiSupabase() {

  const client = window.foodnatiSupabase;

  if (!client || typeof client.from !== "function") {

    throw new Error(
      "Supabase connection unavailable. Please refresh and try again."
    );

  }

  return client;

}


/* ==========================================
   SHOW MOBILE SCREEN
========================================== */

function resetEntireLogin() {
  if (otpVerified && loginPage.classList.contains("show")) {
    window.foodnatiStopTokenSync?.();
    localStorage.removeItem("foodnati_partner_session");
    localStorage.removeItem("foodnati_mobile");
    otpOperationPending = true;
    getOtpAuth().then(auth => auth.signOut()).catch(console.error).finally(() => { otpOperationPending = false; });
  }
  mobileNumberInput.blur();
  mobileNumberInput.value = "";
  resetLoginResult();
  clearCaptcha();
  showMobileScreen();
  otpSeconds = RESEND_SECONDS;
  updateOtpTimer();
}

function showMobileScreen() {

  currentScreen = "mobile";
  confirmationResult = null;

  otpVerifyVersion++;
  otpVerified = false;

  stopOtpTimer();

  otpSection.style.display = "none";
  mobileField.style.display = "flex";

  loginHeading.textContent = "Enter your mobile number";

  mobileErrorText.style.display = "";
  restaurantResult.hidden = !verifiedRestaurant;

  otpError.textContent = "";
  otpSuccess.style.display = "none";

  otpInputs.forEach(input => {
    input.value = "";
    input.disabled = false;
    input.classList.remove("fn-otp-invalid");
  });

  hideSpinner(
    verifiedRestaurant ? "Proceed" : "Next"
  );

}


/* ==========================================
   SHOW OTP SCREEN
========================================== */

function showOtpScreen() {

  if (!verifiedRestaurant) return;

  currentScreen = "otp";

  otpVerifyVersion++;
  otpVerified = false;

  mobileNumberInput.blur();

  // Hide mobile input and restaurant name
  mobileField.style.display = "none";
  restaurantResult.hidden = true;
  mobileErrorText.style.display = "none";

  // Only show Enter OTP heading
  loginHeading.textContent = "Enter OTP";

  otpSection.style.display = "block";

  otpError.textContent = "";
  otpSuccess.style.display = "none";

  otpInputs.forEach(input => {
    input.value = "";
    input.disabled = false;
    input.classList.remove("fn-otp-invalid");
  });

  hideSpinner("Verify");

  startOtpTimer();

}


/* ==========================================
   OTP TIMER
========================================== */

function stopOtpTimer() {

  if (otpTimer !== null) {

    clearInterval(otpTimer);
    otpTimer = null;

  }

}


function updateOtpTimer() {

  const seconds = String(otpSeconds).padStart(2, "0");

  otpTimerText.textContent =
    otpSeconds > 0
      ? `Resend OTP in 00:${seconds}`
      : "Didn't receive OTP?";

  resendOtpBtn.disabled =
    otpSeconds > 0 || otpVerified;

}


function startOtpTimer() {

  stopOtpTimer();

  otpSeconds = RESEND_SECONDS;

  updateOtpTimer();

  otpTimer = setInterval(() => {

    otpSeconds--;

    updateOtpTimer();

    if (otpSeconds <= 0) {
      stopOtpTimer();
    }

  }, 1000);

}


/* ==========================================
   RESEND REAL OTP
========================================== */

resendOtpBtn.addEventListener("click", () => {
  if (currentScreen !== "otp" || otpSeconds > 0 || otpVerified || checkingRestaurant) return;
  sendRealOtp(true);
});

/* ==========================================
   OTP INPUT HANDLING
========================================== */

function fillOtpDigits(value, startIndex = 0) {

  const digits = String(value)
    .replace(/\D/g, "")
    .slice(0, 6 - startIndex);

  for (let i = 0; i < digits.length; i++) {

    otpInputs[startIndex + i].value = digits[i];

  }

  const nextIndex = Math.min(
    startIndex + digits.length,
    otpInputs.length - 1
  );

  otpInputs[nextIndex].focus();

}


otpInputs.forEach((input, index) => {

  input.addEventListener("input", function () {

    if (otpVerified) return;

    const digits = this.value.replace(/\D/g, "");

    otpError.textContent = "";

    otpInputs.forEach(box => {
      box.classList.remove("fn-otp-invalid");
    });

    if (digits.length > 1) {

      this.value = "";
      fillOtpDigits(digits, index);
      return;

    }

    this.value = digits.slice(-1);

    if (this.value && index < otpInputs.length - 1) {
      otpInputs[index + 1].focus();
    }

  });


  input.addEventListener("keydown", function (event) {

    if (
      event.key === "Backspace" &&
      !this.value &&
      index > 0
    ) {

      otpInputs[index - 1].focus();
      otpInputs[index - 1].value = "";

    }

  });


  input.addEventListener("paste", function (event) {

    event.preventDefault();

    if (otpVerified) return;

    const pastedText =
      event.clipboardData.getData("text");

    fillOtpDigits(pastedText, index);

    otpError.textContent = "";

    otpInputs.forEach(box => {
      box.classList.remove("fn-otp-invalid");
    });

  });

});


/* ==========================================
   VERIFY REAL OTP
========================================== */

async function verifyOtp() {
  if (otpVerified || checkingRestaurant || otpOperationPending) return;
  const otp = otpInputs.map(i => i.value).join("");
  if (!/^\d{6}$/.test(otp)) {otpError.textContent = "Please enter the 6-digit OTP."; return;}
  if (!confirmationResult) {otpError.textContent = "OTP session expired. Please resend OTP."; return;}
  const version = ++otpVerifyVersion, restaurant = verifiedRestaurant;
  otpOperationPending = true;
  showSpinner();
  otpInputs.forEach(i => i.disabled = true);
  try {
    const result = await confirmationResult.confirm(otp);
    if (version !== otpVerifyVersion || currentScreen !== "otp") { await (await getOtpAuth()).signOut(); return; }
    if (result.user.phoneNumber !== "+91" + restaurant.mobile_number) throw new Error("Phone mismatch");
    confirmationResult = null;
    otpVerified = true;
    stopOtpTimer(); updateOtpTimer();
    otpError.textContent = "";
    otpSuccess.style.display = "flex";
    nextBtn.textContent = "Verified"; nextBtn.disabled = true; checkingRestaurant = false;
    localStorage.setItem("foodnati_partner_session", JSON.stringify({...restaurant, firebase_uid:result.user.uid}));
    localStorage.setItem("foodnati_mobile", restaurant.mobile_number);
    window.foodnatiStartTokenSync?.(result.user);
    setTimeout(() => {if (version === otpVerifyVersion && otpVerified) window.openRestaurantDashboard(restaurant);}, 900);
  } catch(e) {
    if (version !== otpVerifyVersion) return;
    otpError.textContent = e.code === "auth/code-expired" || e.code === "auth/session-expired" ? "OTP expired. Please resend OTP." : "Verification failed. Please try again.";
    otpInputs.forEach(i => {i.disabled=false; i.value=""; i.classList.add("fn-otp-invalid");});
    hideSpinner("Verify"); otpInputs[0].focus();
  } finally { otpOperationPending = false; }
}
window.foodnatiRestoreVerifiedSession = async function(saved) {
  if (!saved || !saved.firebase_uid) return false;
  const auth = await getOtpAuth();
  const user = await new Promise((resolve,reject) => {const off = auth.onAuthStateChanged(u => {off(); resolve(u);}, reject);});
  const valid = !!user && user.uid === saved.firebase_uid && user.phoneNumber === "+91" + saved.mobile_number;
  if (valid) window.foodnatiStartTokenSync?.(user);
  return valid;
};
document.addEventListener("click", e => {if(e.target.closest("#fnProfileLogout")) { window.foodnatiStopTokenSync?.(); getOtpAuth().then(a => a.signOut()).catch(console.error); }}, true);

/* ==========================================
   NEXT / PROCEED / VERIFY BUTTON
========================================== */

nextBtn.addEventListener("click", async function () {

  if (checkingRestaurant || otpOperationPending) return;

  // OTP screen: Verify
  if (currentScreen === "otp") {

    verifyOtp();
    return;

  }

  // Restaurant found: Proceed to OTP
  if (verifiedRestaurant) {

    await sendRealOtp();
    return;

  }

  const mobile = mobileNumberInput.value.trim();

  if (!/^[6-9]\d{9}$/.test(mobile)) {

    mobileErrorText.textContent =
      "Please enter a valid 10-digit mobile number";

    return;

  }

  mobileErrorText.textContent = "";
  restaurantResult.hidden = true;

  const currentLookup = ++lookupVersion;

  showSpinner();

  try {

    const supabaseClient = getFoodnatiSupabase();

    const { data, error } = await supabaseClient
      .from("patnersfoodnati")
      .select("restaurant_name,mobile_number")
      .eq("mobile_number", mobile)
      .limit(1);

    if (currentLookup !== lookupVersion) return;

    if (error) throw error;

    if (!Array.isArray(data) || data.length === 0) {

      verifiedRestaurant = null;

      mobileErrorText.innerHTML = 'Not registered. Please register and come back. <a href="https://foodnati.com/respartner/index.html" target="_blank" rel="noopener noreferrer" style="color:#d32f2f;font-weight:600;text-decoration:underline">Click here to register</a>';

      return;

    }

    verifiedRestaurant = {
      restaurant_name: data[0].restaurant_name,
      mobile_number: mobile
    };

    restaurantNameText.textContent =
      verifiedRestaurant.restaurant_name || "Restaurant";

    restaurantResult.hidden = false;

    mobileErrorText.textContent = "";

  } catch (error) {

    if (currentLookup !== lookupVersion) return;

    verifiedRestaurant = null;

    mobileErrorText.textContent =
      "Unable to check registration. Please try again.";

    console.error("Foodnati login error:", error);

  } finally {

    if (currentLookup === lookupVersion) {

      hideSpinner(
        verifiedRestaurant ? "Proceed" : "Next"
      );

    }

  }

});