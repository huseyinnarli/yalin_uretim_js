// Öneri / kaizen DEĞERLENDİRME REHBERİ — soru setleri ve öneri kuralı (saf; IO/Express bağımsız, katman 0).
// Rehberdir: kararı bağlamaz, karar detay sayfasındaki Karar kutusundan verilir. Amaç her değerlendiricinin AYNI
// ölçütlerle bakması — her soruda "bak" (kayıtta nereye bakılır), her seçenekte "a" (gözle doğrulanabilir tanım) var.
// Alanlar — soru: id, no, kb (kısa başlık), baslik (tam metin), bak, coklu · seçenek: v, e, k (kısa ad), t (tam ad), a, m, sonra
// e (etki): ok = uygun · duzelt = düzeltme istenir · red = reddedilir · not = uygun, onaydan sonra ek işlem önerilir.
// m: red nedenine / düzeltme notuna yazılacak cümle. sonra: onay seçilince Karar kutusunda önerilen adım (gorev|kaizen|havuz).
// Kural: ret > (cevapsız → bekle) > düzeltme > onay.
// Ekran: views/partials/degerlendirme_formu.ejs + static/degerlendirme.js (aynı kuralı tarayıcıda uygular).

const gorevSorusu = (no, bak) => ({ id: "gorev", no, kb: "Görev tanımının parçası mı?", bak,
  baslik: "Bu iş kişinin görev tanımının olağan parçası mı?", s: [
    { v: "hayir", e: "ok", k: "Görev dışı", t: "Hayır, görev tanımı dışında", a: "Kişinin talimatında ya da görev tanımında bu iş yok" },
    { v: "otesi", e: "ok", k: "Ötesine geçiyor", t: "Görevinde ama ötesine geçiyor", a: "Kök nedeni kalıcı gideriyor ya da standardı değiştiriyor" },
    { v: "evet", e: "red", k: "Olağan işi", t: "Evet, olağan işi", a: "Onarım, planlı bakım, talimatlı ayar, amirin verdiği iş",
      m: "Görev tanımı kapsamında rutin iş." }] });

const tekrarSorusu = (no) => ({ id: "tekrar", no, kb: "Daha önce kaydedilmiş mi?",
  baslik: "Aynı fikir daha önce kaydedilmiş mi?", bak: "Öneri & Kaizen listesi: aynı bölüm, benzer konu", s: [
    { v: "ilk", e: "ok", k: "İlk kez", t: "Hayır, ilk kez", a: "Listede aynı yer için aynı çözüm yok" },
    { v: "var", e: "red", k: "Aynısı var", t: "Evet, aynısı var", a: "Aynı yer için aynı çözüm daha önce girilmiş; ilk kayıt geçerlidir",
      m: "Aynı fikir daha önce kaydedilmiş; ilk kayıt geçerlidir." }] });

const DEGERLENDIRME = {
  oneri: { ad: "Öneri", sorular: [
    { id: "kapsam", no: "Ö1", kb: "Konu öneri kapsamında mı?", bak: "Konu ve Detay Açıklama",
      baslik: "Konu işle, süreçle, ürünle, ekipmanla ya da çalışma ortamıyla mı ilgili?", s: [
        { v: "evet", e: "ok", k: "Evet", t: "Evet, iş / süreç / ortam", a: "Üretim, kalite, İSG, bakım, lojistik, ofis süreci, çalışma ortamı" },
        { v: "kisisel", e: "red", k: "Kişisel talep", t: "Kişisel ya da sosyal talep", a: "Ücret, izin, vardiya, servis, yemek, sosyal hak, disiplin",
          m: "Konu öneri sistemi kapsamı dışında (kişisel / sosyal talep); ilgili birime iletilmeli." }] },
    { id: "sorun", no: "Ö2", kb: "Sorun / fırsat tanımlı mı?", bak: "Detay Açıklama",
      baslik: "Sorun ya da fırsat tanımlanmış mı?", s: [
        { v: "net", e: "ok", t: "Net", a: "Üçü de yazılı: ne oluyor, nerede, ne sıklıkta / ne kadar" },
        { v: "genel", e: "duzelt", t: "Genel", a: "Biri ya da ikisi eksik; \"şurası kötü\" düzeyinde",
          m: "Sorunun nerede, ne sıklıkta olduğunu ve etkisini yazın." },
        { v: "yok", e: "red", t: "Yok", a: "Sorun ya da fırsat hiç anlatılmamış", m: "Sorun tanımı yok." }] },
    { id: "cozum", no: "Ö3", kb: "Somut çözüm var mı?", bak: "Çözüm Önerisi",
      baslik: "Somut bir çözüm önerilmiş mi?", s: [
        { v: "somut", e: "ok", t: "Somut", a: "Ne yapılacağı okununca anlaşılıyor: aparat, yer, yöntem, malzeme" },
        { v: "belirsiz", e: "duzelt", t: "Belirsiz", a: "\"Bir şey yapılmalı\", \"iyileştirilsin\"; ne yapılacağı yok",
          m: "Ne yapılmasını önerdiğinizi somut olarak yazın (aparat, yer, yöntem)." },
        { v: "yok", e: "red", t: "Yok", a: "Yalnız şikâyet, istek ya da arıza bildirimi",
          m: "Çözüm önerisi yok (talep / bildirim); ilgili birime iletildi." }] },
    gorevSorusu("Ö4", "Öneri sahibinin görevi"),
    { id: "fayda", no: "Ö5", kb: "Fayda alanı", bak: "Katkı alanları (kalite, verimlilik, İSG, maliyet)", coklu: true,
      baslik: "Hangi alanlarda fayda sağlıyor?", s: [
        { v: "kalite", t: "Kalite" }, { v: "verim", k: "Verim", t: "Verimlilik / süre" }, { v: "isg", t: "İSG" }, { v: "maliyet", t: "Maliyet" },
        { v: "ergonomi", t: "Ergonomi" }, { v: "5s", k: "5S", t: "5S / düzen" }, { v: "enerji", k: "Enerji", t: "Enerji / çevre" },
        { v: "hicbiri", e: "duzelt", k: "Hiçbiri", t: "Hiçbiri belirtilmemiş", a: "Katkı alanlarının hepsi boş ya da \"—\"",
          m: "Önerinin hangi alanda fayda sağlayacağını yazın." }] },
    tekrarSorusu("Ö6"),
    { id: "planli", no: "Ö7", kb: "Zaten planlı mı?", bak: "5S aksiyonları, proje ve yatırım planı",
      baslik: "Aynı iyileştirme öneri tarihinden önce planlanmış ya da yürütülüyor muydu?", s: [
        { v: "hayir", e: "ok", k: "Hayır", t: "Hayır, planlı değil", a: "Aksiyon, proje ya da yatırım listesinde yok" },
        { v: "evet", e: "red", k: "Planlı", t: "Evet, planlı / yürütülüyor", a: "Öneri tarihinden önce listeye girmiş",
          m: "Bu iyileştirme öneri tarihinden önce planlanmıştı ya da yürütülüyordu." }] },
    { id: "uygulanabilir", no: "Ö8", kb: "Uygulanabilir mi?", bak: "İlgili birimin (bakım, kalite, İSG) görüşü",
      baslik: "Uygulanabilir mi?", s: [
        { v: "evet", e: "ok", k: "Evet", t: "Uygulanabilir", a: "Şirket imkânlarıyla ve mevzuata uygun yapılabilir" },
        { v: "inceleme", e: "not", k: "İnceleme / bütçe", t: "İnceleme ya da bütçe gerekiyor", a: "Onaylanır, Öneri Havuzu'na alınır",
          sonra: "havuz", m: "Onaylandıktan sonra Öneri Havuzu'na \"Beklemede\" olarak alınsın." },
        { v: "hayir", e: "red", k: "Hayır", t: "Uygulanamaz", a: "Teknik, mevzuat ya da güvenlik engeli var",
          m: "Uygulanamaz (teknik, mevzuat ya da güvenlik engeli)." }] },
    { id: "uyguladi", no: "Ö9", kb: "Sahibi kendisi uyguladı mı?", bak: "Detay / Ek Açıklama, saha",
      baslik: "Öneri sahibi bunu zaten kendisi uyguladı mı?", s: [
        { v: "hayir", e: "ok", k: "Hayır", t: "Hayır, fikir aşamasında", a: "Henüz uygulanmamış" },
        { v: "evet", e: "not", k: "Evet, uyguladı", t: "Evet, kendisi uyguladı", a: "Onaylanır, kaizene dönüştürülür",
          sonra: "kaizen", m: "Uygulanmış: onaylanıp kaizene dönüştürülsün." }] },
  ] },
  kaizen: { ad: "Kaizen", sorular: [
    { id: "once", no: "K1", kb: "Önceki durum anlatılmış mı?", bak: "Önceki Durum",
      baslik: "Önceki durum (sorun) anlatılmış mı?", s: [
        { v: "net", e: "ok", t: "Net", a: "Sorun ve etkisi yazılı (süre, adet, hata, risk)" },
        { v: "genel", e: "duzelt", t: "Genel", a: "Yalnız \"dağınıktı\", \"zordu\" düzeyinde",
          m: "Önceki durumu ve sorunun etkisini açıkça yazın." }] },
    { id: "uygulama", no: "K2", kb: "Uygulandı mı?", bak: "Sonraki Durum, saha",
      baslik: "İyileştirme uygulandı mı?", s: [
        { v: "evet", e: "ok", k: "Evet", t: "Uygulandı", a: "Sahada çalışıyor" },
        { v: "deneme", e: "duzelt", k: "Deneme", t: "Deneme aşamasında", a: "Yarım ya da sınırlı uygulama",
          m: "Uygulama tamamlanınca sonraki durumu güncelleyin." },
        { v: "hayir", e: "red", k: "Hayır", t: "Uygulanmadı", a: "Plan ya da fikir aşamasında",
          m: "Henüz uygulanmamış; kaizen değil, öneri formuyla girilmeli." }] },
    { id: "uygulayan", no: "K3", kb: "Kim uyguladı?", bak: "Kaizen lideri, üyeler, saha",
      baslik: "Uygulamayı kim yaptı?", s: [
        { v: "ekip", e: "ok", k: "Ekip", t: "Ekip kendisi", a: "Malzemeyi buldu, yaptı, çalışır teslim etti" },
        { v: "birlikte", e: "ok", t: "Birlikte", a: "Taslağı çizdi, bakımcıyla tezgâh başında yaptı" },
        { v: "baska", e: "red", t: "Başka birim", a: "Ekip fikri verdi; bakım ya da metot uyguladı",
          m: "Uygulamayı ekip yapmamış; fikir sahibi için öneri olarak girilmeli." }] },
    gorevSorusu("K4", "Lider ve üyelerin görevleri"),
    { id: "oncekanit", no: "K5", kb: "Önceki durum belgeli mi?", bak: "Önceki Durum görseli",
      baslik: "Önceki durum belgelenmiş mi?", s: [
        { v: "foto", e: "ok", k: "Foto / ölçüm", t: "Fotoğraf ya da ölçümle", a: "Görsel ya da sayısal ölçüm var" },
        { v: "yazi", e: "duzelt", k: "Yalnız yazı", t: "Yalnız yazıyla", a: "Görsel ya da ölçüm yok, yalnız metin",
          m: "Önceki durumun fotoğrafını ya da ölçümünü ekleyin." },
        { v: "yok", e: "duzelt", k: "Yok", t: "Hiç yok", a: "Önceki durum belgelenmemiş",
          m: "Önceki durumu fotoğraf ya da ölçümle belgeleyin." }] },
    { id: "sonrakanit", no: "K6", kb: "Sonraki durum belgeli mi?", bak: "Sonraki Durum görseli",
      baslik: "Sonraki durum belgelenmiş mi?", s: [
        { v: "foto", e: "ok", k: "Foto / ölçüm", t: "Fotoğraf ya da ölçümle", a: "Görsel ya da sayısal ölçüm var" },
        { v: "yazi", e: "duzelt", k: "Yalnız yazı", t: "Yalnız yazıyla", a: "Görsel ya da ölçüm yok, yalnız metin",
          m: "Sonraki durumun fotoğrafını ya da ölçümünü ekleyin." },
        { v: "yok", e: "duzelt", k: "Yok", t: "Hiç yok", a: "Sonraki durum belgelenmemiş",
          m: "Sonraki durumu fotoğraf ya da ölçümle belgeleyin." }] },
    { id: "fark", no: "K7", kb: "Fark sayıyla gösterilmiş mi?", bak: "Önceki / Sonraki Durum",
      baslik: "Önce ile sonra arasındaki fark sayıyla gösterilmiş mi?", s: [
        { v: "sayi", e: "ok", t: "Sayıyla", a: "Süre, adet, hata oranı ya da € ile önce → sonra" },
        { v: "goz", e: "duzelt", k: "Ölçülmemiş", t: "Görülüyor, ölçülmemiş", a: "Fark görülüyor ama sayı yok",
          m: "Önce ve sonra farkını sayıyla yazın (süre, adet, hata oranı)." },
        { v: "yok", e: "red", k: "Fark yok", t: "Fark yok ya da belirsiz", a: "Önce ile sonra arasında iyileşme gösterilemiyor",
          m: "Önce ile sonra arasında iyileşme gösterilemedi." }] },
    { id: "maliyet", no: "K8", kb: "Maliyet dayanağı var mı?", bak: "Önceki / Sonraki Maliyet (€)",
      baslik: "Maliyet (€) rakamlarının dayanağı var mı?", s: [
        { v: "var", e: "ok", t: "Var", a: "Hesap (adet × süre × birim maliyet) ya da kaynak belli" },
        { v: "tahmin", e: "duzelt", k: "Tahmini", t: "Tahmini, dayanaksız", a: "Rakamın nereden geldiği belli değil",
          m: "Maliyet rakamlarının nasıl hesaplandığını yazın." }] },
    { id: "risk", no: "K9", kb: "Yeni risk getiriyor mu?", bak: "Sonraki Durum, saha",
      baslik: "Çözüm yeni bir İSG ya da kalite riski getiriyor mu?", s: [
        { v: "hayir", e: "ok", k: "Hayır", t: "Hayır, yeni risk yok", a: "Sıkışma, kesilme, düşme, devrilme ya da hatalı ürün riski yok" },
        { v: "var", e: "duzelt", k: "Risk var", t: "Evet, yeni risk var", a: "İSG ya da kalite birimine danışılmalı",
          m: "Çözümün getirdiği İSG / kalite riskini giderip sonraki durumu güncelleyin." }] },
    { id: "ekipdogru", no: "K10", kb: "Ekipte herkes katkı verdi mi?", bak: "Üyeler",
      baslik: "Ekipteki herkes katkı vermiş mi?", s: [
        { v: "evet", e: "ok", t: "Evet", a: "Her üyenin uygulamada bir rolü var" },
        { v: "hayir", e: "duzelt", k: "Hayır", t: "Katkısı olmayan kişi var", a: "Yalnız adı yazılmış kişi var",
          m: "Ekipte yalnız uygulamaya katkı veren kişiler kalsın." }] },
    { id: "kalici", no: "K11", kb: "Çözüm kalıcı mı?", bak: "Sonraki Durum",
      baslik: "Çözüm kalıcı mı?", s: [
        { v: "evet", e: "ok", t: "Kalıcı", a: "Aparat, düzen, talimat, yer işaretleme" },
        { v: "gecici", e: "duzelt", k: "Geçici", t: "Geçici önlem", a: "Bant, karton, elle takip",
          m: "Geçici önlemi kalıcı hale getirip sonraki durumu güncelleyin." }] },
    { id: "saha", no: "K12", kb: "Sahada görüldü mü?", bak: "Mentor / bölüm lideri",
      baslik: "Mentor ya da bölüm lideri uygulamayı sahada gördü mü?", s: [
        { v: "evet", e: "ok", k: "Evet", t: "Evet, sahada görüldü", a: "Değerlendirmeden önce yerinde bakıldı" },
        { v: "hayir", e: "duzelt", k: "Henüz değil", t: "Henüz görülmedi", a: "Kayıttaki bilgiyle yetinildi",
          m: "Mentor ya da bölüm lideri uygulamayı sahada görsün." }] },
    tekrarSorusu("K13"),
  ] },
};

// Cevaplardan öneri: { k: "red"|"bekle"|"duzelt"|"onay", red, duzelt, not, ok, bos, sonra }
// cevaplar: { soruId: deger | [degerler] } — çoklu soruda "hicbiri" dışında en az bir seçim = uygun
function degerlendirmeSonucu(tur, cevaplar = {}) {
  const set = DEGERLENDIRME[tur];
  const r = { red: [], duzelt: [], not: [], ok: 0, bos: [], sonra: null };
  for (const q of set.sorular) {
    const v = cevaplar[q.id];
    let e = null, o = null;
    if (q.coklu) {
      const liste = [].concat(v || []);
      if (liste.length) {
        if (liste.some((x) => x !== "hicbiri")) e = "ok";
        else { o = q.s.find((x) => x.v === "hicbiri"); e = "duzelt"; }
      }
    } else if (v) {
      o = q.s.find((x) => x.v === v);
      e = o ? (o.e || "ok") : null;
    }
    if (!e) r.bos.push(q.no);
    else if (e === "ok") r.ok++;
    else { if (e === "not") r.ok++; r[e].push({ no: q.no, m: o.m }); }
    // Önerilen sonraki adım: kaizen, havuzdan önce gelir (uygulanmış öneri bekletilmez)
    if (o && o.sonra && (r.sonra !== "kaizen")) r.sonra = o.sonra;
  }
  r.k = r.red.length ? "red" : r.bos.length ? "bekle" : r.duzelt.length ? "duzelt" : "onay";
  return r;
}

module.exports = { DEGERLENDIRME, degerlendirmeSonucu };
