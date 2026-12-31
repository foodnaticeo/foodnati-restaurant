(function () {
    "use strict";

    let mobile = "";

    function cleanMobile(value) {

        const number = String(value || "")
            .replace(/\D/g, "")
            .slice(-10);

        return /^[6-9]\d{9}$/.test(number)
            ? number
            : "";
    }

    function send(data) {

        const bridge = window.FoodnatiNativeBubble;

        if (!bridge || typeof bridge.postMessage !== "function") {

            console.warn(
                "[FoodnatiBubble] Native bridge unavailable"
            );

            return false;
        }

        try {

            bridge.postMessage(JSON.stringify(data));

            console.log(
                "[FoodnatiBubble] Sent:",
                data.action
            );

            return true;

        } catch (error) {

            console.error(
                "[FoodnatiBubble] Bridge error:",
                error
            );

            return false;
        }
    }

    /* =====================================
       LOGIN
    ===================================== */

    function login(value) {

        const number = cleanMobile(value);

        if (!number) {

            console.warn(
                "[FoodnatiBubble] Invalid mobile"
            );

            return false;
        }

        mobile = number;

        return send({
            action: "login",
            mobile: mobile
        });
    }

    /* =====================================
       TOKEN SYNC
    ===================================== */

    const originalStart =
        window.foodnatiStartTokenSync;

    window.foodnatiStartTokenSync = function (user) {

        login(
            user?.phoneNumber ||
            user?.mobile_number ||
            user?.mobile ||
            localStorage.getItem("foodnati_mobile")
        );

        return originalStart?.apply(this, arguments);
    };

    /* =====================================
       LOGOUT
    ===================================== */

    const originalStop =
        window.foodnatiStopTokenSync;

    window.foodnatiStopTokenSync = function () {

        mobile = "";

        send({
            action: "logout"
        });

        return originalStop?.apply(this, arguments);
    };

    /* =====================================
       LIVE ORDER SYNC
    ===================================== */

    window.foodnatiBubbleSync = function (
        restaurantId,
        ids
    ) {

        if (restaurantId == null) return;

        const rid = String(restaurantId).trim();

        if (!rid) return;

        const currentMobile = mobile || cleanMobile(
            localStorage.getItem("foodnati_mobile")
        );

        if (!currentMobile) {

            console.warn(
                "[FoodnatiBubble] Mobile unavailable"
            );

            return;
        }

        if (!login(currentMobile)) return;

        const orderIds = Array.isArray(ids)
            ? [...new Set(
                ids
                    .filter(id => id != null)
                    .map(id => String(id).trim())
                    .filter(Boolean)
            )]
            : [];

        console.log(
            "[FoodnatiBubble] Restaurant:",
            rid
        );

        console.log(
            "[FoodnatiBubble] Pending orders:",
            orderIds.length
        );

        send({
            action: "sync",
            mobile: mobile,
            restaurantId: rid,
            ids: orderIds
        });
    };

    /* =====================================
       INITIALIZED
    ===================================== */

    console.log(
        "[FoodnatiBubble] Bridge initialized"
    );

})();
