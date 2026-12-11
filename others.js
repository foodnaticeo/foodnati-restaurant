(function () {
  "use strict";

  function initializeFoodnatiPolicy() {
    const menu = document.getElementById("fnOtherInformationMenu");

    if (!menu || document.getElementById("fnOtherInfoPage")) return;

    // LOAD FONTS AND ICONS
    if (!document.getElementById("fnPolicyFonts")) {
      const fonts = document.createElement("link");
      fonts.id = "fnPolicyFonts";
      fonts.rel = "stylesheet";
      fonts.href = "https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600&family=Noto+Sans+Telugu:wght@400;500;600&display=swap";
      document.head.appendChild(fonts);
    }

    // CSS CREATED USING JAVASCRIPT
    const style = document.createElement("style");
    style.id = "fnPolicyStyles";

    style.textContent = `
      .fn-policy-page {
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        display: none;
        flex-direction: column;
        background: #ffffff;
        color: #292929;
        z-index: 2147483000;
        font-family: 'Poppins', sans-serif;
        box-sizing: border-box;
      }

      .fn-policy-page *,
      .fn-policy-page *::before,
      .fn-policy-page *::after {
        box-sizing: border-box;
      }

      .fn-policy-page.fn-active {
        display: flex;
      }

      .fn-policy-header {
        display: flex;
        align-items: center;
        gap: 17px;
        flex-shrink: 0;
        padding: 16px 20px;
        padding-top: calc(16px + env(safe-area-inset-top));
        background: #ffffff;
        border-bottom: 1px solid #eeeeee;
        z-index: 2;
      }

      .fn-policy-back {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 30px;
        padding: 0;
        background: transparent;
        border: none;
        color: #333333;
        font-size: 18px;
        cursor: pointer;
      }

      .fn-policy-heading {
        font-size: 16px;
        font-weight: 600;
        color: #222222;
      }

     .fn-policy-body {
  flex: 1 1 auto;
  min-height: 0;
  max-height: 100%;

  overflow-y: auto !important;
  overflow-x: hidden !important;

  -webkit-overflow-scrolling: touch;
  overscroll-behavior-y: contain;
  touch-action: pan-y;

  padding: 20px;
  padding-bottom: calc(
    35px + env(safe-area-inset-bottom, 0px)
  );
}

      .fn-policy-menu-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 18px 2px;
        border-bottom: 1px solid #eeeeee;
        font-size: 14px;
        cursor: pointer;
      }

      .fn-policy-menu-item i {
        font-size: 12px;
        color: #888888;
      }

      .fn-policy-languages {
        display: flex;
        gap: 8px;
        flex-shrink: 0;
        padding: 12px 20px;
        background: #ffffff;
        border-bottom: 1px solid #eeeeee;
      }

      .fn-policy-language {
        flex: 1;
        min-width: 0;
        padding: 10px;
        border: 1px solid #e5e5e5;
        border-radius: 8px;
        background: #ffffff;
        color: #555555;
        font-family: inherit;
        font-size: 13px;
        cursor: pointer;
      }

      .fn-policy-language.fn-selected {
        background: #e91e63;
        border-color: #e91e63;
        color: #ffffff;
        font-weight: 600;
      }

      .fn-policy-article {
        max-width: 780px;
        margin: 0 auto;
      }

      .fn-policy-article h3 {
        font-size: 14px;
        font-weight: 600;
        color: #222222;
        line-height: 1.7;
        margin: 27px 0 10px;
      }

      .fn-policy-article p,
      .fn-policy-article li {
        font-size: 13px;
        font-weight: 400;
        line-height: 1.9;
        color: #555555;
      }

      .fn-policy-article p {
        margin: 0 0 13px;
      }

      .fn-policy-article ul {
        padding-left: 21px;
        margin: 8px 0 17px;
      }

      .fn-policy-article li {
        margin-bottom: 6px;
      }

      .fn-policy-date {
        font-size: 12px !important;
        color: #888888 !important;
        margin-bottom: 20px !important;
      }

      .fn-policy-brand {
        color: #e91e63;
        font-weight: 600;
      }

      .fn-policy-telugu {
        font-family: 'Noto Sans Telugu', sans-serif;
      }

      .fn-policy-telugu p,
      .fn-policy-telugu li {
        line-height: 2;
      }

      .fn-policy-telugu h3 {
        line-height: 1.8;
      }

      .fn-policy-article[hidden] {
        display: none !important;
      }
    `;

    document.head.appendChild(style);

    // CREATE ALL PAGES USING JAVASCRIPT
    const otherPage = document.createElement("section");
    otherPage.id = "fnOtherInfoPage";
    otherPage.className = "fn-policy-page";

    otherPage.innerHTML = `
      <header class="fn-policy-header">
        <button class="fn-policy-back" id="fnOtherBack"
          type="button" aria-label="Go back">
          <i class="fa-solid fa-arrow-left"></i>
        </button>
        <span class="fn-policy-heading">Other Information</span>
      </header>

      <div class="fn-policy-body">
        <div class="fn-policy-menu-item"
             id="fnOpenPrivacy"
             role="button"
             tabindex="0">
          <span>Privacy Policy</span>
          <i class="fa-solid fa-chevron-right"></i>
        </div>
      </div>
    `;

    document.body.appendChild(otherPage);

    const privacyPage = document.createElement("section");
    privacyPage.id = "fnRestaurantPrivacyPage";
    privacyPage.className = "fn-policy-page";

    privacyPage.innerHTML = `
      <header class="fn-policy-header">
        <button class="fn-policy-back" id="fnPrivacyBack"
          type="button" aria-label="Go back">
          <i class="fa-solid fa-arrow-left"></i>
        </button>
        <span class="fn-policy-heading" id="fnPrivacyTitle">
          Privacy Policy
        </span>
      </header>

      <div class="fn-policy-languages">
        <button class="fn-policy-language fn-selected"
                id="fnEnglishBtn" type="button">
          English
        </button>
        <button class="fn-policy-language"
                id="fnTeluguBtn" type="button">
          తెలుగు
        </button>
      </div>

      <div class="fn-policy-body" id="fnPolicyScroll">
        <article class="fn-policy-article"
                 id="fnEnglishPolicy" lang="en"></article>

        <article class="fn-policy-article fn-policy-telugu"
                 id="fnTeluguPolicy" lang="te" hidden></article>
      </div>
    `;

    document.body.appendChild(privacyPage);

    // ENGLISH PRIVACY POLICY
    const englishContent = `
      <p class="fn-policy-date">
        Last Updated: 04 November 2026
      </p>

      <p>
        Welcome to <span class="fn-policy-brand">Foodnati</span>
        Restaurant Partner, operated by Cezonal Solutions
        Private Limited. We respect the privacy of our
        restaurant partners and are committed to protecting
        the personal and business information collected
        through our platform.
      </p>

      <h3>1. Information We Collect</h3>
      <p>
        When restaurant partners register or use the
        Foodnati Restaurant Partner application,
        we may collect:
      </p>
      <ul>
        <li>Restaurant name and business address</li>
        <li>Owner or manager name and mobile number</li>
        <li>Restaurant location and operating hours</li>
        <li>Food menus, images, descriptions and prices</li>
        <li>FSSAI registration details, where provided</li>
        <li>GST and PAN details, where applicable</li>
        <li>Bank account and settlement details</li>
        <li>Customer order and transaction records</li>
        <li>Device and application usage information</li>
      </ul>

      <h3>2. How We Use Information</h3>
      <p>
        <span class="fn-policy-brand">Foodnati</span>
        may use collected information to:
      </p>
      <ul>
        <li>Create and manage restaurant accounts</li>
        <li>Verify restaurant registration details</li>
        <li>Display restaurant menus to customers</li>
        <li>Receive and manage food orders</li>
        <li>Process payments and settlements</li>
        <li>Provide restaurant partner support</li>
        <li>Send important service notifications</li>
        <li>Prevent fraud and unauthorized access</li>
        <li>Comply with applicable legal obligations</li>
      </ul>

      <h3>3. Restaurant Menu Information</h3>
      <p>
        Restaurant partners can upload food images,
        menu descriptions, prices and availability
        information through the application.
      </p>
      <p>
        This information may be displayed publicly
        on the Foodnati customer platform to allow
        customers to browse restaurants and place orders.
      </p>

      <h3>4. Location Information</h3>
      <p>
        Foodnati may collect restaurant business
        addresses and geographic coordinates to
        display restaurant locations, determine
        delivery availability and facilitate orders.
      </p>
      <p>
        Device location may be accessed when required
        for an application feature, subject to
        applicable permissions.
      </p>

      <h3>5. Banking and Payment Information</h3>
      <p>
        Restaurant bank account details may be
        collected to process settlements and
        maintain payment records.
      </p>
      <p>
        Access to sensitive financial information
        is restricted to authorized business
        purposes and personnel.
      </p>

      <h3>6. Information Sharing</h3>
      <p>
        We may share necessary restaurant and order
        information with customers, delivery partners,
        payment providers and authorized service
        providers for operating the platform.
      </p>
      <p>
        Information may also be disclosed when
        required by applicable law or valid
        legal processes.
      </p>

      <h3>7. Data Security</h3>
      <p>
        Foodnati uses appropriate technical and
        organizational safeguards intended to
        protect information against unauthorized
        access, alteration, disclosure and loss.
      </p>
      <p>
        However, no internet-based service can
        guarantee absolute security.
      </p>

      <h3>8. Restaurant Account Security</h3>
      <p>
        Restaurant partners are responsible for
        protecting their login credentials and
        preventing unauthorized account access.
      </p>
      <p>
        Any suspected unauthorized access should
        be reported through official Foodnati
        support channels.
      </p>

      <h3>9. Order and Transaction Records</h3>
      <p>
        Foodnati may maintain order details,
        transaction history, cancellations,
        refunds, settlement records and payment
        status information for operational,
        accounting and compliance purposes.
      </p>

      <h3>10. Data Retention</h3>
      <p>
        Restaurant partner information may be
        retained for as long as reasonably
        necessary to operate the platform,
        resolve disputes and comply with
        applicable legal obligations.
      </p>

      <h3>11. Restaurant Partner Rights</h3>
      <p>
        Subject to applicable law, restaurant
        partners may request access to, correction
        of or deletion of eligible personal
        information through official support channels.
      </p>
      <p>
        Some records may need to be retained
        for financial, regulatory or legal reasons.
      </p>

      <h3>12. Third-Party Services</h3>
      <p>
        Foodnati may use third-party providers
        for cloud hosting, data storage, mapping,
        payment processing and notifications.
      </p>
      <p>
        Relevant information may be processed
        by these providers as necessary to
        deliver their services.
      </p>

      <h3>13. Changes to This Policy</h3>
      <p>
        We may update this Privacy Policy to
        reflect changes in platform operations,
        privacy practices or legal requirements.
        Updated versions will be made available
        through appropriate channels.
      </p>

      <h3>14. Contact Us</h3>
      <p>
        For privacy questions, complaints or
        requests relating to restaurant partner
        information, please contact Foodnati
        through its official support channels.
      </p>
      <p>
        <strong>Cezonal Solutions Private Limited</strong>
      </p>
      <p>
        <span class="fn-policy-brand">Foodnati</span>
        Restaurant Partner Platform
      </p>

      <h3>15. Menu Pricing and Foodnati Service Charges</h3>
      <p>
        Restaurant partners are responsible for
        setting their own food item prices on
        the Foodnati platform.
      </p>
      <p>
        Foodnati may list food items at a
        <strong>higher price</strong> than the
        restaurant's submitted price but will
        not reduce the submitted price without
        authorization.
      </p>
      <p>
        Foodnati may deduct a service charge
        of <strong>₹5 to ₹10 per item</strong>
        from the restaurant's submitted price,
        as agreed with the restaurant partner.
      </p>
      <p>
        Any additional amount charged above
        the restaurant's submitted price by
        Foodnati shall belong to Foodnati.
      </p>
      <p>
        The restaurant partner shall receive
        the applicable settlement amount after
        agreed service charges and any other
        disclosed deductions.
      </p>

      <h3>16. Order ID Verification and Handover Responsibility</h3>
      <p>
        Restaurant partners must verify the
        <strong>Order ID</strong> displayed in
        the Foodnati Restaurant Partner
        application before handing over food
        orders to delivery partners.
      </p>
      <p>
        The restaurant partner must ensure
        that the Order ID shown by the
        delivery partner matches the Order ID
        displayed in the restaurant application.
      </p>
      <p>
        Food orders must only be handed over
        after successful Order ID verification.
      </p>
      <p>
        If a restaurant partner hands over
        an order without verifying the
        Order ID, the restaurant partner
        may be held responsible for any
        resulting incorrect handover,
        missing order or related loss.
      </p>
      <p>
        Foodnati shall not be responsible
        for losses arising solely from
        the restaurant partner's failure
        to follow the required Order ID
        verification procedure, to the
        extent permitted by applicable law.
      </p>
    `;

    // TELUGU PRIVACY POLICY
    const teluguContent = `
      <p class="fn-policy-date">
        చివరిగా నవీకరించిన తేదీ: 04 నవంబర్ 2026
      </p>

      <p>
        <span class="fn-policy-brand">Foodnati</span>
        రెస్టారెంట్ పార్టనర్ ప్లాట్‌ఫామ్‌కు స్వాగతం.
        Foodnati అనేది Cezonal Solutions Private Limited
        ద్వారా నిర్వహించబడుతుంది. మా రెస్టారెంట్ భాగస్వాముల
        వ్యక్తిగత మరియు వ్యాపార సమాచార గోప్యతను
        కాపాడటానికి మేము కట్టుబడి ఉన్నాము.
      </p>

      <h3>1. మేము సేకరించే సమాచారం</h3>
      <p>
        Foodnati రెస్టారెంట్ పార్టనర్ యాప్‌లో రిజిస్టర్
        చేసుకున్నప్పుడు లేదా యాప్ ఉపయోగించినప్పుడు
        కింది సమాచారాన్ని సేకరించవచ్చు.
      </p>
      <ul>
        <li>రెస్టారెంట్ పేరు మరియు వ్యాపార చిరునామా</li>
        <li>యజమాని లేదా మేనేజర్ పేరు, మొబైల్ నంబర్</li>
        <li>రెస్టారెంట్ లొకేషన్ మరియు పని వేళలు</li>
        <li>ఫుడ్ మెనూ, ఫోటోలు, వివరణలు మరియు ధరలు</li>
        <li>అందించినట్లయితే FSSAI వివరాలు</li>
        <li>వర్తించే చోట GST మరియు PAN వివరాలు</li>
        <li>బ్యాంక్ ఖాతా మరియు సెటిల్‌మెంట్ వివరాలు</li>
        <li>కస్టమర్ ఆర్డర్లు మరియు లావాదేవీల సమాచారం</li>
        <li>డివైస్ మరియు యాప్ వినియోగ సమాచారం</li>
      </ul>

      <h3>2. సమాచారాన్ని ఎలా ఉపయోగిస్తాము</h3>
      <p>
        <span class="fn-policy-brand">Foodnati</span>
        సేకరించిన సమాచారాన్ని కింది అవసరాల కోసం
        ఉపయోగించవచ్చు.
      </p>
      <ul>
        <li>రెస్టారెంట్ ఖాతాలను సృష్టించడం మరియు నిర్వహించడం</li>
        <li>రెస్టారెంట్ రిజిస్ట్రేషన్ వివరాలను ధృవీకరించడం</li>
        <li>కస్టమర్లకు రెస్టారెంట్ మెనూ చూపించడం</li>
        <li>ఫుడ్ ఆర్డర్లను స్వీకరించడం మరియు నిర్వహించడం</li>
        <li>చెల్లింపులు మరియు సెటిల్‌మెంట్లు చేయడం</li>
        <li>రెస్టారెంట్ పార్టనర్లకు సహాయం అందించడం</li>
        <li>ముఖ్యమైన నోటిఫికేషన్లు పంపించడం</li>
        <li>మోసాలు మరియు అనధికార యాక్సెస్‌ను నివారించడం</li>
        <li>చట్టపరమైన అవసరాలను పాటించడం</li>
      </ul>

      <h3>3. రెస్టారెంట్ మెనూ సమాచారం</h3>
      <p>
        రెస్టారెంట్ పార్టనర్లు ఫుడ్ ఫోటోలు, మెనూ వివరాలు,
        ధరలు మరియు స్టాక్ అందుబాటు సమాచారాన్ని
        యాప్‌లో అప్‌లోడ్ చేయవచ్చు.
      </p>
      <p>
        కస్టమర్లు రెస్టారెంట్లను చూసి ఆర్డర్ చేయడానికి
        ఈ సమాచారాన్ని Foodnati కస్టమర్ యాప్‌లో
        చూపించవచ్చు.
      </p>

      <h3>4. లొకేషన్ సమాచారం</h3>
      <p>
        రెస్టారెంట్ చిరునామా మరియు లొకేషన్ వివరాలను
        రెస్టారెంట్‌ను చూపించడానికి, డెలివరీ అందుబాటును
        నిర్ణయించడానికి మరియు ఆర్డర్ల నిర్వహణకు
        ఉపయోగించవచ్చు.
      </p>
      <p>
        యాప్‌లో అవసరమైన ఫీచర్ల కోసం మాత్రమే,
        వర్తించే అనుమతులకు అనుగుణంగా డివైస్
        లొకేషన్‌ను యాక్సెస్ చేయవచ్చు.
      </p>

      <h3>5. బ్యాంకింగ్ మరియు చెల్లింపు సమాచారం</h3>
      <p>
        రెస్టారెంట్‌కు చెల్లింపులు చేయడానికి మరియు
        సెటిల్‌మెంట్ రికార్డులను నిర్వహించడానికి
        బ్యాంక్ ఖాతా వివరాలను సేకరించవచ్చు.
      </p>
      <p>
        ఈ సమాచారాన్ని అనుమతించబడిన వ్యాపార
        అవసరాల కోసం మాత్రమే ఉపయోగించడానికి
        యాక్సెస్ పరిమితం చేయబడుతుంది.
      </p>

      <h3>6. సమాచారాన్ని ఇతరులతో పంచుకోవడం</h3>
      <p>
        Foodnati సేవలను నిర్వహించడానికి అవసరమైన
        రెస్టారెంట్ మరియు ఆర్డర్ సమాచారాన్ని
        కస్టమర్లు, డెలివరీ పార్టనర్లు, పేమెంట్ సంస్థలు
        మరియు అనుమతించబడిన సేవా సంస్థలతో
        పంచుకోవచ్చు.
      </p>
      <p>
        చట్టపరంగా అవసరమైనప్పుడు కూడా
        సమాచారాన్ని అందించవచ్చు.
      </p>

      <h3>7. డేటా భద్రత</h3>
      <p>
        రెస్టారెంట్ సమాచారాన్ని అనధికార యాక్సెస్,
        మార్పులు, బహిర్గతం మరియు నష్టం నుంచి
        రక్షించడానికి తగిన సాంకేతిక మరియు
        నిర్వహణ భద్రతా చర్యలను ఉపయోగిస్తాము.
      </p>
      <p>
        అయితే ఇంటర్నెట్ ఆధారిత సేవల్లో
        పూర్తి భద్రతకు హామీ ఇవ్వలేము.
      </p>

      <h3>8. రెస్టారెంట్ ఖాతా భద్రత</h3>
      <p>
        రెస్టారెంట్ పార్టనర్లు తమ లాగిన్ వివరాలను
        సురక్షితంగా ఉంచుకోవాలి. అనధికార వ్యక్తులు
        ఖాతాను ఉపయోగించకుండా జాగ్రత్తపడాలి.
      </p>
      <p>
        అనుమానాస్పద యాక్సెస్ గుర్తించినప్పుడు
        Foodnati అధికారిక సపోర్ట్‌ను సంప్రదించాలి.
      </p>

      <h3>9. ఆర్డర్లు మరియు లావాదేవీల రికార్డులు</h3>
      <p>
        Foodnati ఆర్డర్ వివరాలు, చెల్లింపుల స్థితి,
        రద్దయిన ఆర్డర్లు, రీఫండ్లు, సెటిల్‌మెంట్లు
        మరియు ఇతర లావాదేవీల రికార్డులను
        వ్యాపార నిర్వహణ, అకౌంటింగ్ మరియు
        చట్టపరమైన అవసరాల కోసం భద్రపరచవచ్చు.
      </p>

      <h3>10. డేటాను నిల్వ ఉంచే కాలం</h3>
      <p>
        Foodnati సేవలను నిర్వహించడానికి,
        వివాదాలను పరిష్కరించడానికి మరియు
        చట్టపరమైన అవసరాలను పాటించడానికి
        అవసరమైనంత కాలం రెస్టారెంట్ పార్టనర్ల
        సమాచారాన్ని నిల్వ ఉంచవచ్చు.
      </p>

      <h3>11. రెస్టారెంట్ పార్టనర్ల హక్కులు</h3>
      <p>
        వర్తించే చట్టాలకు అనుగుణంగా రెస్టారెంట్
        పార్టనర్లు తమ వ్యక్తిగత సమాచారాన్ని
        చూడటానికి, సరిచేయడానికి లేదా అర్హత ఉన్న
        సమాచారాన్ని తొలగించమని అభ్యర్థించవచ్చు.
      </p>
      <p>
        కొన్ని ఆర్థిక మరియు చట్టపరమైన రికార్డులను
        తప్పనిసరిగా నిల్వ ఉంచాల్సి రావచ్చు.
      </p>

      <h3>12. థర్డ్ పార్టీ సేవలు</h3>
      <p>
        Foodnati క్లౌడ్ హోస్టింగ్, డేటా స్టోరేజ్,
        మ్యాప్స్, పేమెంట్లు మరియు నోటిఫికేషన్ల కోసం
        ఇతర సేవా సంస్థలను ఉపయోగించవచ్చు.
      </p>
      <p>
        అవసరమైన సమాచారాన్ని ఆ సంస్థలు
        తమ సేవలను అందించడానికి ప్రాసెస్ చేయవచ్చు.
      </p>

      <h3>13. ఈ విధానంలో మార్పులు</h3>
      <p>
        ప్లాట్‌ఫామ్ నిర్వహణ, గోప్యతా పద్ధతులు
        లేదా చట్టపరమైన అవసరాల్లో మార్పులు వచ్చినప్పుడు
        Foodnati ఈ విధానాన్ని నవీకరించవచ్చు.
        కొత్త విధానాన్ని తగిన మార్గాల్లో అందుబాటులో
        ఉంచుతాము.
      </p>

      <h3>14. మమ్మల్ని సంప్రదించండి</h3>
      <p>
        గోప్యతకు సంబంధించిన ప్రశ్నలు, ఫిర్యాదులు
        లేదా వ్యక్తిగత సమాచారానికి సంబంధించిన
        అభ్యర్థనల కోసం Foodnati అధికారిక
        సపోర్ట్‌ను సంప్రదించండి.
      </p>
      <p>
        <strong>Cezonal Solutions Private Limited</strong>
      </p>
      <p>
        <span class="fn-policy-brand">Foodnati</span>
        రెస్టారెంట్ పార్టనర్ ప్లాట్‌ఫామ్
      </p>

      <h3>15. ఫుడ్ ధరలు మరియు Foodnati సర్వీస్ ఛార్జీలు</h3>
      <p>
        రెస్టారెంట్ పార్టనర్లు తమ ఫుడ్ ఐటమ్స్ ధరలను
        స్వయంగా నిర్ణయించుకోవచ్చు.
      </p>
      <p>
        రెస్టారెంట్ నిర్ణయించిన ధర కంటే
        <strong>Foodnati ఎక్కువ ధరకు</strong>
        ఫుడ్ ఐటమ్స్‌ను కస్టమర్లకు చూపించవచ్చు.
        అయితే రెస్టారెంట్ అనుమతి లేకుండా
        వారు నిర్ణయించిన ధరను తగ్గించదు.
      </p>
      <p>
        రెస్టారెంట్ పార్టనర్‌తో అంగీకరించిన విధంగా,
        రెస్టారెంట్ నిర్ణయించిన ధర నుంచి
        <strong>ప్రతి ఫుడ్ ఐటమ్‌కు ₹5 నుంచి ₹10 వరకు</strong>
        సర్వీస్ ఛార్జీని Foodnati తీసుకోవచ్చు.
      </p>
      <p>
        రెస్టారెంట్ నిర్ణయించిన ధర కంటే Foodnati
        అదనంగా నిర్ణయించిన మొత్తం పూర్తిగా
        <strong>Foodnati కి చెందుతుంది.</strong>
      </p>
      <p>
        అంగీకరించిన సర్వీస్ ఛార్జీలు మరియు
        ముందుగా తెలియజేసిన ఇతర తగ్గింపుల
        తర్వాత మిగిలిన సెటిల్‌మెంట్ మొత్తాన్ని
        రెస్టారెంట్ పార్టనర్‌కు చెల్లిస్తాము.
      </p>

      <h3>16. ఆర్డర్ ID ధృవీకరణ మరియు ఫుడ్ అప్పగించే బాధ్యత</h3>
      <p>
        డెలివరీ పార్టనర్‌కు ఫుడ్ ఆర్డర్ ఇచ్చే ముందు,
        రెస్టారెంట్ పార్టనర్ తప్పనిసరిగా
        <strong>Order ID</strong> చెక్ చేయాలి.
      </p>
      <p>
        డెలివరీ పార్టనర్ చూపించిన Order ID,
        రెస్టారెంట్ పార్టనర్ యాప్‌లో ఉన్న
        Order IDతో సరిపోతుందో లేదో
        ధృవీకరించుకోవాలి.
      </p>
      <p>
        Order ID సరిపోయిన తర్వాత మాత్రమే
        ఫుడ్ ఆర్డర్‌ను డెలివరీ పార్టనర్‌కు
        అప్పగించాలి.
      </p>
      <p>
        Order ID చెక్ చేయకుండా ఫుడ్ ఆర్డర్
        అప్పగించడం వల్ల తప్పు వ్యక్తికి ఆర్డర్
        ఇవ్వడం, ఆర్డర్ మిస్ అవడం లేదా
        ఇతర నష్టం జరిగితే, దానికి రెస్టారెంట్
        పార్టనర్ బాధ్యత వహించాల్సి రావచ్చు.
      </p>
      <p>
        రెస్టారెంట్ పార్టనర్ Order ID ధృవీకరణ
        ప్రక్రియను పాటించకపోవడం వల్ల మాత్రమే
        జరిగిన నష్టాలకు, వర్తించే చట్టాలు
        అనుమతించే మేరకు,
        <strong>Foodnati బాధ్యత వహించదు.</strong>
      </p>
    `;

    document.getElementById("fnEnglishPolicy").innerHTML = englishContent;
    document.getElementById("fnTeluguPolicy").innerHTML = teluguContent;

    // NAVIGATION
    const privacyOption = document.getElementById("fnOpenPrivacy");
    const englishPolicy = document.getElementById("fnEnglishPolicy");
    const teluguPolicy = document.getElementById("fnTeluguPolicy");
    const englishBtn = document.getElementById("fnEnglishBtn");
    const teluguBtn = document.getElementById("fnTeluguBtn");
    const privacyTitle = document.getElementById("fnPrivacyTitle");
    const policyScroll = document.getElementById("fnPolicyScroll");

    let currentPage = null;

    function showPage(page) {
      otherPage.classList.remove("fn-active");
      privacyPage.classList.remove("fn-active");

      page.classList.add("fn-active");
      currentPage = page;

      const scrollBody = page.querySelector(".fn-policy-body");
      if (scrollBody) scrollBody.scrollTop = 0;
    }

    function closePages() {
      otherPage.classList.remove("fn-active");
      privacyPage.classList.remove("fn-active");
      currentPage = null;
    }

    function goBack() {
      if (currentPage === privacyPage) {
        showPage(otherPage);
      } else if (currentPage === otherPage) {
        closePages();
      }
    }

    function setLanguage(language) {
      const isTelugu = language === "te";

      englishPolicy.hidden = isTelugu;
      teluguPolicy.hidden = !isTelugu;

      englishBtn.classList.toggle("fn-selected", !isTelugu);
      teluguBtn.classList.toggle("fn-selected", isTelugu);

      englishBtn.setAttribute("aria-pressed", String(!isTelugu));
      teluguBtn.setAttribute("aria-pressed", String(isTelugu));

      privacyTitle.textContent = isTelugu
        ? "గోప్యతా విధానం"
        : "Privacy Policy";

      policyScroll.scrollTop = 0;
    }

    function keyboardClick(element, callback) {
      element.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          callback();
        }
      });
    }

    menu.addEventListener("click", function () {
      showPage(otherPage);
    });

    keyboardClick(menu, function () {
      showPage(otherPage);
    });

    privacyOption.addEventListener("click", function () {
      showPage(privacyPage);
    });

    keyboardClick(privacyOption, function () {
      showPage(privacyPage);
    });

    englishBtn.addEventListener("click", function () {
      setLanguage("en");
    });

    teluguBtn.addEventListener("click", function () {
      setLanguage("te");
    });

    document.getElementById("fnOtherBack")
      .addEventListener("click", closePages);

    document.getElementById("fnPrivacyBack")
      .addEventListener("click", goBack);

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && currentPage) {
        goBack();
      }
    });

    // ANDROID WEBVIEW BACK SUPPORT
    window.foodnatiPrivacyBack = function () {
      if (!currentPage) return false;
      goBack();
      return true;
    };

    setLanguage("en");
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initializeFoodnatiPolicy,
      { once: true }
    );
  } else {
    initializeFoodnatiPolicy();
  }

})();