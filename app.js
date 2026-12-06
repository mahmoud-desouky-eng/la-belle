/* La Belle — storefront behaviour: catalogue rendering, cart, WhatsApp order. */
(function () {
  const CFG = window.LA_BELLE;
  const Store = window.LaBelle.Store;
  const CART_KEY = 'labelle_cart_v1';

  const $ = function (s, r) { return (r || document).querySelector(s); };
  const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function money(n) {
    return new Intl.NumberFormat('en-US').format(n) + ' ' + CFG.currency;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function priceHtml(p) {
    return p.price == null
      ? '<span class="card__price card__price--ask">السعر عند الطلب</span>'
      : '<span class="card__price">' + money(p.price) + '</span>';
  }

  /* ---------- toast ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('is-on'); }, 2400);
  }

  /* ---------- cart state ---------- */
  let cart = loadCart();
  function loadCart() {
    try {
      const raw = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }
  function persist() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {}
  }
  function keyOf(it) { return it.id + '|' + JSON.stringify(it.opts || {}); }
  function cartCount() { return cart.reduce(function (n, it) { return n + it.qty; }, 0); }

  function addToCart(item) {
    const k = keyOf(item);
    const found = cart.find(function (x) { return keyOf(x) === k; });
    if (found) found.qty += item.qty; else cart.push(item);
    persist();
    paintCart();
    toast('اتضافت للسلة');
  }

  /* ---------- cart drawer ---------- */
  function openCart() {
    var t = $('#toast');
    if (t) t.classList.remove('is-on');
    $('#cart').classList.add('is-open');
    $('#scrim').classList.add('is-open');
    $('#cart').setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeCart() {
    $('#cart').classList.remove('is-open');
    $('#scrim').classList.remove('is-open');
    $('#cart').setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function paintCart() {
    const body = $('#cartBody');
    const foot = $('#cartFoot');
    const count = cartCount();
    $$('.js-cart-count').forEach(function (b) {
      b.textContent = count;
      b.classList.toggle('is-on', count > 0);
    });
    syncCardControls();
    if (!body) return;

    const title = $('.cart__title');
    if (title) title.textContent = count ? 'السلة · ' + count : 'السلة';

    if (!cart.length) {
      body.innerHTML = '<div class="cart-empty">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>' +
        '<p>السلة فاضية لسه</p>' +
        '<span>اختار اللي يعجبك من المجموعة وضيفه هنا.</span>' +
        '<a class="btn btn--ghost" href="index.html#products">اتفرج على المجموعة</a></div>';
      foot.hidden = true;
      return;
    }

    body.innerHTML = cart.map(function (it, i) {
      const opts = Object.keys(it.opts || {}).map(function (k) { return esc(k) + ': ' + esc(it.opts[k]); }).join(' · ');
      const price = it.price == null
        ? '<span class="ci__price ci__price--ask">السعر عند الطلب</span>'
        : '<span class="ci__price">' + money(it.price * it.qty) + (it.qty > 1 ? ' <small>(' + money(it.price) + ' × ' + it.qty + ')</small>' : '') + '</span>';
      return '' +
        '<div class="ci" data-i="' + i + '">' +
          '<div class="ci__img" data-img="' + i + '"></div>' +
          '<div>' +
            '<p class="ci__name">' + esc(it.name) + '</p>' +
            (opts ? '<div class="ci__opt">' + opts + '</div>' : '') +
            '<div class="ci__row">' +
              '<div class="ci__qty">' +
                '<button data-act="minus" data-i="' + i + '" aria-label="تقليل"' + (it.qty <= 1 ? ' disabled' : '') + '>&minus;</button>' +
                '<span>' + it.qty + '</span>' +
                '<button data-act="plus" data-i="' + i + '" aria-label="زيادة">+</button>' +
              '</div>' +
              price +
            '</div>' +
            '<button class="ci__rm" data-act="rm" data-i="' + i + '">شيل من السلة</button>' +
          '</div>' +
        '</div>';
    }).join('');

    // photos (they may be stored in Firestore for admin-added products)
    cart.forEach(function (it, i) {
      const slot = body.querySelector('[data-img="' + i + '"]');
      if (!slot) return;
      Store.resolvePhoto(it.photo).then(function (src) {
        if (src) slot.innerHTML = '<img class="ci__img" src="' + src + '" alt="">';
      });
    });

    const priced = cart.filter(function (it) { return it.price != null; });
    const total = priced.reduce(function (n, it) { return n + it.price * it.qty; }, 0);
    const hasAsk = cart.length !== priced.length;
    const off = discountValue();
    if (discount && priced.length && !off) { saveCode(null); }
    $('#cartTotal').textContent = priced.length ? money(Math.max(0, total - off)) : 'يتأكد على واتساب';
    const codeLine = $('#codeLine');
    if (codeLine && !codeLine.classList.contains('is-bad')) {
      if (discount && priced.length) {
        codeLine.hidden = false;
        codeLine.className = 'code-line is-ok';
        codeLine.textContent = 'كود ' + discount.code + ' — خصم ' + money(off) + (discount.type === 'percent' ? ' (' + Number(discount.value) + '%)' : '');
      } else if (!codeLine.textContent) {
        codeLine.hidden = true;
      }
    }
    const sendLabel = $('#sendLabel');
    if (sendLabel) sendLabel.textContent = hasAsk ? 'ابعت الطلب واسأل عن السعر' : 'ابعت الطلب على واتساب';
    foot.hidden = false;
    const note = $('.cart__note');
    if (note) {
      note.textContent = hasAsk
        ? 'الإجمالي للقطع المسعّرة بس. القطع اللي سعرها «عند الطلب» بنأكد سعرها معاك على واتساب. مفيش دفع أونلاين.'
        : 'الطلب يوصلنا على واتساب مع القطع والكميات. مفيش دفع أونلاين على الموقع.';
    }
  }

  const WISH_KEY = 'labelle_wish_v1';
  let wish = loadWish();
  function loadWish() {
    try { const r = JSON.parse(localStorage.getItem(WISH_KEY) || '[]'); return Array.isArray(r) ? r : []; }
    catch (e) { return []; }
  }
  function saveWish() { try { localStorage.setItem(WISH_KEY, JSON.stringify(wish)); } catch (e) {} }
  function paintWishes() {
    $$('[data-wish]').forEach(function (b) {
      const on = wish.indexOf(b.getAttribute('data-wish')) >= 0;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.innerHTML = heartSvg(on);
    });
  }
  function lineOf(id) {
    return cart.find(function (x) { return x.id === id && (!x.opts || !Object.keys(x.opts).length); });
  }
  function syncCardControls() {
    $$('[data-ctl]').forEach(function (box) {
      const id = box.getAttribute('data-ctl');
      const line = lineOf(id);
      if (!line) {
        if (box.getAttribute('data-mode') === 'qty') {
          box.setAttribute('data-mode', 'idle');
          const a = document.createElement('a');
          a.className = 'card__plus';
          a.href = 'product.html?id=' + encodeURIComponent(id);
          a.setAttribute('aria-label', 'ضيف للسلة');
          a.innerHTML = plusSvg();
          box.innerHTML = '';
          box.appendChild(a);
        }
        return;
      }
      const p = all.find(function (x) { return x.id === id; }) || {};
      if (box.getAttribute('data-mode') !== 'qty') {
        box.setAttribute('data-mode', 'qty');
        box.innerHTML = '';
        box.insertAdjacentHTML('beforeend',
          '<button class="card__step" type="button" data-dec="' + esc(id) + '" aria-label="تقليل"' + (line.qty <= 1 ? ' disabled' : '') + '>&minus;</button>' +
          '<span class="card__qty">' + line.qty + '</span>' +
          '<button class="card__step" type="button" data-inc="' + esc(id) + '" aria-label="زيادة">+</button>' +
          '<button class="card__bin" type="button" data-rmline="' + esc(id) + '" aria-label="شيل ' + esc(p.name || '') + ' من السلة">' + binSvg() + '</button>');
      } else {
        const q = box.querySelector('.card__qty');
        if (q) q.textContent = line.qty;
        const dec = box.querySelector('[data-dec]');
        if (dec) dec.disabled = line.qty <= 1;
      }
    });
  }

  function bindCardActions() {
    document.addEventListener('click', function (e) {
      const add = e.target.closest('[data-add]');
      if (add) {
        e.preventDefault();
        const p = all.find(function (x) { return x.id === add.getAttribute('data-add'); });
        if (!p) return;
        addToCart({ id: p.id, name: p.name, price: p.price, photo: (p.photos || [])[0] || '', opts: {}, qty: 1 });
        return;
      }
      const inc = e.target.closest('[data-inc]');
      if (inc) {
        e.preventDefault();
        const l = lineOf(inc.getAttribute('data-inc'));
        if (l) { l.qty += 1; persist(); paintCart(); }
        return;
      }
      const dec = e.target.closest('[data-dec]');
      if (dec) {
        e.preventDefault();
        const l = lineOf(dec.getAttribute('data-dec'));
        if (l && l.qty > 1) { l.qty -= 1; persist(); paintCart(); }
        return;
      }
      const rm = e.target.closest('[data-rmline]');
      if (rm) {
        e.preventDefault();
        const id = rm.getAttribute('data-rmline');
        cart = cart.filter(function (x) { return !(x.id === id && (!x.opts || !Object.keys(x.opts).length)); });
        persist(); paintCart(); toast('اتشالت من السلة');
        return;
      }
      const w = e.target.closest('[data-wish]');
      if (w) {
        e.preventDefault();
        const id = w.getAttribute('data-wish');
        const k = wish.indexOf(id);
        if (k >= 0) { wish.splice(k, 1); toast('اتشالت من المفضلة'); }
        else { wish.push(id); toast('اتضافت للمفضلة'); }
        saveWish(); paintWishes();
        if (activeCat === 'favorites') paintGrid();
        return;
      }
      const dot = e.target.closest('[data-dot]');
      if (dot) {
        e.preventDefault();
        const card = dot.closest('.card');
        const pid = card.getAttribute('data-pid');
        const p = all.find(function (x) { return x.id === pid; });
        if (!p) return;
        const idx = Number(dot.getAttribute('data-dot'));
        const ref = (p.photos || [])[idx];
        Store.resolvePhoto(ref).then(function (src) {
          const im = card.querySelector('.card__pic img');
          if (src && im) im.src = src;
        });
        $$('.card__dot', card).forEach(function (d) { d.classList.toggle('is-on', d === dot); });
        stopCardVideo(card);
      }
    });
  }

  const CODE_KEY = 'labelle_code_v1';
  let discount = loadCode();
  function loadCode() {
    try { const r = JSON.parse(localStorage.getItem(CODE_KEY) || 'null'); return r && r.code ? r : null; }
    catch (e) { return null; }
  }
  function saveCode(c) {
    discount = c;
    try { if (c) localStorage.setItem(CODE_KEY, JSON.stringify(c)); else localStorage.removeItem(CODE_KEY); } catch (e) {}
  }
  function pricedSubtotal() {
    return cart.filter(function (it) { return it.price != null; })
      .reduce(function (n, it) { return n + it.price * it.qty; }, 0);
  }
  function discountValue() {
    if (!discount) return 0;
    const sub = pricedSubtotal();
    const v = discount.type === 'fixed' ? Number(discount.value) : Math.round(sub * Number(discount.value) / 100);
    return Math.min(v, sub);
  }
  function discountLabel() {
    if (!discount) return '';
    return discount.type === 'fixed' ? money(discount.value) : (Number(discount.value) + '%');
  }

  async function applyCode(raw) {
    const line = $('#codeLine');
    const input = $('#codeInput');
    const code = String(raw || '').trim().toUpperCase();
    function say(msg, ok) {
      if (!line) return;
      line.hidden = false;
      line.className = 'code-line' + (ok ? ' is-ok' : ' is-bad');
      line.textContent = msg;
    }
    if (!code) { say('اكتب الكود الأول.', false); return; }
    let list = [];
    try { list = await Store.codes(); } catch (e) { say('مش قادر أتأكد من الكود دلوقتي، جرّب تاني.', false); return; }
    const found = list.find(function (c) { return String(c.code || '').toUpperCase() === code; });
    if (!found) { saveCode(null); say('الكود ده مش موجود.', false); paintCart(); return; }
    if (found.active === false) { saveCode(null); say('الكود ده متوقف دلوقتي.', false); paintCart(); return; }
    if (found.expires && String(found.expires) < new Date().toISOString().slice(0, 10)) {
      saveCode(null); say('الكود ده انتهت صلاحيته.', false); paintCart(); return;
    }
    const sub = pricedSubtotal();
    if (found.minOrder && sub < Number(found.minOrder)) {
      saveCode(null); say('الكود ده بيشتغل على طلب من ' + money(Number(found.minOrder)) + ' وفوق.', false); paintCart(); return;
    }
    saveCode({ code: String(found.code).toUpperCase(), type: found.type === 'fixed' ? 'fixed' : 'percent', value: Number(found.value) || 0, minOrder: found.minOrder || null });
    if (input) input.value = '';
    say('اتطبق كود ' + String(found.code).toUpperCase() + ' — خصم ' + discountLabel(), true);
    paintCart();
  }

  function bindCart() {
    const body = $('#cartBody');
    if (body) {
      body.addEventListener('click', function (e) {
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        const i = Number(btn.getAttribute('data-i'));
        const act = btn.getAttribute('data-act');
        if (act === 'plus') cart[i].qty += 1;
        if (act === 'minus') { if (cart[i].qty <= 1) return; cart[i].qty -= 1; }
        if (act === 'rm') cart.splice(i, 1);
        persist();
        paintCart();
      });
    }
    const open = $('#cartOpen');
    if (open) open.addEventListener('click', openCart);
    const close = $('#cartClose');
    if (close) close.addEventListener('click', closeCart);
    const scrim = $('#scrim');
    if (scrim) scrim.addEventListener('click', closeCart);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeCart(); });

    const codeBtn = $('#codeApply');
    if (codeBtn) codeBtn.addEventListener('click', function () { applyCode($('#codeInput').value); });
    const codeInput = $('#codeInput');
    if (codeInput) codeInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); applyCode(codeInput.value); } });
    const codeClear = $('#codeClear');
    if (codeClear) codeClear.addEventListener('click', function () { saveCode(null); const l = $('#codeLine'); if (l) { l.hidden = true; l.textContent = ''; } paintCart(); });

    const send = $('#sendOrder');
    if (send) send.addEventListener('click', sendOrder);
    const clear = $('#cartClear');
    if (clear) clear.addEventListener('click', function () {
      if (!clear.classList.contains('is-armed')) {
        clear.classList.add('is-armed');
        clear.textContent = 'متأكد؟';
        setTimeout(function () { clear.classList.remove('is-armed'); clear.textContent = 'امسح السلة'; }, 3000);
        return;
      }
      cart = [];
      persist();
      paintCart();
    });
  }

  function orderText() {
    const lines = ['مرحبًا La Belle 🌿', 'عايز أطلب من الموقع:', ''];
    cart.forEach(function (it, i) {
      lines.push((i + 1) + '. ' + it.name);
      const opts = it.opts || {};
      Object.keys(opts).forEach(function (k) { lines.push('   ' + k + ': ' + opts[k]); });
      lines.push('   الكمية: ' + it.qty + (it.price == null ? ' — السعر عند الطلب' : ' × ' + money(it.price)));
    });
    const priced = cart.filter(function (it) { return it.price != null; });
    if (priced.length) {
      const total = priced.reduce(function (n, it) { return n + it.price * it.qty; }, 0);
      lines.push('');
      const off = discountValue();
      if (discount && off) {
        lines.push('كود الخصم: ' + discount.code + ' (− ' + money(off) + ')');
        lines.push('الإجمالي بعد الخصم: ' + money(Math.max(0, total - off)) + (priced.length !== cart.length ? ' (بدون القطع اللي سعرها عند الطلب)' : ''));
      } else {
        lines.push('الإجمالي: ' + money(total) + (priced.length !== cart.length ? ' (بدون القطع اللي سعرها عند الطلب)' : ''));
      }
    }
    return lines.join('\n');
  }

  function sendOrder() {
    if (!cart.length) return;
    const url = 'https://wa.me/' + CFG.whatsapp + '?text=' + encodeURIComponent(orderText());
    window.open(url, '_blank');
  }

  /* ---------- storefront ---------- */
  let all = [];
  let activeCat = 'all';

  function shortOf(p) {
    if (p.short) return p.short;
    const d = String(p.desc || '');
    const cut = d.split(/[.،]/)[0];
    return cut.length > 74 ? cut.slice(0, 72) + '…' : cut;
  }

  function heartSvg(fill) {
    return '<svg viewBox="0 0 24 24" fill="' + (fill ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 20s-7-4.35-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.65-7 9-7 9Z"/></svg>';
  }
  function plusSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  }
  function playSvg() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
  }
  function binSvg() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M5 7h14M9 7V5h6v2M7 7l1 12h8l1-12"/></svg>';
  }

  function videoOf(p) {
    return (window.LaBelle && window.LaBelle.VIDEOS ? window.LaBelle.VIDEOS[p.id] : null) || null;
  }

  function cardHtml(p, thumb, fade) {
    const cls = fade === false ? 'card' : 'card fade-up';
    const photos = (p.photos || []).slice();
    const first = thumb || photos[0] || '';
    const img = '<img src="' + esc(first) + '" alt="' + esc(p.name) + '" loading="lazy" width="1000" height="1000">';
    const dots = photos.length > 1
      ? '<div class="card__dots">' + photos.map(function (_, i) {
          return '<button type="button" class="card__dot' + (i === 0 ? ' is-on' : '') +
            '" data-dot="' + i + '" aria-label="صورة ' + (i + 1) + '"></button>';
        }).join('') + '</div>'
      : '<div class="card__dots" aria-hidden="true"></div>';
    const specs = (p.specs || []).slice(0, 2);
    const specRow = specs.length
      ? '<div class="card__specs">' + specs.map(function (x) { return '<span class="spec">' + esc(x) + '</span>'; }).join('') + '</div>'
      : '<div class="card__specs" aria-hidden="true"></div>';
    const simple = !(p.options && p.options.length);
    const ctl = simple
      ? '<div class="card__ctl" data-ctl="' + esc(p.id) + '" data-mode="idle">' +
          '<button class="card__plus" type="button" data-add="' + esc(p.id) + '" aria-label="ضيف ' + esc(p.name) + ' للسلة">' + plusSvg() + '</button>' +
        '</div>'
      : '<div class="card__ctl" data-ctl="' + esc(p.id) + '" data-mode="idle">' +
          '<a class="card__plus" href="product.html?id=' + encodeURIComponent(p.id) + '" aria-label="اختار ' + esc(p.name) + '">' + plusSvg() + '</a>' +
        '</div>';
    return '' +
      '<article class="' + cls + '" data-pid="' + esc(p.id) + '">' +
        '<div class="card__media">' +
          '<a class="card__pic" href="product.html?id=' + encodeURIComponent(p.id) + '" aria-label="' + esc(p.name) + '">' + img + '</a>' +
          '<button class="card__wish" type="button" data-wish="' + esc(p.id) + '" aria-pressed="false" aria-label="حطها في المفضلة">' + heartSvg(false) + '</button>' +
          (videoOf(p) ? '<video class="card__video" muted loop playsinline preload="none" data-src="' + esc(videoOf(p).card || videoOf(p).src) + '" aria-hidden="true" tabindex="-1"></video>' +
            '<button class="card__play" type="button" aria-label="شغّل فيديو ' + esc(p.name) + '">' + playSvg() + '</button>' : '') +
          ctl +
        '</div>' +
        dots +
        '<a class="card__txt" href="product.html?id=' + encodeURIComponent(p.id) + '">' +
          '<h3 class="card__name">' + esc(p.name) + '</h3>' +
          priceHtml(p) +
          specRow +
          '<p class="card__short">' + esc(shortOf(p)) + '</p>' +
        '</a>' +
      '</article>';
  }

  /* Grid clips: a card's video only starts when that card is actually on screen.
     Nothing is downloaded until then (preload=none, src set on demand), and at
     most six run at once; if a phone ever struggles, the clip furthest from the
     middle of the screen stops first, so whatever the customer is looking at
     keeps playing. */
  let cardVideos = [];
  let cardVidIO = null;
  function pauseAllCardVideos(except) {
    cardVideos.forEach(function (v) { if (v !== except && !v.paused) v.pause(); });
  }
  function cardPlayBtn(v) {
    const media = v ? v.parentElement : null;
    return media ? media.querySelector('.card__play') : null;
  }
  function markBlocked(v) {
    const btn = cardPlayBtn(v);
    if (btn) btn.classList.add('is-on');
  }
  function clearBlocked(v) {
    const btn = cardPlayBtn(v);
    if (btn) btn.classList.remove('is-on');
  }
  function playCardVideo(v) {
    if (!v) return;
    if (!v.getAttribute('src')) v.setAttribute('src', v.getAttribute('data-src'));
    const running = cardVideos.filter(function (x) { return !x.paused && x !== v; });
    if (running.length >= 6) {
      const mid = window.innerHeight / 2;
      let far = null, farD = -1;
      running.forEach(function (x) {
        const r = x.getBoundingClientRect();
        const d = Math.abs((r.top + r.bottom) / 2 - mid);
        if (d > farD) { farD = d; far = x; }
      });
      if (far) far.pause();
    }
    const pr = v.play();
    if (pr && pr.catch) pr.catch(function () { markBlocked(v); });
    // if the clip still has not started a moment later, offer the play control
    setTimeout(function () { if (v.paused) markBlocked(v); }, 1800);
  }
  function wireCardVideos(root) {
    if (cardVidIO) { cardVidIO.disconnect(); cardVidIO = null; }
    cardVideos = $$('.card__video', root);
    if (!cardVideos.length) return;
    cardVideos.forEach(function (v) {
      v.addEventListener('playing', function () { v.classList.add('is-on'); clearBlocked(v); });
      v.addEventListener('pause', function () { v.classList.remove('is-on'); });
      const btn = cardPlayBtn(v);
      if (btn) {
        btn.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          playCardVideo(v);
        });
      }
    });
    if (!('IntersectionObserver' in window)) return;
    cardVidIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        const v = en.target;
        if (en.isIntersecting && en.intersectionRatio >= 0.6) playCardVideo(v);
        else if (!v.paused) v.pause();
      });
    }, { threshold: [0, 0.6, 1] });
    cardVideos.forEach(function (v) { cardVidIO.observe(v); });
  }
  function stopCardVideo(card) {
    const v = card ? card.querySelector('.card__video') : null;
    if (v) { v.pause(); v.classList.remove('is-on'); }
  }

  async function paintGrid() {
    const grid = $('#grid');
    const list = activeCat === 'all' ? all
      : activeCat === 'favorites' ? all.filter(function (p) { return wish.indexOf(p.id) >= 0; })
      : all.filter(function (p) { return p.cat === activeCat; });
    if (!list.length) {
      grid.innerHTML = '<div class="empty" style="grid-column:1/-1">' +
        (activeCat === 'favorites' ? 'مفيش حاجة في المفضلة لسه. دوس على القلب في أي قطعة وهتلاقيها هنا.' : 'مفيش قطع في القسم ده دلوقتي.') + '</div>';
      return;
    }
    // resolve any Firestore-stored photos first
    const thumbs = await Promise.all(list.map(function (p) { return Store.photoOf(p); }));
    grid.innerHTML = list.map(function (p, i) { return cardHtml(p, thumbs[i]); }).join('');
    wireCardVideos(grid);
    requestAnimationFrame(function () {
      $$('.card.fade-up', grid).forEach(function (el, i) {
        el.style.transitionDelay = Math.min(i, 7) * 45 + 'ms';
        el.classList.add('is-in');
      });
    });
  }

  function paintCats() {
    const box = $('#cats');
    if (!box) return;
    const items = [{ key: 'all', ar: 'الكل' }].concat(window.LaBelle.CATEGORIES).concat([{ key: 'favorites', ar: 'المفضلة' }]);
    box.innerHTML = items.map(function (c) {
      const on = c.key === activeCat ? ' is-active' : '';
      return '<button class="chip' + on + '" data-cat="' + c.key + '" role="tab">' + esc(c.ar) + '</button>';
    }).join('');
    box.addEventListener('click', function (e) {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      activeCat = b.getAttribute('data-cat');
      $$('.chip', box).forEach(function (c) { c.classList.toggle('is-active', c === b); });
      paintGrid();
    });
  }

  let io;
  function observeFade() {
    if (!('IntersectionObserver' in window)) {
      $$('.fade-up').forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    if (io) io.disconnect();
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    $$('.fade-up').forEach(function (el) { io.observe(el); });
    // safety net: never leave content invisible if the observer cannot fire
    setTimeout(function () {
      $$('.fade-up:not(.is-in)').forEach(function (el) { el.classList.add('is-in'); });
    }, 1200);
  }

  /* ---------- product page ---------- */
  function catLabel(key) {
    const c = (window.LaBelle.CATEGORIES || []).find(function (x) { return x.key === key; });
    return c ? c.ar : 'المجموعة';
  }

  function paintPdp(p) {
    const root = $('#pdp');
    const photos = (p.photos || []).slice();
    const vid = videoOf(p);
    const slideN = photos.length + (vid ? 1 : 0);
    const opts = p.options || [];
    let chosen = {};
    let qty = 1;


    root.innerHTML = '' +
      '<div class="gallery">' +
        '<div class="gallery__main" id="galMain" data-slide="' + (vid ? 'video' : 'photo') + '">' +
          (vid ? '<video id="pdpVideo" class="gallery__video" muted loop playsinline autoplay preload="metadata" poster="' + esc(vid.poster) + '" width="720" height="900"><source src="' + esc(vid.src) + '" type="video/mp4"></video>' +
            '<button class="pdp__play" id="pdpPlay" type="button" aria-label="شغّل فيديو ' + esc(p.name) + '">' + playSvg() + '</button>' : '') +
          '<img id="pdpImg" alt="' + esc(p.name) + '" width="1000" height="1000">' +
          (slideN > 1 ? '<div class="gallery__dots" id="dots">' + Array.apply(null, Array(slideN)).map(function (_, i) {
            return '<span class="dot' + (i === 0 ? ' is-on' : '') + '"></span>';
          }).join('') + '</div>' : '') +
        '</div>' +
        (slideN > 1 ? '<div class="gallery__thumbs" id="thumbs"></div>' : '') +
      '</div>' +
      '<div class="pdp__info">' +
        '<p class="pdp__cat">' + esc(catLabel(p.cat)) + '</p>' +
        '<h1 class="pdp__title">' + esc(p.name) + '</h1>' +
        '<div class="pdp__price' + (p.price == null ? ' pdp__price--ask' : '') + '">' +
          (p.price == null ? 'السعر عند الطلب · <a id="priceAsk" target="_blank" rel="noopener">اسأل عنه على واتساب</a>' : money(p.price)) +
        '</div>' +
        '<p class="pdp__desc">' + esc(p.desc) + '</p>' +
        '<div class="pdp__trust">' +
          '<div class="trust__item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17.5" cy="18" r="1.6"/></svg><span>التوصيل مجاني</span></div>' +
          '<div class="trust__item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/></svg><span>الدفع عند الاستلام</span></div>' +
          '<div class="trust__item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/></svg><span>معاينة قبل الدفع</span></div>' +
        '</div>' +
        ((p.specs || []).length ? '<div class="pdp__specs">' + p.specs.map(function (x) { return '<span class="spec">' + esc(x) + '</span>'; }).join('') + '</div>' : '') +
        opts.map(function (o, oi) {
          return '<div class="opt" data-opt="' + oi + '">' +
            '<div class="opt__label">' + esc(o.label) + '</div>' +
            '<div class="opt__values">' + (o.values || []).map(function (v) {
              return '<button class="opt__btn" data-val="' + esc(v) + '">' + esc(v) + '</button>';
            }).join('') + '</div></div>';
        }).join('') +
        '<div class="opt"><div class="opt__label">الكمية</div>' +
          '<div class="qty"><button id="qMinus" aria-label="تقليل">&minus;</button><span id="qVal">1</span><button id="qPlus" aria-label="زيادة">+</button></div>' +
        '</div>' +
        '<div class="pdp__actions">' +
          '<button class="btn btn--gold" id="addBtn">ضيف للسلة</button>' +
          '<a class="btn btn--ghost" id="askBtn" target="_blank" rel="noopener">اسأل على واتساب</a>' +
          '<button class="btn btn--ghost" id="shareBtn" type="button">شير على واتساب</button>' +
        '</div>' +
      '</div>';

    // gallery slides: the clip first when the product has one, then the photos
    const galMain = $('#galMain');
    const pdpVideo = $('#pdpVideo');
    const main = $('#pdpImg');
    const thumbs = $('#thumbs');
    const dots = $$('.gallery__dots .dot', root);
    Store.resolvePhoto(photos[0]).then(function (src) { if (src) main.src = src; });

    function showSlide(idx) {
      const isVideo = !!vid && idx === 0;
      const pi = vid ? idx - 1 : idx;
      if (galMain) galMain.setAttribute('data-slide', isVideo ? 'video' : 'photo');
      if (pdpVideo) {
        if (isVideo) { try { pdpVideo.play(); } catch (e) {} } else { pdpVideo.pause(); }
      }
      if (!isVideo && pi >= 0 && photos[pi]) {
        Store.resolvePhoto(photos[pi]).then(function (src) { if (src) main.src = src; });
      }
      if (dots.length) dots.forEach(function (d, di) { d.classList.toggle('is-on', di === idx); });
      if (thumbs) $$('.gallery__thumb', thumbs).forEach(function (x, xi) { x.classList.toggle('is-active', xi === idx); });
    }

    if (thumbs) {
      if (vid) {
        const vb = document.createElement('button');
        vb.className = 'gallery__thumb gallery__thumb--video is-active';
        vb.type = 'button';
        vb.setAttribute('aria-label', 'فيديو ' + p.name);
        vb.innerHTML = '<img src="' + esc(vid.poster) + '" alt="" width="64" height="64">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
        vb.addEventListener('click', function () { showSlide(0); });
        thumbs.appendChild(vb);
      }
      photos.forEach(function (ref, i) {
        const b = document.createElement('button');
        const si = vid ? i + 1 : i;
        b.className = 'gallery__thumb' + ((!vid && i === 0) ? ' is-active' : '');
        b.type = 'button';
        thumbs.appendChild(b);
        Store.resolvePhoto(ref).then(function (src) {
          if (src) b.innerHTML = '<img src="' + src + '" alt="' + esc(p.name) + ' — صورة ' + (i + 1) + '" width="64" height="64">';
        });
        b.addEventListener('click', function () { showSlide(si); });
      });
    }

    if (pdpVideo) {
      const pdpPlay = $('#pdpPlay');
      const blockPdp = function () { if (pdpPlay) pdpPlay.classList.add('is-on'); };
      const clearPdp = function () { if (pdpPlay) pdpPlay.classList.remove('is-on'); };
      pdpVideo.addEventListener('playing', clearPdp);
      const kick = pdpVideo.play();
      if (kick && kick.catch) kick.catch(blockPdp);
      setTimeout(function () { if (pdpVideo.paused) blockPdp(); }, 1800);
      if (pdpPlay) {
        pdpPlay.addEventListener('click', function (e) {
          e.preventDefault();
          e.stopPropagation();
          const r = pdpVideo.play();
          if (r && r.catch) r.catch(blockPdp);
        });
      }
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (ents) {
          ents.forEach(function (en) {
            if (!en.isIntersecting) { pdpVideo.pause(); }
            else if (galMain && galMain.getAttribute('data-slide') === 'video') { try { pdpVideo.play(); } catch (e) {} }
          });
        }, { threshold: 0.25 }).observe(pdpVideo);
      }
      pdpVideo.addEventListener('error', function () {
        if (galMain) galMain.setAttribute('data-slide', 'photo');
      });
    }

    // options
    $$('.opt[data-opt]', root).forEach(function (box) {
      box.addEventListener('click', function (e) {
        const b = e.target.closest('[data-val]');
        if (!b) return;
        const oi = Number(box.getAttribute('data-opt'));
        chosen[opts[oi].label] = b.getAttribute('data-val');
        $$('.opt__btn', box).forEach(function (x) { x.classList.toggle('is-active', x === b); });
      });
    });

    // quantity
    const qVal = $('#qVal');
    const qMinus = $('#qMinus');
    function paintQty() {
      qVal.textContent = qty;
      qMinus.disabled = qty <= 1;
    }
    qMinus.addEventListener('click', function () { if (qty <= 1) return; qty -= 1; paintQty(); });
    $('#qPlus').addEventListener('click', function () { qty += 1; paintQty(); });
    paintQty();

    function add() {
      const missing = opts.filter(function (o) { return !chosen[o.label]; });
      if (missing.length) { toast('اختار ' + missing[0].label + ' الأول'); return; }
      addToCart({
        id: p.id,
        name: p.name,
        price: p.price,
        photo: photos[0] || '',
        opts: chosen,
        qty: qty
      });
      openCart();
    }

    $('#addBtn').addEventListener('click', add);

    const askMsg = 'مرحبًا La Belle 🌿\nعندي سؤال على: ' + p.name + '\n' + location.href.split('?')[0] + '?id=' + encodeURIComponent(p.id);
    const askUrl = 'https://wa.me/' + CFG.whatsapp + '?text=' + encodeURIComponent(askMsg);
    $('#askBtn').href = askUrl;
    const priceAsk = $('#priceAsk');
    if (priceAsk) priceAsk.href = askUrl;
    // back controls (product page header + cart drawer)
    $$('.js-back').forEach(function (b) {
      b.addEventListener('click', function () {
        if (window.history.length > 1) window.history.back();
        else window.location.href = 'index.html';
      });
    });

    // bottom tab bar
    const tabCart = $('#tabCart');
    if (tabCart) tabCart.addEventListener('click', function () {
      if ($('#cart')) openCart();
      else window.location.href = 'index.html#cart';
    });
    const tabWish = $('#tabWish');
    if (tabWish && !$('#grid')) tabWish.addEventListener('click', function () { window.location.href = 'index.html#products'; });
    else if (tabWish) tabWish.addEventListener('click', function () {
      activeCat = 'favorites';
      const box = $('#cats');
      if (box) $$('.chip', box).forEach(function (c) { c.classList.toggle('is-active', c.getAttribute('data-cat') === 'favorites'); });
      paintGrid();
      const g = $('#products');
      if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    const tabCats = $('#tabCats');
    if (tabCats && !$('#grid')) tabCats.addEventListener('click', function () { window.location.href = 'index.html#products'; });
    else if (tabCats) tabCats.addEventListener('click', function () {
      const g = $('#products');
      if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    const shareBtn = $('#shareBtn');
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        const url = location.href.split('?')[0] + '?id=' + encodeURIComponent(p.id);
        const txt = p.name + '\n' + url;
        window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank', 'noopener');
      });
    }
    const fab = $('#fabWa');
    if (fab) fab.href = askUrl;

    // sticky buy bar (phones): price + add, shown once the main button scrolls away
    const bar = $('#buybar');
    const barPrice = $('#buybarPrice');
    const barAdd = $('#buybarAdd');
    if (bar && barPrice && barAdd) {
      barPrice.innerHTML = (p.price == null ? 'السعر عند الطلب' : money(p.price)) + '<small>' + esc(p.name) + '</small>';
      barAdd.addEventListener('click', add);
      const btn = $('#addBtn');
      function syncBar() {
        if (!btn || !btn.isConnected) return;
        const on = btn.getBoundingClientRect().bottom < 0;
        bar.classList.toggle('is-on', on);
        const f = $('#fabWa');
        if (f) f.classList.toggle('is-hidden', on);
      }
      window.addEventListener('scroll', syncBar, { passive: true });
      window.addEventListener('resize', syncBar);
      syncBar();
    }

    paintRelated(p);
  }

  function paintRelated(current) {
    const box = $('#related');
    const rail = $('#relatedRail');
    if (!box || !rail || !all.length) return;
    const same = all.filter(function (x) { return x.id !== current.id && x.cat === current.cat; });
    const rest = all.filter(function (x) { return x.id !== current.id && x.cat !== current.cat; });
    const list = same.concat(rest).slice(0, 6);
    if (!list.length) return;
    Promise.all(list.map(function (p) { return Store.photoOf(p); })).then(function (thumbs) {
      rail.innerHTML = list.map(function (p, i) { return cardHtml(p, thumbs[i], false); }).join('');
      box.hidden = false;
    });
  }

  /* ---------- boot ---------- */
  async function boot() {
    const y = $('#year');
    if (y) y.textContent = new Date().getFullYear();
    const wa = $('#footWa');
    if (wa) wa.href = 'https://wa.me/' + CFG.whatsapp;
    const pwa = $('#pageWa');
    if (pwa) pwa.href = 'https://wa.me/' + CFG.whatsapp;

    bindCart();
    bindCardActions();
    paintWishes();
    paintCart();
    if (location.hash === '#cart') openCart();

    // header over the hero turns solid once the page scrolls
    const head = $('#siteHead');
    if (head && head.classList.contains('site-head--over')) {
      const onScroll = function () { head.classList.toggle('is-solid', window.scrollY > 60); };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }
    // back controls (product page header + cart drawer)
    $$('.js-back').forEach(function (b) {
      b.addEventListener('click', function () {
        if (window.history.length > 1) window.history.back();
        else window.location.href = 'index.html';
      });
    });

    // bottom tab bar
    const tabCart = $('#tabCart');
    if (tabCart) tabCart.addEventListener('click', function () {
      if ($('#cart')) openCart();
      else window.location.href = 'index.html#cart';
    });
    const tabWish = $('#tabWish');
    if (tabWish && !$('#grid')) tabWish.addEventListener('click', function () { window.location.href = 'index.html#products'; });
    else if (tabWish) tabWish.addEventListener('click', function () {
      activeCat = 'favorites';
      const box = $('#cats');
      if (box) $$('.chip', box).forEach(function (c) { c.classList.toggle('is-active', c.getAttribute('data-cat') === 'favorites'); });
      paintGrid();
      const g = $('#products');
      if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    const tabCats = $('#tabCats');
    if (tabCats && !$('#grid')) tabCats.addEventListener('click', function () { window.location.href = 'index.html#products'; });
    else if (tabCats) tabCats.addEventListener('click', function () {
      const g = $('#products');
      if (g) g.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    const fab = $('#fabWa');
    if (fab && !fab.getAttribute('href')) fab.href = 'https://wa.me/' + CFG.whatsapp;

    const pdpRoot = $('#pdp');
    const grid = $('#grid');
    const wantedId = new URLSearchParams(location.search).get('id');
    let paintedId = null;

    // first paint from the catalogue that ships with the site: no waiting on the network
    all = Store.seed.slice();
    if (grid) {
      const hint = $('#countHint');
      if (hint) hint.textContent = all.length + ' قطعة';
      paintCats();
      paintGrid();
    }
    if (pdpRoot) {
      const first = all.find(function (x) { return x.id === wantedId; });
      if (first) { paintPdp(first); paintedId = first.id; }
    }

    // then the live copy from Firestore
    const fresh = await Store.load();
    if (Store.source === 'firestore') {
      all = fresh;
      if (grid) {
        const hint = $('#countHint');
        if (hint) hint.textContent = all.length + ' قطعة';
        paintGrid();
      }
    }

    if (pdpRoot) {
      const p = all.find(function (x) { return x.id === wantedId; });
      if (!p) {
        if (!paintedId) pdpRoot.innerHTML = '<div class="empty" style="grid-column:1/-1">القطعة دي مش موجودة أو اتشالت.<br><br><a class="btn btn--ghost" href="index.html#products" style="width:auto">ارجع للمجموعة</a></div>';
        return;
      }
      if (p.id !== paintedId) {
        document.title = p.name + ' — La Belle';
        paintPdp(p);
      }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
