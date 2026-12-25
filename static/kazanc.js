// Kazanç doğrulama formu: "parasal değil" seçilince tutar gizlenir; aylık kazanç × 12 − harcama hesabı tutara ve nota yazılır.
(function () {
    function oku(v) { // sunucudaki paraOku ile aynı yazım: 1.250,50 ya da 1250.5
        v = String(v || '').replace(/[€\s]/g, '');
        if (!v) return null;
        if (v.indexOf(',') >= 0) v = v.replace(/\./g, '').replace(',', '.');
        else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, '');
        return /^\d+(\.\d+)?$/.test(v) ? Number(v) : null;
    }
    function yaz(n) { return n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    document.querySelectorAll('.kd-form').forEach(function (f) {
        var tur = f.querySelector('.kd-tur'), aylik = f.querySelector('.kd-aylik'), harcama = f.querySelector('.kd-harcama');
        var tutar = f.querySelector('.kd-tutar'), notu = f.querySelector('textarea');
        function turDegisti() {
            var gizli = tur.value === 'parasal_degil';
            f.querySelectorAll('.kd-para, .kd-kalici, .kd-kontrol').forEach(function (e) { e.hidden = gizli; });
        }
        function hesapla() {
            var a = oku(aylik.value), h = harcama.value.trim() ? oku(harcama.value) : 0;
            if (a === null || h === null) return;
            var sonuc = Math.max(0, a * 12 - h);
            tutar.value = yaz(sonuc);
            var satir = 'Hesap: ' + yaz(a) + ' × 12 − ' + yaz(h) + ' = ' + yaz(sonuc) + ' €' + (a * 12 < h ? ' (harcama kazancı aştı)' : '');
            var kalan = notu.value.split('\n').filter(function (s) { return s.indexOf('Hesap: ') !== 0; }).join('\n').trim();
            notu.value = (kalan ? kalan + '\n' : '') + satir;
        }
        tur.addEventListener('change', turDegisti); turDegisti();
        aylik.addEventListener('input', hesapla); harcama.addEventListener('input', hesapla);
    });
    // Kayıttan sonra #k-<no> satırı açık gelsin
    var hedef = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (hedef && hedef.classList.contains('kt-satir')) hedef.scrollIntoView({ block: 'center' });
})();
