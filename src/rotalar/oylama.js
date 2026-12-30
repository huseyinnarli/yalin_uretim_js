// Kaizen oylaması (iş kuralları: src/servis/oylama.js). Ayar kapalıyken hiçbir ekranda görünmez, uçlar işlem yapmaz.
//   Ayar: ana yönetici · Açma / iptal / kesinleştirme: "puanla" · Oy: "oylama"
const P = require("../puanlama");
const C = require("../cekirdek");
const { sar, flash, alan, guvenliYol, yetkiGerek, anaYoneticiRequired, adminRequired } = require("../web");

const LISTE = "/kaizen/oylamalar";
const detay = (no) => "/detay?tip=kaizen&no=" + encodeURIComponent(no);
const kimAd = (req) => (req.anaYonetici ? "Ana Yönetici" : req.yetkiBilgi.ad);

module.exports = function register(app) {
  const acikMi = sar(async (req, res, next) => {
    if ((await C.oylamaAyari()).acik) return next();
    flash(req, "error", "Kaizen oylaması kapalı.");
    return res.redirect("/yonetici");
  });

  app.get(LISTE, adminRequired, acikMi, sar(async (req, res) => {
    const oy = req.yetkiler.includes("oylama"), puanla = req.yetkiler.includes("puanla");
    if (!oy && !puanla) return res.redirect("/yonetici");
    const ben = C.oyKullanan(req.session);
    const hepsi = (await C.surenOylamalar()).map((x) => ({ ...x, benim: oy && C.oyBekliyor(x.o, ben) }));
    res.render("oylamalar", { title: "Kaizen Oylamaları", benim: hepsi.filter((x) => x.benim), diger: hepsi.filter((x) => !x.benim), oy });
  }));

  app.get("/kaizen/oyla", yetkiGerek("oylama"), acikMi, sar(async (req, res) => {
    const no = String(req.query.no || ""), r = await C.getRecord("kaizen", no);
    if (!r) return res.status(404).send("Kayıt bulunamadı.");
    const o = await C.kaizenOylamasi(r), ben = C.oyKullanan(req.session);
    if (!o || !o.oyAcik || r.durum !== "Onaylandı" || !(await C.oyVerenler(r, await C.oylamaAyari())).some((s) => s.id === ben)) {
      flash(req, "error", "Bu kaizende oy kullanamazsınız: oylama bitmiş ya da kaizenin ekibinde / mentorusunuz.");
      return res.redirect(detay(no));
    }
    const oyum = await C.benimOyum(o.id, ben);
    res.render("degerlendir_puan", {
      title: `Oy ver · ${r.no}`, r: { ...r, degerlendirme_notu: oyum ? oyum.notu : "" }, tip: "kaizen", geri: LISTE, detay_url: detay(no), oy: o,
      puan_temel: P.PUAN_TEMEL, puan_etki: P.PUAN_ETKI, puan_maliyet: P.PUAN_MALIYET,
      puan_yaygin: P.PUAN_YAYGIN, puan_efor: P.PUAN_EFOR, puan_max: P.PUAN_MAX, mevcut: oyum ? oyum.puanlama : {},
    });
  }));
  app.post("/kaizen/oyla", yetkiGerek("oylama"), acikMi, sar(async (req, res) => {
    const no = alan(req, "no"), { puanlama, toplam } = P.hesaplaPuanlama(req.body);
    const hata = await C.oyVer(no, { id: C.oyKullanan(req.session), ad: kimAd(req) }, { puanlama, toplam, notu: alan(req, "degerlendirme_notu").slice(0, 1000) });
    flash(req, hata ? "error" : "success", hata || `${no} için oyunuz kaydedildi. Sonuç, oylama bitince görünür`); // puan günlüğe yazılmaz (oylar gizli)
    res.redirect(hata ? detay(no) : LISTE);
  }));

  app.post("/kaizen/oylama", yetkiGerek("puanla"), acikMi, sar(async (req, res) => {
    const no = alan(req, "no"), islem = alan(req, "islem");
    let hata = null, mesaj = "";
    if (islem === "ac") { hata = await C.oylamaAc(no, kimAd(req)); mesaj = `${no} oylamaya açıldı`; }
    else if (islem === "iptal") { if (!(await C.oylamaIptal(no, kimAd(req)))) hata = "Süren oylama yok."; mesaj = `${no} oylaması iptal edildi`; }
    else if (islem === "bitir") { hata = await C.oylamaBitir(no); mesaj = `${no} oylaması bitirildi, sonuç açıldı`; }
    else if (islem === "kesinlestir") {
      const s = await C.oylamaKesinlestir(no, kimAd(req));
      hata = s.hata || null; mesaj = `${no} oylama ile puanlandı (Toplam: ${s.puan}/100, ${s.adet} oy)`;
    } else hata = "Geçersiz işlem.";
    flash(req, hata ? "error" : "success", hata || mesaj);
    // Detaydaki "Listeye Dön" filtreleri kaybetmesin
    res.redirect(detay(no) + (req.body.geri ? "&geri=" + encodeURIComponent(guvenliYol(req.body.geri, "/liste")) : "") + "#oylama");
  }));

  app.post("/yonetici/oylama-ayari", anaYoneticiRequired, sar(async (req, res) => {
    const min = Number(alan(req, "min_oy")), gun = Number(alan(req, "gun"));
    if (!Number.isInteger(min) || min < 2 || min > 20 || !Number.isInteger(gun) || gun < 1 || gun > 60) {
      flash(req, "error", "En az oy 2–20, süre 1–60 gün olmalı.");
      return res.redirect("/yonetici#oylama");
    }
    const acik = req.body.acik === "1";
    await C.oylamaAyarKaydet({ acik, min_oy: min, gun, ana_oy: req.body.ana_oy === "1" });
    flash(req, "success", `Kaizen oylaması ${acik ? "açık" : "kapalı"}: en az ${min} oy, ${gun} gün`);
    res.redirect("/yonetici#oylama");
  }));
};
