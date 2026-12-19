/* kayit: Veriler yalnızca bu cihazın localStorage'ında tutulur. Dışarı hiçbir şey gönderilmez. */
(function (kok, fab) {
  if (typeof module === 'object' && module.exports) module.exports = fab(null);
  else kok.Kayit = fab(kok.localStorage);
})(typeof self !== 'undefined' ? self : this, function (depo) {
  const ANAHTAR = 'fo_kayitlar', GORULEN = 'fo_gorulen_sorular';
  const oku = (k, v) => { try { return JSON.parse(depo.getItem(k)) || v; } catch (e) { return v; } };
  const yaz = (k, d) => { try { depo.setItem(k, JSON.stringify(d)); return true; } catch (e) { return false; } };

  // Tek kayıt noktası: sonuçları buradan kaydederiz (ileride sunucuya göndermek için tek yerden değişir)
  function sonucuKaydet(kayit) {
    const liste = oku(ANAHTAR, []);
    const i = liste.findIndex((x) => x.katilimciKodu === kayit.katilimciKodu && x.tohum === kayit.tohum);
    if (i >= 0) liste[i] = kayit; else liste.push(kayit);
    return yaz(ANAHTAR, liste);
  }
  const hepsi = () => oku(ANAHTAR, []);
  const temizle = () => { depo.removeItem(ANAHTAR); };
  const gorulenSorular = () => oku(GORULEN, []);
  const gorulenKaydet = (idler) => yaz(GORULEN, idler);

  const kacis = (x) => { const s = x === undefined || x === null ? '' : String(x); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const SUTUN = ['katilimci', 'grup', 'sinif', 'ilgi', 'tohum', 'tarih', 'ozguven_basla', 'ozguven_bitis', 'test_dogru', 'test_cevaplari',
    'olay_no', 'asama', 'tur', 'gercek_mi', 'zorluk', 'isaretler', 'hamleler', 'sonuc_sinifi', 'karar_suresi_ms', 'para_degisimi', 'vazgecti',
    'yakalama_orani', 'yanlis_alarm_orani', 'son_para'];
  // Her olay bir satır (katılımcı bilgileri tekrarlanır)
  function csvUret(liste) {
    const satirlar = [SUTUN.join(',')];
    (liste || hepsi()).forEach((k) => {
      const ortak = [k.katilimciKodu, k.grup, k.sinif || '', k.ilgi || '', k.tohum, k.tarih, k.ozguvenBasla, k.ozguvenBitis,
        k.testDogru, (k.test || []).map((t) => t.id + ':' + (t.dogruMu ? 'D' : 'Y') + '/' + (t.emin ? 'E' : 'e')).join(' ')];
      const son = [k.yakalamaOrani, k.yanlisAlarmOrani, k.sonPara];
      (k.olaylar || []).concat(k.kartlar || []).forEach((o) => {
        satirlar.push(ortak.concat([o.no, o.asama, o.tur, o.gercekMi ? 1 : 0, o.zorluk === undefined ? '' : o.zorluk, (o.isaretler || []).join(' '),
          (o.hamleler || []).join(' '), o.sinif, o.kararSuresiMs, o.paraDegisimi, o.vazgecti ? 1 : 0]).concat(son).map(kacis).join(','));
      });
    });
    return '\ufeff' + satirlar.join('\n');
  }
  return { sonucuKaydet, hepsi, temizle, gorulenSorular, gorulenKaydet, csvUret, SUTUN };
});
