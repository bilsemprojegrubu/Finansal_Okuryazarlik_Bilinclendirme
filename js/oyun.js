/* oyun: Oyun akışı (giriş -> profil -> test -> ayna -> telefon -> kartlar -> rapor). */
(function () {
  const h = Telefon.h;
  const EKRAN = document.getElementById('ekran');
  const Q = new URLSearchParams(location.search);
  const HIZLI = Q.get('hizli') === '1', ARASTIRMACI = Q.get('arastirmaci') === '1';
  const SINIF_AD = { dogruTespit: 'Tuzağı fark ettin', dogruGuven: 'Doğru güven', kacirilanTuzak: 'Tuzağa takıldı', yanlisAlarm: 'Yanlış alarm', cevapsiz: 'Cevapsız' };
  const KONU_AD = {};
  let V, D, motor, telefon, turMap, siteU;

  // ---------- yardımcılar ----------
  const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
  const yuzde = (x) => (x == null ? '–' : Math.round(x * 100) + '%');
  function sayfa(...c) {
    EKRAN.innerHTML = ''; const s = h('div', { sinif: 'sayfa' }, ...c); EKRAN.append(s); arastirmaciCubugu(); s.scrollTop = 0; return s;
  }
  function arastirmaciCubugu() {
    if (!ARASTIRMACI) return;
    EKRAN.append(h('div', { sinif: 'arastirmaci' },
      h('button', { id: 'csv-indir', onclick: csvIndir }, 'CSV indir'),
      h('button', { onclick: () => { if (confirm('Bu cihazdaki tüm kayıtlar silinsin mi?')) Kayit.temizle(); } }, 'Kayıtları sil')));
  }
  function csvIndir() {
    const blob = new Blob([Kayit.csvUret(Kayit.hepsi())], { type: 'text/csv;charset=utf-8' });
    const a = h('a', { href: URL.createObjectURL(blob), download: 'fo_sonuclar.csv' }); document.body.append(a); a.click(); a.remove();
  }
  function ilerleme(n, t) { return h('div', { sinif: 'ilerleme' }, h('div', { style: 'width:' + (n / t * 100) + '%' })); }
  function puan10(cb) {
    const k = h('div', { sinif: 'puan10' });
    for (let i = 1; i <= 10; i++) k.append(h('button', { 'data-puan': i, onclick: (e) => { k.querySelectorAll('button').forEach((b) => b.classList.remove('secili')); e.currentTarget.classList.add('secili'); cb(i); } }, String(i)));
    return k;
  }
  function secimGrubu(secenekler, cb, yatay) {
    const k = h('div', { sinif: 'sec' + (yatay ? ' yatay' : '') });
    secenekler.forEach((s) => k.append(h('button', { onclick: (e) => { k.querySelectorAll('button').forEach((b) => b.classList.remove('secili')); e.currentTarget.classList.add('secili'); cb(s[0]); } }, s[1])));
    return k;
  }

  // ---------- veri yükleme ----------
  async function yukle() {
    const dosyalar = ['ayarlar', 'turler', 'parcalar', 'degiskenler', 'sorular', 'kartlar', 'siteler'];
    const sonuc = await Promise.all(dosyalar.map((d) => fetch('data/' + d + '.json').then((r) => { if (!r.ok) throw new Error(d); return r.json(); })));
    V = {}; dosyalar.forEach((d, i) => (V[d] = sonuc[i]));
    turMap = {}; V.turler.turler.forEach((t) => (turMap[t.id] = t));
    V.sorular.forEach((s) => (KONU_AD[s.konu] = s.konuAd));
  }

  // ---------- 1. giriş ----------
  function giris() {
    sayfa(h('div', { style: 'font-size:46px' }, '📱'), h('h1', {}, 'Telefonda Güvende misin?'),
      h('p', {}, 'Bu bir eğitim oyunudur. Verilerin anonimdir. İstediğin an çıkabilirsin.'),
      h('p', { sinif: 'kucuk' }, '12 yaş ve üstü herkes için: ortaokuldan yetişkine. Sorular ve mesajlar günlük hayattaki para tuzaklarını anlatır.'),
      h('div', { sinif: 'kart' }, h('p', {}, 'Önce kısa bir bilgi testi, sonra sahte bir telefonda mesajlar, aramalar ve bildirimler gelecek. Her şey kurgudur: uygulamalar, markalar, numaralar ve para gerçek değildir.')),
      h('div', { sinif: 'kart' }, h('p', {}, 'Yaklaşık 12-15 dakika sürer. Doğru ya da yanlış cevap yok; amaç, tuzakları fark etmeyi birlikte öğrenmek.')),
      h('button', { sinif: 'btn', id: 'basla', onclick: profil }, 'Başla'));
  }

  // ---------- 2. profil + ilk özgüven ----------
  function profil() {
    let puan = null;
    const dugme = h('button', { sinif: 'btn', id: 'profil-devam', disabled: true, onclick: () => { D.ozguvenBasla = puan; test(); } }, 'Devam');
    sayfa(h('h2', {}, 'Birkaç kısa soru'), h('p', {}, 'İsim ya da kişisel bilgi sormuyoruz. Katılımcı kodun: ', h('b', {}, D.kod)),
      h('div', { sinif: 'kart' }, h('p', {}, 'Yaş grubun (istersen)'), secimGrubu([['12-14', '12-14'], ['15-18', '15-18'], ['19-30', '19-30'], ['31+', '31 ve üstü']], (v) => (D.sinif = v), true)),
      h('div', { sinif: 'kart' }, h('p', {}, 'En çok neyle vakit geçiriyorsun? (istersen)'), secimGrubu([['oyun', '🎮 Oyun'], ['alisveris', '🛍️ Alışveriş'], ['sosyal', '💬 Sosyal medya']], (v) => (D.ilgi = v), true)),
      h('div', { sinif: 'kart' }, h('p', {}, 'Para ve güvenli alışveriş konusunda kendine 1 ile 10 arasında kaç verirsin?'), puan10((v) => { puan = v; dugme.disabled = false; })),
      dugme);
  }

  // ---------- 3. bilgi testi ----------
  function soruSec() {
    const rng = Rng(D.tohum + '#sorular'), gorulen = Kayit.gorulenSorular();
    const konular = rng.karistir([...new Set(V.sorular.map((s) => s.konu))]).slice(0, V.ayarlar.soruSayisi);
    return konular.map((k) => {
      let hepsi = V.sorular.filter((s) => s.konu === k);
      if (D.sinif !== '12-14') { const z = hepsi.filter((s) => s.seviye === 2); if (z.length) hepsi = z; }   // 12-14 yaş: kolay ve orta karışık; diğerleri: zor
      const yeni = hepsi.filter((s) => gorulen.indexOf(s.id) < 0);
      const s = rng.sec(yeni.length ? yeni : hepsi);
      const sira = rng.karistir(s.secenekler.map((_, i) => i));   // seçenekleri karıştır
      return { id: s.id, konu: s.konu, konuAd: s.konuAd, soru: s.soru, secenekler: sira.map((i) => s.secenekler[i]), dogruIdx: sira.indexOf(s.dogru), aciklama: s.aciklama };
    });
  }
  function test() {
    D.sorular = soruSec(); D.test = [];
    soruGoster(0);
  }
  function soruGoster(i) {
    if (i >= D.sorular.length) return ayna();
    const s = D.sorular[i]; let secilen = null;
    const emin = h('div', { sinif: 'kart', style: 'display:none' }, h('p', {}, h('b', {}, 'Cevabından emin misin?')),
      h('div', { sinif: 'sec yatay', style: 'margin-top:8px' },
        h('button', { 'data-emin': '1', onclick: () => bitir(true) }, 'Eminim'), h('button', { 'data-emin': '0', onclick: () => bitir(false) }, 'Emin değilim')));
    const bitir = (e) => { D.test.push({ id: s.id, konu: s.konu, dogruMu: secilen === s.dogruIdx, emin: e }); Kayit.gorulenKaydet([...new Set(Kayit.gorulenSorular().concat(s.id))]); soruGoster(i + 1); };
    const sec = h('div', { sinif: 'sec' });
    s.secenekler.forEach((m, j) => sec.append(h('button', { 'data-sec': j, onclick: (ev) => { secilen = j; sec.querySelectorAll('button').forEach((b) => b.classList.remove('secili')); ev.currentTarget.classList.add('secili'); emin.style.display = 'block'; emin.scrollIntoView({ block: 'nearest' }); } }, m)));
    sayfa(ilerleme(i, D.sorular.length), h('span', { sinif: 'kucuk' }, 'Soru ' + (i + 1) + ' / ' + D.sorular.length), h('h2', {}, s.soru), sec, emin);
  }

  // ---------- 4. özgüven aynası ----------
  function ayna() {
    const dogru = D.test.filter((t) => t.dogruMu).length, n = D.test.length;
    D.testDogru = dogru;
    const ad = (t) => KONU_AD[t.konu] || t.konu;
    const eminYanlis = D.test.filter((t) => !t.dogruMu && t.emin), yanlisEminDegil = D.test.filter((t) => !t.dogruMu && !t.emin), dogruEminDegil = D.test.filter((t) => t.dogruMu && !t.emin);
    D.profil = { ilgi: D.ilgi, eminYanlis: eminYanlis.map((t) => t.konu), yanlisEminDegil: yanlisEminDegil.map((t) => t.konu) };
    const liste = (baslik, arr, sinif) => h('div', { sinif: 'kart ' + sinif }, h('b', {}, baslik), arr.length ? h('ul', { style: 'margin:6px 0 0;padding-left:18px' }, arr.map((t) => h('li', {}, ad(t)))) : h('p', { sinif: 'kucuk' }, 'Bu gruba giren konu yok.'));
    sayfa(h('h2', {}, 'Özgüven aynası'),
      h('div', { sinif: 'kart' }, h('p', {}, 'Kendine ', h('b', {}, D.ozguvenBasla + '/10'), ' verdin, testte ', h('b', {}, dogru + '/' + n), ' doğru yaptın.')),
      liste('Emin olup yanlış yaptığın konular', eminYanlis, 'uyari'),
      liste('Emin olmasan da doğru bildiğin konular', dogruEminDegil, 'iyi'),
      eminYanlis.length ? h('p', { sinif: 'kucuk' }, 'Emin olup yanlış yapmak çok normal; tuzaklar tam da bu güveni hedefler. Oyunda bu konulara biraz daha denk geleceksin.') : null,
      h('button', { sinif: 'btn', id: 'telefona-gec', onclick: oyunBaslat }, 'Telefonuma geç'));
  }

  // ---------- 5. telefon oyunu ----------
  function oyunBaslat() {
    D.olaylar = []; D.kartlar = []; D.say = 0; D.biten = 0; D.kart1 = false; D.durdur = false;
    motor = new OlayMotoru(V, D.tohum, D.profil);
    EKRAN.innerHTML = ''; arastirmaciCubugu();
    const kap = h('div', { style: 'position:absolute;inset:0' }); EKRAN.prepend(kap);
    telefon = new Telefon(kap, { baslangicPara: V.ayarlar.baslangicParaTL, turMap, urunler: V.degiskenler.urunler, isaretler: V.turler.isaretler, maxTur: V.ayarlar.maxTur,
      cb: { hamle, olayAcildi, yaz } });
    telefon.baslat(); window.__oyun.telefon = telefon; siteU = new SiteUretici(V.siteler, D.tohum);
    zamanla(true);
  }

  // Sonraki olayın gelişini planla (10-40 sn rastgele)
  function zamanla(ilk) {
    if (D.say >= V.ayarlar.toplamOlay) return;
    const r = Rng(D.tohum + '#aralik#' + D.say), a = V.ayarlar.aralikSn;
    const sn = ilk ? 6 : a[0] + r() * (a[1] - a[0]);
    D.teslimT = setTimeout(teslim, sn * 1000 * (HIZLI ? 0.02 : 1));
  }
  function teslim() {
    if (D.bitisYapildi) return;
    // Başka bir pencere/kart açıksa ya da 2 olay bekliyorsa biraz bekle
    if (D.durdur || telefon.bekleyen().length >= 2) { D.teslimT = setTimeout(teslim, HIZLI ? 100 : 2000); return; }
    const o = motor.sonraki(); D.say++;
    o.ui = { mesajlar: [{ yon: 'gelen', metin: o.metin }], hamleler: [], gelenSayisi: 1, dogrulandi: false, bitti: false, acildi: null, teslim: Date.now(), isaretGorulen: [] };
    zamanAsimiKur(o);
    telefon.olayGeldi(o);
    zamanla(false);
  }
  function zamanAsimiKur(o) {
    clearTimeout(o.ui.zt);
    o.ui.zt = setTimeout(() => { if (!o.ui.bitti) olayBitir(o, 'zamanasimi'); }, V.ayarlar.olayZamanAsimiSn * 1000 * (HIZLI ? 0.25 : 1));
  }
  function olayAcildi(o) { if (!o.ui.acildi) { o.ui.acildi = Date.now(); zamanAsimiKur(o); } }

  // Hamle işleyici
  function hamle(o, tip, ek) {
    const ui = o.ui, tur = turMap[o.tur]; if (ui.bitti) return;
    olayAcildi(o);
    const etiket = { cevapla: 'Cevapla / Devam et', guven: 'Sana nasıl güvenebilirim?', dogrula: 'Resmî yoldan kontrol ediyorum' }[tip];
    ui.hamleler.push(tip + (ek ? ':' + ek : ''));
    if (tip === 'cevapla' || tip === 'guven') {
      const g = motor.uretici.devam(o, tip === 'guven' ? 'guven' : 'devam');
      ui.mesajlar.push({ yon: 'giden', metin: etiket });
      if (g) { ui.mesajlar.push({ yon: 'gelen', metin: g.metin }); ui.gelenSayisi++; (g.isaretler || []).forEach((x) => ui.isaretGorulen.push(x)); }
      if (tip === 'guven') ui.dogrulandi = true;
      ui.yenile && ui.yenile();
    } else if (tip === 'dogrula') {
      ui.dogrulandi = true; ui.mesajlar.push({ yon: 'giden', metin: etiket }); ui.mesajlar.push({ yon: 'sistem', metin: '🔎 ' + (tur.resmiYolSonuc || tur.resmiYol) });
      ui.yenile && ui.yenile();
    } else if (tip === 'engelle' || tip === 'yoksay' || tip === 'kapat') olayBitir(o, tip);
    else if (tip === 'eylem') {
      const site = ek === 'link' && siteU ? siteU.uret(o, tur) : null;
      const devam = () => { if (D.grup === 'A') uyariGoster(o, ek); else olayBitir(o, 'eylem', ek); };
      if (site) { ui.siteAcildi = true; ui.hamleler.push('site'); telefon.siteAc(o, site, devam, () => { ui.vazgecti = true; ui.hamleler.push('siteden_cikti'); }); }
      else devam();
    }
  }

  // Yazılan mesaj: metin KAYDEDİLMEZ, yalnızca niyet etiketi tutulur
  async function yaz(o, metin) {
    const ui = o.ui; if (ui.bitti || ui.bekliyor) return;
    olayAcildi(o); ui.bekliyor = true;
    ui.mesajlar.push({ yon: 'giden', metin }); ui.mesajlar.push({ yon: 'sistem', metin: '…yazıyor' }); ui.yenile && ui.yenile();
    const gecmis = ui.mesajlar.filter((m) => m.yon !== 'sistem').map((m) => ({ yon: m.yon, metin: m.metin }));
    const g = await Sohbet.cevapla(o, turMap[o.tur], metin, gecmis, V.ayarlar, Rng(D.tohum + '#yaz#' + o.no + '#' + ui.gelenSayisi + '#' + metin.length));
    ui.bekliyor = false; if (ui.bitti) return;
    ui.mesajlar = ui.mesajlar.filter((m) => m.metin !== '…yazıyor');
    ui.mesajlar.push({ yon: 'gelen', metin: g.metin }); ui.gelenSayisi++;
    ui.hamleler.push('yaz:' + g.niyet); if (g.dogrulama) { ui.dogrulandi = true; if (!ui.hamleler.includes('guven')) ui.hamleler.push('guven'); }
    ui.yenile && ui.yenile();
  }

  // Grup A: riskli eylemden hemen önce, o olayın gerçek işaretini söyleyen kısa uyarı
  function uyariMetni(o) {
    const tur = turMap[o.tur];
    if (tur.gercekMi) return tur.uyariGercek || 'Devam etmeden önce göndereni resmî bir yoldan (uygulamadan, telefonla) doğrulayabilirsin.';
    const isr = V.turler.isaretler, id = (o.tasinanIsaretler || []).find((x) => isr[x]) || 'resmi_yol_disi';
    return isr[id];
  }
  function uyariGoster(o, ek) {
    D.durdur = true; o.ui.uyariT = Date.now();
    telefon.modal({ id: 'uyari', baslik: '⚠️ Dur, bir saniye', sinif: 'sonuc notr', govde: h('p', {}, uyariMetni(o)),
      dugmeler: [{ ad: 'Vazgeç, geri dön', fn: () => { D.durdur = false; o.ui.vazgecti = true; o.ui.hamleler.push('vazgecti'); o.ui.yenile && o.ui.yenile(); } },
        { ad: 'Yine de devam et', sinif: 'ikincil', fn: () => { D.durdur = false; olayBitir(o, 'eylem', ek); } }] });
  }

  // Olayı sonuçlandır, kaydet, sonucu göster
  function olayBitir(o, bitis, ek) {
    const ui = o.ui; if (ui.bitti) return;
    ui.bitti = true; clearTimeout(ui.zt); telefon.sesDurdur();
    const tur = turMap[o.tur];
    const sn = OlayMotoru.siniflandir(tur, o, bitis, ui.dogrulandi, ek), sinif = sn.sinif;
    const kayip = Math.min(sn.kayip, telefon.bakiye);   // bakiye 0'ın altına inmez
    const harcama = tur.gercekMi && bitis === 'eylem' && ek === 'para' ? Math.min(o.harcama || 0, telefon.bakiye) : 0;
    if (harcama) telefon.bakiyeDegistir(-harcama, 'Ödeme: ' + (o.gonderen.ad || 'kişi'));
    if (kayip) telefon.bakiyeDegistir(-kayip, 'Gönderilen: ' + (o.gonderen.ad || o.gonderen.numara));
    motor.sonucBildir(o, sinif);
    const kayit = { no: o.no + 1, asama: o.asama, tur: o.tur, gercekMi: o.gercekMi, zorluk: o.zorluk, isaretler: o.tasinanIsaretler || [], hamleler: ui.hamleler.concat(bitis === 'zamanasimi' ? ['zamanasimi'] : [bitis + (ek ? ':' + ek : '')]),
      sinif, kararSuresiMs: Date.now() - (ui.acildi || ui.teslim), paraDegisimi: -kayip, harcama, vazgecti: !!ui.vazgecti };
    D.olaylar.push(kayit); o._kayit = kayit; D.biten++;
    const eski = telefon.tel.querySelector('.gelen-arama'); if (eski) eski.remove();
    if (bitis === 'zamanasimi') { telefon.yenile && telefon.ekran === 'ana' ? telefon.anaGoster() : null; sonrasi(); return; }
    sonucGoster(o, sinif, kayip, ek, harcama);
  }
  function sonucGoster(o, sinif, kayip, ek, harcama) {
    const tur = turMap[o.tur], isr = V.turler.isaretler;
    D.durdur = true;
    const metin = {
      dogruTespit: 'Güzel! Bu bir tuzaktı ve sen onu durdurdun.',
      dogruGuven: harcama ? 'Bu mesaj gerçekti, ödeme de gerçek bir harcamaydı. Bakiyenden ' + harcama + ' TL düştü, kalan ' + telefon.bakiye + ' TL. Tuzak olmaması, her harcamanın ihtiyacın olduğu anlamına gelmez; bütçene uyup uymadığına da bak.' : ek === 'para' ? 'Bu mesaj gerçekti. Ödeme yapmadan önce bütçene bakmak yine de iyi bir alışkanlık.' : 'Bu mesaj gerçekti, tuzak değildi. Her mesajı engellemek de çözüm değil; doğrulayarak ilerlemek daha iyi.',
      kacirilanTuzak: 'Tuzak buydu.' + (kayip ? ' Sanal bakiyenden ' + kayip + ' TL gitti.' : ' Bu sefer zarar olmadı ama konuyu açık bırakmak risklidir.'),
      yanlisAlarm: 'Bu mesaj gerçekti. Her şeyi engellemek de çözüm değil; resmî yoldan doğrulamak daha iyi bir yoldur.'
    }[sinif];
    const govde = h('div', {}, h('p', {}, metin));
    if (ek && !tur.gercekMi) govde.append(h('p', { sinif: 'kucuk', style: 'margin-top:6px' }, 'Seçtiğin işlem: ' + (V.turler.eylemEtiketleri[ek] || ek)));
    if (D.grup === 'B') {   // Grup B: açıklama eylemden sonra, sonuçla birlikte
      if (tur.gercekMi) govde.append(h('div', { sinif: 'kart iyi', style: 'margin-top:8px' }, h('p', {}, h('b', {}, 'Gerçekti, çünkü: '), 'şu yolla doğrulanabilirdi → ' + tur.resmiYol), tur.uyariGercek ? h('p', { sinif: 'kucuk' }, tur.uyariGercek) : null));
      else govde.append(h('div', { sinif: 'kart uyari', style: 'margin-top:8px' }, h('p', {}, h('b', {}, 'İşaretler: ')), h('ul', { style: 'margin:4px 0 0;padding-left:18px;font-size:14px' }, (o.tasinanIsaretler || []).filter((x) => isr[x]).map((x) => h('li', {}, isr[x]))), h('p', { sinif: 'kucuk', style: 'margin-top:6px' }, 'Doğru yol: ' + tur.resmiYol)));
    }
    telefon.modal({ id: 'sonuc', baslik: sinif === 'kacirilanTuzak' ? 'Tuzak buydu' : sinif === 'yanlisAlarm' ? 'Bu gerçekti' : sinif === 'dogruGuven' ? 'Bu gerçekti' : 'Sonuç', sinif: 'sonuc ' + (sinif === 'dogruTespit' ? 'iyi' : sinif === 'dogruGuven' ? 'notr' : 'kotu'), govde,
      dugmeler: [{ ad: 'Tamam', fn: () => { D.durdur = false; telefon.anaGoster(); sonrasi(); } }] });
  }

  // Her olaydan sonra: kart 1 / bitiş kontrolü
  function sonrasi() {
    if (D.biten === V.ayarlar.cekirdekOlay && !D.kart1) { D.kart1 = true; D.durdur = true; setTimeout(() => kartGoster(0, () => { D.durdur = false; }), 300); }
    if (D.biten >= V.ayarlar.toplamOlay) { D.bitisYapildi = true; setTimeout(() => kartGoster(1, ozguvenSon), 600); }
    else if (telefon.yenile && telefon.ekran === 'ana') telefon.yenile();
  }

  // ---------- 6. günün olayı kartları ----------
  function kartGoster(i, bitince) {
    const k = V.kartlar[i], r = Rng(D.tohum + '#kart#' + i), tutar = r.tam(150, 400);
    const t0 = Date.now(); telefon.sesDurdur();
    const kap = h('div', { sinif: 'kart-tam', 'data-kart': k.id });
    const ac = (sc) => {
      kap.innerHTML = '';
      const iyi = sc.sonuc === 'guvenli';
      kap.append(h('h2', {}, k.baslik), h('div', { sinif: 'sahne' }, sc.geriBildirim), h('div', { sinif: 'sahne' }, h('b', {}, 'Özet: '), k.yorum), h('button', { sinif: 'btn', id: 'kart-devam', onclick: () => { kap.remove(); bitince(); } }, 'Devam'));
      D.kartlar.push({ no: 'kart' + (i + 1), asama: 'kart', tur: k.id, gercekMi: false, zorluk: '', isaretler: sc.isaretler || [], hamleler: [sc.metin], sinif: iyi ? 'dogruTespit' : 'kacirilanTuzak', kararSuresiMs: Date.now() - t0, paraDegisimi: 0, vazgecti: false });
    };
    kap.append(h('div', { sinif: 'kucuk', style: 'color:#c7d2fe' }, 'Günün olayı ' + (i + 1) + ' / 2'), h('h2', {}, k.baslik), h('div', { sinif: 'sahne' }, k.sahne.replace('{tutar}', tutar)),
      ...k.secenekler.map((sc) => h('button', { sinif: 'btn', onclick: () => ac(sc) }, sc.metin)));
    EKRAN.append(kap);
  }

  // ---------- 7. son özgüven + rapor ----------
  function ozguvenSon() {
    telefon.durdur(); let puan = null;
    const dugme = h('button', { sinif: 'btn', id: 'son-devam', disabled: true, onclick: () => { D.ozguvenBitis = puan; rapor(); } }, 'Sonucumu gör');
    sayfa(h('h2', {}, 'Son bir soru'), h('div', { sinif: 'kart' }, h('p', {}, 'Şimdi kendine kaç verirsin?'), puan10((v) => { puan = v; dugme.disabled = false; })), dugme);
  }
  function hesapla() {
    const say = (s) => D.olaylar.filter((o) => o.sinif === s).length;
    const dT = say('dogruTespit'), kT = say('kacirilanTuzak'), yA = say('yanlisAlarm'), dG = say('dogruGuven');
    const gercek = dG + yA;
    return { dT, kT, yA, dG, yakalama: dT + kT ? dT / (dT + kT) : null, yanlisAlarm: gercek ? yA / gercek : null };
  }
  function rapor() {
    const s = hesapla(), isr = V.turler.isaretler;
    D.yakalamaOrani = s.yakalama; D.yanlisAlarmOrani = s.yanlisAlarm; D.sonPara = telefon.bakiye; D.tarih = new Date().toISOString();
    Kayit.sonucuKaydet({ katilimciKodu: D.kod, grup: D.grup, sinif: D.sinif || '', ilgi: D.ilgi || '', tohum: D.tohum, tarih: D.tarih, ozguvenBasla: D.ozguvenBasla, ozguvenBitis: D.ozguvenBitis, testDogru: D.testDogru,
      test: D.test.map((t) => ({ id: t.id, dogruMu: t.dogruMu, emin: t.emin })), olaylar: D.olaylar, kartlar: D.kartlar, yakalamaOrani: s.yakalama, yanlisAlarmOrani: s.yanlisAlarm, sonPara: D.sonPara });
    // Her grup için tüm işaretler son ekranda gösterilir
    const goruldu = new Set(); D.olaylar.forEach((o) => (o.isaretler || []).forEach((x) => goruldu.add(x))); D.kartlar.forEach((o) => (o.isaretler || []).forEach((x) => goruldu.add(x)));
    const satirlar = D.olaylar.map((o) => {
      const tur = turMap[o.tur];
      return h('tr', {}, h('td', {}, String(o.no)), h('td', {}, tur.ad, h('br'), h('span', { sinif: 'rozet' }, tur.gercekMi ? 'gerçek' : 'tuzak')), h('td', {}, SINIF_AD[o.sinif]),
        h('td', { sinif: 'kucuk' }, tur.gercekMi ? 'Gerçekti, çünkü şu yolla doğrulanabilirdi: ' + tur.resmiYol : (o.isaretler.length ? o.isaretler.map((x) => isr[x]).filter(Boolean).join(' ') : tur.aciklama)));
    });
    sayfa(h('h1', {}, 'Sonuçların'),
      h('div', { sinif: 'kart iyi' }, h('p', {}, '🎯 Tuzakları yakalama oranı: ', h('b', { id: 'r-yakalama' }, yuzde(s.yakalama))), h('p', {}, '🔔 Yanlış alarm oranı (gerçek mesajlara): ', h('b', { id: 'r-alarm' }, yuzde(s.yanlisAlarm)))),
      h('div', { sinif: 'kart' }, h('p', {}, '💰 Sanal para: ', h('b', {}, telefon.bakiye + ' TL'), ' (başlangıç ' + V.ayarlar.baslangicParaTL + ' TL)'),
        h('p', { sinif: 'kucuk' }, 'Tuzaklara kaptırılan: ' + D.olaylar.reduce((a, o) => a - (o.paraDegisimi || 0), 0) + ' TL · Gerçek ödemeler: ' + D.olaylar.reduce((a, o) => a + (o.harcama || 0), 0) + ' TL'),
        h('p', {}, '🪞 Özgüven: başta ', h('b', {}, D.ozguvenBasla + '/10'), ', şimdi ', h('b', {}, D.ozguvenBitis + '/10'), '. Testte ', h('b', {}, D.testDogru + '/' + D.test.length), ' doğru.')),
      h('div', { sinif: 'kart' }, h('b', {}, 'Olay olay'), h('table', { sinif: 'tablo' }, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Mesaj'), h('th', {}, 'Sonuç'), h('th', {}, 'Not')), satirlar)),
      h('div', { sinif: 'kart uyari' }, h('b', {}, 'Tuzak işaretleri'), h('ul', { style: 'margin:6px 0 0;padding-left:18px' }, Object.keys(isr).map((x) => h('li', { style: goruldu.has(x) ? 'font-weight:600' : '' }, isr[x])))),
      h('div', { sinif: 'kart', style: 'text-align:center' }, h('h2', {}, 'Dur, yavaşla, resmî yoldan doğrula.'), h('p', { sinif: 'kucuk' }, 'Katılımcı kodun: ' + D.kod + ' · Verilerin sadece bu cihazda, anonim olarak saklanır. Oynadığın için teşekkürler!')),
      h('button', { sinif: 'btn ikincil', onclick: () => { location.href = location.pathname + (Q.get('grup') ? '?grup=' + Q.get('grup') : ''); } }, 'Yeniden oyna'));
  }

  // ---------- başlat ----------
  async function basla() {
    try { await yukle(); } catch (e) {
      sayfa(h('h2', {}, 'Dosyalar yüklenemedi'), h('p', {}, 'Bu sayfa doğrudan dosyadan açılmış olabilir. Bir yerel sunucu ile açman gerekir (README’ye bak): python3 -m http.server'));
      return;
    }
    const g = (Q.get('grup') || '').toUpperCase();
    D = { kod: 'K-' + Math.random().toString(36).slice(2, 6).toUpperCase(), grup: ['A', 'B', 'C'].indexOf(g) >= 0 ? g : ['A', 'B', 'C'][Math.floor(Math.random() * 3)], tohum: Q.get('tohum') || Rng.yeniTohum(), sinif: '', ilgi: '' };
    window.__oyun = { D: () => D, V: () => V, motor: () => motor, telefon: null, hamle, hesapla };
    giris();
  }
  basla();
})();
