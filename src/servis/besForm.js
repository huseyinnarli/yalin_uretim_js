// 5S denetim formu SÜRÜMLERİ. Form siteden değiştirilir (Yönetim › 5S Denetim Formu, ana yönetici); her kayıt yeni bir
// sürümdür (bes_formlari), sürüm hiç değişmez / silinmez. Yapılan denetim kullandığı sürümü taşır (denetimler.form_id);
// eski denetim hep kendi sorularıyla görünür. form_id boş = sitenin ilk formu (src/puanlama.js:BESS).
const S = require("../sabitler");
const P = require("../puanlama");
const { sorgu, tek, calistir, j, js } = require("../db");

const onbellek = new Map(); // sürüm değişmediği için güvenle saklanır

function satirdan(r) {
  const bess = r && j(r.form, null);
  if (!Array.isArray(bess)) return P.BESS_FORM;
  if (!onbellek.has(r.id)) onbellek.set(r.id, { ...P.bessForm(bess, r.id), kaydeden: r.kaydeden || "", zaman: r.zaman || "" });
  return onbellek.get(r.id);
}
// Sürüm numarasından form; boş / bilinmeyen numara → ilk form
async function besForm(id) {
  const n = parseInt(id, 10);
  if (!n) return P.BESS_FORM;
  return onbellek.get(n) || satirdan(await tek("SELECT * FROM bes_formlari WHERE id = ?", [n]));
}
// Yeni denetimlerde kullanılan form (en son sürüm)
async function guncelBesForm() {
  return satirdan(await tek("SELECT * FROM bes_formlari ORDER BY id DESC LIMIT 1"));
}
// Bütün sürümler, yeniden eskiye; sonda ilk form
async function besFormSurumleri() {
  return [...(await sorgu("SELECT * FROM bes_formlari ORDER BY id DESC")).map(satirdan), P.BESS_FORM];
}
// Denetim satırlarına kendi formunu ekler (d.form) — puan kırılımı, gösterim ve Excel bunu kullanır
async function formlariEkle(denetimler) {
  for (const d of denetimler) if (d) d.form = await besForm(d.form_id);
  return denetimler;
}
async function besFormKaydet(bess, kim) {
  const r = await calistir("INSERT INTO bes_formlari(form, kaydeden, zaman) VALUES(?,?,?)", [js(bess), kim || "", S.zamanTr()]);
  return r.insertId;
}

module.exports = { besForm, guncelBesForm, besFormSurumleri, formlariEkle, besFormKaydet };
