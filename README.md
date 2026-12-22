# alideniz.me

Ali Deniz Tartma'nın kişisel sitesi. Derleme adımı yok, GitHub Pages üzerinde doğrudan çalışır.

- `index.html`: sayfa, metinler (TR/EN), kaydırma ve tema düğmesi
- `js/deniz.js`: gökyüzünden dibe tek parça, gerçek zamanlı 3D deniz. Gündüz ve gece renkleri `TEMA` dizisinde.
- `js/three.*.min.js`: three.js 0.180 (MIT)
- `film/`: ekran kartını kullanamayan cihazlar için aynı denizin hazır resimleri (`gunduz-*` açık tema, `gece-*` koyu tema, `-dik` telefon)
- `fonts/`: Bricolage Grotesque, Manrope, DM Mono (OFL)
- `mixtape/`, `.well-known/`: ADTMusic davet bağlantıları

Yerelde denemek için `python3 -m http.server` çalıştırıp `http://localhost:8000` adresini aç.
