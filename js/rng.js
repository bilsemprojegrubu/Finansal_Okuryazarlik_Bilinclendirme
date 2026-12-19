/* Tohumlu rastgele sayı üretici (mulberry32). Aynı tohum = aynı oyun. */
(function (kok, fab) {
  if (typeof module === 'object' && module.exports) module.exports = fab();
  else kok.Rng = fab();
})(typeof self !== 'undefined' ? self : this, function () {
  // Metinden 32 bitlik sayı üretir (cyrb53 benzeri basit hash)
  function hash(s) {
    s = String(s);
    let h = 1779033703 ^ s.length;
    for (let i = 0; i < s.length; i++) {
      h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^ (h >>> 16)) >>> 0;
  }
  function Rng(tohum) {
    let a = hash(tohum);
    const r = function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    r.tam = (min, max) => min + Math.floor(r() * (max - min + 1));      // min..max dahil
    r.sec = (dizi) => dizi[Math.floor(r() * dizi.length)];               // eşit olasılıkla seç
    r.agirlikli = (dizi, agFn) => {                                       // ağırlıklı seç
      let top = 0; const ag = dizi.map(x => { const w = Math.max(0, agFn(x)); top += w; return w; });
      if (top <= 0) return null;
      let k = r() * top;
      for (let i = 0; i < dizi.length; i++) { k -= ag[i]; if (k < 0) return dizi[i]; }
      return dizi[dizi.length - 1];
    };
    r.karistir = (dizi) => {
      const d = dizi.slice();
      for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
      return d;
    };
    return r;
  }
  Rng.hash = hash;
  Rng.yeniTohum = () => Math.random().toString(36).slice(2, 8).toUpperCase() + Date.now().toString(36).slice(-3).toUpperCase();
  return Rng;
});
