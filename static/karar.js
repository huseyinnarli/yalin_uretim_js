// Karar kutusu (detay sayfası, partials/karar_kutusu.ejs): seçilen karara ait formu, öneri onayında da seçilen
// "sonra" adımına ait alanları açar ve yalnız açık alanları zorunlu yapar (sunucu ayrıca denetler).
// Betik yoksa bütün formlar açık görünür. Sağdaki rehber (static/degerlendirme.js) window.kararAktar ile buraya aktarır.
(function () {
  var kutu = document.getElementById("karar");
  if (!kutu) return;
  kutu.classList.add("js");
  var DUGME = { gorev: "Onayla ve görevi ata", kaizen: "Onayla ve kaizen formunu aç", havuz: "Onayla ve havuza al" };

  function zorunlu(el, acik) {
    el.required = acik;
    // Takvim (flatpickr) asıl kutuyu gizleyip görünen bir kopya koyar; zorunluluk ona da işlenir
    if (el._flatpickr && el._flatpickr.altInput) el._flatpickr.altInput.required = acik;
  }

  function kararGoster() {
    var sec = kutu.querySelector('input[name="karar_sec"]:checked');
    kutu.dataset.secim = sec ? sec.value : "";
    kutu.querySelectorAll(".karar-form").forEach(function (f) {
      f.classList.toggle("acik", !!sec && f.dataset.karar === sec.value);
    });
  }

  function yolGoster(form) {
    var s = form.querySelector('input[type="radio"][name="sonra"]:checked');
    var v = s ? s.value : "";
    form.querySelectorAll(".karar-alanlar[data-sonra]").forEach(function (a) {
      var acik = a.dataset.sonra === v;
      a.classList.toggle("acik", acik);
      a.querySelectorAll("[data-zorunlu]").forEach(function (el) { zorunlu(el, acik); });
    });
    var yazi = form.querySelector(".karar-dugme span");
    if (yazi && form.dataset.karar === "onay") yazi.textContent = DUGME[v] || "Onayla";
  }

  kutu.addEventListener("change", function (ev) {
    if (ev.target.name === "karar_sec") kararGoster();
    if (ev.target.name === "sonra" && ev.target.type === "radio") yolGoster(ev.target.form);
  });

  // Rehberden aktarım: karar = onay | duzelt | red; metin: not / red nedeni; sonra: gorev | kaizen | havuz (onayda)
  window.kararAktar = function (karar, metin, sonra) {
    var r = kutu.querySelector('input[name="karar_sec"][value="' + karar + '"]');
    if (!r || r.disabled) return false;
    r.checked = true;
    kararGoster();
    var form = kutu.querySelector('.karar-form[data-karar="' + karar + '"]');
    var alan = form && form.querySelector(karar === "red" ? 'textarea[name="red_nedeni"]' : 'textarea[name="revize_notu"]');
    if (alan && metin && karar !== "onay") alan.value = metin;
    if (form && karar === "onay" && sonra) {
      var y = form.querySelector('input[name="sonra"][value="' + sonra + '"]');
      if (y && !y.disabled) { y.checked = true; yolGoster(form); }
    }
    kutu.classList.remove("vurgu"); void kutu.offsetWidth; kutu.classList.add("vurgu");
    kutu.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    var odak = karar === "duzelt" ? form.querySelector("select") : (karar === "red" ? alan : form && form.querySelector('input[name="sonra"]:checked, input[name="sonra"]'));
    if (odak) setTimeout(function () { odak.focus({ preventScroll: true }); }, 400);
    return true;
  };
  window.kararVarMi = function (karar) {
    var r = kutu.querySelector('input[name="karar_sec"][value="' + karar + '"]');
    return !!r && !r.disabled;
  };

  // Takvim betiği (footer) yüklendikten sonra başlat: tarih kutularının görünen kopyası o zaman oluşur
  function basla() {
    kararGoster();
    kutu.querySelectorAll('.karar-form[data-karar="onay"]').forEach(yolGoster);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", basla); else basla();
})();
