// Değerlendirme rehberi (detay sayfası, sağ panel): cevaplardan Reddet / Düzeltme iste / Onayla önerisini gösterir ve
// "aktar" ile Karar kutusuna taşır (static/karar.js → window.kararAktar). Bağlayıcı değildir; karar Karar kutusunda verilir.
// Kural src/degerlendirme.js ile aynı: ret > (cevapsız → bekle) > düzeltme > onay.
(function () {
  var kok = document.getElementById("dgf");
  if (!kok) return;
  var ad = kok.dataset.ad, toplam = Number(kok.dataset.soruSayisi);
  var KARAR = {
    red: { ad: "Reddet", aci: -60 }, duzelt: { ad: "Düzeltme iste", aci: 0 },
    onay: { ad: "Onayla", aci: 60 }, bekle: { ad: "Değerlendiriliyor", aci: 0 },
  };
  var $ = function (s) { return kok.querySelector(s); };

  function hesapla() {
    var r = { red: [], duzelt: [], not: [], ok: 0, bos: [], sonra: null };
    kok.querySelectorAll(".dgf-soru").forEach(function (fs) {
      var secili = Array.prototype.slice.call(fs.querySelectorAll("input:checked"));
      var no = fs.dataset.no, e = null, girdi = null;
      if (fs.hasAttribute("data-coklu")) {
        if (secili.length) {
          var hic = secili.filter(function (i) { return i.value === "hicbiri"; });
          if (secili.length > hic.length) e = "ok"; else { e = "duzelt"; girdi = hic[0]; }
        }
      } else if (secili.length) { girdi = secili[0]; e = girdi.dataset.etki; }
      if (e) fs.dataset.etki = e; else delete fs.dataset.etki;
      var ipucu = fs.querySelector(".dgf-ipucu");
      // Cevapsızken "Bak: …" (kayıtta nereye bakılır), cevaplıyken seçilen seçeneğin tanımı
      if (ipucu) ipucu.textContent = !fs.hasAttribute("data-coklu") && girdi ? (girdi.dataset.aciklama || "") : (secili.length ? "" : fs.dataset.bak || "");
      if (girdi && girdi.dataset.sonra && r.sonra !== "kaizen") r.sonra = girdi.dataset.sonra;
      if (!e) r.bos.push(no);
      else if (e === "ok") r.ok++;
      else { if (e === "not") r.ok++; r[e].push({ no: no, m: girdi.dataset.mesaj }); }
    });
    r.k = r.red.length ? "red" : r.bos.length ? "bekle" : r.duzelt.length ? "duzelt" : "onay";
    r.gecici = r.k === "bekle" && r.duzelt.length ? "duzelt" : null;
    return r;
  }

  function metin(r) {
    if (r.k === "red") return r.red.map(function (x) { return x.m; }).join(" ");
    if (r.k === "duzelt") return "Lütfen: " + r.duzelt.map(function (x) { return x.m; }).join(" ");
    return "";
  }

  function ciz() {
    var r = hesapla(), K = KARAR[r.k];
    kok.dataset.karar = r.k;
    $(".dgf-ibre").style.transform = "rotate(" + K.aci + "deg)";
    kok.querySelectorAll(".dgf-bolge").forEach(function (b) {
      b.classList.toggle("aktif", r.k === b.dataset.bolge || r.gecici === b.dataset.bolge);
    });
    var cevap = toplam - r.bos.length;
    $('[data-say="cevap"]').textContent = cevap;
    $(".dgf-cubuk span").style.width = (100 * cevap / toplam) + "%";
    $(".dgf-karar").textContent = K.ad;
    $(".dgf-ozet").textContent = {
      red: ad + " reddedilir; kalan sorulara bakmaya gerek yok.",
      duzelt: r.duzelt.length + " eksik tamamlanınca yeniden değerlendirilir.",
      onay: r.not.length ? "Bütün kriterler uygun; ek not var." : "Bütün kriterler uygun.",
      bekle: cevap ? (r.gecici ? "Şimdilik düzeltme yönünde. " : "") + "Kalan: " + r.bos.join(", ")
                   : "Soruları cevaplayın; karar kendiliğinden çıkar.",
    }[r.k];
    ["ok", "duzelt", "red"].forEach(function (k) { $('[data-say="' + k + '"]').textContent = k === "ok" ? r.ok : r[k].length; });
    var ul = $(".dgf-nedenler");
    ul.textContent = "";
    [["red", "✕"], ["duzelt", "!"], ["not", "i"]].forEach(function (p) {
      r[p[0]].forEach(function (x) {
        var li = document.createElement("li"), s = document.createElement("span"), t = document.createElement("span"), b = document.createElement("b");
        s.className = "dgf-i dgf-i-" + p[0]; s.textContent = p[1];
        b.textContent = x.no + " · ";
        t.appendChild(b); t.appendChild(document.createTextNode(x.m));
        li.appendChild(s); li.appendChild(t);
        ul.appendChild(li);
      });
    });
    var btn = $(".dgf-aktar"), hedef = r.k !== "bekle" && window.kararVarMi && window.kararVarMi(r.k);
    btn.hidden = !hedef;
    btn.textContent = { red: "Reddet", duzelt: "Düzeltme iste", onay: "Onayla", bekle: "" }[r.k] + " → Karar kutusuna aktar";
    return r;
  }

  $(".dgf-aktar").addEventListener("click", function () {
    var r = hesapla();
    if (r.k !== "bekle" && window.kararAktar) window.kararAktar(r.k, metin(r), r.sonra);
  });

  $(".dgf-temizle").addEventListener("click", function () {
    kok.querySelectorAll(".dgf-soru input").forEach(function (i) { i.checked = false; });
    ciz();
  });

  kok.addEventListener("change", function (ev) {
    var i = ev.target;
    if (i.type === "checkbox" && i.checked) { // "Hiçbiri" diğer seçeneklerle birlikte seçilemez
      var fs = i.closest(".dgf-soru");
      fs.querySelectorAll("input").forEach(function (x) {
        if (x !== i && (i.value === "hicbiri" || x.value === "hicbiri")) x.checked = false;
      });
    }
    ciz();
  });
  ciz();
})();
