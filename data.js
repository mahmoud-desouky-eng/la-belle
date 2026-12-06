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
     price stays null until he sends one, and the store shows "السعر عند الطلب". */
  const SEED = [
    {
      id: 'ring-set-stone',
      name: 'طقم خواتم بحجر',
      cat: 'rings',
      price: null,
      photos: ['ring-2.jpg', 'ring-1.jpg'],
      desc: 'طقم من ثلاث خواتم: خاتم عريض أملس، وخاتمين بحجر شفاف كبير محاط بأحجار صغيرة على الجانبين. تصميم هادي ينفع للبس اليومي والمناسبات.',
      short: 'ثلاث خواتم بحجر شفاف وحبيبات صغيرة، بلون ذهبي.',
      specs: ['٣ خواتم', 'طلاء ذهبي', 'حجر شفاف'],
      options: [{ label: 'المقاس', values: ['16', '17', '18'] }],
      visible: true,
      sort: 1
    },
    {
      id: 'card-shells',
      name: 'كارت حلق أصداف ونجوم',
      cat: 'earrings',
      price: null,
      photos: ['earrings-shells.jpg'],
      desc: 'كارت فيه ست قطع: حلقين بنقشة صدفة، وحلقين على شكل نجمة بحر، وحلقين صغيرين بنقشة صدفة. ستانلس ستيل بطلاء ذهبي.',
      short: 'ست قطع أصداف ونجوم، ستانلس ستيل بطلاء ذهبي.',
      specs: ['٦ قطع', 'ستانلس ستيل', 'طلاء ذهبي'],
      options: [],
      visible: true,
      sort: 2
    },
    {
      id: 'card-rose',
      name: 'كارت حلق هووب ووردة',
      cat: 'earrings',
      price: null,
      photos: ['earrings-rose.jpg'],
      desc: 'حلقين هووب رفيعين، وحلقين على شكل وردة، وحلقين بأحجار كريستال. ستانلس ستيل بطلاء ذهبي.',
      short: 'هووب ووردة وكريستال، ستانلس ستيل بطلاء ذهبي.',
      specs: ['٦ قطع', 'ستانلس ستيل', 'كريستال'],
      options: [],
      visible: true,
      sort: 3
    },
    {
      id: 'card-butterfly',
      name: 'كارت حلق فراشة وكريستال',
      cat: 'earrings',
      price: null,
      photos: ['earrings-butterfly.jpg'],
      desc: 'حلقين على شكل فراشة بأحجار كريستال، وحلقين كريستال صغيرين، وحلقين هووب عريضين. ستانلس ستيل بطلاء ذهبي.',
      short: 'فراشة وكريستال وهووب عريض، ستانلس ستيل بطلاء ذهبي.',
      specs: ['٦ قطع', 'ستانلس ستيل', 'كريستال'],
      options: [],
      visible: true,
      sort: 4
    },
    {
      id: 'card-hoops-six',
      name: 'كارت ست حلقان هووب',
      cat: 'earrings',
      price: null,
      photos: ['earrings-hoops.jpg'],
      desc: 'ست حلقان هووب بنقشات مختلفة: ملساء، ومشطّفة، ومزخرفة بزهرة. ستانلس ستيل بطلاء ذهبي.',
      short: 'ست حلقان هووب بنقشات مختلفة، ستانلس ستيل بطلاء ذهبي.',
      specs: ['٦ قطع', 'ستانلس ستيل', 'طلاء ذهبي'],
      options: [],
      visible: true,
      sort: 5
    },
    {
      id: 'card-enamel',
      name: 'كارت حلق كريستال وفراشة',
      cat: 'earrings',
      price: null,
      photos: ['earrings-enamel.jpg'],
      desc: 'حلقين كريستال، وحلقين هووب صغيرين، وحلقين فراشة بجناح إيناميل كريمي. ستانلس ستيل بطلاء ذهبي.',
      short: 'كريستال وهووب وفراشة إيناميل، ستانلس ستيل بطلاء ذهبي.',
      specs: ['٦ قطع', 'ستانلس ستيل', 'إيناميل'],
      options: [],
      visible: true,
      sort: 6
    },
    {
      id: 'necklace-layered',
      name: 'عقد ساتلايت بخمس أطوال',
      cat: 'necklaces',
      price: null,
      photos: ['necklaces-layered.jpg'],
      desc: 'عقد ساتلايت بطلاء ذهبي، متوفر بخمسة أطوال مختلفة. ابعتلنا الطول اللي يعجبك على واتساب وأكد معاك.',
      short: 'عقد ساتلايت بخمس طبقات وأطوال مختلفة، بلون ذهبي.',
      specs: ['٥ أطوال', 'طلاء ذهبي', 'ساتلايت'],
      options: [],
      visible: true,
      sort: 7
    },
    {
      id: 'necklace-lariat',
      name: 'عقد ساتلايت لارييت',
      cat: 'necklaces',
      price: null,
      photos: ['necklace-lariat.jpg'],
      desc: 'عقد ساتلايت طويل بيتلبس لارييت بدلاية ساقطة، بطلاء ذهبي. الصورة على موديل لتوضيح الطول.',
      short: 'عقد لارييت بأطراف متدلية، بلون ذهبي.',
      specs: ['لارييت', 'طلاء ذهبي', 'سلسلة رفيعة'],
      options: [],
      visible: true,
      sort: 8
    },
    {
      id: 'pendant-sun-moon',
      name: 'دلاية شمس وقمر',
      cat: 'pendants',
      price: null,
      photos: ['pendants-1.jpg', 'pendants-2.jpg'],
      desc: 'دلايتين: شمس بطلاء ذهبي بأحجار كريستال، وقمر بطلاء فضي بأحجار زرقاء، مع سلسلة رفيعة.',
      short: 'دلاية شمس ذهبي ودلاية قمر فضي على سلسلة رفيعة.',
      specs: ['دلايتين', 'كريستال', 'ذهبي وفضي'],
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
      sort: typeof p.sort === 'number' ? p.sort : 99
    };
  }

  function toDoc(p) {
    return encodeFields({
      name: p.name || '',
      cat: p.cat || 'earrings',
      price: typeof p.price === 'number' ? p.price : null,
      photos: p.photos || [],
      desc: p.desc || '',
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
        if (!list.length) {
          this.source = 'seed';
          return SEED.slice();
        }
        list = list.filter(function (p) { return p.visible !== false; });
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
      list.sort(function (a, b) { return a.sort - b.sort; });
      return list;
    },

    save: putProduct,
    remove: deleteProduct,
    uploadImage: putImage,
    resolvePhoto: resolvePhoto,
    photoOf: async function (product) {
      const first = (product.photos || [])[0];
      return resolvePhoto(first);
    }
  };

  window.LaBelle = window.LaBelle || {};
  window.LaBelle.Store = Store;
  window.LaBelle.CATEGORIES = CATEGORIES;
  window.LaBelle.catLabel = function (key) {
    const c = CATEGORIES.find(function (x) { return x.key === key; });
    return c ? c.ar : '';
  };
})();
