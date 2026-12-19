/* mesajUretici: Mesajları parçalardan üretir. Havuzdan çalışır; ileride canlı yapay zekâ ile
   değiştirilebilir (aynı uret/devam arayüzünü sağlayan bir sınıf yeterlidir). Tarayıcıda ve node'da çalışır. */
(function (kok, fab) {
  if (typeof module === 'object' && module.exports) module.exports = fab(require('./rng.js'));
  else kok.MesajUretici = fab(kok.Rng);
})(typeof self !== 'undefined' ? self : this, function (Rng) {

  const TR = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u' };
  const slug = (s) => String(s).toLowerCase().replace(/[çğıöşü]/g, (c) => TR[c]).replace(/[^a-z0-9]+/g, '');
  // Kelime kümesi (benzerlik ölçümü için)
  const kelimeler = (m) => new Set(String(m).toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((k) => k.length > 1));
  function jaccard(a, b) {
    if (!a.size || !b.size) return 0;
    let kesisim = 0; const [kucuk, buyuk] = a.size < b.size ? [a, b] : [b, a];
    for (const k of kucuk) if (buyuk.has(k)) kesisim++;
    return kesisim / (a.size + b.size - kesisim);
  }
  const SIRA = ['acilis', 'tanitim', 'baglam', 'istek', 'baski', 'guven_cumlesi', 'kapanis'];

  function MesajUretici(veri, tohum) {
    this.v = veri; this.ayar = veri.ayarlar; this.tohum = String(tohum);
    this.turMap = {}; veri.turler.turler.forEach((t) => (this.turMap[t.id] = t));
    this.kul = {};          // parça kullanım sayısı
    this.son = {};          // parça son kullanıldığı olay no
    this.sonDeger = [];     // son kullanılan isim/markalar [{d, o}]
    this.gecmis = [];       // önceki mesajların kelime kümeleri
    this.gorulen = new Set(); // tam metin tekrarı engeli
    this.olayNo = 0;
    this.istatistik = { toplamDeneme: 0, yedekKabul: 0, tekrarDenemesi: 0 };
  }
  const P = MesajUretici.prototype;

  P.kanalUygun = function (p, kanal) { return !p.kanal || p.kanal.indexOf(kanal) >= 0; };
  P.tonUygun = function (p, ton) { return p.ton === 'n' || p.ton === ton; };

  // Bir türün havuzu: genel veya kendine özel
  P.havuzTur = function (tur, kind) {
    const t = this.v.parcalar[tur.id] || {};
    if (kind === 'acilis' && !t.acilis) return tur.genelAcilisYok ? [] : (this.v.parcalar['*'].acilis || []);
    return t[kind] || [];
  };

  // Ağırlık: taban × zorluk uyumu × 1/(1+kullanım); soğuma süresinde 0
  P.agirlik = function (p, zorluk, sogumaDisla) {
    const fark = Math.abs(p.zorluk - zorluk);
    const z = fark === 0 ? 1 : fark === 1 ? 0.4 : 0.1;
    const sogumada = this.son[p.id] !== undefined && (this.olayNo - this.son[p.id]) < this.ayar.parcaSogumaOlay;
    if (sogumaDisla && sogumada) return 0;
    return z / (1 + (this.kul[p.id] || 0));
  };

  P.parcaSec = function (rng, adaylar, zorluk) {
    if (!adaylar.length) return null;
    let p = rng.agirlikli(adaylar, (x) => this.agirlik(x, zorluk, true));
    if (!p) { // hepsi soğumada: en uzun süredir kullanılmayanı seç
      let en = Infinity; let liste = [];
      adaylar.forEach((x) => { const s = this.son[x.id] === undefined ? -1 : this.son[x.id]; if (s < en) { en = s; liste = [x]; } else if (s === en) liste.push(x); });
      p = rng.sec(liste); this._yedek = true;
    }
    return p;
  };

  // --- Değişkenler ---
  P.sonKullanildiMi = function (d) { return this.sonDeger.some((x) => x.d === d && this.olayNo - x.o < this.ayar.isimMarkaSogumaOlay); };
  P.listedenSec = function (rng, liste) {
    if (liste.length <= 1) return liste[0];
    const uygun = liste.filter((x) => !this.sonKullanildiMi(x));
    return rng.sec(uygun.length ? uygun : liste);
  };
  P.degiskenUret = function (ad, ctx) {
    const d = this.v.degiskenler, r = ctx.rng, tur = ctx.tur;
    switch (ad) {
      case 'isim': case 'arkadas': return this.sec2(ctx, 'isimler', () => this.listedenSec(r, d.isimler), ad === 'arkadas' ? 'isim' : 'arkadas', ad);
      case 'marka': { const l = d.markalar[tur.markaTuru] || d.markalar.genel; return this.listedenSec(r, l); }
      case 'urun': return r.sec(d.urunler);
      case 'sehir': return r.sec(d.sehirler);
      case 'oyun': return /^oyun/.test(tur.markaTuru) ? this.degiskenAl('marka', ctx) : r.sec(d.oyunlar);
      case 'ders': return r.sec(d.dersler);
      case 'gun': return r.sec(d.gunler);
      case 'sure': return r.sec(d.sureler);
      case 'tutar': { const [a, b] = tur.tutar; const adim = b <= 100 ? 5 : 10; return String(Math.max(a, Math.round(r.tam(a, b) / adim) * adim)); }
      case 'kapora': { const t = Number(this.degiskenAl('tutar', ctx)); return String(Math.max(10, Math.round(t * 0.25 / 10) * 10)); }
      case 'saat': return r.tam(9, 22) + ':' + r.sec(['00', '15', '30', '45']);
      case 'kod': return String(r.tam(100000, 999999));
      case 'yuzde': return String(r.sec([20, 25, 30, 40, 50, 60, 70]));
      case 'sayi': return String(r.sec([250, 500, 1000, 2500, 5000, 10000]));
      case 'link': return 'https://' + r.sec(d.linkKelimeleri) + '-' + r.sec(d.linkKelimeleri) + r.tam(1, 99) + '.example/' + r.sec(d.linkKelimeleri) + r.tam(10, 99);
      case 'resmiLink': return slug(this.degiskenAl('marka', ctx)) + '.example/takip';
      case 'hesap': return 'TR00 ' + [1, 2, 3, 4, 5].map(() => String(r.tam(1000, 9999))).join(' ') + ' ' + r.tam(10, 99);
      case 'numara': return '0 5' + r.tam(10, 99) + ' ' + r.tam(100, 999) + ' ' + r.tam(10, 99) + ' ' + r.tam(10, 99);
    }
    return '?';
  };
  // isim ve arkadaş aynı değeri paylaşsın (aynı mesajda iki farklı isim olmasın)
  P.sec2 = function (ctx, _l, fn, diger, ad) {
    if (ctx.vars[diger] !== undefined) return ctx.vars[diger];
    return fn();
  };
  P.degiskenAl = function (ad, ctx) {
    if (ctx.vars[ad] === undefined) ctx.vars[ad] = this.degiskenUret(ad, ctx);
    return ctx.vars[ad];
  };
  P.doldur = function (metin, ctx) { return metin.replace(/\{(\w+)\}/g, (_, ad) => this.degiskenAl(ad, ctx)); };

  // --- Ton seçimi: gerekli bölümlerin hepsi için aday olan tonlar ---
  P.tonSec = function (rng, tur, kanal) {
    const kullanilabilir = ['r', 's', 'a'].filter((t) =>
      ['baglam', 'istek'].every((k) => this.havuzTur(tur, k).some((p) => this.kanalUygun(p, kanal) && this.tonUygun(p, t))) &&
      this.havuzTur(tur, 'istek').some((p) => p.ton === t));
    if (!kullanilabilir.length) return 'n';
    return rng.agirlikli(kullanilabilir, (t) => this.havuzTur(tur, 'istek').filter((p) => p.ton === t).length);
  };

  const OLASILIK = {
    sahte: { acilis: 0.6, tanitim: 0.9, baski: { 1: 0.95, 2: 0.75, 3: 0.5 }, guven_cumlesi: 0.45, kapanis: 0.5 },
    gercek: { acilis: 0.5, tanitim: 0.55, baski: { 1: 0.4, 2: 0.5, 3: 0.55 }, guven_cumlesi: 0.5, kapanis: 0.5 }
  };

  P.adayUret = function (spec, deneme) {
    const rng = Rng(this.tohum + '#' + this.olayNo + '#' + deneme);
    const tur = this.turMap[spec.tur];
    const zorluk = spec.zorluk || 2;
    const ctx = { rng, tur, vars: {} };
    this._yedek = false;
    const kd = rng.agirlikli(tur.kanallar, (k) => k.ag || 1);
    const kanal = kd.kanal;
    const ton = this.tonSec(rng, tur, kanal);
    const ol = OLASILIK[tur.gercekMi ? 'gercek' : 'sahte'];
    const secilen = {};   // kind -> parça
    const uygunlar = (kind) => this.havuzTur(tur, kind).filter((p) => this.kanalUygun(p, kd.kanal) && this.tonUygun(p, ton));
    SIRA.forEach((kind) => {
      let ihtimal = 1;
      if (kind === 'acilis') ihtimal = ol.acilis;
      else if (kind === 'tanitim') ihtimal = tur.kayitli ? Math.min(ol.tanitim, 0.3) : ol.tanitim;
      else if (kind === 'baski') ihtimal = ol.baski[zorluk];
      else if (kind === 'guven_cumlesi') ihtimal = ol.guven_cumlesi;
      else if (kind === 'kapanis') ihtimal = ol.kapanis;
      if (kind === 'acilis' && ton === 'n') ihtimal = 0.3;
      if (rng() >= ihtimal) return;
      const p = this.parcaSec(rng, uygunlar(kind), zorluk);
      if (p) secilen[kind] = p;
    });
    // Zorunlu işaretler: eksikse o işareti taşıyan bir parça seçilir
    const taşınan = () => { const s = new Set(); Object.values(secilen).forEach((p) => p.isaret.forEach((i) => s.add(i))); return s; };
    (spec.zorunluIsaretler || []).forEach((isr) => {
      if (taşınan().has(isr)) return;
      for (const kind of ['baski', 'istek', 'baglam', 'guven_cumlesi', 'tanitim']) {
        const adaylar = uygunlar(kind).filter((p) => p.isaret.indexOf(isr) >= 0);
        if (adaylar.length) { secilen[kind] = this.parcaSec(rng, adaylar, zorluk); return; }
      }
    });
    // Metin
    const parcalar = SIRA.filter((k) => secilen[k]).map((k) => secilen[k]);
    const metin = parcalar.map((p) => this.doldur(p.metin, ctx)).join(' ').replace(/\s+/g, ' ').trim();
    // Gönderen
    const gs = rng.agirlikli(tur.gonderenler, (g) => g.ag || 1);
    const numara = this.degiskenAl('numara', ctx);
    const ad = gs.sablon === '{numara}' ? null : this.doldur(gs.sablon, ctx);
    const gonderen = { ad, numara, kayitli: !!tur.kayitli && !!ad, rehberdeYok: !tur.kayitli && (ad === null || !!tur.kayitliDegil) };
    const isaretler = Array.from(taşınan());
    return {
      tur: tur.id, ad: tur.ad, gercekMi: tur.gercekMi, zorluk, kanal: kd.kanal, uygulama: kd.uygulama, ton,
      gonderen, metin, cta: tur.cta || '', kullanilanParcaIdleri: parcalar.map((p) => p.id),
      tasinanIsaretler: isaretler, degiskenler: ctx.vars, tohum: this.tohum + '#' + this.olayNo, _yedek: this._yedek
    };
  };

  // Ana işlev: benzerlik ve tekrar denetimleriyle bir olay üretir
  P.uret = function (spec) {
    const esik = this.ayar.benzerlikEsigi, max = this.ayar.maxDeneme;
    let en = null, enBenzer = 2, deneme = 0;
    const dene = () => {
      deneme++;
      const a = this.adayUret(spec, deneme);
      const norm = a.metin.toLocaleLowerCase('tr');
      const kume = kelimeler(a.metin);
      let b = 0; for (const g of this.gecmis) { const j = jaccard(kume, g); if (j > b) b = j; }
      a._norm = norm; a._kume = kume; a.benzerlik = Math.round(b * 1000) / 1000;
      return a;
    };
    while (deneme < max) {
      const a = dene();
      if (this.gorulen.has(a._norm)) { this.istatistik.tekrarDenemesi++; continue; }
      if (a.benzerlik < enBenzer) { en = a; enBenzer = a.benzerlik; }
      if (a.benzerlik <= esik) break;
    }
    // Hâlâ tam tekrar dışında aday yoksa daha çok dene (tam tekrar kesinlikle yasak)
    while (!en && deneme < max * 6) { const a = dene(); if (!this.gorulen.has(a._norm)) en = a; }
    if (!en) throw new Error('Tekrarsız mesaj üretilemedi');
    const yedek = en.benzerlik > esik;
    if (yedek) this.istatistik.yedekKabul++;
    this.istatistik.toplamDeneme += deneme;
    en.deneme = deneme; en.yedekKabul = yedek;
    // Kullanım kaydı
    en.kullanilanParcaIdleri.forEach((id) => { this.kul[id] = (this.kul[id] || 0) + 1; this.son[id] = this.olayNo; });
    const v = en.degiskenler;
    ['isim', 'arkadas', 'marka'].forEach((k) => { if (v[k] !== undefined) this.sonDeger.push({ d: v[k], o: this.olayNo }); });
    this.gecmis.push(en._kume); this.gorulen.add(en._norm);
    en.no = this.olayNo; en.benzerlik = en.benzerlik;
    delete en._norm; delete en._kume; delete en._yedek;
    this.olayNo++;
    return en;
  };

  // Devam mesajı: tip = 'devam' (Cevapla) ya da 'guven' (Sana nasıl güvenebilirim?)
  P.devam = function (olay, tip) {
    const tur = this.turMap[olay.tur];
    const kind = olay.gercekMi ? (tip === 'guven' ? 'resmi_yol' : 'sakin') : (tip === 'guven' ? 'kacamak' : 'israr');
    const rng = Rng(this.tohum + '#d#' + olay.no + '#' + kind + '#' + ((olay.devamSayisi = (olay.devamSayisi || 0) + 1)));
    const ctx = { rng, tur, vars: olay.degiskenler || {} };
    let adaylar = this.havuzTur(tur, kind).filter((p) => this.tonUygun(p, olay.ton || 'n') && (olay.devamIdleri || []).indexOf(p.id) < 0);
    if (!adaylar.length) adaylar = this.havuzTur(tur, kind);
    const p = rng.agirlikli(adaylar, (x) => this.agirlik(x, olay.zorluk, false)) || adaylar[0];
    this.kul[p.id] = (this.kul[p.id] || 0) + 1;
    (olay.devamIdleri = olay.devamIdleri || []).push(p.id);
    return { metin: this.doldur(p.metin, ctx), parcaId: p.id, isaretler: p.isaret };
  };

  MesajUretici.kelimeler = kelimeler; MesajUretici.jaccard = jaccard;
  return MesajUretici;
});
