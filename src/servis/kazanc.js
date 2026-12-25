// Kazanç Takibi (durum + kontrol tarihleri) ve Yönetim › Özet: onaylı kaizenlerin beyan edilen ve doğrulanan kazancı (€), yıl bazında. Saf hesap (katman 0; veritabanına dokunmaz).
// Bir kaizen TAMAMLANMA ayına (bitis; boşsa başlangıç) sayılır. Beyan = önceki − sonraki maliyet (zarar eksi sayılır).
const L = require("../liste");
const { maliyetFarki } = require("./yardimci");

const kurus = (n) => Math.round(n * 100) / 100;
const AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

// --- Kazanç Takibi: onay + puan → 1. ay ölçüm → 3. ay kalıcılık kontrolü → kesinleşti ---
const OLCUM_AY = 1, KALICILIK_AY = 3;
const DURUM_ADI = { olcum: "Ölçüm bekliyor", kontrol: "Kalıcılık kontrolü", kesin: "Kesinleşti",
  surmuyor: "Sürmüyor", parasal_degil: "Parasal değil" };

// ISO tarihe ay ekler; ay sonu taşmaz (31 Oca + 1 ay = 28/29 Şub)
function ayEkle(iso, ay) {
  const [y, m, g] = iso.split("-").map(Number);
  const son = new Date(Date.UTC(y, m - 1 + ay + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + ay, Math.min(g, son))).toISOString().slice(0, 10);
}
// Süreler onay gününden sayılır (eski kayıtta onay zamanı yoksa bitiş / başlangıç)
function olcumTarihi(k) {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(k.onay_zamani || "");
  const temel = m ? `${m[3]}-${m[2]}-${m[1]}` : String(k.bitis || k.baslangic || "");
  return /^\d{4}-\d{2}-\d{2}$/.test(temel) ? { olcum: ayEkle(temel, OLCUM_AY), kontrol: ayEkle(temel, KALICILIK_AY) } : null;
}
// İlk ölçüm girilince yazılan kalıcılık tarihi: onaydan 3 ay sonra, ama ölçümden en az 2 ay sonra
function kalicilikTarihi(k, bugun) {
  const t = olcumTarihi(k), enErken = ayEkle(bugun, KALICILIK_AY - OLCUM_AY);
  return t && t.kontrol > enErken ? t.kontrol : enErken;
}
const puanliMi = (k) => k.durum === "Onaylandı" && k.puan !== null && k.puan !== undefined && k.puan !== "";

// Onaylı + puanlı kaizenin takip durumu; değilse null. gecti = kontrol günü geldi
function kazancDurumu(k, bugun) {
  if (!puanliMi(k)) return null;
  const olculdu = k.dogrulanan_kazanc !== null && k.dogrulanan_kazanc !== undefined;
  const durum = k.kazanc_turu === "parasal_degil" ? "parasal_degil" : !olculdu ? "olcum"
    : k.kalicilik === "suruyor" ? "kesin" : k.kalicilik === "surmuyor" ? "surmuyor" : "kontrol";
  let tarih = null;
  if (durum === "olcum" || durum === "kontrol") tarih = k.kazanc_kontrol || (olcumTarihi(k) || {})[durum] || bugun;
  return { durum, ad: DURUM_ADI[durum], tarih, gecti: !!tarih && tarih <= bugun };
}

// Takip listesi. Sıra: "" kontrol tarihi (en eski üstte, tarihi olmayan biten işler altta) | gercek | beyan (yüksekten düşüğe; tutarsızlar altta)
const KAZANC_SIRALARI = { "": "Kontrol tarihi", gercek: "Gerçekleşen (yüksekten)", beyan: "Beyan (yüksekten)" };
function kazancTakibi(kaizenler, bugun, yil = "", durum = "", { bolum = "", sira = "" } = {}) {
  const hepsi = kaizenler.filter(puanliMi).map((k) => {
    const f = maliyetFarki(k);
    return { k, kd: kazancDurumu(k, bugun), beyan: f ? f.fark : null, yil: String(k.bitis || k.baslangic || "").slice(0, 4) };
  });
  const yillar = [...new Set(hepsi.map((s) => s.yil).filter((y) => /^\d{4}$/.test(y)))].sort().reverse();
  const bolumler = [...new Map(hepsi.map((s) => String(s.k.bolum || "").trim()).filter(Boolean).map((b) => [L.anahtar(b), b])).values()]
    .sort((a, b) => a.localeCompare(b, "tr"));
  const bolumK = bolum ? L.anahtar(bolum) : "";
  const yilda = hepsi.filter((s) => (!yil || s.yil === yil) && (!bolumK || L.anahtar(s.k.bolum || "") === bolumK));
  const uyar = (s, d) => !d || (d === "zamani" ? s.kd.gecti : s.kd.durum === d);
  const suzgecler = [["", "Hepsi"], ["zamani", "Zamanı gelen"], ...Object.entries(DURUM_ADI)]
    .map(([k, ad]) => ({ k, ad, adet: yilda.filter((s) => uyar(s, k)).length }));
  const tutar = (s) => { const v = sira === "beyan" ? s.beyan : s.k.dogrulanan_kazanc; return v === null || v === undefined ? -1e15 : Number(v); };
  const satirlar = yilda.filter((s) => uyar(s, durum))
    .sort((a, b) => (sira ? tutar(b) - tutar(a) || 0 : 0) || (a.kd.tarih || "9999").localeCompare(b.kd.tarih || "9999") || String(b.k.no).localeCompare(String(a.k.no)));
  const toplam = { beyan: 0, gercek: 0 };
  for (const s of satirlar) {
    toplam.beyan = kurus(toplam.beyan + (s.beyan || 0));
    toplam.gercek = kurus(toplam.gercek + (Number(s.k.dogrulanan_kazanc) || 0));
  }
  return { satirlar, suzgecler, yillar, bolumler, toplam };
}

function kazancOzeti(kaizenler, yil) {
  const onayli = kaizenler.filter((k) => k.durum === "Onaylandı")
    .map((k) => ({ ...k, _tarih: String(k.bitis || k.baslangic || "") }));
  const yillar = [...new Set([String(yil), ...onayli.map((k) => k._tarih.slice(0, 4)).filter((y) => /^\d{4}$/.test(y))])].sort().reverse();
  const secili = onayli.filter((k) => k._tarih.startsWith(String(yil)));
  const yeni = (ek) => ({ ...ek, adet: 0, beyan: 0, dogrulanan: 0, dogrulanan_adet: 0 });
  const aylar = AYLAR.map((ad) => yeni({ ad }));
  const bolumler = new Map();
  const toplam = yeni({});
  const bekleyen = [];
  for (const k of secili) {
    const f = maliyetFarki(k);
    const beyan = f ? f.fark : 0;
    const dogrulandi = k.dogrulanan_kazanc !== null && k.dogrulanan_kazanc !== undefined;
    const dogrulanan = dogrulandi ? Number(k.dogrulanan_kazanc) : 0;
    const b = String(k.bolum || "").trim() || "Bölüm belirtilmemiş";
    if (!bolumler.has(b)) bolumler.set(b, yeni({ ad: b }));
    for (const hedef of [toplam, aylar[Number(k._tarih.slice(5, 7)) - 1], bolumler.get(b)]) {
      if (!hedef) continue;
      hedef.adet++;
      if (dogrulandi) hedef.dogrulanan_adet++;
      hedef.beyan = kurus(hedef.beyan + beyan);
      hedef.dogrulanan = kurus(hedef.dogrulanan + dogrulanan);
    }
    if (puanliMi(k) && !dogrulandi && k.kazanc_turu !== "parasal_degil") bekleyen.push({ no: k.no, konu: k.konu, beyan });
  }
  bekleyen.sort((a, b) => b.beyan - a.beyan);
  return { yil: String(yil), yillar, toplam, aylar, bekleyen,
    bolumler: [...bolumler.values()].sort((a, b) => b.dogrulanan - a.dogrulanan || b.beyan - a.beyan) };
}

module.exports = { kazancOzeti, kazancDurumu, kazancTakibi, kalicilikTarihi, KAZANC_SIRALARI };
