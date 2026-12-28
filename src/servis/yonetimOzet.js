// Yönetim › Özet: yöneticinin yetkisindeki bekleyen işler + 5S durumu. Yalnız var olan kayıtlardan sayılır, bir şey yazmaz.
// Her sayı, bağlandığı sayfadaki listeyle aynı kuraldan gelir (filtrele, kazancTakibi, acikAtamalar).
const S = require("../sabitler");
const { sorgu } = require("../db");
const { filtrele } = require("./kayitlar");
const { kazancTakibi } = require("./kazanc");
const { acikAtamalar } = require("./gorevler");
const { surenOylamalar, oyBekliyor } = require("./oylama");
const { besSPlanTur, besSTrendTablo, besSkorOzeti, turAdiUret } = require("./bes");

const BES_YETKI = /^bes_/;
const gecmis = (iso, bugun) => /^\d{4}-\d{2}-\d{2}$/.test(iso || "") && iso < bugun;

async function bekleyenIsler(kayitlar, kuralBul, yetkiler, oyKisi = "") {
  const bugun = S.bugunIso(), var_ = (y) => yetkiler.includes(y);
  const turler = (l) => ["oneri", "kaizen"].map((t) => [l.filter((r) => r.tip === t).length, t === "oneri" ? "öneri" : "kaizen"])
    .filter(([n]) => n).map(([n, ad]) => `${n} ${ad}`).join(", ");
  const isler = [];
  const oylamalar = var_("oylama") || var_("puanla") ? await surenOylamalar() : []; // ayar kapalıysa boş
  if (var_("oylama") && oylamalar.length) {
    const l = oylamalar.filter((x) => oyBekliyor(x.o, oyKisi));
    isler.push({ ad: "Oyunuzu bekleyen", sayi: l.length, alt: l.length ? "kaizen oylaması" : "", yol: "/kaizen/oylamalar" });
  }
  if (var_("puanla") && oylamalar.some((x) => x.o.hazir)) {
    isler.push({ ad: "Sonucu hazır oylama", sayi: oylamalar.filter((x) => x.o.hazir).length, alt: "kesinleştirmeniz bekleniyor", yol: "/kaizen/oylamalar" });
  }
  if (var_("degerlendir")) {
    const l = filtrele(kayitlar, "hepsi", "", "", "bekle");
    isler.push({ ad: "Karar bekleyen", sayi: l.length, alt: turler(l), yol: "/liste?durum=bekle" });
  }
  if (var_("puanla")) {
    const l = filtrele(kayitlar, "hepsi", "", "", "puan", "", kuralBul);
    isler.push({ ad: "Puan bekleyen", sayi: l.length, alt: turler(l), yol: "/liste?durum=puan" });
  }
  if (var_("puanla") && var_("kazanc")) {
    const k = kazancTakibi(kayitlar.filter((r) => r.tip === "kaizen"), bugun, "", "zamani").satirlar.length;
    isler.push({ ad: "Kazancı doğrulanacak", sayi: k, alt: k ? "ilk ölçüm ya da 3. ay kontrolü gelen kaizen" : "", yol: "/yonetici/kazanc?durum=zamani" });
  }
  if (var_("degerlendir")) {
    const { gorevler } = await acikAtamalar();
    const g = gorevler.filter((x) => gecmis(x.gorev_termin, bugun)).length;
    isler.push({ ad: "Termini geçmiş görev", sayi: g, gec: true, alt: gorevler.length ? `${gorevler.length} açık görevden` : "", yol: "/gorevlerim#takip" });
  }
  return isler;
}

// 5S satırı; hiçbir 5S yetkisi yoksa null
async function besDurumu(yetkiler) {
  if (!yetkiler.some((y) => BES_YETKI.test(y))) return null;
  const bugun = S.bugunIso();
  const denetimler = await sorgu("SELECT tarih, tur_adi, bitis, puan FROM denetimler WHERE tarih IS NOT NULL AND tarih != ''");
  const yarim = new Set(denetimler.filter((d) => d.puan === null).map((d) => d.tarih));
  const planTur = await besSPlanTur();
  let tur = null;
  if (planTur) {
    const t = denetimler.filter((d) => d.tarih === planTur), kalan = t.filter((d) => d.puan === null);
    tur = { ad: (t.find((d) => (d.tur_adi || "").trim()) || {}).tur_adi || turAdiUret(planTur), toplam: t.length, yapilan: t.length - kalan.length,
      gecikti: kalan.some((d) => gecmis(d.bitis, bugun)) };
  }
  // Ortalama yalnız TAMAMLANAN turlardan: yarım turun ortalaması yanıltır
  const biten = besSkorOzeti(await besSTrendTablo()).turlar.filter((t) => !yarim.has(t.tarih));
  const son = biten[biten.length - 1], onceki = biten[biten.length - 2];
  const aksiyonlar = await sorgu("SELECT termin FROM aksiyonlar WHERE durum = 'acik'");
  return {
    tur, son: son ? { ad: son.ad, ort: son.ort, fark: onceki ? son.ort - onceki.ort : null } : null,
    aksiyon: { acik: aksiyonlar.length, gecen: aksiyonlar.filter((a) => gecmis(a.termin, bugun)).length },
  };
}

module.exports = { bekleyenIsler, besDurumu };
