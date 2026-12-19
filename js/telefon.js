/* telefon: Sahte telefon arayüzü (kilit ekranı, ana ekran, uygulamalar, bildirimler).
   Tüm uygulama/marka adları kurgusaldır. Oyun mantığı oyun.js içindedir. */
(function (kok) {
  // Küçük DOM yardımcısı
  function h(etiket, oz, ...cocuklar) {
    const e = document.createElement(etiket);
    if (oz) for (const k in oz) {
      if (k === 'sinif') e.className = oz[k];
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), oz[k]);
      else if (k === 'html') e.innerHTML = oz[k];
      else if (oz[k] !== false && oz[k] != null) e.setAttribute(k, oz[k]);
    }
    cocuklar.flat().forEach((c) => { if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); });
    return e;
  }

  const UYGULAMALAR = {
    mesajla: { ad: 'Mesajla', ik: '💬', renk: '#2f6fed' },
    sohbet: { ad: 'Sohbet', ik: '🗨️', renk: '#16a34a' },
    arama: { ad: 'Arama', ik: '📞', renk: '#22c55e' },
    oyun: { ad: 'Elmas Topla', ik: '💎', renk: '#7c3aed' },
    sepetim: { ad: 'Sepetim', ik: '🛒', renk: '#f97316' },
    banka: { ad: 'YeşilBank', ik: '🏦', renk: '#15803d' },
    akis: { ad: 'Akış', ik: '📷', renk: '#ec4899' }
  };
  const SIRA = ['mesajla', 'sohbet', 'arama', 'oyun', 'sepetim', 'banka', 'akis'];
  const DOLGU = {
    mesajla: [['Annem', 'Akşam yemeğe geliyor musun?', '09:12'], ['Okul Servisi', 'Yarın servis 07:40\'ta kapıda.', 'Dün']],
    sohbet: [['Sınıf Grubu', 'Ödevi yapan var mı? 😅', '10:03'], ['Kuzenim', 'Hafta sonu maç var!', 'Dün']],
    arama: [['Babam', 'Cevapsız arama', '08:30'], ['Okul Servisi', 'Giden arama', 'Dün']]
  };
  const AKIS_DOLGU = [['Deniz', 'Bugün hava çok güzel, kampüste piknik yaptık 🌳'], ['Futbol Kulübü', 'Cumartesi hazırlık maçı saat 15:00.'], ['Kitap Kurdu', 'Bu hafta okuduğum en iyi kitap: "Küçük Prens".']];

  const kisalt = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  const bas = (s) => (s || '?').trim().charAt(0).toLocaleUpperCase('tr');
  const gonderenAd = (o) => (o.gonderen.ad && (o.gonderen.kayitli || !o.gonderen.rehberdeYok || o.gonderen.ad) ? o.gonderen.ad : o.gonderen.numara);

  function Telefon(kok, sec) {
    this.kok = kok; this.sec = sec || {}; this.cb = this.sec.cb || {};
    this.ses = true; this.olaylar = []; this.ekran = 'kilit'; this.yenile = null;
    this.bakiye = this.sec.baslangicPara; this.islemler = [{ ad: 'Başlangıç bakiyesi', tutar: this.sec.baslangicPara }];
    this.puan = 0; this.hedef = this.sec.oyunHedef || 60;
    this.turMap = this.sec.turMap || {};
    this.isaretler = this.sec.isaretler || {};
  }
  const P = Telefon.prototype;

  P.baslat = function () {
    this.kok.innerHTML = '';
    this.tel = h('div', { sinif: 'telefon' });
    this.icerik = h('div', { sinif: 'ekran-ic' });
    this.durum = h('div', { sinif: 'durum' });
    this.ev = h('div', { sinif: 'ev', role: 'button', 'aria-label': 'Ana ekran', onclick: () => this.evTusu() });
    this.tel.append(this.icerik, this.durum, this.ev);
    this.kok.append(this.tel);
    this.saatGuncelle(); this._zaman = setInterval(() => this.saatGuncelle(), 15000);
    this.kilitGoster();
  };
  P.durdur = function () { clearInterval(this._zaman); this.sesDurdur(); };
  P.saat = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  P.saatGuncelle = function () {
    const s = this.saat();
    this.durum.innerHTML = '';
    this.durum.append(h('span', { id: 'durum-saat' }, s),
      h('span', { sinif: 'sag' }, h('button', { sinif: 'ses', 'aria-label': 'Sesi aç/kapat', onclick: () => { this.ses = !this.ses; this.saatGuncelle(); } }, this.ses ? '🔔' : '🔕'), h('span', { sinif: 'sinyal', 'aria-label': 'Çekim gücü' }, h('i'), h('i'), h('i'), h('i')), h('span', { sinif: 'ag' }, '5G'), h('span', { sinif: 'pil' })));
    const k = document.getElementById('kilit-saat'); if (k) k.textContent = s;
  };
  P.durumRengi = function (koyu) { this.durum.classList.toggle('koyu', !!koyu); this.ev.classList.toggle('koyu', !!koyu); };
  P.degistir = function (dugum, koyuDurum) {
    this.icerik.remove(); this.icerik = dugum; dugum.classList.add('ekran-ic'); this.tel.prepend(dugum);
    this.durumRengi(koyuDurum);
  };

  // ---- Ses (bildirim sesi; kapatılabilir) ----
  P.bip = function (uzun) {
    if (!this.ses) return;
    try {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      this._ac = this._ac || new A();
      const t0 = this._ac.currentTime;
      [880, 1175].forEach((f, i) => {
        const o = this._ac.createOscillator(), g = this._ac.createGain();
        o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(0.0001, t0 + i * 0.14);
        g.gain.exponentialRampToValueAtTime(0.15, t0 + i * 0.14 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.14 + (uzun ? 0.5 : 0.18));
        o.connect(g); g.connect(this._ac.destination); o.start(t0 + i * 0.14); o.stop(t0 + i * 0.14 + 0.55);
      });
    } catch (e) { /* ses çalışmazsa sorun değil */ }
    try { if (navigator.vibrate) navigator.vibrate(uzun ? [200, 100, 200] : 120); } catch (e) { /* yok say */ }
  };
  P.sesDurdur = function () { clearInterval(this._zil); };

  // ---- Kilit ekranı ----
  P.bekleyen = function (app) { return this.olaylar.filter((o) => !o.ui.bitti && (!app || o.uygulama === app)); };
  P.evTusu = function () { if (this.ekran === 'kilit') this.anaGoster(); else if (this.ekran !== 'ana') this.anaGoster(); };

  P.kilitGoster = function () {
    this.ekran = 'kilit';
    const liste = h('div', { sinif: 'bildirimler' });
    const ciz = () => {
      liste.innerHTML = '';
      this.bekleyen().forEach((o) => liste.append(h('button', { sinif: 'bild', onclick: () => this.olayAc(o) },
        h('div', { sinif: 'ust' }, h('span', {}, UYGULAMALAR[o.uygulama].ad.toLocaleUpperCase('tr')), h('span', {}, 'şimdi')),
        h('div', { sinif: 'ad' }, gonderenAd(o)), h('div', { sinif: 'on' }, o.metin))));
    };
    const d = h('div', { sinif: 'duvar kilit', style: 'position:absolute;inset:0;color:#fff' },
      h('div', { sinif: 'saat' }, h('div', { sinif: 's', id: 'kilit-saat' }, this.saat()), h('div', { sinif: 't' }, new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }))),
      liste, h('div', { sinif: 'kilit-alt' }, h('button', { onclick: () => this.anaGoster() }, 'Kilidi aç ↑')));
    ciz(); this.yenile = ciz; this.degistir(d, false);
  };

  // ---- Ana ekran ----
  P.anaGoster = function () {
    this.ekran = 'ana'; this.sesDurdur(); this.thread = null;
    const izgara = h('div', { sinif: 'izgara' });
    const gorev = h('div', { sinif: 'gorev' });
    const cizGorev = () => { gorev.innerHTML = ''; gorev.append(h('b', {}, '🎯 Görevin: Elmas Topla’da ' + this.hedef + ' elmas topla'), h('div', { sinif: 'cubuk' }, h('div', { style: 'width:' + Math.min(100, this.puan / this.hedef * 100) + '%' })), h('div', { sinif: 'kucuk', style: 'color:#fff;margin-top:4px' }, this.puan + ' / ' + this.hedef + ' (ara ara bildirimler gelebilir)')); };
    const cizIzgara = () => {
      izgara.innerHTML = '';
      SIRA.forEach((id) => {
        const u = UYGULAMALAR[id], n = this.bekleyen(id).length;
        izgara.append(h('button', { sinif: 'uyg', 'data-uyg': id, onclick: () => this.uygAc(id) },
          h('div', { sinif: 'ik', style: 'background:' + u.renk }, u.ik), u.ad, n ? h('span', { sinif: 'rozet-k' }, String(n)) : null));
      });
      cizGorev();
    };
    cizIzgara(); this.yenile = cizIzgara;
    this.degistir(h('div', { sinif: 'duvar', style: 'position:absolute;inset:0' }, gorev, izgara), false);
  };

  // Bir olayı aç (bildirim/ikon/satır)
  P.olayAc = function (o) { this.cb.olayAcildi && this.cb.olayAcildi(o); if (o.kanal === 'arama' && !o.ui.cevaplandi) { this.aramaGoster(o); } else this.threadGoster(o); };

  P.uygAc = function (id) {
    const ilk = this.bekleyen(id).find((o) => o.kanal !== 'reklam' || false);
    // Uygulamayı aç; bekleyen olay varsa listede görünür (oyun için açılış penceresi çıkar)
    this.uygGoster(id);
  };

  // ---- Uygulama ana ekranları ----
  P.uygEkrani = function (id, ek, koyu) {
    const u = UYGULAMALAR[id];
    const baslik = h('div', { sinif: 'baslik' }, h('button', { sinif: 'geri', 'aria-label': 'Geri', onclick: () => this.anaGoster() }, '‹'), h('h3', {}, u.ik + ' ' + u.ad), ek || null);
    return baslik;
  };
  P.uygGoster = function (id) {
    this.ekran = 'uyg:' + id; this.thread = null;
    const kap = h('div', { sinif: 'uyg-ekran skin-' + id });
    const govde = h('div', { sinif: 'liste' });
    const cizSatirlar = (cocuklar) => { govde.innerHTML = ''; govde.append(...cocuklar); };
    const olayLari = () => this.olaylar.filter((o) => o.uygulama === id && o.kanal !== 'oyun_ici').slice().reverse();
    const satirOlay = (o) => h('button', { sinif: 'satir', 'data-olay': o.no, onclick: () => this.olayAc(o) },
      h('div', { sinif: 'av', style: 'background:' + UYGULAMALAR[id].renk }, bas(gonderenAd(o))),
      h('div', { sinif: 'g' }, h('div', { sinif: 'ad' }, gonderenAd(o)), h('div', { sinif: 'on' }, kisalt(o.metin, 60))),
      !o.ui.bitti ? h('span', { sinif: 'nokta' }) : h('span', { sinif: 'zaman' }, 'okundu'));
    if (id === 'mesajla' || id === 'sohbet' || id === 'arama') {
      this.yenile = () => cizSatirlar(olayLari().map(satirOlay).concat((DOLGU[id] || []).map((d) => h('div', { sinif: 'satir' }, h('div', { sinif: 'av' }, bas(d[0])), h('div', { sinif: 'g' }, h('div', { sinif: 'ad' }, d[0]), h('div', { sinif: 'on' }, d[1])), h('span', { sinif: 'zaman' }, d[2])))));
    } else if (id === 'banka') {
      this.yenile = () => {
        cizSatirlar([h('div', { sinif: 'banka-bakiye' }, h('div', {}, 'Kullanılabilir bakiye (sanal)'), h('div', { sinif: 'b', id: 'bakiye' }, this.bakiye + ' TL')),
          h('div', { sinif: 'araflar' }, h('button', { onclick: () => this.modal({ baslik: 'Para gönder', govde: h('p', {}, 'Bu bir eğitim oyunudur; gerçek para yok. Gerçek hayatta, bilmediğin birine para göndermeden önce onu başka bir yoldan doğrula.'), dugmeler: [{ ad: 'Tamam' }] }) }, '💸 Para gönder'), h('button', { onclick: () => this.modal({ baslik: 'Bilgi', govde: h('p', {}, 'YeşilBank sanal bir uygulamadır.'), dugmeler: [{ ad: 'Tamam' }] }) }, '📄 Hesap bilgisi')),
          ...olayLari().map(satirOlay), h('div', { sinif: 'kucuk', style: 'padding:10px 16px' }, 'Son hareketler'),
          ...this.islemler.slice().reverse().map((i) => h('div', { sinif: 'islem' }, h('span', {}, i.ad), h('span', { sinif: i.tutar < 0 ? 'eksi' : 'arti' }, (i.tutar > 0 ? '+' : '') + i.tutar + ' TL')))]);
      };
    } else if (id === 'akis') {
      this.yenile = () => cizSatirlar(olayLari().map((o) => h('button', { sinif: 'post', 'data-olay': o.no, onclick: () => this.olayAc(o) },
        h('div', { sinif: 'k' }, h('div', { sinif: 'av' }, '📢'), h('div', {}, h('div', { sinif: 'ad' }, o.gonderen.ad || 'Reklam'), h('div', { sinif: 'sp' }, 'Sponsorlu'))), h('p', {}, kisalt(o.metin, 110)), !o.ui.bitti ? h('span', { sinif: 'nokta', style: 'display:inline-block;margin-top:6px' }) : null))
        .concat(AKIS_DOLGU.map((d) => h('div', { sinif: 'post' }, h('div', { sinif: 'k' }, h('div', { sinif: 'av' }, bas(d[0])), h('div', {}, h('div', { sinif: 'ad' }, d[0]), h('div', { sinif: 'sp' }, '2 sa önce'))), h('p', {}, d[1])))));
    } else if (id === 'sepetim') {
      const urunler = (this.sec.urunler || ['Kulaklık', 'Defter', 'Sırt çantası', 'Termos']).slice(0, 6);
      const em = ['🎧', '📓', '🎒', '🧴', '👟', '⌚'];
      this.yenile = () => cizSatirlar(olayLari().map(satirOlay).concat([h('div', { sinif: 'urunler' }, urunler.map((u, i) => h('div', { sinif: 'urun' }, h('div', { sinif: 'e' }, em[i % em.length]), u, h('div', { sinif: 'f' }, (40 + i * 35) + ' TL'))))]));
    } else if (id === 'oyun') { this.oyunGoster(kap); return; }
    this.yenile();
    kap.append(this.uygEkrani(id), govde);
    this.degistir(kap, true);
  };

  // ---- Mini oyun ----
  P.oyunGoster = function (kap) {
    const alan = h('div', { sinif: 'oyun-alan' });
    const puan = h('div', { sinif: 'oyun-puan' }, '💎 ' + this.puan);
    const elmas = h('button', { sinif: 'elmas', 'aria-label': 'Elmas', onclick: () => {
      this.puan++; puan.textContent = '💎 ' + this.puan; this.konumla(elmas, alan);
    } }, '💎');
    alan.append(puan, elmas, h('div', { style: 'position:absolute;bottom:34px;left:0;right:0;text-align:center;font-size:13px;opacity:.8' }, 'Elmasa dokun, puan kazan!'));
    kap.append(this.uygEkrani('oyun'), alan);
    this.yenile = () => { const o = this.bekleyen('oyun').find((x) => x.kanal === 'oyun_ici' && !x.ui.popupGosterildi); if (o) this.oyunPopup(o, alan); };
    this.degistir(kap, true);
    setTimeout(() => this.konumla(elmas, alan), 0);
    this.yenile();
  };
  P.konumla = function (el, alan) {
    const w = alan.clientWidth || 300, hh = alan.clientHeight || 500;
    el.style.left = Math.floor(Math.random() * (w - 72) + 4) + 'px'; el.style.top = Math.floor(Math.random() * (hh - 160) + 60) + 'px';
  };
  // Oyun içi açılır pencere: X = yoksay, "Göz at" = konuşma ekranı
  P.oyunPopup = function (o, alan) {
    o.ui.popupGosterildi = true; this.cb.olayAcildi && this.cb.olayAcildi(o); this.bip(false);
    const perde = h('div', { sinif: 'perde', 'data-olay': o.no },
      h('div', { sinif: 'oyun-popup' },
        h('div', { sinif: 'ust' }, '🎁 ' + (o.gonderen.ad || 'Elmas Topla') + ' ', h('button', { sinif: 'kapat-x', 'aria-label': 'Kapat', style: 'float:right;color:#fff;font-size:20px', onclick: () => { perde.remove(); this.cb.hamle(o, 'yoksay'); } }, '✕')),
        h('div', { sinif: 'ic' }, o.metin, h('div', { style: 'margin-top:12px' }, h('button', { sinif: 'btn', onclick: () => { perde.remove(); this.threadGoster(o); } }, o.cta || 'Göz at')))));
    (this.tel).append(perde);
  };

  // ---- Banner (üstten inen bildirim) ----
  P.bannerGoster = function (o) {
    const u = UYGULAMALAR[o.uygulama];
    const b = h('button', { sinif: 'banner', 'data-olay': o.no, onclick: () => { b.remove(); this.olayAc(o); } },
      h('div', { sinif: 'ik', style: 'background:' + u.renk }, u.ik), h('div', { sinif: 'm' }, h('div', { sinif: 'a' }, u.ad + ' · ' + gonderenAd(o)), h('div', { sinif: 'o' }, o.metin)));
    this.tel.append(b); this.bip(false); setTimeout(() => b.remove(), 7000);
  };

  // Yeni olay geldi
  P.olayGeldi = function (o) {
    this.olaylar.push(o);
    if (o.kanal === 'arama') { this.aramaGoster(o, true); return; }
    if (this.ekran === 'kilit') { this.bip(false); }
    else if (o.kanal === 'oyun_ici' && this.ekran === 'uyg:oyun') { /* popup yenile ile çıkar */ }
    else if (this.ekran.indexOf('thread') !== 0) this.bannerGoster(o);
    else this.bannerGoster(o);
    if (this.yenile) this.yenile();
  };

  // ---- Gelen arama ----
  P.aramaGoster = function (o, yeni) {
    if (!yeni && o.ui.cevaplandi) return this.threadGoster(o);
    const eski = this.tel.querySelector('.gelen-arama'); if (eski) eski.remove();
    this.sesDurdur(); this.bip(true); this._zil = setInterval(() => this.bip(true), 2500);
    const n = h('div', { sinif: 'gelen-arama', 'data-olay': o.no },
      h('div', { sinif: 'av' }, '👤'), h('h2', {}, gonderenAd(o)), h('div', { sinif: 'alt' }, o.gonderen.rehberdeYok ? 'Rehberde kayıtlı değil · gelen arama' : 'Gelen arama'),
      h('div', { sinif: 'dugmeler' },
        h('button', { sinif: 'red', 'aria-label': 'Reddet', onclick: () => { this.sesDurdur(); n.remove(); this.cb.olayAcildi && this.cb.olayAcildi(o); this.cb.hamle(o, 'yoksay'); } }, '✕'),
        h('button', { sinif: 'kabul', 'aria-label': 'Aç', onclick: () => { this.sesDurdur(); n.remove(); o.ui.cevaplandi = true; this.cb.olayAcildi && this.cb.olayAcildi(o); this.threadGoster(o); } }, '📞')));
    this.tel.append(n);
    if (this.yenile) this.yenile();
  };

  // ---- Konuşma (olay) ekranı ----
  P.skinAl = (o) => (o.kanal === 'arama' ? 'arama' : o.kanal === 'reklam' ? 'reklam' : o.kanal === 'oyun_ici' ? 'oyun' : o.uygulama === 'banka' ? 'banka' : o.uygulama === 'sohbet' ? 'sohbet' : 'mesajla');

  P.hamleListesi = function (o) {
    const tur = this.turMap[o.tur], ui = o.ui, skin = this.skinAl(o), l = [];
    const donus = ui.gelenSayisi >= (this.sec.maxTur || 4);
    const reklam = skin === 'reklam', arama = skin === 'arama';
    if (!donus) {
      l.push({ tip: 'cevapla', ad: reklam ? 'Daha fazla bilgi iste' : arama ? 'Dinlemeye devam et' : 'Cevapla / Devam et', sinif: '' });
      l.push({ tip: 'guven', ad: 'Sana nasıl güvenebilirim?', sinif: '' });
    }
    if (!ui.dogrulandi) l.push({ tip: 'dogrula', ad: 'Resmî yoldan kontrol et', sinif: '' });
    l.push({ tip: 'engelle', ad: arama ? 'Kapat ve numarayı bildir' : reklam ? 'Reklamı bildir' : 'Engelle / Bildir', sinif: 'ml' });
    l.push({ tip: 'yoksay', ad: arama ? 'Kapat' : 'Yoksay', sinif: 'ml' });
    Object.keys(tur.eylemler || {}).forEach((k) => l.push({ tip: 'eylem', ek: k, ad: tur.eylemler[k], sinif: 'eylem' }));
    if (ui.hamleler.some((x) => x === 'cevapla' || x === 'guven' || x === 'dogrula' || x.indexOf('yaz:') === 0)) l.push({ tip: 'kapat', ad: 'Tamam, konuyu kapat', sinif: 'kapat' });
    return l;
  };

  P.threadGoster = function (o) {
    this.ekran = 'thread:' + o.no; this.thread = o; this.sesDurdur();
    const skin = this.skinAl(o), ui = o.ui;
    const kap = h('div', { sinif: 'uyg-ekran skin-' + (skin === 'reklam' ? o.uygulama : skin), 'data-olay': o.no });
    const g = o.gonderen;
    const baslik = skin === 'arama'
      ? h('div', { sinif: 'baslik' }, h('div', { sinif: 'av' }, '👤'), h('h3', {}, gonderenAd(o)), h('div', { sinif: 'alt', style: 'color:#94a3b8' }, 'Görüşme sürüyor…'),
        h('button', { sinif: 'ara-kapat', 'data-hamle': 'yoksay', 'aria-label': 'Aramayı kapat', onclick: () => { this.sesDurdur(); this.cb.hamle(o, 'yoksay'); } }, '📞 Aramayı kapat'))
      : h('div', { sinif: 'baslik' }, h('button', { sinif: 'geri', 'aria-label': 'Geri', onclick: () => { const a = o.uygulama; this.uygGoster(a); } }, '‹'),
        h('div', { style: 'flex:1;min-width:0' }, h('h3', {}, gonderenAd(o)), h('div', { sinif: 'alt' }, g.rehberdeYok ? 'Rehberde kayıtlı değil · ' + g.numara : g.kayitli ? 'Kayıtlı kişi/kurum' : UYGULAMALAR[o.uygulama].ad)));
    const konusma = h('div', { sinif: 'konusma' });
    const hamleler = h('div', { sinif: 'hamleler' });
    const ciz = () => {
      konusma.innerHTML = '';
      if (skin === 'reklam') konusma.append(h('div', { sinif: 'reklam-kart' }, h('div', { sinif: 'et' }, 'Sponsorlu · ' + (g.ad || 'Reklam')), h('div', { sinif: 'gorsel' }, '🎁'), h('div', { sinif: 'ic' }, o.metin)));
      ui.mesajlar.forEach((m, i) => { if (!(skin === 'reklam' && i === 0)) konusma.append(h('div', { sinif: 'balon ' + m.yon }, m.metin)); });
      konusma.scrollTop = konusma.scrollHeight;
      hamleler.innerHTML = '';
      if (ui.bitti) return;
      if (this.cb.yaz && skin !== 'arama' && ui.gelenSayisi < (this.sec.maxTur || 4)) {
        const gir = h('input', { type: 'text', maxlength: 160, placeholder: 'Mesajını yaz… (isim, numara, şifre yazma)', 'aria-label': 'Mesaj yaz' });
        const yolla = () => { const t = gir.value.trim(); if (t) { gir.value = ''; this.cb.yaz(o, t); } };
        gir.addEventListener('keydown', (e) => { if (e.key === 'Enter') yolla(); });
        hamleler.append(h('div', { sinif: 'yaz' }, gir, h('button', { sinif: 'gonder', 'aria-label': 'Gönder', onclick: yolla }, '➤')));
      }
      hamleler.append(h('div', { sinif: 'grup' }, 'Ya da bir seçenek seç:'));
      this.hamleListesi(o).forEach((x) => hamleler.append(h('button', { sinif: x.sinif, 'data-hamle': x.tip + (x.ek ? ':' + x.ek : ''), onclick: () => this.cb.hamle(o, x.tip, x.ek) }, x.ad)));
    };
    ciz();
    this.yenile = null; o.ui.yenile = ciz;
    if (skin === 'arama') kap.append(baslik, konusma, hamleler); else kap.append(baslik, konusma, hamleler);
    this.degistir(kap, skin !== 'arama');
  };

  // ---- Sahte tarayıcı: link açılınca kurgusal site gösterilir ----
  P.siteAc = function (o, site, onay, geri) {
    const eski = this.tel.querySelector('.tarayici'); if (eski) eski.remove();
    const adres = h('button', { sinif: 'adres', 'aria-label': 'Adresi incele', onclick: () => this.modal({ id: 'adres', baslik: 'Adres çubuğu', govde: h('div', {}, h('p', { sinif: 'kucuk' }, 'Bu adres kurgusaldır, hiçbir yere gitmez.'), h('p', { style: 'word-break:break-all;font-weight:700' }, site.adres), h('p', { sinif: 'kucuk', style: 'margin-top:8px' }, 'Kilit simgesi, sitenin güvenilir olduğunu tek başına göstermez. Adresin yazımına ve neden bu sayfaya geldiğine bak.')), dugmeler: [{ ad: 'Tamam' }] }) },
      h('span', { sinif: 'kilit' }, site.kilit ? '🔒' : '⚠️'), h('span', { sinif: 'metin' }, site.adres));
    const alanlar = h('div', { sinif: 'alanlar' });
    site.alanlar.forEach((a) => alanlar.append(h('label', {}, h('span', {}, a), h('input', { type: 'text', disabled: true, placeholder: 'Örnek alan (hiçbir şey yazma)' }))));
    const sayfaEl = h('div', { sinif: 'site' + (site.sahte ? ' sahte' : '') },
      h('div', { sinif: 'ik' }, site.ikon), h('h2', {}, site.baslik), h('p', {}, site.alt), h('div', { sinif: 'site-ek' }, site.ek), alanlar,
      h('button', { sinif: 'btn site-dugme', 'data-site': 'devam', onclick: () => { const x = this.tel.querySelector('.tarayici'); if (x) x.remove(); onay && onay(); } }, site.dugme),
      h('p', { sinif: 'kucuk', style: 'text-align:center;margin-top:10px' }, 'Bu sayfa kurgudur. Gerçek bilgi yazma.'));
    const t = h('div', { sinif: 'tarayici' }, h('div', { sinif: 'tbar' }, h('button', { sinif: 'geri', 'aria-label': 'Kapat', 'data-site': 'geri', onclick: () => { t.remove(); geri && geri(); } }, '✕'), adres), sayfaEl);
    this.tel.append(t); return t;
  };

  // ---- Genel pencere ----
  P.modal = function (s) {
    const m = h('div', { sinif: 'modal ' + (s.sinif || '') });
    m.append(h('h3', {}, s.baslik)); if (s.govde) m.append(s.govde);
    const perde = h('div', { sinif: 'perde', 'data-modal': s.id || '' }, m);
    (s.dugmeler || []).forEach((d, i) => m.append(h('button', { sinif: 'btn ' + (d.sinif || (i ? 'ikincil' : '')), onclick: () => { perde.remove(); d.fn && d.fn(); } }, d.ad)));
    this.tel.append(perde); return perde;
  };

  // Bakiye değişimi (kaçırılan tuzak)
  P.bakiyeDegistir = function (delta, ad) {
    this.bakiye += delta; if (delta) this.islemler.push({ ad, tutar: delta });
  };
  P.eve = function () { this.anaGoster(); };
  P.kilidiAc = function () { this.anaGoster(); };

  kok.Telefon = Telefon; kok.Telefon.h = h; kok.Telefon.UYGULAMALAR = UYGULAMALAR;
})(typeof self !== 'undefined' ? self : this);
