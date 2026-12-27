// Puan ve ödül ayarları: config tablosunda saklanır (ana yönetici değiştirir).
//  - "puan_kurallari": öneri/kaizen kural SÜRÜMLERİ (JSON dizi, geçerlilik tarihli)
//  - "odul_ayarlari" : ödül eşiği + 5S tur ödülleri (JSON, hemen geçerli)
//  - "degerlendirme_rehberi": "kapali" ise detaydaki değerlendirme rehberi gizlenir (yoksa/başka değer = açık)
// Kuralların anlamı ve hesap: src/puanKurallari.js (saf).
const S = require("../sabitler");
const PK = require("../puanKurallari");
const { configGet, configSet, tek, j } = require("../db");

async function puanKurallari() {
  return PK.kurallariTamamla(j(await configGet("puan_kurallari"), []));
}
async function odulAyarlari() {
  return PK.odulTamamla(j(await configGet("odul_ayarlari"), {}));
}
// Bugün geçerli kural (ekran metinleri, onaylanmamış kayıtlar)
async function guncelKural() {
  return PK.kuralSec(await puanKurallari(), S.bugunIso());
}

// Kayıt → ona uygulanacak kural sürümü (ayarlar bir kez okunur; döngülerde tekrar sorgu atılmaz)
async function kuralCozucu() {
  const surumler = await puanKurallari();
  const bugun = S.bugunIso();
  return (r) => PK.kuralSec(surumler, PK.kuralTarihi(r, bugun));
}

// Yeni kural sürümü kaydeder. geriyeDonuk=true → kural TÜM kayıtlara uygulanır (geçmiş sürümler silinir);
// aksi hâlde bugünden itibaren onaylanan kayıtlara. Önizleme aynı hesabı PK.yeniSurumler ile yapar.
async function puanKuralKaydet(kural, { geriyeDonuk, kim }) {
  const surumler = PK.yeniSurumler(await puanKurallari(), kural,
    { geriyeDonuk, bugun: S.bugunIso(), kaydeden: kim || "", zaman: S.zamanTr() });
  await configSet("puan_kurallari", JSON.stringify(surumler));
  return surumler;
}
// Öneriler SABİT PUANLIDIR (kullanıcı kararı, 27 Aralık 2026). Puan kuralı hiç kaydedilmemişse açılışta bir kez yazılır:
// onaylanmış önerisi olan (eski) kurulumda bugünden itibaren — eski önerilerin puanı değişmez —, yeni kurulumda baştan.
// Ana yönetici kural kaydetmişse dokunulmaz. Dönen: yazıldıysa geçerlilik tarihi, yoksa null.
async function oneriSabitBaslat() {
  if ((await configGet("puan_kurallari")) !== null) return null;
  const eski = await tek("SELECT 1 AS v FROM oneriler WHERE durum = 'Onaylandı' LIMIT 1");
  const surumler = await puanKuralKaydet({ ...PK.VARSAYILAN_KURAL, oneri_mod: "sabit" }, { geriyeDonuk: !eski, kim: "Sistem (öneri sabit puan)" });
  return surumler[surumler.length - 1].gecerlilik;
}
// Bir sürümü kaldırır (ilk/temel sürüm kaldırılamaz) — o dönemin kayıtlarına bir önceki sürüm uygulanır
async function puanKuralSil(gecerlilik) {
  const surumler = await puanKurallari();
  if (gecerlilik === surumler[0].gecerlilik) return false;
  const kalan = surumler.filter((s) => s.gecerlilik !== gecerlilik);
  if (kalan.length === surumler.length) return false;
  await configSet("puan_kurallari", JSON.stringify(kalan));
  return true;
}
// Değerlendirme rehberi (öneri / kaizen detayının sağ paneli) açık mı — varsayılan açık. Karar kutusu her durumda çalışır.
async function rehberAcik() {
  return (await configGet("degerlendirme_rehberi")) !== "kapali";
}
async function rehberAyarla(acik) {
  await configSet("degerlendirme_rehberi", acik ? "acik" : "kapali");
}
async function odulAyarKaydet(odul) {
  await configSet("odul_ayarlari", JSON.stringify(PK.odulTamamla(odul)));
}

module.exports = {
  puanKurallari, odulAyarlari, guncelKural, kuralCozucu, puanKuralKaydet, puanKuralSil, odulAyarKaydet, oneriSabitBaslat,
  rehberAcik, rehberAyarla,
};
