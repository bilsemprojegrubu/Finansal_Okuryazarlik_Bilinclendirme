/* siteUretici: link açıldığında gösterilen KURGUSAL site. Adresler .example ile biter; hiçbir yere gitmez. */
(function (kok) {
  const slug = (s) => String(s || 'marka').toLowerCase().replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/[^a-z0-9]+/g, '');
  const BOZ = [(s) => s.replace(/a/, 'aa'), (s) => s.replace(/i/, '1'), (s) => s.replace(/o/, '0'), (s) => s + 'x', (s) => s.slice(0, -1) + s.slice(-1) + s.slice(-1)];
  function SiteUretici(veri, tohum) { this.v = veri; this.tohum = tohum; }
  // Dönen nesne: {adres, alanAdi, kilit, baslik, alt, alanlar, dugme, ek, ikon, sahte, ipuclari}
  SiteUretici.prototype.uret = function (olay, tur) {
    const t = this.v.tipler[tur.id]; if (!t) return null;
    const rng = Rng(this.tohum + '#site#' + olay.no);
    const d = olay.degiskenler || {};
    const marka = d.oyun || d.marka || (olay.gonderen && olay.gonderen.ad) || 'Marka';
    const m = slug(marka), sahte = t.tur === 'sahte', ek = rng.sec(this.v.ekler);
    let alan, yol, ipuclari = [];
    if (sahte) {
      const bozuk = rng.sec(BOZ)(m);
      alan = rng.sec([bozuk + '.example', m + '-' + ek + '.example', ek + '-' + m + '.example', m + '.' + ek + '-portal.example', m + '-' + ek + '24.example']);
      yol = '/' + rng.sec(['odeme', 'giris', 'dogrula', 'kazan', 'basvuru', 'hesap']) + '?id=' + rng.tam(1000, 9999);
      ipuclari.push('Adres, ' + marka + ' adının tam ve bilinen yazımından farklı olabilir.');
    } else {
      alan = m + '.example'; yol = '/' + rng.sec(['duyuru', 'takip', 'kampanya', 'surum']);
    }
    const kilit = sahte ? rng.tam(0, 1) === 1 : true;
    const dolu = (s) => String(s).replace(/\{marka\}/g, marka);
    return {
      adres: alan + yol, alanAdi: alan, kilit, sahte, ikon: t.ikon,
      baslik: dolu(rng.sec(t.baslik)), alt: dolu(rng.sec(t.alt)),
      alanlar: t.alanlar.length ? rng.sec(t.alanlar) : [], dugme: rng.sec(t.dugme),
      ek: rng.sec(t.ek), marka, ipuclari
    };
  };
  kok.SiteUretici = SiteUretici;
})(typeof self !== 'undefined' ? self : this);
