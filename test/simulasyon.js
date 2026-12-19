/* Kendi kendine test: node test/simulasyon.js
   200 olaylık mesaj raporu + OlayMotoru ile 1000 olaylık dağılım raporu. Sorun varsa çıkış kodu 1. */
const fs = require('fs'), path = require('path');
const kok = path.join(__dirname, '..');
const oku = (d) => JSON.parse(fs.readFileSync(path.join(kok, 'data', d + '.json'), 'utf8'));
const veri = { ayarlar: oku('ayarlar'), turler: oku('turler'), parcalar: oku('parcalar'), degiskenler: oku('degiskenler') };
const MU = require('../js/mesajUretici.js'), OM = require('../js/olayMotoru.js');
let hata = 0;

// --- 1) 200 olay: tekrar ve benzerlik ---
{
  const u = new MU(veri, 'TEST-200'), turler = veri.turler.turler, gor = new Set(), parcaSay = {};
  let dup = 0, top = 0, mx = 0, uyumsuz = 0, son = [];
  for (let i = 0; i < 200; i++) {
    let t; do { t = turler[(i * 7 + Math.floor(i / 3)) % turler.length]; } while (son.length >= 2 && son[0] === t.id && son[1] === t.id);
    son = [t.id, ...son].slice(0, 2);
    const o = u.uret({ tur: t.id, zorluk: 1 + (i % 3), zorunluIsaretler: [] });
    if (gor.has(o.metin)) dup++; gor.add(o.metin);
    top += o.benzerlik; mx = Math.max(mx, o.benzerlik);
    o.kullanilanParcaIdleri.forEach((p) => (parcaSay[p] = (parcaSay[p] || 0) + 1));
    // Ton uyumu: resmî ile agresif parçalar bir arada olmamalı
    const tonlar = new Set(o.kullanilanParcaIdleri.map((id) => { const [tur, kind] = id.split('.'); const p = (veri.parcalar[tur] || veri.parcalar['*'])[kind]; const q = p && p.find((x) => x.id === id); return q && q.ton; }).filter((x) => x && x !== 'n'));
    if (tonlar.has('r') && tonlar.has('a')) uyumsuz++;
  }
  const enCok = Object.entries(parcaSay).sort((a, b) => b[1] - a[1]).slice(0, 5);
  console.log('== 200 olay ==\nAynı metin tekrarı:', dup, '\nOrtalama benzerlik:', (top / 200).toFixed(3), ' En yüksek:', mx.toFixed(3), '\nUyumsuz ton (resmî+agresif):', uyumsuz, '\nEn çok kullanılan parçalar:', enCok.map((x) => x.join('×')).join(', '));
  if (dup) hata++;
}

// --- 2) Olay motoru, 1000 olay (55 oyun x 18 olay) ---
{
  const say = {}; let gercek = 0, toplam = 0, dup = 0, ardisik = 0, yedek = 0;
  const gor = new Set(), nOyun = 56;
  for (let k = 0; k < nOyun; k++) {
    const m = new OM(veri, 'SIM' + k, {}); let sonTur = [];
    for (let i = 0; i < veri.ayarlar.toplamOlay; i++) {
      const o = m.sonraki(); toplam++; say[o.tur] = (say[o.tur] || 0) + 1; if (o.gercekMi) gercek++;
      const key = k + '|' + o.metin; if (gor.has(key)) dup++; gor.add(key);
      sonTur.push(o.tur); if (sonTur.length >= 3 && sonTur.slice(-3).every((x) => x === o.tur)) ardisik++;
      m.sonucBildir(o, o.gercekMi ? 'dogruGuven' : 'dogruTespit');
    }
    yedek += m.uretici.istatistik.yedekKabul;
  }
  console.log('\n== ' + toplam + ' olay (motor) ==\nGerçek/Tuzak:', gercek, '/', toplam - gercek, '(' + (gercek / toplam * 100).toFixed(1) + '% gerçek)\nTür dağılımı:', JSON.stringify(say), '\nAynı oyunda tekrar eden metin:', dup, '\nÜst üste 3 aynı tür:', ardisik, '\nBenzerlik eşiği aşılıp yedek kabul:', yedek);
  if (dup || ardisik) hata++;
}
console.log(hata ? '\nSONUÇ: SORUN VAR' : '\nSONUÇ: TAMAM');
process.exit(hata ? 1 : 0);
