// Kaizen oylaması (isteğe bağlı; ayar KAPALI başlar): seçilen onaylı kaizeni "Kaizen oylama" yetkisi olanlar aynı puanlama
// tablosuyla ayrı ayrı puanlar, ortalaması kaizenin puanı olur. Oylar sonuç açılana kadar gizlidir. Eski kayıtlar etkilenmez.
//   kaizen_oylamalari.durum: acik → (sonuc: herkes oy verdi ya da yönetici "Oylamayı bitir" dedi) → kesin | iptal
// Süren oylamada en az oy sayısı BUGÜNKÜ ayardan okunur (ayar düşürülünce bekleyen oylama da hemen etkilenir).
const S = require("../sabitler");
const I = require("../isim");
const Y = require("../yetkiler");
const { sorgu, tek, calistir, js, j, kaizenRow, configGet, configSet } = require("../db");
const { uid } = require("./yardimci");
const { loadYoneticiler } = require("./hesaplar");
const { getRecord, updateRecord } = require("./kayitlar");

const VARSAYILAN = { acik: false, min_oy: 3, gun: 7, ana_oy: true };
const FARK_UYARI = 30; // en yüksek ve en düşük oy arasında bu kadar puan varsa uyarılır
const BLOKLAR = ["temel", "etki", "maliyet", "yaygin", "efor"];

async function oylamaAyari() {
  return { ...VARSAYILAN, ...j(await configGet("kaizen_oylama"), {}) };
}
async function oylamaAyarKaydet(a) {
  await configSet("kaizen_oylama", JSON.stringify({ acik: !!a.acik, min_oy: a.min_oy, gun: a.gun, ana_oy: !!a.ana_oy }));
}
const gunEkle = (iso, n) => new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const puansiz = (k) => k.puan === null || k.puan === undefined || k.puan === "";
const kaizendeMi = (k, ad) => [k.lider, k.mentor, ...(k.uyeler || [])].some((x) => x && I.isimEsit(x, ad));

// Bu kaizende oy kullanabilecekler: oylama yetkili hesaplar (+ ayara göre ana yönetici); lider, üye ve mentor hariç
async function oyVerenler(kaizen, ayar, yoneticiler = null) {
  const l = (yoneticiler || await loadYoneticiler())
    .filter((y) => Y.yetkiGenislet(y.yetkiler).yetkiler.includes("oylama") && !kaizendeMi(kaizen, y.ad)).map((y) => ({ id: y.id, ad: y.ad }));
  return ayar.ana_oy ? [{ id: "ana", ad: "Ana Yönetici" }, ...l] : l;
}

// Bir oylamanın görünümü (saf). hazir = sonuç açılabilir; açılana kadar puanlar dışarı VERİLMEZ
function oylamaDurumu(o, oylar, secmenler, bugun) {
  const verdi = new Set(oylar.map((x) => x.oy_veren_id));
  const bekleyen = secmenler.filter((s) => !verdi.has(s.id));
  const doldu = o.son_tarih < bugun, bitti = o.durum === "kesin" || o.durum === "iptal";
  const hazir = o.durum === "kesin" || o.durum === "sonuc" || (!bitti && oylar.length >= o.min_oy && (doldu || !bekleyen.length));
  const puanlar = oylar.map((x) => x.puan);
  return {
    ...o, bitti, doldu, hazir, oy_sayisi: oylar.length, bekleyen, verenler: oylar.map((x) => x.oy_veren_ad),
    oyAcik: !bitti && !hazir && !doldu,
    bitirilebilir: !bitti && !hazir && oylar.length >= o.min_oy, // kalanları beklemeden sonuç açılabilir
    eksik: Math.max(0, o.min_oy - oylar.length),
    sonuc: hazir && oylar.length ? {
      ort: Math.round(10 * puanlar.reduce((a, b) => a + b, 0) / puanlar.length) / 10,
      puan: Math.round(puanlar.reduce((a, b) => a + b, 0) / puanlar.length),
      enAz: Math.min(...puanlar), enCok: Math.max(...puanlar), farkli: Math.max(...puanlar) - Math.min(...puanlar) >= FARK_UYARI,
      oylar: oylar.map((x) => ({ ad: x.oy_veren_ad, puan: x.puan, notu: x.notu || "", zaman: x.zaman })).sort((a, b) => b.puan - a.puan),
    } : null,
  };
}
const _oylar = (oid) => sorgu("SELECT * FROM kaizen_oylari WHERE oylama_id = ? ORDER BY zaman", [oid]);

// Kaizenin son oylaması (iptal edilenler hariç) ya da null
const _guncelMin = (o, ayar) => (o.durum === "acik" ? { ...o, min_oy: ayar.min_oy } : o);
async function kaizenOylamasi(kaizen, ayar = null) {
  ayar = ayar || await oylamaAyari();
  const o = await tek("SELECT * FROM kaizen_oylamalari WHERE kaizen_no = ? AND durum <> 'iptal' ORDER BY acilis DESC LIMIT 1", [kaizen.no]);
  if (!o) return null;
  return oylamaDurumu(_guncelMin(o, ayar), await _oylar(o.id), await oyVerenler(kaizen, ayar), S.bugunIso());
}
// Puanı hâlâ boş, onaylı kaizenlerin süren oylamaları
async function surenOylamalar() {
  const ayar = await oylamaAyari(), yoneticiler = await loadYoneticiler(), out = [];
  if (!ayar.acik) return out;
  for (const o of await sorgu("SELECT * FROM kaizen_oylamalari WHERE durum IN ('acik', 'sonuc') ORDER BY son_tarih, acilis")) {
    const k = kaizenRow(await tek("SELECT * FROM kaizenler WHERE `no` = ?", [o.kaizen_no]));
    if (!k || k.durum !== "Onaylandı" || !puansiz(k)) continue;
    out.push({ k, o: oylamaDurumu(_guncelMin(o, ayar), await _oylar(o.id), await oyVerenler(k, ayar, yoneticiler), S.bugunIso()) });
  }
  return out;
}
const oyBekliyor = (o, kisiId) => o.oyAcik && o.bekleyen.some((b) => b.id === kisiId);
const oyKullanan = (session) => (session.super ? "ana" : session.yonetici_id || "");

// Oylamaya açar ya da süresi dolmuş (yeterli oy gelmemiş) oylamanın süresini uzatır. Döner: hata | null
async function oylamaAc(no, kim) {
  const ayar = await oylamaAyari(), k = await getRecord("kaizen", no);
  if (!ayar.acik) return "Kaizen oylaması kapalı.";
  if (!k || k.durum !== "Onaylandı") return "Yalnız onaylanmış kaizen oylamaya açılır.";
  if (!puansiz(k)) return "Puanı verilmiş kaizen oylamaya açılamaz.";
  const son = gunEkle(S.bugunIso(), ayar.gun), eski = await kaizenOylamasi(k, ayar);
  if (eski && !eski.bitti) {
    if (!eski.doldu || eski.hazir) return "Bu kaizen zaten oylamada.";
    await calistir("UPDATE kaizen_oylamalari SET son_tarih = ? WHERE id = ?", [son, eski.id]);
    return null;
  }
  const secmen = await oyVerenler(k, ayar);
  if (secmen.length < ayar.min_oy) {
    return `En az ${ayar.min_oy} oy gerekiyor ama bu kaizende oy kullanabilecek ${secmen.length} kişi var (lider, ekip üyesi ve mentor oy kullanamaz).`;
  }
  await calistir("INSERT INTO kaizen_oylamalari(id, kaizen_no, durum, acan, acilis, son_tarih, min_oy) VALUES(?,?,'acik',?,?,?,?)",
    [uid(), no, kim, new Date().toISOString(), son, ayar.min_oy]);
  return null;
}
async function oylamaIptal(no, kim) {
  const r = await calistir("UPDATE kaizen_oylamalari SET durum = 'iptal', bitiren = ?, bitis_zamani = ? WHERE kaizen_no = ? AND durum IN ('acik', 'sonuc')", [kim, S.zamanTr(), no]);
  return r.affectedRows > 0;
}
// Yeterli oy gelmişken kalanları beklemeden sonucu açar. Döner: hata | null
async function oylamaBitir(no) {
  const k = await getRecord("kaizen", no), o = k && k.durum === "Onaylandı" && puansiz(k) ? await kaizenOylamasi(k) : null;
  if (!o || !o.bitirilebilir) return "Oylama bitirilemez: yeterli oy gelmedi ya da oylama zaten bitti.";
  await calistir("UPDATE kaizen_oylamalari SET durum = 'sonuc' WHERE id = ? AND durum = 'acik'", [o.id]);
  return null;
}
// Üst menü rozeti: oy bekleyen + (puanlama yetkilisine) sonucu hazır oylama. Özellik kapalıysa null (menüde görünmez)
async function oylamaRozeti(yetkiler, kisiId) {
  const oy = yetkiler.includes("oylama"), puanla = yetkiler.includes("puanla");
  if ((!oy && !puanla) || !(await oylamaAyari()).acik) return null;
  return (await surenOylamalar()).filter((x) => (oy && oyBekliyor(x.o, kisiId)) || (puanla && x.o.hazir)).length;
}
// Oy verir / değiştirir. Döner: hata | null
async function oyVer(no, kisi, { puanlama, toplam, notu }) {
  const ayar = await oylamaAyari(), k = await getRecord("kaizen", no);
  const o = ayar.acik && k && k.durum === "Onaylandı" && puansiz(k) ? await kaizenOylamasi(k, ayar) : null;
  if (!o || !o.oyAcik) return "Bu kaizende oylama açık değil.";
  if (!(await oyVerenler(k, ayar)).some((s) => s.id === kisi.id)) return "Bu kaizende oy kullanamazsınız (ekibinde ya da mentorusunuz).";
  await calistir(`INSERT INTO kaizen_oylari(oylama_id, oy_veren_id, oy_veren_ad, puan, puanlama, notu, zaman) VALUES(?,?,?,?,?,?,?)
    ON DUPLICATE KEY UPDATE puan = VALUES(puan), puanlama = VALUES(puanlama), notu = VALUES(notu), zaman = VALUES(zaman)`,
  [o.id, kisi.id, kisi.ad, toplam, js(puanlama), notu || null, S.zamanTr()]);
  const son = await kaizenOylamasi(k, ayar);
  if (son.hazir) await calistir("UPDATE kaizen_oylamalari SET durum = 'sonuc' WHERE id = ? AND durum = 'acik'", [o.id]);
  return null;
}
async function benimOyum(oylamaId, kisiId) {
  const x = await tek("SELECT * FROM kaizen_oylari WHERE oylama_id = ? AND oy_veren_id = ?", [oylamaId, kisiId]);
  return x ? { ...x, puanlama: j(x.puanlama, {}) } : null;
}
// Ortalamayı kaizenin puanı yapar. Döner: { hata } | { puan, adet }
async function oylamaKesinlestir(no, kim) {
  const k = await getRecord("kaizen", no);
  if (!(await oylamaAyari()).acik) return { hata: "Kaizen oylaması kapalı." };
  const o = k && k.durum === "Onaylandı" && puansiz(k) ? await kaizenOylamasi(k) : null;
  if (!o || o.bitti || !o.hazir) return { hata: "Oylama henüz sonuçlanmadı." };
  const oylar = (await _oylar(o.id)).map((x) => j(x.puanlama, {}));
  const { puan, ort } = o.sonuc;
  const r = await calistir("UPDATE kaizen_oylamalari SET durum = 'kesin', bitiren = ?, bitis_zamani = ?, ortalama = ? WHERE id = ? AND durum IN ('acik', 'sonuc')",
    [kim, S.zamanTr(), ort, o.id]);
  if (!r.affectedRows) return { hata: "Oylama başka biri tarafından sonuçlandırıldı." };
  const puanlama = Object.fromEntries(BLOKLAR.map((b) => [b, Math.round(10 * oylar.reduce((t, p) => t + (p[b] || 0), 0) / oylar.length) / 10]));
  await updateRecord("kaizen", no, { puan, puanlama: { ...puanlama, toplam: puan, oylama: o.id, oy_sayisi: o.oy_sayisi } });
  return { puan, adet: o.oy_sayisi };
}

module.exports = {
  oylamaAyari, oylamaAyarKaydet, oyVerenler, oylamaDurumu, kaizenOylamasi, surenOylamalar, oyBekliyor, oyKullanan,
  oylamaAc, oylamaBitir, oylamaRozeti, oylamaIptal, oyVer, benimOyum, oylamaKesinlestir,
};
