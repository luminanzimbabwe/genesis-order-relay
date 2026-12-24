/* Njere — Genesis AI assistant widget for static portals.
 * Branded only as Njere / Luminan Laboratories. No provider names are shown.
 * Works for guests (public guide mode) and can hand real issues to support.
 */
(function () {
  if (window.__njereWidgetLoaded) return;
  window.__njereWidgetLoaded = true;

  var isFile = window.location.protocol === 'file:';
  var API = (window.GENESIS_AI_API || (isFile ? 'https://www.genesiszimbabwe.com/api/genesis-ai' : '/api/genesis-ai')).replace(/\/+$/, '');
  var SUPPORT_API = API.replace(/\/genesis-ai$/, '') + '/inventory/support';
  var LOGO = window.GENESIS_AI_LOGO || '/luminan-mark.png';

  function detectContext() {
    if (window.GENESIS_AI_CONTEXT) return window.GENESIS_AI_CONTEXT;
    var h = (window.location.hostname || '').toLowerCase();
    var p = (window.location.pathname || '').toLowerCase();
    if (h.indexOf('supplier') === 0) return 'supplier_portal';
    if (h.indexOf('internal') === 0) return 'internal_dashboard';
    if (h.indexOf('order-relay') === 0 || h.indexOf('relay') === 0) return 'order_relay';
    if (p.indexOf('/order-relay') === 0) return 'order_relay';
    if (h.indexOf('pos.') === 0) return 'pos';
    if (h.indexOf('manage.') === 0) return 'management';
    return 'company_portal';
  }
  var CTX = detectContext();
  if (CTX === 'company_portal' && /genesis-zenith|chat\.html/i.test(window.location.pathname)) {
    // standalone AI page still uses the public company-portal assistant
    CTX = 'company_portal';
  }

  function currentScreenName() {
    if (window.GENESIS_AI_SCREEN) return window.GENESIS_AI_SCREEN;
    try {
      if (typeof currentScreen === 'string' && currentScreen) return currentScreen;
    } catch (e) {}
    var active = document.querySelector('.nav-item.active[data-page], .sidebar-nav .active[data-page], .nav-item.active');
    if (active) {
      var page = active.getAttribute('data-page');
      if (page) return page;
      var label = (active.textContent || '').replace(/\s+/g, ' ').trim();
      if (label) return label.slice(0, 80);
    }
    var path = window.location.pathname || '';
    var heading = document.querySelector('h1, h2, .page-title');
    var title = heading ? (heading.textContent || '').replace(/\s+/g, ' ').trim() : '';
    if (CTX === 'company_portal' || CTX === 'order_relay' || CTX === 'supplier_portal') {
      return path || title || (document.title || '');
    }
    return title || path || (document.title || '');
  }

  function currentScreenLabel() {
    var active = document.querySelector('.nav-item.active, .sidebar-nav .active');
    if (active) {
      var label = (active.textContent || '').replace(/\s+/g, ' ').trim();
      if (label) return label.slice(0, 100);
    }
    var heading = document.querySelector('h1, h2, .page-title');
    if (heading) {
      var text = (heading.textContent || '').replace(/\s+/g, ' ').trim();
      if (text) return text.slice(0, 100);
    }
    return (document.title || '').slice(0, 100);
  }

  function appContextForRequest() {
    var path = window.location.pathname || '';
    var query = {};
    try {
      var sp = new URLSearchParams(window.location.search || '');
      var allowed = ['branch_id', 'branch', 'company_id', 'company', 'business', 'supplier_id', 'order_id', 'table', 'period', 'status', 'search', 'q'];
      allowed.forEach(function (k) { if (sp.get(k)) query[k] = String(sp.get(k)).slice(0, 100); });
    } catch (e) {}
    var selectedBranch = null;
    var branchId = query.branch_id || '';
    if (branchId) selectedBranch = { id: branchId, name: query.branch || '' };
    var selectedEntity = {};
    ['company_id', 'company', 'business', 'supplier_id', 'order_id', 'table'].forEach(function (k) {
      if (query[k]) selectedEntity[k] = query[k];
    });
    var liveScreen = currentScreenName();
    var network = { source: 'browser' };
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') network.online = navigator.onLine;
      var conn = typeof navigator !== 'undefined' ? (navigator.connection || navigator.mozConnection || navigator.webkitConnection) : null;
      if (conn) {
        if (conn.effectiveType) network.effective_type = conn.effectiveType;
        if (conn.type) network.type = conn.type;
        if (typeof conn.downlink === 'number') network.downlink_mbps = conn.downlink;
        if (typeof conn.rtt === 'number') network.rtt_ms = conn.rtt;
        if (typeof conn.saveData === 'boolean') network.save_data = conn.saveData;
      }
    } catch (e) {}
    var ctx = {
      app: CTX,
      current_screen: liveScreen,
      screen_label: currentScreenLabel(),
      page_path: path,
      platform: 'web',
      client_time: new Date().toISOString(),
      client_timezone: (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })(),
      selected_branch: selectedBranch,
      selected_branch_id: branchId || null,
      filters: query,
      selected_entity: selectedEntity,
      recent_activity: [],
      network: network,
      pwa: currentPwaContext(),
      language: UI_LANG
    };
    if (window.GENESIS_AI_APP_CONTEXT && typeof window.GENESIS_AI_APP_CONTEXT === 'object') {
      try {
        Object.keys(window.GENESIS_AI_APP_CONTEXT).forEach(function (k) { ctx[k] = window.GENESIS_AI_APP_CONTEXT[k]; });
      } catch (e) {}
    }
    return ctx;
  }
  var screenName = currentScreenName();

  function getLang() { try { return (window.localStorage && window.localStorage.getItem('njere_language')) || 'en'; } catch (e) { return 'en'; } }
  function setLang(v) { try { if (window.localStorage) window.localStorage.setItem('njere_language', v); } catch (e) {} }
  var UI_LANG = getLang();
  var WIDGET_TEXT = {
    en: { placeholder: 'Ask Njere about any Genesis app or screen...', listen: '🔊 Listen', welcome: "I'm Njere, the Genesis AI assistant. Ask me anything about Genesis POS, business management, features, pricing, hardware, registration or any screen." },
    sn: { placeholder: 'Bvunza Njere nezvemutambo weGenesis...', listen: '🔊 Teerera', welcome: "Ndini Njere, mubatsiri weGenesis AI. Bvunza chero chinhu pamusoro peGenesis POS, bhizinesi, mari, kana chero chikamu." },
    nd: { placeholder: 'Buza uNjere ngomdlalo weGenesis...', listen: '🔊 Lalela', welcome: "NginguNjere, umsizi weGenesis AI. Buza noma yini ngeGenesis POS, ibhizinisi, intengo, noma isikrini." }
  };
  function uiText(key) { var l = WIDGET_TEXT[UI_LANG] || WIDGET_TEXT.en; return l[key] || WIDGET_TEXT.en[key] || ''; }

  function detectPwaContext() {
    var hasWindow = typeof window !== 'undefined';
    var hasNav = typeof navigator !== 'undefined';
    var ua = hasNav ? String(navigator.userAgent || '') : '';
    var lower = ua.toLowerCase();
    var installed = false, displayMode = 'browser';
    try {
      if (hasWindow && typeof window.matchMedia === 'function') {
        if (window.matchMedia('(display-mode: standalone)').matches) { installed = true; displayMode = 'standalone'; }
        else if (window.matchMedia('(display-mode: fullscreen)').matches) { installed = true; displayMode = 'fullscreen'; }
        else if (window.matchMedia('(display-mode: minimal-ui)').matches) { installed = true; displayMode = 'minimal-ui'; }
      }
      if (hasNav && navigator.standalone === true) { installed = true; displayMode = 'standalone'; }
    } catch (e) {}
    var isIOS = /iphone|ipad|ipod/.test(lower) || (hasNav && navigator.platform === 'MacIntel' && Number(navigator.maxTouchPoints || 0) > 1);
    var isAndroid = /android/.test(lower);
    var browser = 'other';
    if (/samsungbrowser/.test(lower)) browser = 'samsung';
    else if (/edg\//.test(lower)) browser = 'edge';
    else if (/opr\/|opera/.test(lower)) browser = 'opera';
    else if (/firefox|fxios/.test(lower)) browser = 'firefox';
    else if (/crios|chrome|chromium/.test(lower)) browser = 'chrome';
    else if (/safari/.test(lower)) browser = 'safari';
    var os = 'other';
    if (isIOS) os = 'ios';
    else if (isAndroid) os = 'android';
    else if (/windows/.test(lower)) os = 'windows';
    else if (/mac os x|macintosh/.test(lower)) os = 'macos';
    else if (/linux/.test(lower)) os = 'linux';
    var inApp = /; wv\)|fban|fbav|instagram|micromessenger|line\/|tiktok|twitter|linkedin/i.test(lower);
    return { installed: installed, can_prompt: false, browser: browser, os: os, in_app_browser: inApp, display_mode: displayMode };
  }

  function currentPwaContext() {
    var info = detectPwaContext();
    try {
      var bridge = typeof window !== 'undefined' ? window.GenesisPwa : null;
      if (bridge) {
        if (typeof bridge.canPrompt === 'function') info.can_prompt = !!bridge.canPrompt();
        if (typeof bridge.isStandalone === 'function' && bridge.isStandalone()) {
          info.installed = true; info.display_mode = 'standalone'; info.can_prompt = false;
        }
      }
    } catch (e) {}
    return info;
  }

  var widgetDeferredPwaPrompt = null;
  if (typeof window !== 'undefined' && !window.GenesisPwa) {
    window.addEventListener('beforeinstallprompt', function (e) {
      try { e.preventDefault(); } catch (err) {}
      widgetDeferredPwaPrompt = e;
    });
    window.addEventListener('appinstalled', function () { widgetDeferredPwaPrompt = null; });
    window.GenesisPwa = {
      getState: function () {
        var info = detectPwaContext();
        info.can_prompt = !!widgetDeferredPwaPrompt && !info.installed;
        return info;
      },
      canPrompt: function () { return !!widgetDeferredPwaPrompt && !detectPwaContext().installed; },
      isStandalone: function () { return detectPwaContext().installed; },
      install: async function () {
        var info = detectPwaContext();
        if (info.installed) return { ok: true, outcome: 'installed' };
        var evt = widgetDeferredPwaPrompt;
        if (!evt) return { ok: false, outcome: 'unavailable' };
        widgetDeferredPwaPrompt = null;
        try {
          evt.prompt();
          var res = await Promise.race([
            evt.userChoice,
            new Promise(function (resolve) { setTimeout(function () { resolve({ outcome: 'stale' }); }, 6000); }),
          ]);
          if (res && res.outcome === 'accepted') return { ok: true, outcome: 'accepted' };
          if (res && res.outcome === 'dismissed') return { ok: false, outcome: 'dismissed' };
          return { ok: false, outcome: 'unavailable' };
        } catch (e) { return { ok: false, outcome: 'unavailable' }; }
      },
    };
  }

  var SUGGESTIONS = {
    company_portal: ['What is Genesis?', 'How much does it cost?', 'How do I register my business?', 'Install the app on this device'],
    supplier_portal: ['How do I register as a supplier?', 'How do I view purchase orders?', 'How do I update my catalog?', 'How do I contact support?'],
    order_relay: ['How do I place an order?', 'What payment methods can I use?', 'How do I track my order?'],
    internal_dashboard: ['What screens are in the Internal Dashboard?', 'How do I find a company?', 'How do I check system health?'],
    management: ['How do I create a company account?', 'How do I log in?', 'Install the app on this device', 'What is Njere?'],
    pos: ['How do I log in to the POS?', 'Install the app on this device', 'How do I process a sale?', 'How do I refund a sale?'],
  };
  var DEFAULT_SUGGESTIONS = SUGGESTIONS[CTX] || SUGGESTIONS.company_portal;

  var css = document.createElement('style');
  css.textContent = `
  .njere-fab{position:fixed;right:20px;bottom:20px;z-index:100000;display:flex;align-items:center;gap:7px;background:#0A1628;border:1px solid rgba(103,232,249,.65);border-radius:26px;padding:7px 14px 7px 8px;cursor:pointer;box-shadow:0 5px 22px rgba(103,232,249,.28);font-family:inherit;transition:transform .15s,box-shadow .15s}
  .njere-fab:hover{transform:translateY(-2px);box-shadow:0 8px 28px rgba(103,232,249,.42)}
  .njere-fab img{width:26px;height:26px;display:block;border-radius:50%}
  .njere-fab span{color:#E2E8F0;font-size:13px;font-weight:800;letter-spacing:.3px}
  .njere-shell{position:fixed;inset:0;z-index:100001;display:none;background:rgba(2,8,23,.55);font-family:'Inter','Segoe UI',system-ui,-apple-system,sans-serif}
  .njere-shell.open{display:flex;align-items:flex-end;justify-content:flex-end;padding:18px}
  .njere-panel{width:min(420px,100%);height:min(680px,calc(100vh - 36px));background:#0A1628;border:1px solid #334155;border-radius:20px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 24px 70px rgba(0,0,0,.55);transform:translateY(12px);opacity:.96}
  .njere-head{display:flex;align-items:center;gap:10px;padding:12px 14px;background:#1A2744;border-bottom:1px solid #334155}
  .njere-head img{width:36px;height:36px;border-radius:50%;background:#0F172A}
  .njere-title{color:#F1F5F9;font-size:15px;font-weight:800;line-height:1.1}
  .njere-sub{color:#67E8F9;font-size:10.5px;margin-top:2px}
  .njere-head-actions{margin-left:auto;display:flex;gap:6px}
  .njere-hbtn{width:30px;height:30px;border-radius:50%;border:0;background:#0F172A;color:#CBD5E1;cursor:pointer;font-size:15px;display:flex;align-items:center;justify-content:center}
  .njere-hbtn:hover{background:#334155;color:#fff}
  .njere-msgs{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:9px;background:#0A1628}
  .njere-row{display:flex;gap:7px;align-items:flex-end;max-width:92%}
  .njere-row.user{align-self:flex-end;flex-direction:row-reverse}
  .njere-av{width:26px;height:26px;border-radius:50%;background:#2563EB;color:#fff;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;flex:0 0 26px}
  .njere-row.user .njere-av{background:#F59E0B;color:#0A1628}
  .njere-bub{padding:10px 13px;border-radius:15px;font-size:13.5px;line-height:1.5;white-space:pre-wrap;word-break:break-word}
  .njere-bub a{color:#67E8F9;text-decoration:underline;word-break:break-word}
  .njere-bub a:hover{color:#A5F3FC}
  .njere-actions{display:flex;flex-wrap:wrap;gap:5px;padding:0 14px 8px;background:#0A1628}
  .njere-action{border:1px solid #60A5FA;background:rgba(37,99,235,.25);color:#BFDBFE;border-radius:10px;padding:6px 10px;font-size:11px;font-weight:800;cursor:pointer;text-decoration:none}
  .njere-action:hover{background:rgba(37,99,235,.45);color:#fff}
  .njere-mini-copy{margin-top:6px;display:inline-block;border:0;background:rgba(148,163,184,.16);color:#CBD5E1;font-size:10px;font-weight:700;padding:3px 7px;border-radius:7px;cursor:pointer;font-family:inherit}
  .njere-mini-copy:hover{color:#fff;background:rgba(148,163,184,.3)}
  .njere-media{display:flex;flex-wrap:wrap;gap:7px;margin-top:8px;padding-right:14px}
  .njere-media-card{width:calc(50% - 4px);box-sizing:border-box;background:#1E293B;border:1px solid #334155;border-radius:12px;padding:6px}
  .njere-media-card.video{width:100%}
  .njere-media-card img{width:100%;height:130px;object-fit:contain;background:#0F172A;border-radius:8px;display:block}
  .njere-media-card video{width:100%;max-height:240px;background:#000;border-radius:8px;display:block}
  .njere-media-cap{color:#CBD5E1;font-size:10.5px;font-weight:700;margin-top:5px}
  .njere-media-dl{display:block;margin-top:5px;padding:5px 7px;text-align:center;border-radius:7px;background:rgba(37,99,235,.3);border:1px solid #60A5FA;color:#DBEAFE;font-size:10.5px;font-weight:800;text-decoration:none}
  .njere-media-dl:hover{background:rgba(37,99,235,.5);color:#fff}
  .njere-row.ai .njere-bub{background:#1E293B;color:#F1F5F9;border:1px solid #334155;border-bottom-left-radius:4px}
  .njere-row.user .njere-bub{background:#2563EB;color:#fff;border-bottom-right-radius:4px}
  .njere-chips{display:flex;flex-wrap:wrap;gap:5px;padding:0 14px 8px;background:#0A1628}
  .njere-chip{border:1px solid #334155;background:#1E293B;color:#E2E8F0;border-radius:14px;padding:6px 11px;font-size:11px;font-weight:600;cursor:pointer;text-align:left}
  .njere-chip:hover{border-color:#67E8F9;color:#A5F3FC}
  .njere-typing{display:flex;gap:4px;padding:4px 2px}
  .njere-typing i{width:6px;height:6px;border-radius:50%;background:#67E8F9;animation:njereDot 1.2s infinite}
  .njere-typing i:nth-child(2){animation-delay:.18s}
  .njere-typing i:nth-child(3){animation-delay:.36s}
  @keyframes njereDot{0%,60%,100%{opacity:.25;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}
  .njere-banner{background:rgba(245,158,11,.16);border-top:1px solid rgba(245,158,11,.3);color:#FDE68A;font-size:11px;font-weight:600;padding:7px 14px;text-align:center}
  .njere-foot{padding:10px 12px 12px;background:#1A2744;border-top:1px solid #334155}
  .njere-inputwrap{display:flex;align-items:flex-end;gap:6px;background:#0F172A;border:1px solid #334155;border-radius:20px;padding:4px 4px 4px 12px}
  .njere-input{flex:1;background:transparent;border:0;outline:0;resize:none;color:#F1F5F9;font-size:13.5px;line-height:1.45;padding:8px 2px;max-height:96px;font-family:inherit}
  .njere-input::placeholder{color:#64748B}
  .njere-send{width:34px;height:34px;border-radius:50%;border:0;background:#2563EB;color:#fff;font-size:15px;cursor:pointer;flex:0 0 34px}
  .njere-send:disabled{opacity:.45;cursor:not-allowed}
  .njere-lang-btn{border:0;background:#0F172A;color:#67E8F9;cursor:pointer;font-size:10px;font-weight:900;padding:6px 7px;border-radius:8px;font-family:inherit}
  .njere-speak-btn{margin-top:6px;margin-right:5px;border:1px solid #60A5FA;background:rgba(96,165,250,.18);color:#BFDBFE;border-radius:8px;padding:4px 8px;font-size:10px;font-weight:700;cursor:pointer;font-family:inherit}
  .njere-pwa-btn{margin-top:7px;border:0;border-radius:9px;background:#0D9488;color:#fff;font-size:11.5px;font-weight:800;padding:8px 11px;cursor:pointer;font-family:inherit}
  .njere-pwa-btn:hover{background:#0F766E}
  .njere-pwa-btn:disabled{opacity:.75;cursor:default}
  .njere-pwa-btn.done{background:#166534}
  .njere-reg{margin:0 0 10px;background:#0F1E3A;border:1px solid #60A5FA;border-radius:14px;padding:12px;color:#E2E8F0;font-size:12.5px;line-height:1.45;max-width:94%}
  .njere-reg-title{font-weight:800;font-size:13.5px;color:#F8FAFC;margin-bottom:4px}
  .njere-reg-sub{color:#94A3B8;font-size:11.5px;margin-bottom:8px}
  .njere-reg-summary{color:#DBEAFE;background:rgba(37,99,235,.12);border:1px solid rgba(96,165,250,.3);border-radius:9px;padding:8px 10px;margin-bottom:8px;white-space:pre-wrap}
  .njere-reg input[type=password]{width:100%;box-sizing:border-box;background:#0A1628;border:1px solid #334155;border-radius:9px;color:#F1F5F9;padding:9px 10px;font-size:12.5px;font-family:inherit;outline:none;margin-bottom:7px}
  .njere-reg input[type=password]:focus{border-color:#67E8F9}
  .njere-reg-terms{display:flex;gap:7px;align-items:flex-start;font-size:11px;color:#CBD5E1;margin:2px 0 9px}
  .njere-reg-terms input{margin-top:2px}
  .njere-reg-terms a{color:#67E8F9;text-decoration:underline}
  .njere-reg-btns{display:flex;gap:7px;flex-wrap:wrap}
  .njere-reg-btn{border:0;border-radius:9px;padding:8px 12px;font-size:12px;font-weight:800;cursor:pointer;font-family:inherit}
  .njere-reg-btn.primary{background:#2563EB;color:#fff}
  .njere-reg-btn.primary:disabled{opacity:.5;cursor:not-allowed}
  .njere-reg-btn.ghost{background:rgba(148,163,184,.16);color:#E2E8F0}
  .njere-reg-msg{margin-top:8px;font-size:11.5px;color:#FDE68A;min-height:0}
  .njere-reg.njere-reg-success{border-color:#22C55E}
  .njere-reg.njere-reg-success .njere-reg-title{color:#86EFAC}
  .njere-reg-actions{display:flex;gap:7px;flex-wrap:wrap;margin-top:8px}
  .njere-reg-actions a{display:inline-block;padding:7px 11px;border-radius:8px;background:#2563EB;color:#fff;font-size:11.5px;font-weight:800;text-decoration:none}
  .njere-reg-actions a.ghost{background:rgba(148,163,184,.16);color:#E2E8F0}
  @media(max-width:640px){
    .njere-shell.open{padding:0;align-items:stretch}
    .njere-panel{width:100%;height:100%;border-radius:0;border:0}
    .njere-fab{right:14px;bottom:14px}
  }`;
  document.head.appendChild(css);

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  var fab = el('button', 'njere-fab');
  fab.type = 'button';
  fab.setAttribute('aria-label', 'Open Njere, the Genesis AI assistant');
  var fabImg = el('img'); fabImg.src = LOGO; fabImg.alt = ''; fabImg.onerror = function(){ this.style.display='none'; };
  fab.appendChild(fabImg); fab.appendChild(el('span', '', 'Njere'));
  document.body.appendChild(fab);

  var shell = el('div', 'njere-shell');
  shell.setAttribute('role', 'dialog');
  shell.setAttribute('aria-label', 'Njere AI assistant');
  var panel = el('div', 'njere-panel');
  var head = el('div', 'njere-head');
  var headImg = el('img'); headImg.src = LOGO; headImg.alt = ''; headImg.onerror = function(){ this.style.display='none'; };
  head.appendChild(headImg);
  var headText = el('div');
  headText.appendChild(el('div', 'njere-title', 'Njere'));
  headText.appendChild(el('div', 'njere-sub', 'Genesis AI · Luminan Laboratories'));
  head.appendChild(headText);
  var actions = el('div', 'njere-head-actions');
  var langBtn = el('button', 'njere-lang-btn', UI_LANG.toUpperCase()); langBtn.type = 'button'; langBtn.title = 'Change language'; langBtn.setAttribute('aria-label', 'Change language');
  var copyAllBtn = el('button', 'njere-hbtn', '⧉'); copyAllBtn.type = 'button'; copyAllBtn.title = 'Copy whole chat'; copyAllBtn.setAttribute('aria-label', 'Copy whole chat');
  var exportBtn = el('button', 'njere-hbtn', '⬇'); exportBtn.type = 'button'; exportBtn.title = 'Export chat as text'; exportBtn.setAttribute('aria-label', 'Export chat as text');
  var newBtn = el('button', 'njere-hbtn', '+'); newBtn.type = 'button'; newBtn.title = 'New chat'; newBtn.setAttribute('aria-label', 'New chat');
  var closeBtn = el('button', 'njere-hbtn', '✕'); closeBtn.type = 'button'; closeBtn.title = 'Close'; closeBtn.setAttribute('aria-label', 'Close Njere');
  actions.appendChild(langBtn); actions.appendChild(copyAllBtn); actions.appendChild(exportBtn); actions.appendChild(newBtn); actions.appendChild(closeBtn); head.appendChild(actions);
  var msgs = el('div', 'njere-msgs');
  var chips = el('div', 'njere-chips');
  var foot = el('div', 'njere-foot');
  var inputWrap = el('div', 'njere-inputwrap');
  var input = el('textarea', 'njere-input');
  input.rows = 1;
  input.placeholder = uiText('placeholder');
  input.maxLength = 2000;
  input.setAttribute('aria-label', 'Message Njere');
  var sendBtn = el('button', 'njere-send', '➤'); sendBtn.type = 'button'; sendBtn.disabled = true; sendBtn.setAttribute('aria-label', 'Send message');
  inputWrap.appendChild(input); inputWrap.appendChild(sendBtn); foot.appendChild(inputWrap);
  panel.appendChild(head); panel.appendChild(msgs); panel.appendChild(chips); panel.appendChild(foot); shell.appendChild(panel);
  document.body.appendChild(shell);

  var history = [];
  var transcript = [];
  var busy = false;
  var supportMode = false;
  var supportConvId = null;
  var supportEmail = '';
  var supportSince = null;
  var supportPoll = null;

  function scrollBottom() { msgs.scrollTop = msgs.scrollHeight; }
  function setBusy(v) { busy = v; sendBtn.disabled = v || !input.value.trim(); input.disabled = v; }

  var LINK_RE = /((?:https?:\/\/|www\.)[^\s<>()]+|(?:wa\.me|api\.whatsapp\.com)\/[^\s<>()]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|(?:\+[0-9][0-9\s\-()]{7,}[0-9]|0[0-9][0-9\s\-()]{7,}[0-9]))/g;
  var APP_LINKS = {
    management: 'https://manage.genesiszimbabwe.com/',
    pos: 'https://pos.genesiszimbabwe.com/',
    company_portal: 'https://genesiszimbabwe.com/',
    supplier_portal: 'https://supplier.genesiszimbabwe.com/',
    order_relay: 'https://genesiszimbabwe.com/order-relay.html',
    internal_dashboard: 'https://internal.genesiszimbabwe.com/',
  };
  function toHref(token) {
    if (/^https?:\/\//i.test(token)) return token;
    if (/^www\./i.test(token) || /^wa\.me\//i.test(token) || /^api\.whatsapp\.com\//i.test(token)) return 'https://' + token;
    if (/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(token)) return 'mailto:' + token;
    var phone = token.replace(/[^0-9+]/g, '');
    if (phone.replace(/[^0-9]/g, '').length >= 9) return 'tel:' + phone;
    return '';
  }
  function linkifyInto(bubble, text) {
    var value = String(text || '');
    var last = 0, m;
    LINK_RE.lastIndex = 0;
    while ((m = LINK_RE.exec(value)) !== null) {
      var raw = m[0];
      var tailMatch = raw.match(/[.,;:!?]+$/);
      var tail = tailMatch ? tailMatch[0] : '';
      var token = tail ? raw.slice(0, -tail.length) : raw;
      var href = toHref(token);
      if (!href) continue;
      if (m.index > last) bubble.appendChild(document.createTextNode(value.slice(last, m.index)));
      var a = document.createElement('a');
      a.href = href;
      a.textContent = token;
      if (/^https?:/i.test(href)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      bubble.appendChild(a);
      if (tail) bubble.appendChild(document.createTextNode(tail));
      last = m.index + raw.length;
    }
    if (last === 0) bubble.textContent = value;
    else if (last < value.length) bubble.appendChild(document.createTextNode(value.slice(last)));
  }

  function copyToClipboard(value) {
    var text = String(value == null ? '' : value);
    if (!text) return Promise.resolve(false);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () { return legacyCopy(text); });
      }
    } catch (e) {}
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.focus(); ta.select();
      var ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  }
  function flashButton(btn, label) {
    if (!btn) return;
    var old = btn.textContent;
    btn.textContent = label || 'Copied';
    setTimeout(function () { try { btn.textContent = old; } catch (e) {} }, 1500);
  }
  function transcriptText() {
    return transcript.map(function (m) { return (m.role === 'user' ? 'You' : 'Njere') + ':\n' + m.text; }).join('\n\n');
  }

  function speakText(text) {
    try {
      if (!window.speechSynthesis) return;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(text || '').replace(/https?:\/\/\S+/g, 'link').slice(0, 3500));
      var lower = String(text || '').toLowerCase();
      u.lang = UI_LANG === 'sn' || /mhoro|ndinoda|sei|shona/.test(lower) ? 'sn-ZW' : (UI_LANG === 'nd' || /sawubona|ngiyabonga|ngicela|ndebele/.test(lower) ? 'nd-ZW' : 'en-US');
      window.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function addMessage(role, text, actions, media, pwaInstall) {
    var row = el('div', 'njere-row ' + role);
    row.appendChild(el('div', 'njere-av', role === 'user' ? 'U' : 'N'));
    var bubble = el('div', 'njere-bub');
    linkifyInto(bubble, text || '');
    if (text) {
      var copyBtn = el('button', 'njere-mini-copy', '📋 Copy');
      copyBtn.type = 'button';
      copyBtn.setAttribute('aria-label', 'Copy this message');
      copyBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        copyToClipboard(text).then(function (ok) { if (ok) flashButton(copyBtn, 'Copied ✓'); });
      });
      bubble.appendChild(document.createElement('br'));
      bubble.appendChild(copyBtn);
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        var spk = el('button', 'njere-speak-btn', uiText('listen'));
        spk.type = 'button';
        spk.addEventListener('click', function (ev) { ev.stopPropagation(); speakText(text); });
        bubble.appendChild(spk);
      }
      transcript.push({ role: role, text: String(text) });
    }
    if (role === 'ai' && pwaInstall) {
      var pwaBtn = el('button', 'njere-pwa-btn', '📲 Install app on this device');
      pwaBtn.type = 'button';
      pwaBtn.setAttribute('aria-label', 'Install the Genesis app on this device');
      pwaBtn.addEventListener('click', async function (ev) {
        ev.stopPropagation();
        var bridge = typeof window !== 'undefined' ? window.GenesisPwa : null;
        if (!bridge || typeof bridge.install !== 'function') { pwaBtn.remove(); return; }
        pwaBtn.disabled = true;
        pwaBtn.textContent = 'Opening installer…';
        try {
          var res = await bridge.install();
          if (res && (res.ok || res.outcome === 'accepted' || res.outcome === 'installed')) {
            pwaBtn.textContent = '✅ Installed — open Genesis from your home screen';
            pwaBtn.classList.add('done');
            transcript.push({ role: 'ai', text: 'Genesis PWA installed on this device.' });
          } else if (res && res.outcome === 'dismissed') {
            pwaBtn.textContent = '📲 Try install again';
            pwaBtn.disabled = false;
          } else {
            pwaBtn.remove();
          }
        } catch (e) { pwaBtn.remove(); }
      });
      bubble.appendChild(pwaBtn);
    }
    row.appendChild(bubble);
    msgs.appendChild(row);
    if (role === 'ai' && Array.isArray(actions) && actions.length) {
      var box = el('div', 'njere-actions');
      actions.slice(0, 3).forEach(function (action) {
        var url = action && (action.url || APP_LINKS[action.app]);
        if (!url) return;
        var a = el('a', 'njere-action', '↗ ' + (action.label || ('Open ' + (action.title || 'screen'))));
        a.href = url;
        if (/^https?:/i.test(url)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
        box.appendChild(a);
      });
      if (box.children.length) msgs.appendChild(box);
    }
    if (role === 'ai' && Array.isArray(media) && media.length) {
      var grid = el('div', 'njere-media');
      media.forEach(function (item) {
        if (!item || !item.url) return;
        var card = el('div', 'njere-media-card' + (item.type === 'video' ? ' video' : ''));
        if (item.type === 'video') {
          var v = document.createElement('video');
          v.controls = true; v.playsInline = true; v.preload = 'metadata';
          if (item.poster) v.poster = item.poster;
          var src = document.createElement('source'); src.src = item.url; src.type = 'video/mp4';
          v.appendChild(src); card.appendChild(v);
        } else {
          var img = document.createElement('img');
          img.src = item.url; img.alt = item.alt || item.title || 'Genesis POS device'; img.loading = 'lazy';
          card.appendChild(img);
        }
        card.appendChild(el('div', 'njere-media-cap', item.title || 'Genesis POS device'));
        var dl = el('a', 'njere-media-dl', item.type === 'video' ? '⬇ Download video' : '⬇ Download photo');
        dl.href = item.url;
        if (item.filename) dl.setAttribute('download', item.filename);
        dl.target = '_blank'; dl.rel = 'noopener noreferrer';
        card.appendChild(dl);
        grid.appendChild(card);
      });
      if (grid.children.length) msgs.appendChild(grid);
    }
    scrollBottom();
    return row;
  }

  function registrationFieldLine(reg) {
    var parts = [];
    if (reg.company_name) parts.push('Company: ' + reg.company_name);
    if (reg.owner_name) parts.push('Owner: ' + reg.owner_name);
    if (reg.email) parts.push('Login email: ' + reg.email);
    if (reg.phone) parts.push('Phone: ' + reg.phone);
    if (reg.country) parts.push('Country: ' + reg.country);
    if (reg.business_type) parts.push('Business: ' + String(reg.business_type).replace(/_/g, ' '));
    if (reg.base_currency) parts.push('Base currency: ' + reg.base_currency);
    if (reg.currencies && reg.currencies.length) parts.push('Currencies: ' + reg.currencies.join(', '));
    return parts.length ? parts.join('\n') : (reg.summary || '');
  }

  function renderRegistrationCards(list) {
    (list || []).slice(0, 2).forEach(function (reg) {
      if (!reg || !reg.token) return;
      var card = el('div', 'njere-reg');
      card.setAttribute('data-registration-token', reg.token);
      card.appendChild(el('div', 'njere-reg-title', 'Create your Genesis company account'));
      card.appendChild(el('div', 'njere-reg-sub', 'Review the details below. Your password is entered only here — never in chat — and is not stored in chat history.'));
      card.appendChild(el('div', 'njere-reg-summary', registrationFieldLine(reg)));

      var pwd = document.createElement('input');
      pwd.type = 'password'; pwd.autocomplete = 'new-password'; pwd.placeholder = 'Create password (min 8 characters)';
      pwd.setAttribute('aria-label', 'Create password');
      var pwd2 = document.createElement('input');
      pwd2.type = 'password'; pwd2.autocomplete = 'new-password'; pwd2.placeholder = 'Confirm password';
      pwd2.setAttribute('aria-label', 'Confirm password');
      card.appendChild(pwd); card.appendChild(pwd2);

      var terms = el('label', 'njere-reg-terms');
      var cb = document.createElement('input'); cb.type = 'checkbox';
      terms.appendChild(cb);
      var span = document.createElement('span');
      span.appendChild(document.createTextNode('I agree to the '));
      [['Terms of Service', '/terms-of-service.html'], ['Privacy Policy', '/privacy-policy.html'], ['License', '/license.html']].forEach(function (pair, idx) {
        if (idx) span.appendChild(document.createTextNode(idx === 2 ? ' and ' : ', '));
        var a = document.createElement('a'); a.href = pair[1]; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = pair[0];
        span.appendChild(a);
      });
      span.appendChild(document.createTextNode('.'));
      terms.appendChild(span);
      card.appendChild(terms);

      var btns = el('div', 'njere-reg-btns');
      var confirmBtn = el('button', 'njere-reg-btn primary', 'Create Company');
      confirmBtn.type = 'button';
      var cancelBtn = el('button', 'njere-reg-btn ghost', 'Cancel');
      cancelBtn.type = 'button';
      btns.appendChild(confirmBtn); btns.appendChild(cancelBtn); card.appendChild(btns);
      var msg = el('div', 'njere-reg-msg', '');
      card.appendChild(msg);

      function showSuccess(data) {
        var result = (data && data.registration) || {};
        var success = el('div', 'njere-reg njere-reg-success');
        success.appendChild(el('div', 'njere-reg-title', 'Company registered 🎉'));
        success.appendChild(el('div', 'njere-reg-summary', (data && data.message) || ('Company "' + (result.company_name || reg.company_name || '') + '" is ready. Sign in with ' + (result.email || reg.email || '') + '.')));
        var note = el('div', 'njere-reg-sub', 'Your new company starts on the Micro trial. Sign in to the Management App to add products, staff and branches.');
        success.appendChild(note);
        var acts = el('div', 'njere-reg-actions');
        var m = el('a', '', 'Open Management App'); m.href = 'https://manage.genesiszimbabwe.com/'; m.target = '_blank'; m.rel = 'noopener noreferrer';
        var p = el('a', 'ghost', 'Open POS App'); p.href = 'https://pos.genesiszimbabwe.com/'; p.target = '_blank'; p.rel = 'noopener noreferrer';
        acts.appendChild(m); acts.appendChild(p); success.appendChild(acts);
        if (card.parentNode) card.parentNode.replaceChild(success, card);
        transcript.push({ role: 'ai', text: 'Company registered: ' + (result.company_name || reg.company_name || '') + '. Sign in with ' + (result.email || reg.email || '') + '.' });
        scrollBottom();
      }

      confirmBtn.addEventListener('click', async function () {
        if (pwd.value.length < 8) { msg.textContent = 'Choose a password with at least 8 characters.'; pwd.focus(); return; }
        if (pwd.value !== pwd2.value) { msg.textContent = 'The passwords do not match.'; pwd2.focus(); return; }
        if (!cb.checked) { msg.textContent = 'Please accept the Terms of Service, Privacy Policy and License to continue.'; return; }
        confirmBtn.disabled = true; cancelBtn.disabled = true; msg.textContent = 'Creating your company...';
        try {
          var r = await fetch(API + '/registrations/' + encodeURIComponent(reg.token) + '/confirm/', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: pwd.value, terms_accepted: true }),
          });
          var data = await r.json().catch(function () { return {}; });
          pwd.value = ''; pwd2.value = '';
          if (r.ok && data.success) { showSuccess(data); return; }
          msg.textContent = data.error || 'Could not register the company. Please check the details and try again.';
          confirmBtn.disabled = false; cancelBtn.disabled = false;
        } catch (e) {
          msg.textContent = 'Connection error. Please try again in a moment.';
          confirmBtn.disabled = false; cancelBtn.disabled = false;
        }
      });

      cancelBtn.addEventListener('click', async function () {
        confirmBtn.disabled = true; cancelBtn.disabled = true; msg.textContent = 'Cancelling...';
        try { await fetch(API + '/registrations/' + encodeURIComponent(reg.token) + '/cancel/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }); } catch (e) {}
        pwd.value = ''; pwd2.value = '';
        card.innerHTML = '';
        card.className = 'njere-reg';
        card.appendChild(el('div', 'njere-reg-title', 'Registration cancelled'));
        card.appendChild(el('div', 'njere-reg-sub', 'No account was created. Ask Njere whenever you want to register again.'));
        scrollBottom();
      });

      msgs.appendChild(card);
    });
    scrollBottom();
  }

  function addTyping() {
    var row = el('div', 'njere-row ai'); row.id = 'njereTyping';
    row.appendChild(el('div', 'njere-av', 'N'));
    var bubble = el('div', 'njere-bub');
    var dots = el('div', 'njere-typing');
    dots.appendChild(el('i')); dots.appendChild(el('i')); dots.appendChild(el('i'));
    bubble.appendChild(dots); row.appendChild(bubble); msgs.appendChild(row); scrollBottom();
  }
  function removeTyping() { var t = document.getElementById('njereTyping'); if (t) t.remove(); }

  function renderChips(list) {
    chips.innerHTML = '';
    (list || []).slice(0, 6).forEach(function (s) {
      var b = el('button', 'njere-chip', s); b.type = 'button';
      b.addEventListener('click', function () { sendMessage(s); });
      chips.appendChild(b);
    });
  }

  function welcomeMessage() {
    var intro = {
      company_portal: "I'm Njere, the Genesis AI assistant. Ask me anything about Genesis POS, business management, features, pricing, hardware, registration or any screen.",
      supplier_portal: "I'm Njere, the Genesis AI assistant. Ask me anything about the Supplier Portal — login, purchase orders, products, stock, GRVs, users, your profile, or any screen.",
      order_relay: "I'm Njere, the Genesis AI assistant. Ask me anything about ordering, payment methods, QR menus, or the Order Relay screen.",
      internal_dashboard: "I'm Njere, the Genesis AI assistant. Ask me anything about the Internal Dashboard — its screens, companies, suppliers, payments, devices, licences and tools.",
      management: "I'm Njere, the Genesis AI assistant. Ask me anything about the Management App or any Genesis screen — including how to create your account and get started.",
      pos: "I'm Njere, the Genesis AI assistant. Ask me anything about the POS app, any screen, sales, stock, or your business.",
    };
    if (UI_LANG !== 'en' && CTX === 'company_portal') return uiText('welcome');
    return intro[CTX] || intro.company_portal;
  }

  function resetChat() {
    stopSupportPoll();
    history = [];
    transcript = [];
    supportMode = false; supportConvId = null; supportEmail = ''; supportSince = null;
    msgs.innerHTML = '';
    addMessage('ai', welcomeMessage());
    renderChips(DEFAULT_SUGGESTIONS);
    input.value = '';
    autoGrow();
    sendBtn.disabled = true;
  }

  function autoGrow() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight || 22, 96) + 'px';
  }

  function getVisitorEmail() {
    try { var saved = localStorage.getItem('njere_email'); if (saved) return saved; } catch (e) {}
    var email = '';
    try { email = window.prompt('To connect you with Genesis Support, enter your email address:'); } catch (e) {}
    if (email && email.indexOf('@') > 0) {
      try { localStorage.setItem('njere_email', email); } catch (e) {}
      return email.trim();
    }
    return '';
  }

  function stopSupportPoll() { if (supportPoll) { clearInterval(supportPoll); supportPoll = null; } }

  function startSupportPoll() {
    stopSupportPoll();
    if (!supportMode || !supportConvId || !supportEmail) return;
    supportPoll = setInterval(async function () {
      try {
        var q = new URLSearchParams({ email: supportEmail, conversation_id: String(supportConvId) });
        if (supportSince) q.set('since', supportSince);
        var r = await fetch(SUPPORT_API + '/replies/?' + q.toString());
        if (!r.ok) return;
        var d = await r.json();
        (d.messages || []).forEach(function (m) {
          supportSince = m.created_at || supportSince;
          addMessage('ai', m.message);
        });
      } catch (e) {}
    }, 5000);
  }

  async function enterSupport(originalMessage, existingTicket) {
    if (existingTicket && existingTicket.conversation_id) {
      supportMode = true;
      supportConvId = existingTicket.conversation_id;
      supportEmail = existingTicket.email || supportEmail || getVisitorEmail();
      supportSince = new Date().toISOString();
      addMessage('ai', "You're connected to Genesis Support. Ticket #" + (existingTicket.ticket_id || existingTicket.conversation_id) + " is open — keep typing here to message the team.");
      startSupportPoll();
      return;
    }
    var email = supportEmail || getVisitorEmail();
    if (!email) {
      addMessage('ai', 'I need a valid email to connect you with support. You can also email support@genesiszimbabwe.com or call +263 78 759 2481.');
      return;
    }
    supportEmail = email;
    try {
      var r = await fetch(API + '/transfer-support/', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: originalMessage || 'Support requested', email: email, name: 'Portal Visitor', company: CTX, context: CTX }),
      });
      var d = await r.json();
      if (d && d.conversation_id) {
        supportMode = true; supportConvId = d.conversation_id; supportSince = new Date().toISOString();
        addMessage('ai', "You're connected to Genesis Support. Ticket #" + (d.ticket_id || d.conversation_id) + " is open — keep typing here to message the team. Our team has been notified.");
        startSupportPoll();
      } else {
        addMessage('ai', 'I could not create a support ticket right now. Please email support@genesiszimbabwe.com or call +263 78 759 2481.');
      }
    } catch (e) {
      addMessage('ai', 'I could not reach support just now. Please email support@genesiszimbabwe.com or call +263 78 759 2481.');
    }
  }

  async function sendSupportMessage(text) {
    try {
      var r = await fetch(SUPPORT_API + '/send/', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: supportEmail, message: text, name: 'Portal Visitor', conversation_id: supportConvId }),
      });
      if (r.ok) {
        var d = await r.json();
        if (d && d.conversation_id) supportConvId = d.conversation_id;
      }
    } catch (e) {
      addMessage('ai', "I couldn't send that to support just now. Please try again.");
    }
  }

  async function sendMessage(text) {
    var msg = (text != null ? text : input.value || '').trim();
    if (!msg || busy) return;
    input.value = ''; autoGrow(); setBusy(true);
    addMessage('user', msg);
    if (supportMode && supportConvId && supportEmail) {
      await sendSupportMessage(msg);
      setBusy(false);
      return;
    }
    addTyping();
    try {
      var liveContext = appContextForRequest();
      var liveScreen = liveContext.current_screen || currentScreenName();
      screenName = liveScreen;
      var headers = { 'Content-Type': 'application/json' };
      var internalStaffToken = null;
      if (CTX === 'internal_dashboard') {
        try { internalStaffToken = window.localStorage && localStorage.getItem('genesis_staff_token'); } catch (e) {}
        if (internalStaffToken) headers['Authorization'] = 'Token ' + internalStaffToken;
      }
      var requestBody = JSON.stringify({
        message: msg, context: CTX, current_screen: liveScreen, history: history.slice(-8),
        app_context: liveContext,
      });
      var r = await fetch(API + '/chat/', { method: 'POST', headers: headers, body: requestBody });
      if (r.status === 401 && internalStaffToken) {
        // Staff token expired: fall back to the public guide session.
        delete headers['Authorization'];
        r = await fetch(API + '/chat/', { method: 'POST', headers: headers, body: requestBody });
      }
      var data = await r.json().catch(function () { return {}; });
      removeTyping();
      if (!r.ok) {
        addMessage('ai', data.error || "I couldn't reach Njere just now. Please try again. If it is urgent, contact support@genesiszimbabwe.com or call +263 78 759 2481.");
      } else {
        var reply = data.response || "I'm sorry — I couldn't generate a reply just now. Please try again.";
        var pwaWanted = /\b(pwa|install|home\s*screen|home-screen|add to home|app icon|download app|standalone)\b/i.test(msg + '\n' + reply);
        var pwaCanPrompt = false;
        try { var pwaBridge = window.GenesisPwa; pwaCanPrompt = !!(pwaBridge && typeof pwaBridge.canPrompt === 'function' && pwaBridge.canPrompt()); } catch (e) {}
        addMessage('ai', reply, data.screen_actions || [], data.media || [], pwaWanted && pwaCanPrompt);
        if (Array.isArray(data.pending_registrations) && data.pending_registrations.length) {
          renderRegistrationCards(data.pending_registrations);
        }
        history.push({ role: 'user', content: msg });
        history.push({ role: 'assistant', content: reply });
        if (Array.isArray(data.suggestions) && data.suggestions.length) renderChips(data.suggestions);
        if (data.transfer_support || data.intent === 'transfer_to_support') {
          await enterSupport(msg, data.support_ticket);
        }
      }
    } catch (e) {
      removeTyping();
      addMessage('ai', "I had trouble reaching the server just now — it may be offline or busy. Please try again in a moment. If you need urgent help, email support@genesiszimbabwe.com or call +263 78 759 2481.");
    } finally {
      setBusy(false);
      input.focus();
    }
  }

  function open() {
    shell.classList.add('open');
    if (!msgs.children.length) resetChat();
    setTimeout(function () { input.focus(); }, 80);
  }
  function close() { shell.classList.remove('open'); }

  fab.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  copyAllBtn.addEventListener('click', function () {
    copyToClipboard(transcriptText()).then(function (ok) { if (ok) flashButton(copyAllBtn, '✓'); });
  });
  exportBtn.addEventListener('click', function () {
    var text = transcriptText();
    if (!text) return;
    try {
      var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = 'njere-chat-' + new Date().toISOString().slice(0, 10) + '.txt';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} }, 1500);
      flashButton(exportBtn, '✓');
    } catch (e) {
      copyToClipboard(text).then(function (ok) { if (ok) flashButton(exportBtn, '✓'); });
    }
  });
  langBtn.addEventListener('click', function () {
    var order = ['en', 'sn', 'nd'];
    UI_LANG = order[(order.indexOf(UI_LANG) + 1) % order.length];
    setLang(UI_LANG);
    langBtn.textContent = UI_LANG.toUpperCase();
    input.placeholder = uiText('placeholder');
    addMessage('ai', UI_LANG === 'sn' ? 'Ndichapindura neShona kubva zvino.' : UI_LANG === 'nd' ? 'Ngizaphendula ngesiNdebele kusukela manje.' : 'I will reply in English from now on.');
  });

  newBtn.addEventListener('click', resetChat);
  shell.addEventListener('click', function (e) { if (e.target === shell) close(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && shell.classList.contains('open')) close(); });
  input.addEventListener('input', function () { autoGrow(); sendBtn.disabled = busy || !input.value.trim(); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (!busy && input.value.trim()) sendMessage(); }
  });
  sendBtn.addEventListener('click', function () { if (!busy && input.value.trim()) sendMessage(); });
  window.NjereWidget = { open: open, close: close, reset: resetChat };
})();
