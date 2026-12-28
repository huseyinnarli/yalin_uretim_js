// Excel rapor üretimi (exceljs) — talep anında veritabanından üretilir.
const path = require("path");
const fs = require("fs");
const ExcelJS = require("exceljs");
const S = require("./sabitler");
const P = require("./puanlama");
const C = require("./cekirdek");
const K = require("./kontrol");
const PK = require("./puanKurallari");
const { sorgu, oneriRow, kaizenRow } = require("./db");

const HEADER_FILL = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2E5C8A" } };
const HEADER_FONT = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
const THIN = { style: "thin", color: { argb: "FFBBBBBB" } };
const BORDER = { left: THIN, right: THIN, top: THIN, bottom: THIN };
const WRAP = { wrapText: true, vertical: "top", horizontal: "left" };
const CENTER = { horizontal: "center", vertical: "middle", wrapText: true };

function styleHeader(ws, ncol) {
  const row = ws.getRow(1);
  for (let c = 1; c <= ncol; c++) {
    const cell = row.getCell(c);
    cell.fill = HEADER_FILL;
    cell.font = HEADER_FONT;
    cell.alignment = CENTER;
    cell.border = BORDER;
  }
  row.height = 28;
  ws.views = [{ state: "frozen", ySplit: 1 }];
}

function govdeStil(ws, ncol, hizala = WRAP) {
  ws.eachRow((row, i) => {
    if (i === 1) return;
    for (let c = 1; c <= ncol; c++) {
      row.getCell(c).alignment = hizala;
      row.getCell(c).border = BORDER;
    }
  });
}

async function generateOneriExcel() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Öneriler");
  const headers = ["Öneri No", "Tarih", "Öneri Sahibi", "Görevi", "Konu (Kısa)",
    "Detay Açıklama", "Çözüm Önerisi", "Kaliteye Katkısı", "Verimliliğe Katkısı",
    "İSG'ye Katkısı", "Maliyete Katkısı", "Ek Açıklama", "Durum", "Puan",
    "Puan Detayı", "Kayıt Zamanı", "Red Nedeni", "Düzeltme Talebi", "Görev Atanan",
    "Görev Termini", "Dönüştürülen Kaizen", "Sahibine Yazılan Puan",
    // Yeni sütunlar sona eklenir: Excel'i sabit sütunlu şablona yapıştıranların düzeni kaymasın
    "Bölüm", "Uygulama Durumu", "Bekleme Türü", "Bekleme / Kapanış Nedeni", "Gözden Geçirme"];
  ws.addRow(headers);
  styleHeader(ws, headers.length);
  [16, 12, 22, 18, 30, 40, 40, 28, 28, 28, 28, 30, 16, 8, 50, 18, 30, 30, 20, 12, 16, 14, 22, 18, 26, 40, 14]
    .forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  const kuralBul = await C.kuralCozucu();
  for (const r of (await sorgu("SELECT * FROM oneriler")).map(oneriRow)) {
    ws.addRow([r.no, r.tarih, r.sahibi, r.gorevi, r.konu, r.detay, r.cozum,
      r.kalite, r.verimlilik, r.isg, r.maliyet, r.ek,
      r.durum || S.VARSAYILAN_DURUM, r.puan ?? "",
      P.puanlamaOzet(r.puanlama), r.kayit_zamani, r.red_nedeni || "",
      r.revize_notu ? `${r.revize_notu} (${r.revize_atanan_ad || ""})` : "",
      r.gorev_atanan_ad || "", r.gorev_termin || "", r.kaizen_no || "", PK.oneriKazanci(r, kuralBul(r)) || "",
      r.bolum || "", ...uygulamaSutunlari(r)]);
  }
  govdeStil(ws, headers.length);
  return wb.xlsx.writeBuffer();
}

// Onaylı öneri havuzu sütunları: [Uygulama Durumu, Bekleme Türü, Bekleme / Kapanış Nedeni, Gözden Geçirme]
function uygulamaSutunlari(r) {
  if (r.durum !== "Onaylandı") return ["", "", "", ""];
  if (r.kaizen_no) return ["Kaizene dönüştü", "", "", ""];
  if (r.uygulama_durumu === "beklemede") {
    return ["Onaylı – Beklemede", r.bekleme_kategori || "", r.bekleme_nedeni || "", r.bekleme_gozden || ""];
  }
  if (r.uygulama_durumu === "uygulanamadi") return ["Uygulanamadı", "", r.uygulanamadi_nedeni || "", ""];
  return [r.gorev_atanan_ad ? "Görev atandı" : "Uygulanacak", "", "", ""];
}

// kazancGoster: "Kazancı görme" yetkisi yoksa € sütunları ve doğrulama notu hiç yazılmaz
async function generateKaizenExcel(kazancGoster) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Kaizenler");
  // Not: görsel sütunları J(10)/K(11) sabit — yeni sütunlar EN SONA eklenir.
  const headers = ["Kaizen No", "Başlangıç", "Bitiş", "Kaizen Konusu", "Bölüm",
    "Sorumlular", "Kazançlar", "Önceki Durum", "Sonraki Durum",
    "Önceki Görsel", "Sonraki Görsel", "Durum", "Puan", "Puan Detayı", "Kayıt Zamanı",
    "Red Nedeni", "Düzeltme Talebi", "Kaynak Öneri", "Lidere Yazılan Puan", "Üye Başına Yazılan Puan",
    "Lider Görevi", "Üye Görevleri", "Önceki Maliyet (€)", "Sonraki Maliyet (€)", "Kazanç (+) / Zarar (−) (€)", "Mentor",
    "Doğrulanan Kazanç (€)", "Doğrulama Notu"];
  const gizli = kazancGoster ? [] : headers.map((h, i) => (h.includes("(€)") || h === "Doğrulama Notu" ? i : -1)).filter((i) => i >= 0);
  const sec = (l) => l.filter((_, i) => !gizli.includes(i));
  headers.splice(0, headers.length, ...sec(headers));
  ws.addRow(headers);
  styleHeader(ws, headers.length);
  sec([18, 12, 12, 28, 20, 22, 30, 38, 38, 22, 22, 16, 8, 50, 18, 30, 30, 16, 14, 14, 18, 30, 16, 16, 18, 22, 18, 40])
    .forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  const kuralBul = await C.kuralCozucu();
  for (const r of (await sorgu("SELECT * FROM kaizenler")).map(kaizenRow)) {
    const kz = PK.kaizenKazanci(r, kuralBul(r));
    ws.addRow(sec([r.no, r.baslangic, r.bitis, r.konu, r.bolum, r.sorumlular,
      (r.kazanclar || []).join(", "), r.onceki, r.sonraki,
      r.onceki_gorsel || "", r.sonraki_gorsel || "",
      r.durum || S.VARSAYILAN_DURUM, r.puan ?? "",
      P.puanlamaOzet(r.puanlama), r.kayit_zamani, r.red_nedeni || "",
      r.revize_notu ? `${r.revize_notu} (${r.revize_atanan_ad || ""})` : "", r.kaynak_oneri_no || "",
      kz.lider || "", kz.uye || "", r.lider_gorevi || "",
      (r.uyeler || []).map((u, i) => `${u}: ${(r.uye_gorevleri || [])[i] || "—"}`).join(", "),
      r.onceki_maliyet ?? "", r.sonraki_maliyet ?? "", C.maliyetFarki(r) ? C.maliyetFarki(r).fark : "", r.mentor || "",
      r.dogrulanan_kazanc ?? "", r.dogrulama_notu || ""]));
    const rowIdx = ws.rowCount;
    let hasImg = false;
    for (const [fname, col] of [[r.onceki_gorsel, 10], [r.sonraki_gorsel, 11]]) {
      if (!fname) continue;
      const fpath = path.join(S.KAIZEN_IMG_DIR, fname);
      if (!fs.existsSync(fpath)) continue;
      const ext = path.extname(fname).slice(1).toLowerCase();
      if (!["png", "jpeg", "jpg", "gif"].includes(ext)) continue;
      try {
        const imgId = wb.addImage({ filename: fpath, extension: ext === "jpg" ? "jpeg" : ext });
        ws.addImage(imgId, {
          tl: { col: col - 1, row: rowIdx - 1 },
          ext: { width: 160, height: 120 },
        });
        hasImg = true;
      } catch { /* bozuk görsel raporu düşürmesin */ }
    }
    if (hasImg) ws.getRow(rowIdx).height = 95;
  }
  govdeStil(ws, headers.length);
  // Maliyet sütunları (Mentor'dan önceki 3 sütun) + doğrulanan kazanç sayı olarak € biçiminde — Excel'de toplanabilir
  for (const c of headers.map((h, i) => (h.includes("(€)") ? i + 1 : 0)).filter(Boolean)) {
    ws.getColumn(c).eachCell((cell, satir) => { if (satir > 1) cell.numFmt = '#,##0.00 "€"'; });
  }
  return wb.xlsx.writeBuffer();
}

async function generate5sExcel() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("5S Denetimler");
  const bolumlar = await C.bolumMap();
  const denetimler = (await C.loadDenetimler()).filter((d) => d.puan !== null)
    .sort((a, b) => ((b.tarih || "") + (b.kayit_zamani || "")).localeCompare((a.tarih || "") + (a.kayit_zamani || "")));
  // Sütunlar: bugünkü formun soruları + eski denetimlerde geçen diğer sorular, S bölümü sırasıyla. Formunda olmayan soru boş kalır.
  const formlar = [await C.guncelBesForm(), ...new Set(denetimler.map((d) => d.form))];
  const kriterler = [...new Set(P.BESS.flatMap((s) => formlar.flatMap((f) => f.kriterKodlari.filter((k) => k.startsWith(s.kod + "_")))))];
  const kritKodlar = kriterler.map((k) => k.toUpperCase());
  const headers = ["Bölüm", "Tarih", "Skor", "Durum", ...kritKodlar, "Foto Sayısı", "Not"];
  ws.addRow(headers);
  styleHeader(ws, headers.length);
  [22, 12, 8, 12, ...kritKodlar.map(() => 7), 11, 40]
    .forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  for (const d of denetimler) {
    const b = bolumlar[d.bolum_id];
    const kp = C.denetimKriterPuanlari(d);
    const row = [b ? b.ad : "?", d.tarih || "", d.puan, "Yapıldı"];
    for (const k of kriterler) row.push(k in kp ? kp[k] : "");
    row.push(C.denetimFotolari(d).length, d.not || "");
    ws.addRow(row);
  }
  govdeStil(ws, headers.length);
  return wb.xlsx.writeBuffer();
}

async function generate5sFormExcel(d, b) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("5S Denetim");
  ws.addRow(["5S DENETİM FORMU"]).getCell(1).font = { bold: true, size: 13, color: { argb: "FF2E5C8A" } };
  ws.addRow(["Bölüm", b ? b.ad : "—"]);
  ws.addRow(["Tarih", d.tarih || ""]);
  ws.addRow(["Skor", `${d.puan ?? ""}/100`]);
  ws.addRow(["Denetmen", d.denetmen || d.planlanan_denetmen || ""]);
  ws.addRow(["Kayıt", d.kayit_zamani || ""]);
  ws.addRow([]);
  const basRow = ws.addRow(["Kategori", "Soru", "Bulgu Sayısı", "Puan", "Maks", "Açıklama / Bulgular"]);
  basRow.eachCell((c) => { c.font = HEADER_FONT; c.fill = HEADER_FILL; c.alignment = CENTER; });
  const bas = basRow.number;
  const kp = C.denetimKriterPuanlari(d);
  const aciklamalar = d.aciklamalar || {};
  const bulgular = d.bulgular || {};
  for (const s of d.form.bess) {
    for (const kr of s.kriterler) {
      const bs = bulgular[kr.k];
      const bsGoster = bs === undefined || bs === null ? ""
        : (kr.kural.tip === "evet_hayir" ? (bs > 0 ? "Hayır" : "Evet") : bs);
      ws.addRow([s.ad, kr.m, bsGoster, kp[kr.k] || 0, kr.puan, aciklamalar[kr.k] || ""]);
    }
  }
  ws.addRow([]);
  ws.addRow(["Not", d.not || ""]);
  [24, 60, 12, 9, 9, 40].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  for (let i = bas; i <= ws.rowCount; i++) {
    ws.getRow(i).eachCell((c) => { c.alignment = WRAP; });
  }
  return wb.xlsx.writeBuffer();
}

async function generateAksiyonExcel() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Aksiyonlar");
  const headers = ["Denetim", "Tarih", "Bölüm", "Kriter", "Aksiyon", "Sorumlu",
    "Termin", "Durum", "Kapatan", "Kapatma Açıklaması", "Kapatma Zamanı",
    "Fotoğraf Sayısı", "Oluşturma"];
  ws.addRow(headers);
  styleHeader(ws, headers.length);
  [22, 12, 22, 32, 40, 18, 12, 10, 16, 40, 16, 12, 16]
    .forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  for (const a of await C.loadAksiyonlar()) {
    const kap = a.kapatma || {};
    ws.addRow([a.tur_adi || C.turAdiUret(a.tarih || ""), C.trdate(a.tarih || ""),
      a.bolum_ad || "", a.kriter_m || "", a.aksiyon || "", a.sorumlu || "",
      C.trdate(a.termin || ""), a.durum === "kapali" ? "Kapalı" : "Açık",
      kap.kapatan || "", kap.aciklama || "", kap.kapatma_zamani || "",
      (kap.fotolar || []).length, a.olusturma_zamani || ""]);
  }
  govdeStil(ws, headers.length);
  return wb.xlsx.writeBuffer();
}

async function generatePuanExcel() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Puan Listesi");
  const headers = ["Sıra", "Personel", "Öneri", "Kaizen", "5S", "Kazanılan", "Net", "Ödül Sayısı"];
  ws.addRow(headers);
  styleHeader(ws, headers.length);
  [8, 26, 12, 12, 12, 14, 12, 12].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  (await C.puanDurumu()).forEach((k, i) => {
    ws.addRow([i + 1, k.ad, k.oneri, k.kaizen, k.bes_s, k.kazanilan, k.net, k.odul_sayisi]);
  });
  govdeStil(ws, headers.length, undefined);
  return wb.xlsx.writeBuffer();
}

async function generateOdulExcel() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Ödül Alanlar");
  const headers = ["Personel", "Tarih", "Düşülen Puan", "Zaman"];
  ws.addRow(headers);
  styleHeader(ws, headers.length);
  [26, 14, 14, 18].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  for (const r of await sorgu("SELECT * FROM odul_arsiv ORDER BY tarih DESC")) {
    ws.addRow([r.ad, r.tarih, r.puan, r.zaman]);
  }
  govdeStil(ws, headers.length, undefined);
  return wb.xlsx.writeBuffer();
}

async function generateTrendExcel() {
  const [basliklar, satirlar] = await C.besSTrendTablo();
  if (!basliklar.length) return null;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("5S Trend");
  const headers = ["Bölüm", ...basliklar.map((b) => `${b.ad} (${C.trdate(b.tarih)})`)];
  ws.addRow(headers);
  styleHeader(ws, headers.length);
  ws.getColumn(1).width = 32;
  for (let i = 2; i <= headers.length; i++) ws.getColumn(i).width = 24;
  const kirmizi = { bold: true, color: { argb: "FFC0392B" } };
  const yesil = { bold: true, color: { argb: "FF1E8449" } };
  for (const s of satirlar) {
    const hucreDegerleri = s.hucreler.map((h) => {
      if (!h) return "—";
      if (h.fark === null) return `${h.puan}`;
      const isaret = h.fark > 0 ? "+" : "";
      return `${h.puan} (${isaret}${h.fark})`;
    });
    const row = ws.addRow([s.ad, ...hucreDegerleri]);
    s.hucreler.forEach((h, i) => {
      const cell = row.getCell(i + 2);
      cell.alignment = CENTER;
      cell.border = BORDER;
      if (h && h.fark !== null && h.fark !== 0) cell.font = h.fark < 0 ? kirmizi : yesil;
    });
    row.getCell(1).border = BORDER;
  }
  return wb.xlsx.writeBuffer();
}

// Bir aylık kontrol formunun sayısal özeti (Excel özet sayfası için)
function kontrolAyOzeti(ay, veri) {
  const isaret = veri.isaret || {};
  const gunler = new Set();
  const gunlukSay = {};
  let uygun = 0, uygunsuz = 0;
  for (const m of K.KONTROL_FORMU.maddeler) {
    for (const [g, r] of Object.entries(isaret[m.k] || {})) {
      gunler.add(g);
      if (r.durum === "uygun") uygun += 1; else if (r.durum === "uygunsuz") uygunsuz += 1;
      if (m.p === "G") gunlukSay[g] = (gunlukSay[g] || 0) + 1;
    }
  }
  const onaylar = veri.onaylar || {};
  const ao = onaylar["ay-0"];
  return {
    gun: gunler.size,
    tamGun: Object.values(gunlukSay).filter((n) => n === K.GUNLUK.length).length,
    uygun, uygunsuz,
    oran: uygun + uygunsuz ? Math.round((uygun / (uygun + uygunsuz)) * 100) : null,
    hafta: `${Object.keys(onaylar).filter((k) => k.startsWith("hafta-")).length} / ${K.haftalar(ay).length}`,
    aylik: ao ? `${ao.onaylayan} · ${ao.zaman}` : "—",
  };
}

// 5S ve Güvenlik Kontrol Formu — her ay kâğıt formun düzeninde ayrı sayfa (önce), ardından özet + uygunsuzluk
// listesi. Rota yalnız seçilen ayı gönderir. sayfalar: [{ ay: "2026-09", veri: kontrolAy() }], eskiden yeniye.
async function generateKontrolExcel(b, sayfalar) {
  const wb = new ExcelJS.Workbook();
  const ilk = sayfalar[0].ay, son = sayfalar[sayfalar.length - 1].ay;
  // Form sayfaları önce: dosya açılınca ilk görünen ayın formu olsun
  for (const s of sayfalar) kontrolAySayfasi(wb, b, s.ay, s.veri);

  const oz = wb.addWorksheet("ÖZET", { pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  oz.mergeCells(1, 1, 1, 8);
  oz.getCell(1, 1).value = "5S VE GÜVENLİK KONTROL FORMU — ÖZET";
  oz.getCell(1, 1).font = { bold: true, size: 13 };
  oz.getRow(1).height = 24;
  oz.mergeCells(2, 1, 2, 8);
  oz.getCell(2, 1).value = `Takım: ${b.ad} · Takım lideri: ${b.sorumlu || "—"} · Dönem: ` +
    (ilk === son ? C.ayEtiketi(son) : `${C.ayEtiketi(ilk)} – ${C.ayEtiketi(son)}`);
  oz.getCell(2, 1).font = { bold: true };
  oz.addRow([]);
  const ozBas = oz.addRow(["Ay", "Kontrol yapılan gün", "Günlük maddeleri tam gün", "✓ Uygun", "✗ Uygun değil",
    "Uygunluk %", "İmzalı hafta", "Aylık imza (bölüm sorumlusu)"]);
  ozBas.eachCell((c) => { c.fill = HEADER_FILL; c.font = HEADER_FONT; c.alignment = CENTER; c.border = BORDER; });
  ozBas.height = 30;
  for (const s of sayfalar) {
    const o = kontrolAyOzeti(s.ay, s.veri);
    oz.addRow([C.ayEtiketi(s.ay), o.gun, o.tamGun, o.uygun, o.uygunsuz, o.oran === null ? "—" : o.oran, o.hafta, o.aylik])
      .eachCell({ includeEmpty: true }, (c, col) => {
        c.border = BORDER;
        c.alignment = col === 8 ? WRAP : CENTER;
        if (col === 5 && c.value > 0) c.font = { bold: true, color: { argb: "FFA4322A" } };
      });
  }
  oz.addRow([]);
  oz.addRow(["UYGUNSUZLUKLAR (önlem planı)"]).getCell(1).font = { bold: true };
  const uyBas = oz.addRow(["Tarih", "Madde", "Periyot", "Tespit / açıklama", "", "", "İşaretleyen", "Kontrol maddesi"]);
  uyBas.eachCell((c) => { c.fill = HEADER_FILL; c.font = HEADER_FONT; c.alignment = CENTER; c.border = BORDER; });
  oz.mergeCells(uyBas.number, 4, uyBas.number, 6);
  let uySay = 0;
  for (const s of sayfalar) {
    const liste = [];
    for (const m of K.KONTROL_FORMU.maddeler) {
      for (const [g, r] of Object.entries((s.veri.isaret || {})[m.k] || {})) {
        if (r.durum === "uygunsuz") liste.push({ g: Number(g), m, r });
      }
    }
    liste.sort((a, b2) => a.g - b2.g);
    for (const u of liste) {
      const row = oz.addRow([`${String(u.g).padStart(2, "0")}.${s.ay.slice(5)}.${s.ay.slice(0, 4)}`, u.m.k.toUpperCase(),
        K.PERIYOTLAR[u.m.p], u.r.aciklama || "", "", "", u.r.isaretleyen || "", u.m.m]);
      oz.mergeCells(row.number, 4, row.number, 6);
      row.eachCell({ includeEmpty: true }, (c, col) => { c.border = BORDER; c.alignment = col === 4 || col === 8 ? WRAP : CENTER; });
      uySay += 1;
    }
  }
  if (!uySay) oz.addRow(["Uygunsuzluk işaretlenmedi."]);
  [14, 14, 14, 11, 11, 11, 22, 60].forEach((w, i) => { oz.getColumn(i + 1).width = w; });
  return wb.xlsx.writeBuffer();
}

// Tek ayın kâğıt formu düzenindeki sayfası
function kontrolAySayfasi(wb, b, ay, veri) {
  const F = K.KONTROL_FORMU;
  const gunSayisi = K.ayGunSayisi(ay);
  const ws = wb.addWorksheet(C.ayEtiketi(ay).slice(0, 31), { pageSetup: { orientation: "landscape", fitToPage: true, fitToWidth: 1 } });
  const sonSutun = 3 + gunSayisi;
  ws.mergeCells(1, 1, 1, sonSutun);
  ws.getCell(1, 1).value = F.baslik.toLocaleUpperCase("tr");
  ws.getCell(1, 1).font = { bold: true, size: 13 };
  ws.getCell(1, 1).alignment = CENTER;
  ws.getRow(1).height = 26;
  ws.mergeCells(2, 1, 2, 2);
  ws.getCell(2, 1).value = `TAKIM: ${b.ad}`;
  ws.getCell(2, 3).value = `Takım lideri: ${b.sorumlu || ""}`;
  ws.mergeCells(2, sonSutun - 5, 2, sonSutun);
  ws.getCell(2, sonSutun - 5).value = `DÖNEM / AY: ${C.ayEtiketi(ay)}`;
  [2].forEach((r) => ws.getRow(r).eachCell((c) => { c.font = { bold: true }; }));

  const bas = ws.addRow(["NO", "Yapılacak İşlemler", "P", ...Array.from({ length: gunSayisi }, (_, i) => i + 1)]);
  bas.eachCell((c) => { c.fill = HEADER_FILL; c.font = HEADER_FONT; c.alignment = CENTER; c.border = BORDER; });
  const yesil = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE4F6EC" } };
  const kirmizi = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFCEBEA" } };
  for (const m of F.maddeler) {
    const satir = [K.PERIYOTLAR[m.p].toLocaleUpperCase("tr"), m.m, m.p];
    for (let g = 1; g <= gunSayisi; g++) {
      const r = ((veri.isaret || {})[m.k] || {})[g];
      satir.push(r ? (r.durum === "uygun" ? "✓" : "✗") : "");
    }
    const row = ws.addRow(satir);
    row.eachCell({ includeEmpty: true }, (c, col) => {
      c.border = BORDER;
      c.alignment = col === 2 ? WRAP : CENTER;
      if (col > 3 && c.value === "✓") c.fill = yesil;
      if (col > 3 && c.value === "✗") { c.fill = kirmizi; c.font = { bold: true, color: { argb: "FFA4322A" } }; }
    });
    row.height = 42;
  }
  const imza = ["TAKIM LİDERİ", "İMZA", ""];
  for (let g = 1; g <= gunSayisi; g++) {
    const kim = F.maddeler.map((m) => ((veri.isaret || {})[m.k] || {})[g]).filter(Boolean).map((r) => r.isaretleyen)[0];
    imza.push(kim ? kim.split(" ").map((x) => x[0]).join("") : "");
  }
  ws.addRow(imza).eachCell({ includeEmpty: true }, (c) => { c.border = BORDER; c.alignment = CENTER; c.font = { bold: true }; });
  ws.addRow(["G: GÜNLÜK    H: HAFTALIK    A: AYLIK"]);
  ws.addRow([]);
  ws.addRow(["GRUP LİDERİ KONTROLLERİ (haftalık)"]).getCell(1).font = { bold: true };
  for (const h of K.haftalar(ay)) {
    const o = (veri.onaylar || {})[`hafta-${h.no}`];
    ws.addRow([`${h.no}. hafta`, `${h.bas}–${h.son} ${C.ayEtiketi(ay)}`, "",
      o ? `${o.onaylayan} · ${o.zaman}${o.notu ? " · " + o.notu : ""}` : "—"]);
  }
  const ao = (veri.onaylar || {})["ay-0"];
  ws.addRow(["YETKİLİ BÖLÜM SORUMLUSU (aylık)", "", "", ao ? `${ao.onaylayan} · ${ao.zaman}${ao.notu ? " · " + ao.notu : ""}` : "—"])
    .getCell(1).font = { bold: true };
  ws.addRow([]);
  ws.addRow(["UYGUNSUZLUKLAR (önlem planı)"]).getCell(1).font = { bold: true };
  for (const m of F.maddeler) {
    for (const [g, r] of Object.entries((veri.isaret || {})[m.k] || {})) {
      if (r.durum === "uygunsuz") ws.addRow([`${g} ${C.ayEtiketi(ay)}`, `${m.k.toUpperCase()} — ${r.aciklama || ""}`, "", r.isaretleyen || ""]);
    }
  }
  ws.addRow([]);
  const notRow = ws.addRow(["NOT: " + F.not]);
  ws.mergeCells(notRow.number, 1, notRow.number, sonSutun);
  notRow.getCell(1).alignment = WRAP;
  notRow.height = 48;
  ws.getColumn(1).width = 12;
  ws.getColumn(2).width = 60;
  ws.getColumn(3).width = 4;
  for (let c = 4; c <= sonSutun; c++) ws.getColumn(c).width = 4;
  ws.views = [{ state: "frozen", xSplit: 3, ySplit: 3 }];
}

// İşlem günlüğü: tüm kayıtlar (Zaman, Kim, Rol, İşlem, Sayfa, IP)
const ROL_ADI = { super: "Ana Yönetici", yonetici: "Yönetici", denetmen: "Denetmen" };
async function generateGunlukExcel(kayitlar) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("İşlem Günlüğü");
  const headers = ["Zaman", "Kim", "Rol", "İşlem", "Sayfa", "IP"];
  ws.addRow(headers);
  styleHeader(ws, headers.length);
  [18, 24, 14, 80, 30, 16].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  for (const k of kayitlar) {
    ws.addRow([k.zaman || "", k.kim || "", ROL_ADI[k.rol] || k.rol || "", k.mesaj || "", k.yol || "", k.ip || ""]);
  }
  govdeStil(ws, headers.length);
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } };
  return wb.xlsx.writeBuffer();
}

// Kazanç Takibi: ekrandaki süzgeçle aynı satırlar (servis/kazanc.js:kazancTakibi)
async function generateKazancExcel(satirlar) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Kazanç Takibi");
  const headers = ["Kaizen No", "Konu", "Bölüm", "Lider", "Bitiş", "Beyan Edilen (€)", "Gerçekleşen, Yıllık (€)", "Nasıl Hesaplandı / Not",
    "Durum", "Kontrol Tarihi", "Giren", "Giriş Zamanı"];
  ws.addRow(headers);
  styleHeader(ws, headers.length);
  [18, 38, 20, 22, 12, 18, 20, 50, 22, 14, 22, 18].forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  for (const { k, kd, beyan } of satirlar) {
    ws.addRow([k.no, k.konu, k.bolum || "", k.lider || "", C.trdate(k.bitis || k.baslangic), beyan ?? "", k.dogrulanan_kazanc ?? "", k.dogrulama_notu || "",
      kd.ad, kd.tarih ? C.trdate(kd.tarih) : "", k.dogrulayan || "", k.dogrulama_zamani || ""]);
  }
  govdeStil(ws, headers.length);
  for (const c of [6, 7]) ws.getColumn(c).eachCell((cell, satir) => { if (satir > 1) cell.numFmt = '#,##0.00 "€"'; });
  ws.views = [{ state: "frozen", ySplit: 1 }];
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } };
  return wb.xlsx.writeBuffer();
}

module.exports = {
  generateKazancExcel,
  generateGunlukExcel,
  generateOneriExcel, generateKaizenExcel, generate5sExcel, generate5sFormExcel,
  generateAksiyonExcel, generatePuanExcel, generateOdulExcel, generateTrendExcel, generateKontrolExcel,
};
