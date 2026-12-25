// Yönetim › Özet: onaylı kaizenlerin beyan edilen ve doğrulanan kazancı (€), yıl bazında. Saf hesap (katman 0; veritabanına dokunmaz).
// Bir kaizen TAMAMLANMA ayına (bitis; boşsa başlangıç) sayılır. Beyan = önceki − sonraki maliyet (zarar eksi sayılır).
const { maliyetFarki } = require("./yardimci");

const kurus = (n) => Math.round(n * 100) / 100;
const AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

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
    const puanli = k.puan !== null && k.puan !== undefined && k.puan !== "";
    if (puanli && !dogrulandi) bekleyen.push({ no: k.no, konu: k.konu, beyan });
  }
  bekleyen.sort((a, b) => b.beyan - a.beyan);
  return { yil: String(yil), yillar, toplam, aylar, bekleyen,
    bolumler: [...bolumler.values()].sort((a, b) => b.dogrulanan - a.dogrulanan || b.beyan - a.beyan) };
}

module.exports = { kazancOzeti };
