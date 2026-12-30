# Yalın Üretim Uygulamaları

Üretim/fabrika ortamı için **Öneri**, **Kaizen** ve **5S denetim** süreçlerini tek yerde yöneten,
bu süreçlerden doğan puanları **personel ödül sistemine** dönüştüren web uygulaması.

Çalışanlar giriş yapmadan öneri ve kaizen girer; yöneticiler kayıtları onaylar (ya da gerekçeyle reddeder,
denetmene düzeltme atar), onaylanan öneriyi uygulayıp kaizene dönüştürecek kişiyi atar ve 100 üzerinden puanlar;
bölümler periyodik 5S denetimlerinden ve günlük/haftalık/aylık 5S kontrol formundan geçer; biriken puanlar
personel sıralamasına ve ödüllere dönüşür. Tüm raporlar tek tıkla Excel olarak alınır.
Sürüm değişiklikleri için: **[DEGISIKLIKLER.md](DEGISIKLIKLER.md)**.

> **Giriş modeli:** Tek giriş ekranı vardır: **kullanıcı adı + şifre**. Ana yöneticinin kullanıcı adı `admin`'dir;
> ek yönetici ve denetmen hesaplarına addan otomatik verilir (Ali Yılmaz → `ali.yilmaz`) ve Yönetim'den değiştirilebilir.
> Hesabın türünü (yönetici / denetmen) sistem kullanıcı adından bulur; büyük/küçük ve Türkçe harf farkı önemsenmez.
> İlk kurulum şifresi `admin123`'tür; ilk girişten sonra panelden hemen değiştirin
> (varsayılan şifre kullanıldığında sistem uyarı gösterir).

---

## Genel Akış

```
Çalışan öneri/kaizen girer ─► Yönetici ONAYLAR ─► PUANLAR (0–100)
       (form herkese açık)     │   ├─ REDDEDER (gerekçe zorunlu) ─► Reddedilen & Silinen arşivi
                               │   └─ DÜZELTME İSTER ─► seçilen denetmen düzeltir ─► yeniden değerlendirme
                               └─ onaylanan öneriye GÖREV ─► denetmen uygular ─► KAİZENE DÖNÜŞTÜRÜR
5S: denetim turu ─► bölümler denetlenir ─► ilk 3 bölüm ödül alır ──────────┐
5S: günlük/haftalık/aylık kontrol formu ─► uygunsuzluk listesi               │
                                                                             ▼
                                        PUAN LİSTESİ (aynı kişinin yazılışları birleşir)
                                                                             │
                                                  Net 300'e ulaşan ─►  ÖDÜL VERİLİR
```

Anasayfada 3 kutu: **🏆 Puan Listesi · 💡🔧 Öneri & Kaizen · 🧹 5S**. Girişli kullanıcı üst menüde
**Panel · Puan Listesi · Öneri & Kaizen · 5S** (atanmış işi olana ayrıca **Görevlerim**) görür; yöneticiler ayrıca **Yönetim**.

---

## 1) Öneri & Kaizen

### Öneri Formu (No: `ÖNFR2607-01`) — herkese açık
Numara otomatik atanır: `ÖNFR` + yıl + ay + o ayki sıra (her ay sıfırlanır).
Alanlar: öneri sahibi (**ad** ve **soyad** ayrı kutularda; her biri en az 2 harf, rakam/işaret ve gelişigüzel yazı kabul edilmez), **görevi** ve **bölüm** (açılır listeden), tarih, konu, detay açıklama, çözüm önerisi,
4 katkı sorusu (Kalite / Verimlilik / İSG / Maliyet), ek açıklama. Eksik bilgide form girilenler korunarak tekrar gösterilir.

### Kaizen Formu (No: `ÖSKFR2607-01`) — herkese açık
Başlangıç–bitiş tarihi, kazanç başlıkları (çoklu seçim), konu, **bölüm** (açılır listeden), **ekip** (her kişinin görevi açılır listeden; 1 lider + en fazla 2 üye; her biri
ad/soyad ayrı), önceki/sonraki durum açıklaması **+ önce/sonra fotoğrafı**, **önceki/sonraki durum maliyeti (€, zorunlu;
fark kazanç/zarar olarak gösterilir)**. Onaylanan öneriden dönüştürülürken
form öneriden doldurulur ve kaizen öneriye bağlanır.

### Ortak listeler — Yönetim › 🏭 Bölümler ve Görevler
Öneri ve kaizen formlarındaki açılır listeler ile 5S **aynı verileri** kullanır. Sayfa, **Bölüm/görev listeleri & denetim
planı** yetkili yönetici tarafından kullanılır:
- **Bölümler:** her satıra bir ad yazarak toplu ekleme, ad değiştirme ve her bölüm için **5S'e dahil** kutusu;
  sayfa üç sekme: **Bölümler · Ekip & Personel · Görev Tanımları**. Ekip & Personel sekmesinde **Ekibe personel ekle** kartı
  (bölüm seç → her satıra Ad Soyad, Excel'den yapıştırılabilir) ve Ekipler tablosu; **Düzenle** ile bölüm sayfası: ekip lideri
  (en fazla 2), personel listesi ve çıkarma. Ekip/personel yalnız burada düzenlenir.
- **Görev tanımları:** tüm bölümler için tek liste; öneri sahibinin ve kaizen ekibindeki her kişinin görevi buradan
  seçilir. Kayıtlarda serbest yazılmış görevler, işaretlenip listeye eklenmek üzere önerilir. Liste boşken öneride
  görev serbest yazılır, kaizende sorulmaz.

Bölümler için ayrıca: 5S dışı bölüm (ör. ofis birimleri) yalnız formlarda seçilir; denetim planına, kontrol formuna ve
5S tablolarına girmez. Formlarda bölüm seçimi zorunludur ve sunucuda listeye göre doğrulanır. Kayıtlar bölümü adıyla
saklar; ad değişikliği eski kayıtları değiştirmez, düzenlemede listeden kalkmış eski ad korunur.

### Liste, Değerlendirme, Görev (giriş gerekir)
- Öneri + kaizen tek listede tarihe göre (öneri: önerinin tarihi, kaizen: bitiş tarihi, yoksa başlangıç); **20'şerli sayfa**; **Tür / Durum / Bölüm / Dönem / arama** filtreleri. Durumda **"Onaylandı · puan bekliyor"** (onaylı, puanı girilmemiş); Panel'de puanlama yetkilisine "Puan bekleyen" kutusu.
  Reddedilenler listede yer almaz.
- **Kaizen oylaması** (isteğe bağlı, kapalı başlar; Yönetim › Kaizen Oylaması): seçilen kaizeni birkaç kişi gizli oyla puanlar, ortalaması puan olur.
- **Doğrulanan kazanç:** onaylanıp puanlanan kaizende **Kazancı görme + Puanlama** yetkisi olan yönetici gerçekleşen kazancı (€) ve notunu girer; beyan ayrı kalır.
- **Detay sayfasında Karar kutusu + Değerlendirme rehberi** (Değerlendirme yetkisi, kayıt onaylanmamışken):
  - **Rehber (sağ panel):** öneride 9, kaizende 13 soru; her soruda kayıtta nereye bakılacağı, her seçenekte ölçülebilir
    tanım. Gösterge Reddet / Düzeltme iste / Onayla önerir; bağlayıcı değildir, cevaplar kaydedilmez. "Karar kutusuna aktar"
    önerilen kararı ve notu kutuya taşır. Ana yönetici rehberi **Yönetim › Değerlendirme Rehberi**'nden kapatabilir
    (o zaman yalnız Karar kutusu görünür); soruların tam listesi de o sekmededir.
  - **Karar kutusu (kaydın altında):** karar seçilince ilgili alanlar açılır.
    **✓ Onayla** — öneride "Onaydan sonra ne olacak?" zorunlu: görev ata (kişi + termin + açıklama) · kaizene dönüştür
    (kaizen formu öneriden dolu açılır) · Öneri Havuzu'na al (neden + açıklama + tarih) · yalnız onayla. Kaizende isteğe bağlı
    "onaylayınca puanlamaya geç". **✕ Reddet** — red nedeni zorunlu; onaylanmış kayıt reddedilemez.
    **✏ Düzeltme iste** — düzeltmeyi yapacak **denetmen** + açıklama zorunlu. Yalnızca o denetmen düzenler;
    kaydedince kayıt "Değerlendiriliyor"a döner.
- **📌 Görev:** onaylanan öneri bir denetmene atanır; **termin ve açıklama zorunludur** (termin bugünden önce olamaz). Atanan kişi **🔧 Kaizene Dönüştür** ile
  kaizeni açar; öneri ↔ kaizen bağlantısı detaylarda görünür.
- **🗃 Öneri Havuzu:** onaylı ama şu an uygulanamayan öneri detay sayfasında **Beklemeye Al** ile havuza alınır
  (**neden türü + açıklama + gözden geçirme tarihi** zorunlu). Onay puanı korunur; havuzdayken görev atanmaz, kaizene
  dönüştürülmez. **Havuzdan Çıkar** ile normale döner ya da **Uygulanamadı Olarak Kapat** ile gerekçeyle kapatılır
  (**↩ Yeniden Aç** ile geri alınır). Havuzdakiler ana listede görünmez, **🗃 Öneri Havuzu** sayfasında toplanır (beklemede: gözden geçirme tarihine göre; uygulanamadı: son
  kapatılan üstte); tarihi gelenler Panel'de ve Görevlerim takip listesinde.
- **★ Puanla** (Puanlama yetkisi) — 100 üzerinden rubrik: Temel 10 · Etki 40 · Maliyet 20 · Yaygınlaştırma 15 ·
  Efor 15. Kaydedince kaydın detayına dönülür; "← Listeye Dön" kaldığın sayfaya/filtreye götürür.
- **🗂 Reddedilen & Silinen:** reddedilenler (gerekçesiyle) ve silinenler burada; denetmenler yalnızca görüntüler,
  kayıt yetkisi olan geri yükler veya kalıcı siler.

---

## 2) 5S Denetim

`/5s` — sekmeler: **Son Denetimler · Bölümler · Denetim Planı** + Geçmiş Denetimler ve Aksiyonlar.
5S sonuçları, aksiyonlar ve kontrol formları **herkese açıktır**.

- **Bölümler** (tablo, yalnız 5S'e dahil olanlar): ekip lideri, personel sayısı, son skor ve tarih, açık aksiyon, bu ayki
  kontrol doluluğu. Bölüm ekleme/ad/5S'e dahil etme, ekip lideri ve personel Yönetim › Bölümler ve Görevler'dedir.
- **Bölüm sayfası:** özet kutuları, ekip (1–2 lider + üyeler; yalnız gösterim, yetkiliye "Ekibi düzenle" bağlantısı), denetim geçmişi,
  **skor trend grafiği** ve her denetimin **S1–S5 kırılımı**.
- **Denetim Planı:** tarih aralığı seçilince tüm bölümler için denetim açılır; gün/saat/denetmen atanır;
  toplu dağıtım *Herkes kendi bölümüne* veya *Çapraz*; mentorlar (misafir denetmen) dengeli dağıtılır.
- **Denetim formu (şirket 5S Denetim Raporu):** 5 bölüm / 23 soru / 100 puan — S1 Ayıklama 25 · S2 Düzenleme 35 ·
  S3 Temizlik 20 · S4 Standartlaştırma 4 · S5 Eğitim-Disiplin 16. Denetmen **bulgu sayısı** (veya Evet/Hayır)
  girer, puan kuraldan hesaplanır. Soru başına 3 fotoğraf + açıklama + en fazla 2 düzeltici aksiyon.
- **5S Denetim Formu düzenleme** (ana yönetici, `/yonetici/5s-formu`): sorular, puanlar ve kurallar siteden değişir (toplam 100). Yapılmış
  denetimler kullandıkları form sürümüyle kalır.
- **Denetim revize:** yetkili yönetici yapılmış denetimi düzeltir (skor yeniden hesaplanır, fotoğraf ekle/sil,
  yeni aksiyon). **Ödülleri işlenmiş turda revize kapalıdır.**
- **Ödüllendirme:** tur tamamlanınca **"Ödülleri İşle"** → 1./2./3. bölüm ekibine **100 / 75 / 50 puan**.
- **Aksiyonlar:** açık/kapalı, tur → bölüm kırılımı. Bölümün ekip lideri (denetmen girişli) veya aksiyon yetkili
  yönetici kapatır; **açıklama + en az 1 fotoğraf zorunlu**.
- **✅ Periyodik Kontrol Formu** (bölüm sayfasından): 10 günlük, 3 haftalık, 2 aylık madde. Bölümün ekip
  lideri günü **Türkçe takvimden** seçip *Uygun / Uygun Değil* işaretler; uygun değilde açıklama zorunlu
  (uygunsuzluklar formun altında ve Excel'de listelenir, formdan aksiyon açılmaz). Aylık tablo kâğıt formdaki gibi
  gün gün görünür. Haftalık **grup lideri** ve aylık **bölüm sorumlusu** kontrol imzası (bölümün lideri dışındaki
  denetmen veya yetkili yönetici). **Excel:** ay seçilir, yalnız o ayın formu iner (kâğıt düzeninde form sayfası +
  özet sayfası: kontrol günü, uygunluk %, imzalar, uygunsuzluk listesi).

---

## 3) Puan Listesi & Ödül Sistemi

| Kaynak | Dağıtım (varsayılan — ana yönetici değiştirebilir) |
|---|---|
| **Öneri** | onaylanınca sahibine **sabit puan** (varsayılan 10; puanlama tablosu kullanılmaz). Ayarlardan tablo puanının payına (%10) çevrilebilir |
| **Kaizen** | **lider %50**, her üye **%25** (ekip en fazla 3 kişi) |
| **5S** | turda 1./2./3. bölümün **tüm ekibine 100 / 75 / 50** |

- Sütunlar: Öneri · Kaizen · 5S · Kazanılan · **Net** (net = kazanılan − verilen ödüller).
- Aynı kişinin farklı yazılışları (**ALİ YILMAZ / ali yilmaz / Ali Yılmaz**) otomatik **tek kişi** sayılır;
  yazım hataları **🔗 İsim Birleştirme** sayfasından elle birleştirilir. Kayıtlardaki isimler değişmez.
- Net puanı **ödül eşiğine** (varsayılan 300) ulaşan kişiye **🎁 Ödül Ver** → eşik kadar puan düşülür, **Ödül Alanlar**
  listesine geçer. Düşülen puan ödül kaydında saklanır; eşik sonradan değişse de değişmez.
- **🏆 Puan ve Ödül Ayarları** (Yönetim › yalnız ana yönetici): ödül eşiği, 5S tur puanları, öneri değerlendirme modu
  (puanlama tablosu / onaylanınca sabit puan), öneri ve kaizen oranları. Öneri/kaizen kuralı **bugünden itibaren
  onaylananlara** ya da **geriye dönük tüm kayıtlara** uygulanır; her kayda onaylandığı günün kuralı uygulanır.
  Kaydetmeden önce **Etkisini Önizle** mevcut veride kimin puanının nasıl değişeceğini ve eşiği geçen kişi sayısını gösterir.

---

## 4) Panel ve Yönetim

- **📊 Panel** (denetmen + tüm yöneticiler): dönem butonlu (Bu Ay / Son 6 Ay / Bu Yıl / Tüm Zamanlar) tek tablo —
  öneri/kaizen × gelen / değerlendiriliyor / düzeltme / kabul edilen / reddedilen / puan alan kaizen; altta sabit tüm
  zamanlar toplamı; **son 12 ay** grafikleri (öneri: kabul / ret, kaizen: gelen / puan alan); bölümlerin 5S trendi (Excel'e aktarılır).
- **🛠 Yönetim:** **Özet** (yetkiye göre bekleyen işler, 5S durumu, yıllık doğrulanan / beyan edilen kaizen kazancı, aylık grafik, bölüm tablosu), **Kazanç Takibi** (1. ay ölçüm, 3. ay kalıcılık kontrolü, Excel), denetmen hesapları, mentorlar (müdürler; kaizende isteğe bağlı mentor, 5S'te misafir denetmen), ek yöneticiler (yetki kutucukları; yalnız ana yönetici),
  ana yönetici şifresi, değerlendirme rehberini aç / kapat + soru listesi (ana yönetici), **🏭 Bölümler ve Görevler** (ortak listeler, personel) — her bölüm yalnızca yetkisi olana görünür.
- **📋 Görevlerim:** atanan düzeltmeler, kaizene dönüştürme görevleri, planlanan 5S denetimleri, kapatılacak
  aksiyonlar, bugünkü kontrol formu. Değerlendirme yetkili yönetici tüm açık atamaları izler.
- **📜 İşlem Günlüğü** (ana yönetici): yönetici/denetmen işlemleri — kim, ne zaman, ne yaptı.

---

## Roller ve Erişim

**Ana yönetici** sabittir ve tek tam yetkili hesaptır; ek yönetici eklemek/silmek ve işlem günlüğü yalnız ondadır.
**Ek yöneticiler** ana yöneticinin seçtiği alanlarla sınırlıdır (ek yöneticiye tam yetki verilemez):

| Grup | Yetki alanı | Kapsam |
|---|---|---|
| Öneri & Kaizen | **Değerlendirme** | Onay, gerekçeli red, düzeltme isteyip denetmene atama, görev atama, onaylı öneriyi beklemeye alma / uygulanamadı kapatma |
| | **Puanlama** | Onaylanan kayıtlara ★ puan |
| | **Kaizen oylama** | Oylamaya açılan kaizenlere puan oyu (özellik açıkken); müdür / mentor hesabı için tek başına yeterli |
| | **Kayıt düzenle-sil & raporlar** | Düzenleme, silme, silinenleri geri yükleme, Excel |
| Kazanç (€) | **Kazancı görme** | Özet'teki kaizen kazancı, Kazanç Takibi, doğrulanan kazançlar, Kaizen Excel'indeki € sütunları. Kazanç girmek için Puanlama da gerekir |
| 5S | **Bölüm/görev listeleri & denetim planı** | Ortak bölüm listesi (5S'e dahil), bölüm personeli ve ekip liderleri, görev tanımları, denetim tarihi planlama, denetmen/mentor dağıtımı, mentor listesi |
| | **Denetim yapma** | Her bölümün denetimini yapabilir, kontrol formunu doldurabilir |
| | **Denetim revize** | Yapılmış denetimi düzeltme (ödülü işlenmemiş turda). **Denetim silme yalnız ana yöneticide** (geçmiş denetimi olan bölümü silmek de) |
| | **Aksiyon yönetimi** | Her aksiyonu kapatma/silme, aksiyon Excel/ZIP |
| | **5S ödül & raporlar** | Tur ödüllerini işleme, denetim Excel/ZIP, trend Excel |
| Puan & Ödül | **Ödül verme & isim birleştirme** | Ödül ver/sil, kişi gizleme, isim birleştirme, puan raporları |
| Hesaplar | **Denetmen hesapları** | Denetmen ekleme, kullanıcı adı ve şifre, silme |

| | Herkes (girişsiz) | Denetmen | Ek yönetici | Ana yönetici |
|---|---|---|---|---|
| Öneri/kaizen formu, puan listesi, 5S sonuçları, kontrol formları | ✅ | ✅ | ✅ | ✅ |
| 5S aksiyonları | ❌ | Benim Aksiyonlarım + Tüm Aksiyonlar (görüntüleme; yalnız kendininkini kapatır) | ✅ | ✅ |
| Excel / ZIP dosyası indirme | ❌ | ❌ | verilen yetkiyle | ✅ |
| Öneri/kaizen listesi ve detayları, Panel, Reddedilen & Silinen | ❌ | ✅ (görüntüleme) | ✅ | ✅ |
| Kendisine planlanan 5S denetimi, lideri olduğu bölümün aksiyonu ve kontrol formu | ❌ | ✅ | yetkiyle | ✅ |
| Kendisine atanan düzeltme ve kaizene dönüştürme görevi | ❌ | ✅ | — | — |
| Onay/red/düzeltme, puanlama, düzenle/sil, 5S yönetimi, ödül | ❌ | ❌ | verilen yetkiyle | ✅ |
| Ek yönetici yönetimi, işlem günlüğü | ❌ | ❌ | ❌ | ✅ |
| Ana yönetici şifresi | ❌ | ❌ | ❌ | ✅ |

---

## Kurulum ve Çalıştırma

**Gereksinimler:** Node.js **20+** (24 LTS önerilir) ve **MySQL 8** sunucusu.

```bash
npm install
npm start
```

- Bu bilgisayar: **http://127.0.0.1:5000**
- Aynı ağdaki cihazlar: **http://<PC-IP>:5000** (uygulama `0.0.0.0` dinler)

> **Sadece tasarımı çevrimiçi görmek için** (ör. Render): depodaki `Dockerfile` uygulamayı kendi içindeki geçici
> MariaDB ve örnek veriyle açar — harici veritabanı gerekmez. Ayrıntı: DAGITIM.md §11.

### Veritabanı bağlantısı

Bağlantı ayarları öncelik sırasıyla **ortam değişkenlerinden** veya
**`data/db-config.json`** dosyasından okunur:

```json
{ "host": "127.0.0.1", "port": 3306, "user": "yalin", "password": "...", "database": "yalin_uretim" }
```

Veritabanı ve kullanıcıyı bir kez oluşturmak yeterlidir (tablolar uygulama açılışında
kendiliğinden kurulur):

```sql
CREATE DATABASE yalin_uretim CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;
CREATE USER 'yalin'@'localhost' IDENTIFIED BY '<şifre>';
GRANT ALL PRIVILEGES ON yalin_uretim.* TO 'yalin'@'localhost';
```

### Yapılandırma (ortam değişkenleri)

| Değişken | Varsayılan | Açıklama |
|---|---|---|
| `PORT` | `5000` | Dinlenen port |
| `YALIN_DATA_DIR` | `./data` | Veri klasörü (görseller, yedekler, db-config.json) |
| `YALIN_DB_HOST` | `127.0.0.1` | MySQL sunucu adresi |
| `YALIN_DB_PORT` | `3306` | MySQL portu |
| `YALIN_DB_USER` | `yalin` | MySQL kullanıcısı |
| `YALIN_DB_PASSWORD` | — | MySQL şifresi |
| `YALIN_DB_DATABASE` | `yalin_uretim` | Veritabanı adı |
| `YALIN_HTTPS` | kapalı | HTTPS arkasında: çerez `Secure` + HSTS başlığı |
| `YALIN_PROXY` | kapalı | Reverse proxy arkasında: gerçek istemci IP'si (`trust proxy`) |
| `YALIN_YEDEK_DIR` | `data/_yedek_otomatik` | Otomatik yedeklerin yazılacağı klasör (farklı disk önerilir) |

### İnternete açarken (HTTPS)

Uygulama TLS sonlandırmaz — bir reverse proxy (Caddy, nginx…) arkasına koyun ve
`data/config.json` dosyasına şunu ekleyin (veya `YALIN_HTTPS=1 YALIN_PROXY=1`):

```json
{ "https": true, "proxy": true }
```

Bu bayraklarla oturum çerezi yalnızca şifreli bağlantıda taşınır, HSTS başlığı gönderilir ve
hız limitleri/giriş kilidi proxy'nin ilettiği gerçek istemci IP'sine göre çalışır.

### Marka / Logo

Sol üstteki başlık [src/sabitler.js](src/sabitler.js) içindeki `MARKA_ADI` ile ayarlanır.
`static/` klasörüne adında "logo" geçen bir görsel (`logo.png` vb.) koyarsanız otomatik kullanılır.

---

## Veri ve Yedekleme

- Tüm kayıtlar **MySQL** veritabanında tutulur (`yalin_uretim`, utf8mb4 + Türkçe collation).
- Yüklenen fotoğraflar diskte (`data/kaizen_gorseller/`, `data/bes_s_gorseller/`,
  `data/aksiyon_gorseller/`), adları veritabanında.
- **Yüklenen fotoğraflar otomatik işlenir:** EXIF yönü düzeltilir, konum/metadata temizlenir,
  1600 px'e küçültülür (disk + mobil bant genişliği).
- **Uygulama içi otomatik yedek:** açılışta + 6 saatte bir tüm tablolar **ve görseller**
  tek ZIP olarak `data/_yedek_otomatik/yedek_*.zip` dosyasına yazılır (son 15 tutulur).
  Yedek klasörü `YALIN_YEDEK_DIR` ile farklı bir diske/ağ paylaşımına yönlendirilebilir;
  görseller `"yedek_gorseller": false` ile kapsam dışı bırakılabilir.
  Tam sunucu yedeği için ayrıca `mysqldump` önerilir:
  `mysqldump -u yalin -p yalin_uretim > yedek.sql`
- Excel raporları saklanmaz; her indirmede güncel veriden üretilir.

### Testler

```bash
npm test
```

Uçtan uca test paketi ayrı bir veritabanı (`yalin_e2e`) ve geçici veri klasörü kullanır —
canlı veriye dokunmaz. (Bir kez `CREATE DATABASE yalin_e2e` + GRANT gerekir.)

### Eski sistemlerden veri aktarma

- **JSON tabanlı ilk sürümden** (kaynağa yalnızca okuma yapılır):

  ```bash
  node scripts/import-json.js "<eski-uygulama>/data"
  ```

- **SQLite tabanlı sürümden** (`data/yalin.db`):

  ```bash
  npm run migrate
  ```

Eski hash'li şifreler (pbkdf2/scrypt) aynen tanınır — yönetici ve denetmenler mevcut
şifreleriyle giriş yapmaya devam eder (kullanıcı adı ilk açılışta addan verilir; Yönetim'de listelenir).

### Canlı veritabanıyla yeni sürüme geçiş

Mevcut MySQL veritabanı olduğu gibi kullanılır; uygulama ilk açılışta yalnız eksik tablo/kolonları ekler. Önce
**salt-okunur ön kontrol** çalıştırın (veritabanına hiçbir şey yazmaz):

```bash
npm run guncelle                 # sunucuda yalnız kodu günceller; veriler yerinde kalır (DAGITIM.md §8)
npm run gecis-kontrol > on_kontrol.md
```

Güncellemeyi yapacak kişi için adım adım rehber (bilgi toplama, yedek, ön kontrol, geçiş, duman testi, geri dönüş,
tuzaklar): **[GUNCELLEME_REHBERI.md](GUNCELLEME_REHBERI.md)**. Veritabanı geçişinin teknik ayrıntısı:
**[VERITABANI_GECIS.md](VERITABANI_GECIS.md)**.

---

## Güvenlik Özeti

- Şifreler **pbkdf2 (600.000 iterasyon)** ile hash'lenir; düz metin saklanmaz.
- Tüm POST isteklerinde **CSRF token** doğrulaması.
- Girişte **kaba kuvvet koruması** (IP başına 10 dakikada 8 deneme); herkese açık yazma
  uçlarında hız limiti; giriş sonrası yönlendirme yalnız site içi yollara.
- CSRF belirteci sabit zamanlı karşılaştırılır; kullanıcı verisi şablonlarda otomatik kaçışlanır.
- Yüklenen dosyalar uzantı **+ dosya imzası (magic bytes)** ile doğrulanıp **sharp ile
  yeniden kodlanır** (EXIF/konum verisi temizlenir, 1600 px'e küçültülür); görsel servis
  uçları path-traversal korumalıdır.
- Güvenlik başlıkları (CSP, nosniff, X-Frame-Options DENY); oturum çerezi
  HttpOnly + SameSite=Lax, imza anahtarı veritabanında tutulur (koda gömülü değildir).

Ayrıntılar için: **[DEGISIKLIKLER.md](DEGISIKLIKLER.md)** (sürüm notları ve canlıya alma) ·
**[TEKNIK_DOKUMAN.md](TEKNIK_DOKUMAN.md)** (mimari ve iç işleyiş) ·
**[IYILESTIRME_ANALIZI.md](IYILESTIRME_ANALIZI.md)** (mimari ve güvenlik raporu, iyileştirme önerileri) ·
**[GELISTIRME_RAPORU.md](GELISTIRME_RAPORU.md)** (Ekim 2026 sürümünde yapılanlar) ·
**[GUNCELLEME_REHBERI.md](GUNCELLEME_REHBERI.md)** (canlı siteyi güncelleyecek kişi için adım adım rehber) ·
**[VERITABANI_GECIS.md](VERITABANI_GECIS.md)** (canlı veritabanıyla geçiş) ·
**[DAGITIM.md](DAGITIM.md)** (sunucuda devreye alma: sunucu özellikleri, kurulum, HTTPS, yedekleme).
