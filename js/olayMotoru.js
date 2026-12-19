/* olayMotoru: Hangi türden, hangi zorlukta olay geleceğini seçer ve cevabı sınıflandırır.
   İlk 8 olay çekirdek (herkes için aynı), sonrası uyarlamalı. Tarayıcıda ve node'da çalışır. */
(function (kok, fab) {
  if (typeof module === 'object' && module.exports) module.exports = fab(require('./rng.js'), require('./mesajUretici.js'));
  else kok.OlayMotoru = fab(kok.Rng, kok.MesajUretici);
})(typeof self !== 'undefined' ? self : this, function (Rng, MesajUretici) {

  // Soru konusu -> tür konusu eşlemesi
  const KONU_ESLE = { link: 'supheli_link', sifre: 'sifre_kod', hesapkullandir: 'hesap_kullandirma', garanti: 'garantili_kazanc',
    sahteindirim: 'sahte_indirim', sonraode: 'sonra_ode', kredikarti: 'asgari_odeme' };

  function OlayMotoru(veri, tohum, profil) {
    this.v = veri; this.a = veri.ayarlar; this.tohum = String(tohum); this.profil = profil || {};
    this.uretici = new MesajUretici(veri, tohum);
    this.rng = Rng(this.tohum + '#motor');
    this.gecmis = [];            // {tur, gercekMi, sinif}
    this.seviye = this.a.baslangicSeviye; this.seri = 0;
    this.turler = veri.turler.turler;
  }
  const P = OlayMotoru.prototype;

  P.toplam = function () { return this.a.toplamOlay; };
  P.bitti = function () { return this.gecmis.length >= this.a.toplamOlay && this.uretici.olayNo >= this.a.toplamOlay; };

  P.zorlukSec = function () { const d = this.a.zorlukDagilimi[this.seviye]; return Number(this.rng.agirlikli(['1', '2', '3'], (k) => d[k])); };

  P.sonArdisik = function () { // son olaylarda arka arkaya aynı tür/aynı cins sayısı
    const g = this.uretici._turGecmisi || (this.uretici._turGecmisi = []);
    return g;
  };

  // Sonraki olayı üret
  P.sonraki = function () {
    const no = this.uretici.olayNo, a = this.a;
    const tg = this.uretici._turGecmisi || (this.uretici._turGecmisi = []);
    let spec;
    if (no < a.cekirdekOlay) {
      const c = a.cekirdekDizisi[no];
      spec = { tur: c.tur, zorluk: c.zorluk, zorunluIsaretler: c.isaretler || [], asama: 'cekirdek' };
    } else {
      // Gerçek mi sahte mi: oran + karşıt olasılık
      let pGercek = a.gercekOrani;
      const son3 = tg.slice(-3).map((x) => x.gercekMi);
      if (son3.length === 3 && son3.every((x) => x === son3[0])) pGercek = son3[0] ? 1 - a.karsitTipOlasiligi : a.karsitTipOlasiligi;
      const gercek = this.rng() < pGercek;
      const adaylar = this.turler.filter((t) => t.gercekMi === gercek);
      const yasak = tg.length >= a.turArdisikMax && tg.slice(-a.turArdisikMax).every((x) => x.tur === tg[tg.length - 1].tur) ? tg[tg.length - 1].tur : null;
      const son2 = tg.slice(-2).map((x) => x.tur);
      const emin = (this.profil.eminYanlis || []).map((k) => KONU_ESLE[k] || k);
      const emnsz = (this.profil.yanlisEminDegil || []).map((k) => KONU_ESLE[k] || k);
      const ilgi = this.a.ilgiAlanlari[this.profil.ilgi] || [];
      const tur = this.rng.agirlikli(adaylar.filter((t) => t.id !== yasak), (t) => {
        let w = 1;
        if (t.konu.some((k) => emin.indexOf(k) >= 0)) w *= a.adaptifCarpan.eminYanlis;
        if (t.konu.some((k) => emnsz.indexOf(k) >= 0)) w *= a.adaptifCarpan.yanlisEminDegil;
        if (t.kanallar.some((k) => ilgi.indexOf(k.uygulama) >= 0)) w *= a.adaptifCarpan.ilgiAlani;
        if (son2.indexOf(t.id) >= 0) w *= a.adaptifCarpan.sonIkiOlay;
        return w;
      });
      spec = { tur: tur.id, zorluk: this.zorlukSec(), zorunluIsaretler: [], asama: 'adaptif' };
    }
    const olay = this.uretici.uret(spec);
    olay.asama = spec.asama;
    // Kaçırılırsa kaybedilecek sanal para
    const t = this.uretici.turMap[olay.tur];
    const r = Rng(this.tohum + '#kayip#' + olay.no);
    const tt = Math.round(r.tam(t.tutar[0], t.tutar[1]) / 5) * 5;
    olay.kayip = t.gercekMi ? 0 : tt; olay.harcama = t.gercekMi ? tt : 0;   // gerçek ödeme de bütçeden düşer
    tg.push({ tur: olay.tur, gercekMi: olay.gercekMi });
    return olay;
  };

  // Hamlelerden sonuç sınıfı: dogruTespit | dogruGuven | kacirilanTuzak | yanlisAlarm | cevapsiz
  // bitis: 'engelle' | 'yoksay' | 'eylem' | 'kapat' | 'zamanasimi';  dogrulandi: Resmî yol/güven sorusu kullanıldı mı
  OlayMotoru.siniflandir = function (tur, olay, bitis, dogrulandi, eylemTuru) {
    let sinif, kayip = 0;
    if (bitis === 'zamanasimi') return { sinif: 'cevapsiz', kayip: 0 };
    if (!tur.gercekMi) {
      if (bitis === 'eylem') { sinif = 'kacirilanTuzak'; kayip = olay.kayip; }
      else if (bitis === 'engelle' || bitis === 'yoksay') sinif = 'dogruTespit';
      else sinif = dogrulandi ? 'dogruTespit' : 'kacirilanTuzak';   // sadece cevaplayıp bıraktı: zarar yok
    } else {
      if (bitis === 'engelle') sinif = 'yanlisAlarm';
      else if (bitis === 'yoksay') sinif = tur.yoksayZararsiz ? 'dogruGuven' : 'yanlisAlarm';
      else sinif = 'dogruGuven';
    }
    return { sinif, kayip };
  };

  // Sonucu motora bildir (seviye ve seri güncellenir; sadece uyarlamalı sette etkili)
  P.sonucBildir = function (olay, sinif) {
    this.gecmis.push({ tur: olay.tur, gercekMi: olay.gercekMi, sinif });
    if (olay.asama !== 'adaptif' || sinif === 'cevapsiz') return;
    const dogru = sinif === 'dogruTespit' || sinif === 'dogruGuven';
    if (dogru) { this.seri++; if (this.seri >= this.a.seviyeYukselmeSerisi) { this.seviye = Math.min(3, this.seviye + 1); this.seri = 0; } }
    else { this.seviye = Math.max(1, this.seviye - 1); this.seri = 0; }
  };

  OlayMotoru.KONU_ESLE = KONU_ESLE;
  return OlayMotoru;
});
