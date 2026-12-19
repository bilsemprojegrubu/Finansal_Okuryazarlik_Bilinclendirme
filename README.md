# Finansal Okuryazarlık Simülasyonu (v2: Gerçekçi Telefon)

Lise öğrencileri için, gerçek bir telefon gibi görünen bir **tuzak mesaj ayırt etme oyunu**. Saf HTML + CSS + JavaScript; framework ya da sunucu gerekmez. GitHub Pages'e hazırdır.
Ana mesaj: **"Dur, yavaşla, resmî yoldan doğrula."**

> Her şey kurgudur: uygulama ve marka adları (Mesajla, Sohbet, YeşilBank, HızlıKargo, Sepetim, Akış), numaralar, linkler (`.example`) ve para gerçek değildir. Kişisel veri toplanmaz.

## Nasıl çalıştırılır
Tarayıcılar `file://` ile JSON okumayı engeller, bu yüzden küçük bir yerel sunucu gerekir:
```bash
python3 -m http.server 8000
```
Sonra tarayıcıda `http://localhost:8000` adresini aç. (Telefondan açılırsa tam ekran, bilgisayarda ortada telefon çerçevesi görünür.)

## Gruplar ve bağlantılar
Grup adresten seçilir, yoksa rastgele atanır; ekranda gösterilmez.

| Bağlantı | Grup | Davranış |
|---|---|---|
| `?grup=A` | A | Riskli eylemden hemen önce, o olayın gerçek işaretini söyleyen kısa uyarı ("Vazgeç" seçeneğiyle) |
| `?grup=B` | B | Aynı açıklama eylemden **sonra**, sonuçla birlikte |
| `?grup=C` | C | Sadece sonuç |

Son ekranda herkes (C dahil) tüm tuzak işaretlerini ve "gerçekti, çünkü şu yolla doğrulanabilirdi" notlarını görür.
Ek parametreler: `?tohum=abc` (aynı tohum = aynı oyun), `?hizli=1` (zamanlayıcıları hızlandırır, test için), `?arastirmaci=1` (araştırmacı modu).

## Araştırmacı modu
`?arastirmaci=1` ile açınca sağ üstte **CSV indir** ve **Kayıtları sil** düğmeleri görünür (öğrenciye bu bağlantıyı verme). CSV'de olay başına bir satır vardır (katılımcı kodu, grup, sınıf, ilgi, tohum, özgüven, test, tür, gerçek mi, zorluk, işaretler, hamleler, sınıf, karar süresi, para değişimi, yakalama ve yanlış alarm oranı, son para…).

## Veri gizliliği
Veriler **anonimdir** ve her öğrencinin **kendi cihazında** (tarayıcı `localStorage`) tutulur; hiçbir sunucuya gönderilmez. Bu yüzden toplu veri için araştırmacı modunu her cihazda ayrı açıp CSV indirmen gerekir. Kayıt tek bir fonksiyonla yapılır: `Kayit.sonucuKaydet()` (`js/kayit.js`).

## Dosya yapısı
- `index.html`, `css/style.css`: sayfa ve görünüm
- `js/rng.js`: tohumlu rastgele sayı üreteci
- `js/mesajUretici.js`: **tek mesaj üretici modül** (`MesajUretici`). Şimdi havuzdan üretir; ileride canlı yapay zekâ ile değiştirilebilir (aynı `uret()` / `devam()` arayüzü)
- `js/olayMotoru.js`: olay sırası (8 çekirdek + 10 uyarlamalı), sınıflandırma
- `js/telefon.js`: telefon arayüzü; `js/oyun.js`: oyun akışı
- `data/*.json`: ayarlar, olay türleri, mesaj parçaları, değişkenler, sorular, günün olayı kartları
- `test/simulasyon.js`: kendi kendine test (`node test/simulasyon.js`)

## Nasıl eklenir?
- **Yeni mesaj parçası:** `data/parcalar.json` içinde `tür → parça türü` listesine `{id, ton, isaret[], zorluk, metin}` ekle. Parça türleri: `acilis, tanitim, baglam, istek, baski, guven_cumlesi, kapanis`, devam için `israr, kacamak` (tuzak), `sakin, resmi_yol` (gerçek). Yer tutucular: `{isim} {marka} {urun} {tutar} {sehir} {saat} {kod}` vb. `ton`: r (resmî), s (samimi), a (agresif), n (nötr). Kanala özel parça için metnin sonuna `@sms`, `@sohbet`, `@arama`, `@reklam`, `@oyun_ici` yazılabilir (dosyada `kanal` alanı).
- **Yeni değişken (isim, marka, ürün…):** `data/degiskenler.json`.
- **Yeni olay türü:** `data/turler.json` içine `turler` dizisine ekle (kanal, gönderen şablonu, eylemler, `resmiYol`, `aciklama`…), sonra `data/parcalar.json` içinde o tür için parça havuzlarını yaz.
- **Yeni soru:** `data/sorular.json` (3 seçenek, doğru cevap `dogru: 0` ile ilk sırada; oyunda karıştırılır). Emin olmadığın içeriğe `kontrol_gerekli: true` yaz.
- **Ayarlar** (olay sayısı, gerçek oranı, aralık, başlangıç parası…): `data/ayarlar.json`.
- Parça havuzlarını değiştirdikten sonra `node test/simulasyon.js` çalıştır.

## GitHub Pages'e yayınlama
Depo → Settings → Pages → Source: ilgili dal ve `/ (root)`. Yayın adresi `https://<kullanıcı>.github.io/<depo>/` olur; grup bağlantıları `...?grup=A` şeklindedir.

## Kendi kendine test sonuçları
`node test/simulasyon.js`: 200 olayda aynı metin tekrarı **0**, ortalama benzerlik ≈ 0,23 (en yüksek 0,50); 1000+ olayda aynı oyunda tekrar 0, üst üste 3 aynı tür 0, gerçek oranı ≈ %46. A/B/C grupları tarayıcıda (Playwright) uçtan uca oynandı: 18 olay, 2 kart, rapor, CSV indirme hatasız çalıştı.

## Varsayımlar (kontrol etmeni isteriz)
1. Bir olay; Engelle/Bildir, Yoksay, riskli eylem veya (en az bir cevap/güven/resmî yol hamlesinden sonra çıkan) "Tamam, konuyu kapat" ile biter.
2. Yeni olay, öncekinden 10-40 sn sonra gelir; 2 olay beklemedeyse yenisi gelmez.
3. Her olayda "Resmî yoldan kontrol et" düğmesi vardır; bu ve "Sana nasıl güvenebilirim?" doğrulama sayılır.
4. 120 sn cevapsız kalan olay `cevapsiz` olur (oranlara girmez, para kaybı yok).
5. Sınıflandırma: tuzakta eylem = kaçırılan tuzak (sanal para kaybı); engelle/yoksay = doğru tespit; sadece konuşup doğrulamadan kapatma = kaçırılan tuzak (kayıp yok). Gerçekte engelle = yanlış alarm; eylem veya kapatma = doğru güven; gerçekte yoksay, `yoksayZararsiz` değilse yanlış alarm.
6. Yakalama oranı = doğru tespit / (doğru tespit + kaçırılan tuzak). Yanlış alarm oranı = yanlış alarm / gerçek mesaj sayısı.
7. Çekirdek 8 olay sırası: tuzak/gerçek dönüşümlü (herkeste aynı); ayrıntı `ayarlar.json > cekirdekDizisi`.
8. Sanal bakiye 0 TL'nin altına inmez.
9. Grup A uyarısı yalnızca riskli eylem düğmelerinden önce çıkar; "günün olayı" kartlarında her grupta tek adımlık geri bildirim vardır.
10. Gerçek arkadaş mesajındaki "para gönder" eylemi para kaybettirmez.
11. Sorular 9 konudan 8'i seçilerek sorulur; daha önce görülen sorular (aynı cihazda) mümkünse tekrar edilmez.
12. Mesajlardaki finans bilgileri ve soru içerikleri bir uzman tarafından gözden geçirilmelidir (`kontrol_gerekli` işaretlerine bak).
13. Masaüstü/bilgisayar ekranı ve canlı yapay zekâ v1 kapsamı dışındadır; kod buna hazır tutuldu (`MesajUretici` arayüzü).
