// İsim yardımcıları (saf, bağımlılıksız): ad/soyad birleştirme, Türkçe büyük-küçük harf
// düzeltme ve puan listesinde aynı kişiyi tanımak için karşılaştırma anahtarı.

// "aYşE nUR" -> "Ayşe Nur" (Türkçe kurallarla: i→İ, ı→I). Tire ile ayrılan adlar da düzeltilir.
function kelimeDuzelt(w) {
  return w.split("-").map((p) => (p
    ? p.charAt(0).toLocaleUpperCase("tr") + p.slice(1).toLocaleLowerCase("tr")
    : p)).join("-");
}

// Boşlukları sadeleştirir ve her kelimeyi baş harfi büyük yazar.
function adDuzelt(s) {
  return String(s || "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean)
    .map(kelimeDuzelt).join(" ");
}

// Ayrı kutulardan gelen ad + soyad -> "Ad Soyad"
function adSoyad(ad, soyad) {
  return [adDuzelt(ad), adDuzelt(soyad)].filter(Boolean).join(" ");
}

// Tek parça kayıtlı ismi düzenleme formu için böler: son kelime soyad, kalanı ad.
function adBol(tam) {
  const k = adDuzelt(tam).split(" ").filter(Boolean);
  if (k.length < 2) return { ad: k.join(" "), soyad: "" };
  return { ad: k.slice(0, -1).join(" "), soyad: k[k.length - 1] };
}

// Karşılaştırma anahtarı: büyük/küçük harf, fazla boşluk, noktalama ve Türkçe karakter
// farklarını yok sayar ("ALİ  YILMAZ", "ali yilmaz", "Ali Yılmaz." -> "ali yilmaz").
// Kayıtlardaki isimler DEĞİŞMEZ; anahtar yalnızca gruplama/eşleştirme içindir.
const _KATLA = { "ç": "c", "ğ": "g", "ı": "i", "ö": "o", "ş": "s", "ü": "u", "â": "a", "î": "i", "û": "u" };
function isimAnahtar(s) {
  return String(s || "").toLocaleLowerCase("tr")
    .replace(/[çğıöşüâîû]/g, (c) => _KATLA[c])
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

function isimEsit(a, b) {
  const ka = isimAnahtar(a);
  return Boolean(ka) && ka === isimAnahtar(b);
}

// 'Ali / Veli' -> ['Ali', 'Veli'] — ayraç: / , ;
function isimListesi(s) {
  return String(s || "").replace(/[,;]/g, "/").split("/").map((x) => x.trim()).filter(Boolean);
}

// "Ali Yılmaz / Veli Kaya" listesinde ad var mı (anahtarla karşılaştırır)
function isimIcerir(liste, ad) {
  return isimListesi(liste).some((x) => isimEsit(x, ad));
}

// Türkçe karakter içeren yazımı tercih etmek için (görünen ad seçiminde)
function turkceKarakterSayisi(s) {
  return (String(s || "").match(/[çğıöşüÇĞİÖŞÜ]/g) || []).length;
}

// İki anahtar arasındaki düzenleme uzaklığı (yazım hatası önerileri için). Yan yana iki harfin
// yer değiştirmesi ("Tset" / "Test") tek hata sayılır (Damerau-Levenshtein, OSA).
function uzaklik(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...new Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const maliyet = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + maliyet);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[m][n];
}

// Addan giriş kullanıcı adı önerisi: "Ali Yılmaz" → "ali.yilmaz" (Türkçe harfler sadeleşir, harf/rakam dışı → nokta)
const _TR_SADE = { ç: "c", ğ: "g", ı: "i", i: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };
function kullaniciAdiYap(ad) {
  const s = String(ad || "").toLocaleLowerCase("tr").replace(/[çğıiöşüâîû]/g, (h) => _TR_SADE[h] || h)
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, ".").replace(/^\.+|\.+$/g, "").slice(0, 32).replace(/\.+$/, "");
  return s || "kullanici";
}
// Biçim: 3–32 karakter; küçük harf, rakam, nokta, tire, alt çizgi; harf/rakamla başlar
const KULLANICI_ADI_RE = /^[a-z0-9][a-z0-9._-]{2,31}$/;
// Addan, verilen kümede olmayan kullanıcı adı (ali.yilmaz, ali.yilmaz2, …) — saf; küme küçük harf anahtar içerir
function kullaniciAdiSec(ad, kullanilan) {
  let kok = kullaniciAdiYap(ad).slice(0, 28).replace(/[._-]+$/, "");
  if (kok.length < 3) kok = (kok ? kok + "." : "") + "kullanici";
  let aday = kok;
  for (let n = 2; kullanilan.has(aday); n++) aday = `${kok}${n}`;
  return aday;
}

// Girişte/karşılaştırmada kullanıcı adı anahtarı: büyük/küçük harf ve Türkçe harf farkı yok
// ("Ali.Yılmaz", "ALI.YILMAZ", "ali.yilmaz" aynı). Telefon klavyesinin ilk harfi büyütmesi sorun olmaz.
function kullaniciAdiAnahtar(k) {
  return String(k || "").trim().replace(/[İI]/g, "i").toLowerCase().replace(/[çğıöşüâîû]/g, (h) => _TR_SADE[h] || h);
}

// --- Formdaki ad / soyad kutusu: anlamlılık denetimi (öneri ve kaizen formları) ---
// Amaç "a", "asdf", "xxx", "123" gibi gelişigüzel girişleri durdurmak; gerçek Türkçe ve yabancı adları (Ay, Su, Ok, Er,
// O'Neil, Jean-Pierre, Schmidt) engellememek. Sonuç: "" (geçerli ya da boş) | "kisa" | "karakter" | "anlamsiz".
// Kurallar (her kelimede): en az 2 harf (kutu toplamı) · yalnız harf, boşluk, kesme, tire, nokta · en az bir sesli harf
// (y yabancı adlar için sesli sayılır) · aynı harf 3 kez üst üste yok · 1–3 harflik parça 3 kez tekrar yok (lalala) ·
// 5+ sessiz harf üst üste yok · klavye dizisi yok (asdf, qwer, zxcv; ters de) · yer tutucu sözcük yok (isim, yok, deneme…).
const ISIM_KARAKTER_RE = /^\p{L}[\p{L} '’.\-]*$/u;
const SESLILER = "aeıioöuüâîûéèêëáàäåíìïóòôúùyœæ";
const SESSIZ_DIZI_RE = new RegExp(`[^${SESLILER}]{5,}`);
const SESLI_RE = new RegExp(`[${SESLILER}]`);
const KLAVYE_DIZILERI = (() => {
  const set = new Set();
  for (const sira of ["qwertyuıopğü", "asdfghjklşi", "zxcvbnmöç"]) {
    for (let i = 0; i + 4 <= sira.length; i++) {
      const d = sira.slice(i, i + 4);
      set.add(d);
      set.add([...d].reverse().join(""));
    }
  }
  return [...set];
})();
const YER_TUTUCU = new Set(["deneme", "asd", "asdf", "qwe", "xxx", "abc", "abcd", "xyz", "isim", "ad", "adı", "soyad",
  "soyadı", "anonim", "yok", "bilinmiyor", "isimsiz", "null", "undefined"]);

function isimHatasi(deger) {
  const s = String(deger || "").replace(/\s+/g, " ").trim();
  if (!s) return "";
  if (!ISIM_KARAKTER_RE.test(s) || /\.(?=\p{L})/u.test(s)) return "karakter"; // nokta yalnız kısaltma sonunda (M.)
  if (s.replace(/[^\p{L}]/gu, "").length < 2) return "kisa";
  for (const parca of s.toLocaleLowerCase("tr").split(/[ \-]+/)) {
    const k = parca.replace(/[^\p{L}]/gu, "");
    if (!k) continue;
    if (YER_TUTUCU.has(k)) return "anlamsiz";
    if (k.length >= 2 && !SESLI_RE.test(k)) return "anlamsiz";
    if (/(.)\1\1/u.test(k) || /(.{1,3})\1\1/u.test(k)) return "anlamsiz";
    if (SESSIZ_DIZI_RE.test(k)) return "anlamsiz";
    if (KLAVYE_DIZILERI.some((d) => k.includes(d))) return "anlamsiz";
  }
  return "";
}

// Kişinin ad ve soyadını denetler; ilk hatayı okunur cümle olarak döner ("" = sorun yok).
// kim: "Öneri sahibinin", "Kaizen liderinin", "1. üyenin" gibi tamlayan.
function kisiHatasi(kisi, kim) {
  for (const [deger, ne] of [[kisi && kisi.ad, "adı"], [kisi && kisi.soyad, "soyadı"]]) {
    const h = isimHatasi(deger);
    if (h === "kisa") return `${kim} ${ne} en az 2 harf olmalı.`;
    if (h === "karakter") return `${kim} ${ne} yalnız harflerden oluşmalı (rakam ve işaret kullanılamaz).`;
    if (h === "anlamsiz") return `${kim} ${ne} gerçek bir isim gibi görünmüyor; lütfen doğru yazın.`;
  }
  return "";
}

module.exports = {
  adDuzelt, adSoyad, adBol, isimAnahtar, isimEsit, isimListesi, isimIcerir,
  turkceKarakterSayisi, uzaklik, kullaniciAdiYap, KULLANICI_ADI_RE, kullaniciAdiAnahtar, kullaniciAdiSec,
  isimHatasi, kisiHatasi,
};
