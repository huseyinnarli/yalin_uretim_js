// Öneri / Kaizen kayıtları: okuma-yazma, birleşik liste, filtre + sayfalama, düzenleme/dönüştürme izni, kaizen görseli.
const path = require("path");

const S = require("../sabitler");
const L = require("../liste");
const { sorgu, tek, calistir, js, oneriRow, kaizenRow } = require("../db");
const { allowedFile, ayEtiketi, gorselKaydet } = require("./yardimci");

async function getRecord(tip, no) {
  if (tip === "oneri") {
    return oneriRow(await tek("SELECT * FROM oneriler WHERE `no` = ?", [no]));
  }
  return kaizenRow(await tek("SELECT * FROM kaizenler WHERE `no` = ?", [no]));
}

async function updateRecord(tip, no, fields) {
  const tablo = tip === "oneri" ? "oneriler" : "kaizenler";
  const f = { ...fields, guncelleme_zamani: S.zamanTr() };
  if ("puanlama" in f) f.puanlama = js(f.puanlama);
  const keys = Object.keys(f); // alan adları koddan gelir, kullanıcı girdisi değil
  const set = keys.map((k) => `${k} = ?`).join(", ");
  const r = await calistir(`UPDATE ${tablo} SET ${set} WHERE \`no\` = ?`,
    [...keys.map((k) => f[k]), no]);
  return r.affectedRows > 0;
}

// Öneri + kaizen birleşik, tarihe göre yeni->eski
// Kaizenin liste / panel / arşiv tarihi: BİTTİĞİ gün; bitiş yazılmamışsa başlangıç (kazanç özeti de aynı kuralı kullanır)
const kaizenTarihi = (k) => k.bitis || k.baslangic || "";
async function combinedRecords() {
  const out = [];
  for (const r of (await sorgu("SELECT * FROM oneriler")).map(oneriRow)) {
    out.push({ ...r, sort_date: r.tarih || "", baslik: r.konu || "", kisi: r.sahibi || "",
      durum: r.durum || S.VARSAYILAN_DURUM });
  }
  for (const r of (await sorgu("SELECT * FROM kaizenler")).map(kaizenRow)) {
    out.push({ ...r, sort_date: kaizenTarihi(r), baslik: r.konu || "", kisi: r.sorumlular || "",
      durum: r.durum || S.VARSAYILAN_DURUM });
  }
  out.sort((a, b) => (b.sort_date + (b.kayit_zamani || "")).localeCompare(a.sort_date + (a.kayit_zamani || "")));
  return out;
}

// Liste filtresi. Reddedilen kayıtlar ana listede yer almaz ("Reddedilen & Silinen"
// sayfasında toplanır). durum: "" (tümü) | "bekle" | "revize" | "onay" | "puan" (onaylı, puanı girilmemiş)
// bolum: listedeki ad (büyük/küçük harf ve boşluk farkı önemsiz) · BOLUMSUZ = bölümü boş kayıtlar · "" = hepsi
// kuralBul: C.kuralCozucu() sonucu — "puan" filtresinde sabit puan kuralıyla onaylanan öneriler (tablo puanı almaz) hariç tutulur
const BOLUMSUZ = "-";
const puanBos = (r) => r.puan === null || r.puan === undefined || r.puan === "";
function puanBekliyor(r, kuralBul) {
  if (r.durum !== "Onaylandı" || !puanBos(r)) return false;
  return !(r.tip === "oneri" && kuralBul && kuralBul(r).oneri_mod === "sabit");
}
function filtrele(records, tip, ay, q, durum = "", bolum = "", kuralBul = null) {
  q = (q || "").trim().toLocaleLowerCase("tr");
  const bolumK = bolum && bolum !== BOLUMSUZ ? L.anahtar(bolum) : "";
  return records.filter((r) => {
    if (bolum === BOLUMSUZ && (r.bolum || "").trim()) return false;
    if (bolumK && L.anahtar(r.bolum || "") !== bolumK) return false;
    if (r.durum === "Reddedildi") return false;
    if (r.uygulama_durumu) return false; // Öneri Havuzu'ndakiler (beklemede / uygulanamadı) ayrı sayfada (/havuz)
    if ((tip === "oneri" || tip === "kaizen") && r.tip !== tip) return false;
    if (ay && !r.sort_date.startsWith(ay)) return false;
    if (durum === "bekle" && r.durum !== S.VARSAYILAN_DURUM) return false;
    if (durum === "revize" && r.durum !== "Düzeltme İsteniyor") return false;
    if (durum === "onay" && r.durum !== "Onaylandı") return false;
    if (durum === "puan" && !puanBekliyor(r, kuralBul)) return false;
    if (q) {
      const hay = `${r.baslik || ""} ${r.kisi || ""} ${r.no || ""}`.toLocaleLowerCase("tr");
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

// Sayfalama: { kayitlar, sayfa, sayfaSayisi, toplam, bas, son }
function sayfala(liste, sayfa, boyut = S.SAYFA_BOYUTU) {
  const toplam = liste.length;
  const sayfaSayisi = Math.max(1, Math.ceil(toplam / boyut));
  const s = Math.min(Math.max(1, parseInt(sayfa, 10) || 1), sayfaSayisi);
  const bas = (s - 1) * boyut;
  return { kayitlar: liste.slice(bas, bas + boyut), sayfa: s, sayfaSayisi, toplam,
    bas: toplam ? bas + 1 : 0, son: Math.min(bas + boyut, toplam) };
}

// Liste filtresindeki bölüm seçenekleri: ortak bölüm listesi + kayıtlarda geçen (listede olmayan / silinmiş) adlar.
// Aynı ad tek seçenek (listedeki yazılış önce). Döner: { adlar: [...], bolumsuz: bölümü boş kayıt var mı }
function listeBolumleri(records, listeAdlari) {
  const gor = new Map();
  for (const ad of listeAdlari) if (ad && !gor.has(L.anahtar(ad))) gor.set(L.anahtar(ad), ad);
  let bolumsuz = false;
  for (const r of records) {
    if (r.durum === "Reddedildi") continue;
    const ad = (r.bolum || "").trim();
    if (!ad) { bolumsuz = true; continue; }
    if (!gor.has(L.anahtar(ad))) gor.set(L.anahtar(ad), ad);
  }
  return { adlar: [...gor.values()].sort((a, b) => a.localeCompare(b, "tr")), bolumsuz };
}

function mevcutAylar(records) {
  const set = new Set(records.filter((r) => r.sort_date).map((r) => r.sort_date.slice(0, 7)));
  return [...set].sort().reverse().map((a) => [a, ayEtiketi(a)]);
}

// Kaydı düzenleyebilir mi: 'kayit' yetkisi VEYA düzeltmesi bu denetmene atanmış
function kayitDuzenleyebilir(rec, yetkiler, denetmen) {
  if (!rec) return false;
  if ((yetkiler || []).includes("kayit")) return true;
  return Boolean(denetmen && rec.durum === "Düzeltme İsteniyor" && rec.revize_atanan_id === denetmen.id);
}

// Onaylanan öneri kaizene dönüştürülebilir mi (henüz dönüştürülmemiş + yetkili ya da atanan kişi)
function kaizeneDonusturebilir(oneri, yetkiler, denetmen) {
  // Havuzdaki (beklemede) ya da "Uygulanamadı" olarak kapatılmış öneri dönüştürülmez
  if (!oneri || oneri.durum !== "Onaylandı" || oneri.kaizen_no || oneri.uygulama_durumu) return false;
  if ((yetkiler || []).some((k) => k === "degerlendir" || k === "kayit")) return true;
  return Boolean(denetmen && oneri.gorev_atanan_id === denetmen.id);
}

// Kaizen önce/sonra görseli kaydet (file: multer dosyası)
async function kaizenKaydetGorsel(file, etiket, sn) {
  if (file && file.originalname && allowedFile(file.originalname)) {
    const ext = path.extname(file.originalname).toLowerCase();
    const fname = `${sn}_${etiket}${ext}`;
    if (await gorselKaydet(file, path.join(S.KAIZEN_IMG_DIR, fname))) return fname;
  }
  return null;
}

// Onaylı öneri havuzu özeti (Panel): havuzdaki, gözden geçirme tarihi gelmiş/geçmiş olan ve "Uygulanamadı" sayıları
// "25.11.2026 10:38" → "2026-11-25 10:38" (sıralama için)
const _zamanSira = (z) => { const m = String(z || "").match(/^(\d{2})\.(\d{2})\.(\d{4})(.*)$/); return m ? `${m[3]}-${m[2]}-${m[1]}${m[4]}` : ""; };

// Öneri Havuzu sayfası: beklemedekiler (gözden geçirme tarihi yakın olan önce) + uygulanamadılar (son kapatılan önce)
async function havuzKayitlari() {
  const satirlar = (await sorgu(
    "SELECT * FROM oneriler WHERE durum = 'Onaylandı' AND uygulama_durumu IN ('beklemede', 'uygulanamadi')")).map(oneriRow);
  return {
    beklemede: satirlar.filter((r) => r.uygulama_durumu === "beklemede")
      .sort((a, b) => String(a.bekleme_gozden || "9999").localeCompare(String(b.bekleme_gozden || "9999"))),
    uygulanamadi: satirlar.filter((r) => r.uygulama_durumu === "uygulanamadi")
      .sort((a, b) => _zamanSira(b.uygulama_zamani).localeCompare(_zamanSira(a.uygulama_zamani))),
  };
}

async function havuzOzeti(bugun) {
  const r = await tek(
    `SELECT SUM(uygulama_durumu = 'beklemede') AS beklemede,
            SUM(uygulama_durumu = 'beklemede' AND bekleme_gozden IS NOT NULL AND bekleme_gozden <= ?) AS gozden,
            SUM(uygulama_durumu = 'uygulanamadi') AS uygulanamadi
       FROM oneriler WHERE durum = 'Onaylandı'`, [bugun]);
  return { beklemede: Number(r.beklemede) || 0, gozden: Number(r.gozden) || 0, uygulanamadi: Number(r.uygulanamadi) || 0 };
}

module.exports = {
  getRecord, updateRecord, combinedRecords, kaizenTarihi, filtrele, puanBekliyor, BOLUMSUZ, listeBolumleri, sayfala, mevcutAylar, kayitDuzenleyebilir,
  kaizeneDonusturebilir, kaizenKaydetGorsel, havuzOzeti, havuzKayitlari,
};
