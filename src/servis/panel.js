// Panel istatistikleri: dönem tablosu (öneri/kaizen ayrı) + son 12 ay trendi (öneri: kabul / ret; kaizen: puan alan / puan bekleyen / ret).
// "Puan alan": tablo puanı verilmiş onaylı kayıt; sabit puan kuralındaki öneride onaylanmış olması yeter.
const S = require("../sabitler");
const PK = require("../puanKurallari");
const { combinedRecords } = require("./kayitlar");
const { puanKurallari } = require("./ayarlar");

function sayDurum(records, puanAldi) {
  const d = { toplam: 0, onay: 0, puanli: 0, red: 0, bekle: 0, revize: 0 };
  for (const r of records) {
    d.toplam += 1;
    const du = r.durum || S.VARSAYILAN_DURUM;
    if (du === "Onaylandı") {
      d.onay += 1;
      if (puanAldi(r)) d.puanli += 1;
    } else if (du === "Reddedildi") d.red += 1;
    else if (du === "Düzeltme İsteniyor") d.revize += 1;
    else d.bekle += 1;
  }
  return d;
}

const _KISA_AY = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

async function dashboardIstatistik() {
  const recs = await combinedRecords();
  const surumler = await puanKurallari();
  const bugun = S.bugunIso();
  const puanAldi = (r) => PK.puanAldi(r, PK.kuralSec(surumler, PK.kuralTarihi(r, bugun)), r.tip);
  const now = S.nowTr();
  const p = (n) => String(n).padStart(2, "0");
  const buAy = `${now.getFullYear()}-${p(now.getMonth() + 1)}`;
  const buYil = String(now.getFullYear());
  const c6 = new Date(now.getTime() - 180 * 24 * 3600 * 1000);
  const cutoff6 = `${c6.getFullYear()}-${p(c6.getMonth() + 1)}-${p(c6.getDate())}`;

  const donem = (k, ad, f) => {
    const rs = recs.filter(f);
    return { k, ad, oneri: sayDurum(rs.filter((r) => r.tip === "oneri"), puanAldi),
      kaizen: sayDurum(rs.filter((r) => r.tip === "kaizen"), puanAldi), toplam: sayDurum(rs, puanAldi) };
  };
  const donemler = [
    donem("ay", "Bu Ay", (r) => r.sort_date.startsWith(buAy)),
    donem("6ay", "Son 6 Ay", (r) => r.sort_date && r.sort_date >= cutoff6),
    donem("yil", "Bu Yıl", (r) => r.sort_date.startsWith(buYil)),
    donem("tum", "Tüm Zamanlar", () => true),
  ];

  // Son 12 ay (bu ay dahil): o ay gelenler; önerilerden kabul ve reddedilenler; kaizenlerden puan alan, onaylı ama puan bekleyen ve reddedilenler
  const trend = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ay = `${d.getFullYear()}-${p(d.getMonth() + 1)}`;
    const rs = recs.filter((r) => r.sort_date.startsWith(ay));
    const puanli = (tip) => rs.filter((r) => r.tip === tip && puanAldi(r)).length;
    trend.push({
      ay, etiket: `${_KISA_AY[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`,
      gelen_oneri: rs.filter((r) => r.tip === "oneri").length,
      gelen_kaizen: rs.filter((r) => r.tip === "kaizen").length,
      kabul_oneri: rs.filter((r) => r.tip === "oneri" && r.durum === "Onaylandı").length,
      red_oneri: rs.filter((r) => r.tip === "oneri" && r.durum === "Reddedildi").length,
      puanli_kaizen: puanli("kaizen"),
      onayli_kaizen: rs.filter((r) => r.tip === "kaizen" && r.durum === "Onaylandı").length,
      red_kaizen: rs.filter((r) => r.tip === "kaizen" && r.durum === "Reddedildi").length,
    });
  }
  return { donemler, tum: donemler[3], trend };
}

module.exports = {
  dashboardIstatistik,
};
