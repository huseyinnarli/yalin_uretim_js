// Tek komutla güncelleme: yalnız KOD değişir; veritabanı, fotoğraflar ve ayarlar (veri klasörü) yerinde kalır.
//   npm run guncelle              güncelle (yeni sürüm açılmazsa kendiliğinden eskiye döner)
//   npm run guncelle -- --kontrol yalnız bak: ne değişecek, engel var mı (hiçbir şeye dokunmaz)
//   npm run guncelle -- --geri    son güncellemeden önceki koda dön (veriler kalır)
//   node guncelle.js --klasor <yol>   aracı içermeyen eski kurulumu güncellemek için
// Sıra: yeni sürüm geçici klasörde kurulur → salt-okunur veritabanı kontrolü → yedek → servisi durdur → kod → başlat → yokla.
// Servis: veri klasöründeki config.json'da "servis": "YalinUretim" (Windows: net, Linux: systemctl) ya da tam komutlar:
// "durdur_komutu" / "baslat_komutu". Uygulama YALIN_* / PORT ortam değişkenleriyle çalışıyorsa araç da aynılarıyla çalıştırılmalı.
// Yalnız Node'un kendi modüllerini kullanır (kod değişirken node_modules'a bağlı kalmaz).
const { spawnSync } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");

const arg = process.argv.slice(2);
const secenek = (ad) => { const i = arg.indexOf(ad); return i >= 0 ? arg[i + 1] : null; };
const KOK = path.resolve(secenek("--klasor") || path.join(__dirname, ".."));
const VERI = path.resolve(process.env.YALIN_DATA_DIR || path.join(KOK, "data"));
const KAYIT = path.join(VERI, "guncelleme.json");
const PORT = process.env.PORT || 5000;
const DAL = "main";
const WIN = process.platform === "win32";

const yaz = (s) => console.log(s);
class Dur extends Error {}
function calistir(komut, args, { cwd = KOK, env = {}, goster = false, kabuk = false } = {}) {
  const r = spawnSync(komut, args, { cwd, env: { ...process.env, ...env }, encoding: "utf-8", shell: kabuk,
    stdio: goster ? "inherit" : "pipe", maxBuffer: 64 * 1024 * 1024 });
  return { kod: r.status === null ? 1 : r.status, cikti: ((r.stdout || "") + (r.stderr || "") + (r.error ? r.error.message : "")).trim() };
}
function git(...a) {
  const r = calistir("git", a);
  if (r.kod) throw new Dur(`git ${a[0]} başarısız: ${r.cikti}`);
  return r.cikti;
}
function paketKur(cwd) {
  const r = calistir("npm", ["ci", "--omit=dev", "--no-audit", "--no-fund"], { cwd, kabuk: WIN });
  if (r.kod) throw new Error("npm ci başarısız:\n" + r.cikti.slice(-1500));
}
function ayar() {
  try { return JSON.parse(fs.readFileSync(path.join(VERI, "config.json"), "utf-8")); } catch { return {}; }
}
function servisKomutu(is) { // is: "durdur" | "baslat"
  const a = ayar();
  if (a[is + "_komutu"]) return a[is + "_komutu"];
  if (!a.servis) return null;
  if (!/^[\w.@-]+$/.test(a.servis)) throw new Dur('config.json "servis" adı yalnız harf, rakam ve . _ @ - içerebilir.');
  const fiil = is === "durdur" ? "stop" : "start";
  if (WIN) return `net ${fiil} ${a.servis}`;
  return `${process.getuid && process.getuid() === 0 ? "" : "sudo "}systemctl ${fiil} ${a.servis}`;
}
function servis(is) {
  const r = calistir(servisKomutu(is), [], { kabuk: true, goster: true });
  if (r.kod) throw new Error(`Servis komutu başarısız (${is}).`);
}
async function yanitVeriyor() {
  try {
    const r = await fetch(`http://127.0.0.1:${PORT}/`, { redirect: "manual", signal: AbortSignal.timeout(3000) });
    return r.status < 500;
  } catch { return false; }
}
async function bekle(durum, saniye) {
  for (let i = 0; i < saniye; i++) {
    if ((await yanitVeriyor()) === durum) return true;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return false;
}
async function durdur() {
  servis("durdur");
  if (!(await bekle(false, 30))) throw new Error(`Servis durdu denildi ama ${PORT} portu hâlâ yanıt veriyor (PORT doğru mu?).`);
}
async function baslat() {
  servis("baslat");
  if (!(await bekle(true, 60))) throw new Error(`Uygulama 60 saniyede ${PORT} portunda yanıt vermedi.`);
}
// Kodu verilen sürüme getirir; paketler yalnız package-lock.json farklıysa yeniden kurulur
function kodaGec(hedef) {
  const eski = git("rev-parse", "HEAD");
  const paketFarkli = calistir("git", ["diff", "--quiet", eski, hedef, "--", "package-lock.json"]).kod !== 0;
  git("reset", "--keep", hedef);
  if (paketFarkli) { yaz("  Paketler kuruluyor…"); paketKur(KOK); }
}
const kisa = (s) => s.slice(0, 7);

function hazirlikKontrolu() {
  if (calistir("git", ["rev-parse", "--is-inside-work-tree"]).kod) {
    throw new Dur("Bu klasör bir git kopyası değil. İlk geçişi GUNCELLEME_REHBERI.md (Yol A) ile yapın; sonrası bu komutla olur.");
  }
  const degisik = git("status", "--porcelain", "--untracked-files=no");
  if (degisik) throw new Dur("Sunucudaki kodda elle yapılmış değişiklik var; güncelleme bunları ezmemek için durdu:\n" + degisik);
  if (!path.relative(KOK, VERI).startsWith("..") && !path.isAbsolute(path.relative(KOK, VERI))
    && git("ls-files", "--", VERI)) throw new Dur("Veri klasörü git tarafından izleniyor; güncelleme verileri etkileyebilir.");
  if (!fs.existsSync(VERI)) throw new Dur(`Veri klasörü bulunamadı: ${VERI} (YALIN_DATA_DIR doğru mu?)`);
}

function onKontrol(hedef) {
  const gecici = fs.mkdtempSync(path.join(os.tmpdir(), "yalin-yeni-"));
  try {
    git("worktree", "add", "--detach", "--force", gecici, hedef);
    paketKur(gecici);
    const r = calistir(process.execPath, ["scripts/gecis-kontrol.js"], { cwd: gecici, env: { YALIN_DATA_DIR: VERI } });
    if (r.kod) throw new Dur("Veritabanı ön kontrolü geçmedi, güncelleme yapılmadı:\n" + (r.cikti.includes("## Sonuç") ? r.cikti.split("## Sonuç")[1].trim() : r.cikti.slice(-1500)));
  } finally {
    calistir("git", ["worktree", "remove", "--force", gecici]);
    fs.rmSync(gecici, { recursive: true, force: true });
    calistir("git", ["worktree", "prune"]);
  }
}

function yedekAl() {
  const r = calistir(process.execPath, ["-e",
    'require("./src/db").yedekle().then((a)=>{console.log(a?"YEDEK:"+a:"HATA");process.exit(a?0:1)})'], { env: { YALIN_DATA_DIR: VERI } });
  const m = r.cikti.match(/YEDEK:(\S+)/);
  if (r.kod || !m) throw new Dur("Yedek alınamadı, güncelleme yapılmadı:\n" + r.cikti.slice(-1000));
  return m[1];
}

// Kod değişimi: servisi durdur → kod → başlat. Herhangi bir adım başarısızsa eski koda dönülür.
async function degistir(eski, yeni) {
  try {
    yaz("• Servis durduruluyor…"); await durdur();
    yaz(`• Kod ${kisa(eski)} → ${kisa(yeni)}`); kodaGec(yeni);
    yaz("• Servis başlatılıyor…"); await baslat();
  } catch (e) {
    yaz(`\n✗ ${e.message}\n• Önceki sürüme dönülüyor (${kisa(eski)})…`);
    try {
      if (await yanitVeriyor()) await durdur(); else calistir(servisKomutu("durdur"), [], { kabuk: true });
      git("reset", "--keep", eski);
      paketKur(KOK);
      await baslat();
    } catch (e2) {
      throw new Dur(`Önceki sürüme de dönülemedi: ${e2.message}\nElle: git reset --keep ${kisa(eski)} && npm ci, sonra servisi başlatın. Veriler yerinde.`);
    }
    throw new Dur("Güncelleme yapılamadı; site önceki sürümle çalışıyor. Veriler yerinde.");
  }
}

async function main() {
  hazirlikKontrolu();
  const mevcut = git("rev-parse", "HEAD");
  const geri = arg.includes("--geri");
  let hedef;
  if (geri) {
    let k; try { k = JSON.parse(fs.readFileSync(KAYIT, "utf-8")); } catch { throw new Dur("Kayıtlı bir güncelleme yok; dönülecek sürüm bilinmiyor."); }
    if (k.yeni !== mevcut) throw new Dur(`Çalışan sürüm (${kisa(mevcut)}) son güncellemenin sürümü değil; geri dönüş yapılmadı.`);
    hedef = k.onceki;
  } else {
    git("fetch", "--quiet", "origin", DAL);
    hedef = git("rev-parse", "FETCH_HEAD");
    if (hedef === mevcut) return yaz(`✓ Zaten güncel (${kisa(mevcut)}).`);
    if (calistir("git", ["merge-base", "--is-ancestor", mevcut, hedef]).kod) {
      throw new Dur("Sunucudaki kod GitHub'daki ana dalın geçmişinde yok; otomatik güncelleme yapılmadı.");
    }
    yaz(`Gelecek değişiklikler (${kisa(mevcut)} → ${kisa(hedef)}):\n${git("log", "--format=  - %s", `${mevcut}..${hedef}`)}\n`);
    yaz("• Yeni sürüm geçici klasörde hazırlanıyor, veritabanı salt-okunur denetleniyor (site çalışmaya devam eder)…");
    onKontrol(hedef);
    yaz("  ✓ Engel yok.");
  }
  if (arg.includes("--kontrol")) return yaz("Yalnız kontrol yapıldı; hiçbir şey değişmedi.");
  if (!servisKomutu("durdur") || !servisKomutu("baslat")) {
    throw new Dur(`Servis tanımlı değil. ${path.join(VERI, "config.json")} dosyasına servis adını ekleyin, ör. {"servis": "${WIN ? "YalinUretim" : "yalin"}"}`);
  }
  if (!(await yanitVeriyor())) throw new Dur(`Site şu an ${PORT} portunda yanıt vermiyor. Önce çalışır hâle getirin ya da PORT'u verin; güncelleme yapılmadı.`);
  yaz("• Yedek alınıyor…"); yaz(`  ✓ ${yedekAl()}`);
  await degistir(mevcut, hedef);
  if (geri) fs.rmSync(KAYIT, { force: true });
  else fs.writeFileSync(KAYIT, JSON.stringify({ onceki: mevcut, yeni: hedef, zaman: new Date().toISOString() }, null, 2));
  yaz(`\n✓ ${geri ? "Önceki sürüme dönüldü" : "Güncellendi"} (${kisa(hedef)}). Veritabanı, fotoğraflar ve ayarlar yerinde.`);
  if (!geri) yaz("  Sorun olursa: npm run guncelle -- --geri");
}

main().catch((e) => { console.error("\n✗ " + (e instanceof Dur ? e.message : e.stack)); process.exit(1); });
