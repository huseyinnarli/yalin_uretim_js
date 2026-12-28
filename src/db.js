// Veri katmanı: MySQL (mysql2/promise havuzu). Şema + satır<->nesne dönüşümleri + yedek.
// JSON kolonlar (uyeler, kazanclar, puanlar, fotolar...) TEXT olarak saklanır.
const fs = require("fs");
const path = require("path");
const archiver = require("archiver");
const mysql = require("mysql2/promise");
const S = require("./sabitler");

// Bağlantı ayarları: önce ortam değişkenleri, sonra data/db-config.json, sonra varsayılan.
function baglantiAyarlari() {
  let dosya = {};
  try {
    dosya = JSON.parse(fs.readFileSync(path.join(S.DATA_DIR, "db-config.json"), "utf-8"));
  } catch { /* dosya yoksa varsayılanlar */ }
  return {
    host: process.env.YALIN_DB_HOST || dosya.host || "127.0.0.1",
    port: parseInt(process.env.YALIN_DB_PORT || dosya.port || 3306, 10),
    user: process.env.YALIN_DB_USER || dosya.user || "yalin",
    password: process.env.YALIN_DB_PASSWORD ?? dosya.password ?? "",
    database: process.env.YALIN_DB_DATABASE || dosya.database || "yalin_uretim",
  };
}

const pool = mysql.createPool({
  ...baglantiAyarlari(),
  waitForConnections: true,
  connectionLimit: 10,
  charset: "utf8mb4",
  namedPlaceholders: false,
});

// --- Sorgu yardımcıları (isteğe bağlı conn: transaction içinden aynı bağlantı) ---
async function sorgu(sql, params = [], conn = pool) {
  const [rows] = await conn.query(sql, params);
  return rows;
}
async function tek(sql, params = [], conn = pool) {
  const rows = await sorgu(sql, params, conn);
  return rows[0] || null;
}
async function calistir(sql, params = [], conn = pool) {
  const [r] = await conn.query(sql, params);
  return r; // { affectedRows, insertId, ... }
}
// fn(conn) tek transaction içinde çalışır; hata olursa tamamı geri alınır.
async function transaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const sonuc = await fn(conn);
    await conn.commit();
    return sonuc;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

const SEMA = `
CREATE TABLE IF NOT EXISTS config (
  anahtar VARCHAR(64) PRIMARY KEY,
  deger   TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS oneriler (
  no VARCHAR(32) PRIMARY KEY,
  form_no VARCHAR(20),
  tarih VARCHAR(10), sahibi TEXT, gorevi TEXT, konu TEXT, detay TEXT, cozum TEXT,
  kalite TEXT, verimlilik TEXT, isg TEXT, maliyet TEXT, ek TEXT,
  durum VARCHAR(40), puan DOUBLE NULL, puanlama TEXT, degerlendirme_notu TEXT,
  kayit_zamani VARCHAR(20), guncelleme_zamani VARCHAR(20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS kaizenler (
  no VARCHAR(32) PRIMARY KEY,
  form_no VARCHAR(20),
  baslangic VARCHAR(10), bitis VARCHAR(10), konu TEXT, bolum TEXT,
  lider TEXT, uyeler TEXT, sorumlular TEXT, kazanclar TEXT,
  onceki TEXT, sonraki TEXT, onceki_gorsel VARCHAR(255), sonraki_gorsel VARCHAR(255),
  durum VARCHAR(40), puan DOUBLE NULL, puanlama TEXT, degerlendirme_notu TEXT,
  kayit_zamani VARCHAR(20), guncelleme_zamani VARCHAR(20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS bolumler (
  id VARCHAR(16) PRIMARY KEY,
  ad TEXT NOT NULL,
  sorumlu TEXT,
  kisiler TEXT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS denetimler (
  id VARCHAR(16) PRIMARY KEY,
  bolum_id VARCHAR(16), tarih VARCHAR(10), tur_adi TEXT,
  baslangic VARCHAR(10), bitis VARCHAR(10), plan_gun VARCHAR(10), plan_saat VARCHAR(8),
  planlanan_denetmen TEXT, misafir_denetmen TEXT, denetmen TEXT,
  puan INT NULL, puanlar TEXT, bulgular TEXT, checked TEXT, uygunsuz TEXT,
  notu TEXT, aciklamalar TEXT, fotolar TEXT,
  durum VARCHAR(16), denetim_tarihi VARCHAR(10), kayit_zamani VARCHAR(20),
  INDEX ix_denetim_bolum (bolum_id),
  INDEX ix_denetim_tarih (tarih)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS aksiyonlar (
  id VARCHAR(16) PRIMARY KEY,
  denetim_id VARCHAR(16), tarih VARCHAR(10), tur_adi TEXT,
  bolum_id VARCHAR(16), bolum_ad TEXT, kriter_k VARCHAR(8), kriter_m TEXT,
  aksiyon TEXT, sorumlu TEXT, atanan_lider TEXT, termin VARCHAR(10),
  durum VARCHAR(10), olusturma_zamani VARCHAR(20), kapatma TEXT,
  INDEX ix_aksiyon_denetim (denetim_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS odul_islenen (
  tarih VARCHAR(10) PRIMARY KEY
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS odul_kayitlari (
  id INT AUTO_INCREMENT PRIMARY KEY,
  tarih VARCHAR(10), tur_adi TEXT, bolum_id VARCHAR(16), bolum_ad TEXT,
  sira INT, puan DOUBLE, kisiler TEXT, islenme_zamani VARCHAR(20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS odul_arsiv (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ad VARCHAR(191), puan DOUBLE, tarih VARCHAR(10), zaman VARCHAR(20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS silinen_kisiler (
  ad VARCHAR(191) PRIMARY KEY
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS denetmenler (
  id VARCHAR(16) PRIMARY KEY,
  ad TEXT, sifre TEXT, olusturma VARCHAR(20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS misafirler (
  id VARCHAR(16) PRIMARY KEY,
  ad TEXT, olusturma VARCHAR(20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS yoneticiler (
  id VARCHAR(16) PRIMARY KEY,
  ad TEXT, sifre TEXT, yetkiler TEXT, olusturma VARCHAR(20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS sayaclar (
  onek VARCHAR(32) PRIMARY KEY,
  sayac INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS islem_gunlugu (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  zaman VARCHAR(20), kim VARCHAR(191), rol VARCHAR(16),
  mesaj TEXT, yol VARCHAR(255), ip VARCHAR(64)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS silinen_kayitlar (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  tip VARCHAR(10), no VARCHAR(32), veri TEXT,
  silen VARCHAR(191), silme_zamani VARCHAR(20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS kontrol_kayitlari (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  bolum_id VARCHAR(16) NOT NULL, ay VARCHAR(7) NOT NULL, gun INT NOT NULL, madde VARCHAR(8) NOT NULL,
  durum VARCHAR(10), aciklama TEXT, isaretleyen VARCHAR(191), zaman VARCHAR(20),
  UNIQUE KEY uq_kontrol (bolum_id, ay, gun, madde),
  INDEX ix_kontrol_ay (ay)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS kontrol_onaylari (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  bolum_id VARCHAR(16) NOT NULL, ay VARCHAR(7) NOT NULL, tip VARCHAR(8) NOT NULL, sira INT NOT NULL,
  onaylayan VARCHAR(191), notu TEXT, zaman VARCHAR(20),
  UNIQUE KEY uq_kontrol_onay (bolum_id, ay, tip, sira)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS kaizen_oylamalari (
  id VARCHAR(32) PRIMARY KEY,
  kaizen_no VARCHAR(32) NOT NULL, durum VARCHAR(10) NOT NULL, acan VARCHAR(191), acilis VARCHAR(30), son_tarih VARCHAR(10),
  min_oy INT, bitiren VARCHAR(191), bitis_zamani VARCHAR(20), ortalama DECIMAL(5,1), KEY ix_oylama_kaizen (kaizen_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS kaizen_oylari (
  oylama_id VARCHAR(32) NOT NULL, oy_veren_id VARCHAR(32) NOT NULL, oy_veren_ad VARCHAR(191), puan INT NOT NULL,
  puanlama TEXT, notu TEXT, zaman VARCHAR(20), PRIMARY KEY (oylama_id, oy_veren_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS bes_formlari (
  id INT AUTO_INCREMENT PRIMARY KEY,
  form MEDIUMTEXT, kaydeden VARCHAR(191), zaman VARCHAR(20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;

CREATE TABLE IF NOT EXISTS isim_eslestirme (
  kaynak VARCHAR(191) PRIMARY KEY,
  hedef  VARCHAR(191) NOT NULL,
  olusturan VARCHAR(191), zaman VARCHAR(20)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_turkish_ci;
`;

// Kolon yoksa ekler (yalnızca EKLEME — mevcut satırlar ve kolonlar değişmez).
// MySQL 8'de sona kolon ekleme "instant" işlemdir; tablo yeniden yazılmaz.
async function kolonEkle(tablo, kolon, tanim) {
  const [c] = await pool.query(`SHOW COLUMNS FROM ${tablo} LIKE ?`, [kolon]);
  if (!c.length) await pool.query(`ALTER TABLE ${tablo} ADD COLUMN \`${kolon}\` ${tanim}`);
}

// Öneri + kaizen ortak değerlendirme kolonları (red gerekçesi, düzeltme ataması)
const _DEGERLENDIRME_KOLONLARI = [
  ["red_nedeni", "TEXT"],
  ["revize_notu", "TEXT"],
  ["revize_atanan_id", "VARCHAR(16)"],
  ["revize_atanan_ad", "VARCHAR(191)"],
  ["revize_isteyen", "VARCHAR(191)"],
  ["revize_zamani", "VARCHAR(20)"],
  ["revize_tamamlandi", "VARCHAR(20)"],
];
// Yalnız öneri: onaylanan öneriyi uygulayıp kaizene dönüştürme görevi
const _GOREV_KOLONLARI = [
  ["gorev_atanan_id", "VARCHAR(16)"],
  ["gorev_atanan_ad", "VARCHAR(191)"],
  ["gorev_termin", "VARCHAR(10)"],
  ["gorev_notu", "TEXT"],
  ["gorev_atayan", "VARCHAR(191)"],
  ["gorev_zamani", "VARCHAR(20)"],
  ["kaizen_no", "VARCHAR(32)"],
];

// Mevcut kurulumlara sonradan eklenen kolonlar: [tablo, kolon, tanım]. CREATE TABLE IF NOT EXISTS var olan
// tabloya kolon EKLEMEDİĞİ için şemaya eklenen her yeni kolon buraya da yazılmalıdır.
// Tek kaynak: init() bu listeyi uygular, scripts/gecis-kontrol.js canlıya yazmadan raporlar.
const EK_KOLONLAR = [
  ["denetimler", "bulgular", "TEXT AFTER puanlar"],
  // form_no: eski sürümde onaylanınca atanan form numarası. Ekim 2026'dan itibaren atanmıyor ve
  // gösterilmiyor; kolon ve mevcut değerler veriyi korumak için yerinde bırakıldı.
  ["oneriler", "form_no", "VARCHAR(20) AFTER `no`"],
  ["kaizenler", "form_no", "VARCHAR(20) AFTER `no`"],
  // Ekim 2026: red gerekçesi, düzeltme ataması, görev ataması, öneri↔kaizen bağı, denetim revizesi
  ...["oneriler", "kaizenler"].flatMap((t) => _DEGERLENDIRME_KOLONLARI.map(([k, tanim]) => [t, k, tanim])),
  ..._GOREV_KOLONLARI.map(([k, tanim]) => ["oneriler", k, tanim]),
  ["kaizenler", "kaynak_oneri_no", "VARCHAR(32)"],
  // İlk onay zamanı: kayda hangi puan kuralı sürümünün uygulanacağını belirler (eski kayıtlarda boş → kayıt tarihi)
  ["oneriler", "onay_zamani", "VARCHAR(20)"],
  ["kaizenler", "onay_zamani", "VARCHAR(20)"],
  ["denetimler", "revize_eden", "VARCHAR(191)"],
  ["denetimler", "revize_zamani", "VARCHAR(20)"],
  // Denetimin yapıldığı 5S formu sürümü (bes_formlari.id); boş = sitenin ilk formu
  ["denetimler", "form_id", "INT NULL"],
  // Kasım 2026: ortak bölüm listesi — bölüm 5S'e dahil mi (eski bölümler dahil kalır); öneride bölüm (açılır liste)
  ["bolumler", "bes_dahil", "TINYINT(1) NOT NULL DEFAULT 1"],
  ["oneriler", "bolum", "TEXT"],
  // Kaizen ekibinin görevleri (görev tanımları listesinden): lider + üyeler (uyeler ile aynı sırada JSON dizi)
  ["kaizenler", "lider_gorevi", "TEXT"],
  ["kaizenler", "uye_gorevleri", "TEXT"],
  // Onaylı öneri havuzu: 'beklemede' (neden + gözden geçirme tarihi) | 'uygulanamadi' (gerekçe) | NULL (normal akış)
  ["oneriler", "uygulama_durumu", "VARCHAR(20)"],
  ["oneriler", "bekleme_kategori", "VARCHAR(80)"],
  ["oneriler", "bekleme_nedeni", "TEXT"],
  ["oneriler", "bekleme_gozden", "VARCHAR(10)"],
  ["oneriler", "uygulanamadi_nedeni", "TEXT"],
  ["oneriler", "uygulama_isleyen", "VARCHAR(191)"],
  ["oneriler", "uygulama_zamani", "VARCHAR(20)"],
  // Kaizen maliyet hesabı (€): önceki ve sonraki durum maliyeti; fark = kazanç (+) / zarar (−). Eski kayıtlarda NULL.
  ["kaizenler", "onceki_maliyet", "DECIMAL(14,2) NULL"],
  ["kaizenler", "sonraki_maliyet", "DECIMAL(14,2) NULL"],
  // Kaizen mentoru (müdür): Mentor listesinden (misafirler tablosu) seçilir, ADIYLA saklanır; ekip üyesi değildir, puan almaz
  ["kaizenler", "mentor", "VARCHAR(120)"],
  // Doğrulanan (gerçekleşen) kazanç: onaylanıp puanlanan kaizende puanlama yetkilisi girer (POST /kaizen/dogrula)
  ["kaizenler", "dogrulanan_kazanc", "DECIMAL(14,2) NULL"],
  ["kaizenler", "dogrulama_notu", "TEXT"],
  ["kaizenler", "dogrulayan", "VARCHAR(191)"],
  ["kaizenler", "dogrulama_zamani", "VARCHAR(32)"],
  // Kazanç Takibi: tür ('parasal_degil' | NULL), sonraki kontrol tarihi (ISO), kalıcılık ('suruyor' | 'surmuyor' | NULL)
  ["kaizenler", "kazanc_turu", "VARCHAR(20)"],
  ["kaizenler", "kazanc_kontrol", "VARCHAR(10)"],
  ["kaizenler", "kalicilik", "VARCHAR(20)"],
  ["kaizenler", "kalicilik_zamani", "VARCHAR(32)"],
  // Giriş kullanıcı adı (kullanıcı adı + şifre). Boş hesaplara açılışta addan otomatik verilir (hesaplar.kullaniciAdlariniTamamla)
  ["denetmenler", "kullanici_adi", "VARCHAR(64)"],
  ["yoneticiler", "kullanici_adi", "VARCHAR(64)"],
];

// Şemanın tek tek CREATE TABLE IF NOT EXISTS komutları
function semaKomutlari() {
  return SEMA.split(";").map((s) => s.trim()).filter(Boolean);
}

// Şemayı kurar — uygulama açılışında bir kez çağrılır. Var olan tabloya/veriye dokunmaz:
// yalnızca eksik tablo oluşturur ve eksik kolon ekler (silme, yeniden adlandırma, tip değişikliği YOK).
async function init() {
  for (const ddl of semaKomutlari()) await pool.query(ddl);
  for (const [tablo, kolon, tanim] of EK_KOLONLAR) await kolonEkle(tablo, kolon, tanim);
}

// --- JSON kolon yardımcıları ---
function j(v, varsayilan) {
  if (v === null || v === undefined || v === "") return varsayilan;
  try { return JSON.parse(v); } catch { return varsayilan; }
}
function js(v) { return v === null || v === undefined ? null : JSON.stringify(v); }

// --- config ---
async function configGet(anahtar) {
  const r = await tek("SELECT deger FROM config WHERE anahtar = ?", [anahtar]);
  return r ? r.deger : null;
}
async function configSet(anahtar, deger) {
  await calistir(
    "INSERT INTO config(anahtar, deger) VALUES(?, ?) ON DUPLICATE KEY UPDATE deger = VALUES(deger)",
    [anahtar, deger]);
}

// --- satır -> nesne dönüşümleri ---
function oneriRow(r) {
  if (!r) return null;
  return { ...r, tip: "oneri", puanlama: j(r.puanlama, null) };
}
function kaizenRow(r) {
  if (!r) return null;
  // DECIMAL sürücüden metin gelir → sayı (yoksa / boşsa null)
  const para = (v) => (v === null || v === undefined || v === "" || Number.isNaN(Number(v)) ? null : Number(v));
  return { ...r, tip: "kaizen", uyeler: j(r.uyeler, []), uye_gorevleri: j(r.uye_gorevleri, []),
    onceki_maliyet: para(r.onceki_maliyet), sonraki_maliyet: para(r.sonraki_maliyet), dogrulanan_kazanc: para(r.dogrulanan_kazanc),
    kazanclar: j(r.kazanclar, []), puanlama: j(r.puanlama, null) };
}
function bolumRow(r) {
  if (!r) return null;
  // bes_dahil kolonu yoksa (eski şema, ör. geçiş öncesi okuma) bölüm 5S'e dahil sayılır
  return { ...r, kisiler: j(r.kisiler, []), bes_dahil: r.bes_dahil === undefined || r.bes_dahil === null || Number(r.bes_dahil) === 1 };
}
function denetimRow(r) {
  if (!r) return null;
  return { ...r, puanlar: j(r.puanlar, null), bulgular: j(r.bulgular, {}),
    checked: j(r.checked, []), uygunsuz: j(r.uygunsuz, []),
    aciklamalar: j(r.aciklamalar, {}), fotolar: j(r.fotolar, {}), not: r.notu };
}
function aksiyonRow(r) {
  if (!r) return null;
  return { ...r, kapatma: j(r.kapatma, null) };
}
function odulKayitRow(r) {
  if (!r) return null;
  return { ...r, kisiler: j(r.kisiler, []) };
}
function yoneticiRow(r) {
  if (!r) return null;
  return { ...r, yetkiler: j(r.yetkiler, []) };
}

// Otomatik yedek: tüm tabloları (JSON) + görsel klasörlerini tek ZIP'e döker (son 15).
// Klasör YALIN_YEDEK_DIR / config "yedek_dir" ile farklı bir diske yönlendirilebilir;
// görseller "yedek_gorseller": false ile kapsam dışı bırakılabilir.
// Not: tam sunucu yedeği için mysqldump tercih edilir; bu, uygulama içi güvence katmanıdır.
const _YEDEK_TABLOLAR = ["config", "oneriler", "kaizenler", "bolumler", "denetimler",
  "aksiyonlar", "odul_islenen", "odul_kayitlari", "odul_arsiv", "silinen_kisiler",
  "denetmenler", "misafirler", "yoneticiler", "sayaclar", "islem_gunlugu",
  "silinen_kayitlar", "isim_eslestirme", "kontrol_kayitlari", "kontrol_onaylari", "bes_formlari",
  "kaizen_oylamalari", "kaizen_oylari"];
const _YEDEK_GORSEL_DIRLER = [
  ["kaizen_gorseller", S.KAIZEN_IMG_DIR],
  ["bes_s_gorseller", S.BESS_FOTO_DIR],
  ["aksiyon_gorseller", S.BESS_AKSIYON_FOTO_DIR],
];

async function yedekle(tut = 15) {
  try {
    const site = S.siteKonfig();
    fs.mkdirSync(site.yedekDir, { recursive: true });
    const dump = {};
    for (const t of _YEDEK_TABLOLAR) dump[t] = await sorgu(`SELECT * FROM ${t}`);
    const d = S.nowTr();
    const p = (n) => String(n).padStart(2, "0");
    const ad = `yedek_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.zip`;
    const tamYol = path.join(site.yedekDir, ad);

    await new Promise((resolve, reject) => {
      const cikti = fs.createWriteStream(tamYol);
      const arch = archiver("zip", { zlib: { level: 6 } });
      cikti.on("close", resolve);
      arch.on("error", reject);
      arch.pipe(cikti);
      arch.append(JSON.stringify(dump), { name: "veritabani.json" });
      if (site.yedekGorseller) {
        for (const [klasorAdi, dir] of _YEDEK_GORSEL_DIRLER) {
          if (fs.existsSync(dir)) arch.directory(dir, `gorseller/${klasorAdi}`);
        }
      }
      arch.finalize();
    });

    const eskiler = fs.readdirSync(site.yedekDir)
      .filter((f) => f.startsWith("yedek_") && (f.endsWith(".zip") || f.endsWith(".json.gz"))).sort();
    for (const e of eskiler.slice(0, Math.max(0, eskiler.length - tut))) {
      try { fs.unlinkSync(path.join(site.yedekDir, e)); } catch {}
    }
    return ad;
  } catch (e) {
    console.error("Yedekleme hatası:", e.message);
    return null;
  }
}

function baslatYedekleme(saat = 6) {
  yedekle();
  setInterval(yedekle, saat * 3600 * 1000).unref();
}

module.exports = {
  pool, sorgu, tek, calistir, transaction, init, j, js, configGet, configSet,
  oneriRow, kaizenRow, bolumRow, denetimRow, aksiyonRow, odulKayitRow, yoneticiRow,
  yedekle, baslatYedekleme, baglantiAyarlari, semaKomutlari, EK_KOLONLAR,
};
