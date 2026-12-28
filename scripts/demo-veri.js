// Demo (tasarım önizleme) için örnek veri. YALNIZCA boş veritabanına yazar — içinde bölüm
// kaydı olan bir veritabanına dokunmaz. Render demo kabında demo-baslat.sh tarafından çağrılır.
// Elle: YALIN_DB_DATABASE=yalin_demo node scripts/demo-veri.js
const db = require("../src/db");
const C = require("../src/cekirdek");
const P = require("../src/puanlama");
const K = require("../src/kontrol");
const S = require("../src/sabitler");
const path = require("path");
const sharp = require("sharp");
const { calistir, tek, js } = db;

// Tekrarlanabilir "rastgele" (her açılışta aynı demo)
let tohum = 20261005;
function rnd() { tohum = (tohum * 1103515245 + 12345) % 2147483648; return tohum / 2147483648; }
const sec = (dizi) => dizi[Math.floor(rnd() * dizi.length)];
const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function gunOnce(n) { const d = S.nowTr(); d.setDate(d.getDate() - n); return d; }
function ayBasi(ayOnce) { const d = S.nowTr(); return new Date(d.getFullYear(), d.getMonth() - ayOnce, 1); }
const zaman = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(8 + Math.floor(rnd() * 9))}:${pad(Math.floor(rnd() * 60))}`;

const BOLUMLER = [
  ["Lazer Kesim", "Mehmet Kaya", ["Serkan Aksoy", "Burak Yıldız", "Oğuz Tekin"]],
  ["Abkant Pres", "Ali Yılmaz / Hasan Demir", ["Kemal Uçar", "Tolga Erdem", "Sinan Polat", "Cem Aydın"]],
  ["Toz Boya", "Ayşe Çelik", ["Gökhan Kurt", "Selin Koç", "Volkan Taş"]],
  ["Montaj Hattı 1", "Murat Şahin", ["Deniz Acar", "Eren Bulut", "Yusuf Kılıç", "Onur Çakır"]],
  ["Köpük Enjeksiyon", "Emre Arslan", ["Barış Güneş", "Tuncay Er"]],
  ["Kapı Üretim", "Fatma Öztürk", ["Esra Doğan", "Hakan Yurt", "Kaan Uysal"]],
];
// Yukarıdaki 6 bölüm elle yazıldı (demo hesaplarının bölümleri); fabrika dolu görünsün diye geri kalanı üretilir → 28 bölüm
const EK_BOLUMLER = ["Punch Pres", "Kaynak", "Taşlama", "Boru Büküm", "Bakır Boru Hazırlık", "Termoform", "Raf Üretim", "Cam Montaj",
  "Kompresör Grubu", "Elektrik Pano", "Kablo Hazırlık", "Montaj Hattı 2", "Montaj Hattı 3", "Gaz Şarj", "Test ve Kalite", "Paketleme",
  "Sevkiyat", "Hammadde Deposu", "Yarı Mamul Deposu", "Bakım Atölyesi", "Kalıphane", "Medikal Dolap Montaj"];
const ADLAR = ["Ahmet", "Mustafa", "Hüseyin", "İbrahim", "Osman", "Ramazan", "Halil", "Süleyman", "Kadir", "Fatih", "Serdar", "Uğur",
  "Erkan", "Levent", "Cengiz", "Adem", "Bülent", "Elif", "Zehra", "Derya", "Sevgi", "Gülay", "Pınar", "Nuray", "Melek", "Tuğba"];
const SOYADLAR = ["Yalçın", "Aslan", "Korkmaz", "Özkan", "Şimşek", "Karaca", "Bozkurt", "Aktaş", "Tunç", "Sezer", "Duman", "Keskin",
  "Avcı", "Turan", "Güler", "Bayram", "Işık", "Yavuz", "Kara", "Ateş", "Toprak", "Ergin", "Balcı"];
{
  let n = 0;
  const kisi = () => { const ad = `${ADLAR[n % ADLAR.length]} ${SOYADLAR[(n * 7 + Math.floor(n / ADLAR.length)) % SOYADLAR.length]}`; n++; return ad; };
  for (const [i, ad] of EK_BOLUMLER.entries()) BOLUMLER.push([ad, kisi(), Array.from({ length: 3 + (i % 4) }, kisi)]);
}
// Her bölüme uyarlanabilen konular: [konu, sorun, çözüm] — listede "<Bölüm>: konu" olarak görünür
const ONERI_KALIPLARI = [
  ["takım panosu gölgelendirmesi", "El aletleri aranırken günde ortalama 15 dk kaybediliyor.", "Gölgelendirilmiş takım panosu ve isimli yerler."],
  ["zemin yürüyüş yolu çizgileri", "Yaya yolu ile forklift yolu belli değil.", "Sarı yürüyüş çizgisi ve yön okları."],
  ["LED aydınlatma ile gözle kontrol", "Loş alanda yüzey hataları kaçıyor.", "Kontrol noktasına 1000 lüks LED armatür."],
  ["hurda kasalarının renkle ayrılması", "Paslanmaz, galvaniz ve alüminyum karışıyor.", "Malzemeye göre renkli kasa ve etiket."],
  ["vardiya devir formu", "Arıza ve eksikler sonraki vardiyaya sözlü aktarılıyor.", "Tek sayfalık vardiya devir formu."],
  ["ayarlanabilir çalışma masası", "Operatör gün boyu eğilerek çalışıyor, bel ağrısı şikâyeti var.", "Yüksekliği ayarlanan masa."],
  ["yedek parça minimum stok etiketi", "Sık değişen parçalar bitince fark ediliyor.", "Raflara en az / en çok stok etiketi."],
  ["basınçlı hava tabancası askısı", "Hortumlar yerde, takılma riski var.", "Tavandan yaylı hortum askısı."],
  ["ilk parça onay kartı", "Yanlış ölçüyle seri üretime başlanabiliyor.", "Her iş başında imzalı ilk parça kartı."],
  ["malzeme arabası freni", "Araba eğimli zeminde kayıyor.", "Ayakla basılan tekerlek freni."],
  ["iş talimatlarının resimli hale getirilmesi", "Yeni personel yazılı talimatı anlamakta zorlanıyor.", "Fotoğraflı tek sayfa talimat."],
  ["koruyucu eldiven dağıtım noktası", "Eldivenler eskimeden değiştiriliyor, tüketim fazla.", "Kayıtlı dağıtım noktası ve değişim ölçütü."],
  ["parça taşıma kasasına ara bölme", "Parçalar birbirine sürtünüp çiziliyor.", "Kasaya oluklu plastik ara bölme."],
  ["çay molası öncesi makine kapatma listesi", "Molada makineler boşta çalışıyor.", "Kapatma sırası etiketi, enerji tasarrufu."],
  ["barkod okuyucu sabitleme aparatı", "Okuyucu her seferinde aranıyor.", "Masaya manyetik tutucu."],
  ["temizlik malzemesi istasyonu", "Fırça ve faraş bulunamadığı için temizlik aksıyor.", "Duvara asılı 5S temizlik istasyonu."],
];
const KAIZEN_KALIPLARI = [
  ["malzeme akışının yeniden düzenlenmesi", "Parça iki kez taşınıyor, yürüme mesafesi 48 m.", "Raf hattın yanına alındı, yürüme 12 m."],
  ["tezgâh hazırlık süresinin kısaltılması", "Hazırlık 35 dk sürüyor.", "Ön hazırlık arabası ile 14 dk."],
  ["hatalı parça oranının düşürülmesi", "Aylık hatalı parça oranı %3,8.", "Mastar ve ilk parça onayı ile %1,1."],
  ["fire azaltma çalışması", "Malzeme firesi %11.", "Kesim planı değişti, fire %6."],
  ["çevrim süresi iyileştirmesi", "Çevrim süresi 95 sn, hat bekliyor.", "İş elemanları bölündü, 68 sn."],
  ["duruş sürelerinin azaltılması", "Haftada 6 saat plansız duruş.", "Otonom bakım listesi ile 2 saat."],
  ["ara stok alanının küçültülmesi", "4 günlük ara stok alanı kaplıyor.", "Kanban ile 1,5 güne indi, 30 m² boşaldı."],
  ["ergonomik kaldırma aparatı", "25 kg parça elle kaldırılıyor.", "Balanslı kaldırıcı ile elle kaldırma bitti."],
  ["sarf malzeme tüketiminin düşürülmesi", "Aylık sarf tüketimi hedefin %40 üzerinde.", "Kayıtlı dağıtım ile hedefin altına indi."],
];

// Görev tanımları (öneri ve kaizen formlarındaki açılır liste)
const GOREVLER = ["Üretim Operatörü", "Ekip Lideri", "Usta", "Kalite Kontrol Uzmanı", "Bakım Teknisyeni",
  "Forklift Operatörü", "Depo Sorumlusu", "Mühendis"];
const DENETMENLER = [["Ali Yılmaz", "ali1234"], ["Mehmet Kaya", "mehmet1234"], ["Ayşe Çelik", "ayse1234"], ["Murat Şahin", "murat1234"]];
const GUNLUK = []; // işlem günlüğü örnekleri: [tarih, kim, rol, mesaj, yol]

const ONERILER = [
  ["Abkant kalıp değişiminde hızlı bağlama aparatı", "Kalıp sökme-takma 25 dk sürüyor, cıvatalı bağlantı yavaş.", "Hidrolik hızlı bağlama aparatı ile setup 8 dk'ya iner."],
  ["Lazer fire saclarından küçük braket kesimi", "Fire saclar hurdaya gidiyor.", "Fire sac üzerinde küçük braketler nest edilip kesilebilir."],
  ["Toz boya askı tellerinin yeniden kullanımı", "Her vardiya yeni askı teli kullanılıyor.", "Fırında temizlenen teller yeniden kullanılabilir."],
  ["Montajda tork tabancası askı tutucusu", "Tabanca tezgâhta düşüp hasar görüyor.", "Balanslı askı tutucu takılması."],
  ["Köpük kalıbı ön ısıtma süresinin kısaltılması", "Vardiya başı ön ısıtma 40 dk.", "Isıtıcı zamanlayıcıyla vardiya öncesi otomatik başlasın."],
  ["Forklift yolu kör köşeye konveks ayna", "Depo çıkışında forklift-yaya ramak kala yaşandı.", "Kör köşeye konveks ayna ve yer işareti."],
  ["Kapı contası kesim şablonu", "Conta boyları göz kararı kesiliyor, fire fazla.", "Ölçü işaretli kesim şablonu."],
  ["Kablo demeti hazırlık rafı", "Kablolar hat kenarında dağınık duruyor.", "Model bazlı etiketli kablo rafı."],
  ["Boyahane ön işlem banyosu iletkenlik takibi", "Banyo kimyasalı kontrol edilmiyor, yapışma hatası oluyor.", "Günlük iletkenlik ölçüm formu ve limit etiketi."],
  ["Paketleme bandı makinesi için ayak pedalı", "Operatör iki elini kullanamıyor.", "Ayak pedalı ile bant kesimi."],
  ["Punch makinesi talaş toplama kabı", "Talaş zemine dökülüyor, kayma riski.", "Makine altına eğimli toplama kabı."],
  ["Montaj hattı malzeme besleme kanban kartı", "Hat sık sık malzeme bekliyor.", "İki kutulu kanban sistemi."],
  ["Kompresör hava kaçağı etiketleme", "Hatta hava kaçakları uzun süre giderilmiyor.", "Kaçak tespit etiketi ve haftalık tur."],
  ["Kapı menteşe deliği delme mastarı", "Menteşe delikleri kaçık çıkıyor.", "Sabit pimli delme mastarı (poka-yoke)."],
  ["Lazer nozul değişim süresinin kısaltılması", "Nozul değişimi için anahtar aranıyor.", "Makine yanına gölgelendirilmiş takım panosu."],
  ["Toz boya tabancası temizlik istasyonu", "Renk geçişinde temizlik uzun sürüyor.", "Hazır temizlik istasyonu ve standart sıra."],
  ["Köpük kimyasal varil kapakları", "Açık variller nem alıyor.", "Kilitli kapak ve kullanım etiketi."],
  ["Montaj hattı vida sayma terazisi", "Eksik vida montajı müşteriye gidiyor.", "Kit terazisi ile vida sayısı kontrolü."],
  ["Forklift şarj alanı düzenlemesi", "Şarj alanında kablo dağınıklığı.", "Kablo makarası ve zemin işaretlemesi."],
  ["Abkant arka dayama ölçü tablosu", "Her işte arka dayama deneme ile ayarlanıyor.", "Parça bazlı ölçü tablosu makineye asılsın."],
  ["Kapı üretim yapıştırıcı dozaj pompası", "Yapıştırıcı elle sürülüyor, fazla tüketim.", "Dozaj pompası ile sabit miktar."],
  ["Lazer sac yükleme vakum kaldırıcı", "İki kişi sac taşıyor, ergonomi riski.", "Vakumlu kaldırıcı."],
];
const RED_NEDENLERI = [
  "Benzer çözüm 2025'te denendi, kalite sorunu çıktı.",
  "Yatırım maliyeti kazancın çok üzerinde.",
  "İSG açısından uygun değil — elle müdahale riskini artırıyor.",
  "Mevcut durum ölçülmemiş, beklenen fayda belirsiz.",
  "Aynı öneri daha önce onaylandı.",
];
const KAIZENLER = [
  ["Abkant setup süresinin SMED ile kısaltılması", "Abkant Pres", "Setup 25 dk, kalıplar dağınık.", "Hızlı bağlama + kalıp arabası: setup 9 dk."],
  ["Montaj hattı vida kitleme", "Montaj Hattı 1", "Vidalar kutudan sayılmadan alınıyor.", "Model bazlı vida kitleri: eksik vida sıfırlandı."],
  ["Toz boya fırın askı düzeni", "Toz Boya", "Askılar rastgele diziliyor, fırın boş kalıyor.", "Askı şablonu ile fırın doluluğu %70 → %88."],
  ["Lazer fire nest optimizasyonu", "Lazer Kesim", "Fire oranı %14.", "Nest kuralları ile fire %9."],
  ["Kapı conta kesim aparatı", "Kapı Üretim", "Conta fire %8.", "Şablonlu kesim, fire %2."],
];

// Listeyi hedef sayıya tamamlar: her satır farklı bölüm + kalıp çifti
function doldur(ozel, kaliplar, hedef, kur) {
  const uretilen = Array.from({ length: hedef - ozel.length }, (_, i) => {
    const k = kaliplar[(i * 5 + Math.floor(i / kaliplar.length)) % kaliplar.length];
    return kur(BOLUMLER[(i * 11 + Math.floor(i / BOLUMLER.length)) % BOLUMLER.length][0], k);
  });
  // Elle yazılanlar listenin geneline yayılsın
  const adim = Math.floor(hedef / ozel.length), sonuc = [];
  for (let i = 0; i < hedef; i++) sonuc.push(i % adim === 0 && ozel.length > i / adim ? ozel[i / adim] : uretilen.shift());
  return sonuc.filter(Boolean);
}

// Kaizen için temsili önce / sonra çizimi (fotoğraf yerine): dağınık ve düzenli kutular
async function cizim(ad, duzenli) {
  const renk = ["#d98324", "#5b8c2a", "#3b6ea5", "#a4493d", "#8a8f98"];
  let ic = "";
  for (let i = 0; i < 12; i++) {
    const [x, y, a] = duzenli ? [70 + (i % 4) * 130, 90 + Math.floor(i / 4) * 105, 0]
      : [40 + rnd() * 480, 60 + rnd() * 270, rnd() * 80 - 40];
    ic += `<rect x="${x}" y="${y}" width="96" height="66" rx="5" fill="${renk[duzenli ? Math.floor(i / 4) : Math.floor(rnd() * 5)]}" transform="rotate(${a} ${x + 48} ${y + 33})"/>`;
  }
  const raf = duzenli ? [160, 265, 370].map((y) => `<rect x="50" y="${y}" width="540" height="8" fill="#6b7480"/>`).join("") : "";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="420"><rect width="640" height="420" fill="${duzenli ? "#eef3ea" : "#e4e1dc"}"/>${raf}${ic}</svg>`;
  await sharp(Buffer.from(svg)).jpeg({ quality: 78 }).toFile(path.join(S.KAIZEN_IMG_DIR, ad));
  return ad;
}

async function main() {
  await db.init();
  await C.sifreleriHashle();
  if (await tek("SELECT 1 FROM bolumler LIMIT 1")) {
    console.log("Demo verisi atlandı — veritabanı boş değil.");
    return;
  }
  console.log("Demo verisi yükleniyor…");
  S.ensureDirs();

  await C.oneriSabitBaslat(); // öneriler sabit puanlı (boş veritabanında baştan geçerli)

  // --- Bölümler, denetmenler, ek yönetici ---
  const bolumler = [];
  for (const [ad, sorumlu, kisiler] of BOLUMLER) {
    const id = C.uid();
    await calistir("INSERT INTO bolumler(id, ad, sorumlu, kisiler) VALUES(?,?,?,?)", [id, ad, sorumlu, js(kisiler)]);
    bolumler.push({ id, ad, sorumlu, kisiler });
  }
  await calistir("INSERT INTO config(anahtar, deger) VALUES('gorev_tanimlari', ?)", [js(GOREVLER)]);
  // 5S'e dahil olmayan (yalnız öneri/kaizen formunda seçilen) bölümler
  for (const ad of ["İdari İşler", "Satın Alma"]) {
    await calistir("INSERT INTO bolumler(id, ad, sorumlu, kisiler, bes_dahil) VALUES(?,?,'','[]',0)", [C.uid(), ad]);
  }
  const denetmenId = {};
  for (const [ad, sifre] of DENETMENLER) {
    denetmenId[ad] = C.uid();
    await calistir("INSERT INTO denetmenler(id, ad, sifre, olusturma) VALUES(?,?,?,?)",
      [denetmenId[ad], ad, C.hashPassword(sifre), S.zamanTr()]);
  }
  // Hesap listesi dolu görünsün: diğer bölümlerin liderleri (rastgele ortak şifre — bu hesaplarla girilmez)
  const kapaliSifre = C.hashPassword(C.uid() + C.uid());
  for (const b of bolumler.slice(4, 14)) {
    denetmenId[b.sorumlu] = C.uid();
    await calistir("INSERT INTO denetmenler(id, ad, sifre, olusturma) VALUES(?,?,?,?)", [denetmenId[b.sorumlu], b.sorumlu, kapaliSifre, S.zamanTr()]);
  }
  // Mentorlar (müdürler): 5S'te misafir denetmen, kaizende mentor olarak seçilir
  for (const ad of ["Selim Ekinci", "Hakan Özdemir"]) {
    await calistir("INSERT INTO misafirler(id, ad, olusturma) VALUES(?,?,?)", [C.uid(), ad, S.zamanTr()]);
  }
  await calistir("INSERT INTO yoneticiler(id, ad, sifre, yetkiler, olusturma) VALUES(?,?,?,?,?)",
    [C.uid(), "Zeynep Aydın", C.hashPassword("zeynep1234"), js(["degerlendir", "puanla", "oylama", "kazanc", "odul", "bes_plan"]), S.zamanTr()]);
  await calistir("INSERT INTO yoneticiler(id, ad, sifre, yetkiler, olusturma) VALUES(?,?,?,?,?)",
    [C.uid(), "Burak Demir", kapaliSifre, js(["bes_denetim", "bes_aksiyon"]), S.zamanTr()]);
  // Kaizen oylamasını denemek için yalnız oy yetkili iki müdür (demo şeridinde yazar)
  for (const [ad, sifre] of [["Kemal Arslan", "kemal1234"], ["Derya Koç", "derya1234"]]) {
    await calistir("INSERT INTO yoneticiler(id, ad, sifre, yetkiler, olusturma) VALUES(?,?,?,?,?)",
      [C.uid(), ad, C.hashPassword(sifre), js(["oylama"]), S.zamanTr()]);
  }

  // --- 5S: 11 tamamlanmış (ödülleri işlenmiş) tur + bu ayın planı ---
  const turlar = Array.from({ length: 12 }, (_, i) => ayBasi(11 - i));
  const SON = turlar.length - 1;
  const bugunGun = S.nowTr().getDate();
  // Bölümün başlangıç düzeyi ve aylık gelişimi: bütün puan renkleri görünsün
  const duzey = bolumler.map((_, i) => ({ bas: 28 + ((i * 17) % 56), artis: [2.6, 1.4, 0.4, 3.4, -0.6][i % 5] }));
  const BULGU_NOTU = ["Etiketsiz kasa", "Zeminde yağ lekesi", "Takım yerinde değil", "Gereksiz palet", "Tabela yıpranmış",
    "Yürüyüş yolu kapalı", "Temizlik malzemesi dağınık", "Dolap içi düzensiz", "Tarihi geçmiş form asılı"];
  for (const [ti, bas] of turlar.entries()) {
    const tarih = iso(bas);
    const turAdi = C.turAdiUret(tarih);
    for (const [bi, b] of bolumler.entries()) {
      const id = C.uid();
      const planlanan = bolumler[(bi + 1) % bolumler.length].sorumlu.split(" / ")[0];
      const ayGun = (g) => new Date(bas.getFullYear(), bas.getMonth(), g);
      if (ti < 3 && bi % 9 === 7) continue; // yıl içinde sonradan 5S'e katılan bölümler
      const yapildi = ti < SON || (bi % 5 !== 0 && bi !== bolumler.length - 1); // bu ayın turunda çoğu yapılmış
      if (!yapildi) {
        await calistir(
          `INSERT INTO denetimler(id, bolum_id, tarih, tur_adi, baslangic, bitis, plan_gun, plan_saat,
             planlanan_denetmen, misafir_denetmen, denetmen, puan, checked, uygunsuz, notu, aciklamalar, durum, kayit_zamani)
           VALUES(?,?,?,?,?,?,?,?,?,?,'',NULL,'[]','[]','','{}','bekliyor',?)`,
          [id, b.id, tarih, turAdi, tarih, iso(new Date(bas.getFullYear(), bas.getMonth(), 20)),
            iso(ayGun(Math.min(28, Math.max(12, bugunGun) + (bi % 4)))), "10:00", planlanan, bi === 5 ? "Selim Ekinci" : "", zaman(bas)]);
        continue;
      }
      // Hedef skora inene kadar rastgele kritere bulgu eklenir
      const bulgular = {}, puanlar = {}, aciklamalar = {};
      for (const k of P.BESS_TUM_KRITERLER) { bulgular[k] = 0; puanlar[k] = P.bessKriterPuanla(k, 0); }
      const topla = () => Object.values(puanlar).reduce((x, y) => x + y, 0);
      const hedef = Math.max(18, Math.min(98, duzey[bi].bas + duzey[bi].artis * ti + rnd() * 10 - 5));
      for (let deneme = 0; topla() > hedef && deneme < 400; deneme++) {
        const k = sec(P.BESS_TUM_KRITERLER);
        if (puanlar[k] === 0) continue;
        bulgular[k]++;
        puanlar[k] = P.bessKriterPuanla(k, bulgular[k]);
        aciklamalar[k] = sec(BULGU_NOTU);
      }
      const skor = topla();
      const gun = ayGun(ti === SON ? Math.min(bugunGun, 3 + (bi % 18)) : 3 + (bi % 22));
      await calistir(
        `INSERT INTO denetimler(id, bolum_id, tarih, tur_adi, baslangic, bitis, plan_gun, plan_saat,
           planlanan_denetmen, misafir_denetmen, denetmen, puan, puanlar, bulgular, checked, uygunsuz, notu,
           aciklamalar, fotolar, durum, denetim_tarihi, kayit_zamani)
         VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'{}','yapildi',?,?)`,
        [id, b.id, tarih, turAdi, tarih, iso(new Date(bas.getFullYear(), bas.getMonth(), 20)), iso(gun), "10:00",
          planlanan, bi % 8 === 3 ? "Hakan Özdemir" : "", planlanan, skor, js(puanlar), js(bulgular),
          js(P.BESS_TUM_KRITERLER.filter((k) => puanlar[k] === P.BESS_KRITER_MAX[k])),
          js(P.BESS_TUM_KRITERLER.filter((k) => puanlar[k] < P.BESS_KRITER_MAX[k])),
          "Demo denetimi", js(aciklamalar), iso(gun), zaman(gun)]);
      // Uygunsuz kriterlere aksiyon: eskiler kapalı, son üç turda bir kısmı açık (bazılarının termini geçmiş)
      for (const [ai, uygunsuz] of P.BESS_TUM_KRITERLER.filter((k) => bulgular[k] > 0).slice(0, 1 + (bi % 2)).entries()) {
        const kr = P.BESS.flatMap((s) => s.kriterler).find((x) => x.k === uygunsuz);
        const kapali = ti < SON - 2 || (bi + ai + ti) % (ti === SON ? 3 : 5) !== 0;
        const lider = b.sorumlu.split(" / ")[0];
        const kapanis = new Date(Math.min(gun.getTime() + (3 + (bi % 9)) * 864e5, S.nowTr().getTime()));
        await calistir(
          `INSERT INTO aksiyonlar(id, denetim_id, tarih, tur_adi, bolum_id, bolum_ad, kriter_k, kriter_m,
             aksiyon, sorumlu, atanan_lider, termin, durum, olusturma_zamani, kapatma)
           VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [C.uid(), id, iso(gun), turAdi, b.id, b.ad, uygunsuz, kr.m, aciklamalar[uygunsuz] + " — giderilecek",
            lider, b.sorumlu, iso(new Date(gun.getTime() + 14 * 864e5)), kapali ? "kapali" : "acik",
            zaman(gun), kapali ? js({ aciklama: "Giderildi, alan düzenlendi.", kapatan: lider,
              fotolar: [], kapatma_zamani: zaman(kapanis) }) : null]);
      }
      if (ti >= SON - 1) GUNLUK.push([gun, planlanan, "denetmen", `${b.ad} denetimi kaydedildi — Skor: ${skor}/100`, `/5s/bolum/${b.id}/denetim`]);
    }
    if (ti < SON) {
      const [tamam, mesaj] = await C.besSIsle(tarih);
      if (!tamam) throw new Error(`${turAdi}: ${mesaj}`);
    }
  }

  // --- Öneriler ---
  const kisiler = bolumler.flatMap((b) => b.kisiler);
  const ayNo = {};
  const oneriNo = (d) => {
    const yymm = String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1);
    ayNo[yymm] = (ayNo[yymm] || 0) + 1;
    return `ÖNFR${yymm}-${pad(ayNo[yymm])}`;
  };
  const puanFormu = () => {
    const f = { p_form: "5", p_komite: String(3 + Math.floor(rnd() * 3)) };
    f[`p_etki_${Math.floor(rnd() * 6)}_${Math.floor(rnd() * 3)}`] = String(10 + 10 * Math.floor(rnd() * 3));
    f[`p_maliyet_${Math.floor(rnd() * 4)}`] = String(5 + 5 * Math.floor(rnd() * 3));
    f[`p_yaygin_${Math.floor(rnd() * 3)}`] = String(5 + 5 * Math.floor(rnd() * 2));
    f[`p_efor_${1 + Math.floor(rnd() * 2)}`] = "10";
    return P.hesaplaPuanlama(f);
  };
  const oneriler = [];
  const denetmenAdlari = Object.keys(denetmenId);
  const ONERI_LISTESI = doldur(ONERILER, ONERI_KALIPLARI, 140, (b, [konu, detay, cozum]) => [`${b}: ${konu}`, detay, cozum, b]);
  const ADET = ONERI_LISTESI.length;
  for (const [i, [konu, detay, cozum, kalipBolum]] of ONERI_LISTESI.entries()) {
    // Listenin sonundakiler en yeni: son kayıtlar değerlendirme bekliyor, eskiler onaylı/puanlı
    const d = gunOnce(Math.floor((ADET - 1 - i) * 350 / ADET) + 1);
    const b0 = bolumler.find((b) => b.ad === kalipBolum);
    let sahibi = sec(b0 ? b0.kisiler : kisiler);
    // Öneri sahibinin bölümü (arada 5S dışı bölümden)
    const bolumAd = i % 17 === 5 ? sec(["İdari İşler", "Satın Alma"]) : (bolumler.find((b) => b.kisiler.includes(sahibi)) || bolumler[0]).ad;
    if (i === 3) sahibi = "MEHMET KAYA";   // isim birleştirme örneği (otomatik)
    if (i === 7) sahibi = "Mehmet Kya";    // yazım hatası örneği (İsim Birleştirme önerisi)
    const no = oneriNo(d);
    const yeni = ADET - i; // 1 = en yeni
    const durum = yeni <= 16 ? (yeni % 6 === 2 ? "Düzeltme İsteniyor" : "Değerlendiriliyor") : i % 7 === 2 ? "Reddedildi" : "Onaylandı";
    const onay = new Date(Math.min(d.getTime() + (2 + (i % 9)) * 864e5, S.nowTr().getTime()));
    const isi = durum !== "Onaylandı" ? "" : yeni < 50 && i % 8 === 1 ? "gorev" : "kabul";
    const r = { no, tarih: iso(d), sahibi, konu, durum, isi };
    const alan = {
      red_nedeni: durum === "Reddedildi" ? RED_NEDENLERI[i % RED_NEDENLERI.length] : null,
      revize_notu: null, revize_atanan_id: null, revize_atanan_ad: null, revize_isteyen: null, revize_zamani: null,
      gorev_atanan_id: null, gorev_atanan_ad: null, gorev_termin: null, gorev_notu: null, gorev_atayan: null, gorev_zamani: null,
      puan: null, puanlama: null,
    };
    if (durum === "Düzeltme İsteniyor") {
      Object.assign(alan, { revize_notu: "Maliyet ve kazanç hesabını ekleyin.", revize_atanan_id: denetmenId[denetmenAdlari[i % 3]],
        revize_atanan_ad: denetmenAdlari[i % 3], revize_isteyen: "Zeynep Aydın", revize_zamani: zaman(d) });
    }
    if (isi === "gorev") {
      const kime = denetmenAdlari[Math.floor(i / 8) % 5];
      Object.assign(alan, { gorev_atanan_id: denetmenId[kime], gorev_atanan_ad: kime,
        gorev_termin: iso(gunOnce((i % 3) * 15 - 25)), gorev_notu: "Uygulayıp kaizen formunu doldurun.", gorev_atayan: "Ana Yönetici",
        gorev_zamani: zaman(d) });
    }
    await calistir(
      `INSERT INTO oneriler(\`no\`, tarih, sahibi, gorevi, bolum, konu, detay, cozum, kalite, verimlilik, isg, maliyet, ek,
         durum, puan, puanlama, degerlendirme_notu, kayit_zamani, red_nedeni, revize_notu, revize_atanan_id,
         revize_atanan_ad, revize_isteyen, revize_zamani, gorev_atanan_id, gorev_atanan_ad, gorev_termin, gorev_notu,
         gorev_atayan, gorev_zamani)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [no, iso(d), sahibi, GOREVLER[[0, 0, 2, 0, 3, 4, 5, 0, 6][i % 9]], bolumAd, konu, detay, cozum, i % 3 ? "Hata azalır" : "", i % 2 ? "Süre kısalır" : "", i % 4 === 1 ? "Kaza riski azalır" : "", i % 5 === 2 ? "Malzeme tasarrufu" : "", "",
        durum, alan.puan, alan.puanlama, alan.puan ? "Komite değerlendirmesi" : "", zaman(d), alan.red_nedeni,
        alan.revize_notu, alan.revize_atanan_id, alan.revize_atanan_ad, alan.revize_isteyen, alan.revize_zamani,
        alan.gorev_atanan_id, alan.gorev_atanan_ad, alan.gorev_termin, alan.gorev_notu, alan.gorev_atayan, alan.gorev_zamani]);
    if (durum === "Onaylandı") {
      await calistir("UPDATE oneriler SET onay_zamani = ? WHERE `no` = ?", [zaman(onay), no]);
      GUNLUK.push([onay, i % 3 ? "Zeynep Aydın" : "Ana Yönetici", i % 3 ? "yonetici" : "super", `${no} onaylandı`, "/durum"]);
    } else if (durum === "Reddedildi") GUNLUK.push([onay, "Zeynep Aydın", "yonetici", `${no} reddedildi`, "/durum"]);
    oneriler.push(r);
  }

  // --- Kaizenler (birkaçı öneriden dönüştürülmüş): 60 kayıt, 12 ay ---
  const KAIZEN_LISTESI = doldur(KAIZENLER, KAIZEN_KALIPLARI, 60, (b, [konu, onceki, sonraki]) => [`${b}: ${konu}`, b, onceki, sonraki]);
  const donusen = oneriler.filter((o) => o.isi === "kabul").filter((_, i) => i % 12 === 0).slice(0, 6);
  for (const [i, [konu, bolum, onceki, sonraki]] of KAIZEN_LISTESI.entries()) {
    const KADET = KAIZEN_LISTESI.length, yeni = KADET - i;
    const d = gunOnce(Math.floor((KADET - 1 - i) * 345 / KADET) + 14);
    const bitis = new Date(d.getTime() + (4 + (i % 9)) * 864e5);
    const onay = new Date(bitis.getTime() + (1 + (i % 4)) * 864e5 * (yeni > 8 ? 1 : 0));
    const yymm = String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1);
    ayNo["K" + yymm] = (ayNo["K" + yymm] || 0) + 1;
    const no = `ÖSKFR${yymm}-${pad(ayNo["K" + yymm])}`;
    const b = bolumler.find((x) => x.ad === bolum);
    const lider = b.sorumlu.split(" / ")[0];
    const uyeler = b.kisiler.slice(0, 1 + (i % 3));
    const durum = yeni <= 6 ? (yeni === 3 ? "Düzeltme İsteniyor" : "Değerlendiriliyor") : i % 13 === 6 ? "Reddedildi" : "Onaylandı";
    const puanli = durum === "Onaylandı" && !(yeni < 20 && i % 4 === 1);
    const { puanlama, toplam } = puanFormu();
    const kaynak = durum === "Onaylandı" && i % 8 === 0 ? donusen.shift() : null;
    // Yıllık maliyet (€): çoğunda kazanç, arada yatırım nedeniyle zarar
    const m1 = 100 * (12 + Math.floor(rnd() * 130)), m2 = Math.round(m1 * (i % 11 === 4 ? 1.25 : 0.3 + rnd() * 0.5));
    await calistir(
      `INSERT INTO kaizenler(\`no\`, baslangic, bitis, konu, bolum, lider, lider_gorevi, uyeler, uye_gorevleri,
         sorumlular, kazanclar, onceki, sonraki, onceki_maliyet, sonraki_maliyet, onceki_gorsel, sonraki_gorsel, durum,
         puan, puanlama, degerlendirme_notu, kayit_zamani, kaynak_oneri_no, red_nedeni, onay_zamani, mentor)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [no, iso(d), iso(bitis), konu, bolum, lider, "Ekip Lideri",
        js(uyeler), js(uyeler.map((_, k) => (k ? "Usta" : "Üretim Operatörü"))), [lider, ...uyeler].join(", "),
        js([S.KAZANC_BASLIKLARI[i % 12], S.KAZANC_BASLIKLARI[(i * 5 + 3) % 12]].filter((x, k, l) => l.indexOf(x) === k)), onceki, sonraki, m1, m2,
        await cizim(`demo_${i + 1}_oncesi.jpg`, false), await cizim(`demo_${i + 1}_sonrasi.jpg`, true),
        durum, puanli ? toplam : null, puanli ? js(puanlama) : null, puanli ? "Komite değerlendirmesi" : "", zaman(bitis),
        kaynak ? kaynak.no : null, durum === "Reddedildi" ? RED_NEDENLERI[i % RED_NEDENLERI.length] : null,
        durum === "Onaylandı" ? zaman(onay) : null, i % 3 === 2 ? null : i % 2 ? "Hakan Özdemir" : "Selim Ekinci"]);
    if (durum === "Düzeltme İsteniyor") {
      await calistir("UPDATE kaizenler SET revize_notu = ?, revize_atanan_id = ?, revize_atanan_ad = ?, revize_isteyen = ?, revize_zamani = ? WHERE `no` = ?",
        ["Sonraki maliyetin nasıl hesaplandığını yazın.", denetmenId["Mehmet Kaya"], "Mehmet Kaya", "Zeynep Aydın", zaman(bitis), no]);
    }
    if (kaynak) await calistir("UPDATE oneriler SET kaizen_no = ? WHERE `no` = ?", [no, kaynak.no]);
    if (durum === "Onaylandı") GUNLUK.push([onay, "Ana Yönetici", "super", `${no} onaylandı`, "/durum"]);
    // Kazanç Takibi: yaşına göre ölçülmüş / kesinleşmiş / sürmüyor / parasal değil / zamanı geçmiş
    const yas = Math.floor((S.nowTr() - onay) / 864e5);
    if (puanli && yas > 32 && i % 6 !== 5) {
      const parasalDegil = m2 >= m1 || i % 10 === 7;
      const kal = parasalDegil || yas < 95 || i % 7 === 3 ? null : i % 9 === 1 ? "surmuyor" : "suruyor";
      const olcum = new Date(onay.getTime() + 33 * 864e5 - 864e5 * 1);
      await calistir(`UPDATE kaizenler SET dogrulanan_kazanc = ?, dogrulama_notu = ?, dogrulayan = ?, dogrulama_zamani = ?, kazanc_turu = ?,
          kalicilik = ?, kalicilik_zamani = ? WHERE \`no\` = ?`,
        [parasalDegil ? null : Math.round((m1 - m2) * (kal === "surmuyor" ? 0.2 : 0.6 + rnd() * 0.55)),
          parasalDegil ? "İş güvenliği ve ergonomi kazancı, parayla ölçülmedi." : "Bir aylık ölçümden yıllığa çevrildi.",
          i % 2 ? "Ana Yönetici" : "Zeynep Aydın", zaman(olcum), parasalDegil ? "parasal_degil" : null, kal,
          kal ? zaman(new Date(onay.getTime() + 92 * 864e5)) : null, no]);
      GUNLUK.push([olcum, i % 2 ? "Ana Yönetici" : "Zeynep Aydın", i % 2 ? "super" : "yonetici", `${no} doğrulanan kazanç girildi`, "/kaizen/dogrula"]);
    }
  }

  // --- Onaylı öneri havuzu: 6 beklemede (birkaçının gözden geçirme tarihi geldi), 5 uygulanamadı ---
  const havuzAday = (await db.sorgu("SELECT `no` FROM oneriler WHERE durum = 'Onaylandı' AND gorev_atanan_id IS NULL AND kaizen_no IS NULL ORDER BY tarih"))
    .filter((_, i) => i % 7 === 4).slice(0, 11);
  for (const [i, { no }] of havuzAday.entries()) {
    if (i < 6) {
      await calistir(`UPDATE oneriler SET uygulama_durumu = 'beklemede', bekleme_kategori = ?, bekleme_nedeni = ?,
          bekleme_gozden = ?, uygulama_isleyen = 'Zeynep Aydın', uygulama_zamani = ? WHERE \`no\` = ?`,
        [S.BEKLEME_KATEGORILERI[i % S.BEKLEME_KATEGORILERI.length], ["Yatırım gelecek yılın bütçesine alındı.", "Tedarikçiden numune bekleniyor.",
          "Yeni hat yerleşimi kesinleşince uygulanacak."][i % 3], iso(gunOnce(i < 2 ? 2 + i : -15 * i)), zaman(gunOnce(40)), no]);
    } else {
      await calistir(`UPDATE oneriler SET uygulama_durumu = 'uygulanamadi', uygulanamadi_nedeni = ?,
          uygulama_isleyen = 'Zeynep Aydın', uygulama_zamani = ? WHERE \`no\` = ?`,
        [["Müşteri şartnamesi malzeme değişikliğine izin vermiyor.", "Denendi, çevrim süresini uzattı.",
          "Makine üreticisi garanti kapsamı nedeniyle onay vermedi."][i % 3], zaman(gunOnce(30)), no]);
    }
  }

  // --- Silinenler: mükerrer girilmiş kayıtlar (sitedeki silme ile aynı düzen; geri yüklenebilir) ---
  for (const [tip, tablo, on, onek, adet] of [["oneri", "oneriler", "ÖNFR", "", 13], ["kaizen", "kaizenler", "ÖSKFR", "K", 5]]) {
    const satirlar = (await db.sorgu(`SELECT * FROM ${tablo} WHERE durum = 'Değerlendiriliyor' OR durum = 'Reddedildi' ORDER BY kayit_zamani`));
    for (const [i, ham] of satirlar.slice(0, adet).entries()) {
      const yymm = ham.no.slice(on.length, on.length + 4);
      ayNo[onek + yymm]++;
      const kopya = { ...ham, no: `${on}${yymm}-${pad(ayNo[onek + yymm])}`, durum: "Değerlendiriliyor", red_nedeni: null };
      if (tip === "kaizen") Object.assign(kopya, { onceki_gorsel: "", sonraki_gorsel: "" }); // çizimler asıl kaydındır
      await calistir("INSERT INTO silinen_kayitlar(tip, `no`, veri, silen, silme_zamani) VALUES(?,?,?,?,?)",
        [tip, kopya.no, JSON.stringify(kopya), "Ana Yönetici", zaman(gunOnce(3 + (adet - i) * 5))]);
    }
  }

  // --- Ödül alanlar: eşiği geçenlerden birkaçı ödülünü almış ---
  const { esik } = await C.odulAyarlari();
  for (const [i, k] of (await C.puanDurumu()).filter((x) => x.net >= esik).slice(0, 8).entries()) {
    const t = gunOnce(12 + i * 21);
    await calistir("INSERT INTO odul_arsiv(ad, puan, tarih, zaman) VALUES(?,?,?,?)", [k.ad, esik, iso(t), zaman(t)]);
    GUNLUK.push([t, "Ana Yönetici", "super", `${k.ad} ödül aldı — ${esik} puan düşüldü.`, "/odul-ver"]);
  }

  // --- Periyodik kontrol formu: son iki ay (tam) + bu ay (bugüne kadar), dört bölüm ---
  const bugun = S.bugunIso();
  const buAy = bugun.slice(0, 7);
  for (const ay of [K.ayKaydir(buAy, -2), K.ayKaydir(buAy, -1), buAy]) {
    const sonGun = ay === buAy ? parseInt(bugun.slice(8, 10), 10) : K.ayGunSayisi(ay);
    for (const b of bolumler.slice(0, 4)) {
      const lider = b.sorumlu.split(" / ")[0];
      for (let g = 1; g <= sonGun; g++) {
        if (K.haftaGunu(ay, g) === 0) continue; // pazar
        if (rnd() < 0.08) continue; // arada doldurulmamış günler
        for (const m of K.KONTROL_FORMU.maddeler) {
          if (m.p === "H" && K.haftaGunu(ay, g) !== 5) continue; // haftalıklar cuma
          if (m.p === "A" && g !== Math.min(sonGun, 2)) continue;
          const uygunsuz = rnd() < 0.05;
          await calistir(
            `INSERT INTO kontrol_kayitlari(bolum_id, ay, gun, madde, durum, aciklama, isaretleyen, zaman)
             VALUES(?,?,?,?,?,?,?,?)`,
            [b.id, ay, g, m.k, uygunsuz ? "uygunsuz" : "uygun", uygunsuz ? "Tespit edildi, düzeltildi" : "", lider,
              `${pad(g)}.${ay.slice(5)}.${ay.slice(0, 4)} 08:30`]);
        }
      }
      for (const h of K.haftalar(ay)) {
        if (h.son > sonGun) break;
        await C.kontrolImzala(b.id, ay, "hafta", h.no, "Ayşe Çelik", "");
      }
      if (ay !== buAy) await C.kontrolImzala(b.id, ay, "ay", 0, "Murat Şahin", "");
    }
  }

  // --- İşlem günlüğü ---
  for (const [d, kim, rol, mesaj, yol] of GUNLUK.sort((x, y) => x[0] - y[0]).slice(-200)) {
    await calistir("INSERT INTO islem_gunlugu(zaman, kim, rol, mesaj, yol, ip) VALUES(?,?,?,?,?,?)", [zaman(d), kim, rol, mesaj, yol, "127.0.0.1"]);
  }

  // --- Kaizen oylaması: demoda AÇIK gelir (gerçek kurulumda kapalıdır), puan bekleyen kaizenler oylamada ---
  await C.oylamaAyarKaydet({ acik: true, min_oy: 2, gun: 7, ana_oy: true });
  for (const k of await db.sorgu("SELECT `no` FROM kaizenler WHERE durum = 'Onaylandı' AND puan IS NULL")) {
    const hata = await C.oylamaAc(k.no, "Ana Yönetici");
    if (hata) console.warn(`Demo oylaması açılamadı (${k.no}): ${hata}`);
  }

  console.log("Demo verisi yüklendi.");
}

main().then(() => process.exit(0)).catch((e) => { console.error("Demo verisi hatası:", e); process.exit(1); });
