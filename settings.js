(function () {
    "use strict";

    const id = "fnSettingsPage";

    let state = {};
    let previousFocus;

    const permissions = [
        ["notifications", "Notifications", "fa-solid fa-bell"],
        ["location", "Location Permission", "fa-solid fa-location-dot"],
        ["bluetooth", "Bluetooth", "fa-brands fa-bluetooth-b"],
        ["bubble", "Floating Bubble", "fa-regular fa-circle-dot"],
        ["sound", "Notification Sound", "fa-solid fa-volume-high"]
    ];

    const bridge = () => window.FoodnatiNativeSettings;

    function send(action, key) {

        const b = bridge();

        if (!b || typeof b.postMessage !== "function") {

            document.getElementById("fnSettingsMessage").textContent =
                "Update the Android app to manage permissions.";

            return;
        }

        try {

            b.postMessage(JSON.stringify({
                action,
                key
            }));

        } catch (error) {

            console.error("[FoodnatiSettings]", error);
        }
    }

    function render() {

        for (const [key] of permissions) {

            const b = document.querySelector(
                `#${id} [data-permission="${key}"]`
            );

            if (!b) continue;

            const known = typeof state[key] === "boolean";

            b.setAttribute(
                "aria-checked",
                String(state[key] === true)
            );

            b.disabled = !known;

            b.parentElement.querySelector("small").textContent =
                known
                    ? (state[key] ? "Enabled" : "Disabled")
                    : "Checking…";
        }
    }

    function receive(s) {

        if (!s || typeof s !== "object") return;

        state = s;

        render();
    }

    function refresh() {

        send("status", "");
    }

    function close() {

        document.getElementById(id).hidden = true;

        previousFocus?.focus();
    }

    function open() {

        previousFocus = document.activeElement;

        document.getElementById(id).hidden = false;

        render();

        refresh();

        document.getElementById("fnSettingsBack").focus();
    }

    function init() {

        if (document.getElementById(id)) return;

        const style = document.createElement("style");

        style.textContent = `

        #${id} {
            position: fixed;
            inset: 0;
            z-index: 100000;
            display: flex;
            flex-direction: column;
            background: #fff;
            color: #17243b;
            font: 14px Poppins, Arial, sans-serif;
            overflow-y: auto;
        }

        #${id}[hidden] {
            display: none !important;
        }

        #${id} header {
            display: flex;
            align-items: center;
            gap: 13px;
            padding: calc(env(safe-area-inset-top, 0px) + 12px)
                     18px 12px;
            min-height: 62px;
            border-bottom: 1px solid #e9edf2;
            flex-shrink: 0;
        }

        #${id} h2 {
            font-size: 17px;
            font-weight: 600;
            margin: 0;
        }

        #fnSettingsBack {
            width: 34px;
            height: 36px;
            border: 0;
            background: none;
            color: inherit;
            font-size: 20px;
        }

        #${id} .fn-setting-row {
            display: flex;
            align-items: center;
            gap: 14px;
            padding: 20px 18px;
            border-bottom: 1px solid #eef0f3;
            flex-shrink: 0;
        }

        #${id} .fn-setting-row > i {
            width: 24px;
            text-align: center;
            font-size: 19px;
        }

        #${id} .fn-setting-text {
            flex: 1;
        }

        #${id} small {
            display: block;
            color: #777;
            margin-top: 4px;
            font-size: 11px;
        }

        #${id} [role="switch"] {
            width: 46px;
            height: 26px;
            flex-shrink: 0;
            border: 0;
            border-radius: 20px;
            background: #c9cdd3;
            padding: 3px;
            display: flex;
            align-items: center;
            transition: background .15s;
            box-sizing: border-box;
        }

        #${id} [role="switch"]::after {
            content: "";
            width: 20px;
            height: 20px;
            background: white;
            border-radius: 50%;
            transition: transform .15s;
        }

        #${id} [aria-checked="true"] {
            background: #16a34a;
        }

        #${id} [aria-checked="true"]::after {
            transform: translateX(20px);
        }

        #${id} [role="switch"]:disabled {
            opacity: .5;
        }

        /* SOUND PLAY BUTTON */

        #fnSettingsPlaySound {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 7px;
            padding: 9px 14px;
            border: none;
            border-radius: 8px;
            background: #eaf3ff;
            color: #1675dc;
            font: 500 12px Poppins, Arial, sans-serif;
            cursor: pointer;
            flex-shrink: 0;
            transition: transform .15s;
        }

        #fnSettingsPlaySound:active {
            transform: scale(.94);
        }

        #fnSettingsPlaySound i {
            font-size: 11px;
        }

        #fnSettingsMessage {
            padding: 0 18px;
            font-size: 12px;
            color: #64748b;
        }

        `;

        document.head.append(style);

        const page = document.createElement("section");

        page.id = id;
        page.hidden = true;

        page.innerHTML = `

            <header>

                <button
                    id="fnSettingsBack"
                    type="button"
                    aria-label="Back">

                    <i class="fa-solid fa-arrow-left"></i>

                </button>

                <h2>Settings</h2>

            </header>

            ${permissions.map(([key, name, icon]) => `

                <div class="fn-setting-row">

                    <i class="${icon}"></i>

                    <div class="fn-setting-text">

                        ${name}

                        <small>Checking…</small>

                    </div>

                    <button
                        type="button"
                        role="switch"
                        aria-label="${name}"
                        aria-checked="false"
                        data-permission="${key}"
                        disabled>
                    </button>

                </div>

            `).join("")}

            <!-- TEST NOTIFICATION SOUND -->

            <div class="fn-setting-row">

                <i class="fa-solid fa-music"></i>

                <div class="fn-setting-text">

                    Test Notification Sound

                    <small>Preview order alert sound</small>

                </div>

                <button
                    id="fnSettingsPlaySound"
                    type="button"
                    aria-label="Play notification sound">

                    <i class="fa-solid fa-play"></i>

                    Play

                </button>

            </div>

            <p id="fnSettingsMessage" role="status"></p>

        `;

        document.body.append(page);

        page.querySelector("#fnSettingsBack").onclick = close;

        /* PLAY NATIVE SOUND */

        page.querySelector("#fnSettingsPlaySound")
            .addEventListener("click", () => {

                send("playSound", "sound");

            });

        /* PERMISSION SWITCHES */

        page.addEventListener("click", e => {

            const b = e.target.closest("[data-permission]");

            if (!b || b.disabled) return;

            const key = b.dataset.permission;

            send(
                state[key] ? "disable" : "enable",
                key
            );
        });

        /* OPEN SETTINGS */

        document.addEventListener("click", e => {

            if (e.target.closest("#fnSettingsMenu")) {

                open();
            }
        });

        document.addEventListener("keydown", e => {

            if (
                e.target.closest("#fnSettingsMenu") &&
                ["Enter", " "].includes(e.key)
            ) {

                e.preventDefault();

                open();

            } else if (e.key === "Escape" && !page.hidden) {

                close();
            }
        });

        /* NATIVE SETTINGS RESPONSE */

        if (bridge()) {

            bridge().onmessage = e => {

                try {

                    receive(JSON.parse(e.data));

                } catch (_) {}
            };
        }

        window.addEventListener(
            "foodnatiSettingsState",
            e => receive(e.detail)
        );

        /* REFRESH AFTER SYSTEM SETTINGS */

        window.addEventListener("focus", () => {

            if (!page.hidden) refresh();
        });

        document.addEventListener("visibilitychange", () => {

            if (!document.hidden && !page.hidden) {

                refresh();
            }
        });

        /* ANDROID BACK BUTTON */

        window.foodnatiCloseSettings = () => {

            if (page.hidden) return false;

            close();

            return true;
        };

        render();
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

})();
