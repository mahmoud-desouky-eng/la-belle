/* La Belle — catalogue, and the small Firestore layer that sits under it.
   No SDK, no build step: plain REST calls so the site stays a set of static files. */
(function () {
  const CFG = window.LA_BELLE || {};

  const CATEGORIES = [
    { key: 'rings', ar: 'خواتم' },
    { key: 'earrings', ar: 'حلق' },
    { key: 'necklaces', ar: 'عقود' },
    { key: 'pendants', ar: 'دلايات' }
  ];

  /* The starting catalogue: his own photos, his own words. No price is invented —
     placeholder prices set 2026-12-06 so the store shows real numbers; he will replace them with real ones from the admin. */
  const SEED = [
    {
      id: 'ring-set-stone',
      name: 'طقم خواتم بحجر',
      cat: 'rings',
      price: 450,
      photos: ['ring-2.jpg', 'ring-1.jpg'],
      desc: 'طقم من ثلاث خواتم: خاتم عريض أملس، وخاتمين بحجر شفاف كبير محاط بأحجار صغيرة على الجانبين. تصميم هادي ينفع للبس اليومي والمناسبات.',
      short: 'خواتم بحجر شفاف، طلاء دهبي',
      specs: ['طلاء دهبي', '٣ خواتم', 'حجر شفاف'],
      options: [{ label: 'المقاس', values: ['16', '17', '18'] }],
      visible: true,
      sort: 1
    },
    {
      id: 'card-shells',
      name: 'كارت حلق أصداف ونجوم',
      cat: 'earrings',
      price: 180,
      photos: ['earrings-shells.jpg'],
      desc: 'كارت فيه ست قطع: حلقين بنقشة صدفة، وحلقين على شكل نجمة بحر، وحلقين صغيرين بنقشة صدفة. ستانلس ستيل بطلاء ذهبي.',
      short: 'أصداف ونجوم، ستانلس ستيل',
      specs: ['ستانلس ستيل', '٦ قطع', 'طلاء دهبي'],
      options: [],
      visible: true,
      sort: 2
    },
    {
      id: 'card-rose',
      name: 'كارت حلق هووب ووردة',
      cat: 'earrings',
      price: 200,
      photos: ['earrings-rose.jpg'],
      desc: 'حلقين هووب رفيعين، وحلقين على شكل وردة، وحلقين بأحجار كريستال. ستانلس ستيل بطلاء ذهبي.',
      short: 'هووب ووردة، ستانلس ستيل',
      specs: ['ستانلس ستيل', '٦ قطع', 'كريستال'],
      options: [],
      visible: true,
      sort: 3
    },
    {
      id: 'card-butterfly',
      name: 'كارت حلق فراشة وكريستال',
      cat: 'earrings',
      price: 220,
      photos: ['earrings-butterfly.jpg'],
      desc: 'حلقين على شكل فراشة بأحجار كريستال، وحلقين كريستال صغيرين، وحلقين هووب عريضين. ستانلس ستيل بطلاء ذهبي.',
      short: 'فراشة وكريستال، ستانلس ستيل',
      specs: ['ستانلس ستيل', '٦ قطع', 'كريستال'],
      options: [],
      visible: true,
      sort: 4
    },
    {
      id: 'card-hoops-six',
      name: 'كارت ست حلقان هووب',
      cat: 'earrings',
      price: 250,
      photos: ['earrings-hoops.jpg'],
      desc: 'ست حلقان هووب بنقشات مختلفة: ملساء، ومشطّفة، ومزخرفة بزهرة. ستانلس ستيل بطلاء ذهبي.',
      short: 'ست حلقان هووب، ستانلس ستيل',
      specs: ['ستانلس ستيل', '٦ قطع', 'طلاء دهبي'],
      options: [],
      visible: true,
      sort: 5
    },
    {
      id: 'card-enamel',
      name: 'كارت حلق كريستال وفراشة',
      cat: 'earrings',
      price: 220,
      photos: ['earrings-enamel.jpg'],
      desc: 'حلقين كريستال، وحلقين هووب صغيرين، وحلقين فراشة بجناح إيناميل كريمي. ستانلس ستيل بطلاء ذهبي.',
      short: 'كريستال وفراشة، ستانلس ستيل',
      specs: ['ستانلس ستيل', '٦ قطع', 'إيناميل'],
      options: [],
      visible: true,
      sort: 6
    },
    {
      id: 'necklace-layered',
      name: 'عقد ساتلايت بخمس أطوال',
      cat: 'necklaces',
      price: 350,
      photos: ['necklaces-layered.jpg'],
      desc: 'عقد ساتلايت بطلاء ذهبي، متوفر بخمسة أطوال مختلفة. ابعتلنا الطول اللي يعجبك على واتساب وأكد معاك.',
      short: 'عقد ساتلايت، طلاء دهبي',
      specs: ['طلاء دهبي', '٥ أطوال', 'ساتلايت'],
      options: [],
      visible: true,
      sort: 7
    },
    {
      id: 'necklace-lariat',
      name: 'عقد ساتلايت لارييت',
      cat: 'necklaces',
      price: 300,
      photos: ['necklace-lariat.jpg'],
      desc: 'عقد ساتلايت طويل بيتلبس لارييت بدلاية ساقطة، بطلاء ذهبي. الصورة على موديل لتوضيح الطول.',
      short: 'عقد لارييت، طلاء دهبي',
      specs: ['طلاء دهبي', 'لارييت', 'سلسلة رفيعة'],
      options: [],
      visible: true,
      sort: 8
    },
    {
      id: 'pendant-sun-moon',
      name: 'دلاية شمس وقمر',
      cat: 'pendants',
      price: 280,
      photos: ['pendants-1.jpg', 'pendants-2.jpg'],
      desc: 'دلايتين: شمس بطلاء ذهبي بأحجار كريستال، وقمر بطلاء فضي بأحجار زرقاء، مع سلسلة رفيعة.',
      short: 'دلاية شمس وقمر، دهبي وفضي',
      specs: ['ذهبي وفضي', 'دلايتين', 'كريستال'],
      options: [{ label: 'الموديل', values: ['الشمس — ذهبي', 'القمر — فضي'] }],
      visible: true,
      sort: 9
    }
  ];

  /* ---------- Firestore REST ---------- */

  function projectPath() {
    const fb = CFG.firebase;
    if (!fb || !fb.projectId || !fb.apiKey) return null;
    return 'https://firestore.googleapis.com/v1/projects/' + fb.projectId + '/databases/(default)/documents';
  }

  function decode(v) {
    if (!v || typeof v !== 'object') return null;
    if ('stringValue' in v) return v.stringValue;
    if ('integerValue' in v) return Number(v.integerValue);
    if ('doubleValue' in v) return Number(v.doubleValue);
    if ('booleanValue' in v) return v.booleanValue;
    if ('nullValue' in v) return null;
    if ('timestampValue' in v) return v.timestampValue;
    if ('arrayValue' in v) return (v.arrayValue.values || []).map(decode);
    if ('mapValue' in v) return decodeFields(v.mapValue.fields || {});
    return null;
  }

  function decodeFields(fields) {
    const out = {};
    Object.keys(fields).forEach(function (k) { out[k] = decode(fields[k]); });
    return out;
  }

  function encode(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === 'string') return { stringValue: v };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
    if (typeof v === 'object') return { mapValue: { fields: encodeFields(v) } };
    return { nullValue: null };
  }

  function encodeFields(obj) {
    const out = {};
    Object.keys(obj).forEach(function (k) { out[k] = encode(obj[k]); });
    return out;
  }

  function fromDoc(doc) {
    const id = doc.name.split('/').pop();
    const p = decodeFields(doc.fields || {});
    return {
      id: id,
      name: p.name || '',
      cat: p.cat || 'earrings',
      price: typeof p.price === 'number' ? p.price : null,
      photos: Array.isArray(p.photos) ? p.photos : [],
      desc: p.desc || '',
      options: Array.isArray(p.options) ? p.options.filter(Boolean) : [],
      visible: p.visible !== false,
      sort: typeof p.sort === 'number' ? p.sort : 99,
      specs: Array.isArray(p.specs) ? p.specs.filter(Boolean) : [],
      short: p.short || '',
      kind: p.kind || 'product',
      code: p.code || '',
      type: p.type === 'fixed' ? 'fixed' : 'percent',
      value: typeof p.value === 'number' ? p.value : null,
      minOrder: typeof p.minOrder === 'number' ? p.minOrder : null,
      expires: p.expires || null,
      active: p.active !== false
    };
  }

  function toDoc(p) {
    return encodeFields({
      name: p.name || '',
      cat: p.cat || 'earrings',
      price: typeof p.price === 'number' ? p.price : null,
      photos: p.photos || [],
      desc: p.desc || '',
      short: p.short || '',
      specs: (p.specs || []).filter(Boolean),
      options: (p.options || []).map(function (o) { return { label: o.label || '', values: o.values || [] }; }),
      visible: p.visible !== false,
      sort: typeof p.sort === 'number' ? p.sort : 99
    });
  }

  async function timedFetch(url, opts, ms) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, ms || 6000) : null;
    try {
      return await fetch(url, Object.assign({}, opts, ctrl ? { signal: ctrl.signal } : {}));
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  async function listProducts(token) {
    const base = projectPath();
    if (!base) throw new Error('no-firebase');
    const url = base + '/products?key=' + encodeURIComponent(CFG.firebase.apiKey) + '&pageSize=300';
    const headers = token ? { Authorization: 'Bearer ' + token } : {};
    const res = await timedFetch(url, { headers: headers }, 6000);
    if (!res.ok) throw new Error('firestore ' + res.status);
    const json = await res.json();
    return (json.documents || []).map(fromDoc);
  }

  async function putProduct(product, token, isNew) {
    const base = projectPath();
    if (!base) throw new Error('no-firebase');
    const key = '?key=' + encodeURIComponent(CFG.firebase.apiKey);
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const body = JSON.stringify({ fields: toDoc(product) });
    const res = isNew
      ? await fetch(base + '/products' + key + '&documentId=' + encodeURIComponent(product.id), { method: 'POST', headers: headers, body: body })
      : await fetch(base + '/products/' + encodeURIComponent(product.id) + key, { method: 'PATCH', headers: headers, body: body });
    if (!res.ok) throw new Error('firestore ' + res.status + ' ' + (await res.text()).slice(0, 180));
    return fromDoc(await res.json());
  }

  async function deleteProduct(id, token) {
    const base = projectPath();
    if (!base) throw new Error('no-firebase');
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    const res = await fetch(base + '/products/' + encodeURIComponent(id) + '?key=' + encodeURIComponent(CFG.firebase.apiKey), { method: 'DELETE', headers: headers });
    if (!res.ok) throw new Error('firestore ' + res.status);
  }

  /* Discount codes live in the products collection (the only one the site may read
     without a token), flagged kind:'code' so the catalogue filters them out. */
  async function putCode(code, token) {
    const base = projectPath();
    if (!base) throw new Error('no-firebase');
    const key = '?key=' + encodeURIComponent(CFG.firebase.apiKey);
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const id = String(code.code || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!id) throw new Error('الكود فاضي');
    const body = JSON.stringify({ fields: encodeFields({
      kind: 'code',
      code: id,
      type: code.type === 'fixed' ? 'fixed' : 'percent',
      value: Number(code.value) || 0,
      minOrder: code.minOrder ? Number(code.minOrder) : null,
      expires: code.expires || null,
      active: code.active !== false,
      sort: 0,
      visible: true
    }) });
    const res = await fetch(base + '/products/' + encodeURIComponent(id) + key, { method: 'PATCH', headers: headers, body: body });
    if (!res.ok) throw new Error('firestore ' + res.status + ' ' + (await res.text()).slice(0, 160));
    return fromDoc(await res.json());
  }

  /* Photos added from the admin page: compressed JPEG kept as base64 in its own
     document, referenced from the product as "img:<docId>". Spark has no Storage. */
  async function putImage(dataUrl, token) {
    const base = projectPath();
    if (!base) throw new Error('no-firebase');
    const id = 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    const res = await fetch(base + '/images?key=' + encodeURIComponent(CFG.firebase.apiKey) + '&documentId=' + id, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({ fields: { data: { stringValue: dataUrl } } })
    });
    if (!res.ok) throw new Error('firestore ' + res.status);
    return 'img:' + id;
  }

  const imageCache = {};

  async function resolvePhoto(ref) {
    if (!ref) return '';
    if (ref.indexOf('img:') !== 0) return ref;
    const id = ref.slice(4);
    if (imageCache[id]) return imageCache[id];
    const base = projectPath();
    if (!base) return '';
    try {
      const res = await timedFetch(base + '/images/' + id + '?key=' + encodeURIComponent(CFG.firebase.apiKey), {}, 8000);
      if (!res.ok) return '';
      const json = await res.json();
      const data = (json.fields && json.fields.data && json.fields.data.stringValue) || '';
      imageCache[id] = data;
      return data;
    } catch (e) {
      return '';
    }
  }

  /* ---------- public store API ---------- */

  const Store = {
    categories: CATEGORIES,
    seed: SEED,
    source: 'seed',
    error: null,

    isConfigured: function () { return !!projectPath(); },

    async load() {
      this.error = null;
      if (!this.isConfigured()) {
        this.source = 'seed';
        return SEED.slice();
      }
      try {
        let list = await listProducts();
        list = list.filter(function (p) { return p.kind !== 'code' && p.visible !== false; });
        if (!list.length) {
          this.source = 'seed';
          return SEED.slice();
        }
        list.sort(function (a, b) { return a.sort - b.sort; });
        this.source = 'firestore';
        return list;
      } catch (e) {
        this.error = e.message;
        this.source = 'seed';
        return SEED.slice();
      }
    },

    async loadAllForAdmin(token) {
      const list = await listProducts(token);
      const items = list.filter(function (p) { return p.kind !== 'code'; });
      items.sort(function (a, b) { return a.sort - b.sort; });
      return items;
    },

    async codes(token) {
      const list = await listProducts(token);
      return list.filter(function (p) { return p.kind === 'code'; });
    },

    saveCode: putCode,

    save: putProduct,
    remove: deleteProduct,
    uploadImage: putImage,
    resolvePhoto: resolvePhoto,
    photoOf: async function (product) {
      const first = (product.photos || [])[0];
      return resolvePhoto(first);
    }
  };

  /* Product clips: one per product, shown first in the product gallery.
     The files sit next to the site as video-<id>.mp4 with a poster video-<id>.jpg. */
  const VIDEOS = {
    'ring-set-stone': { src: 'video-ring-set-stone-v2.mp4', poster: 'video-ring-set-stone-v2.jpg', card: 'video-ring-set-stone-v2-card.mp4' },
    'card-enamel': { src: 'video-card-enamel-v2.mp4', poster: 'video-card-enamel-v2.jpg', card: 'video-card-enamel-v2-card.mp4' },
    'card-rose': { src: 'video-card-rose-v2.mp4', poster: 'video-card-rose-v2.jpg', card: 'video-card-rose-v2-card.mp4' },
    'necklace-layered': { src: 'video-necklace-layered-v2.mp4', poster: 'video-necklace-layered-v2.jpg', card: 'video-necklace-layered-v2-card.mp4' },
    'pendant-sun-moon': { src: 'video-pendant-sun-moon-v2.mp4', poster: 'video-pendant-sun-moon-v2.jpg', card: 'video-pendant-sun-moon-v2-card.mp4' },
    'card-hoops-six': { src: 'video-card-hoops-six-v2.mp4', poster: 'video-card-hoops-six-v2.jpg', card: 'video-card-hoops-six-v2-card.mp4' },
    'card-shells': { src: 'video-card-shells-v2.mp4', poster: 'video-card-shells-v2.jpg', card: 'video-card-shells-v2-card.mp4' },
    'card-butterfly': { src: 'video-card-butterfly-v2.mp4', poster: 'video-card-butterfly-v2.jpg', card: 'video-card-butterfly-v2-card.mp4' }
  };

  window.LaBelle = window.LaBelle || {};
  window.LaBelle.Store = Store;
  window.LaBelle.VIDEOS = VIDEOS;
  window.LaBelle.CATEGORIES = CATEGORIES;
  window.LaBelle.catLabel = function (key) {
    const c = CATEGORIES.find(function (x) { return x.key === key; });
    return c ? c.ar : '';
  };
})();
