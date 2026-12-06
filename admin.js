/* La Belle — admin panel. Firebase Auth (email + password) over REST, then
   Firestore writes with the signed-in token. */
(function () {
  const CFG = window.LA_BELLE;
  const Store = window.LaBelle.Store;
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  const TOKEN_KEY = 'labelle_admin_token';
  const EMAIL_KEY = 'labelle_admin_email';

  let token = null;
  let items = [];
  let editing = null;      // product being edited, or null for new
  let photos = [];         // photo refs in the editor
  let options = [];        // [{label, values:[]}]
  let busy = false;

  function money(n) { return new Intl.NumberFormat('en-US').format(n) + ' ' + CFG.currency; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg) {
    const t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('is-on');
    setTimeout(function () { t.classList.remove('is-on'); }, 2200);
  }
  function showErr(msg) {
    const el = $('#errMsg');
    if (!msg) { el.classList.remove('is-on'); return; }
    el.textContent = msg; el.classList.add('is-on');
    const ok = $('#okMsg'); if (ok) ok.classList.remove('is-on');
    clearTimeout(showErr._t);
    showErr._t = setTimeout(function () { el.classList.remove('is-on'); }, 6000);
  }
  function showOk(msg) {
    const el = $('#okMsg');
    if (!msg) { el.classList.remove('is-on'); return; }
    el.textContent = msg; el.classList.add('is-on');
    $('#errMsg').classList.remove('is-on');
    clearTimeout(showOk._t);
    showOk._t = setTimeout(function () { el.classList.remove('is-on'); }, 4000);
  }

  /* ---------- auth ---------- */
  async function signIn(email, password) {
    const res = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + encodeURIComponent(CFG.firebase.apiKey), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email, password: password, returnSecureToken: true })
    });
    const json = await res.json().catch(function () { return {}; });
    if (!res.ok) {
      const code = (json.error && json.error.message) || 'UNKNOWN';
      const map = {
        EMAIL_NOT_FOUND: 'الإيميل أو كلمة السر غلط.',
        INVALID_PASSWORD: 'الإيميل أو كلمة السر غلط.',
        INVALID_LOGIN_CREDENTIALS: 'الإيميل أو كلمة السر غلط.',
        INVALID_EMAIL: 'صيغة الإيميل غلط.',
        USER_DISABLED: 'الحساب متوقف.',
        TOO_MANY_ATTEMPTS_TRY_LATER: 'محاولات كتير. استنى شوية وجرب تاني.',
        OPERATION_NOT_ALLOWED: 'تسجيل الدخول بالإيميل مش مفعّل على المشروع.'
      };
      throw new Error(map[code] || ('فشل الدخول (' + code + ')'));
    }
    return json.idToken;
  }

  function setSession(t, email) {
    token = t;
    if (t) {
      try {
        sessionStorage.setItem(TOKEN_KEY, t);
        sessionStorage.setItem(EMAIL_KEY, email || '');
      } catch (e) {}
    } else {
      try { sessionStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(EMAIL_KEY); } catch (e) {}
    }
  }

  function showPanel() {
    $('#loginView').classList.add('hidden');
    $('#adminView').classList.remove('hidden');
    $('#logout').classList.remove('hidden');
    load();
  }

  function showLogin() {
    $('#adminView').classList.add('hidden');
    $('#loginView').classList.remove('hidden');
    $('#logout').classList.add('hidden');
    const saved = (function () { try { return sessionStorage.getItem(EMAIL_KEY); } catch (e) { return ''; } })();
    if (saved) $('#email').value = saved;
  }

  /* ---------- load & render ---------- */
  async function load() {
    $('#statusLine').textContent = 'جاري التحميل…';
    try {
      items = await Store.loadAllForAdmin(token);
      renderList();
      loadCodes();
      $('#statusLine').textContent = items.length + ' منتج على السيرفر';
    } catch (e) {
      const msg = String(e.message || e);
      if (/firestore 401|firestore 403/.test(msg)) {
        setSession(null);
        showLogin();
        $('#loginMsg').textContent = 'الجلسة انتهت، سجّل الدخول تاني.';
        $('#loginMsg').classList.add('is-on');
        return;
      }
      $('#statusLine').textContent = 'تعذّر التحميل';
      showErr('مش قادر أقرأ المنتجات من Firestore. ' + msg);
    }
  }

  let codes = [];
  async function loadCodes() {
    const box = $('#codeRows');
    if (!box) return;
    try { codes = await Store.codes(token); } catch (e) { codes = []; }
    $('#codesCount').textContent = codes.length;
    if (!codes.length) { box.innerHTML = '<p class="field hint">مفيش أكواد لسه.</p>'; return; }
    box.innerHTML = codes.map(function (c, i) {
      const val = c.type === 'fixed' ? money(Number(c.value) || 0) : (Number(c.value) || 0) + '%';
      const meta = [val,
        c.minOrder ? 'أقل مبلغ ' + money(Number(c.minOrder)) : 'من غير حد أدنى',
        c.expires ? 'ينتهي ' + esc(c.expires) : 'من غير انتهاء'
      ].join(' · ');
      return '<div class="row" data-c="' + i + '" style="grid-template-columns:1fr auto">' +
        '<div><p class="row__name">' + esc(c.code) + (c.active === false ? ' <span class="pill pill--warn">متوقف</span>' : '') + '</p>' +
        '<div class="row__meta">' + meta + '</div></div>' +
        '<div class="row__acts">' +
          '<button class="mini" data-toggle="' + i + '">' + (c.active === false ? 'تشغيل' : 'إيقاف') + '</button>' +
          '<button class="mini mini--danger" data-del="' + i + '">حذف</button>' +
        '</div></div>';
    }).join('');
  }

  function bindCodes() {
    const save = $('#cSave');
    if (save) save.addEventListener('click', async function () {
      const code = ($('#cCode').value || '').trim().toUpperCase();
      if (!code) { showErr('اكتب الكود.'); return; }
      const value = Number($('#cValue').value);
      if (!value || value <= 0) { showErr('اكتب قيمة الخصم.'); return; }
      save.disabled = true;
      try {
        await Store.saveCode({
          code: code,
          type: $('#cType').value,
          value: value,
          minOrder: $('#cMin').value ? Number($('#cMin').value) : null,
          expires: $('#cExp').value || null,
          active: $('#cActive').value === '1'
        }, token);
        showOk('الكود اتحفظ.');
        $('#cCode').value = ''; $('#cValue').value = ''; $('#cMin').value = ''; $('#cExp').value = '';
        loadCodes();
      } catch (e) { showErr('مش قادر أحفظ الكود. ' + String(e.message || e)); }
      save.disabled = false;
    });
    const box = $('#codeRows');
    if (box) box.addEventListener('click', async function (e) {
      const t = e.target.closest('[data-toggle]');
      const d = e.target.closest('[data-del]');
      try {
        if (t) {
          const c = codes[Number(t.getAttribute('data-toggle'))];
          await Store.saveCode({ code: c.code, type: c.type, value: c.value, minOrder: c.minOrder, expires: c.expires, active: c.active === false }, token);
          loadCodes();
        }
        if (d) {
          const c = codes[Number(d.getAttribute('data-del'))];
          if (d.dataset.armed) { await Store.remove(c.code, token); loadCodes(); }
          else { d.dataset.armed = '1'; d.textContent = 'تأكيد؟'; d.classList.add('is-armed'); }
        }
      } catch (err) { showErr('مش قادر أنفّذ العملية. ' + String(err.message || err)); }
    });
  }

  function renderList() {
    const box = $('#rows');
    box.innerHTML = items.map(function (p, i) {
      return '<div class="row" data-i="' + i + '">' +
        '<div class="row__img" data-img="' + i + '"></div>' +
        '<div>' +
          '<p class="row__name">' + esc(p.name) + '</p>' +
          '<div class="row__meta">' + esc(window.LaBelle.catLabel(p.cat)) + ' · ' +
            (p.price == null ? '<span style="color:#a5762a">بدون سعر</span>' : money(p.price)) +
            (p.visible === false ? ' · مخفي' : '') + '</div>' +
        '</div>' +
        '<div class="row__acts">' +
          '<button class="mini" data-act="edit" data-i="' + i + '">تعديل</button>' +
          '<button class="mini" data-act="vis" data-i="' + i + '">' + (p.visible === false ? 'إظهار' : 'إخفاء') + '</button>' +
          '<button class="mini mini--danger" data-act="del" data-i="' + i + '">حذف</button>' +
        '</div>' +
      '</div>';
    }).join('');

    items.forEach(function (p, i) {
      const slot = box.querySelector('[data-img="' + i + '"]');
      Store.resolvePhoto((p.photos || [])[0]).then(function (src) {
        if (src) slot.innerHTML = '<img src="' + src + '" alt="">';
        else slot.innerHTML = '<div class="row__img" style="width:62px;height:76px;background:var(--sand)"></div>';
      });
    });

    $('#seedBox').classList.toggle('hidden', items.length > 0);

    const missing = items.filter(function (p) { return p.price == null; });
    const warn = $('#warnBox');
    if (missing.length) {
      warn.innerHTML = '<strong>' + missing.length + ' منتج بدون سعر</strong><br>' +
        missing.map(function (p) { return '• ' + esc(p.name); }).join('<br>') +
        '<br><span style="font-size:12px">دول بيظهروا للعميل «السعر عند الطلب» لحد ما تحدد السعر.</span>';
      warn.classList.add('is-on');
    } else {
      warn.classList.remove('is-on');
    }
  }

  /* ---------- editor ---------- */
  function fillCats() {
    $('#fCat').innerHTML = window.LaBelle.CATEGORIES.map(function (c) {
      return '<option value="' + c.key + '">' + esc(c.ar) + '</option>';
    }).join('');
  }

  function renderOpts() {
    const box = $('#optRows');
    box.innerHTML = options.map(function (o, i) {
      return '<div class="optrow" data-i="' + i + '">' +
        '<input data-f="label" value="' + esc(o.label || '') + '" placeholder="المقاس">' +
        '<input data-f="values" value="' + esc((o.values || []).join(', ')) + '" placeholder="16, 17, 18">' +
        '<button class="mini mini--danger" data-act="rmopt" data-i="' + i + '" type="button">×</button>' +
      '</div>';
    }).join('');
  }

  function renderThumbs() {
    const box = $('#thumbs');
    box.innerHTML = '';
    photos.forEach(function (ref, i) {
      const d = document.createElement('div');
      d.className = 'thumb';
      d.innerHTML = '<img alt=""><button type="button" data-i="' + i + '" aria-label="شيل">×</button>';
      box.appendChild(d);
      Store.resolvePhoto(ref).then(function (src) { if (src) d.querySelector('img').src = src; });
      d.querySelector('button').addEventListener('click', function () {
        photos.splice(i, 1);
        renderThumbs();
      });
    });
  }

  function openEditor(p) {
    editing = p || null;
    options = p ? JSON.parse(JSON.stringify(p.options || [])) : [];
    photos = p ? (p.photos || []).slice() : [];
    $('#editTitle').textContent = p ? 'تعديل: ' + p.name : 'منتج جديد';
    $('#fName').value = p ? p.name : '';
    $('#fCat').value = p ? p.cat : 'earrings';
    $('#fPrice').value = p && p.price != null ? p.price : '';
    $('#fDesc').value = p ? p.desc : '';
    $('#fVisible').value = p && p.visible === false ? 'no' : 'yes';
    renderOpts();
    renderThumbs();
    $('#listView').classList.add('hidden');
    $('#editView').classList.remove('hidden');
    window.scrollTo(0, 0);
  }

  function closeEditor() {
    $('#editView').classList.add('hidden');
    $('#listView').classList.remove('hidden');
    editing = null;
  }

  function slug() {
    return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  async function compress(file) {
    const bmp = await createImageBitmap(file);
    let w = bmp.width, h = bmp.height;
    const maxDim = 1200;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    w = Math.round(w * scale); h = Math.round(h * scale);
    let q = 0.74;
    let data = '';
    for (let attempt = 0; attempt < 6; attempt++) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(bmp, 0, 0, w, h);
      data = c.toDataURL('image/jpeg', q);
      if (data.length <= 700 * 1024) return data;
      if (q > 0.45) { q -= 0.08; }
      else { w = Math.round(w * 0.82); h = Math.round(h * 0.82); }
    }
    return data;
  }

  async function save() {
    if (busy) return;
    const name = $('#fName').value.trim();
    if (!name) { showErr('اكتب اسم المنتج.'); return; }
    const priceRaw = $('#fPrice').value.trim();
    const price = priceRaw === '' ? null : Number(priceRaw);
    if (price != null && (isNaN(price) || price < 0)) { showErr('السعر مش رقم صحيح.'); return; }

    const cleanOpts = options
      .map(function (o) {
        return {
          label: (o.label || '').trim(),
          values: (o.values || []).map(function (v) { return String(v).trim(); }).filter(Boolean)
        };
      })
      .filter(function (o) { return o.label && o.values.length; });

    const product = {
      id: editing ? editing.id : slug(),
      name: name,
      cat: $('#fCat').value,
      price: price,
      desc: $('#fDesc').value.trim(),
      short: (editing && editing.short) || '',
      specs: (editing && Array.isArray(editing.specs)) ? editing.specs : [],
      options: cleanOpts,
      photos: photos,
      visible: $('#fVisible').value === 'yes',
      sort: editing ? (editing.sort || 99) : (items.reduce(function (m, p) { return Math.max(m, p.sort || 0); }, 0) + 1)
    };

    busy = true;
    const btn = $('#saveBtn');
    const label = btn.textContent;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> بحفظ…';
    try {
      await Store.save(product, token, !editing);
      showOk('اتحفظ.');
      closeEditor();
      await load();
    } catch (e) {
      const msg = String(e.message || e);
      if (/firestore 401|firestore 403/.test(msg)) {
        showErr('مش مسموح بالكتابة. يا إما الجلسة انتهت يا إما قواعد Firestore مش بتسمح للحساب ده. سجّل خروج ودخول تاني، ولو المشكلة مستمرة قول لنا.');
      } else {
        showErr('الحفظ فشل: ' + msg);
      }
    } finally {
      busy = false;
      btn.disabled = false;
      btn.textContent = label;
    }
  }

  async function seedCatalogue() {
    if (busy) return;
    busy = true;
    const btn = $('#seedBtn');
    btn.disabled = true;
    btn.textContent = 'بحمّل…';
    try {
      const seed = Store.seed;
      for (let i = 0; i < seed.length; i++) {
        await Store.save(seed[i], token, true);
      }
      showOk('الكتالوج الأول اتحمّل (' + seed.length + ' منتج).');
      await load();
    } catch (e) {
      showErr('التحميل فشل: ' + (e.message || e));
    } finally {
      busy = false;
      btn.disabled = false;
      btn.textContent = 'حمّل الكتالوج الأول';
    }
  }

  /* ---------- events ---------- */
  function bind() {
    $('#loginBtn').addEventListener('click', async function () {
      const email = $('#email').value.trim();
      const pass = $('#pass').value;
      const msg = $('#loginMsg');
      msg.classList.remove('is-on');
      if (!email || !pass) { msg.textContent = 'اكتب الإيميل وكلمة السر.'; msg.classList.add('is-on'); return; }
      const btn = $('#loginBtn');
      btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> بدخل…';
      try {
        const t = await signIn(email, pass);
        setSession(t, email);
        bindCodes();
  showPanel();
      } catch (e) {
        msg.textContent = e.message || 'فشل الدخول.';
        msg.classList.add('is-on');
      } finally {
        btn.disabled = false; btn.textContent = 'دخول';
      }
    });

    $('#pass').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') $('#loginBtn').click();
    });

    $('#logout').addEventListener('click', function () {
      setSession(null);
      showLogin();
    });

    $('#newBtn').addEventListener('click', function () { openEditor(null); });
    $('#cancelBtn').addEventListener('click', closeEditor);
    $('#saveBtn').addEventListener('click', save);
    $('#seedBtn').addEventListener('click', seedCatalogue);

    $('#addOpt').addEventListener('click', function () {
      options.push({ label: '', values: [] });
      renderOpts();
    });

    $('#optRows').addEventListener('input', function (e) {
      const row = e.target.closest('[data-i]');
      if (!row) return;
      const i = Number(row.getAttribute('data-i'));
      const f = e.target.getAttribute('data-f');
      if (f === 'label') options[i].label = e.target.value;
      if (f === 'values') options[i].values = e.target.value.split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    });

    $('#optRows').addEventListener('click', function (e) {
      const b = e.target.closest('[data-act="rmopt"]');
      if (!b) return;
      options.splice(Number(b.getAttribute('data-i')), 1);
      renderOpts();
    });

    $('#rows').addEventListener('click', async function (e) {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const i = Number(b.getAttribute('data-i'));
      const p = items[i];
      if (!p) return;
      const act = b.getAttribute('data-act');

      if (act === 'edit') openEditor(p);

      if (act === 'vis') {
        try {
          await Store.save(Object.assign({}, p, { visible: p.visible === false }), token, false);
          toast(p.visible === false ? 'بقى ظاهر' : 'بقى مخفي');
          await load();
        } catch (err) { showErr('التغيير فشل: ' + (err.message || err)); }
      }

      if (act === 'del') {
        if (!b.classList.contains('is-armed')) {
          b.classList.add('is-armed');
          b.textContent = 'متأكد؟';
          setTimeout(function () { b.classList.remove('is-armed'); b.textContent = 'حذف'; }, 3500);
          return;
        }
        try {
          await Store.remove(p.id, token);
          toast('اتحذف');
          await load();
        } catch (err) { showErr('الحذف فشل: ' + (err.message || err)); }
      }
    });

    $('#fileInput').addEventListener('change', async function (e) {
      const files = Array.prototype.slice.call(e.target.files || []);
      if (!files.length) return;
      const hint = e.target;
      hint.disabled = true;
      for (let i = 0; i < files.length; i++) {
        try {
          const dataUrl = await compress(files[i]);
          if (dataUrl.length > 700 * 1024) {
            showErr('الصورة "' + files[i].name + '" كبيرة بعد الضغط. جرّب صورة أصغر.');
            continue;
          }
          const ref = await Store.uploadImage(dataUrl, token);
          photos.push(ref);
          renderThumbs();
        } catch (err) {
          showErr('رفع الصورة فشل: ' + (err.message || err));
        }
      }
      hint.value = '';
      hint.disabled = false;
    });
  }

  /* ---------- boot ---------- */
  async function boot() {
    fillCats();
    bind();
    let saved = null;
    try { saved = sessionStorage.getItem(TOKEN_KEY); } catch (e) {}
    if (saved) {
      token = saved;
      bindCodes();
  showPanel();
    } else {
      showLogin();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
