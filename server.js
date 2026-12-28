// Uygulama kurulumu: Express + oturum + CSRF + statik + rota modülleri.
// MySQL bağlantısı asenkron olduğundan kurulum async main() içinde yapılır.
const path = require("path");
const express = require("express");
const cookieSession = require("cookie-session");

const S = require("./src/sabitler");
const C = require("./src/cekirdek");
const db = require("./src/db");
const web = require("./src/web");

async function main() {
  S.ensureDirs();
  await db.init();            // tablolar yoksa oluştur
  await C.sifreleriHashle();  // eski düz metin şifreleri açılışta hash'le
  // Kullanıcı adı olmayan hesaplara (eski sürümden gelenler) addan otomatik kullanıcı adı ver
  for (const v of await C.kullaniciAdlariniTamamla()) {
    console.log(`Kullanıcı adı verildi: ${v.ad} → ${v.kullanici_adi} (${v.tablo === "yoneticiler" ? "ek yönetici" : "denetmen"})`);
  }
  const sabitTarih = await C.oneriSabitBaslat(); // öneriler sabit puanlı (yalnız kural hiç kaydedilmemişse)
  if (sabitTarih) console.log(`Öneri puanı: onaylanınca sabit puan (geçerlilik: ${sabitTarih})`);
  const secretKey = await C.getSecretKey();

  const app = express();
  app.set("view engine", "ejs");
  app.set("views", path.join(__dirname, "views"));
  app.locals.DG = require("./src/degerlendirme").DEGERLENDIRME; // değerlendirme formu soruları (detay sayfası)
  const { besKat, BESS_KATEGORILER } = require("./src/puanlama"); // 5S puan renkleri
  Object.assign(app.locals, { besKat, bes_kategoriler: BESS_KATEGORILER });
  app.locals.sv = web.statikSurum(); // /static adreslerine ?v= (güncellemeden sonra eski CSS/JS önbellekten gelmesin)

  // Dağıtım bayrakları (data/config.json veya YALIN_HTTPS / YALIN_PROXY):
  // proxy → gerçek istemci IP'si (hız limiti / giriş kilidi doğru çalışsın),
  // https → çerez yalnızca şifreli bağlantıda taşınır + HSTS başlığı.
  const site = S.siteKonfig();
  app.set("trust proxy", site.proxy ? 1 : false);

  app.use(web.guvenlikBasliklari);
  app.use("/static", express.static(path.join(__dirname, "static"), { maxAge: "365d" }));
  app.use(express.urlencoded({ extended: false, limit: "1mb" }));
  // Dosya yüklemeleri global DEĞİL — yalnızca dosya kabul eden rotalarda,
  // uca özel sınırlarla (web.js:dosyaYukleyici). Diğer uçlara multipart reddedilir.

  // Oturum: imzalı çerez (12 saat), anahtar veritabanında tutulur
  app.use(cookieSession({
    name: "yalin_oturum",
    keys: [secretKey],
    maxAge: 12 * 60 * 60 * 1000,
    httpOnly: true,
    sameSite: "lax",
    secure: site.https,
  }));

  app.use(web.ortakLocals);
  app.use(web.csrfDogrula);

  // Rota modülleri
  require("./src/rotalar/genel")(app);
  require("./src/rotalar/oneri")(app);
  require("./src/rotalar/kaizen")(app);
  require("./src/rotalar/bes_s")(app);
  require("./src/rotalar/kontrol")(app);
  require("./src/rotalar/admin")(app);
  require("./src/rotalar/ayarlar")(app);
  require("./src/rotalar/besForm")(app);
  require("./src/rotalar/oylama")(app);
  require("./src/rotalar/bolumler")(app);

  // 404 + hata yakalayıcı
  app.use((req, res) => res.status(404).send("Sayfa bulunamadı."));
  app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).send("Sunucu hatası oluştu.");
  });

  const PORT = process.env.PORT || 5000;
  app.listen(PORT, "0.0.0.0", () => {
    db.baslatYedekleme(6); // açılışta + 6 saatte bir otomatik yedek
    console.log(`Yalın Üretim Uygulamaları çalışıyor: http://127.0.0.1:${PORT} (MySQL)`);
  });
}

main().catch((e) => {
  if (/command denied/i.test(e.message || "")) {
    // Bağlantı kuruldu ama şema kurulumu/ekleme için yetki yok (açılışta CREATE + ALTER gerekir)
    console.error("Başlatma hatası — veritabanı kullanıcısının yetkisi yetersiz. Uygulama açılışta eksik tablo/kolonları " +
      "ekler; kullanıcıya SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER verin (bkz. GUNCELLEME_REHBERI.md):");
  } else {
    console.error("Başlatma hatası — MySQL bağlantı ayarlarını kontrol edin " +
      "(YALIN_DB_* ortam değişkenleri veya data/db-config.json):");
  }
  console.error(e.message);
  process.exit(1);
});
