// Çekirdek iş mantığının TEK giriş noktası (cephe). İş kuralları alan modüllerindedir (src/servis/*);
// rotalar, Excel üretimi ve scriptler `const C = require("./cekirdek")` ile hepsine buradan ulaşır.
// Express'ten bağımsızdır: oturum/yetki bilgisi parametre olarak alınır. Tüm veri erişimi asenkrondur.
//
// Modüller ve bağımlılık katmanları (bir modül yalnızca ALTTAKİ katmanlara dayanır — döngüsel bağımlılık yok):
//   0  guvenlik      şifre hash/doğrulama, ana yönetici şifresi, oturum imza anahtarı
//      yardimci      numara/kimlik üretimi, tarih-puan biçimi, güvenli dosya yolu, görsel işleme, logo
//      gunluk        işlem günlüğü
//      ayarlar       puan kuralı sürümleri + ödül ayarları (config; hesap kuralları src/puanKurallari.js)
//      gorevTanimlari görev tanımları listesi (öneri/kaizen açılır listesi; config), seçim doğrulama
//      kazanc        Yönetim › Özet: beyan edilen / doğrulanan kaizen kazancı (saf hesap)
//   1  kayitlar      öneri/kaizen okuma-yazma, liste filtresi + sayfalama, düzenleme izni, kaizen görseli
//      bolumler      ortak bölüm listesi (öneri/kaizen açılır listesi + 5S'e dahil bayrağı), seçim doğrulama
//      besForm       5S denetim formu sürümleri (siteden değiştirilen sorular; denetim kendi sürümünü taşır)
//   2  bes           5S denetim/tur/ödül defteri/trend, denetim fotoğrafları, bölüm silme
//      hesaplar      denetmen + misafir + ek yönetici hesapları, oturum yetkileri, şifre çakışması
//      kontrolFormu  5S periyodik kontrol formu (işaret + imza + aylık özet)
//   3  isimler       isim birleştirme (otomatik anahtar + elle eşleştirme)
//      aksiyon       5S aksiyonları (kapatma izni, gruplu liste, denetimden senkron, fotoğraf)
//      oylama        kaizen oylaması (isteğe bağlı, ayar kapalı başlar): açma, gizli oy, ortalama → puan
//   4  puan          kişi puan durumu
//      gorevler      düzeltme/görev atamaları, Görevlerim, menü rozeti
//      panel         panel istatistikleri + 12 ay trendi
//   5  yonetimOzet   Yönetim › Özet: yetkiye göre bekleyen işler + 5S durumu
const MODULLER = [
  "guvenlik", "yardimci", "gunluk", "ayarlar", "gorevTanimlari", "kazanc",
  "kayitlar", "bolumler", "besForm",
  "bes", "hesaplar", "kontrolFormu",
  "isimler", "aksiyon", "oylama",
  "puan", "gorevler", "panel",
  "yonetimOzet",
];

const cephe = {};
for (const ad of MODULLER) {
  for (const [isim, deger] of Object.entries(require(`./servis/${ad}`))) {
    // Aynı adın iki modülde tanımlanması sessizce ezilmesin
    if (isim in cephe) throw new Error(`cekirdek: '${isim}' birden fazla modülde tanımlı (${ad})`);
    cephe[isim] = deger;
  }
}

module.exports = cephe;
