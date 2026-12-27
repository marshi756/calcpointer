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

    // 2. Skip banner if already installed in standalone mode
    var isStandalone = false;
    try {
      isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
        window.navigator.standalone === true;
    } catch (e) {}
    if (isStandalone) return;

    var banner = document.getElementById('pwa-banner');
    var installBtn = document.getElementById('pwa-install-btn');
    var closeBtn = document.getElementById('pwa-close-btn');
    var iosModal = document.getElementById('pwa-ios-modal');
    var iosClose = document.getElementById('pwa-ios-close');
    if (!banner || !installBtn || !closeBtn) return;

    function isDismissed() {
      var ts = parseInt(lsGet('cp_pwa_dismissed') || '0', 10);
      return ts > 0 && (Date.now() - ts) < 7 * 24 * 60 * 60 * 1000;
    }

    var deferredPrompt = null;
    var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent || '');
    var isSafariIOS = isIOS && !/crios|fxios|edgios|opios/i.test(navigator.userAgent || '');

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
      if (!isDismissed()) {
        banner.hidden = false;
      }
    });

    window.addEventListener('appinstalled', function () {
      deferredPrompt = null;
      banner.hidden = true;
      lsSet('cp_pwa_dismissed', String(Date.now() + 365 * 24 * 60 * 60 * 1000));
      showToast('CalcPointer installed on your device!');
    });

    if (isSafariIOS && !isDismissed()) {
      banner.hidden = false;
    }

    installBtn.addEventListener('click', function () {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function (choice) {
          deferredPrompt = null;
          banner.hidden = true;
          if (choice && choice.outcome !== 'accepted') {
            lsSet('cp_pwa_dismissed', String(Date.now()));
          }
        }).catch(function () {
          banner.hidden = true;
        });
      } else if (isSafariIOS && iosModal) {
        iosModal.hidden = false;
      }
    });

    closeBtn.addEventListener('click', function () {
      banner.hidden = true;
      lsSet('cp_pwa_dismissed', String(Date.now()));
    });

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
    if (!btn) return;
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
    var wrap = document.getElementById('search-results-wrap');
    var grid = document.getElementById('search-results-grid');
    var count = document.getElementById('search-count');
    var none = document.getElementById('search-none');
    var mainDir = document.getElementById('home-browse');
    if (!wrap || !grid) return;
    var cards = [].slice.call(grid.querySelectorAll('.tool-card'));

    input.addEventListener('input', function () {
      var q = input.value.trim().toLowerCase();
      if (!q) {
        wrap.hidden = true;
        if (mainDir) mainDir.hidden = false;
        if (none) none.hidden = true;
        return;
      }
      var n = 0;
      cards.forEach(function (card) {
        var k = card.getAttribute('data-k') || '';
        var ok = k.indexOf(q) > -1;
        card.hidden = !ok;
        if (ok) n++;
      });
      wrap.hidden = false;
      if (mainDir) mainDir.hidden = true;
      if (count) count.textContent = '(' + n + ' found)';
      if (none) none.hidden = n > 0;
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

  function renderResult(out) {
    var labelEl = document.getElementById('res-label');
    var bigEl = document.getElementById('res-big');
    var barBox = document.getElementById('res-breakdown');
    var rowsEl = document.getElementById('res-rows');
    var noteEl = document.getElementById('res-note');
    var extraEl = document.getElementById('res-extra');

    if (labelEl) labelEl.textContent = out.label || 'Result';
    if (bigEl) bigEl.textContent = out.big || '—';

    if (barBox) {
      if (out.segments && out.segments.length) {
        var total = 0;
        out.segments.forEach(function (s) { total += Math.max(0, s.val); });
        if (total > 0) {
          var classes = ['b-a', 'b-b', 'b-c', 'b-d'];
          var colors = ['#2563EB', '#059669', '#D97706', '#7C3AED'];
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
    if (extraEl) extraEl.innerHTML = out.extra || '';

    window.CP_LAST_SHARE = (out.shareTitle || document.title.split('|')[0].trim()) + '\n' +
      (out.label || 'Result') + ': ' + (out.big || '') + '\n' +
      (out.rows || []).map(function (r) { return r[0] + ': ' + r[1]; }).join('\n') +
      '\n\nCalculated on CalcPointer: ' + location.href;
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
      var rate = val('f-rate') / 100;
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
      return {
        label: 'Future balance after ' + years + ' years',
        big: fmtCur(bal),
        segments: [
          { name: 'Principal', val: pv },
          { name: 'Deposits', val: pmtAmt * totalMonths },
          { name: 'Interest', val: interest }
        ],
        rows: [
          ['Starting principal', fmtCur(pv)],
          ['Total contributions', fmtCur(pmtAmt * totalMonths)],
          ['Compound interest earned', fmtCur(interest)],
          ['Interest share of total', fmtNum(bal ? (interest / bal) * 100 : 0, 1) + '%']
        ],
        note: 'Assumes steady monthly contributions and the chosen compounding frequency.'
      };
    },

    'sip': function () {
      var monthly = val('f-monthly');
      var stepUp = val('f-stepup') / 100;
      var rate = val('f-rate') / 100;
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
      return {
        label: 'Projected portfolio value',
        big: fmtCur(bal),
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
        note: 'Projections are illustrative estimates; real investment returns fluctuate over time.'
      };
    },

    'retirement': function () {
      var age = val('f-age');
      var retAge = Math.max(age + 1, val('f-retage'));
      var saved = val('f-saved');
      var monthly = val('f-monthly');
      var match = val('f-match');
      var rate = val('f-rate') / 100;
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
        note: 'Uses the classic 4% withdrawal rule as a planning benchmark for retirement income.'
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
      var kg = val('f-kg');
      var cm = Math.max(50, val('f-cm'));
      var m = cm / 100;
      var bmi = kg / (m * m);
      var cat = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Healthy weight' : bmi < 30 ? 'Overweight' : 'Obesity';
      var lo = 18.5 * m * m, hi = 24.9 * m * m;
      return {
        label: 'Your BMI (' + cat + ')',
        big: fmtNum(bmi, 1),
        segments: [
          { name: 'Healthy range', val: Math.min(24.9, bmi) },
          { name: 'Above healthy', val: Math.max(0, bmi - 24.9) }
        ],
        rows: [
          ['WHO category', cat],
          ['Healthy weight range', fmtNum(lo, 1) + ' – ' + fmtNum(hi, 1) + ' kg'],
          ['Healthy range (lbs)', fmtNum(lo * 2.20462, 0) + ' – ' + fmtNum(hi * 2.20462, 0) + ' lb'],
          ['Height', fmtNum(cm, 0) + ' cm (' + fmtNum(cm / 30.48, 2) + ' ft)']
        ],
        note: 'BMI is a general screening tool and does not directly measure muscle vs. body fat.'
      };
    },

    'tdee': function () {
      var sex = strVal('f-sex') || 'm';
      var age = val('f-age');
      var kg = val('f-kg');
      var cm = val('f-cm');
      var act = parseFloat(strVal('f-act')) || 1.55;
      var bmr = 10 * kg + 6.25 * cm - 5 * age + (sex === 'm' ? 5 : -161);
      var tdee = bmr * act;
      return {
        label: 'Daily maintenance calories (TDEE)',
        big: fmtNum(tdee, 0) + ' kcal',
        segments: [
          { name: 'Resting BMR', val: bmr },
          { name: 'Activity burn', val: Math.max(0, tdee - bmr) }
        ],
        rows: [
          ['Basal Metabolic Rate (BMR)', fmtNum(bmr, 0) + ' kcal/day'],
          ['Moderate fat loss (-500)', fmtNum(Math.max(1200, tdee - 500), 0) + ' kcal/day'],
          ['Lean weight gain (+300)', fmtNum(tdee + 300, 0) + ' kcal/day'],
          ['Protein target (1.6g/kg)', fmtNum(kg * 1.6, 0) + ' g/day']
        ],
        note: 'Calculated using the Mifflin-St Jeor equation, the clinical standard for adults.'
      };
    },

    'bodyfat': function () {
      var sex = strVal('f-sex') || 'm';
      var h = Math.max(100, val('f-cm'));
      var waist = Math.max(40, val('f-waist'));
      var neck = Math.max(20, val('f-neck'));
      var hip = Math.max(50, val('f-hip'));
      var kg = val('f-kg');
      var bf = 0;
      if (sex === 'm') {
        bf = 495 / (1.0324 - 0.19077 * Math.log10(Math.max(1, waist - neck)) + 0.15456 * Math.log10(h)) - 450;
      } else {
        bf = 495 / (1.29579 - 0.35004 * Math.log10(Math.max(1, waist + hip - neck)) + 0.22100 * Math.log10(h)) - 450;
      }
      bf = Math.max(3, Math.min(60, bf));
      var fatMass = kg * (bf / 100);
      var leanMass = Math.max(0, kg - fatMass);
      return {
        label: 'Estimated body fat percentage',
        big: fmtNum(bf, 1) + '%',
        segments: [
          { name: 'Lean mass', val: leanMass },
          { name: 'Fat mass', val: fatMass }
        ],
        rows: [
          ['Fat mass', fmtNum(fatMass, 1) + ' kg (' + fmtNum(fatMass * 2.20462, 1) + ' lb)'],
          ['Lean body mass', fmtNum(leanMass, 1) + ' kg (' + fmtNum(leanMass * 2.20462, 1) + ' lb)'],
          ['Formula used', 'U.S. Navy circumference method']
        ],
        note: 'Measure around the narrowest neck, navel waist, and widest hip (women) for best accuracy.'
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
      var salary = val('f-salary');
      var years = val('f-years');
      var weeksPerYr = val('f-weeks');
      var capMonths = val('f-cap');
      var bonus = val('f-bonus');
      var rawPay = (salary / 4.3333) * weeksPerYr * years;
      var cap = capMonths > 0 ? salary * capMonths : Infinity;
      var baseAward = Math.min(rawPay, cap);
      var total = baseAward + bonus;
      return {
        label: 'Estimated severance payout',
        big: fmtCur(total),
        segments: [
          { name: 'Service award', val: baseAward },
          { name: 'Notice / bonus', val: bonus }
        ],
        rows: [
          ['Service award (' + years + ' yrs)', fmtCur(baseAward)],
          ['Notice / unused leave / bonus', fmtCur(bonus)],
          ['Effective months of pay', fmtNum(salary > 0 ? total / salary : 0, 2) + ' months']
        ],
        note: 'Universal estimator — adjust weeks-per-year and statutory cap to match your employment contract.'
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
      var rate = val('f-rate') / 100 / 12;
      var n = Math.round(yrs * 12);
      var fvCur = cur * Math.pow(1 + rate, n);
      var gap = Math.max(0, goal - fvCur);
      var monthly = rate === 0 ? gap / n : gap * rate / (Math.pow(1 + rate, n) - 1);
      return {
        label: 'Required monthly savings',
        big: fmtCur(monthly),
        segments: [
          { name: 'Existing + growth', val: Math.min(goal, fvCur) },
          { name: 'New deposits', val: monthly * n }
        ],
        rows: [
          ['Target goal', fmtCur(goal)],
          ['Projected value of current savings', fmtCur(fvCur)],
          ['Total new deposits needed', fmtCur(monthly * n)]
        ],
        note: 'Automating monthly transfers helps keep your savings target on track.'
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
        note: 'About 20% of daily fluids normally come from water-rich foods like fruits and soups.'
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
              copyText(txt).then(function () { showToast('Result Copied!'); });
            });
        } else {
          copyText(txt).then(function () { showToast('Result Copied!'); })
            .catch(function () { showToast('Unable to copy'); });
        }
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

    // DST-safe local date helpers & two-way sync for Business Days / Date Duration calculators
    if (id === 'business-days' || id === 'date-diff') {
      initDateDurationSync(id, form, defaults, run);
    }

    syncCurrencyAffixes();
    run();
    if (id === 'currency' || id === 'gold') loadLiveRates(run);
    if (id === 'gold') loadLiveMetals(run);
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
    initCalculator();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
