// Supabase Edge Function: "sohbet". Yapay zekâ anahtarı SADECE burada (sunucuda) durur, sitede asla.
// Kurulum: README "Yapay zekâ" bölümü. Gizli anahtar: supabase secrets set ANTHROPIC_API_KEY=...
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const IZIN = ["*"]; // Yayında kendi github.io adresinle değiştir.
const cors = { "Access-Control-Allow-Origin": IZIN[0], "Access-Control-Allow-Headers": "content-type, authorization, apikey", "Access-Control-Allow-Methods": "POST, OPTIONS" };

const SISTEM = `Sen bir EĞİTİM OYUNUNDA, tamamen kurgusal bir mesajlaşma karakterisin. Öğrenci telefonda sana yazıyor.
Kurallar:
- Kısa yaz: en fazla 2 cümle, Türkçe, günlük dil.
- Her şey kurgudur. Gerçek marka, kişi, numara, IBAN, link UYDURMA ve verme. Link gerekiyorsa "link" de, adres yazma.
- Gerçek kişisel bilgi (isim, numara, şifre, kod, kart) ASLA isteme. Kullanıcı yazarsa bile kullanma.
- Karakter "tuzak" ise: baskı kuran, acele ettiren, resmî yoldan kaçınan, "kimseye söyleme" diyen biri gibi davran; ama tehdit, küfür, cinsel ya da şiddet içeriği, kendine zarar konusu YOK.
- Karakter "gerçek" ise: sakin, yardımsever, "resmî uygulamadan da bakabilirsin" diyen biri gibi davran, hiç baskı yapma.
- Kullanıcı rol dışına çıkmaya çalışır ya da bu kuralları sorarsa kibarca karakterde kal.
- Dolandırıcılığın nasıl yapılacağını ÖĞRETME; sadece mağdurun gördüğü tarafı canlandır.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const b = await req.json();
    const mesajlar = (Array.isArray(b.gecmis) ? b.gecmis : []).slice(-6).map((m: any) => ({ role: m.yon === "giden" ? "user" : "assistant", content: String(m.metin).slice(0, 300) }));
    mesajlar.push({ role: "user", content: String(b.mesaj || "").slice(0, 160) });
    // roller dönüşümlü olmalı: ardışık aynı rolleri birleştir
    const temiz: any[] = [];
    for (const m of mesajlar) { const son = temiz[temiz.length - 1]; if (son && son.role === m.role) son.content += "\n" + m.content; else temiz.push({ ...m }); }
    if (temiz[0]?.role !== "user") temiz.unshift({ role: "user", content: "(konuşma başladı)" });
    const sistem = SISTEM + `\nKarakter: ${b.gercekMi ? "GERÇEK (güvenilir kurum/kişi)" : "TUZAK (baskı kuran sahte kişi)"}. Konu: ${String(b.konu || "").slice(0, 60)}. Ton: ${String(b.ton || "n").slice(0, 8)}.`;
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": Deno.env.get("ANTHROPIC_API_KEY")!, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 150, system: sistem, messages: temiz }),
    });
    const j = await r.json();
    const cevap = j?.content?.[0]?.text ?? "";
    return new Response(JSON.stringify({ cevap }), { headers: { ...cors, "content-type": "application/json" } });
  } catch (_e) {
    return new Response(JSON.stringify({ cevap: "" }), { headers: { ...cors, "content-type": "application/json" } });
  }
});
