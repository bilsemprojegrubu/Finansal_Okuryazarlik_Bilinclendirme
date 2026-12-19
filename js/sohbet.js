/* sohbet: yazılan mesaja cevap. 1) varsa yapay zekâ ucu (ayarlar.yzUrl), 2) yoksa yerel niyet motoru. Hepsi kurgudur. */
(function (kok) {
  const norm = (s) => String(s).toLocaleLowerCase('tr').replace(/[.,!?;:()'"]/g, ' ');
  const NIYET = [
    ['kisisel', /(şifre|sifre|kod|t\.?c|kimlik no|kart no|cvv|iban)/],
    ['kimlik', /(kimsin|kim bu|kimsiniz|adın ne|adınız|hangi (firma|kurum|şirket)|nerelisin)/],
    ['kanit', /(kanıt|ispat|belge|gerçek mi|doğru mu|dolandır|sahte|yalan|güven(m|e)|emin değilim)/],
    ['resmi', /(resmi|resmî|müşteri hizmet|bankayı ara|uygulamadan|kontrol ed|teyit|doğrula|annem|babam|öğretmen|sormam lazım|danış)/],
    ['neden', /(neden|niye|niçin|acele|yarın|sonra|bekle)/],
    ['link', /(link|site|adres|tıkla)/],
    ['para', /(para|ödeme|öde|ücret|kaç (tl|lira)|tutar|gönder)/],
    ['red', /(hayır|hayir|olmaz|vermem|yapmayacağım|istemiyorum|ilgilenmiyorum|engell|şikayet|bildir|rahatsız)/],
    ['kabul', /(tamam|olur|evet|yapıyorum|gönderiyorum|peki|anladım)/],
    ['selam', /(merhaba|selam|iyi günler|günaydın)/]
  ];
  const SAHTE = {
    kimlik: ['Ben {marka} ekibinden {isim}. Kimlik doğrulamaya zaman kaybetmeyelim, işlem süren doluyor.', 'Resmî görevliyim, detayı sonra anlatırım. Önce işlemi tamamlayalım.', '{marka} destek birimindeyim. Soruyla vakit kaybetme, süre azalıyor.'],
    kanit: ['Kanıt istemen normal ama şu an vaktimiz yok. Diğer kişiler hemen yaptı ve sorun çıkmadı.', 'Güvenmiyorsan fırsat başkasına gider. Ben sadece yardım etmeye çalışıyorum.', 'Belge gönderirim, önce işlemi başlat. Sonra her şeyi görürsün.'],
    resmi: ['Başka yere sormana gerek yok, burada hallederiz. Sormak süreci yavaşlatır.', 'Birine danışırsan fırsat kaçar. Kimseye söyleme, sadece sen ve ben.', 'Resmî yoldan gidersen günler sürer. Bu yöntem çok daha hızlı.'],
    neden: ['Çünkü süre bugün doluyor. Yarına bırakırsan hakkın yanar.', 'Acele etmemizin sebebi sistemin kapanması. Hemen halledelim.', 'Beklersen kontenjan dolar. Şimdi karar ver.'],
    link: ['Link güvenli, binlerce kişi kullandı. Sadece tıklaman yeterli.', 'Adres kısa ve doğru, merak etme. Aç ve bilgileri tamamla.', 'Linke girince her şey otomatik ilerler.'],
    para: ['Tutar çok küçük, işlem sonrası iade edilir. Hemen gönder.', 'Ücret sadece güvenlik için. Ödeyince sorun biter.', 'Çok az bir tutar, düşünmeye değmez. Şimdi yap.'],
    kisisel: ['Bu bilgi sadece doğrulama için, kimseyle paylaşılmaz. Yaz yeter.', 'Güvenlik için lazım. Vermezsen işlem iptal olur.', 'Bu bilgiyi vermen gerekiyor, aksi halde hesabın kapanabilir.'],
    red: ['Anlıyorum ama hakkını kaybetme. Bir kez daha düşün.', 'Bu fırsat tekrar gelmez. Pişman olursun.', 'Peki, ama sonra "keşke" deme. Son kez soruyorum.'],
    kabul: ['Harika! O zaman aşağıdaki adımı yap, bekliyorum.', 'Güzel karar. Ekrandaki işlemi hemen tamamla.', 'Süper. Şimdi gönderdiğim adımı uygula.'],
    selam: ['Merhaba! Çok önemli bir konu için yazıyorum, vaktin var mı?', 'Selam, uzun uzun konuşmaya gerek yok, hemen konuya geçelim.'],
    yok: ['Konuya dönelim: işlemi hemen tamamlaman lazım.', 'Bunu sonra konuşuruz. Şimdi süre doluyor.', 'Anladım. Ama önce ana konuyu bitirelim.']
  };
  const GERCEK = {
    kimlik: ['Merhaba, {marka} adına yazıyorum. İstersen uygulamamızdan da aynı bilgiyi görebilirsin.', 'Mesaj {marka} sisteminden otomatik gönderildi. Uygulamadan teyit edebilirsin.'],
    kanit: ['Haklısın, teyit etmen çok iyi. Resmî uygulamadan ya da sitesinden aynı bilgiye bakabilirsin.', 'Şüphelenmen normal. Uygulamandan kontrol et, aynı bilgi orada da olmalı.'],
    resmi: ['Çok doğru bir adım. Bu bilgi resmî uygulamadan da görülebilir.', 'Kontrol etmen en güvenli yol. Acele etmene gerek yok.'],
    neden: ['Acele yok, işlem koşulları bilgide yazıyor. İstersen sonra bak.', 'Süre bilgisi uygulamada yazıyor; aceleye gelmeden kontrol edebilirsin.'],
    link: ['Link yalnızca bilgi sayfasına gider. Şifre ya da kart bilgisi istenmez.', 'İstersen linke basmadan uygulamadan da bakabilirsin.'],
    para: ['Ödeme tutarı, uygulamada gördüğün bilgiyle aynıdır. İstersen oradan kontrol et.', 'Tutar bilgilendirme amaçlıdır; ödemeyi uygulamadan yapabilirsin.'],
    kisisel: ['Biz senden kod ya da şifre istemeyiz. Böyle bir şey isteyen birine bilgi verme.', 'Şifre ya da kodunu kimseyle paylaşma; bu mesajda böyle bir istek yok.'],
    red: ['Tamam, zorunlu değil. Dilediğin zaman kontrol edebilirsin.', 'Sorun değil, bu sadece bilgilendirmeydi.'],
    kabul: ['Teşekkürler, iyi günler!', 'Tamamdır. Başka bir sorunda yazabilirsin.'],
    selam: ['Merhaba! Nasıl yardımcı olabilirim?', 'Selam, buyur.'],
    yok: ['Tam anlayamadım. Bilgi mesajda yazıyor; istersen resmî yoldan da bakabilirsin.', 'Bu konuda uygulamadan bakmak daha sağlıklı olur.']
  };
  const doldur = (s, d) => s.replace(/\{(\w+)\}/g, (m, k) => (d[k] != null ? d[k] : k === 'isim' ? 'Ahmet' : k === 'marka' ? 'ilgili kurum' : ''));
  const Sohbet = {
    niyet(metin) { const n = norm(metin); for (const [k, r] of NIYET) if (r.test(n)) return k; return 'yok'; },
    yerel(olay, metin, rng) {
      const k = this.niyet(metin), hav = (olay.gercekMi ? GERCEK : SAHTE), l = hav[k] || hav.yok;
      return { niyet: k, metin: doldur(rng.sec(l), olay.degiskenler || {}), dogrulama: k === 'kanit' || k === 'resmi' || (olay.gercekMi && k === 'kimlik') };
    },
    // Yapay zekâ ucu: {cevap} döner. Hata ya da zaman aşımında yerel cevap kullanılır.
    async cevapla(olay, tur, metin, gecmis, ayar, rng) {
      const yerel = this.yerel(olay, metin, rng);
      if (!ayar.yzUrl) return Object.assign(yerel, { kaynak: 'yerel' });
      try {
        const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), (ayar.yzZamanAsimiSn || 8) * 1000);
        const r = await fetch(ayar.yzUrl, { method: 'POST', signal: ctrl.signal, headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ gercekMi: !!olay.gercekMi, tur: tur.ad, konu: tur.konu, ton: olay.ton || 'n', gecmis: gecmis.slice(-6), mesaj: String(metin).slice(0, 160) }) });
        clearTimeout(t);
        const j = await r.json();
        if (j && typeof j.cevap === 'string' && j.cevap.trim()) return { niyet: yerel.niyet, metin: j.cevap.trim().slice(0, 400), dogrulama: yerel.dogrulama, kaynak: 'yz' };
      } catch (e) { /* yerel cevaba dön */ }
      return Object.assign(yerel, { kaynak: 'yerel' });
    }
  };
  kok.Sohbet = Sohbet;
})(typeof self !== 'undefined' ? self : this);
