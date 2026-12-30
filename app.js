/* CalcPointer Global 2.0 — Ultra-fast, zero-lag calculator engine.
   No service workers, no heavy observers, deferred execution. */
(function () {
  'use strict';

  var CURRENCY_MAP = {};
  var FX_RATES = {};
  var FX_META = { live: false, updated: '' };
  var METALS = { XAU: 2680, XAG: 31.2, XPT: 990, XPD: 1050, live: false };

  var COUNTRY_MAP = {};
  var CURRENCY_FLAGS = {};
  var SORTED_CURRENCIES = [];
  var CURRENCY_SEARCH_MAP = {};
  var DEFAULT_PINS = ['USD', 'EUR', 'GBP', 'SAR', 'AED', 'INR', 'CAD', 'AUD'];
  var EXTRA_SEARCH_ALIASES = {
    USD: 'usa america united states dollar us',
    EUR: 'euro europe eu germany france italy spain netherlands',
    GBP: 'uk britain british england scotland united kingdom pound sterling',
    AED: 'uae dubai abu dhabi emirates dirham',
    SAR: 'saudi arabia ksa riyadh jeddah riyal',
    INR: 'india indian bharat mumbai delhi rupee',
    QAR: 'qatar doha riyal',
    KWD: 'kuwait dinar',
    BHD: 'bahrain dinar',
    OMR: 'oman muscat rial',
    JPY: 'japan japanese tokyo yen',
    CNY: 'china chinese beijing yuan renminbi',
    CAD: 'canada canadian toronto dollar',
    AUD: 'australia australian sydney dollar',
    NZD: 'new zealand kiwi dollar',
    CHF: 'switzerland swiss zurich franc',
    SGD: 'singapore dollar',
    PKR: 'pakistan pakistani rupee karachi lahore',
    BDT: 'bangladesh bangladeshi dhaka taka',
    PHP: 'philippines filipino manila peso',
    EGP: 'egypt egyptian cairo pound',
    TRY: 'turkey turkish istanbul lira',
    ZAR: 'south africa rand',
    BRL: 'brazil brazilian real',
    MXN: 'mexico mexican peso',
    KRW: 'south korea korean seoul won',
    IDR: 'indonesia indonesian jakarta rupiah',
    MYR: 'malaysia malaysian ringgit',
    THB: 'thailand thai bangkok baht',
    NGN: 'nigeria nigerian naira'
  };

  function initCurrencies() {
    CURRENCY_FLAGS = window.CP_CURRENCY_FLAGS || {};
    var clist = window.CP_COUNTRIES || [];
    for (var j = 0; j < clist.length; j++) {
      var co = clist[j];
      COUNTRY_MAP[co[0]] = { iso: co[0], name: co[1], flag: co[2], cur: co[3], sym: co[4] };
      if (!CURRENCY_FLAGS[co[3]]) CURRENCY_FLAGS[co[3]] = co[2];
      CURRENCY_SEARCH_MAP[co[3]] = (CURRENCY_SEARCH_MAP[co[3]] ? CURRENCY_SEARCH_MAP[co[3]] + ' ' : '') + co[1] + ' ' + co[0];
    }
    var list = (window.CP_CURRENCIES || []).slice().sort(function (a, b) {
      return String(a[0]).localeCompare(String(b[0]));
    });
    SORTED_CURRENCIES = list;
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      CURRENCY_MAP[c[0]] = {
        code: c[0],
        name: c[1],
        sym: c[2],
        rate: c[3],
        flag: CURRENCY_FLAGS[c[0]] || '🌐'
      };
      FX_RATES[c[0]] = c[3];
    }
  }

  function getCurFlag(code) {
    return (CURRENCY_MAP[code] && CURRENCY_MAP[code].flag) || CURRENCY_FLAGS[code] || '🌐';
  }
  function getCurName(code) {
    return (CURRENCY_MAP[code] && CURRENCY_MAP[code].name) || code;
  }

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function initPWA() {
    // 1. Register lightweight network-first service worker
    try {
      if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(function () {});
      }
    } catch (e) {}

    var banner = document.getElementById('pwa-banner');
    var installBtn = document.getElementById('pwa-install-btn');
    var closeBtn = document.getElementById('pwa-close-btn');
    var hdrBtn = document.getElementById('hdr-get-app');
    var drawerBtn = document.getElementById('drawer-get-app');
    var iosModal = document.getElementById('pwa-ios-modal');
    var iosClose = document.getElementById('pwa-ios-close');
    var guideTitle = document.getElementById('pwa-guide-title');
    var guideSteps = document.getElementById('pwa-guide-steps');

    function hideAllInstallUI() {
      if (banner) banner.hidden = true;
      if (hdrBtn) hdrBtn.hidden = true;
      if (drawerBtn) drawerBtn.hidden = true;
    }

    // 2. Hide install UI completely if already running as installed standalone app
    var isStandalone = false;
    try {
      isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
        window.navigator.standalone === true;
    } catch (e) {}
    if (isStandalone) {
      hideAllInstallUI();
      return;
    }

    function isDismissed() {
      var ts = parseInt(lsGet('cp_pwa_dismissed') || '0', 10);
      return ts > 0 && (Date.now() - ts) < 7 * 24 * 60 * 60 * 1000;
    }

    function closeMobileDrawer() {
      var nav = document.getElementById('top-nav');
      var scrim = document.getElementById('nav-scrim');
      var mBtn = document.getElementById('menu-toggle');
      if (nav) nav.classList.remove('open');
      if (scrim) scrim.classList.remove('open');
      document.body.classList.remove('nav-open');
      if (mBtn) mBtn.setAttribute('aria-expanded', 'false');
    }

    var deferredPrompt = null;
    var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent || '');
    var isSafariIOS = isIOS && !/crios|fxios|edgios|opios/i.test(navigator.userAgent || '');
    var isAndroid = /android/i.test(navigator.userAgent || '');

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
      if (banner && !isDismissed()) {
        banner.hidden = false;
      }
    });

    window.addEventListener('appinstalled', function () {
      deferredPrompt = null;
      hideAllInstallUI();
      lsSet('cp_pwa_dismissed', String(Date.now() + 365 * 24 * 60 * 60 * 1000));
      showToast('CalcPointer installed on your device!');
    });

    if (banner && isSafariIOS && !isDismissed()) {
      banner.hidden = false;
    }

    function showInstallGuide() {
      if (!iosModal) return;
      if (guideTitle && guideSteps) {
        if (isSafariIOS) {
          guideTitle.textContent = 'Install on iPhone / iPad';
          guideSteps.innerHTML = '1. Tap the <strong>Share</strong> button in Safari&rsquo;s toolbar.<br>2. Scroll down and tap <strong>Add to Home Screen</strong>.<br>3. Tap <strong>Add</strong> for instant one-tap access.';
        } else if (isAndroid) {
          guideTitle.textContent = 'Install CalcPointer App';
          guideSteps.innerHTML = '1. Tap the browser menu (<strong>&vellip;</strong>) in the top-right corner.<br>2. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.<br>3. Confirm to get CalcPointer right on your home screen &mdash; no Play Store needed.';
        } else {
          guideTitle.textContent = 'Install CalcPointer App';
          guideSteps.innerHTML = '1. Click the <strong>install icon</strong> in your browser&rsquo;s address bar (or open the browser menu).<br>2. Select <strong>Install CalcPointer</strong> / <strong>Add to Home Screen</strong>.<br>3. Launch anytime in one click, even on slow connections.';
        }
      }
      iosModal.hidden = false;
    }

    function triggerInstall() {
      closeMobileDrawer();
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function (choice) {
          deferredPrompt = null;
          if (banner) banner.hidden = true;
          if (choice && choice.outcome === 'accepted') {
            hideAllInstallUI();
          } else {
            lsSet('cp_pwa_dismissed', String(Date.now()));
          }
        }).catch(function () {
          if (banner) banner.hidden = true;
        });
      } else {
        showInstallGuide();
      }
    }

    if (installBtn) installBtn.addEventListener('click', triggerInstall);
    if (hdrBtn) hdrBtn.addEventListener('click', triggerInstall);
    if (drawerBtn) drawerBtn.addEventListener('click', triggerInstall);

    if (closeBtn && banner) {
      closeBtn.addEventListener('click', function () {
        banner.hidden = true;
        lsSet('cp_pwa_dismissed', String(Date.now()));
      });
    }

    if (iosClose && iosModal) {
      iosClose.addEventListener('click', function () { iosModal.hidden = true; });
      iosModal.addEventListener('click', function (ev) {
        if (ev.target === iosModal) iosModal.hidden = true;
      });
    }
  }

  function getCountry() {
    var iso = lsGet('cp_country') || 'US';
    return COUNTRY_MAP[iso] || { iso: 'US', name: 'United States', flag: '🇺🇸', cur: 'USD', sym: '$' };
  }

  function getCur() {
    var c = lsGet('cp_cur') || getCountry().cur || 'USD';
    return CURRENCY_MAP[c] ? c : 'USD';
  }

  function getCurSym(code) {
    var c = code || getCur();
    var info = CURRENCY_MAP[c];
    if (info && info.sym) return info.sym;
    var co = getCountry();
    return (co.cur === c && co.sym) ? co.sym : '$';
  }

  function fmtCur(v, code) {
    var c = code || getCur();
    var sym = getCurSym(c);
    var num = Number(v);
    if (!isFinite(num)) return '—';
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: c,
        maximumFractionDigits: Math.abs(num) >= 100 ? 0 : 2
      }).format(num);
    } catch (e) {
      return sym + ' ' + num.toLocaleString('en-US', { maximumFractionDigits: 2 });
    }
  }

  function fmtCur2(v, code) {
    var c = code || getCur();
    var sym = getCurSym(c);
    var num = Number(v);
    if (!isFinite(num)) return '—';
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: c,
        minimumFractionDigits: Math.abs(num) < 10 ? 2 : 0,
        maximumFractionDigits: Math.abs(num) < 10 ? 4 : 2
      }).format(num);
    } catch (e) {
      return sym + ' ' + num.toLocaleString('en-US', { maximumFractionDigits: 2 });
    }
  }

  function fmtNum(v, d) {
    var num = Number(v);
    if (!isFinite(num)) return '—';
    return num.toLocaleString('en-US', {
      minimumFractionDigits: d || 0,
      maximumFractionDigits: d === undefined ? 2 : d
    });
  }

  function showToast(msg) {
    var old = document.getElementById('cp-toast');
    if (old) old.remove();
    var el = document.createElement('div');
    el.id = 'cp-toast';
    el.className = 'cp-toast';
    el.setAttribute('role', 'status');
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.remove(); }, 2200);
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy') ? resolve() : reject();
      } catch (e) { reject(e); }
      document.body.removeChild(ta);
    });
  }

  function loadLiveRates(cb) {
    var cached = lsGet('cp_fx_cache');
    if (cached) {
      try {
        var obj = JSON.parse(cached);
        if (obj && obj.rates && Date.now() - obj.ts < 3600e3) {
          Object.keys(obj.rates).forEach(function (k) { FX_RATES[k] = obj.rates[k]; });
          FX_META = { live: true, updated: obj.updated || 'Today' };
          if (cb) cb();
          return;
        }
      } catch (e) {}
    }
    fetch('https://open.er-api.com/v6/latest/USD')
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.rates) {
          Object.keys(j.rates).forEach(function (k) { FX_RATES[k] = j.rates[k]; });
          var upd = j.time_last_update_utc ? j.time_last_update_utc.slice(0, 16) : 'Today';
          FX_META = { live: true, updated: upd };
          lsSet('cp_fx_cache', JSON.stringify({ ts: Date.now(), rates: j.rates, updated: upd }));
          if (cb) cb();
        }
      }).catch(function () {});
  }

  function loadLiveMetals(cb) {
    var cached = lsGet('cp_metals_cache');
    if (cached) {
      try {
        var obj = JSON.parse(cached);
        if (obj && obj.XAU && Date.now() - obj.ts < 3600e3) {
          METALS.XAU = obj.XAU; METALS.XAG = obj.XAG || METALS.XAG; METALS.live = true;
          if (cb) cb();
          return;
        }
      } catch (e) {}
    }
    Promise.all([
      fetch('https://api.gold-api.com/price/XAU').then(function (r) { return r.json(); }).catch(function () { return null; }),
      fetch('https://api.gold-api.com/price/XAG').then(function (r) { return r.json(); }).catch(function () { return null; })
    ]).then(function (res) {
      if (res[0] && res[0].price > 500) { METALS.XAU = res[0].price; METALS.live = true; }
      if (res[1] && res[1].price > 5) { METALS.XAG = res[1].price; METALS.live = true; }
      if (METALS.live) {
        lsSet('cp_metals_cache', JSON.stringify({ ts: Date.now(), XAU: METALS.XAU, XAG: METALS.XAG }));
        if (cb) cb();
      }
    }).catch(function () {});
  }

  function syncCountryButton() {
    var co = getCountry();
    var fl = document.getElementById('cp-country-flag');
    var nm = document.getElementById('cp-country-name');
    if (fl) fl.textContent = co.flag;
    if (nm) nm.textContent = co.name;
  }

  function syncCurrencyButton(prefix, code) {
    var c = code || 'USD';
    var fl = document.getElementById(prefix + '-flag');
    var cd = document.getElementById(prefix + '-code');
    var nm = document.getElementById(prefix + '-name');
    if (fl) fl.textContent = getCurFlag(c);
    if (cd) cd.textContent = c;
    if (nm) nm.textContent = getCurName(c);
  }

  function syncCurrencyAffixes() {
    var c = getCur();
    var sym = getCurSym(c);
    document.querySelectorAll('[data-cur-sym]').forEach(function (el) { el.textContent = sym; });
    syncCurrencyButton('calc-cur', c);
  }

  function selectCountry(iso) {
    var co = COUNTRY_MAP[iso];
    if (!co) return;
    lsSet('cp_country', co.iso);
    lsSet('cp_cur', co.cur);
    lsSet('cp_cur_sym', co.sym);
    syncCountryButton();
    syncCurrencyAffixes();
    if (window.CP_ON_COUNTRY_CHANGE) window.CP_ON_COUNTRY_CHANGE(co);
    if (window.CP_RECALC) window.CP_RECALC();
    showToast(co.flag + ' ' + co.name + ' (' + co.cur + ')');
  }

  function initCountryPicker() {
    syncCountryButton();
    var btn = document.getElementById('country-btn');
    var modal = document.getElementById('country-modal');
    var closeBtn = document.getElementById('country-close');
    var search = document.getElementById('country-search');
    var listEl = document.getElementById('country-list');
    var emptyEl = document.getElementById('country-empty');
    if (!btn || !modal || !listEl) return;
    var rendered = false;

    function buildList() {
      if (rendered) return;
      rendered = true;
      var arr = window.CP_COUNTRIES || [];
      var frag = document.createDocumentFragment();
      for (var i = 0; i < arr.length; i++) {
        var co = arr[i];
        var li = document.createElement('li');
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'country-opt';
        b.setAttribute('role', 'option');
        b.setAttribute('data-iso', co[0]);
        b.setAttribute('data-k', (co[1] + ' ' + co[0] + ' ' + co[3] + ' ' + co[4]).toLowerCase());
        b.innerHTML = '<span class="co-left"><span class="co-flag" aria-hidden="true">' + co[2] + '</span><span class="co-name">' + co[1] + '</span></span><span class="co-cur">' + co[3] + ' (' + co[4] + ')</span>';
        b.addEventListener('click', (function (iso) {
          return function () {
            selectCountry(iso);
            setOpen(false);
          };
        })(co[0]));
        li.appendChild(b);
        frag.appendChild(li);
      }
      listEl.appendChild(frag);
    }

    function markActive() {
      var curIso = getCountry().iso;
      listEl.querySelectorAll('.country-opt').forEach(function (b) {
        var active = b.getAttribute('data-iso') === curIso;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }

    function setOpen(open) {
      if (open) {
        buildList();
        markActive();
        if (search) search.value = '';
        listEl.querySelectorAll('li').forEach(function (li) { li.hidden = false; });
        if (emptyEl) emptyEl.hidden = true;
      }
      modal.hidden = !open;
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.classList.toggle('nav-open', open);
      if (open && search) setTimeout(function () { search.focus(); }, 30);
    }

    btn.addEventListener('click', function () { setOpen(modal.hidden); });
    if (closeBtn) closeBtn.addEventListener('click', function () { setOpen(false); });
    modal.addEventListener('click', function (e) { if (e.target === modal) setOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) setOpen(false); });

    if (search) {
      search.addEventListener('input', function () {
        var q = search.value.trim().toLowerCase();
        var shown = 0;
        listEl.querySelectorAll('li').forEach(function (li) {
          var b = li.firstChild;
          var ok = !q || (b.getAttribute('data-k') || '').indexOf(q) > -1;
          li.hidden = !ok;
          if (ok) shown++;
        });
        if (emptyEl) emptyEl.hidden = shown > 0;
      });
    }
  }

  var currencyPickerAPI = null;

  function initCurrencyModal() {
    var modal = document.getElementById('currency-modal');
    var titleEl = document.getElementById('currency-modal-title');
    var closeBtn = document.getElementById('currency-close');
    var search = document.getElementById('currency-search');
    var listEl = document.getElementById('currency-list');
    var emptyEl = document.getElementById('currency-empty');
    if (!modal || !listEl) return;

    var rendered = false;
    var activeCallback = null;
    var activeTrigger = null;

    function buildList() {
      if (rendered) return;
      rendered = true;
      var frag = document.createDocumentFragment();
      for (var i = 0; i < SORTED_CURRENCIES.length; i++) {
        var c = SORTED_CURRENCIES[i];
        var code = c[0];
        var name = c[1];
        var sym = c[2];
        var flag = getCurFlag(code);
        var li = document.createElement('li');
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'country-opt';
        b.setAttribute('role', 'option');
        b.setAttribute('data-code', code);
        var terms = (code + ' ' + name + ' ' + sym + ' ' + (CURRENCY_SEARCH_MAP[code] || '') + ' ' + (EXTRA_SEARCH_ALIASES[code] || '')).toLowerCase();
        b.setAttribute('data-k', terms);

        var left = document.createElement('span');
        left.className = 'co-left';
        var fl = document.createElement('span');
        fl.className = 'co-flag';
        fl.setAttribute('aria-hidden', 'true');
        fl.textContent = flag;
        var nm = document.createElement('span');
        nm.className = 'co-name';
        var strong = document.createElement('strong');
        strong.textContent = code;
        nm.appendChild(strong);
        nm.appendChild(document.createTextNode(' — ' + name));
        left.appendChild(fl);
        left.appendChild(nm);

        var right = document.createElement('span');
        right.className = 'co-cur';
        right.textContent = sym;

        b.appendChild(left);
        b.appendChild(right);
        b.addEventListener('click', (function (chosen) {
          return function () {
            var cb = activeCallback;
            setOpen(false);
            if (cb) cb(chosen);
          };
        })(code));
        li.appendChild(b);
        frag.appendChild(li);
      }
      listEl.appendChild(frag);
    }

    function setOpen(open) {
      modal.hidden = !open;
      if (activeTrigger) activeTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.classList.toggle('nav-open', open);
      if (!open && activeTrigger) {
        try { activeTrigger.focus(); } catch (e) {}
        activeTrigger = null;
        activeCallback = null;
      }
    }

    function openPicker(opts) {
      buildList();
      if (titleEl) titleEl.textContent = opts.title || 'Select Currency';
      activeCallback = opts.onSelect || null;
      activeTrigger = opts.trigger || null;
      var selected = opts.selected || '';
      var pinnedSet = opts.pinnedSet || null;

      listEl.querySelectorAll('.country-opt').forEach(function (b) {
        var code = b.getAttribute('data-code');
        var isSel = code === selected || (pinnedSet && pinnedSet[code]);
        b.classList.toggle('is-active', !!isSel);
        b.setAttribute('aria-selected', isSel ? 'true' : 'false');
      });

      if (search) search.value = '';
      listEl.querySelectorAll('li').forEach(function (li) { li.hidden = false; });
      if (emptyEl) emptyEl.hidden = true;
      listEl.scrollTop = 0;

      setOpen(true);
      if (search) {
        setTimeout(function () {
          try { search.focus({ preventScroll: true }); } catch (e) { search.focus(); }
        }, 30);
      }
    }

    if (closeBtn) closeBtn.addEventListener('click', function () { setOpen(false); });
    modal.addEventListener('click', function (e) { if (e.target === modal) setOpen(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !modal.hidden) setOpen(false);
    });

    if (search) {
      search.addEventListener('input', function () {
        var q = search.value.trim().toLowerCase();
        var shown = 0;
        listEl.querySelectorAll('li').forEach(function (li) {
          var b = li.firstChild;
          var ok = !q || (b.getAttribute('data-k') || '').indexOf(q) > -1;
          li.hidden = !ok;
          if (ok) shown++;
        });
        if (emptyEl) emptyEl.hidden = shown > 0;
      });
      search.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          var first = listEl.querySelector('li:not([hidden]) button');
          if (first) {
            e.preventDefault();
            first.click();
          }
        }
      });
    }

    currencyPickerAPI = { open: openPicker };
  }

  function initCalcCurrencyOverride() {
    var btn = document.getElementById('calc-cur-override');
    if (btn) {
      syncCurrencyButton('calc-cur', getCur());
      btn.addEventListener('click', function () {
        if (!currencyPickerAPI) return;
        currencyPickerAPI.open({
          title: 'Select Calculation Currency',
          selected: getCur(),
          trigger: btn,
          onSelect: function (code) {
            lsSet('cp_cur', code);
            lsSet('cp_cur_sym', getCurSym(code));
            syncCurrencyAffixes();
            if (window.CP_RECALC) window.CP_RECALC();
            showToast(getCurFlag(code) + ' ' + code + ' — ' + getCurName(code));
          }
        });
      });
    }
    document.querySelectorAll('[data-cur-picker]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        if (!currencyPickerAPI) return;
        currencyPickerAPI.open({
          title: 'Choose Currency',
          selected: getCur(),
          trigger: chip,
          onSelect: function (code) {
            lsSet('cp_cur', code);
            lsSet('cp_cur_sym', getCurSym(code));
            syncCurrencyAffixes();
            if (window.CP_RECALC) window.CP_RECALC();
            showToast(getCurFlag(code) + ' ' + code + ' — ' + getCurName(code));
          }
        });
      });
    });
  }

  function getPinnedCurrencies() {
    var raw = lsGet('cp_fx_pins');
    if (raw) {
      try {
        var arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) {
          var clean = arr.filter(function (c) { return !!CURRENCY_MAP[c]; });
          if (clean.length) return clean;
        }
      } catch (e) {}
    }
    return DEFAULT_PINS.filter(function (c) { return !!CURRENCY_MAP[c]; });
  }

  function savePinnedCurrencies(list) {
    lsSet('cp_fx_pins', JSON.stringify(list));
  }

  function renderPinChips() {
    var wrap = document.getElementById('pin-chips');
    if (!wrap) return;
    var pins = getPinnedCurrencies();
    wrap.innerHTML = '';
    var frag = document.createDocumentFragment();
    pins.forEach(function (code) {
      var chip = document.createElement('span');
      chip.className = 'pin-chip';
      var lbl = document.createElement('button');
      lbl.type = 'button';
      lbl.className = 'pin-chip-go';
      lbl.textContent = getCurFlag(code) + ' ' + code;
      lbl.title = 'Convert to ' + getCurName(code);
      lbl.addEventListener('click', function () {
        var toEl = document.getElementById('f-to');
        if (toEl) {
          toEl.value = code;
          syncCurrencyButton('f-to', code);
          if (window.CP_RECALC) window.CP_RECALC();
        }
      });
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'pin-chip-x';
      rm.setAttribute('aria-label', 'Unpin ' + code);
      rm.textContent = '×';
      rm.addEventListener('click', function () {
        var next = getPinnedCurrencies().filter(function (x) { return x !== code; });
        savePinnedCurrencies(next);
        renderPinChips();
        if (window.CP_RECALC) window.CP_RECALC();
        showToast('Removed ' + code);
      });
      chip.appendChild(lbl);
      chip.appendChild(rm);
      frag.appendChild(chip);
    });
    wrap.appendChild(frag);
  }

  function initHeader() {
    var tBtn = document.getElementById('theme-toggle');
    if (tBtn) {
      tBtn.addEventListener('click', function () {
        var cur = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', cur);
        lsSet('cp_theme', cur);
      });
    }

    var mBtn = document.getElementById('menu-toggle');
    var nav = document.getElementById('top-nav');
    var scrim = document.getElementById('nav-scrim');
    var cBtn = document.getElementById('drawer-close');
    function setNav(open) {
      if (!nav || !scrim || !mBtn) return;
      nav.classList.toggle('open', open);
      scrim.classList.toggle('open', open);
      document.body.classList.toggle('nav-open', open);
      mBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    if (mBtn) mBtn.addEventListener('click', function () { setNav(!nav.classList.contains('open')); });
    if (scrim) scrim.addEventListener('click', function () { setNav(false); });
    if (cBtn) cBtn.addEventListener('click', function () { setNav(false); });
    if (nav) nav.addEventListener('click', function (e) { if (e.target.tagName === 'A') setNav(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setNav(false); });

    initCountryPicker();
    initCurrencyModal();
    initCalcCurrencyOverride();
  }

  function initCategoryAccordions() {
    if (window.__cpAccInit) return;
    var triggers = document.querySelectorAll('.cat-acc .cat-row');
    if (!triggers.length) return;
    window.__cpAccInit = true;
    function toggle(row) {
      var wrap = row.closest('.cat-acc');
      var panelId = row.getAttribute('aria-controls');
      var panel = (panelId && document.getElementById(panelId)) || (wrap && wrap.querySelector('.category-drawer'));
      if (!wrap || !panel) return;
      var nextOpen = row.getAttribute('aria-expanded') !== 'true';
      row.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');
      wrap.classList.toggle('is-open', nextOpen);
      panel.hidden = !nextOpen;
    }
    triggers.forEach(function (row) {
      row.addEventListener('click', function () { toggle(row); });
      row.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(row); }
      });
    });
  }

  function initHomeSearch() {
    var input = document.getElementById('cp-search');
    if (!input) return;
    var box = input.closest('.search-box');
    var dropdown = document.getElementById('cp-search-suggest');
    if (!dropdown && box) {
      dropdown = document.createElement('div');
      dropdown.id = 'cp-search-suggest';
      dropdown.className = 'search-suggest';
      dropdown.setAttribute('role', 'listbox');
      dropdown.hidden = true;
      box.appendChild(dropdown);
    }
    var wrap = document.getElementById('search-results-wrap');
    var grid = document.getElementById('search-results-grid');
    var count = document.getElementById('search-count');
    var none = document.getElementById('search-none');
    var mainDir = document.getElementById('home-browse');
    var index = window.CP_SEARCH_INDEX || [];
    var activeIdx = -1;
    var lastMatches = [];

    function normSearch(s) {
      return (s || '').toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
    }
    function escH(s) {
      return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function findMatches(rawQ) {
      var q = normSearch(rawQ);
      if (!q) return [];
      var tokens = q.split(' ').filter(Boolean);
      var out = [];
      for (var i = 0; i < index.length; i++) {
        var it = index[i];
        var t = normSearch(it.t);
        var d = normSearch(it.d);
        var k = normSearch(it.k);
        var c = normSearch(it.cName);
        var hay = t + ' ' + d + ' ' + k + ' ' + c;
        var ok = tokens.every(function (tok) { return hay.indexOf(tok) > -1; });
        if (ok) {
          var score = 0;
          if (t === q) score += 200;
          else if (t.indexOf(q) === 0) score += 140;
          else if (t.indexOf(q) > -1) score += 100;
          else if (d.indexOf(q) > -1) score += 50;
          else if (k.indexOf(q) > -1) score += 35;
          tokens.forEach(function (tok) { if (t.indexOf(tok) > -1) score += 25; });
          out.push({ item: it, score: score });
        }
      }
      out.sort(function (a, b) { return b.score - a.score; });
      return out.map(function (x) { return x.item; });
    }

    function renderDropdown(matches, rawQ) {
      if (!dropdown) return;
      var q = normSearch(rawQ);
      activeIdx = -1;
      if (!q) {
        dropdown.hidden = true;
        dropdown.innerHTML = '';
        return;
      }
      var top = matches.slice(0, 8);
      if (!top.length) {
        dropdown.innerHTML = '<div class="sug-empty">No calculators matched &ldquo;' + escH(rawQ) + '&rdquo;. Try <strong>days</strong>, <strong>salary</strong>, <strong>loan</strong>, <strong>tax</strong>, or <strong>BMI</strong>.</div>';
        dropdown.hidden = false;
        return;
      }
      var html = '<div class="sug-head">' + matches.length + ' suggestion' + (matches.length === 1 ? '' : 's') + (matches.length > 8 ? ' (showing top 8)' : '') + '</div>';
      for (var i = 0; i < top.length; i++) {
        var m = top[i];
        html += '<a class="sug-item c-' + escH(m.c) + '" role="option" href="' + escH(m.u) + '" data-idx="' + i + '">' +
          '<span class="sug-body"><strong>' + escH(m.t) + '</strong><small>' + escH(m.d) + '</small></span>' +
          '<span class="sug-cat">' + escH(m.cName) + '</span>' +
          '</a>';
      }
      dropdown.innerHTML = html;
      dropdown.hidden = false;
    }

    function renderFullGrid(matches, rawQ) {
      if (!wrap || !grid) return;
      var q = normSearch(rawQ);
      if (!q) {
        wrap.hidden = true;
        if (mainDir) mainDir.hidden = false;
        if (none) none.hidden = true;
        return;
      }
      var html = '';
      for (var i = 0; i < matches.length; i++) {
        var m = matches[i];
        html += '<a class="tool-card c-' + escH(m.c) + '" href="' + escH(m.u) + '">' +
          '<span class="tool-ic sug-tile-ic" aria-hidden="true">' + escH((m.t || '?').charAt(0)) + '</span>' +
          '<span class="tool-body"><strong>' + escH(m.t) + '</strong><small>' + escH(m.d) + '</small></span>' +
          '</a>';
      }
      grid.innerHTML = html;
      wrap.hidden = false;
      if (mainDir) mainDir.hidden = true;
      if (count) count.textContent = '(' + matches.length + ' found)';
      if (none) none.hidden = matches.length > 0;
    }

    function update() {
      lastMatches = findMatches(input.value);
      renderDropdown(lastMatches, input.value);
      // Only swap full page grid if user has cleared dropdown OR keep homepage grid synced smoothly
      if (wrap && !normSearch(input.value)) renderFullGrid([], '');
    }

    function setActive(idx) {
      if (!dropdown) return;
      var items = dropdown.querySelectorAll('.sug-item');
      if (!items.length) return;
      if (idx < 0) idx = items.length - 1;
      if (idx >= items.length) idx = 0;
      activeIdx = idx;
      items.forEach(function (el, i) { el.classList.toggle('is-active', i === activeIdx); });
    }

    input.addEventListener('input', update);
    input.addEventListener('focus', function () {
      if (normSearch(input.value)) renderDropdown(findMatches(input.value), input.value);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' && dropdown && !dropdown.hidden) {
        e.preventDefault();
        setActive(activeIdx + 1);
      } else if (e.key === 'ArrowUp' && dropdown && !dropdown.hidden) {
        e.preventDefault();
        setActive(activeIdx - 1);
      } else if (e.key === 'Escape') {
        if (dropdown) dropdown.hidden = true;
      } else if (e.key === 'Enter') {
        var items = dropdown ? dropdown.querySelectorAll('.sug-item') : [];
        if (activeIdx >= 0 && items[activeIdx]) {
          e.preventDefault();
          location.href = items[activeIdx].href;
          return;
        }
        var matches = findMatches(input.value);
        if (matches.length === 1 && matches[0].u) {
          e.preventDefault();
          location.href = matches[0].u;
        } else if (matches.length > 1) {
          e.preventDefault();
          if (wrap && grid) {
            renderFullGrid(matches, input.value);
            if (dropdown) dropdown.hidden = true;
          } else {
            location.href = matches[0].u;
          }
        }
      }
    });
    document.addEventListener('click', function (e) {
      if (dropdown && box && !box.contains(e.target)) dropdown.hidden = true;
    });
  }

  function initCookieNotice() {
    var bar = document.getElementById('cookie-bar');
    var btn = document.getElementById('cookie-accept');
    if (!bar || !btn) return;
    if (lsGet('cp_cookie_ok') === '1') return;
    bar.hidden = false;
    btn.addEventListener('click', function () {
      lsSet('cp_cookie_ok', '1');
      bar.hidden = true;
    });
  }

  function pmt(r, n, pv) {
    if (n <= 0) return 0;
    if (r === 0) return pv / n;
    return pv * (r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  }

  function val(id) {
    var el = document.getElementById(id);
    return el ? (parseFloat(el.value) || 0) : 0;
  }
  function strVal(id) {
    var el = document.getElementById(id);
    return el ? el.value : '';
  }

  function investGuidance(ratePct) {
    var rStr = fmtNum(ratePct, 1) + '%';
    var baseDisc = 'Not guaranteed: This ' + rStr + ' annual rate is only a planning projection informed by historical 2–3 year and 5–10 year market records. Actual future returns are never guaranteed and can be higher, lower, or negative.';
    if (ratePct <= 4.5) {
      return {
        title: 'Typical options around ' + rStr + ' annual return (Historical Reference)',
        tone: 'info',
        items: [
          'Based on recent 2–3 year records, ' + rStr + ' per year has typically aligned with capital-preservation options: high-yield savings accounts, short-term government treasury bills, CDs / term deposits, and money market funds.',
          'Principal stays steadier than stocks, though real buying power can trail inflation in high-price cycles.',
          'Compare regulated banks or brokerages in your country and review deposit insurance limits, lock-in periods, and taxes.'
        ],
        disclaimer: baseDisc
      };
    }
    if (ratePct <= 7.0) {
      return {
        title: 'Typical options around ' + rStr + ' annual return (Historical Reference)',
        tone: 'good',
        items: [
          'Over past 3–10 year records, ' + rStr + ' per year has commonly aligned with moderate diversified portfolios: investment-grade bond funds, balanced multi-asset funds (e.g., 50/50 or 60/40 stocks and bonds), or treasury ladders.',
          'Mixing income and growth assets helps smooth short-term volatility while aiming to outpace cash.',
          'Always check annual expense ratios, currency exposure, and holding periods before investing.'
        ],
        disclaimer: baseDisc
      };
    }
    if (ratePct <= 10.5) {
      return {
        title: 'Typical options around ' + rStr + ' annual return (Historical Reference)',
        tone: 'good',
        items: [
          'Looking at historical 5–10+ year records, broad-market global or domestic equity index ETFs and low-cost mutual funds have averaged near ' + rStr + ' before inflation and taxes—though individual 1–3 year stretches swing sharply up or down.',
          'Generally suited for long horizons (5–10+ years) using regular monthly contributions to average entry prices.',
          'Check fund fees, local tax rules, and licensed providers in your region before committing capital.'
        ],
        disclaimer: baseDisc
      };
    }
    return {
      title: 'High-risk assumption check: ' + rStr + ' annual return',
      tone: 'warn',
      items: [
        'Historically, targeting ' + rStr + ' every single year typically involves concentrated growth stocks, small-cap or emerging-market funds, or higher-risk ventures—which experience steep drops and inconsistent 2–3 year records.',
        'Also test a more conservative 6%–8% scenario so your financial plan stays safe if markets cool down.',
        'Never treat past bull-market spikes as repeatable future results; review diversification and risk tolerance.'
      ],
      disclaimer: baseDisc
    };
  }

  function defaultGuidanceFor(calcId) {
    var map = {
      'currency': {
        title: 'FX conversion note & practical tip',
        tone: 'info',
        items: [
          'Use the Swap button or pin frequently used currencies above to compare multiple travel or transfer corridors side by side.',
          'Banks, cards, and airport kiosks often add a 1%–5% markup on top of mid-market rates.'
        ],
        disclaimer: 'Reference estimate only: Rates reflect public market snapshots and recent daily records, not a guaranteed live quote from your bank or money-transfer provider.'
      },
      'gold': {
        title: 'Precious metals pricing note',
        tone: 'info',
        items: [
          'Physical jewelry includes purity karat adjustments, making/crafting fees, and local VAT/GST on top of raw spot metal value.',
          'Compare dealer buy/sell spreads before purchasing bullion bars, coins, or ornaments.'
        ],
        disclaimer: 'Not guaranteed: Spot prices change minute by minute based on global market feeds. Actual jeweler or dealer quotes will vary.'
      },
      'mortgage': {
        title: 'Home loan planning insight',
        tone: 'info',
        items: [
          'Even a 0.5%–1.0% lower interest rate or small extra principal payment can save tens of thousands over a 25–30 year mortgage.',
          'Remember to budget separately for property tax, home insurance, HOA dues, and annual repairs (~1% of home value/yr).'
        ],
        disclaimer: 'Illustrative estimate: Based on fixed-rate amortization math. Actual lender offers, closing fees, taxes, and variable-rate resets are not guaranteed.'
      },
      'auto-loan': {
        title: 'Vehicle financing checklist',
        tone: 'info',
        items: [
          'Longer 72–84 month terms lower monthly payments but sharply increase total interest paid and depreciation risk.',
          'Compare pre-approved bank/credit-union APRs against dealership financing before signing.'
        ],
        disclaimer: 'Planning estimate only: Real loan terms depend on credit history, dealer fees, taxes, insurance, and lender approval.'
      },
      'credit-card': {
        title: 'High-interest payoff insight',
        tone: 'warn',
        items: [
          'Paying only minimum balances stretches repayment across years because revolving APRs compound monthly.',
          'Directing even a modest fixed extra amount each month dramatically cuts interest charges.'
        ],
        disclaimer: 'Estimate only: Assumes no new card purchases and a fixed APR. Actual statement interest depends on daily compounding, fees, and rate changes.'
      },
      'loan': {
        title: 'Loan affordability check',
        tone: 'info',
        items: [
          'Compare total repayment (principal + interest) and origination fees—not just the monthly installment.',
          'Verify whether your lender allows penalty-free early repayments to cut total interest.'
        ],
        disclaimer: 'Illustrative calculation: Standard fixed-rate formula only; actual lender APRs, fees, and eligibility are not guaranteed.'
      },
      'salary': {
        title: 'Compensation comparison tip',
        tone: 'info',
        items: [
          'Factor in paid vacation, bonuses, health benefits, and employer pension contributions when comparing hourly vs. salaried offers.',
          'Gross earnings differ significantly from take-home pay once income taxes and social deductions apply.'
        ],
        disclaimer: 'Estimate only: Based on standard annual work-hour assumptions. Actual net pay depends on local tax brackets, overtime laws, and benefits.'
      },
      'raise': {
        title: 'Negotiation & inflation check',
        tone: 'info',
        items: [
          'Compare your raise percentage against recent 1–2 year local inflation records to see whether your real purchasing power actually increased.',
          'Track measurable wins and market salary benchmarks before compensation reviews.'
        ],
        disclaimer: 'Planning estimate: Pre-tax projection only; net take-home impact varies by tax bracket and deductions.'
      },
      'vat': {
        title: 'Tax / VAT calculation tip',
        tone: 'info',
        items: [
          'Use Remove Tax (reverse) to extract embedded VAT/GST accurately—never simply subtract the percentage from a gross total.',
          'Double-check whether your local tax authority applies reduced or exempt rates to specific goods or services.'
        ],
        disclaimer: 'Informational only: Verify official VAT, GST, or sales-tax rates and filing rules with your local tax authority.'
      },
      'margin': {
        title: 'Pricing & margin insight',
        tone: 'info',
        items: [
          'Remember the distinction: Margin divides profit by selling price, while Markup divides profit by cost.',
          'Factor in payment fees, returns, ad spend, and shipping when judging true net profitability.'
        ],
        disclaimer: 'Estimate only: Gross figures exclude overhead, taxes, and refunds. Past margins do not guarantee future business profit.'
      },
      'freelance': {
        title: 'Freelance rate benchmark tip',
        tone: 'info',
        items: [
          'Billable hours rarely equal 100% of workweek hours—account for proposals, admin, accounting, and unpaid holidays.',
          'Revisit rates annually based on past 12-month demand, expenses, and client results.'
        ],
        disclaimer: 'Planning guide only: Actual market rates and self-employment taxes vary widely by industry, skill level, and country.'
      },
      'severance': {
        title: 'End-of-service planning note',
        tone: 'info',
        items: [
          'Adjust weeks-per-year and cap limits to match your exact employment contract or statutory severance schedule.',
          'Remember to verify unused vacation payout and notice-period terms separately.'
        ],
        disclaimer: 'Estimate only: Employment and labor laws differ sharply by country and contract. Confirm final settlements with HR or a legal professional.'
      },
      'net-worth': {
        title: 'Wealth tracking habit',
        tone: 'good',
        items: [
          'Review your net worth quarterly using consistent asset valuations rather than reacting to daily market swings.',
          'Keep liquid cash reserves separate from long-term property or retirement accounts.'
        ],
        disclaimer: 'Snapshot estimate: Asset values (property, stocks, crypto) fluctuate with market conditions and are never guaranteed.'
      },
      'emergency-fund': {
        title: 'Safety net placement tip',
        tone: 'good',
        items: [
          'Most financial planners suggest 3–6 months of core expenses (or 6–12 months for variable freelance income).',
          'Store emergency reserves in instant-access, insured cash accounts rather than volatile investments.'
        ],
        disclaimer: 'Planning estimate: Assumes steady monthly savings and the chosen APY. Bank savings rates change over time and are not guaranteed.'
      },
      'rent-vs-buy': {
        title: 'Housing decision perspective',
        tone: 'info',
        items: [
          'Renting often wins over shorter stays (< 4–5 years) because buying incurs upfront closing fees and selling commissions.',
          'Longer stays allow mortgage amortization and appreciation to potentially overtake rent—test conservative 2%–4% growth rates too.'
        ],
        disclaimer: 'Not guaranteed: Based on assumed home appreciation, rent growth, and 6% historical average renter investment return. Real housing and stock markets fluctuate unpredictably.'
      },
      'electricity': {
        title: 'Energy-saving check',
        tone: 'info',
        items: [
          'Check your utility bill for tiered pricing or peak-hour tariffs that raise per-kWh costs during afternoons or evenings.',
          'Heating, cooling, dryers, and older water heaters typically drive the biggest share of household electricity bills.'
        ],
        disclaimer: 'Estimate only: Actual bills depend on real appliance duty cycles, standby draw, weather, and utility tariff changes.'
      },
      'fuel': {
        title: 'Trip fuel planning tip',
        tone: 'info',
        items: [
          'Highway cruising, proper tire pressure, and moderate speeds generally improve fuel economy by 10%–20% over stop-and-go city traffic.',
          'Add a 10%–15% buffer for traffic, hills, air conditioning, and detours on long drives.'
        ],
        disclaimer: 'Estimate only: Pump prices and real-world MPG/L-per-100km fluctuate with driving style, load, weather, and traffic.'
      },
      'construction': {
        title: 'Material ordering checklist',
        tone: 'info',
        items: [
          'Keep a 10% waste margin for straight tile/floor layouts and 15% for diagonal patterns or complex room corners.',
          'Order all tiles or flooring from the same dye/batch lot to keep color tone uniform.'
        ],
        disclaimer: 'Estimate only: Always verify final measurements on site with your contractor before placing bulk non-returnable orders.'
      },
      'tip': {
        title: 'Quick etiquette & split note',
        tone: 'info',
        items: [
          'Tipping customs vary globally—15%–20% is common in North America, while service charges may already be included in Europe, Asia, or the Middle East.',
          'Tap Share Result or WhatsApp below to send the clean per-person total to your group.'
        ],
        disclaimer: 'Calculation helper: Check your final printed receipt to confirm whether a service charge or gratuity is already added.'
      },
      'tip-split-biz': {
        title: 'Receipt & expense tip',
        tone: 'info',
        items: [
          'Toggle Pre-Tax vs. Post-Tax tipping to match local dining conventions or company expense policies.',
          'Use WhatsApp or Copy Report to attach a clean split summary to your group chat or expense log.'
        ],
        disclaimer: 'Calculation helper: Always verify final card totals and included service fees on the merchant receipt.'
      },
      'sleep': {
        title: 'Consistent sleep routine tip',
        tone: 'info',
        items: [
          'Adults generally feel sharpest after 5–6 complete 90-minute cycles (7.5–9 hours) plus ~15 minutes to drift off.',
          'Keeping wake-up time steady each morning helps anchor your natural circadian rhythm.'
        ],
        disclaimer: 'General wellness estimate: Average 90-minute cycles vary by individual and age. Consult a clinician for persistent fatigue or sleep disorders.'
      },
      'pregnancy': {
        title: 'Prenatal milestone note',
        tone: 'info',
        items: [
          'Only a small percentage of babies arrive on the exact calculated due date—most healthy births occur between 37 and 42 weeks.',
          'Track trimester milestones alongside scheduled prenatal checkups.'
        ],
        disclaimer: 'Educational estimate only — not medical advice. Confirm your official due date and care plan with your OB-GYN or midwife.'
      },
      'age-birthday': {
        title: 'Exact calendar math note',
        tone: 'info',
        items: [
          'Accounts automatically for leap years (Feb 29) and exact month lengths (28–31 days).',
          'Update the "Calculate Age As Of" date to check future milestone birthdays or legal age cutoffs.'
        ],
        disclaimer: 'Calendar-exact calculation based on the standard Gregorian calendar and your entered dates.'
      },
      'date-diff': {
        title: 'Inclusive vs. Exclusive counting guide',
        tone: 'info',
        items: [
          'Inclusive mode counts both Start Date and End Date (ideal for hotel stays, contracts, and leave schedules — Jan 1 to Jan 30 = 30 days).',
          'Switch to Exclusive mode for elapsed nights or days between two timestamps.'
        ],
        disclaimer: 'Calendar-exact Gregorian date math using your local device date (DST-safe).'
      },
      'business-days': {
        title: 'Working-day schedule note',
        tone: 'info',
        items: [
          'Use the Total Days input or +7 / +15 / +30 / +45 / +90 presets to jump straight to your target deadline.',
          'Enter local public or company holidays above to deduct them from net working days.'
        ],
        disclaimer: 'Uses standard Monday–Friday workweeks. Regional weekends (e.g., Fri–Sat) and statutory holidays vary by country.'
      },
      'timezone': {
        title: 'Global scheduling tip',
        tone: 'info',
        items: [
          'Double-check the (+1 day) or (−1 day) indicator when booking across the Americas, Europe, Asia, and Australia.',
          'Verify Daylight Saving Time transitions in spring and autumn, as countries shift dates independently.'
        ],
        disclaimer: 'Based on standard fixed UTC offsets entered. Confirm live DST rules for future calendar dates.'
      },
      'units': {
        title: 'Unit conversion precision note',
        tone: 'info',
        items: [
          'Try our Universal Unit Converter for full side-by-side matrices across length, weight, temperature, and speed.',
          'Results use official SI/NIST conversion constants.'
        ],
        disclaimer: 'Mathematical conversion based on exact international standard definitions; rounded for easy reading.'
      },
      'univ-units': {
        title: 'All-units reference note',
        tone: 'info',
        items: [
          'Review the full equivalents matrix below to compare metric and imperial values at a glance.',
          'Exact SI/NIST conversion ratios are applied before final display rounding.'
        ],
        disclaimer: 'Mathematical conversion based on exact international standard definitions; verify tolerances for regulated engineering specs.'
      },
      'percentage': {
        title: 'Percentage reading guide',
        tone: 'info',
        items: [
          'All three common questions—X% of Y, ratio %, and % change—compute simultaneously in one view.',
          'Remember that a 50% drop requires a 100% gain to return to the starting value.'
        ],
        disclaimer: 'Exact arithmetic calculation based solely on the numbers entered.'
      },
      'pct-change': {
        title: 'Growth & comparison tip',
        tone: 'info',
        items: [
          'Use A → B % to measure growth or decline from a starting baseline; use Diff % for symmetric comparisons with no fixed baseline.',
          'Check multipliers (e.g., 1.25×) when compounding multi-step changes.'
        ],
        disclaimer: 'Exact arithmetic calculation; historical % changes never guarantee future growth rates.'
      },
      'gpa': {
        title: 'Academic planning tip',
        tone: 'info',
        items: [
          'High-credit courses (4–5 cr) shift your cumulative GPA far more than 1–2 credit seminars.',
          'Add or remove courses above to test "what-if" semester grade targets.'
        ],
        disclaimer: 'Estimate only: Uses the standard unweighted 4.0 scale. Schools differ on +/- weights, honors/AP points, and retake rules.'
      },
      'scientific': {
        title: 'Expression entry tip',
        tone: 'info',
        items: [
          'Switch cleanly between DEG (degrees) and RAD (radians) before evaluating trig functions like sin, cos, or tan.',
          'Tap = to save the current answer as ANS for chained multi-step formulas.'
        ],
        disclaimer: 'Evaluated locally via safe arithmetic parsing; extreme values may reflect standard IEEE-754 floating-point precision limits.'
      },
      'overtime': {
        title: 'Overtime payroll check',
        tone: 'info',
        items: [
          'Confirm whether your contract uses Basic Wage or Full Gross Wage when computing hourly overtime rates.',
          'Double-check holiday and rest-day multipliers under your local labor statute.'
        ],
        disclaimer: 'Gross estimate only: Excludes income tax, social insurance, and statutory caps. Confirm final payroll rules with HR or a labor specialist.'
      },
      'vacation-salary': {
        title: 'Annual leave payout check',
        tone: 'info',
        items: [
          'Match the payroll divisor (30, 26, or 22 days) specified in your employment contract or employee handbook.',
          'Add contractual travel stipends separately; exit gratuity is calculated on the End-of-Service tool.'
        ],
        disclaimer: 'Estimate only: Leave accrual caps, unpaid absences, taxes, and contract rules vary by employer and jurisdiction and are not guaranteed.'
      },
      'emi-prepayment': {
        title: 'Prepayment strategy tip',
        tone: 'good',
        items: [
          'Extra payments made early in a loan yield far bigger compounding interest savings than the same amount paid near maturity.',
          'Confirm your lender reduces remaining tenure rather than lowering monthly EMI, and check for prepayment penalties.'
        ],
        disclaimer: 'Projection only: Assumes a fixed APR and steady extra payments with zero penalties. Variable-rate loans fluctuate and savings are not guaranteed.'
      },
      'refinance': {
        title: 'Refinance break-even check',
        tone: 'info',
        items: [
          'Include every upfront cost—origination, appraisal, title, and legal fees—to get an honest break-even timeline.',
          'Avoid blindly resetting back to a long term if lower monthly payments raise lifetime total interest.'
        ],
        disclaimer: 'Planning estimate: Assumes fixed rates and excludes taxes, insurance, and escrow shifts. Request official lender quotes before refinancing.'
      },
      'capital-gains': {
        title: 'Capital gains planning note',
        tone: 'info',
        items: [
          'Enter documented buy/sell commissions and transaction fees to avoid overstating taxable profit.',
          'Verify holding-period thresholds and annual tax-free exemptions that apply in your tax residency.'
        ],
        disclaimer: 'Educational estimate only — not tax advice. Tax rates, surcharges, exemptions, and loss-offset rules vary by country and are not guaranteed.'
      },
      'heart-rate': {
        title: 'Training zone guidance',
        tone: 'info',
        items: [
          'Measure resting heart rate after waking for a more accurate personalized Karvonen (HRR) calculation.',
          'Pair Zone 2 steady cardio with brief higher-zone efforts based on your fitness level and recovery.'
        ],
        disclaimer: 'Wellness estimate only: Individual Max HR varies ±10–12 bpm. Heat, stress, caffeine, and medications affect BPM—consult a clinician if unsure.'
      },
      'lean-body': {
        title: 'Body composition reading tip',
        tone: 'info',
        items: [
          'Compare Boer, James, and Hume side by side to gauge a realistic lean-tissue range.',
          'Use lean body mass alongside Body Fat % when tracking long-term strength or fat-loss trends.'
        ],
        disclaimer: 'Formula estimate only: Population equations cannot measure muscle directly; athletes and clinical needs should verify with DEXA or a professional.'
      },
      'gpa-to-pct': {
        title: 'Transcript conversion tip',
        tone: 'info',
        items: [
          'Switch between Standard Linear, CBSE ×9.5, and VTU formulas to compare common academic scales.',
          'Always confirm the exact conversion formula accepted by your target university or employer.'
        ],
        disclaimer: 'Reference estimate only: Institutions apply unique rounding, honors weighting, and transcript policies. Official evaluations supersede calculator estimates.'
      },
      'simple-interest': {
        title: 'Simple interest check',
        tone: 'info',
        items: [
          'Compare simple interest side by side with our Compound Interest Calculator for multi-year deposits.',
          'Verify whether your bank uses a 365-day or 360-day year basis on daily contracts.'
        ],
        disclaimer: 'Estimate only: Excludes taxes, fees, inflation, and compounding clauses. Deposit returns and loan charges are not guaranteed.'
      },
      'take-home': {
        title: 'Paycheck planning tip',
        tone: 'info',
        items: [
          'Use your effective (average) tax rate rather than your top marginal tax bracket.',
          'Add non-taxable housing or meal stipends separately in Tax-Free Allowances.'
        ],
        disclaimer: 'Planning estimate only — not tax advice. Actual payroll withholdings vary by country, filing status, benefit caps, and local taxes and are not guaranteed.'
      },
      'depreciation': {
        title: 'Resale value planning note',
        tone: 'info',
        items: [
          'Set First-Year Extra Drop to 0% when evaluating used vehicles.',
          'Compare total depreciation against loan interest and fuel cost to judge true ownership expense.'
        ],
        disclaimer: 'Projection only: Real resale prices vary widely by mileage, condition, service history, brand demand, and market cycles and are not guaranteed.'
      },
      'calorie-burn': {
        title: 'Workout estimate note',
        tone: 'info',
        items: [
          'Uses peer-reviewed MET intensity values from the Compendium of Physical Activities.',
          'Consistency over weeks matters far more than any single workout calorie reading.'
        ],
        disclaimer: 'Wellness estimate only — not medical advice. Actual expenditure varies ±15%–25% with fitness level, terrain, heat, and pacing and is not guaranteed.'
      }
    };
    return map[calcId] || {
      title: 'How to use this estimate',
      tone: 'info',
      items: ['Review the breakdown rows and formula guide below to see every assumption behind your result.'],
      disclaimer: 'Educational estimate only — real-world results may vary based on market shifts, personal factors, or local rules and are not guaranteed.'
    };
  }

  function getHealthMetrics() {
    var sys = strVal('f-unitsys') || 'metric';
    var isImp = sys === 'imperial';
    var rawW = val('f-kg');
    var kg = isImp ? rawW * 0.45359237 : rawW;
    var cm = 170;
    if (isImp) {
      var ft = val('f-ft');
      var inch = val('f-in');
      cm = (ft * 12 + inch) * 2.54;
    } else {
      cm = val('f-cm');
    }
    cm = Math.max(100, Math.min(250, cm || 170));
    kg = Math.max(20, Math.min(350, kg || 70));
    var toCm = function (v) { return isImp ? v * 2.54 : v; };
    return {
      sys: sys,
      isImp: isImp,
      kg: kg,
      lb: kg * 2.20462262,
      cm: cm,
      inches: cm / 2.54,
      toCm: toCm
    };
  }

  function escapeHtmlLite(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function renderResult(out) {
    var labelEl = document.getElementById('res-label');
    var bigEl = document.getElementById('res-big');
    var statusEl = document.getElementById('res-status');
    var barBox = document.getElementById('res-breakdown');
    var rowsEl = document.getElementById('res-rows');
    var noteEl = document.getElementById('res-note');
    var guidanceEl = document.getElementById('res-guidance');
    var extraEl = document.getElementById('res-extra');

    if (labelEl) labelEl.textContent = out.label || 'Result';
    if (bigEl) bigEl.textContent = out.big || '—';

    if (statusEl) {
      if (out.status && out.status.text) {
        var tone = out.status.tone || 'info';
        statusEl.className = 'res-status is-' + tone;
        statusEl.textContent = out.status.text;
        statusEl.hidden = false;
      } else {
        statusEl.hidden = true;
        statusEl.textContent = '';
      }
    }

    if (barBox) {
      if (out.segments && out.segments.length) {
        var total = 0;
        out.segments.forEach(function (s) { total += Math.max(0, s.val); });
        if (total > 0) {
          var classes = ['b-a', 'b-b', 'b-c', 'b-d'];
          var colors = ['#1D4ED8', '#059669', '#D97706', '#7C3AED'];
          var barHtml = '';
          var legHtml = '';
          out.segments.forEach(function (s, idx) {
            var v = Math.max(0, s.val);
            var pct = Math.round((v / total) * 100);
            barHtml += '<div class="b-seg ' + classes[idx % 4] + '" style="flex-grow:' + Math.max(0.01, v / total).toFixed(4) + '"></div>';
            legHtml += '<span><i style="background:' + colors[idx % 4] + '"></i>' + s.name + ': ' + pct + '%</span>';
          });
          barBox.innerHTML = '<div class="breakdown-bar" role="img" aria-label="Result breakdown">' + barHtml + '</div><div class="breakdown-legend">' + legHtml + '</div>';
          barBox.hidden = false;
        } else {
          barBox.hidden = true;
        }
      } else {
        barBox.hidden = true;
      }
    }

    if (rowsEl) {
      rowsEl.innerHTML = (out.rows || []).map(function (r) {
        return '<div class="res-row"><span>' + r[0] + '</span><strong>' + r[1] + '</strong></div>';
      }).join('');
    }
    if (noteEl) noteEl.textContent = out.note || '';

    var calcId = (document.body && document.body.getAttribute('data-calc')) || '';
    var gData = out.guidance || defaultGuidanceFor(calcId);
    var fallbackDisc = (defaultGuidanceFor(calcId) || {}).disclaimer ||
      'Educational estimate only: Past records and standard formulas are used for planning—actual future outcomes are not guaranteed.';
    var finalDisc = (gData && gData.disclaimer) || fallbackDisc;

    if (guidanceEl) {
      if (gData && gData.items && gData.items.length) {
        var gTone = gData.tone || 'info';
        guidanceEl.className = 'res-guidance is-' + gTone;
        var artHtml = gData.article ? '<div class="rg-article">' + escapeHtmlLite(gData.article) + '</div>' : '';
        var formHtml = gData.formula ? '<pre class="rg-formula">' + escapeHtmlLite(gData.formula) + '</pre>' : '';
        guidanceEl.innerHTML =
          '<div class="rg-title">' + escapeHtmlLite(gData.title || 'Guidance & Context') + '</div>' +
          artHtml +
          formHtml +
          '<ul class="rg-list">' + gData.items.map(function (it) { return '<li>' + escapeHtmlLite(it) + '</li>'; }).join('') + '</ul>' +
          '<p class="rg-disclaimer"><strong>Basis &amp; Disclaimer:</strong> ' + escapeHtmlLite(finalDisc) + '</p>';
        guidanceEl.hidden = false;
      } else {
        guidanceEl.hidden = true;
        guidanceEl.innerHTML = '';
      }
    }

    if (extraEl) extraEl.innerHTML = out.extra || '';

    var pageTitle = (out.shareTitle || document.title.split('|')[0].trim());
    var shareLines = [
      'CalcPointer Summary — ' + pageTitle,
      '━━━━━━━━━━━━━━━━━━',
      (out.label || 'Result') + ': ' + (out.big || '—')
    ];
    if (out.status && out.status.text) shareLines.push('Status: ' + out.status.text);
    if (gData && gData.article) shareLines.push('Reference: ' + gData.article);
    if (gData && gData.formula) shareLines.push('Formula: ' + gData.formula.replace(/\n/g, ' | '));
    if (out.rows && out.rows.length) {
      shareLines.push('');
      out.rows.forEach(function (r) { shareLines.push('• ' + r[0] + ': ' + r[1]); });
    }
    shareLines.push('');
    shareLines.push('Note: ' + finalDisc);
    shareLines.push('Try this calculator: ' + location.href);
    window.CP_LAST_SHARE = shareLines.join('\n');
    var waBtn = document.getElementById('btn-wa');
    if (waBtn) waBtn.href = 'https://wa.me/?text=' + encodeURIComponent(window.CP_LAST_SHARE);
  }

  // Calculator implementations for all 28 global tools
  var ENGINE = {
    'currency': function () {
      var amt = val('f-amt');
      var from = strVal('f-from') || 'USD';
      var to = strVal('f-to') || 'EUR';
      var rFrom = FX_RATES[from] || 1;
      var rTo = FX_RATES[to] || 1;
      var rate = rTo / rFrom;
      var res = amt * rate;
      var inv = rate ? 1 / rate : 0;
      var pins = getPinnedCurrencies().filter(function (c) { return c !== from; });
      var pinnedHtml = pins.length
        ? '<div class="fx-matrix-head"><span>Pinned Conversions (' + fmtNum(amt, 0) + ' ' + from + ')</span></div>' +
          '<div class="fx-matrix">' + pins.map(function (code) {
            var pr = (FX_RATES[code] || 1) / rFrom;
            var pv = amt * pr;
            return '<div class="fx-cell">' +
              '<button type="button" class="fx-unpin" data-unpin="' + code + '" aria-label="Unpin ' + code + '">×</button>' +
              '<small>' + getCurFlag(code) + ' ' + code + '</small>' +
              '<strong>' + fmtNum(pv, pv >= 100 ? 2 : 4) + '</strong>' +
              '</div>';
          }).join('') + '</div>'
        : '';
      var presets = [1, 10, 50, 100, 500, 1000, 5000];
      var matrix = pinnedHtml +
        '<div class="fx-matrix-head"><span>Quick Amounts (' + from + ' → ' + to + ')</span></div>' +
        '<div class="fx-matrix">' + presets.map(function (p) {
          return '<div class="fx-cell"><small>' + fmtNum(p, 0) + ' ' + from + '</small><strong>' + fmtNum(p * rate, (p * rate) >= 100 ? 2 : 4) + ' ' + to + '</strong></div>';
        }).join('') + '</div>';
      return {
        label: fmtNum(amt, 2) + ' ' + from + ' equals',
        big: fmtNum(res, res >= 100 ? 2 : 4) + ' ' + to,
        segments: [
          { name: 'Base ' + from, val: 50 },
          { name: 'Converted ' + to, val: 50 }
        ],
        rows: [
          ['Exchange rate', '1 ' + from + ' = ' + fmtNum(rate, rate >= 10 ? 2 : 4) + ' ' + to],
          ['Inverse rate', '1 ' + to + ' = ' + fmtNum(inv, inv >= 10 ? 2 : 4) + ' ' + from],
          ['Currencies supported', (window.CP_CURRENCIES || []).length + ' global ISO codes (A–Z)'],
          ['Rate source', FX_META.live ? 'Live (' + FX_META.updated + ')' : 'Built-in reference rates']
        ],
        note: 'Mid-market exchange rates for planning. Banks and card issuers may apply a small FX spread.',
        extra: matrix
      };
    },

    'gold': function () {
      var metal = strVal('f-metal') || 'XAU';
      var purity = parseFloat(strVal('f-purity')) || 1;
      var weight = val('f-weight');
      var unit = strVal('f-unit') || 'g';
      var makePct = val('f-making');
      var taxPct = val('f-tax');
      var cur = getCur();
      var fx = FX_RATES[cur] || 1;
      var ozPriceUsd = METALS[metal] || 2680;
      var unitToOz = { g: 1 / 31.1034768, oz: 1, kg: 32.1507466, tola: 11.6638038 / 31.1034768, dwt: 1 / 20 };
      var ounces = weight * (unitToOz[unit] || (1 / 31.1034768));
      var pureValue = ounces * ozPriceUsd * purity * fx;
      var making = pureValue * (makePct / 100);
      var subtotal = pureValue + making;
      var tax = subtotal * (taxPct / 100);
      var total = subtotal + tax;
      var perGram = (ozPriceUsd / 31.1034768) * purity * fx;
      return {
        label: 'Estimated total price',
        big: fmtCur2(total, cur),
        segments: [
          { name: 'Metal value', val: pureValue },
          { name: 'Making fee', val: making },
          { name: 'Tax/VAT', val: tax }
        ],
        rows: [
          ['Spot price per gram', fmtCur2(perGram, cur)],
          ['Pure metal value', fmtCur2(pureValue, cur)],
          ['Making / crafting fee', fmtCur2(making, cur)],
          ['Tax / VAT (' + taxPct + '%)', fmtCur2(tax, cur)]
        ],
        note: METALS.live ? 'Live global spot feed converted to ' + cur + '.' : 'Using built-in reference spot prices converted to ' + cur + '.'
      };
    },

    'compound': function () {
      var pv = val('f-principal');
      var pmtAmt = val('f-monthly');
      var ratePct = val('f-rate');
      var rate = ratePct / 100;
      var years = Math.max(1, val('f-years'));
      var n = parseInt(strVal('f-freq'), 10) || 12;
      var totalMonths = years * 12;
      var rMonthly = Math.pow(1 + rate / n, n / 12) - 1;
      var bal = pv;
      for (var m = 0; m < totalMonths; m++) {
        bal = bal * (1 + rMonthly) + pmtAmt;
      }
      var contributed = pv + pmtAmt * totalMonths;
      var interest = Math.max(0, bal - contributed);
      var intShare = bal ? (interest / bal) * 100 : 0;
      return {
        label: 'Future balance after ' + years + ' years',
        big: fmtCur(bal),
        status: {
          text: intShare >= 40 ? 'Strong compounding effect' : 'Steady principal growth',
          tone: intShare >= 40 ? 'good' : 'info'
        },
        segments: [
          { name: 'Principal', val: pv },
          { name: 'Deposits', val: pmtAmt * totalMonths },
          { name: 'Interest', val: interest }
        ],
        rows: [
          ['Starting principal', fmtCur(pv)],
          ['Total contributions', fmtCur(pmtAmt * totalMonths)],
          ['Compound interest earned', fmtCur(interest)],
          ['Interest share of total', fmtNum(intShare, 1) + '%']
        ],
        note: 'Assumes steady monthly contributions and the chosen compounding frequency.',
        guidance: investGuidance(ratePct)
      };
    },

    'sip': function () {
      var monthly = val('f-monthly');
      var stepUp = val('f-stepup') / 100;
      var ratePct = val('f-rate');
      var rate = ratePct / 100;
      var years = Math.max(1, val('f-years'));
      var infl = val('f-infl') / 100;
      var rM = rate / 12;
      var bal = 0, invested = 0, curPmt = monthly;
      for (var y = 0; y < years; y++) {
        for (var m = 0; m < 12; m++) {
          bal = (bal + curPmt) * (1 + rM);
          invested += curPmt;
        }
        curPmt = curPmt * (1 + stepUp);
      }
      var gains = Math.max(0, bal - invested);
      var realBal = bal / Math.pow(1 + infl, years);
      var mult = invested > 0 ? bal / invested : 0;
      return {
        label: 'Projected portfolio value',
        big: fmtCur(bal),
        status: {
          text: fmtNum(mult, 2) + 'x money multiple',
          tone: mult >= 2 ? 'good' : 'info'
        },
        segments: [
          { name: 'Invested', val: invested },
          { name: 'Estimated returns', val: gains }
        ],
        rows: [
          ['Total invested', fmtCur(invested)],
          ['Estimated wealth gain', fmtCur(gains)],
          ['Final monthly contribution', fmtCur(monthly * Math.pow(1 + stepUp, Math.max(0, years - 1)))],
          ['Inflation-adjusted value', fmtCur(realBal)]
        ],
        note: 'Projections are illustrative estimates; real investment returns fluctuate over time.',
        guidance: investGuidance(ratePct)
      };
    },

    'retirement': function () {
      var age = val('f-age');
      var retAge = Math.max(age + 1, val('f-retage'));
      var saved = val('f-saved');
      var monthly = val('f-monthly');
      var match = val('f-match');
      var ratePct = val('f-rate');
      var rate = ratePct / 100;
      var years = retAge - age;
      var rM = rate / 12;
      var totalM = years * 12;
      var bal = saved;
      for (var i = 0; i < totalM; i++) {
        bal = bal * (1 + rM) + monthly + match;
      }
      var contrib = saved + (monthly + match) * totalM;
      var growth = Math.max(0, bal - contrib);
      var safeAnnual = bal * 0.04;
      return {
        label: 'Projected nest egg at age ' + retAge,
        big: fmtCur(bal),
        status: {
          text: fmtCur(safeAnnual / 12) + '/mo est. retirement income',
          tone: 'good'
        },
        segments: [
          { name: 'Your savings', val: saved + monthly * totalM },
          { name: 'Employer match', val: match * totalM },
          { name: 'Investment growth', val: growth }
        ],
        rows: [
          ['Monthly income (4% rule)', fmtCur(safeAnnual / 12)],
          ['Annual income (4% rule)', fmtCur(safeAnnual)],
          ['Total contributions', fmtCur(contrib)],
          ['Investment growth', fmtCur(growth)]
        ],
        note: 'Uses the classic 4% withdrawal rule as a planning benchmark for retirement income.',
        guidance: investGuidance(ratePct)
      };
    },

    'mortgage': function () {
      var price = val('f-price');
      var downPct = val('f-down');
      var down = price * (downPct / 100);
      var loan = Math.max(0, price - down);
      var rate = val('f-rate') / 100 / 12;
      var years = Math.max(1, val('f-years'));
      var taxYr = val('f-tax');
      var insYr = val('f-ins');
      var pi = pmt(rate, years * 12, loan);
      var taxMo = taxYr / 12;
      var insMo = insYr / 12;
      var totalMo = pi + taxMo + insMo;
      var totalInt = Math.max(0, pi * years * 12 - loan);
      var recIncome = (totalMo / 0.28) * 12;
      return {
        label: 'Estimated monthly payment',
        big: fmtCur(totalMo),
        segments: [
          { name: 'Principal & Interest', val: pi },
          { name: 'Property tax', val: taxMo },
          { name: 'Insurance', val: insMo }
        ],
        rows: [
          ['Loan amount', fmtCur(loan)],
          ['Down payment (' + downPct + '%)', fmtCur(down)],
          ['Total interest paid', fmtCur(totalInt)],
          ['Suggested gross income (28%)', fmtCur(recIncome) + '/yr']
        ],
        note: 'Uses the 28% front-end affordability guideline. HOA fees and PMI are not included.'
      };
    },

    'auto-loan': function () {
      var price = val('f-price');
      var down = val('f-down');
      var trade = val('f-trade');
      var taxPct = val('f-tax');
      var rate = val('f-rate') / 100 / 12;
      var months = Math.max(12, val('f-months'));
      var taxable = Math.max(0, price - trade);
      var tax = taxable * (taxPct / 100);
      var loan = Math.max(0, price + tax - down - trade);
      var mo = pmt(rate, months, loan);
      var totalInt = Math.max(0, mo * months - loan);
      return {
        label: 'Monthly car payment',
        big: fmtCur(mo),
        segments: [
          { name: 'Loan principal', val: loan },
          { name: 'Total interest', val: totalInt },
          { name: 'Down + trade', val: down + trade }
        ],
        rows: [
          ['Total financed', fmtCur(loan)],
          ['Sales tax / VAT', fmtCur(tax)],
          ['Total interest', fmtCur(totalInt)],
          ['Total cost of vehicle', fmtCur(mo * months + down + trade)]
        ],
        note: 'Check dealer fees, registration, and comprehensive insurance separately.'
      };
    },

    'credit-card': function () {
      var bal = val('f-bal');
      var apr = val('f-apr') / 100 / 12;
      var pay = val('f-pay');
      if (bal <= 0 || pay <= 0) {
        return { label: 'Payoff time', big: 'Enter values', rows: [] };
      }
      if (apr > 0 && pay <= bal * apr) {
        return {
          label: 'Payment too low',
          big: 'Will not pay off',
          rows: [['Minimum to cover interest', fmtCur(bal * apr + 1) + '/mo']],
          note: 'Your monthly payment must exceed the first month’s interest charge.'
        };
      }
      var m = 0, b = bal, totInt = 0;
      while (b > 0.01 && m < 600) {
        var interest = b * apr;
        totInt += interest;
        b = b + interest - pay;
        m++;
      }
      var yrs = Math.floor(m / 12), remM = m % 12;
      var timeStr = (yrs ? yrs + ' yr ' : '') + remM + ' mo';
      return {
        label: 'Estimated debt-free in',
        big: timeStr.trim(),
        segments: [
          { name: 'Original balance', val: bal },
          { name: 'Total interest', val: totInt }
        ],
        rows: [
          ['Total interest paid', fmtCur(totInt)],
          ['Total amount repaid', fmtCur(bal + totInt)],
          ['Total monthly payments', m + ' months'],
          ['Interest share', fmtNum(((totInt / (bal + totInt)) * 100), 1) + '%']
        ],
        note: 'Assumes no new purchases are charged to the card during repayment.'
      };
    },

    'salary': function () {
      var hourly = val('f-hourly');
      var hours = val('f-hours');
      var weeks = val('f-weeks');
      var taxPct = val('f-tax');
      var grossYear = hourly * hours * weeks;
      var taxYear = grossYear * (taxPct / 100);
      var netYear = grossYear - taxYear;
      return {
        label: 'Annual take-home pay',
        big: fmtCur(netYear),
        segments: [
          { name: 'Net take-home', val: netYear },
          { name: 'Estimated tax', val: taxYear }
        ],
        rows: [
          ['Gross annual salary', fmtCur(grossYear)],
          ['Monthly take-home', fmtCur(netYear / 12)],
          ['Bi-weekly take-home', fmtCur(netYear / 26)],
          ['Effective hourly after tax', fmtCur2(hours * weeks ? netYear / (hours * weeks) : 0)]
        ],
        note: 'Adjust the effective tax rate slider to reflect income tax, social security, or pension deductions.'
      };
    },

    'raise': function () {
      var cur = val('f-salary');
      var pct = val('f-pct');
      var taxPct = val('f-tax');
      var inc = cur * (pct / 100);
      var next = cur + inc;
      var netInc = inc * (1 - taxPct / 100);
      return {
        label: 'New annual salary',
        big: fmtCur(next),
        segments: [
          { name: 'Current salary', val: cur },
          { name: 'Annual raise', val: inc }
        ],
        rows: [
          ['Gross raise per year', fmtCur(inc)],
          ['Gross raise per month', fmtCur(inc / 12)],
          ['Est. net raise per month', fmtCur(netInc / 12)],
          ['New hourly rate (2,080 hrs)', fmtCur2(next / 2080)]
        ],
        note: 'Net raise uses your chosen marginal tax rate to estimate take-home gain.'
      };
    },

    'vat': function () {
      var amt = val('f-amt');
      var rate = val('f-rate') / 100;
      var mode = strVal('f-mode') || 'add';
      var net, tax, gross;
      if (mode === 'add') {
        net = amt; tax = amt * rate; gross = amt + tax;
      } else {
        gross = amt; net = amt / (1 + rate); tax = gross - net;
      }
      return {
        label: mode === 'add' ? 'Total price (incl. tax)' : 'Price before tax (excl. tax)',
        big: fmtCur2(mode === 'add' ? gross : net),
        segments: [
          { name: 'Net price', val: net },
          { name: 'Tax / VAT', val: tax }
        ],
        rows: [
          ['Net amount (excl. tax)', fmtCur2(net)],
          ['Tax / VAT (' + fmtNum(rate * 100, 2) + '%)', fmtCur2(tax)],
          ['Gross total (incl. tax)', fmtCur2(gross)]
        ],
        note: 'Switch between Add Tax (forward) and Remove Tax (reverse) to extract embedded VAT/GST.'
      };
    },

    'margin': function () {
      var cost = val('f-cost');
      var rev = val('f-rev');
      var profit = rev - cost;
      var margin = rev > 0 ? (profit / rev) * 100 : 0;
      var markup = cost > 0 ? (profit / cost) * 100 : 0;
      return {
        label: 'Gross profit margin',
        big: fmtNum(margin, 2) + '%',
        segments: [
          { name: 'Cost', val: Math.max(0, cost) },
          { name: 'Profit', val: Math.max(0, profit) }
        ],
        rows: [
          ['Gross profit', fmtCur2(profit)],
          ['Markup percentage', fmtNum(markup, 2) + '%'],
          ['Return on Investment (ROI)', fmtNum(markup, 2) + '%'],
          ['Cost share of revenue', fmtNum(rev > 0 ? (cost / rev) * 100 : 0, 1) + '%']
        ],
        note: 'Margin divides profit by selling price; markup and ROI divide profit by cost.'
      };
    },

    'freelance': function () {
      var goal = val('f-goal');
      var exp = val('f-exp');
      var taxPct = val('f-tax') / 100;
      var hoursWk = Math.max(1, val('f-hours'));
      var weeksOff = val('f-off');
      var workWks = Math.max(1, 52 - weeksOff);
      var grossNeeded = (goal + exp) / Math.max(0.1, 1 - taxPct);
      var billableHrs = workWks * hoursWk;
      var hourly = grossNeeded / billableHrs;
      var dayRate = hourly * 8;
      var taxEst = grossNeeded * taxPct;
      return {
        label: 'Target billable hourly rate',
        big: fmtCur2(hourly) + '/hr',
        segments: [
          { name: 'Take-home income', val: goal },
          { name: 'Taxes', val: taxEst },
          { name: 'Overhead', val: exp }
        ],
        rows: [
          ['Suggested day rate (8 hrs)', fmtCur(dayRate)],
          ['Weekly billable target', fmtCur(grossNeeded / workWks)],
          ['Gross revenue needed', fmtCur(grossNeeded)],
          ['Billable hours per year', fmtNum(billableHrs, 0) + ' hrs']
        ],
        note: 'Accounts for unpaid time off, business expenses, and self-employment/income taxes.'
      };
    },

    'bmi': function () {
      var hm = getHealthMetrics();
      var kg = hm.kg;
      var cm = hm.cm;
      var m = cm / 100;
      var bmi = kg / (m * m);
      var cat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Healthy weight' : bmi < 30 ? 'Overweight' : 'Obesity';
      var tone = bmi < 18.5 ? 'warn' : bmi < 25 ? 'good' : bmi < 30 ? 'warn' : 'bad';
      var lo = 18.5 * m * m, hi = 24.9 * m * m;
      var totalIn = cm / 2.54;
      var ft = Math.floor(totalIn / 12);
      var inch = Math.round(totalIn % 12);
      if (inch === 12) { ft++; inch = 0; }
      var tips = bmi < 18.5
        ? ['Add nutrient-dense calories (nuts, olive oil, dairy, whole grains) and aim for gradual weight gain.', 'Include light resistance training to build healthy lean mass.', 'Speak with a clinician if weight dropped unintentionally.']
        : bmi < 25
          ? ['You are inside the standard WHO healthy BMI range for adults.', 'Pair BMI with waist circumference or Body Fat % to track body composition.', 'Maintain regular movement (150+ min/week) and adequate protein.']
          : ['A modest 300–500 kcal/day deficit paired with daily walking and strength work supports steady fat loss.', 'Check Body Fat % alongside BMI if you carry higher muscle mass.', 'Focus on high-fiber foods, protein, and consistent sleep to stay full.'];
      return {
        label: 'Your BMI (' + cat + ')',
        big: fmtNum(bmi, 1),
        status: { text: cat + ' (WHO scale)', tone: tone },
        segments: [
          { name: 'Healthy range', val: Math.min(24.9, bmi) },
          { name: 'Above healthy', val: Math.max(0, bmi - 24.9) }
        ],
        rows: [
          ['WHO category', cat],
          ['Healthy weight range', fmtNum(lo, 1) + ' – ' + fmtNum(hi, 1) + ' kg'],
          ['Healthy range (lb)', fmtNum(lo * 2.20462, 0) + ' – ' + fmtNum(hi * 2.20462, 0) + ' lb'],
          ['Height', fmtNum(cm, 0) + ' cm (' + ft + ' ft ' + inch + ' in)']
        ],
        note: 'BMI is a general screening tool and does not directly measure muscle vs. body fat.',
        guidance: { title: 'What this BMI means for you', tone: tone, items: tips }
      };
    },

    'tdee': function () {
      var sex = strVal('f-sex') || 'm';
      var age = val('f-age');
      var hm = getHealthMetrics();
      var kg = hm.kg;
      var cm = hm.cm;
      var act = parseFloat(strVal('f-act')) || 1.55;
      var bmr = 10 * kg + 6.25 * cm - 5 * age + (sex === 'm' ? 5 : -161);
      var tdee = bmr * act;
      var cut = Math.max(1200, tdee - 500);
      var bulk = tdee + 300;
      return {
        label: 'Daily maintenance calories (TDEE)',
        big: fmtNum(tdee, 0) + ' kcal',
        status: { text: 'Protein goal: ~' + fmtNum(kg * 1.6, 0) + ' g/day', tone: 'info' },
        segments: [
          { name: 'Resting BMR', val: bmr },
          { name: 'Activity burn', val: Math.max(0, tdee - bmr) }
        ],
        rows: [
          ['Basal Metabolic Rate (BMR)', fmtNum(bmr, 0) + ' kcal/day'],
          ['Fat loss (-500 kcal)', fmtNum(cut, 0) + ' kcal/day'],
          ['Lean gain (+300 kcal)', fmtNum(bulk, 0) + ' kcal/day'],
          ['Body weight used', fmtNum(kg, 1) + ' kg (' + fmtNum(hm.lb, 1) + ' lb)']
        ],
        note: 'Calculated using the Mifflin-St Jeor equation, the clinical standard for adults.',
        guidance: {
          title: 'How to use your daily calorie target',
          tone: 'info',
          items: [
            'Stay near ' + fmtNum(tdee, 0) + ' kcal/day to maintain weight; adjust by ~150–200 kcal if your 2-week average scale trend stalls.',
            'Aim for ~' + fmtNum(kg * 1.6, 0) + ' g of protein daily to preserve lean muscle during weight loss or training.',
            'Try our Macro Calculator next to split these calories into protein, carbs, and healthy fats.'
          ]
        }
      };
    },

    'bodyfat': function () {
      var sex = strVal('f-sex') || 'm';
      var hm = getHealthMetrics();
      var h = hm.cm;
      var waist = Math.max(40, hm.toCm(val('f-waist')));
      var neck = Math.max(20, hm.toCm(val('f-neck')));
      var hip = Math.max(50, hm.toCm(val('f-hip')));
      var kg = hm.kg;
      var bf = 0;
      if (sex === 'm') {
        bf = 495 / (1.0324 - 0.19077 * Math.log10(Math.max(1, waist - neck)) + 0.15456 * Math.log10(h)) - 450;
      } else {
        bf = 495 / (1.29579 - 0.35004 * Math.log10(Math.max(1, waist + hip - neck)) + 0.22100 * Math.log10(h)) - 450;
      }
      bf = Math.max(3, Math.min(60, bf));
      var fatMass = kg * (bf / 100);
      var leanMass = Math.max(0, kg - fatMass);

      // ACE (American Council on Exercise) category rating: clear good vs excess label
      var cat = '', tone = 'good', healthyRange = '', advice = '';
      if (sex === 'm') {
        healthyRange = '10% – 20% (Athletic / Fitness: good)';
        if (bf < 6) { cat = 'Essential Fat (Very Low)'; tone = 'warn'; advice = 'Body fat under 6% is very low and hard to sustain safely. Ensure adequate nutrition and recovery.'; }
        else if (bf < 14) { cat = 'Good — Athletic Range'; tone = 'good'; advice = 'Lean, athletic level with strong metabolic health markers for most adult men.'; }
        else if (bf < 18) { cat = 'Good — Fitness Range'; tone = 'good'; advice = 'Healthy, sustainable fitness level. Maintain strength training, protein, and daily steps.'; }
        else if (bf < 25) { cat = 'Average — Acceptable'; tone = 'info'; advice = 'Within normal adult ranges, though dropping toward 15%–20% improves definition and energy.'; }
        else { cat = 'Above Recommended (Excess Fat)'; tone = 'bad'; advice = 'Higher body fat raises long-term health risk. A gradual 300–500 kcal daily deficit with resistance training works best.'; }
      } else {
        healthyRange = '18% – 28% (Athletic / Fitness: good)';
        if (bf < 14) { cat = 'Essential Fat (Very Low)'; tone = 'warn'; advice = 'Body fat under 14% is very low for women and can affect hormones and energy. Avoid going lower without medical guidance.'; }
        else if (bf < 21) { cat = 'Good — Athletic Range'; tone = 'good'; advice = 'Lean, athletic level with strong fitness and metabolic markers.'; }
        else if (bf < 25) { cat = 'Good — Fitness Range'; tone = 'good'; advice = 'Healthy, sustainable fitness range for adult women. Keep up balanced nutrition and strength work.'; }
        else if (bf < 32) { cat = 'Average — Acceptable'; tone = 'info'; advice = 'Within typical adult ranges. Focusing on protein, fiber, and 8,000+ daily steps can trim excess fat steadily.'; }
        else { cat = 'Above Recommended (Excess Fat)'; tone = 'bad'; advice = 'Higher body fat increases cardiometabolic strain. Aim for steady, sustainable fat loss rather than crash dieting.'; }
      }

      var waistHint = sex === 'm'
        ? 'Waist: measure horizontally right at your navel (belly button) while relaxed after a normal exhale.'
        : 'Waist: measure the narrowest part of your torso above the navel. Hip: widest point across the glutes.';
      return {
        label: 'Estimated body fat percentage',
        big: fmtNum(bf, 1) + '%',
        status: { text: cat, tone: tone },
        segments: [
          { name: 'Lean mass', val: leanMass },
          { name: 'Fat mass', val: fatMass }
        ],
        rows: [
          ['Category rating', cat],
          ['Healthy target (' + (sex === 'm' ? 'Men' : 'Women') + ')', healthyRange],
          ['Fat mass', fmtNum(fatMass, 1) + ' kg (' + fmtNum(fatMass * 2.20462, 1) + ' lb)'],
          ['Lean body mass', fmtNum(leanMass, 1) + ' kg (' + fmtNum(leanMass * 2.20462, 1) + ' lb)'],
          ['Formula used', 'U.S. Navy tape-measure method']
        ],
        note: 'Measure on bare skin with a flexible tape flat against the body — snug, not digging in.',
        guidance: {
          title: 'How to measure accurately & next steps',
          tone: tone,
          items: [
            advice,
            waistHint,
            'Neck: measure just below the larynx (Adam’s apple) with the tape sloping slightly downward in front.'
          ]
        }
      };
    },

    'sleep': function () {
      var mode = strVal('f-mode') || 'wake';
      var t = strVal('f-time') || '07:00';
      var parts = t.split(':');
      var mins = (parseInt(parts[0], 10) || 0) * 60 + (parseInt(parts[1], 10) || 0);
      var fallAsleep = 15;
      var cycles = [6, 5, 4];
      function fmtClock(m) {
        m = ((m % 1440) + 1440) % 1440;
        var h = Math.floor(m / 60), mm = m % 60;
        var ap = h >= 12 ? 'PM' : 'AM';
        var h12 = h % 12 || 12;
        return h12 + ':' + (mm < 10 ? '0' : '') + mm + ' ' + ap;
      }
      var times = cycles.map(function (c) {
        return mode === 'wake' ? fmtClock(mins - c * 90 - fallAsleep) : fmtClock(mins + c * 90 + fallAsleep);
      });
      return {
        label: mode === 'wake' ? 'Best bedtime (6 cycles / 9 hrs)' : 'Best wake-up time (6 cycles / 9 hrs)',
        big: times[0],
        segments: [
          { name: 'REM & light', val: 75 },
          { name: 'Deep sleep', val: 25 }
        ],
        rows: [
          ['6 cycles (9.0 hrs — optimal)', times[0]],
          ['5 cycles (7.5 hrs — recommended)', times[1]],
          ['4 cycles (6.0 hrs — minimum)', times[2]],
          ['Fall-asleep buffer', '15 minutes included']
        ],
        note: 'Waking between complete 90-minute sleep cycles helps prevent morning grogginess.'
      };
    },

    'electricity': function () {
      var watts = val('f-watts');
      var hrs = val('f-hours');
      var rate = val('f-rate');
      var kwhDay = (watts * hrs) / 1000;
      var dayCost = kwhDay * rate;
      var moCost = dayCost * 30;
      var yrCost = dayCost * 365;
      return {
        label: 'Monthly electricity cost',
        big: fmtCur2(moCost),
        segments: [
          { name: 'Usage (kWh/mo)', val: kwhDay * 30 },
          { name: 'Annualized share', val: kwhDay * 10 }
        ],
        rows: [
          ['Daily cost', fmtCur2(dayCost)],
          ['Annual cost (365 days)', fmtCur(yrCost)],
          ['Energy per day', fmtNum(kwhDay, 2) + ' kWh'],
          ['Energy per year', fmtNum(kwhDay * 365, 0) + ' kWh']
        ],
        note: 'Check your appliance nameplate for wattage (W) and your utility bill for price per kWh.'
      };
    },

    'fuel': function () {
      var dist = val('f-dist');
      var eff = Math.max(0.1, val('f-eff'));
      var unit = strVal('f-unit') || 'l100';
      var price = val('f-price');
      var fuelNeeded = 0;
      var labelFuel = 'L';
      if (unit === 'l100') { fuelNeeded = (dist / 100) * eff; labelFuel = 'L'; }
      else if (unit === 'mpg') { fuelNeeded = dist / eff; labelFuel = 'gal'; }
      else { fuelNeeded = dist / eff; labelFuel = 'L'; }
      var cost = fuelNeeded * price;
      return {
        label: 'Estimated trip fuel cost',
        big: fmtCur2(cost),
        segments: [
          { name: 'One-way fuel', val: cost },
          { name: 'Round-trip addl.', val: cost }
        ],
        rows: [
          ['Fuel needed (one-way)', fmtNum(fuelNeeded, 2) + ' ' + labelFuel],
          ['Round-trip fuel cost', fmtCur2(cost * 2)],
          ['Cost per unit distance', fmtCur2(dist > 0 ? cost / dist : 0)]
        ],
        note: 'Switch between L/100km, km/L, and MPG to match your vehicle dashboard.'
      };
    },

    'construction': function () {
      var len = val('f-len');
      var wid = val('f-wid');
      var depth = val('f-depth');
      var waste = val('f-waste') / 100;
      var price = val('f-price');
      var area = len * wid;
      var areaWaste = area * (1 + waste);
      var volume = areaWaste * (depth / 100);
      var cost = areaWaste * price;
      return {
        label: 'Total area needed (incl. waste)',
        big: fmtNum(areaWaste, 1) + ' m²',
        segments: [
          { name: 'Net area', val: area },
          { name: 'Waste allowance', val: areaWaste - area }
        ],
        rows: [
          ['Net floor / wall area', fmtNum(area, 1) + ' m² (' + fmtNum(area * 10.7639, 0) + ' sq ft)'],
          ['With ' + fmtNum(waste * 100, 0) + '% waste', fmtNum(areaWaste, 1) + ' m² (' + fmtNum(areaWaste * 10.7639, 0) + ' sq ft)'],
          ['Concrete volume (' + depth + ' cm)', fmtNum(volume, 2) + ' m³ (' + fmtNum(volume * 1.30795, 2) + ' yd³)'],
          ['Estimated material cost', fmtCur(cost)]
        ],
        note: 'Use 10% waste for straight tile/flooring layouts and 15% for diagonal cuts.'
      };
    },

    'severance': function () {
      var law = strVal('f-law') || 'GLOBAL';
      var sep = strVal('f-sep') || 'term';
      var salary = Math.max(0, val('f-salary'));
      var years = Math.max(0, val('f-years'));
      var bonus = Math.max(0, val('f-bonus'));
      var weeksPerYr = Math.max(0, val('f-weeks'));
      var capMonths = Math.max(0, val('f-cap'));
      var baseAward = 0;
      var statusText = '';
      var statusTone = 'good';
      var ruleNote = '';
      var lawName = '';
      var article = '';
      var formula = '';
      var factor = 1;
      var rows = [];
      var tips = [];

      if (law === 'SA') {
        lawName = 'Saudi Arabia';
        article = 'Saudi Labor Law — Royal Decree M/51, Articles 84 & 85';
        formula = 'First 5 yrs: Years × 0.5 mo\nAfter 5 yrs: Extra Years × 1.0 mo\nResignation factor (Art. 85): <2y=0% | 2–5y=⅓ | 5–10y=⅔ | 10+y=100%';
        var first5 = Math.min(years, 5), after5 = Math.max(0, years - 5);
        var fullAward = (first5 * 0.5 + after5 * 1.0) * salary;
        if (sep === 'resign') {
          if (years < 2) { factor = 0; statusText = 'Art. 85 · Under 2 yrs (0%)'; statusTone = 'warn'; }
          else if (years <= 5) { factor = 1 / 3; statusText = 'Art. 85 · Resignation 2–5 yrs (⅓ award)'; statusTone = 'info'; }
          else if (years < 10) { factor = 2 / 3; statusText = 'Art. 85 · Resignation >5–10 yrs (⅔ award)'; statusTone = 'info'; }
          else { factor = 1; statusText = 'Art. 85 · Resignation 10+ yrs (100%)'; statusTone = 'good'; }
        } else {
          factor = 1; statusText = 'Art. 84 · Contract End / Termination (100%)'; statusTone = 'good';
        }
        baseAward = fullAward * factor;
        ruleNote = 'Saudi Art. 84/85: 0.5 month/yr for first 5 years, then 1 full month/yr (prorated).';
        rows.push(['First 5 yrs (' + fmtNum(first5, 2) + ' × 0.5 mo)', fmtCur(first5 * 0.5 * salary)]);
        if (after5 > 0) rows.push(['After 5 yrs (' + fmtNum(after5, 2) + ' × 1.0 mo)', fmtCur(after5 * salary)]);
        if (sep === 'resign') rows.push(['Art. 85 resignation factor', fmtNum(factor * 100, 1) + '% of ' + fmtCur(fullAward)]);
        tips.push('Uses last Actual Wage (basic + fixed housing/transport allowances) — verify exact contract terms with HR.');
        tips.push('2025 amendment (RD M/44): resignations must be written; deemed accepted after 30 days (7-day withdrawal window). Art. 87 covers force-majeure exceptions.');
      } else if (law === 'AE') {
        lawName = 'United Arab Emirates';
        article = 'UAE Federal Decree-Law No. 33 of 2021, Article 51';
        formula = 'First 5 yrs: (21 ÷ 30) × Basic Salary × Years\nAfter 5 yrs: (30 ÷ 30) × Basic Salary × Extra Years\nEligibility: ≥1 yr | Max cap: 24 months’ wage';
        if (years < 1) {
          baseAward = 0; statusText = 'Law No. 33 · Under 1 year (Not eligible)'; statusTone = 'warn';
        } else {
          var f5 = Math.min(years, 5), a5 = Math.max(0, years - 5);
          var rawAe = (f5 * (21 / 30) + a5) * salary;
          var capAe = salary * 24;
          baseAward = Math.min(rawAe, capAe);
          statusText = rawAe > capAe ? 'Law No. 33 · Capped at 24 months' : 'Law No. 33 · 21d/yr (≤5y), 30d/yr (>5y)';
          statusTone = rawAe > capAe ? 'warn' : 'good';
          rows.push(['First 5 yrs (' + fmtNum(f5, 2) + ' × 21/30 mo)', fmtCur(f5 * (21 / 30) * salary)]);
          if (a5 > 0) rows.push(['After 5 yrs (' + fmtNum(a5, 2) + ' × 1.0 mo)', fmtCur(a5 * salary)]);
          if (rawAe > capAe) rows.push(['24-month cap applied', fmtCur(capAe)]);
        }
        ruleNote = 'UAE Law 33 applies to Basic Salary only (excluding allowances) with a 2-year cap.';
        tips.push('Unpaid leave days are excluded from total continuous service years.');
        tips.push('Unused annual leave is paid out separately from end-of-service gratuity.');
      } else if (law === 'QA') {
        lawName = 'Qatar';
        article = 'Qatar Labor Law No. 14 of 2004, Article 54';
        formula = 'Statutory min: (3 weeks = 21 ÷ 30 mo) × Basic Salary × Years\nEligibility: ≥1 completed year of service';
        if (years < 1) {
          baseAward = 0; statusText = 'Art. 54 · Under 1 year (Not eligible)'; statusTone = 'warn';
        } else {
          baseAward = salary * (21 / 30) * years;
          statusText = 'Art. 54 · Min 3 weeks/yr of basic salary';
          rows.push(['Statutory min (' + fmtNum(years, 2) + ' × 21/30 mo)', fmtCur(baseAward)]);
        }
        ruleNote = 'Qatar statutory minimum is 3 weeks of basic salary per year after 1 year of service.';
        tips.push('Employment contracts may grant a higher payout than the 3-week minimum.');
      } else if (law === 'KW') {
        lawName = 'Kuwait';
        article = 'Kuwait Private Sector Labor Law No. 6 of 2010, Art. 51 & 53';
        formula = 'First 5 yrs: (15 ÷ 26) × Wage × Years\nAfter 5 yrs: 1.0 × Wage × Extra Years | Cap: 18 mos\nResignation (Art. 53): <3y=0% | 3–5y=50% | 5–10y=⅔ | 10+y=100%';
        var kf5 = Math.min(years, 5), ka5 = Math.max(0, years - 5);
        var kRaw = (kf5 * (15 / 26) + ka5) * salary;
        var kCapped = Math.min(kRaw, salary * 18);
        if (sep === 'resign') {
          if (years < 3) { factor = 0; statusText = 'Art. 53 · Resignation <3 yrs (0%)'; statusTone = 'warn'; }
          else if (years <= 5) { factor = 0.5; statusText = 'Art. 53 · Resignation 3–5 yrs (50%)'; statusTone = 'info'; }
          else if (years < 10) { factor = 2 / 3; statusText = 'Art. 53 · Resignation >5–10 yrs (⅔)'; statusTone = 'info'; }
          else { factor = 1; statusText = 'Art. 53 · Resignation 10+ yrs (100%)'; statusTone = 'good'; }
        } else {
          factor = 1; statusText = kRaw > salary * 18 ? 'Law No. 6 · Capped at 18 months' : 'Law No. 6 · Termination (100%)';
        }
        baseAward = kCapped * factor;
        rows.push(['First 5 yrs (' + fmtNum(kf5, 2) + ' × 15/26 mo)', fmtCur(kf5 * (15 / 26) * salary)]);
        if (ka5 > 0) rows.push(['After 5 yrs (' + fmtNum(ka5, 2) + ' × 1.0 mo)', fmtCur(ka5 * salary)]);
        if (sep === 'resign') rows.push(['Art. 53 resignation factor', fmtNum(factor * 100, 1) + '% of ' + fmtCur(kCapped)]);
        ruleNote = 'Kuwait uses a 26-day month for years 1–5 and caps total indemnity at 18 months.';
        tips.push('Applies to final remuneration including regular contractual allowances.');
      } else if (law === 'BH') {
        lawName = 'Bahrain';
        article = 'Bahrain Labor Law No. 36 of 2012, Article 116';
        formula = 'First 3 yrs: 0.5 × Monthly Salary × Years\nAfter 3 yrs: 1.0 × Monthly Salary × Extra Years';
        var bf3 = Math.min(years, 3), ba3 = Math.max(0, years - 3);
        baseAward = (bf3 * 0.5 + ba3) * salary;
        statusText = 'Art. 116 · 0.5 mo/yr (≤3y), 1 mo/yr (>3y)';
        rows.push(['First 3 yrs (' + fmtNum(bf3, 2) + ' × 0.5 mo)', fmtCur(bf3 * 0.5 * salary)]);
        if (ba3 > 0) rows.push(['After 3 yrs (' + fmtNum(ba3, 2) + ' × 1.0 mo)', fmtCur(ba3 * salary)]);
        ruleNote = 'Standard expatriate leaving indemnity formula in Bahrain (fractions prorated).';
        tips.push('Check whether your employer contributes to Bahrain’s SIO indemnity savings scheme.');
      } else if (law === 'OM') {
        lawName = 'Oman';
        article = 'Oman Labor Law — Royal Decree 53/2023, Article 61';
        formula = 'Award = 1.0 × Basic Monthly Salary × Years of Service (prorated)';
        baseAward = salary * years;
        statusText = 'RD 53/2023 · 1 full month per year';
        rows.push(['Service award (' + fmtNum(years, 2) + ' × 1.0 mo)', fmtCur(baseAward)]);
        ruleNote = 'Oman RD 53/2023 awards 1 full month of basic wage per year of service.';
        tips.push('Note: Years worked before RD 53/2023 took effect used the legacy 15-day rate for the first 3 years (RD 35/2003).');
      } else if (law === 'US') {
        lawName = 'United States';
        article = 'US Federal Law (No mandatory statutory severance — Typical Guide)';
        formula = 'No federal law (FLSA)\nTypical layoff package: (Monthly Salary ÷ 4.3333) × Weeks/Yr × Years';
        var usRaw = (salary / 4.3333) * weeksPerYr * years;
        var usCap = capMonths > 0 ? salary * capMonths : Infinity;
        baseAward = Math.min(usRaw, usCap);
        statusText = 'Custom US guide: ' + weeksPerYr + ' wks/yr' + (capMonths > 0 ? ' · Cap ' + capMonths + ' mos' : '');
        statusTone = 'info';
        rows.push(['Service award (' + fmtNum(years, 2) + ' yrs × ' + weeksPerYr + ' wks)', fmtCur(baseAward)]);
        ruleNote = 'No US federal severance requirement — most corporate layoffs offer 1–2 weeks per year.';
        tips.push('Review WARN Act notice rules (60 days) for large layoffs and state laws on accrued PTO payout.');
        tips.push('Negotiate COBRA health coverage subsidy, bonus proration, and equity vesting if applicable.');
      } else if (law === 'CA') {
        lawName = 'Canada';
        article = 'Canada Employment Standards (ESA / CLC) & Common Law Guide';
        formula = 'ESA statutory min ≈ 1 week/yr (typical 26-wk cap in Ontario)\nCommon-law notice can be higher — adjust Weeks/Year below';
        var caRaw = (salary / 4.3333) * weeksPerYr * years;
        var caCap = capMonths > 0 ? salary * capMonths : Infinity;
        baseAward = Math.min(caRaw, caCap);
        statusText = 'Canada guide: ' + weeksPerYr + ' wks/yr' + (capMonths > 0 ? ' · Cap ' + capMonths + ' mos' : '');
        statusTone = 'info';
        rows.push(['Service award (' + fmtNum(years, 2) + ' yrs × ' + weeksPerYr + ' wks)', fmtCur(baseAward)]);
        ruleNote = 'Canadian minimums vary by province (e.g., Ontario ESA, BC, Alberta) and federal CLC.';
        tips.push('Do not sign a release before checking common-law reasonable notice (often 2–4 wks/yr).');
      } else if (law === 'GB') {
        lawName = 'United Kingdom';
        article = 'UK Employment Rights Act 1996, Section 162 (Statutory Redundancy)';
        formula = 'Standard (ages 22–40): 1.0 wk/yr (capped at 20 yrs)\n<22 yrs: 0.5 wk/yr | 41+ yrs: 1.5 wks/yr\nCap (from 6 Apr 2026): £751/wk (max £22,530)';
        var ukYrs = Math.min(20, Math.floor(years));
        if (years < 2) {
          baseAward = 0; statusText = 'ERA 1996 · Under 2 yrs (Not eligible)'; statusTone = 'warn';
        } else {
          var wkGross = salary / 4.3333;
          var ukWkCap = (getCur() === 'GBP') ? Math.min(wkGross, 751) : wkGross;
          baseAward = ukWkCap * ukYrs;
          statusText = 'ERA 1996 · ' + ukYrs + ' capped yrs (1.0 wk/yr base)';
          statusTone = (getCur() === 'GBP' && wkGross > 751) ? 'info' : 'good';
          rows.push(['Reckonable years (max 20)', ukYrs + ' yrs × ' + fmtCur(ukWkCap) + '/wk']);
          if (getCur() === 'GBP' && wkGross > 751) rows.push(['Statutory weekly cap applied', '£751/wk (since 6 Apr 2026; was £719 in 2025/26)']);
        }
        ruleNote = 'Uses standard 1.0 wk/yr band (ages 22–40). Use 0.5× under 22 or 1.5× for years aged 41+.';
        tips.push('Statutory redundancy up to £30,000 is generally tax-free in the UK.');
        tips.push('Weekly cap updates every April on GOV.UK (£751/wk from 6 Apr 2026; £719/wk for Apr 2025–Apr 2026).');
      } else if (law === 'DE') {
        lawName = 'Germany';
        article = 'Germany KSchG §1a (Dismissal Protection Act — Abfindung Guide)';
        formula = 'Benchmark = 0.5 × Gross Monthly Salary × Years of Service\n(Rounded up if ≥6 months over a full year under §1a)';
        var deYrs = Math.floor(years) + ((years - Math.floor(years)) >= 0.5 ? 1 : 0);
        baseAward = 0.5 * salary * deYrs;
        statusText = 'KSchG §1a guide · 0.5 mo/yr (' + deYrs + ' yrs)';
        statusTone = 'info';
        rows.push(['KSchG §1a guide (0.5 × ' + deYrs + ' yrs)', fmtCur(baseAward)]);
        ruleNote = 'Germany has no universal statutory severance; 0.5 mo/yr is the standard court/settlement rule.';
        tips.push('Strong works-council or long-tenure settlements frequently exceed 0.5 mo/yr.');
        tips.push('Check potential tax savings under the Fünftelregelung (one-fifth rule) with a Steuerberater.');
      } else if (law === 'FR') {
        lawName = 'France';
        article = 'France Code du Travail — Art. L1234-9 & R1234-2';
        formula = 'First 10 yrs: 0.25 (¼) mo × Gross Salary × Years\nAfter 10 yrs: 0.333 (⅓) mo × Gross Salary × Extra Years\nEligibility: ≥8 months (0.67 yr) continuous service';
        if (years < 0.666) {
          baseAward = 0; statusText = 'Art. L1234-9 · Under 8 mos (Not eligible)'; statusTone = 'warn';
        } else {
          var fr10 = Math.min(years, 10), frAfter = Math.max(0, years - 10);
          baseAward = (fr10 * 0.25 + frAfter * (1 / 3)) * salary;
          statusText = 'Art. R1234-2 · ¼ mo (≤10y), ⅓ mo (>10y)';
          rows.push(['First 10 yrs (' + fmtNum(fr10, 2) + ' × ¼ mo)', fmtCur(fr10 * 0.25 * salary)]);
          if (frAfter > 0) rows.push(['After 10 yrs (' + fmtNum(frAfter, 2) + ' × ⅓ mo)', fmtCur(frAfter * (1 / 3) * salary)]);
        }
        ruleNote = 'French statutory minimum (indemnité légale) — collective agreements (CCN) can be higher.';
        tips.push('Verify your convention collective (e.g., Syntec) — it often pays more than the statutory floor.');
      } else if (law === 'NL') {
        lawName = 'Netherlands';
        article = 'Netherlands Civil Code — Burgerlijk Wetboek Art. 7:673';
        formula = 'Transitievergoeding = (1 ÷ 3) × Gross Monthly Salary × Years\nAccrues from Day 1 | 2026 cap: €102,000 (or 1 yr salary if higher)';
        var nlRaw = (1 / 3) * salary * years;
        var nlCap = (getCur() === 'EUR') ? Math.max(102000, salary * 12) : Infinity;
        baseAward = Math.min(nlRaw, nlCap);
        statusText = (nlRaw > nlCap) ? 'Art. 7:673 · 2026 statutory cap applied' : 'Art. 7:673 · ⅓ month per year (from Day 1)';
        statusTone = (nlRaw > nlCap) ? 'warn' : 'good';
        rows.push(['Transition payment (⅓ × ' + fmtNum(years, 2) + ' yrs)', fmtCur(nlRaw)]);
        if (nlRaw > nlCap) rows.push(['2026 statutory cap applied', fmtCur(nlCap) + ' (max €102k or 1 yr salary)']);
        ruleNote = 'Dutch transition payment equals ⅓ gross monthly salary per year including 8% holiday allowance.';
        tips.push('Include your 8% vakantiegeld (holiday pay) and fixed bonuses; 2025 cap was €98,000, 2026 cap is €102,000.');
      } else if (law === 'ES') {
        lawName = 'Spain';
        article = 'Spain Workers’ Statute (Estatuto de los Trabajadores) Art. 53';
        formula = 'Objective Dismissal: (20 ÷ 30) mo × Salary × Years | Cap: 12 mos\n(Note: Unfair dismissal Art. 56 = 33 days/yr, 24-month cap)';
        var esRaw = (20 / 30) * salary * years;
        var esCap = salary * 12;
        baseAward = Math.min(esRaw, esCap);
        statusText = esRaw > esCap ? 'Art. 53 · Capped at 12 months' : 'Art. 53 · Objective dismissal (20 days/yr)';
        statusTone = esRaw > esCap ? 'warn' : 'good';
        rows.push(['Objective (20/30 × ' + fmtNum(years, 2) + ' yrs)', fmtCur(esRaw)]);
        if (esRaw > esCap) rows.push(['12-month statutory cap applied', fmtCur(esCap)]);
        ruleNote = 'Spanish objective dismissal (20 days/yr, 12-mo cap). Unfair dismissal (33 d/yr) is higher.';
        tips.push('Include prorated 13th/14th month pagas extras in your monthly salary figure.');
      } else if (law === 'IT') {
        lawName = 'Italy';
        article = 'Italy Civil Code — Article 2120 (TFR Statutory Severance)';
        formula = 'Annual TFR accrual ≈ Annual Gross ÷ 13.5 (~7.41%/yr)\nMonthly equivalent ≈ 0.889 × Monthly Salary × Years (excl. revaluation)';
        baseAward = (salary * 12 / 13.5) * years;
        statusText = 'Art. 2120 · TFR (~1/13.5 annual pay/yr)';
        rows.push(['Est. TFR accrual (' + fmtNum(years, 2) + ' yrs)', fmtCur(baseAward)]);
        ruleNote = 'Italian TFR accrues on EVERY exit (resignation, retirement, or termination), plus annual revaluation.';
        tips.push('Actual TFR balance includes statutory inflation revaluation (1.5% + 75% of CPI index).');
      } else if (law === 'IE') {
        lawName = 'Ireland';
        article = 'Ireland Redundancy Payments Acts 1967–2022';
        formula = 'Award = (2 weeks × Years) + 1 Bonus Week\nEligibility: ≥2 yrs | Statutory weekly pay cap: €600/wk';
        if (years < 2) {
          baseAward = 0; statusText = 'Redundancy Act · Under 2 yrs (Not eligible)'; statusTone = 'warn';
        } else {
          var ieWk = salary / 4.3333;
          var ieCapWk = (getCur() === 'EUR') ? Math.min(ieWk, 600) : ieWk;
          var ieWks = 2 * years + 1;
          baseAward = ieCapWk * ieWks;
          statusText = 'Ireland · 2 wks/yr + 1 bonus week';
          statusTone = (getCur() === 'EUR' && ieWk > 600) ? 'info' : 'good';
          rows.push(['Statutory weeks (2×' + fmtNum(years, 2) + ' + 1)', fmtNum(ieWks, 2) + ' wks × ' + fmtCur(ieCapWk)]);
          if (getCur() === 'EUR' && ieWk > 600) rows.push(['Weekly ceiling applied', '€600/wk statutory cap']);
        }
        ruleNote = 'Irish statutory redundancy (2 wks/yr + 1 bonus week, capped at €600/wk) is tax-free.';
        tips.push('Check whether your employer offers additional ex-gratia redundancy on top of statutory pay.');
      } else if (law === 'CH') {
        lawName = 'Switzerland';
        article = 'Switzerland Code of Obligations (OR) Art. 339b — Custom Guide';
        formula = 'Mandatory OR Art. 339b applies only at Age 50+ & 20+ yrs (2–8 mos)\nUse Weeks/Year below for negotiated corporate severance';
        var chRaw = (salary / 4.3333) * weeksPerYr * years;
        var chCap = capMonths > 0 ? salary * capMonths : Infinity;
        baseAward = Math.min(chRaw, chCap);
        statusText = 'Swiss guide: ' + weeksPerYr + ' wks/yr' + (capMonths > 0 ? ' · Cap ' + capMonths + ' mos' : '');
        statusTone = 'info';
        rows.push(['Custom Swiss guide (' + fmtNum(years, 2) + ' yrs)', fmtCur(baseAward)]);
        ruleNote = 'Mandatory statutory leaving grant only applies after 20 yrs service and age 50+.';
        tips.push('Check any Social Plan (Sozialplan) if part of a collective dismissal in Switzerland.');
      } else if (law === 'EU') {
        lawName = 'Europe (General Custom)';
        article = 'No Single EU-Wide Law — Each Country Sets Its Own Rule';
        formula = 'EU countries differ (e.g., DE 0.5 mo/yr | FR 0.25–0.33 | NL 0.33 | ES 0.67)\nCustom formula below: (Monthly Salary ÷ 4.3333) × Weeks/Yr × Years';
        var euRaw = (salary / 4.3333) * weeksPerYr * years;
        var euCap = capMonths > 0 ? salary * capMonths : Infinity;
        baseAward = Math.min(euRaw, euCap);
        statusText = 'EU Custom: ' + weeksPerYr + ' wks/yr' + (capMonths > 0 ? ' · Cap ' + capMonths + ' mos' : '');
        statusTone = 'info';
        rows.push(['Custom European estimate (' + fmtNum(years, 2) + ' yrs)', fmtCur(baseAward)]);
        ruleNote = 'There is no unified EU severance formula — pick DE, FR, NL, ES, IT, IE, UK, or CH for exact rules.';
        tips.push('Select your specific European country in the dropdown above if listed for statutory math.');
      } else if (law === 'IN') {
        lawName = 'India';
        article = 'India Payment of Gratuity Act, 1972 — Section 4';
        formula = 'Gratuity = (15 ÷ 26) × (Basic + DA) × Completed Years\n(6+ months rounds up | Min 5 yrs service | Statutory cap ₹20,00,000)';
        var compYrs = Math.floor(years) + ((years - Math.floor(years)) >= 0.5 ? 1 : 0);
        if (years < 5) {
          baseAward = 0; statusText = 'Gratuity Act · Min 5 yrs required'; statusTone = 'warn';
          rows.push(['Completed years (rounded)', compYrs + ' yrs (under 5-yr threshold)']);
        } else {
          var inRaw = (15 / 26) * salary * compYrs;
          var inCap = 2000000;
          baseAward = getCur() === 'INR' ? Math.min(inRaw, inCap) : inRaw;
          statusText = (getCur() === 'INR' && inRaw > inCap) ? 'Gratuity Act · Statutory ₹20L cap' : 'Gratuity Act · 15/26 × ' + compYrs + ' yrs';
          statusTone = (getCur() === 'INR' && inRaw > inCap) ? 'warn' : 'good';
          rows.push(['Formula (15/26 × ' + compYrs + ' yrs)', fmtCur(inRaw)]);
          if (getCur() === 'INR' && inRaw > inCap) rows.push(['Statutory limit applied', fmtCur(inCap)]);
        }
        ruleNote = 'India Act applies to Basic + Dearness Allowance (DA); 6+ months rounds up to the next year.';
        tips.push('Private-sector tax-free ceiling is ₹20,00,000 (₹25L applies to Central Govt employees). Fixed-term staff qualify after 1 yr pro-rata.');
      } else if (law === 'PK') {
        lawName = 'Pakistan';
        article = 'Pakistan Industrial & Commercial Employment (Standing Orders) Ord. 1968';
        formula = 'Gratuity = 30 days’ wages (1.0 mo) × Completed Years\n(Fractions >6 months round up to 1 full year)';
        var pkYrs = Math.floor(years) + ((years - Math.floor(years)) > 0.5 ? 1 : 0);
        baseAward = salary * pkYrs;
        statusText = 'Standing Orders · 1 mo × ' + pkYrs + ' yrs';
        rows.push(['Gratuity (30 days × ' + pkYrs + ' yrs)', fmtCur(baseAward)]);
        ruleNote = 'Statutory gratuity is 30 days’ wages per completed year where no Provident Fund replaces it.';
        tips.push('Check whether your employer operates a recognized Provident Fund instead of gratuity.');
      } else if (law === 'AU') {
        lawName = 'Australia';
        article = 'Australia Fair Work Act 2009 — NES Section 119';
        formula = 'NES Redundancy Weeks: 1–2y=4 | 2–3y=6 | 3–4y=7 | 4–5y=8\n5–6y=10 | 6–7y=11 | 7–8y=13 | 8–9y=14 | 9–10y=16 | 10+y=12 wks';
        var auWks = 0;
        if (years >= 10) auWks = 12;
        else if (years >= 9) auWks = 16;
        else if (years >= 8) auWks = 14;
        else if (years >= 7) auWks = 13;
        else if (years >= 6) auWks = 11;
        else if (years >= 5) auWks = 10;
        else if (years >= 4) auWks = 8;
        else if (years >= 3) auWks = 7;
        else if (years >= 2) auWks = 6;
        else if (years >= 1) auWks = 4;
        if (years < 1) {
          baseAward = 0; statusText = 'Fair Work NES · Under 1 yr (0 wks)'; statusTone = 'warn';
        } else {
          baseAward = (salary / 4.3333) * auWks;
          statusText = 'Fair Work NES · ' + auWks + ' weeks base pay';
          rows.push(['NES table (' + fmtNum(years, 1) + ' yrs)', auWks + ' weeks']);
        }
        ruleNote = 'Australia Fair Work NES redundancy (applies to employers with 15+ staff; excludes casuals).';
        tips.push('At 10+ years, weeks drop from 16 to 12 because Long Service Leave normally kicks in.');
      } else if (law === 'PH') {
        lawName = 'Philippines';
        article = 'Philippines Labor Code (PD 442) — Article 298';
        formula = 'Redundancy / Labor-saving: 1.0 mo/yr (min 1 mo)\n(Fraction of ≥6 months counts as 1 full year)';
        var phYrs = Math.max(1, Math.floor(years) + ((years - Math.floor(years)) >= 0.5 ? 1 : 0));
        baseAward = salary * phYrs;
        statusText = 'Art. 298 · 1 mo × ' + phYrs + ' yr(s) min';
        rows.push(['Separation pay (' + phYrs + ' × 1.0 mo)', fmtCur(baseAward)]);
        ruleNote = 'Redundancy under PH Art. 298 grants 1 month pay per year (retrenchment is 0.5 mo/yr).';
        tips.push('Also include prorated 13th-month pay in the Notice / Leave / Bonus box.');
      } else {
        lawName = 'Universal / Custom Rule';
        article = 'Custom Employment Contract Formula';
        formula = 'Award = min(Cap, (Monthly Salary ÷ 4.3333) × Weeks/Yr × Years)';
        var rawPay = (salary / 4.3333) * weeksPerYr * years;
        var cap = capMonths > 0 ? salary * capMonths : Infinity;
        baseAward = Math.min(rawPay, cap);
        statusText = 'Custom: ' + weeksPerYr + ' wks/yr' + (capMonths > 0 ? ' · Cap ' + capMonths + ' mos' : '');
        statusTone = 'info';
        rows.push(['Service award (' + fmtNum(years, 2) + ' yrs)', fmtCur(baseAward)]);
        ruleNote = 'Universal estimator — adjust weeks-per-year and statutory cap to match your contract.';
        tips.push('Pick your country above (GCC, US, Canada, UK, Europe, India, Pakistan, Australia, PH) for preset law math.');
      }

      var total = baseAward + bonus;
      rows.push(['Notice / unused leave / bonus', fmtCur(bonus)]);
      rows.push(['Effective months of pay', fmtNum(salary > 0 ? total / salary : 0, 2) + ' months']);

      return {
        label: 'Estimated payout — ' + lawName,
        big: fmtCur(total),
        status: { text: statusText, tone: statusTone },
        segments: [
          { name: 'Service award', val: Math.max(0.01, baseAward) },
          { name: 'Notice / bonus', val: Math.max(0, bonus) }
        ],
        rows: rows,
        note: ruleNote,
        guidance: {
          title: lawName + ' — Official Rule & Formula',
          article: article,
          formula: formula,
          tone: statusTone === 'warn' ? 'warn' : 'info',
          items: tips,
          disclaimer: 'Estimate only: Labor laws depend on exact hire/exit dates, basic vs. gross wage definitions, statutory annual cap updates, unpaid leave, and contract terms. Always verify your final settlement with HR, your labor ministry, or a legal advisor.'
        }
      };
    },

    'loan': function () {
      var amt = val('f-amt');
      var rate = val('f-rate') / 100 / 12;
      var yrs = Math.max(0.5, val('f-years'));
      var n = Math.round(yrs * 12);
      var mo = pmt(rate, n, amt);
      var totInt = Math.max(0, mo * n - amt);
      return {
        label: 'Monthly loan payment',
        big: fmtCur(mo),
        segments: [
          { name: 'Principal', val: amt },
          { name: 'Total interest', val: totInt }
        ],
        rows: [
          ['Total interest paid', fmtCur(totInt)],
          ['Total repayment', fmtCur(amt + totInt)],
          ['Number of payments', n + ' months']
        ],
        note: 'Standard fixed-rate amortizing loan calculation.'
      };
    },

    'savings': function () {
      var goal = val('f-goal');
      var cur = val('f-cur');
      var yrs = Math.max(0.25, val('f-years'));
      var ratePct = val('f-rate');
      var rate = ratePct / 100 / 12;
      var n = Math.round(yrs * 12);
      var fvCur = cur * Math.pow(1 + rate, n);
      var gap = Math.max(0, goal - fvCur);
      var monthly = rate === 0 ? gap / n : gap * rate / (Math.pow(1 + rate, n) - 1);
      return {
        label: 'Required monthly savings',
        big: fmtCur(monthly),
        status: {
          text: gap <= 0 ? 'Goal already covered!' : 'Target reached in ' + yrs + ' yrs',
          tone: gap <= 0 ? 'good' : 'info'
        },
        segments: [
          { name: 'Existing + growth', val: Math.min(goal, fvCur) },
          { name: 'New deposits', val: monthly * n }
        ],
        rows: [
          ['Target goal', fmtCur(goal)],
          ['Projected value of current savings', fmtCur(fvCur)],
          ['Total new deposits needed', fmtCur(monthly * n)]
        ],
        note: 'Automating monthly transfers helps keep your savings target on track.',
        guidance: investGuidance(ratePct)
      };
    },

    'percentage': function () {
      var a = val('f-a'), b = val('f-b');
      var ofRes = (a / 100) * b;
      var diff = b - a;
      var pctChange = a !== 0 ? (diff / Math.abs(a)) * 100 : 0;
      return {
        label: fmtNum(a, 2) + '% of ' + fmtNum(b, 2),
        big: fmtNum(ofRes, 2),
        segments: [
          { name: 'Part', val: Math.abs(ofRes) },
          { name: 'Remainder', val: Math.max(0, Math.abs(b) - Math.abs(ofRes)) }
        ],
        rows: [
          [fmtNum(a, 2) + ' as % of ' + fmtNum(b, 2), b !== 0 ? fmtNum((a / b) * 100, 2) + '%' : '—'],
          ['Change from ' + fmtNum(a, 2) + ' to ' + fmtNum(b, 2), (pctChange >= 0 ? '+' : '') + fmtNum(pctChange, 2) + '%'],
          ['Absolute difference', fmtNum(diff, 2)]
        ],
        note: 'Calculates percentage of a value, ratio percentage, and percentage change simultaneously.'
      };
    },

    'date-diff': function () {
      var s = parseLocalDate(strVal('f-start'));
      var e = parseLocalDate(strVal('f-end'));
      var incl = strVal('f-incl') !== '0';
      if (!s || !e) return { label: 'Difference', big: 'Select dates', rows: [] };
      var rawDiff = diffLocalDays(strVal('f-start'), strVal('f-end'));
      var span = Math.abs(rawDiff);
      var days = incl ? (span + 1) : span;
      var yrs = Math.floor(days / 365.25);
      var mos = Math.floor((days - yrs * 365.25) / 30.4375);
      var rem = Math.max(0, Math.round(days - yrs * 365.25 - mos * 30.4375));
      var bigText = days < 32
        ? fmtNum(days, 0) + (days === 1 ? ' day' : ' days')
        : yrs + ' yrs, ' + mos + ' mos, ' + rem + ' days';
      return {
        label: incl ? 'Exact duration (Inclusive)' : 'Exact duration (Exclusive)',
        big: bigText,
        segments: [
          { name: 'Years', val: Math.max(1, yrs * 365) },
          { name: 'Months & days', val: Math.max(1, mos * 30 + rem) }
        ],
        rows: [
          ['Total days', fmtNum(days, 0) + ' days'],
          ['Total weeks', fmtNum(days / 7, 1) + ' weeks'],
          ['Total hours', fmtNum(days * 24, 0) + ' hours'],
          ['Counting mode', incl ? 'Inclusive (Both Days)' : 'Exclusive']
        ],
        note: incl
          ? 'Both Start Date and End Date are counted (e.g., Jan 1 to Jan 30 = 30 days).'
          : 'Exclusive count measures elapsed days between Start Date and End Date (e.g., Jan 1 to Jan 30 = 29 days).'
      };
    },

    'timezone': function () {
      var t = strVal('f-time') || '14:00';
      var fromOff = parseFloat(strVal('f-from')) || 0;
      var toOff = parseFloat(strVal('f-to')) || 0;
      var p = t.split(':');
      var baseMins = (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
      var outMins = baseMins + (toOff - fromOff) * 60;
      var dayShift = outMins >= 1440 ? ' (+1 day)' : outMins < 0 ? ' (-1 day)' : ' (Same day)';
      var norm = ((outMins % 1440) + 1440) % 1440;
      var h = Math.floor(norm / 60), m = Math.round(norm % 60);
      var ap = h >= 12 ? 'PM' : 'AM';
      var formatted = (h % 12 || 12) + ':' + (m < 10 ? '0' : '') + m + ' ' + ap;
      return {
        label: 'Converted time' + dayShift,
        big: formatted,
        segments: [
          { name: 'Day elapsed', val: Math.max(1, norm) },
          { name: 'Day remaining', val: Math.max(1, 1440 - norm) }
        ],
        rows: [
          ['Time difference', ((toOff - fromOff) >= 0 ? '+' : '') + fmtNum(toOff - fromOff, 1) + ' hours'],
          ['24-hour format', (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m]
        ],
        note: 'Adjust offsets by +1 hour during Daylight Saving Time where applicable.'
      };
    },

    'units': function () {
      var v = val('f-val');
      var mode = strVal('f-mode') || 'm_ft';
      var conv = {
        m_ft: [v * 3.28084, 'feet'],
        km_mi: [v * 0.621371, 'miles'],
        kg_lb: [v * 2.20462, 'pounds'],
        c_f: [(v * 9 / 5) + 32, '°F'],
        sqm_sqft: [v * 10.7639, 'sq ft'],
        l_gal: [v * 0.264172, 'US gallons']
      };
      var r = conv[mode] || conv.m_ft;
      return {
        label: 'Converted value',
        big: fmtNum(r[0], 3) + ' ' + r[1],
        segments: [
          { name: 'Input scale', val: Math.max(0.01, Math.abs(v)) },
          { name: 'Output scale', val: Math.max(0.01, Math.abs(r[0])) }
        ],
        rows: [
          ['Input value', fmtNum(v, 3)],
          ['Output value', fmtNum(r[0], 4) + ' ' + r[1]]
        ],
        note: 'Instant metric and imperial unit conversions.'
      };
    },

    'tip': function () {
      var bill = val('f-bill');
      var tipPct = val('f-tip');
      var people = Math.max(1, val('f-people'));
      var tip = bill * (tipPct / 100);
      var total = bill + tip;
      return {
        label: 'Total per person',
        big: fmtCur2(total / people),
        segments: [
          { name: 'Bill', val: bill },
          { name: 'Tip', val: tip }
        ],
        rows: [
          ['Tip amount (' + tipPct + '%)', fmtCur2(tip)],
          ['Grand total', fmtCur2(total)],
          ['Tip per person', fmtCur2(tip / people)]
        ],
        note: 'Split restaurant bills evenly across any group size.'
      };
    },

    // === 12 NEW GLOBAL CALCULATORS ===
    'net-worth': function () {
      var cash = Math.max(0, val('f-cash'));
      var invest = Math.max(0, val('f-invest'));
      var retire = Math.max(0, val('f-retire'));
      var prop = Math.max(0, val('f-prop'));
      var otherA = Math.max(0, val('f-other-a'));
      var mort = Math.max(0, val('f-mort'));
      var loans = Math.max(0, val('f-loans'));
      var cc = Math.max(0, val('f-cc'));
      var assets = cash + invest + retire + prop + otherA;
      var debts = mort + loans + cc;
      var nw = assets - debts;
      var ratio = assets > 0 ? (debts / assets) * 100 : 0;
      var liquid = cash + invest;
      return {
        label: 'Total Net Worth',
        big: fmtCur(nw),
        segments: [
          { name: 'Assets', val: Math.max(0.01, assets) },
          { name: 'Debts', val: Math.max(0.01, debts) }
        ],
        rows: [
          ['Total assets', fmtCur(assets)],
          ['Total liabilities', fmtCur(debts)],
          ['Liquid cash + investments', fmtCur(liquid)],
          ['Debt-to-asset ratio', fmtNum(ratio, 1) + '%']
        ],
        note: nw >= 0 ? 'Positive balance sheet. Track quarterly to measure real wealth progress.' : 'Focus on clearing high-rate debt while keeping a small emergency cash buffer.'
      };
    },

    'emergency-fund': function () {
      var exp = Math.max(1, val('f-exp'));
      var months = Math.max(1, val('f-months'));
      var saved = Math.max(0, val('f-saved'));
      var moSave = Math.max(0, val('f-save-mo'));
      var apy = Math.max(0, val('f-apy'));
      var target = exp * months;
      var gap = Math.max(0, target - saved);
      var r = (apy / 100) / 12;
      var bal = saved;
      var n = 0;
      var interest = 0;
      while (bal < target && n < 600 && (moSave > 0 || (r > 0 && bal > 0))) {
        var gain = bal * r;
        interest += gain;
        bal += gain + moSave;
        n++;
      }
      var eta = gap <= 0 ? 'Fully Funded!' : (n >= 600 ? '50+ years' : (n + ' month' + (n === 1 ? '' : 's')));
      var pctDone = target > 0 ? Math.min(100, (saved / target) * 100) : 100;
      return {
        label: 'Target Safety Net (' + months + ' Months)',
        big: fmtCur(target),
        segments: [
          { name: 'Saved now', val: Math.max(0.01, Math.min(saved, target)) },
          { name: 'Remaining gap', val: Math.max(0.01, gap) }
        ],
        rows: [
          ['Funded so far', fmtNum(pctDone, 1) + '% (' + fmtCur(saved) + ')'],
          ['Remaining to save', fmtCur(gap)],
          ['Estimated time to goal', eta],
          ['Est. savings interest', fmtCur(interest)]
        ],
        note: 'Keep emergency reserves in an insured high-yield savings or instant-access cash account.'
      };
    },

    'rent-vs-buy': function () {
      var price = Math.max(10000, val('f-price'));
      var rent0 = Math.max(100, val('f-rent'));
      var downPct = Math.max(0, Math.min(90, val('f-down'))) / 100;
      var rate = Math.max(0, val('f-rate')) / 100 / 12;
      var yrs = Math.max(1, Math.round(val('f-years')));
      var apprec = Math.max(0, val('f-apprec')) / 100;
      var rentG = Math.max(0, val('f-rent-g')) / 100;

      var down = price * downPct;
      var loan = price - down;
      var mp = pmt(rate, 360, loan);
      var buyClose = price * 0.03;
      var sellCostPct = 0.06;

      var bal = loan;
      var homeVal = price;
      var curRent = rent0;
      var buyOut = down + buyClose;
      var rentOut = 0;
      var rentInvest = down + buyClose;
      var invR = 0.06 / 12;

      for (var m = 1; m <= yrs * 12; m++) {
        var interest = bal * rate;
        var princ = Math.min(bal, Math.max(0, mp - interest));
        bal -= princ;
        homeVal *= Math.pow(1 + apprec, 1 / 12);
        var taxMaint = (homeVal * 0.022) / 12; // ~1.2% tax/ins + 1% upkeep
        var monthBuy = mp + taxMaint;
        buyOut += monthBuy;
        rentOut += curRent;
        var diff = monthBuy - curRent;
        rentInvest = rentInvest * (1 + invR) + diff;
        if (m % 12 === 0) curRent *= (1 + rentG);
      }

      var buyerNet = (homeVal * (1 - sellCostPct)) - bal;
      var renterNet = rentInvest;
      var winner = buyerNet >= renterNet ? 'Buying wins by ' : 'Renting wins by ';
      var lead = Math.abs(buyerNet - renterNet);

      return {
        label: winner + 'after ' + yrs + ' years',
        big: fmtCur(lead),
        segments: [
          { name: 'Buyer equity', val: Math.max(0.01, Math.max(0, buyerNet)) },
          { name: 'Renter portfolio', val: Math.max(0.01, Math.max(0, renterNet)) }
        ],
        rows: [
          ['Buyer est. net equity', fmtCur(buyerNet)],
          ['Renter est. portfolio', fmtCur(renterNet)],
          ['Est. monthly mortgage (P&I)', fmtCur(mp)],
          ['Total rent paid (' + yrs + ' yrs)', fmtCur(rentOut)]
        ],
        note: 'Includes 3% buy closing, 6% sell fee, 2.2%/yr tax+maintenance, and 6%/yr renter investment return.'
      };
    },

    'age-birthday': function () {
      var dobS = strVal('f-dob') || '1995-03-15';
      var asS = strVal('f-asof') || '2026-12-25';
      var dob = new Date(dobS + 'T00:00:00');
      var asof = new Date(asS + 'T00:00:00');
      if (isNaN(dob.getTime()) || isNaN(asof.getTime()) || asof < dob) {
        return { label: 'Check dates', big: 'Invalid range', segments: [{ name: 'Wait', val: 1 }], rows: [], note: 'Ensure the target date is on or after your date of birth.' };
      }
      var y = asof.getFullYear() - dob.getFullYear();
      var mo = asof.getMonth() - dob.getMonth();
      var d = asof.getDate() - dob.getDate();
      if (d < 0) {
        mo--;
        var prevDays = new Date(asof.getFullYear(), asof.getMonth(), 0).getDate();
        d += prevDays;
      }
      if (mo < 0) { y--; mo += 12; }

      var totalDays = Math.floor((asof - dob) / 86400000);
      var totalWeeks = Math.floor(totalDays / 7);

      var nextBd = new Date(asof.getFullYear(), dob.getMonth(), dob.getDate());
      if (nextBd <= asof) nextBd = new Date(asof.getFullYear() + 1, dob.getMonth(), dob.getDate());
      var prevBd = new Date(nextBd.getFullYear() - 1, dob.getMonth(), dob.getDate());
      var daysToBd = Math.round((nextBd - asof) / 86400000);
      var yrLen = Math.max(1, Math.round((nextBd - prevBd) / 86400000));
      var elapsedYr = Math.max(0, yrLen - daysToBd);
      var wkDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

      var by = dob.getFullYear();
      var gen = by >= 2013 ? 'Gen Alpha' : by >= 1997 ? 'Gen Z' : by >= 1981 ? 'Millennial' : by >= 1965 ? 'Gen X' : by >= 1946 ? 'Baby Boomer' : 'Silent Gen';

      return {
        label: 'Exact Age (' + gen + ')',
        big: y + ' yrs, ' + mo + ' mo, ' + d + ' d',
        segments: [
          { name: 'Year completed', val: Math.max(0.01, elapsedYr) },
          { name: 'Until next birthday', val: Math.max(0.01, daysToBd) }
        ],
        rows: [
          ['Next birthday countdown', daysToBd + ' days (' + wkDays[nextBd.getDay()] + ')'],
          ['Total days lived', fmtNum(totalDays, 0) + ' days'],
          ['Total weeks lived', fmtNum(totalWeeks, 0) + ' weeks'],
          ['Approx. hours lived', fmtNum(totalDays * 24, 0) + ' hrs']
        ],
        note: 'Calendar-exact calculation accounting for leap years and varying month lengths.'
      };
    },

    'business-days': function () {
      var sS = strVal('f-start');
      var eS = strVal('f-end');
      var hol = Math.max(0, Math.round(val('f-holidays')));
      var incl = strVal('f-incl') !== '0';
      var s = parseLocalDate(sS);
      var e = parseLocalDate(eS);
      if (!s || !e || e < s) {
        return { label: 'Check dates', big: 'Invalid range', segments: [{ name: 'Error', val: 1 }], rows: [], note: 'End date must be on or after start date.' };
      }
      var rawDiff = diffLocalDays(sS, eS);
      var total = incl ? (rawDiff + 1) : rawDiff;
      var cur = new Date(s.getFullYear(), s.getMonth(), s.getDate());
      var weekdays = 0, weekends = 0;
      var safety = 0;
      while (safety < total && safety < 36600) {
        var dow = cur.getDay();
        if (dow === 0 || dow === 6) weekends++; else weekdays++;
        cur.setDate(cur.getDate() + 1);
        safety++;
      }
      var netBiz = Math.max(0, weekdays - hol);
      return {
        label: incl ? 'Net Business Days (Inclusive)' : 'Net Business Days (Exclusive)',
        big: fmtNum(netBiz, 0) + (netBiz === 1 ? ' day' : ' days'),
        segments: [
          { name: 'Working days', val: Math.max(0.01, netBiz) },
          { name: 'Weekends & holidays', val: Math.max(0.01, weekends + Math.min(hol, weekdays)) }
        ],
        rows: [
          ['Total calendar days', fmtNum(total, 0) + ' days'],
          ['Weekdays (Mon–Fri)', fmtNum(weekdays, 0) + ' days'],
          ['Weekend days (Sat–Sun)', fmtNum(weekends, 0) + ' days'],
          ['Est. work hours (8h/day)', fmtNum(netBiz * 8, 0) + ' hrs'],
          ['Counting mode', incl ? 'Inclusive (Both Days)' : 'Exclusive']
        ],
        note: incl
          ? 'Inclusive counts both Start Date and End Date, minus Saturday–Sunday weekends and holidays.'
          : 'Exclusive counts elapsed days between Start Date and End Date, minus weekends and holidays.'
      };
    },

    'gpa': function () {
      var rows = document.querySelectorAll('#gpa-list .gpa-row');
      var semPts = 0, semCr = 0, aCr = 0, bCr = 0, cCr = 0;
      rows.forEach(function (row) {
        var cr = Math.max(0, parseFloat((row.querySelector('.gpa-cr') || {}).value) || 0);
        var gp = parseFloat((row.querySelector('.gpa-gr') || {}).value) || 0;
        semPts += cr * gp;
        semCr += cr;
        if (gp >= 3.7) aCr += cr;
        else if (gp >= 2.7) bCr += cr;
        else cCr += cr;
      });
      var semGpa = semCr > 0 ? semPts / semCr : 0;
      var priorGpa = Math.max(0, Math.min(4, val('f-prior-gpa')));
      var priorCr = Math.max(0, val('f-prior-cr'));
      var cumCr = priorCr + semCr;
      var cumGpa = cumCr > 0 ? (priorGpa * priorCr + semPts) / cumCr : semGpa;
      var standing = cumGpa >= 3.7 ? 'Dean’s / High Honors' : cumGpa >= 3.5 ? 'Dean’s List Standing' : cumGpa >= 3.0 ? 'Good Academic Standing' : cumGpa >= 2.0 ? 'Satisfactory' : 'Needs Improvement';
      return {
        label: priorCr > 0 ? 'New Cumulative GPA' : 'Semester GPA',
        big: fmtNum(cumGpa, 2) + ' / 4.00',
        segments: [
          { name: 'A-range', val: Math.max(0.01, aCr) },
          { name: 'B-range', val: Math.max(0.01, bCr) },
          { name: 'C & below', val: Math.max(0.01, cCr) }
        ],
        rows: [
          ['Semester GPA', fmtNum(semGpa, 2) + ' (' + fmtNum(semCr, 1) + ' cr)'],
          ['Total quality points', fmtNum(semPts, 2)],
          ['Total earned credits', fmtNum(cumCr, 1)],
          ['Standing', standing]
        ],
        note: 'Uses standard unweighted 4.0 scale (A=4.0, A−=3.7, B+=3.3, B=3.0 ... F=0.0).'
      };
    },

    'scientific': function () {
      var raw = (strVal('f-expr') || '').trim();
      var mode = strVal('f-angle') || 'DEG';
      var ans = window.CP_SCI_ANS || 0;
      if (!raw) {
        return { label: 'Enter expression', big: '0', segments: [{ name: 'Ready', val: 1 }], rows: [['Angle mode', mode], ['Last ANS', fmtNum(ans, 6)]], note: 'Tap keys or type any formula using sin, cos, tan, log, ln, sqrt, ^, π, and e.' };
      }
      var res = evalMathSafe(raw, mode, ans);
      if (!isFinite(res)) {
        return { label: 'Syntax / Domain Check', big: '—', segments: [{ name: 'Waiting', val: 1 }], rows: [['Expression', raw], ['Angle mode', mode]], note: 'Complete parentheses or check domain (e.g. sqrt of negative or log of 0).' };
      }
      var rounded = Math.abs(res) < 1e-12 ? 0 : res;
      var absStr = Math.abs(rounded) >= 1e10 || (Math.abs(rounded) > 0 && Math.abs(rounded) < 1e-5)
        ? rounded.toExponential(6)
        : Number(rounded.toPrecision(10)).toString();
      var frac = Math.abs(rounded) % 1;
      return {
        label: raw + ' =',
        big: absStr,
        segments: [
          { name: 'Whole part', val: Math.max(0.01, Math.min(100, Math.abs(Math.trunc(rounded)) || 1)) },
          { name: 'Decimal part', val: Math.max(0.01, frac * 100 || 0.01) }
        ],
        rows: [
          ['Scientific notation', rounded.toExponential(4)],
          ['Angle mode', mode === 'DEG' ? 'Degrees (DEG)' : 'Radians (RAD)'],
          ['Inverse (1/x)', rounded !== 0 ? Number((1 / rounded).toPrecision(8)).toString() : 'Undefined'],
          ['Saved ANS', Number(ans.toPrecision(8)).toString()]
        ],
        note: 'Evaluated locally with a safe math parser (no eval). Tap = to store result as ANS.'
      };
    },

    'pct-change': function () {
      var mode = strVal('f-pmode') || 'change';
      var a = val('f-pa');
      var b = val('f-pb');
      if (mode === 'inc') {
        var resI = a * (1 + b / 100);
        var dI = resI - a;
        return {
          label: fmtNum(a, 2) + ' increased by ' + fmtNum(b, 2) + '%',
          big: fmtNum(resI, 2),
          segments: [
            { name: 'Original', val: Math.max(0.01, Math.abs(a)) },
            { name: 'Increase', val: Math.max(0.01, Math.abs(dI)) }
          ],
          rows: [['Absolute increase', '+' + fmtNum(dI, 2)], ['Multiplier', fmtNum(1 + b / 100, 3) + '×']],
          note: 'Useful for markups, tips, salary raises, and compound growth factors.'
        };
      }
      if (mode === 'dec') {
        var resD = a * (1 - b / 100);
        var dD = a - resD;
        return {
          label: fmtNum(a, 2) + ' decreased by ' + fmtNum(b, 2) + '%',
          big: fmtNum(resD, 2),
          segments: [
            { name: 'Final value', val: Math.max(0.01, Math.abs(resD)) },
            { name: 'Discount / drop', val: Math.max(0.01, Math.abs(dD)) }
          ],
          rows: [['Absolute decrease', '−' + fmtNum(dD, 2)], ['Multiplier', fmtNum(1 - b / 100, 3) + '×']],
          note: 'Instant sale price, tax reduction, or depreciation math.'
        };
      }
      if (mode === 'diff') {
        var avg = (Math.abs(a) + Math.abs(b)) / 2;
        var pctD = avg > 0 ? (Math.abs(a - b) / avg) * 100 : 0;
        return {
          label: 'Symmetric % Difference',
          big: fmtNum(pctD, 2) + '%',
          segments: [
            { name: 'Value A', val: Math.max(0.01, Math.abs(a)) },
            { name: 'Value B', val: Math.max(0.01, Math.abs(b)) }
          ],
          rows: [['Absolute gap |A − B|', fmtNum(Math.abs(a - b), 2)], ['Average midpoint', fmtNum((a + b) / 2, 2)]],
          note: 'Symmetric comparison where neither number is treated as the baseline.'
        };
      }
      var delta = b - a;
      var pct = a !== 0 ? (delta / Math.abs(a)) * 100 : 0;
      return {
        label: 'Percentage Change (A → B)',
        big: (pct >= 0 ? '+' : '') + fmtNum(pct, 2) + '%',
        segments: [
          { name: 'Base A', val: Math.max(0.01, Math.abs(a)) },
          { name: delta >= 0 ? 'Gain' : 'Drop', val: Math.max(0.01, Math.abs(delta)) }
        ],
        rows: [
          ['Absolute change (Δ)', (delta >= 0 ? '+' : '') + fmtNum(delta, 2)],
          ['Multiplier (B ÷ A)', a !== 0 ? fmtNum(b / a, 3) + '×' : '—']
        ],
        note: 'Measures percentage growth or decline relative to starting value A.'
      };
    },

    'univ-units': function () {
      var cat = strVal('f-ucat') || 'length';
      var v = val('f-uval');
      var uFrom = strVal('f-ufrom');
      var uTo = strVal('f-uto');
      var defs = UNIV_UNITS[cat] || UNIV_UNITS.length;
      if (!defs.units[uFrom]) uFrom = defs.defFrom;
      if (!defs.units[uTo]) uTo = defs.defTo;

      var base = defs.toBase(v, uFrom);
      var out = defs.fromBase(base, uTo);
      var matrixHtml = '<div class="fx-matrix-head"><span>All ' + defs.label + ' Equivalents</span></div><div class="fx-matrix">' +
        Object.keys(defs.units).map(function (k) {
          var mv = defs.fromBase(base, k);
          return '<div class="fx-cell"><small>' + defs.units[k].name + '</small><strong>' + fmtNum(mv, Math.abs(mv) >= 100 ? 2 : 4) + ' ' + k + '</strong></div>';
        }).join('') + '</div>';

      return {
        label: fmtNum(v, 2) + ' ' + defs.units[uFrom].name + ' equals',
        big: fmtNum(out, Math.abs(out) >= 100 ? 2 : 4) + ' ' + uTo,
        segments: [
          { name: uFrom, val: Math.max(0.01, Math.abs(v)) },
          { name: uTo, val: Math.max(0.01, Math.abs(out)) }
        ],
        rows: [
          ['Category', defs.label],
          ['Exact ratio', '1 ' + uFrom + ' → ' + fmtNum(defs.fromBase(defs.toBase(1, uFrom), uTo), 5) + ' ' + uTo]
        ],
        note: 'Uses exact SI/NIST international unit conversion definitions.',
        extra: matrixHtml
      };
    },

    'water-intake': function () {
      var w = Math.max(10, val('f-wgt'));
      var unit = strVal('f-wunit') || 'kg';
      var kg = unit === 'lb' ? w * 0.45359237 : w;
      var exMin = Math.max(0, val('f-exer'));
      var clim = Math.max(0, parseFloat(strVal('f-climate')) || 0);
      var preg = Math.max(0, parseFloat(strVal('f-preg')) || 0);

      var baseL = kg * 0.033;
      var exL = (exMin / 30) * 0.35;
      var bonusL = clim + preg;
      var totalL = baseL + exL + bonusL;
      var oz = totalL * 33.814;
      var glasses = totalL / 0.25;

      return {
        label: 'Recommended Daily Fluids',
        big: fmtNum(totalL, 2) + ' L / day',
        segments: [
          { name: 'Baseline', val: baseL },
          { name: 'Exercise', val: exL },
          { name: 'Climate/Extra', val: bonusL }
        ],
        rows: [
          ['US fluid ounces', fmtNum(oz, 0) + ' fl oz'],
          ['250 ml glasses (~8.5 oz)', Math.round(glasses) + ' glasses'],
          ['From exercise sweat', '+' + fmtNum(exL, 2) + ' L'],
          ['Climate & status buffer', '+' + fmtNum(bonusL, 2) + ' L']
        ],
        note: 'About 20% of daily fluids normally come from water-rich foods like fruits and soups.',
        guidance: {
          title: 'Simple daily hydration habits',
          tone: 'info',
          items: [
            'Keep a 500 ml bottle nearby and drink one full glass after waking and before each meal.',
            'Pale yellow urine generally signals good hydration; dark yellow means add water.',
            'During heavy sweating or hot weather (> 30°C / 86°F), include electrolytes alongside water.'
          ]
        }
      };
    },

    'pregnancy': function () {
      var mode = strVal('f-pgmode') || 'lmp';
      var pS = strVal('f-pdate') || '2026-09-15';
      var cycle = Math.max(21, Math.min(42, Math.round(val('f-cycle') || 28)));
      var ref = new Date(pS + 'T00:00:00');
      if (isNaN(ref.getTime())) {
        return { label: 'Check date', big: '—', segments: [{ name: 'Ready', val: 1 }], rows: [], note: 'Pick a valid reference date.' };
      }
      var addDays = mode === 'concep' ? 266 : mode === 'ivf' ? 261 : (280 + (cycle - 28));
      var due = new Date(ref.getTime() + addDays * 86400000);
      var lmpStart = new Date(due.getTime() - 280 * 86400000);
      var today = new Date();
      today.setHours(0, 0, 0, 0);
      var daysPreg = Math.floor((today - lmpStart) / 86400000);
      var wk = Math.max(0, Math.floor(daysPreg / 7));
      var dy = Math.max(0, daysPreg % 7);
      var daysLeft = Math.max(0, Math.ceil((due - today) / 86400000));
      var tri = wk < 13 ? '1st Trimester' : wk < 27 ? '2nd Trimester' : '3rd Trimester';
      var fmtDate = due.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
      var prog = Math.max(0, Math.min(280, daysPreg));
      return {
        label: 'Estimated Due Date (' + tri + ')',
        big: fmtDate,
        segments: [
          { name: 'Completed', val: Math.max(0.01, prog) },
          { name: 'Remaining', val: Math.max(0.01, 280 - prog) }
        ],
        rows: [
          ['Estimated progress', wk > 42 ? 'Past 42 weeks' : (wk + ' wks, ' + dy + ' days')],
          ['Current trimester', tri],
          ['Days until due date', daysLeft + ' days'],
          ['Full-term window starts', new Date(lmpStart.getTime() + 273 * 86400000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })]
        ],
        note: 'Educational estimate only. Confirm your official due date with your OB-GYN or midwife.'
      };
    },

    'tip-split-biz': function () {
      var sub = Math.max(0, val('f-sub'));
      var taxPct = Math.max(0, val('f-stax'));
      var tipPct = Math.max(0, val('f-stip'));
      var baseMode = strVal('f-tbase') || 'pre';
      var ppl = Math.max(1, Math.round(val('f-sppl')));
      var tax = sub * (taxPct / 100);
      var tipBase = baseMode === 'post' ? (sub + tax) : sub;
      var tip = tipBase * (tipPct / 100);
      var total = sub + tax + tip;
      return {
        label: 'Total Per Person (' + ppl + ')',
        big: fmtCur2(total / ppl),
        segments: [
          { name: 'Subtotal', val: sub },
          { name: 'Tax/VAT', val: tax },
          { name: 'Tip', val: tip }
        ],
        rows: [
          ['Grand total bill', fmtCur2(total)],
          ['Sales tax / VAT (' + taxPct + '%)', fmtCur2(tax)],
          ['Tip (' + tipPct + '% ' + baseMode + '-tax)', fmtCur2(tip)],
          ['Tip per person', fmtCur2(tip / ppl)]
        ],
        note: 'Tap WhatsApp below to send the itemized per-person total to your group chat.'
      };
    },

    // === 6 NEW GLOBAL CALCULATORS (v4.0) ===
    'discount': function () {
      var orig = Math.max(0, val('f-orig'));
      var d1 = Math.max(0, Math.min(100, val('f-disc1'))) / 100;
      var d2 = Math.max(0, Math.min(100, val('f-disc2'))) / 100;
      var taxPct = Math.max(0, Math.min(100, val('f-tax'))) / 100;
      var afterD1 = orig * (1 - d1);
      var afterD2 = afterD1 * (1 - d2);
      var saved = Math.max(0, orig - afterD2);
      var effPct = orig > 0 ? (saved / orig) * 100 : 0;
      var tax = afterD2 * taxPct;
      var finalPrice = afterD2 + tax;
      return {
        label: 'Final price after discounts' + (taxPct > 0 ? ' + tax' : ''),
        big: fmtCur2(finalPrice),
        status: {
          text: 'You save ' + fmtCur2(saved) + ' (' + fmtNum(effPct, 1) + '% off)',
          tone: saved > 0 ? 'good' : 'info'
        },
        segments: [
          { name: 'Final subtotal', val: Math.max(0.01, afterD2) },
          { name: 'Discount saved', val: Math.max(0.01, saved) },
          { name: 'Sales tax / VAT', val: Math.max(0.001, tax) }
        ],
        rows: [
          ['Original price', fmtCur2(orig)],
          ['After 1st discount (' + fmtNum(d1 * 100, 1) + '%)', fmtCur2(afterD1)],
          ['After extra discount (' + fmtNum(d2 * 100, 1) + '%)', fmtCur2(afterD2)],
          ['Total saved', fmtCur2(saved) + ' (' + fmtNum(effPct, 1) + '%)'],
          ['Tax / VAT (' + fmtNum(taxPct * 100, 1) + '%)', fmtCur2(tax)]
        ],
        note: 'Stacked discounts apply sequentially, not added directly (e.g., 20% + 10% = 28% off).',
        guidance: {
          title: 'Smart deal check',
          tone: effPct >= 25 ? 'good' : 'info',
          items: [
            d2 > 0
              ? 'Stacked ' + fmtNum(d1 * 100, 0) + '% + extra ' + fmtNum(d2 * 100, 0) + '% equals a true ' + fmtNum(effPct, 1) + '% discount, not ' + fmtNum((d1 + d2) * 100, 0) + '%.'
              : 'Use the Extra Discount box when stacking a coupon, promo code, or loyalty card on top of a sale.',
            'Remember to compare total out-the-door price including tax/VAT and shipping.'
          ]
        }
      };
    },

    'ideal-weight': function () {
      var sex = strVal('f-sex') || 'm';
      var hm = getHealthMetrics();
      var cm = hm.cm;
      var inches = hm.inches;
      var over5ft = Math.max(0, inches - 60);
      var devine = (sex === 'm' ? 50.0 : 45.5) + 2.3 * over5ft;
      var robinson = (sex === 'm' ? 52.0 : 49.0) + (sex === 'm' ? 1.9 : 1.7) * over5ft;
      var miller = (sex === 'm' ? 56.2 : 53.1) + (sex === 'm' ? 1.41 : 1.36) * over5ft;
      var hamwi = (sex === 'm' ? 48.0 : 45.5) + (sex === 'm' ? 2.7 : 2.2) * over5ft;
      var m = cm / 100;
      var whoLo = 18.5 * m * m, whoHi = 24.9 * m * m;
      var avg = (devine + robinson + miller + hamwi) / 4;
      var showLb = hm.isImp;
      var fmtW = function (kg) {
        return showLb
          ? fmtNum(kg * 2.20462, 1) + ' lb (' + fmtNum(kg, 1) + ' kg)'
          : fmtNum(kg, 1) + ' kg (' + fmtNum(kg * 2.20462, 1) + ' lb)';
      };
      return {
        label: 'Estimated ideal body weight range',
        big: showLb ? (fmtNum(avg * 2.20462, 1) + ' lb') : (fmtNum(avg, 1) + ' kg'),
        status: {
          text: 'WHO healthy band: ' + (showLb ? (fmtNum(whoLo * 2.20462, 0) + '–' + fmtNum(whoHi * 2.20462, 0) + ' lb') : (fmtNum(whoLo, 1) + '–' + fmtNum(whoHi, 1) + ' kg')),
          tone: 'good'
        },
        segments: [
          { name: 'WHO min', val: whoLo },
          { name: 'Healthy spread', val: Math.max(0.5, whoHi - whoLo) }
        ],
        rows: [
          ['WHO healthy BMI range', fmtW(whoLo).split(' (')[0] + ' – ' + fmtW(whoHi).split(' (')[0]],
          ['Devine formula (1974)', fmtW(devine)],
          ['Robinson formula (1983)', fmtW(robinson)],
          ['Miller formula (1983)', fmtW(miller)],
          ['Hamwi formula (1964)', fmtW(hamwi)]
        ],
        note: 'Classic formulas give reference midpoints — muscular athletes often sit comfortably above these figures.',
        guidance: {
          title: 'How to interpret your healthy range',
          tone: 'info',
          items: [
            'Aim for the broader WHO healthy band rather than one rigid number — bone frame and muscle mass naturally shift where you feel best.',
            'Pair scale weight with waist size and Body Fat % to confirm changes come from fat rather than muscle.',
            'Target 0.25–0.75 kg (0.5–1.5 lb) per week for sustainable weight adjustments.'
          ]
        }
      };
    },

    'macro': function () {
      var sex = strVal('f-sex') || 'm';
      var age = Math.max(12, val('f-age'));
      var hm = getHealthMetrics();
      var act = parseFloat(strVal('f-act')) || 1.55;
      var goal = strVal('f-goal') || 'cut';
      var bmr = 10 * hm.kg + 6.25 * hm.cm - 5 * age + (sex === 'm' ? 5 : -161);
      var tdee = bmr * act;
      var presets = {
        cut:      { name: 'Fat Loss (−450 kcal)', adj: -450, p: 0.35, c: 0.35, f: 0.30, tip: 'Higher protein (35%) protects muscle while a moderate deficit drives steady fat loss.' },
        maintain: { name: 'Maintenance',          adj: 0,    p: 0.30, c: 0.40, f: 0.30, tip: 'Balanced split to support steady training energy, recovery, and stable weight.' },
        gain:     { name: 'Lean Gain (+275 kcal)',adj: 275,  p: 0.28, c: 0.47, f: 0.25, tip: 'Extra carbs fuel workouts and muscle building while keeping fat gain modest.' },
        lowcarb:  { name: 'Low-Carb Cut',         adj: -300, p: 0.35, c: 0.20, f: 0.45, tip: 'Reduced carbohydrates paired with protein and healthy fats to curb hunger.' }
      };
      var pr = presets[goal] || presets.cut;
      var targetKcal = Math.max(1200, tdee + pr.adj);
      var pG = (targetKcal * pr.p) / 4;
      var cG = (targetKcal * pr.c) / 4;
      var fG = (targetKcal * pr.f) / 9;
      return {
        label: 'Daily calories (' + pr.name + ')',
        big: fmtNum(targetKcal, 0) + ' kcal',
        status: {
          text: Math.round(pG) + 'g P · ' + Math.round(cG) + 'g C · ' + Math.round(fG) + 'g F',
          tone: 'good'
        },
        segments: [
          { name: 'Protein', val: pG * 4 },
          { name: 'Carbs', val: cG * 4 },
          { name: 'Fat', val: fG * 9 }
        ],
        rows: [
          ['Protein (' + Math.round(pr.p * 100) + '%)', fmtNum(pG, 0) + ' g / day (' + fmtNum(pG * 4, 0) + ' kcal)'],
          ['Carbohydrates (' + Math.round(pr.c * 100) + '%)', fmtNum(cG, 0) + ' g / day (' + fmtNum(cG * 4, 0) + ' kcal)'],
          ['Healthy Fats (' + Math.round(pr.f * 100) + '%)', fmtNum(fG, 0) + ' g / day (' + fmtNum(fG * 9, 0) + ' kcal)'],
          ['Maintenance TDEE', fmtNum(tdee, 0) + ' kcal / day'],
          ['Protein per meal (3 meals)', '~' + fmtNum(pG / 3, 0) + ' g per meal']
        ],
        note: 'Calculated with Mifflin-St Jeor BMR (4 kcal/g protein & carbs, 9 kcal/g fat).',
        guidance: {
          title: 'Easy plate-building tips',
          tone: 'info',
          items: [
            pr.tip,
            'Hit your protein number first with lean meats, eggs, fish, Greek yogurt, tofu, or legumes.',
            'Aim for 25–35 g of fiber daily from vegetables, oats, berries, and beans.'
          ]
        }
      };
    },

    'debt-payoff': function () {
      var strat = strVal('f-strat') || 'avalanche';
      var extra = Math.max(0, val('f-extra'));
      var raw = [
        { name: 'Debt 1', bal: Math.max(0, val('f-d1-bal')), apr: Math.max(0, val('f-d1-apr')), min: Math.max(0, val('f-d1-min')) },
        { name: 'Debt 2', bal: Math.max(0, val('f-d2-bal')), apr: Math.max(0, val('f-d2-apr')), min: Math.max(0, val('f-d2-min')) },
        { name: 'Debt 3', bal: Math.max(0, val('f-d3-bal')), apr: Math.max(0, val('f-d3-apr')), min: Math.max(0, val('f-d3-min')) }
      ].filter(function (d) { return d.bal > 0; });
      if (!raw.length) {
        return { label: 'Debt-free!', big: fmtCur(0), status: { text: 'Enter a balance to plan payoff', tone: 'good' }, rows: [], note: 'Add one or more balances with APR and minimum payment.' };
      }
      function sim(mode) {
        var list = raw.map(function (d) { return { name: d.name, bal: d.bal, apr: d.apr / 100 / 12, min: Math.max(1, d.min) }; });
        var totalMin = list.reduce(function (s, d) { return s + d.min; }, 0);
        var budget = totalMin + extra;
        var months = 0, interest = 0;
        var maxM = 600;
        while (months < maxM && list.some(function (d) { return d.bal > 0.01; })) {
          months++;
          var avail = budget;
          list.forEach(function (d) {
            if (d.bal <= 0.01) return;
            var intr = d.bal * d.apr;
            interest += intr;
            d.bal += intr;
            var pay = Math.min(d.bal, d.min);
            d.bal -= pay;
            avail -= pay;
          });
          if (avail > 0.01) {
            var order = list.filter(function (d) { return d.bal > 0.01; }).sort(function (a, b) {
              return mode === 'avalanche' ? (b.apr - a.apr) : (a.bal - b.bal);
            });
            for (var i = 0; i < order.length && avail > 0.01; i++) {
              var pay2 = Math.min(order[i].bal, avail);
              order[i].bal -= pay2;
              avail -= pay2;
            }
          }
        }
        return { months: months, interest: interest, paidOff: months < maxM, budget: budget };
      }
      var av = sim('avalanche');
      var sn = sim('snowball');
      var active = strat === 'avalanche' ? av : sn;
      var other = strat === 'avalanche' ? sn : av;
      var totalDebt = raw.reduce(function (s, d) { return s + d.bal; }, 0);
      var intDiff = sn.interest - av.interest;
      var fmtDur = function (mo, ok) {
        if (!ok) return '50+ years';
        var y = Math.floor(mo / 12), r = mo % 12;
        return y > 0 ? (y + ' yr' + (y === 1 ? '' : 's') + (r > 0 ? ' ' + r + ' mo' : '')) : (r + ' mo');
      };
      var payoffDate = active.paidOff ? new Date(new Date().getFullYear(), new Date().getMonth() + active.months, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '50+ yrs';
      return {
        label: (strat === 'avalanche' ? 'Debt Avalanche' : 'Debt Snowball') + ' debt-free timeline',
        big: fmtDur(active.months, active.paidOff),
        status: {
          text: active.paidOff ? ('Est. debt-free by ' + payoffDate) : 'Increase monthly payment to clear balance',
          tone: active.paidOff ? 'good' : 'warn'
        },
        segments: [
          { name: 'Principal', val: totalDebt },
          { name: 'Total interest', val: Math.max(0.01, active.interest) }
        ],
        rows: [
          ['Total starting debt', fmtCur(totalDebt)],
          ['Monthly budget (mins + extra)', fmtCur(active.budget)],
          ['Total interest (' + (strat === 'avalanche' ? 'Avalanche' : 'Snowball') + ')', fmtCur(active.interest)],
          ['Comparison (' + (strat === 'avalanche' ? 'Snowball' : 'Avalanche') + ')', fmtDur(other.months, other.paidOff) + ' · ' + fmtCur(other.interest) + ' int.'],
          ['Avalanche interest savings', intDiff > 1 ? fmtCur(intDiff) : fmtCur(0)]
        ],
        note: 'Rolled-over payments automatically apply each cleared debt’s minimum to the next priority balance.',
        guidance: {
          title: 'Which payoff strategy fits you best?',
          tone: 'info',
          items: [
            intDiff > 25
              ? 'Debt Avalanche saves ~' + fmtCur(intDiff) + ' more in interest by wiping out the highest APR balance first.'
              : 'Both strategies cost nearly the same in interest — choose whichever keeps you motivated.',
            'Debt Snowball clears the smallest balance first, delivering quick psychological wins to free up cash flow.',
            'Once your debts are paid off, redirect the ' + fmtCur(active.budget) + '/mo payment straight into emergency savings or index investing.'
          ]
        }
      };
    },

    'pace': function () {
      var unit = strVal('f-punit') || 'km';
      var dist = Math.max(0.01, val('f-dist'));
      var totalSec = Math.max(1, val('f-hr') * 3600 + val('f-min') * 60 + val('f-sec'));
      var km = unit === 'mi' ? dist * 1.609344 : dist;
      var mi = km / 1.609344;
      var secPerKm = totalSec / km;
      var secPerMi = totalSec / mi;
      var kmh = km / (totalSec / 3600);
      var mph = mi / (totalSec / 3600);
      function fmtPace(s) {
        var m = Math.floor(s / 60), r = Math.round(s % 60);
        if (r === 60) { m++; r = 0; }
        return m + ':' + (r < 10 ? '0' : '') + r;
      }
      function fmtClock(s) {
        s = Math.round(s);
        var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
        return (h > 0 ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (r < 10 ? '0' : '') + r;
      }
      // Riegel formula prediction: T2 = T1 * (D2/D1)^1.06
      var pred = function (dKm) { return totalSec * Math.pow(dKm / km, 1.06); };
      var primary = unit === 'mi' ? (fmtPace(secPerMi) + ' /mi') : (fmtPace(secPerKm) + ' /km');
      var zone = secPerKm < 270 ? 'Fast / Race effort' : secPerKm < 345 ? 'Moderate Tempo / Steady' : 'Comfortable / Aerobic base';
      return {
        label: 'Average running pace',
        big: primary,
        status: { text: zone, tone: 'good' },
        segments: [
          { name: 'Speed (km/h)', val: Math.max(0.5, kmh) },
          { name: 'Pace factor', val: Math.max(0.5, secPerKm / 60) }
        ],
        rows: [
          ['Pace per kilometer', fmtPace(secPerKm) + ' min/km'],
          ['Pace per mile', fmtPace(secPerMi) + ' min/mi'],
          ['Average speed', fmtNum(kmh, 2) + ' km/h (' + fmtNum(mph, 2) + ' mph)'],
          ['Est. 5K / 10K finish', fmtClock(pred(5)) + ' / ' + fmtClock(pred(10))],
          ['Est. Half / Full Marathon', fmtClock(pred(21.0975)) + ' / ' + fmtClock(pred(42.195))]
        ],
        note: 'Race time predictions use Pete Riegel’s endurance formula (exponent 1.06).',
        guidance: {
          title: 'Training pacing tip',
          tone: 'info',
          items: [
            'Most runners build speed safely by keeping ~80% of weekly distance at an easy, conversational pace and ~20% faster.',
            'Marathon predictions assume specific endurance training and fueling over 12+ weeks.',
            'Start races slightly slower than your average target pace to avoid hitting the wall late.'
          ]
        }
      };
    },

    'aspect-ratio': function () {
      var ow = Math.max(1, Math.round(val('f-ow')));
      var oh = Math.max(1, Math.round(val('f-oh')));
      var nw = Math.max(1, Math.round(val('f-nw')));
      function gcd(a, b) {
        a = Math.abs(a); b = Math.abs(b);
        while (b) { var t = a % b; a = b; b = t; }
        return a || 1;
      }
      var g = gcd(ow, oh);
      var rw = ow / g, rh = oh / g;
      var nh = Math.max(1, Math.round((nw * oh) / ow));
      var mp = (nw * nh) / 1e6;
      var orient = nw > nh ? 'Landscape (Wide)' : nw < nh ? 'Portrait (Vertical)' : 'Square (1:1)';
      var decimal = ow / oh;
      return {
        label: 'Locked resize dimensions',
        big: fmtNum(nw, 0) + ' × ' + fmtNum(nh, 0) + ' px',
        status: { text: 'Ratio ' + rw + ':' + rh + ' · ' + orient, tone: 'info' },
        segments: [
          { name: 'Width (' + rw + ')', val: rw },
          { name: 'Height (' + rh + ')', val: rh }
        ],
        rows: [
          ['Simplified ratio', rw + ' : ' + rh + ' (' + fmtNum(decimal, 3) + ':1)'],
          ['Original size', fmtNum(ow, 0) + ' × ' + fmtNum(oh, 0) + ' px'],
          ['New megapixels', fmtNum(mp, 2) + ' MP'],
          ['Orientation', orient],
          ['Scaled CSS padding-top', fmtNum((oh / ow) * 100, 2) + '%']
        ],
        note: 'Exact proportional scaling keeps images and video frames free of stretching or clipping.',
        guidance: {
          title: 'Common platform ratios at a glance',
          tone: 'info',
          items: [
            '16:9 (1920×1080 or 3840×2160) — YouTube, widescreen video, slides.',
            '9:16 (1080×1920) — Reels, TikTok, YouTube Shorts, mobile stories.',
            '4:5 (1080×1350) — Instagram feed portraits for maximum mobile screen area.'
          ],
          disclaimer: 'Exact proportional math. Always export even pixel dimensions for H.264/H.265 video codecs.'
        }
      };
    },

    // === 4 MORE FLAGSHIP GLOBAL CALCULATORS (50 TOTAL) ===
    'inflation': function () {
      var amt = Math.max(0, val('f-amount'));
      var ratePct = Math.max(0, val('f-inf-rate'));
      var r = ratePct / 100;
      var yrs = Math.max(1, Math.round(val('f-inf-yrs')));
      var futureCost = amt * Math.pow(1 + r, yrs);
      var realPower = amt / Math.pow(1 + r, yrs);
      var cumPct = (Math.pow(1 + r, yrs) - 1) * 100;
      var lossPct = amt > 0 ? ((amt - realPower) / amt) * 100 : 0;
      var rStr = fmtNum(ratePct, 1) + '%';
      return {
        label: 'Equivalent cost after ' + yrs + ' yrs (at ' + rStr + '/yr)',
        big: fmtCur(futureCost),
        status: {
          text: 'Cash loses ~' + fmtNum(lossPct, 1) + '% buying power',
          tone: lossPct >= 40 ? 'warn' : 'info'
        },
        segments: [
          { name: 'Real value left', val: Math.max(0.01, realPower) },
          { name: 'Inflation erosion', val: Math.max(0.01, amt - realPower) }
        ],
        rows: [
          ['Amount today', fmtCur(amt)],
          ['Future cost for same goods', fmtCur(futureCost)],
          ['Today’s buying power of idle cash', fmtCur(realPower)],
          ['Total cumulative inflation', '+' + fmtNum(cumPct, 1) + '%'],
          ['Est. years for prices to double', ratePct > 0 ? fmtNum(72 / ratePct, 1) + ' yrs (Rule of 72)' : '—']
        ],
        note: 'Shows how steady inflation affects everyday purchasing power over time.',
        guidance: {
          title: 'Context for ' + rStr + ' annual inflation',
          tone: ratePct > 5 ? 'warn' : 'info',
          items: [
            ratePct <= 3.5
              ? 'Over the past decade in many major economies, headline inflation has frequently hovered in the 2%–3.5% range.'
              : 'Rates around ' + rStr + ' mirror elevated 2–3 year inflation spikes seen during recent global supply shocks—very punishing for idle cash.',
            'To maintain buying power after taxes, compare options in our Compound Interest or SIP calculators against this ' + rStr + ' hurdle rate.'
          ],
          disclaimer: 'Not guaranteed: This ' + rStr + ' figure is a planning assumption informed by historical 2–3 year and 10-year CPI records. Actual future inflation fluctuates unpredictably and cannot be guaranteed.'
        }
      };
    },

    'break-even': function () {
      var fixed = Math.max(0, val('f-fixed'));
      var price = Math.max(0, val('f-price'));
      var vc = Math.max(0, val('f-var'));
      var targetProfit = Math.max(0, val('f-target-profit'));
      var cm = price - vc;
      if (cm <= 0) {
        return {
          label: 'Negative or zero contribution margin',
          big: 'Price ≤ Cost',
          status: { text: 'Cannot break even — adjust pricing or cost', tone: 'bad' },
          segments: [{ name: 'Variable cost', val: Math.max(1, vc) }],
          rows: [
            ['Selling price per unit', fmtCur2(price)],
            ['Variable cost per unit', fmtCur2(vc)],
            ['Contribution margin', fmtCur2(cm)]
          ],
          note: 'Raise your selling price above variable cost per unit to achieve a positive margin.',
          guidance: {
            title: 'Immediate action needed',
            tone: 'bad',
            items: [
              'Every unit sold at or below variable cost loses money before paying fixed rent, salaries, or overhead.',
              'Re-check supplier costs, shipping fees, and pricing tiers.'
            ],
            disclaimer: 'Planning estimate based on entered unit economics; actual business profit depends on real demand, overhead, returns, and taxes and is not guaranteed.'
          }
        };
      }
      var cmRatio = price > 0 ? (cm / price) * 100 : 0;
      var beUnits = fixed / cm;
      var beRev = beUnits * price;
      var goalUnits = (fixed + targetProfit) / cm;
      return {
        label: 'Units needed to break even / month',
        big: fmtNum(Math.ceil(beUnits), 0) + ' units',
        status: {
          text: fmtCur(beRev) + ' revenue · ' + fmtNum(cmRatio, 1) + '% margin',
          tone: cmRatio >= 40 ? 'good' : 'info'
        },
        segments: [
          { name: 'Variable cost', val: Math.max(0.01, vc) },
          { name: 'Contribution margin', val: Math.max(0.01, cm) }
        ],
        rows: [
          ['Break-even revenue', fmtCur(beRev)],
          ['Contribution margin / unit', fmtCur2(cm) + ' (' + fmtNum(cmRatio, 1) + '%)'],
          ['Units for ' + fmtCur(targetProfit) + ' profit', fmtNum(Math.ceil(goalUnits), 0) + ' units'],
          ['Revenue for target profit', fmtCur(Math.ceil(goalUnits) * price)]
        ],
        note: 'Fixed costs are covered once cumulative contribution margin matches monthly overhead.',
        guidance: {
          title: 'How to lower your break-even point',
          tone: cmRatio >= 40 ? 'good' : 'info',
          items: [
            'Lowering variable cost or raising price per unit directly expands your ' + fmtCur2(cm) + ' contribution margin.',
            'Review actual past 3–12 months of returns, ad spend, and seasonality before committing to large inventory orders.'
          ],
          disclaimer: 'Not guaranteed: Break-even math assumes constant prices, fixed overhead, and steady demand. Real business revenue and profit fluctuate and are never guaranteed.'
        }
      };
    },

    'ovulation': function () {
      var lmpIso = strVal('f-lmp') || todayLocalISO();
      var cycle = Math.max(21, Math.min(40, Math.round(val('f-cycle-len') || 28)));
      var pLen = Math.max(2, Math.min(10, Math.round(val('f-period-len') || 5)));
      var nextIso = addLocalDays(lmpIso, cycle);
      var ovIso = addLocalDays(lmpIso, cycle - 14);
      var fertStartIso = addLocalDays(ovIso, -5);
      var fmtShort = function (iso) {
        var d = parseLocalDate(iso);
        return d ? d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : '—';
      };
      var ovDayNum = Math.max(1, cycle - 14);
      var lutealDays = 14;
      return {
        label: 'Estimated peak ovulation day',
        big: fmtShort(ovIso),
        status: {
          text: 'Fertile window: ' + fmtShort(fertStartIso).replace(/^[A-Za-z]+, /, '') + ' – ' + fmtShort(ovIso).replace(/^[A-Za-z]+, /, ''),
          tone: 'good'
        },
        segments: [
          { name: 'Follicular phase', val: Math.max(1, ovDayNum) },
          { name: 'Luteal phase', val: lutealDays }
        ],
        rows: [
          ['6-day fertile window', fmtShort(fertStartIso) + ' → ' + fmtShort(ovIso)],
          ['Estimated cycle day', 'Day ' + ovDayNum + ' of ' + cycle],
          ['Next period estimate', fmtShort(nextIso)],
          ['Period duration entered', pLen + ' days']
        ],
        note: 'Assumes an average 14-day luteal phase before the start of your next period.',
        guidance: {
          title: 'Understanding your estimated window',
          tone: 'info',
          items: [
            'The highest likelihood window typically falls across the 2–3 days before ovulation and ovulation day itself.',
            'Track your actual cycle over 3–6 consecutive months to refine your average cycle length.',
            'Never rely on calendar predictions alone for contraception.'
          ],
          disclaimer: 'Not guaranteed / not medical advice: Based on historical average cycle lengths. Stress, travel, hormones, or illness shift ovulation timing—consult a doctor or midwife for clinical guidance.'
        }
      };
    },

    'paint': function () {
      var len = Math.max(0.5, val('f-rm-len'));
      var wid = Math.max(0.5, val('f-rm-wid'));
      var ht = Math.max(1, val('f-rm-ht'));
      var coats = Math.max(1, Math.round(val('f-coats') || 2));
      var open = Math.max(0, val('f-openings'));
      var cov = Math.max(2, val('f-coverage') || 10);
      var price = Math.max(0, val('f-paint-price'));
      var gross = 2 * (len + wid) * ht;
      var net = Math.max(0, gross - open);
      var coated = net * coats;
      var litersRaw = coated / cov;
      var litersBuf = litersRaw * 1.1; // 10% roller/texture buffer
      var gal = litersBuf / 3.78541;
      var estCost = litersBuf * price;
      return {
        label: 'Recommended paint (incl. 10% buffer)',
        big: fmtNum(litersBuf, 1) + ' L',
        status: {
          text: fmtNum(gal, 2) + ' US gallons · Est. ' + fmtCur2(estCost),
          tone: 'good'
        },
        segments: [
          { name: 'Wall area painted', val: Math.max(0.1, net) },
          { name: 'Openings deducted', val: Math.max(0.1, open) }
        ],
        rows: [
          ['Gross wall area', fmtNum(gross, 1) + ' m² (' + fmtNum(gross * 10.7639, 0) + ' sq ft)'],
          ['Net paintable area', fmtNum(net, 1) + ' m² (' + coats + ' coats = ' + fmtNum(coated, 1) + ' m²)'],
          ['Base paint needed', fmtNum(litersRaw, 1) + ' L (' + fmtNum(litersBuf, 1) + ' L w/ buffer)'],
          ['Estimated paint cost', fmtCur2(estCost)]
        ],
        note: 'Walls only — add (Length × Width) if painting the ceiling too.',
        guidance: {
          title: 'Painting prep checklist',
          tone: 'info',
          items: [
            'Porous raw plaster, stucco, or dark-to-light color changes generally need an extra primer coat before topcoats.',
            'Buy from the same manufacturer batch code so tint stays identical across every wall.'
          ],
          disclaimer: 'Estimate only: Actual coverage depends on wall texture, applicator type, brand formula, and painter technique. Material cost excludes primer, tools, labor, and taxes and is not guaranteed.'
        }
      };
    },

    'overtime': function () {
      var basis = strVal('f-basis') || 'hourly';
      var baseInput = Math.max(0, val('f-base-pay'));
      var stdHrs = Math.max(40, val('f-std-hrs') || 208);
      var regHrs = Math.max(0, val('f-reg-hrs'));
      var otHrs = Math.max(0, val('f-ot-hrs'));
      var mult = Math.max(1, parseFloat(strVal('f-ot-mult') || '1.5'));
      var holHrs = Math.max(0, val('f-hol-hrs'));
      var hourlyBase = basis === 'monthly' ? (baseInput / stdHrs) : baseInput;
      var regPay = basis === 'monthly' ? baseInput : (regHrs * hourlyBase);
      var otRate = hourlyBase * mult;
      var otPay = otHrs * otRate;
      var holRate = hourlyBase * 2;
      var holPay = holHrs * holRate;
      var total = regPay + otPay + holPay;
      var extraPay = otPay + holPay;
      var totalHrs = (basis === 'monthly' ? stdHrs : regHrs) + otHrs + holHrs;
      return {
        label: 'Total gross pay (incl. overtime & holiday)',
        big: fmtCur2(total),
        status: {
          text: 'Extra pay: ' + fmtCur2(extraPay) + ' · Hourly base ' + fmtCur2(hourlyBase) + '/hr',
          tone: extraPay > 0 ? 'good' : 'info'
        },
        segments: [
          { name: 'Regular pay', val: Math.max(0.01, regPay) },
          { name: 'Overtime (' + mult + '×)', val: Math.max(0, otPay) },
          { name: 'Holiday (2×)', val: Math.max(0, holPay) }
        ],
        rows: [
          ['Hourly base rate', fmtCur2(hourlyBase) + '/hr' + (basis === 'monthly' ? ' (÷ ' + fmtNum(stdHrs, 0) + ' hrs)' : '')],
          ['Regular base pay', fmtCur2(regPay)],
          ['Overtime pay (' + fmtNum(otHrs, 1) + ' hrs × ' + mult + '×)', fmtCur2(otPay) + ' (' + fmtCur2(otRate) + '/hr)'],
          ['Holiday / weekend (' + fmtNum(holHrs, 1) + ' hrs × 2×)', fmtCur2(holPay)],
          ['Total hours counted', fmtNum(totalHrs, 1) + ' hrs']
        ],
        note: 'Gross pre-tax pay calculated before statutory deductions or allowances.',
        guidance: {
          title: 'Overtime payroll check',
          tone: 'info',
          items: [
            'Verify whether your local labor code computes overtime using Basic Salary or Total Actual Wage.',
            'Switch to Monthly Salary mode if your contract quotes a fixed monthly figure rather than an hourly rate.'
          ],
          disclaimer: 'Estimate only: Excludes income tax, social insurance, and statutory hour caps. Final overtime entitlement depends on your employment contract and local labor law and is not guaranteed.'
        }
      };
    },

    'vacation-salary': function () {
      var sal = Math.max(0, val('f-vac-sal'));
      var days = Math.max(0, val('f-vac-days'));
      var div = Math.max(15, parseFloat(strVal('f-vac-div') || '30'));
      var mode = strVal('f-vac-mode') || 'leave';
      var bonus = Math.max(0, val('f-vac-bonus'));
      var daily = sal / div;
      var leavePay = daily * days;
      var total = leavePay + bonus;
      var monthsEq = sal > 0 ? total / sal : 0;
      return {
        label: mode === 'encash' ? 'Estimated unused leave encashment' : 'Estimated paid annual leave salary',
        big: fmtCur2(total),
        status: {
          text: fmtCur2(daily) + '/day × ' + fmtNum(days, 1) + ' days · ' + fmtNum(monthsEq, 2) + ' mo pay',
          tone: 'good'
        },
        segments: [
          { name: mode === 'encash' ? 'Leave encashment' : 'Leave salary', val: Math.max(0.01, leavePay) },
          { name: 'Allowance / stipend', val: Math.max(0, bonus) }
        ],
        rows: [
          ['Daily pay rate (÷ ' + fmtNum(div, div % 1 === 0 ? 0 : 2) + ')', fmtCur2(daily) + '/day'],
          [mode === 'encash' ? 'Encashed leave (' + fmtNum(days, 1) + ' d)' : 'Paid leave (' + fmtNum(days, 1) + ' d)', fmtCur2(leavePay)],
          ['Fixed leave allowance / stipend', fmtCur2(bonus)],
          ['Equivalent months of salary', fmtNum(monthsEq, 2) + ' months']
        ],
        note: 'Uses ' + fmtNum(div, div % 1 === 0 ? 0 : 2) + '-day payroll divisor — adjust to match your contract.',
        guidance: {
          title: 'Annual leave payout check',
          tone: 'info',
          items: [
            'Many contracts compute paid leave on gross salary while calculating unused leave encashment on basic salary only.',
            'Check whether weekends and public holidays falling inside your trip count toward leave days.'
          ],
          disclaimer: 'Estimate only: Employer carry-over caps, notice deductions, taxes, and labor statutes vary globally. Verify final leave settlements with HR — payouts are not guaranteed.'
        }
      };
    },

    'emi-prepayment': function () {
      var bal = Math.max(0, val('f-pp-bal'));
      var apr = Math.max(0, val('f-pp-rate'));
      var yrs = Math.max(0.25, val('f-pp-yrs') || 1);
      var extra = Math.max(0, val('f-pp-extra'));
      var lump = Math.max(0, val('f-pp-lump'));
      var r = apr / 100 / 12;
      var n = Math.max(1, Math.round(yrs * 12));
      var baseEmi = r === 0 ? (bal / n) : pmt(r, n, bal);
      // Baseline schedule
      var baseInt = Math.max(0, baseEmi * n - bal);
      // Accelerated simulation
      var curBal = Math.max(0, bal - lump);
      var accInt = 0;
      var accMonths = 0;
      var maxIter = n + 12;
      while (curBal > 0.01 && accMonths < maxIter) {
        var interest = curBal * r;
        var pay = baseEmi + extra;
        if (pay <= interest) {
          accMonths = maxIter;
          break;
        }
        var principalPaid = Math.min(curBal, pay - interest);
        accInt += interest;
        curBal -= principalPaid;
        accMonths++;
      }
      var intSaved = Math.max(0, baseInt - accInt);
      var mosSaved = Math.max(0, n - accMonths);
      var yrsSaved = mosSaved / 12;
      return {
        label: 'Total interest saved',
        big: fmtCur(intSaved),
        status: {
          text: mosSaved > 0 ? ('Paid off ' + mosSaved + ' months (' + fmtNum(yrsSaved, 1) + ' yrs) earlier') : 'Add extra monthly or lump-sum payment to see savings',
          tone: mosSaved > 0 ? 'good' : 'info'
        },
        segments: [
          { name: 'Interest saved', val: Math.max(0, intSaved) },
          { name: 'Remaining interest', val: Math.max(0.01, accInt) },
          { name: 'Principal balance', val: Math.max(0.01, bal) }
        ],
        rows: [
          ['Original monthly EMI', fmtCur2(baseEmi) + ' (' + n + ' mos)'],
          ['Accelerated monthly payment', fmtCur2(baseEmi + extra) + ' (' + accMonths + ' mos)'],
          ['Original total interest', fmtCur(baseInt)],
          ['New total interest', fmtCur(accInt)],
          ['Time cut from loan', mosSaved + ' mos (' + fmtNum(yrsSaved, 1) + ' yrs)']
        ],
        note: 'Assumes one-time lump sum applies today directly to principal and extra payments reduce tenure.',
        guidance: {
          title: 'Prepayment strategy tip',
          tone: 'good',
          items: [
            'Ask your lender in writing to apply extra payments toward principal and shorten tenure (not advance next month’s EMI).',
            'Check your agreement for prepayment penalties or early-closure fees before sending a lump sum.'
          ],
          disclaimer: 'Projection only: Assumes a fixed APR and consistent payments with no penalties. Variable interest rates, skipped payments, and lender fees change actual savings and are not guaranteed.'
        }
      };
    },

    'refinance': function () {
      var bal = Math.max(0, val('f-rf-bal'));
      var oldApr = Math.max(0, val('f-rf-old-rate'));
      var oldYrs = Math.max(1, val('f-rf-old-yrs') || 1);
      var newApr = Math.max(0, val('f-rf-new-rate'));
      var newYrs = Math.max(1, val('f-rf-new-yrs') || 1);
      var costs = Math.max(0, val('f-rf-cost'));
      var oldR = oldApr / 100 / 12;
      var oldN = Math.round(oldYrs * 12);
      var newR = newApr / 100 / 12;
      var newN = Math.round(newYrs * 12);
      var oldEmi = oldR === 0 ? (bal / oldN) : pmt(oldR, oldN, bal);
      var newEmi = newR === 0 ? (bal / newN) : pmt(newR, newN, bal);
      var monthlyDiff = oldEmi - newEmi;
      var oldInt = Math.max(0, oldEmi * oldN - bal);
      var newInt = Math.max(0, newEmi * newN - bal);
      var netLifeSavings = oldInt - (newInt + costs);
      var breakEven = monthlyDiff > 0.01 ? Math.ceil(costs / monthlyDiff) : 0;
      return {
        label: 'Net lifetime savings (after closing costs)',
        big: (netLifeSavings >= 0 ? '' : '−') + fmtCur(Math.abs(netLifeSavings)),
        status: {
          text: monthlyDiff > 0 ? ('Saves ' + fmtCur2(monthlyDiff) + '/mo · Break-even in ' + breakEven + ' mos (' + fmtNum(breakEven / 12, 1) + ' yrs)') : ('Monthly payment rises ' + fmtCur2(Math.abs(monthlyDiff)) + '/mo'),
          tone: netLifeSavings > 0 && monthlyDiff > 0 ? 'good' : 'warn'
        },
        segments: [
          { name: 'New total interest', val: Math.max(0.01, newInt) },
          { name: 'Closing costs', val: Math.max(0, costs) },
          { name: 'Net savings', val: Math.max(0, netLifeSavings) }
        ],
        rows: [
          ['Current monthly payment', fmtCur2(oldEmi) + ' (' + oldApr.toFixed(2) + '% · ' + oldYrs + 'y)'],
          ['New monthly payment', fmtCur2(newEmi) + ' (' + newApr.toFixed(2) + '% · ' + newYrs + 'y)'],
          ['Monthly payment difference', (monthlyDiff >= 0 ? 'Save ' : '+') + fmtCur2(Math.abs(monthlyDiff)) + '/mo'],
          ['Break-even timeline', monthlyDiff > 0 ? (breakEven + ' months (' + fmtNum(breakEven / 12, 1) + ' yrs)') : 'No monthly break-even'],
          ['Total interest comparison', fmtCur(oldInt) + ' → ' + fmtCur(newInt)]
        ],
        note: 'Principal & interest comparison only; excludes property taxes, insurance, and escrow adjustments.',
        guidance: {
          title: 'Refinance decision check',
          tone: netLifeSavings > 0 ? 'good' : 'warn',
          items: [
            'Refinancing typically pays off only if you keep the property longer than your break-even period (' + (breakEven > 0 ? breakEven + ' months' : 'N/A') + ').',
            'Watch out for resetting to a longer loan term—lower monthly payments can still hide higher total lifetime interest.'
          ],
          disclaimer: 'Estimate only: Actual mortgage quotes depend on credit score, LTV, lender fees, and market rate moves. Past rate trends do not guarantee future offers — request official lender disclosures.'
        }
      };
    },

    'capital-gains': function () {
      var buy = Math.max(0, val('f-cg-buy'));
      var sell = Math.max(0, val('f-cg-sell'));
      var fees = Math.max(0, val('f-cg-fees'));
      var exempt = Math.max(0, val('f-cg-exempt'));
      var rate = Math.max(0, Math.min(100, val('f-cg-rate')));
      var term = strVal('f-cg-term') || 'long';
      var netGain = sell - buy - fees;
      var taxable = Math.max(0, netGain - exempt);
      var tax = taxable * (rate / 100);
      var afterTax = netGain - tax;
      var effRate = netGain > 0 ? (tax / netGain) * 100 : 0;
      var roiPct = (buy + fees) > 0 ? (afterTax / (buy + fees)) * 100 : 0;
      return {
        label: netGain >= 0 ? 'Net after-tax profit kept' : 'Net capital loss (no tax owed)',
        big: (afterTax >= 0 ? '' : '−') + fmtCur2(Math.abs(afterTax)),
        status: {
          text: netGain >= 0 ? ('Est. tax: ' + fmtCur2(tax) + ' (' + fmtNum(effRate, 1) + '% effective) · ' + (term === 'long' ? 'Long-term' : 'Short-term')) : ('Taxable gain: ' + fmtCur2(0) + ' · Loss ROI ' + fmtNum(roiPct, 1) + '%'),
          tone: netGain >= 0 ? 'good' : 'warn'
        },
        segments: [
          { name: 'After-tax profit', val: Math.max(0, afterTax) },
          { name: 'Tax owed', val: Math.max(0, tax) },
          { name: 'Cost basis + fees', val: Math.max(0.01, buy + fees) }
        ],
        rows: [
          ['Net gain / (loss) before tax', (netGain >= 0 ? '' : '−') + fmtCur2(Math.abs(netGain))],
          ['Annual tax-free exemption', fmtCur2(Math.min(exempt, Math.max(0, netGain)))],
          ['Taxable gain', fmtCur2(taxable)],
          ['Estimated tax (' + fmtNum(rate, 1) + '%)', fmtCur2(tax)],
          ['After-tax return (ROI)', (roiPct >= 0 ? '+' : '') + fmtNum(roiPct, 1) + '%']
        ],
        note: (term === 'long' ? 'Long-term (> 1 yr)' : 'Short-term (≤ 1 yr)') + ' rate entered manually — adjust to match your local tax bracket.',
        guidance: {
          title: 'Capital gains tax note',
          tone: 'info',
          items: [
            'Holding assets beyond 1 year qualifies for reduced long-term capital gains tax rates in many countries.',
            'Keep receipts for broker fees, stamp duties, or direct property improvements to verify your adjusted cost basis.'
          ],
          disclaimer: 'Educational estimate only — not tax advice. Capital gains brackets, exemptions, surcharges, and loss-carryforward rules vary by country and residency and are not guaranteed.'
        }
      };
    },

    'heart-rate': function () {
      var age = Math.max(12, Math.min(100, val('f-hr-age') || 30));
      var rest = Math.max(30, Math.min(120, val('f-hr-rest') || 60));
      var method = strVal('f-hr-method') || 'karvonen';
      var maxHr = method === 'tanaka' ? Math.round(208 - 0.7 * age) : Math.round(220 - age);
      var hrr = Math.max(20, maxHr - rest);
      function bpm(pct) {
        return method === 'karvonen' ? Math.round(rest + hrr * pct) : Math.round(maxHr * pct);
      }
      var z1 = [bpm(0.50), bpm(0.60)];
      var z2 = [bpm(0.60), bpm(0.70)];
      var z3 = [bpm(0.70), bpm(0.80)];
      var z4 = [bpm(0.80), bpm(0.90)];
      var z5 = [bpm(0.90), maxHr];
      return {
        label: 'Estimated maximum heart rate (' + (method === 'tanaka' ? 'Tanaka' : method === 'karvonen' ? 'Karvonen HRR' : '220 − Age') + ')',
        big: maxHr + ' bpm',
        status: {
          text: 'Zone 2 Aerobic / Fat Burn: ' + z2[0] + '–' + z2[1] + ' bpm',
          tone: 'good'
        },
        segments: [
          { name: 'Zone 1–2 Easy', val: Math.max(1, z2[1] - z1[0]) },
          { name: 'Zone 3 Tempo', val: Math.max(1, z3[1] - z3[0]) },
          { name: 'Zone 4–5 Peak', val: Math.max(1, z5[1] - z4[0]) }
        ],
        rows: [
          ['Zone 1 — Warm-Up (50–60%)', z1[0] + '–' + z1[1] + ' bpm'],
          ['Zone 2 — Fat Burn / Base (60–70%)', z2[0] + '–' + z2[1] + ' bpm'],
          ['Zone 3 — Aerobic / Tempo (70–80%)', z3[0] + '–' + z3[1] + ' bpm'],
          ['Zone 4 — Threshold (80–90%)', z4[0] + '–' + z4[1] + ' bpm'],
          ['Zone 5 — VO₂ Max Peak (90–100%)', z5[0] + '–' + z5[1] + ' bpm']
        ],
        note: method === 'karvonen' ? ('Heart Rate Reserve (HRR) = ' + maxHr + ' − ' + rest + ' = ' + hrr + ' bpm.') : ('Switch to Karvonen (HRR) to factor in your ' + rest + ' bpm resting heart rate.'),
        guidance: {
          title: 'Cardio training tip',
          tone: 'info',
          items: [
            'Spend the bulk of weekly endurance volume in Zone 2 — a steady pace where you can still speak short sentences.',
            'Measure resting heart rate calmly upon waking for the sharpest Karvonen target zones.'
          ],
          disclaimer: 'General wellness estimate only — not medical advice. Real Max HR can vary ±10–12 bpm by genetics, heat, caffeine, or medications. Consult a physician before vigorous exercise.'
        }
      };
    },

    'lean-body': function () {
      var m = getHealthMetrics();
      var sex = strVal('f-sex') || 'm';
      var w = m.kg;
      var h = m.cm;
      var boer, james, hume;
      if (sex === 'f') {
        boer = 0.252 * w + 0.473 * h - 48.3;
        james = 1.07 * w - 148 * Math.pow(w / h, 2);
        hume = 0.29569 * w + 0.41813 * h - 43.2933;
      } else {
        boer = 0.407 * w + 0.267 * h - 19.2;
        james = 1.1 * w - 128 * Math.pow(w / h, 2);
        hume = 0.32810 * w + 0.33929 * h - 29.5336;
      }
      boer = Math.max(10, Math.min(w, boer));
      james = Math.max(10, Math.min(w, james));
      hume = Math.max(10, Math.min(w, hume));
      var avg = (boer + james + hume) / 3;
      var fat = Math.max(0, w - avg);
      var lbmPct = w > 0 ? (avg / w) * 100 : 0;
      var fatPct = 100 - lbmPct;
      var unit = m.isImp ? 'lb' : 'kg';
      var conv = function (kgVal) { return m.isImp ? kgVal * 2.20462262 : kgVal; };
      return {
        label: 'Estimated lean body mass (3-formula avg)',
        big: fmtNum(conv(avg), 1) + ' ' + unit,
        status: {
          text: fmtNum(lbmPct, 1) + '% lean · ' + fmtNum(fatPct, 1) + '% est. fat (' + fmtNum(conv(fat), 1) + ' ' + unit + ')',
          tone: 'good'
        },
        segments: [
          { name: 'Lean body mass', val: Math.max(0.1, avg) },
          { name: 'Estimated fat mass', val: Math.max(0.1, fat) }
        ],
        rows: [
          ['Boer formula (1984)', fmtNum(conv(boer), 1) + ' ' + unit + ' (' + fmtNum((boer / w) * 100, 1) + '%)'],
          ['Hume formula (1966)', fmtNum(conv(hume), 1) + ' ' + unit + ' (' + fmtNum((hume / w) * 100, 1) + '%)'],
          ['James formula (1976)', fmtNum(conv(james), 1) + ' ' + unit + ' (' + fmtNum((james / w) * 100, 1) + '%)'],
          ['Estimated body fat mass', fmtNum(conv(fat), 1) + ' ' + unit + ' (' + fmtNum(fatPct, 1) + '%)'],
          ['Daily protein guide (1.6 g/kg LBM)', fmtNum(avg * 1.6, 0) + ' g/day']
        ],
        note: 'Inputs: ' + (sex === 'f' ? 'Female' : 'Male') + ' · ' + fmtNum(conv(w), 1) + ' ' + unit + ' · ' + (m.isImp ? (strVal('f-ft') + ' ft ' + strVal('f-in') + ' in') : (fmtNum(h, 0) + ' cm')) + '.',
        guidance: {
          title: 'Body composition reading tip',
          tone: 'info',
          items: [
            'Lean body mass represents muscle, bone, organs, skin, and water combined — everything except stored fat.',
            'Comparing Boer, Hume, and James together helps spot outliers on larger or very athletic frames.'
          ],
          disclaimer: 'Estimate only — not medical advice. Height/weight equations rely on population averages and cannot directly scan muscle vs. fat; verify with a DEXA scan or clinician if needed.'
        }
      };
    },

    'gpa-to-pct': function () {
      var mode = strVal('f-gp-mode') || 'gpa-to-pct';
      var raw = Math.max(0, val('f-gp-score'));
      var scale = parseFloat(strVal('f-gp-scale') || '4');
      var formula = strVal('f-gp-formula') || 'linear';
      var pct = 0;
      var gpa = 0;
      var formulaLabel = 'Standard Linear';
      if (mode === 'pct-to-gpa') {
        pct = Math.min(100, raw);
        if (formula === 'cbse95' && scale === 10) {
          gpa = pct / 9.5;
          formulaLabel = 'CBSE 10-Point (÷ 9.5)';
        } else if (formula === 'vtu' && scale === 10) {
          gpa = (pct / 10) + 0.75;
          formulaLabel = 'VTU Reverse (% ÷ 10 + 0.75)';
        } else {
          gpa = (pct / 100) * scale;
          formulaLabel = 'Standard Linear (% ÷ 100 × ' + scale + ')';
        }
        gpa = Math.max(0, Math.min(scale, gpa));
      } else {
        gpa = Math.min(scale, raw);
        if (formula === 'cbse95' && scale === 10) {
          pct = gpa * 9.5;
          formulaLabel = 'CBSE 10-Point (× 9.5)';
        } else if (formula === 'vtu' && scale === 10) {
          pct = (gpa - 0.75) * 10;
          formulaLabel = 'VTU ((CGPA − 0.75) × 10)';
        } else {
          pct = (gpa / scale) * 100;
          formulaLabel = 'Standard Linear (GPA ÷ ' + scale + ' × 100)';
        }
        pct = Math.max(0, Math.min(100, pct));
      }
      var band = pct >= 90 ? 'Distinction / Summa / A+' : pct >= 80 ? 'First Class / A' : pct >= 70 ? 'First Division / B+' : pct >= 60 ? 'Second Class / B' : pct >= 50 ? 'Pass / C' : 'Below Typical Pass';
      var linPct = (gpa / scale) * 100;
      return {
        label: mode === 'pct-to-gpa' ? ('Equivalent GPA on ' + scale.toFixed(1) + ' scale') : 'Estimated equivalent percentage',
        big: mode === 'pct-to-gpa' ? (fmtNum(gpa, 2) + ' / ' + scale.toFixed(1)) : (fmtNum(pct, 1) + '%'),
        status: {
          text: band + ' · ' + formulaLabel,
          tone: pct >= 70 ? 'good' : pct >= 50 ? 'info' : 'warn'
        },
        segments: [
          { name: 'Converted score', val: Math.max(0.01, pct) },
          { name: 'Remaining to 100%', val: Math.max(0, 100 - pct) }
        ],
        rows: [
          ['Input score', mode === 'pct-to-gpa' ? (fmtNum(pct, 1) + '%') : (fmtNum(gpa, 2) + ' / ' + scale.toFixed(1))],
          ['Formula applied', formulaLabel],
          ['Standard linear equivalent', fmtNum(linPct, 1) + '% (' + fmtNum((pct / 100) * 4, 2) + ' / 4.0)'],
          ['Typical academic band', band]
        ],
        note: scale === 10 ? 'Select CBSE ×9.5 or VTU above when converting 10.0 Indian university transcripts.' : 'CBSE ×9.5 and VTU apply specifically to the 10.0 scale; Linear is used for 4.0 and 5.0 scales.',
        guidance: {
          title: 'Transcript conversion tip',
          tone: 'info',
          items: [
            'Many universities publish an official conversion rule on the back of the printed transcript.',
            'Comparing Linear vs. CBSE/VTU estimates helps prepare self-reported applications clearly.'
          ],
          disclaimer: 'Reference estimate only: Universities, credential evaluators, and employers apply unique official conversion tables and rounding policies — results are not guaranteed.'
        }
      };
    },

    'simple-interest': function () {
      var p = Math.max(0, val('f-si-p'));
      var r = Math.max(0, val('f-si-r'));
      var tRaw = Math.max(0, val('f-si-t'));
      var unit = strVal('f-si-unit') || 'years';
      var yrs = unit === 'months' ? (tRaw / 12) : unit === 'days' ? (tRaw / 365) : tRaw;
      var interest = p * (r / 100) * yrs;
      var total = p + interest;
      var monthlyAvg = yrs > 0 ? interest / (yrs * 12) : 0;
      return {
        label: 'Total maturity amount (Principal + Interest)',
        big: fmtCur2(total),
        status: {
          text: 'Simple interest: ' + fmtCur2(interest) + ' over ' + fmtNum(tRaw, tRaw % 1 === 0 ? 0 : 1) + ' ' + unit,
          tone: interest > 0 ? 'good' : 'info'
        },
        segments: [
          { name: 'Principal', val: Math.max(0.01, p) },
          { name: 'Simple interest', val: Math.max(0, interest) }
        ],
        rows: [
          ['Principal amount', fmtCur2(p)],
          ['Simple interest earned / owed', fmtCur2(interest)],
          ['Equivalent years', fmtNum(yrs, 2) + ' yrs'],
          ['Average monthly interest', fmtCur2(monthlyAvg) + '/mo']
        ],
        note: 'Formula: P × R × T ÷ 100 (' + (unit === 'days' ? '365-day' : unit === 'months' ? '12-month' : 'annual') + ' basis).',
        guidance: {
          title: 'Simple interest check',
          tone: 'info',
          items: [
            'Simple interest never compounds—use Compound Interest Calculator to compare multi-year growth.',
            'Check whether your bank uses a 365-day or 360-day year divisor on daily interest agreements.'
          ],
          disclaimer: 'Estimate only: Excludes taxes, fees, inflation, and compounding terms. Interest projections are not guaranteed.'
        }
      };
    },

    'take-home': function () {
      var period = strVal('f-th-period') || 'monthly';
      var grossIn = Math.max(0, val('f-th-gross'));
      var taxPct = Math.max(0, Math.min(80, val('f-th-tax')));
      var socPct = Math.max(0, Math.min(50, val('f-th-soc')));
      var fixed = Math.max(0, val('f-th-fixed'));
      var allow = Math.max(0, val('f-th-allow'));
      var taxAmt = grossIn * (taxPct / 100);
      var socAmt = grossIn * (socPct / 100);
      var totalDed = taxAmt + socAmt + fixed;
      var netIn = Math.max(0, grossIn - totalDed + allow);
      var monthlyNet = period === 'annual' ? (netIn / 12) : netIn;
      var annualNet = monthlyNet * 12;
      var effDedPct = grossIn > 0 ? (totalDed / grossIn) * 100 : 0;
      return {
        label: 'Estimated net take-home pay (' + (period === 'annual' ? 'annual' : 'monthly') + ')',
        big: fmtCur2(netIn),
        status: {
          text: 'Total deductions: ' + fmtCur2(totalDed) + ' (' + fmtNum(effDedPct, 1) + '% of gross)',
          tone: 'good'
        },
        segments: [
          { name: 'Net take-home', val: Math.max(0.01, netIn) },
          { name: 'Income tax', val: Math.max(0, taxAmt) },
          { name: 'Social & fixed', val: Math.max(0, socAmt + fixed) }
        ],
        rows: [
          ['Monthly net paycheck', fmtCur2(monthlyNet)],
          ['Bi-weekly net (÷ 26)', fmtCur2(annualNet / 26)],
          ['Weekly net (÷ 52)', fmtCur2(annualNet / 52)],
          ['Annual net income', fmtCur(annualNet)],
          ['Income tax (' + fmtNum(taxPct, 1) + '%)', fmtCur2(taxAmt)]
        ],
        note: 'Add non-taxable housing or transport stipends separately in Tax-Free Allowances.',
        guidance: {
          title: 'Paycheck planning tip',
          tone: 'info',
          items: [
            'Enter your effective (average) income tax rate rather than your top marginal tax bracket.',
            'Review exact statutory social-insurance ceilings with your employer HR or local payroll guide.'
          ],
          disclaimer: 'Estimate only — not tax advice. Actual net pay depends on progressive brackets, filing status, local surcharges, and employer benefits and is not guaranteed.'
        }
      };
    },

    'depreciation': function () {
      var price = Math.max(1, val('f-cd-price'));
      var rate = Math.max(0, Math.min(60, val('f-cd-rate')));
      var yrs = Math.max(1, Math.min(20, Math.round(val('f-cd-yrs') || 5)));
      var extra1 = Math.max(0, Math.min(40, val('f-cd-first')));
      var cur = price;
      var y1Val = price;
      var y3Val = price;
      for (var y = 1; y <= yrs; y++) {
        var yrDrop = y === 1 ? Math.min(80, rate + extra1) : rate;
        cur = cur * (1 - yrDrop / 100);
        if (y === 1) y1Val = cur;
        if (y === 3) y3Val = cur;
      }
      var lost = Math.max(0, price - cur);
      var keptPct = (cur / price) * 100;
      var perMonth = lost / (yrs * 12);
      var rows = [
        ['Total value lost (' + yrs + ' yrs)', fmtCur(lost) + ' (' + fmtNum(100 - keptPct, 1) + '%)'],
        ['Avg. monthly depreciation', fmtCur2(perMonth) + '/mo'],
        ['Estimated value after Year 1', fmtCur(y1Val)]
      ];
      if (yrs >= 3) rows.push(['Estimated value after Year 3', fmtCur(y3Val)]);
      rows.push(['Retained resale share', fmtNum(keptPct, 1) + '% of purchase price']);
      return {
        label: 'Projected resale value after ' + yrs + (yrs === 1 ? ' year' : ' years'),
        big: fmtCur(cur),
        status: {
          text: 'Est. value lost: ' + fmtCur(lost) + ' · ~' + fmtCur2(perMonth) + '/mo',
          tone: 'info'
        },
        segments: [
          { name: 'Resale value kept', val: Math.max(0.01, cur) },
          { name: 'Depreciation loss', val: Math.max(0, lost) }
        ],
        rows: rows,
        note: 'Declining-balance model with ' + fmtNum(rate, 1) + '% annual drop' + (extra1 > 0 ? (' + ' + fmtNum(extra1, 1) + '% first-year drop.') : '.'),
        guidance: {
          title: 'Resale value planning note',
          tone: 'info',
          items: [
            'Most new vehicles absorb their steepest drop during the first 1–3 years of ownership.',
            'Set First-Year Extra Drop to 0% when modeling a used car purchase.'
          ],
          disclaimer: 'Projection only: Real resale prices vary widely with mileage, condition, trim, accident history, and local market demand and are not guaranteed.'
        }
      };
    },

    'calorie-burn': function () {
      var met = Math.max(1, parseFloat(strVal('f-cb-act') || '6'));
      var mins = Math.max(1, val('f-cb-min') || 30);
      var wRaw = Math.max(20, val('f-cb-wgt') || 70);
      var unit = strVal('f-cb-unit') || 'kg';
      var kg = unit === 'lb' ? (wRaw * 0.45359237) : wRaw;
      var kcal = (met * 3.5 * kg / 200) * mins;
      var netKcal = Math.max(0, ((met - 1) * 3.5 * kg / 200) * mins);
      var perMin = kcal / mins;
      var fatGrams = (kcal / 7700) * 1000;
      return {
        label: 'Estimated total calories burned',
        big: fmtNum(kcal, 0) + ' kcal',
        status: {
          text: fmtNum(perMin, 1) + ' kcal/min · Active net above rest: ' + fmtNum(netKcal, 0) + ' kcal',
          tone: 'good'
        },
        segments: [
          { name: 'Active exercise burn', val: Math.max(0.1, netKcal) },
          { name: 'Resting baseline', val: Math.max(0.1, kcal - netKcal) }
        ],
        rows: [
          ['Activity intensity (MET)', fmtNum(met, 1) + ' METs'],
          ['Duration & body weight', fmtNum(mins, 0) + ' min · ' + fmtNum(wRaw, 1) + ' ' + unit],
          ['Active net burn (excl. rest)', fmtNum(netKcal, 0) + ' kcal'],
          ['Approx. energy equivalent', fmtNum(fatGrams, 0) + ' g body fat eq.']
        ],
        note: 'Calculated with the standard MET equation: (MET × 3.5 × weight_kg ÷ 200) × minutes.',
        guidance: {
          title: 'Workout estimate note',
          tone: 'info',
          items: [
            'Total calories include your resting baseline; Active Net Burn shows the extra energy above sitting quietly.',
            'Pair weekly workouts with our BMR/TDEE Calculator for sustainable nutrition planning.'
          ],
          disclaimer: 'Wellness estimate only — not medical advice. Real calorie burn varies ±15%–25% with pace, terrain, fitness efficiency, and heat and is not guaranteed.'
        }
      };
    }
  };

  // Safe recursive-descent math expression parser (ZERO eval / new Function)
  function evalMathSafe(expr, angleMode, ansVal) {
    var s = expr.replace(/\s+/g, '')
      .replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi')
      .replace(/ANS/gi, '(' + String(ansVal || 0) + ')');
    var tokens = [];
    var i = 0;
    while (i < s.length) {
      var ch = s[i];
      if (/[0-9.]/.test(ch)) {
        var num = '';
        while (i < s.length && /[0-9.]/.test(s[i])) num += s[i++];
        if (!/^\d*\.?\d+$/.test(num)) return NaN;
        tokens.push({ t: 'num', v: parseFloat(num) });
      } else if (/[a-zA-Z]/.test(ch)) {
        var id = '';
        while (i < s.length && /[a-zA-Z]/.test(s[i])) id += s[i++];
        id = id.toLowerCase();
        if (id === 'pi') tokens.push({ t: 'num', v: Math.PI });
        else if (id === 'e') tokens.push({ t: 'num', v: Math.E });
        else tokens.push({ t: 'fn', v: id });
      } else if ('+-*/^()%'.indexOf(ch) > -1) {
        tokens.push({ t: 'op', v: ch });
        i++;
      } else {
        return NaN;
      }
    }
    var pos = 0;
    function peek() { return tokens[pos]; }
    function eat() { return tokens[pos++]; }
    function parseExpr() {
      var left = parseTerm();
      while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
        var op = eat().v;
        var right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    }
    function parseTerm() {
      var left = parsePower();
      while (peek() && peek().t === 'op' && (peek().v === '*' || peek().v === '/')) {
        var op = eat().v;
        var right = parsePower();
        left = op === '*' ? left * right : left / right;
      }
      return left;
    }
    function parsePower() {
      var left = parseUnary();
      if (peek() && peek().t === 'op' && peek().v === '^') {
        eat();
        var right = parsePower();
        return Math.pow(left, right);
      }
      return left;
    }
    function parseUnary() {
      if (peek() && peek().t === 'op' && peek().v === '-') { eat(); return -parseUnary(); }
      if (peek() && peek().t === 'op' && peek().v === '+') { eat(); return parseUnary(); }
      return parsePrimary();
    }
    function parsePrimary() {
      var tk = peek();
      if (!tk) return NaN;
      var valOut;
      if (tk.t === 'num') {
        eat();
        valOut = tk.v;
      } else if (tk.t === 'fn') {
        var fn = eat().v;
        if (!peek() || peek().v !== '(') return NaN;
        eat();
        var arg = parseExpr();
        if (!peek() || peek().v !== ')') return NaN;
        eat();
        var rad = angleMode === 'DEG' ? arg * Math.PI / 180 : arg;
        if (fn === 'sin') valOut = Math.sin(rad);
        else if (fn === 'cos') valOut = Math.cos(rad);
        else if (fn === 'tan') valOut = Math.tan(rad);
        else if (fn === 'sqrt') valOut = Math.sqrt(arg);
        else if (fn === 'log') valOut = Math.log10 ? Math.log10(arg) : Math.log(arg) / Math.LN10;
        else if (fn === 'ln') valOut = Math.log(arg);
        else if (fn === 'abs') valOut = Math.abs(arg);
        else return NaN;
      } else if (tk.t === 'op' && tk.v === '(') {
        eat();
        valOut = parseExpr();
        if (!peek() || peek().v !== ')') return NaN;
        eat();
      } else {
        return NaN;
      }
      while (peek() && peek().t === 'op' && peek().v === '%') { eat(); valOut /= 100; }
      return valOut;
    }
    var out = parseExpr();
    if (pos !== tokens.length) return NaN;
    return out;
  }

  var UNIV_UNITS = {
    length: {
      label: 'Length', defFrom: 'm', defTo: 'ft',
      units: { mm: { name: 'Millimeters', f: 0.001 }, cm: { name: 'Centimeters', f: 0.01 }, m: { name: 'Meters', f: 1 }, km: { name: 'Kilometers', f: 1000 }, in: { name: 'Inches', f: 0.0254 }, ft: { name: 'Feet', f: 0.3048 }, yd: { name: 'Yards', f: 0.9144 }, mi: { name: 'Miles', f: 1609.344 } },
      toBase: function (v, u) { return v * this.units[u].f; },
      fromBase: function (b, u) { return b / this.units[u].f; }
    },
    weight: {
      label: 'Weight / Mass', defFrom: 'kg', defTo: 'lb',
      units: { mg: { name: 'Milligrams', f: 0.000001 }, g: { name: 'Grams', f: 0.001 }, kg: { name: 'Kilograms', f: 1 }, t: { name: 'Metric Tonnes', f: 1000 }, oz: { name: 'Ounces', f: 0.028349523125 }, lb: { name: 'Pounds', f: 0.45359237 }, st: { name: 'UK Stones', f: 6.35029318 } },
      toBase: function (v, u) { return v * this.units[u].f; },
      fromBase: function (b, u) { return b / this.units[u].f; }
    },
    temp: {
      label: 'Temperature', defFrom: 'C', defTo: 'F',
      units: { C: { name: 'Celsius (°C)' }, F: { name: 'Fahrenheit (°F)' }, K: { name: 'Kelvin (K)' } },
      toBase: function (v, u) { return u === 'F' ? (v - 32) * 5 / 9 : u === 'K' ? v - 273.15 : v; },
      fromBase: function (c, u) { return u === 'F' ? (c * 9 / 5) + 32 : u === 'K' ? c + 273.15 : c; }
    },
    speed: {
      label: 'Speed', defFrom: 'km/h', defTo: 'mph',
      units: { 'm/s': { name: 'Meters / sec', f: 1 }, 'km/h': { name: 'km / hour', f: 1 / 3.6 }, mph: { name: 'Miles / hour', f: 0.44704 }, kn: { name: 'Knots', f: 0.514444 } },
      toBase: function (v, u) { return v * this.units[u].f; },
      fromBase: function (b, u) { return b / this.units[u].f; }
    }
  };

  function initCalculator() {
    var id = document.body.getAttribute('data-calc');
    if (!id || !ENGINE[id]) return;

    var form = document.getElementById('calc-form');
    if (!form) return;

    // Save defaults for Reset button
    var defaults = {};
    form.querySelectorAll('input, select').forEach(function (el) {
      if (el.id) defaults[el.id] = el.value;
    });

    // Sync paired range sliders cleanly
    form.querySelectorAll('input[data-sync]').forEach(function (slider) {
      var target = document.getElementById(slider.getAttribute('data-sync'));
      if (!target) return;
      slider.addEventListener('input', function () {
        target.value = slider.value;
        run();
      });
      target.addEventListener('input', function () {
        slider.value = target.value;
      });
    });

    // Segmented switches
    form.querySelectorAll('.seg').forEach(function (seg) {
      var hidden = document.getElementById(seg.getAttribute('data-target'));
      seg.querySelectorAll('button').forEach(function (b) {
        b.addEventListener('click', function () {
          seg.querySelectorAll('button').forEach(function (x) { x.classList.remove('active'); });
          b.classList.add('active');
          if (hidden) hidden.value = b.getAttribute('data-v');
          run();
        });
      });
    });

    // Currency picker buttons (From, To, Add/Pin) for universal currency converter
    var fromBtn = document.getElementById('f-from-btn');
    var toBtn = document.getElementById('f-to-btn');
    var addPinBtn = document.getElementById('btn-add-pin');
    if (fromBtn) {
      syncCurrencyButton('f-from', strVal('f-from') || 'USD');
      fromBtn.addEventListener('click', function () {
        if (!currencyPickerAPI) return;
        currencyPickerAPI.open({
          title: 'Select From Currency',
          selected: strVal('f-from') || 'USD',
          trigger: fromBtn,
          onSelect: function (code) {
            var el = document.getElementById('f-from');
            if (el) el.value = code;
            syncCurrencyButton('f-from', code);
            run();
          }
        });
      });
    }
    if (toBtn) {
      syncCurrencyButton('f-to', strVal('f-to') || 'EUR');
      toBtn.addEventListener('click', function () {
        if (!currencyPickerAPI) return;
        currencyPickerAPI.open({
          title: 'Select To Currency',
          selected: strVal('f-to') || 'EUR',
          trigger: toBtn,
          onSelect: function (code) {
            var el = document.getElementById('f-to');
            if (el) el.value = code;
            syncCurrencyButton('f-to', code);
            run();
          }
        });
      });
    }
    if (addPinBtn) {
      renderPinChips();
      addPinBtn.addEventListener('click', function () {
        if (!currencyPickerAPI) return;
        var pins = getPinnedCurrencies();
        var pinnedSet = {};
        pins.forEach(function (c) { pinnedSet[c] = true; });
        currencyPickerAPI.open({
          title: 'Add / Pin Currency',
          pinnedSet: pinnedSet,
          trigger: addPinBtn,
          onSelect: function (code) {
            var list = getPinnedCurrencies();
            if (list.indexOf(code) === -1) {
              list.push(code);
              savePinnedCurrencies(list);
              renderPinChips();
              run();
              showToast('Pinned ' + getCurFlag(code) + ' ' + code);
            } else {
              showToast(code + ' is already pinned');
            }
          }
        });
      });
    }

    var extraHost = document.getElementById('res-extra');
    if (extraHost && id === 'currency') {
      extraHost.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-unpin]') : null;
        if (!btn) return;
        var code = btn.getAttribute('data-unpin');
        var next = getPinnedCurrencies().filter(function (x) { return x !== code; });
        savePinnedCurrencies(next);
        renderPinChips();
        run();
        showToast('Removed ' + code);
      });
    }

    // Currency swap button
    var swap = document.getElementById('btn-swap');
    if (swap) {
      swap.addEventListener('click', function () {
        var f = document.getElementById('f-from'), t = document.getElementById('f-to');
        if (f && t) {
          var tmp = f.value; f.value = t.value; t.value = tmp;
          syncCurrencyButton('f-from', f.value);
          syncCurrencyButton('f-to', t.value);
          run();
        }
      });
    }

    function run() {
      var out = ENGINE[id]();
      renderResult(out);
    }
    window.CP_RECALC = run;

    form.addEventListener('input', run);
    form.addEventListener('change', run);

    var resetBtn = document.getElementById('btn-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        Object.keys(defaults).forEach(function (k) {
          var el = document.getElementById(k);
          if (el) el.value = defaults[k];
        });
        if (fromBtn) syncCurrencyButton('f-from', strVal('f-from') || 'USD');
        if (toBtn) syncCurrencyButton('f-to', strVal('f-to') || 'EUR');
        form.querySelectorAll('.seg').forEach(function (seg) {
          var hidden = document.getElementById(seg.getAttribute('data-target'));
          if (!hidden) return;
          seg.querySelectorAll('button').forEach(function (b) {
            b.classList.toggle('active', b.getAttribute('data-v') === hidden.value);
          });
        });
        run();
        showToast('Inputs reset to default');
      });
    }

    var shareBtn = document.getElementById('btn-share');
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        var txt = window.CP_LAST_SHARE || document.title + ' ' + location.href;
        if (navigator.share) {
          navigator.share({ title: document.title, text: txt, url: location.href })
            .catch(function () {
              copyText(txt).then(function () { showToast('Full Report Copied!'); });
            });
        } else {
          copyText(txt).then(function () { showToast('Full Report Copied!'); })
            .catch(function () { showToast('Unable to copy'); });
        }
      });
    }

    var copyBtn = document.getElementById('btn-copy');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var txt = window.CP_LAST_SHARE || document.title + ' ' + location.href;
        copyText(txt).then(function () { showToast('Summary Copied to Clipboard!'); })
          .catch(function () { showToast('Unable to copy'); });
      });
    }

    // Dynamic GPA Course Rows
    var gpaList = document.getElementById('gpa-list');
    var gpaAdd = document.getElementById('gpa-add-btn');
    var GRADES = [['4.0', 'A (4.0)'], ['3.7', 'A− (3.7)'], ['3.3', 'B+ (3.3)'], ['3.0', 'B (3.0)'], ['2.7', 'B− (2.7)'], ['2.3', 'C+ (2.3)'], ['2.0', 'C (2.0)'], ['1.7', 'C− (1.7)'], ['1.0', 'D (1.0)'], ['0.0', 'F (0.0)']];
    function addGpaRow(crVal, grVal) {
      if (!gpaList) return;
      var row = document.createElement('div');
      row.className = 'gpa-row';
      var crIn = document.createElement('input');
      crIn.type = 'number'; crIn.className = 'gpa-cr'; crIn.min = '0'; crIn.max = '12'; crIn.step = '0.5'; crIn.value = crVal || '3'; crIn.setAttribute('aria-label', 'Course credits');
      var grSel = document.createElement('select');
      grSel.className = 'gpa-gr'; grSel.setAttribute('aria-label', 'Course grade');
      GRADES.forEach(function (g) {
        var o = document.createElement('option'); o.value = g[0]; o.textContent = g[1];
        if (g[0] === (grVal || '4.0')) o.selected = true;
        grSel.appendChild(o);
      });
      var rm = document.createElement('button');
      rm.type = 'button'; rm.className = 'gpa-rm-btn'; rm.setAttribute('aria-label', 'Remove course'); rm.textContent = '×';
      rm.addEventListener('click', function () {
        if (gpaList.children.length > 1) { row.remove(); run(); }
      });
      row.appendChild(crIn); row.appendChild(grSel); row.appendChild(rm);
      gpaList.appendChild(row);
    }
    if (gpaList) {
      addGpaRow('4', '4.0'); addGpaRow('3', '3.7'); addGpaRow('3', '3.3'); addGpaRow('4', '3.0');
      if (gpaAdd) gpaAdd.addEventListener('click', function () { addGpaRow('3', '3.7'); run(); });
    }

    // Desmos-style Scientific Keypad
    var sciGrid = document.getElementById('sci-grid');
    var exprIn = document.getElementById('f-expr');
    if (sciGrid && exprIn) {
      sciGrid.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('button') : null;
        if (!b) return;
        var ins = b.getAttribute('data-ins');
        var act = b.getAttribute('data-act');
        if (ins !== null) {
          var s = exprIn.selectionStart != null ? exprIn.selectionStart : exprIn.value.length;
          var en = exprIn.selectionEnd != null ? exprIn.selectionEnd : exprIn.value.length;
          exprIn.value = exprIn.value.slice(0, s) + ins + exprIn.value.slice(en);
          run();
        } else if (act === 'del') {
          exprIn.value = exprIn.value.slice(0, -1);
          run();
        } else if (act === 'ac') {
          exprIn.value = '';
          run();
        } else if (act === 'ans') {
          exprIn.value += 'ANS';
          run();
        } else if (act === 'eq') {
          var valR = evalMathSafe(exprIn.value.trim(), strVal('f-angle') || 'DEG', window.CP_SCI_ANS || 0);
          if (isFinite(valR)) {
            window.CP_SCI_ANS = valR;
            showToast('Saved ANS = ' + Number(valR.toPrecision(8)));
          }
          run();
        }
      });
    }

    // Universal Unit Converter category dropdown sync
    var uFromSel = document.getElementById('f-ufrom');
    var uToSel = document.getElementById('f-uto');
    var uCatSeg = document.getElementById('u-cat-seg');
    function fillUnitSelects(cat) {
      if (!uFromSel || !uToSel) return;
      var defs = UNIV_UNITS[cat] || UNIV_UNITS.length;
      uFromSel.innerHTML = ''; uToSel.innerHTML = '';
      Object.keys(defs.units).forEach(function (k) {
        var o1 = document.createElement('option'); o1.value = k; o1.textContent = defs.units[k].name + ' (' + k + ')';
        var o2 = o1.cloneNode(true);
        if (k === defs.defFrom) o1.selected = true;
        if (k === defs.defTo) o2.selected = true;
        uFromSel.appendChild(o1); uToSel.appendChild(o2);
      });
    }
    if (uFromSel && uToSel) {
      fillUnitSelects(strVal('f-ucat') || 'length');
      if (uCatSeg) {
        uCatSeg.addEventListener('click', function () {
          setTimeout(function () { fillUnitSelects(strVal('f-ucat') || 'length'); run(); }, 0);
        });
      }
    }

    // Aspect Ratio quick preset pills
    var arPills = document.getElementById('ar-pills');
    if (arPills) {
      arPills.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('button[data-w]') : null;
        if (!btn) return;
        var w = btn.getAttribute('data-w'), h = btn.getAttribute('data-h');
        var ow = document.getElementById('f-ow'), oh = document.getElementById('f-oh'), nw = document.getElementById('f-nw'), snw = document.getElementById('s-f-nw');
        if (ow) ow.value = w;
        if (oh) oh.value = h;
        if (nw) nw.value = w;
        if (snw) snw.value = w;
        run();
      });
    }

    // Seamless Metric <-> Imperial toggle for Health calculators + female hip field toggle on Body Fat
    if (id === 'bmi' || id === 'tdee' || id === 'bodyfat' || id === 'ideal-weight' || id === 'macro' || id === 'lean-body') {
      initHealthUnitToggle(id, form, defaults, run);
    }

    // Ovulation calculator default to Today + quick Today reset pill
    if (id === 'ovulation') {
      var lmpEl = document.getElementById('f-lmp');
      var lmpBtn = document.getElementById('btn-lmp-today');
      if (lmpEl && !lmpEl.value) {
        lmpEl.value = addLocalDays(todayLocalISO(), -14);
        defaults['f-lmp'] = lmpEl.value;
      }
      if (lmpBtn && lmpEl) {
        lmpBtn.addEventListener('click', function () {
          lmpEl.value = todayLocalISO();
          run();
        });
      }
    }

    // DST-safe local date helpers & two-way sync for Business Days / Date Duration calculators
    if (id === 'business-days' || id === 'date-diff') {
      initDateDurationSync(id, form, defaults, run);
    }

    // Auto-sync Country Labor Law <-> Top Header Country & Currency on End-of-Service calculator
    if (id === 'severance') {
      initSeveranceLawSync(run);
    }

    syncCurrencyAffixes();
    run();
    if (id === 'currency' || id === 'gold') loadLiveRates(run);
    if (id === 'gold') loadLiveMetals(run);
  }

  function initSeveranceLawSync(run) {
    var lawSel = document.getElementById('f-law');
    var grpSep = document.getElementById('grp-sep');
    var grpCustom = document.getElementById('grp-custom-law');
    var lblSalary = document.getElementById('lbl-salary');
    var ruleHint = document.getElementById('law-rule-hint');
    var wkEl = document.getElementById('f-weeks');
    var capEl = document.getElementById('f-cap');
    if (!lawSel) return;

    var SUPPORTED = {
      SA: 'SAR', AE: 'AED', QA: 'QAR', KW: 'KWD', BH: 'BHD', OM: 'OMR',
      US: 'USD', CA: 'CAD',
      GB: 'GBP', DE: 'EUR', FR: 'EUR', NL: 'EUR', ES: 'EUR', IT: 'EUR', IE: 'EUR', CH: 'CHF', EU: 'EUR',
      IN: 'INR', PK: 'PKR', AU: 'AUD', PH: 'PHP'
    };
    var OTHER_EU = {
      AT:1, BE:1, PT:1, SE:1, DK:1, FI:1, PL:1, CZ:1, GR:1, RO:1, HU:1, NO:1, SK:1, BG:1, HR:1, LT:1, LV:1, EE:1, SI:1, CY:1, MT:1, LU:1
    };
    var CUSTOM_DEFAULTS = {
      US: [2, 12],
      CA: [1, 26],
      CH: [2, 12],
      EU: [2, 24],
      GLOBAL: [2, 24]
    };
    var LABELS = {
      SA: ['Monthly Basic / Actual Salary', 'Auto-matched: Saudi Art. 84/85 (0.5 mo first 5 yrs, 1 mo after).'],
      AE: ['Monthly Basic Salary', 'Auto-matched: UAE Law No. 33 (21d/yr first 5 yrs, 30d/yr after, 24-mo cap).'],
      QA: ['Monthly Basic Salary', 'Auto-matched: Qatar Law No. 14, Art. 54 (min 3 wks/yr after 1 yr).'],
      KW: ['Monthly Total Salary', 'Auto-matched: Kuwait Law No. 6 (15/26 mo first 5 yrs, 1 mo/yr after, 18-mo cap).'],
      BH: ['Monthly Basic Salary', 'Auto-matched: Bahrain Law No. 36 (0.5 mo/yr first 3 yrs, 1 mo/yr after).'],
      OM: ['Monthly Basic Salary', 'Auto-matched: Oman RD 53/2023 (1 full month/yr of service).'],
      US: ['Gross Monthly Salary', 'US guide (no federal mandate) — edit typical Weeks/Yr & Cap below.'],
      CA: ['Gross Monthly Salary', 'Canada ESA / common-law guide — edit Weeks/Yr & Cap below.'],
      GB: ['Gross Monthly Salary', 'Auto-matched: UK ERA 1996 §162 (1 wk/yr standard, 20-yr cap, £751/wk 2026 cap).'],
      DE: ['Gross Monthly Salary', 'Auto-matched: Germany KSchG §1a guide (0.5 mo/yr).'],
      FR: ['Gross Monthly Salary', 'Auto-matched: France Art. L1234-9/R1234-2 (¼ mo ≤10y, ⅓ mo >10y).'],
      NL: ['Gross Monthly Salary (incl. 8%)', 'Auto-matched: Netherlands Art. 7:673 (⅓ mo/yr from Day 1).'],
      ES: ['Gross Monthly Salary (incl. pagas)', 'Auto-matched: Spain Art. 53 objective dismissal (20 d/yr, 12-mo cap).'],
      IT: ['Gross Monthly Salary', 'Auto-matched: Italy Art. 2120 TFR (~1/13.5 annual pay/yr).'],
      IE: ['Gross Monthly Salary', 'Auto-matched: Ireland Redundancy Acts (2 wks/yr + 1 bonus wk, €600/wk cap).'],
      CH: ['Gross Monthly Salary', 'Switzerland guide — mandatory OR Art. 339b only applies age 50+ & 20+ yrs.'],
      EU: ['Gross Monthly Salary', 'Other EU country — no single EU law; adjust Weeks/Yr & Cap below.'],
      IN: ['Last Drawn Salary (Basic + DA)', 'Auto-matched: India Gratuity Act 1972 (15/26 × yrs, 5-yr min, ₹20L cap).'],
      PK: ['Last Drawn Monthly Wage', 'Auto-matched: Pakistan Standing Orders Ord. 1968 (30 d/yr).'],
      AU: ['Gross Monthly Salary (excl. super)', 'Auto-matched: Australia Fair Work NES §119 table (4–16 wks).'],
      PH: ['Gross Monthly Salary', 'Auto-matched: Philippines Labor Code Art. 298 (1 mo/yr).'],
      GLOBAL: ['Gross Monthly Salary', 'Custom severance mode — adjust weeks/year and cap below.']
    };

    function applyLawUI(code, seedCustom) {
      if (grpSep) grpSep.hidden = !(code === 'SA' || code === 'KW');
      var isCustom = !!CUSTOM_DEFAULTS[code];
      if (grpCustom) grpCustom.hidden = !isCustom;
      if (isCustom && seedCustom) {
        if (wkEl) wkEl.value = String(CUSTOM_DEFAULTS[code][0]);
        if (capEl) capEl.value = String(CUSTOM_DEFAULTS[code][1]);
      }
      var meta = LABELS[code] || LABELS.GLOBAL;
      if (lblSalary) lblSalary.textContent = meta[0];
      if (ruleHint) ruleHint.textContent = meta[1];
    }

    function syncFromHeaderCountry(co, seedCustom) {
      var iso = (co && co.iso) ? co.iso : getCountry().iso;
      var law = SUPPORTED[iso] ? iso : (OTHER_EU[iso] ? 'EU' : 'GLOBAL');
      lawSel.value = law;
      applyLawUI(law, seedCustom);
    }

    // Initial sync with whatever country is currently selected in header
    syncFromHeaderCountry(getCountry(), true);

    // When user changes the header country picker, auto-switch the labor law too
    window.CP_ON_COUNTRY_CHANGE = function (co) {
      syncFromHeaderCountry(co, true);
    };

    // Keep Reset button synced cleanly with active header country
    var resetBtn = document.getElementById('btn-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        setTimeout(function () { syncFromHeaderCountry(getCountry(), true); run(); }, 0);
      });
    }

    // When user switches Country Labor Law dropdown directly, auto-switch header country & currency too
    lawSel.addEventListener('change', function () {
      var code = lawSel.value;
      applyLawUI(code, true);
      if (SUPPORTED[code]) {
        var cur = SUPPORTED[code];
        lsSet('cp_cur', cur);
        lsSet('cp_cur_sym', getCurSym(cur));
        if (COUNTRY_MAP[code]) {
          lsSet('cp_country', code);
          syncCountryButton();
        }
        syncCurrencyAffixes();
        showToast(getCountry().flag + ' ' + (COUNTRY_MAP[code] ? COUNTRY_MAP[code].name : code) + ' (' + cur + ') law applied');
      }
      run();
    });
  }

  function initHealthUnitToggle(id, form, defaults, run) {
    var sysInput = document.getElementById('f-unitsys');
    var unitSeg = document.getElementById('health-unit-seg');
    var grpCm = document.getElementById('grp-cm');
    var grpFtIn = document.getElementById('grp-ftin');
    var cmEl = document.getElementById('f-cm');
    var cmSlider = document.getElementById('s-f-cm');
    var ftEl = document.getElementById('f-ft');
    var inEl = document.getElementById('f-in');
    var kgEl = document.getElementById('f-kg');
    var kgSlider = document.getElementById('s-f-kg');
    var wgtLbl = document.getElementById('u-wgt-lbl');
    var lenLbls = form.querySelectorAll('[data-len-lbl]');
    var hipGrp = document.getElementById('grp-hip');
    var sexInput = document.getElementById('f-sex');
    var lastSys = (sysInput && sysInput.value) || 'metric';

    function syncHip() {
      if (!hipGrp || !sexInput) return;
      hipGrp.hidden = sexInput.value !== 'f';
    }
    syncHip();
    var sexSeg = form.querySelector('.seg[data-target="f-sex"]');
    if (sexSeg && hipGrp) {
      sexSeg.addEventListener('click', function () { setTimeout(syncHip, 0); });
    }

    function applyUnits(nextSys, convertValues) {
      var isImp = nextSys === 'imperial';
      if (grpCm) grpCm.hidden = isImp;
      if (grpFtIn) grpFtIn.hidden = !isImp;
      if (wgtLbl) wgtLbl.textContent = isImp ? 'lb' : 'kg';
      lenLbls.forEach(function (el) { el.textContent = isImp ? 'in' : 'cm'; });

      if (convertValues && nextSys !== lastSys) {
        if (isImp) {
          // metric -> imperial
          if (cmEl && ftEl && inEl) {
            var totalIn = (parseFloat(cmEl.value) || 170) / 2.54;
            var ft = Math.floor(totalIn / 12);
            var inc = Math.round((totalIn % 12) * 2) / 2;
            if (inc >= 12) { ft++; inc = 0; }
            ftEl.value = String(ft);
            inEl.value = String(inc);
          }
          if (kgEl) {
            var lbVal = Math.round((parseFloat(kgEl.value) || 70) * 2.20462);
            kgEl.value = String(lbVal);
            if (kgSlider) { kgSlider.min = '66'; kgSlider.max = '360'; kgSlider.value = String(lbVal); }
          }
          ['f-waist', 'f-neck', 'f-hip'].forEach(function (fid) {
            var el = document.getElementById(fid);
            if (el) el.value = String(Math.round(((parseFloat(el.value) || 0) / 2.54) * 10) / 10);
          });
        } else {
          // imperial -> metric
          if (cmEl && ftEl && inEl) {
            var cVal = Math.round(((parseFloat(ftEl.value) || 5) * 12 + (parseFloat(inEl.value) || 8)) * 2.54);
            cmEl.value = String(cVal);
            if (cmSlider) cmSlider.value = String(cVal);
          }
          if (kgEl) {
            var kVal = Math.round((parseFloat(kgEl.value) || 154) * 0.45359237);
            kgEl.value = String(kVal);
            if (kgSlider) { kgSlider.min = '30'; kgSlider.max = '160'; kgSlider.value = String(kVal); }
          }
          ['f-waist', 'f-neck', 'f-hip'].forEach(function (fid) {
            var el = document.getElementById(fid);
            if (el) el.value = String(Math.round(((parseFloat(el.value) || 0) * 2.54) * 10) / 10);
          });
        }
      }
      lastSys = nextSys;
    }

    if (unitSeg && sysInput) {
      unitSeg.addEventListener('click', function () {
        setTimeout(function () {
          applyUnits(sysInput.value || 'metric', true);
          run();
        }, 0);
      });
    }
    var resetBtn = document.getElementById('btn-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        setTimeout(function () {
          lastSys = 'metric';
          if (kgSlider) { kgSlider.min = '30'; kgSlider.max = '160'; }
          applyUnits(sysInput ? (sysInput.value || 'metric') : 'metric', false);
          syncHip();
          run();
        }, 0);
      });
    }
  }

  function todayLocalISO() {
    var d = new Date();
    return formatLocalISO(d);
  }
  function formatLocalISO(d) {
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }
  function parseLocalDate(iso) {
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
    var p = iso.split('-');
    var d = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
    return isNaN(d.getTime()) ? null : d;
  }
  function addLocalDays(iso, delta) {
    var d = parseLocalDate(iso);
    if (!d) return '';
    d.setDate(d.getDate() + delta);
    return formatLocalISO(d);
  }
  function diffLocalDays(aIso, bIso) {
    var a = parseLocalDate(aIso);
    var b = parseLocalDate(bIso);
    if (!a || !b) return 0;
    var utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    var utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((utcB - utcA) / 86400000);
  }

  function initDateDurationSync(id, form, defaults, run) {
    var startEl = document.getElementById('f-start');
    var endEl = document.getElementById('f-end');
    var daysEl = document.getElementById('f-total-days');
    var inclEl = document.getElementById('f-incl');
    var todayBtn = document.getElementById('btn-today');
    var pillsWrap = document.getElementById('day-pills');
    if (!startEl || !endEl || !daysEl) return;

    var syncing = false;
    function isIncl() { return !inclEl || inclEl.value !== '0'; }
    function syncPills(daysVal) {
      if (!pillsWrap) return;
      pillsWrap.querySelectorAll('.day-pill').forEach(function (btn) {
        btn.classList.toggle('active', parseInt(btn.getAttribute('data-days'), 10) === daysVal);
      });
    }
    function endFromTotalDays(startIso, rawDays) {
      var n = Math.max(isIncl() ? 1 : 0, Math.round(rawDays));
      var offset = isIncl() ? (n - 1) : n;
      return addLocalDays(startIso, offset);
    }
    function totalDaysFromDates(startIso, endIso) {
      var raw = diffLocalDays(startIso, endIso);
      if (raw < 0 && id === 'date-diff') raw = Math.abs(raw);
      return isIncl() ? (raw + 1) : raw;
    }

    // Default Start Date to Today (local) and End Date from Total Days (30 Inclusive -> Start + 29)
    var today = todayLocalISO();
    var initDays = parseInt(daysEl.value, 10) || 30;
    startEl.value = today;
    endEl.value = endFromTotalDays(today, initDays);
    syncPills(initDays);
    defaults['f-start'] = startEl.value;
    defaults['f-end'] = endEl.value;
    defaults['f-total-days'] = String(initDays);
    if (inclEl) defaults['f-incl'] = '1';

    // Keep pills synced on Reset too
    var resetBtn = document.getElementById('btn-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        syncPills(parseInt(daysEl.value, 10) || 30);
      });
    }

    // Quick "Today" reset pill next to Start Date label
    if (todayBtn) {
      todayBtn.addEventListener('click', function () {
        if (syncing) return;
        syncing = true;
        var t = todayLocalISO();
        startEl.value = t;
        var curDays = parseInt(daysEl.value, 10);
        if (id === 'business-days') {
          if (isFinite(curDays) && curDays >= (isIncl() ? 1 : 0)) {
            endEl.value = endFromTotalDays(t, curDays);
          }
        } else {
          if (endEl.value) {
            var updated = totalDaysFromDates(t, endEl.value);
            if (updated >= 0) {
              daysEl.value = String(updated);
              syncPills(updated);
            }
          }
        }
        syncing = false;
        run();
      });
    }

    // Total Days -> End Date (real-time)
    function onDaysChange() {
      if (syncing) return;
      var n = parseInt(daysEl.value, 10);
      if (!isFinite(n) || n < (isIncl() ? 1 : 0)) { syncPills(-1); return; }
      syncing = true;
      var startIso = startEl.value || todayLocalISO();
      if (!startEl.value) startEl.value = startIso;
      endEl.value = endFromTotalDays(startIso, n);
      syncPills(n);
      syncing = false;
      run();
    }
    daysEl.addEventListener('input', onDaysChange);
    daysEl.addEventListener('change', onDaysChange);

    // Quick-select pills (+7, +15, +30, +45, +90)
    if (pillsWrap) {
      pillsWrap.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.day-pill') : null;
        if (!btn) return;
        var n = parseInt(btn.getAttribute('data-days'), 10);
        if (!isFinite(n)) return;
        daysEl.value = String(n);
        onDaysChange();
      });
    }

    // End Date -> Total Days (real-time)
    function onEndChange() {
      if (syncing) return;
      if (!startEl.value || !endEl.value) return;
      syncing = true;
      var computed = totalDaysFromDates(startEl.value, endEl.value);
      if (computed >= 0) {
        daysEl.value = String(computed);
        syncPills(computed);
      }
      syncing = false;
      run();
    }
    endEl.addEventListener('input', onEndChange);
    endEl.addEventListener('change', onEndChange);

    // Start Date change: keep Total Days constant on Business Days; keep End Date fixed on Age/Date Diff
    function onStartChange() {
      if (syncing) return;
      if (!startEl.value) return;
      syncing = true;
      if (id === 'business-days') {
        var curDays = parseInt(daysEl.value, 10);
        if (isFinite(curDays) && curDays >= (isIncl() ? 1 : 0)) {
          endEl.value = endFromTotalDays(startEl.value, curDays);
        }
      } else if (endEl.value) {
        var computed = totalDaysFromDates(startEl.value, endEl.value);
        if (computed >= 0) {
          daysEl.value = String(computed);
          syncPills(computed);
        }
      }
      syncing = false;
      run();
    }
    startEl.addEventListener('input', onStartChange);
    startEl.addEventListener('change', onStartChange);

    // Inclusive / Exclusive toggle: keep Start & End dates fixed, update Total Days immediately
    var seg = form.querySelector('.seg[data-target="f-incl"]');
    if (seg) {
      seg.addEventListener('click', function () {
        setTimeout(function () {
          if (!startEl.value || !endEl.value) return;
          syncing = true;
          var computed = totalDaysFromDates(startEl.value, endEl.value);
          if (computed >= 0) {
            daysEl.value = String(computed);
            syncPills(computed);
          }
          syncing = false;
          run();
        }, 0);
      });
    }
  }

  function boot() {
    initPWA();
    initCurrencies();
    initHeader();
    initCategoryAccordions();
    initHomeSearch();
    initCookieNotice();
    initCalculator();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
