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

  function cleanupLegacySW() {
    try {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then(function (rs) {
          rs.forEach(function (r) { r.unregister(); });
        }).catch(function () {});
      }
      if (typeof caches !== 'undefined') {
        caches.keys().then(function (ks) {
          ks.forEach(function (k) { caches.delete(k); });
        }).catch(function () {});
      }
    } catch (e) {}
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
      var s = new Date(strVal('f-start') + 'T00:00:00');
      var e = new Date(strVal('f-end') + 'T00:00:00');
      if (isNaN(s) || isNaN(e)) return { label: 'Difference', big: 'Select dates', rows: [] };
      var days = Math.round(Math.abs(e - s) / 86400000);
      var yrs = Math.floor(days / 365.25);
      var mos = Math.floor((days - yrs * 365.25) / 30.4375);
      var rem = Math.max(0, Math.round(days - yrs * 365.25 - mos * 30.4375));
      return {
        label: 'Exact duration',
        big: yrs + ' yrs, ' + mos + ' mos, ' + rem + ' days',
        segments: [
          { name: 'Years', val: Math.max(1, yrs * 365) },
          { name: 'Months & days', val: mos * 30 + rem }
        ],
        rows: [
          ['Total days', fmtNum(days, 0) + ' days'],
          ['Total weeks', fmtNum(days / 7, 1) + ' weeks'],
          ['Total hours', fmtNum(days * 24, 0) + ' hours']
        ],
        note: 'Works for exact age calculation, project timelines, and notice periods.'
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

    syncCurrencyAffixes();
    run();
    if (id === 'currency' || id === 'gold') loadLiveRates(run);
    if (id === 'gold') loadLiveMetals(run);
  }

  function boot() {
    cleanupLegacySW();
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
