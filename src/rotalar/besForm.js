// Yönetim › 5S Denetim Formu (yalnız ana yönetici): soruları, puanları ve kesme kurallarını değiştirme.
// Kaydedilen her form yeni sürümdür; yapılmış denetimler kendi sürümüyle kalır (src/servis/besForm.js).
const P = require("../puanlama");
const C = require("../cekirdek");
const { sorgu } = require("../db");
const { sar, flash, anaYoneticiRequired } = require("../web");

const YOL = "/yonetici/5s-formu";
const dizi = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

module.exports = function register(app) {
  async function goster(res, { bess, hatalar = [], kaynak }) {
    const guncel = await C.guncelBesForm();
    const kullanim = Object.fromEntries((await sorgu(
      "SELECT COALESCE(form_id, 0) AS f, COUNT(*) AS n FROM denetimler WHERE puan IS NOT NULL GROUP BY COALESCE(form_id, 0)")).map((r) => [Number(r.f), Number(r.n)]));
    // Süren turda bir kısmı yapılmış denetim varsa uyar: aynı turda iki farklı form karışır
    const tur = await C.besSPlanTur();
    const [say] = tur ? await sorgu("SELECT SUM(puan IS NOT NULL) AS yapilan, SUM(puan IS NULL) AS kalan FROM denetimler WHERE tarih = ?", [tur]) : [];
    const karisir = say && Number(say.yapilan) ? { ad: (await C.besSTurAdi(tur)) || C.turAdiUret(tur), yapilan: Number(say.yapilan), kalan: Number(say.kalan) } : null;
    res.status(hatalar.length ? 400 : 200).render("5s_form_duzenle", {
      title: "5S Denetim Formu", bess, hatalar, kaynak, guncel, kullanim, karisir, surumler: await C.besFormSurumleri(),
      soru_max: P.BESS_SORU_MAX, kural_metni: P.bessKuralMetni,
    });
  }

  // ?surum=<id>: eski bir sürümü düzenleme ekranına getirir (kaydedilirse yeni sürüm olur); 0 = ilk form
  app.get(YOL, anaYoneticiRequired, sar(async (req, res) => {
    const kaynak = req.query.surum === undefined ? await C.guncelBesForm() : await C.besForm(req.query.surum);
    await goster(res, { bess: kaynak.bess, kaynak });
  }));

  app.post(YOL, anaYoneticiRequired, sar(async (req, res) => {
    const b = req.body || {};
    const [k, s, m, puan, tip, dusus, sifir] = ["k", "s", "m", "puan", "tip", "dusus", "sifir"].map((a) => dizi(b[a]));
    const satirlar = m.map((_, i) => ({ k: k[i], s: s[i], m: m[i], puan: puan[i], tip: tip[i], dusus: dusus[i], sifir: sifir[i] }));
    const surumler = await C.besFormSurumleri();
    const { bess, hatalar } = P.bessFormDogrula(satirlar, surumler.flatMap((f) => f.kriterKodlari));
    const guncel = surumler[0];
    if (hatalar.length) return goster(res, { bess, hatalar, kaynak: guncel });
    if (JSON.stringify(bess) === JSON.stringify(guncel.bess)) {
      flash(req, "uyari", "Formda değişiklik yok.");
      return res.redirect(YOL);
    }
    await C.besFormKaydet(bess, "Ana Yönetici");
    flash(req, "success", `5S denetim formu güncellendi: ${bess.reduce((t, x) => t + x.kriterler.length, 0)} soru, 100 puan. Yeni denetimlerde kullanılır; yapılmış denetimler değişmez.`);
    res.redirect(YOL);
  }));
};
