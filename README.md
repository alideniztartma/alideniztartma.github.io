# alideniz.me

Ali Deniz Tartma'nın kişisel sitesi. Derleme adımı yok, GitHub Pages üzerinde doğrudan çalışır.

- `index.html`: sayfa, metinler (TR/EN) ve kaydırma. Her bölümün `data-v` değeri hangi deniz sahnesini kullandığını söyler.
- `js/deniz.js`: gerçek zamanlı 3D deniz, tekne, robot ve su altı. Renk, güneş ve kamera ayarları `G` nesnesinde.
- `js/three.*.min.js`: three.js 0.180 (MIT)
- `film/`: ekran kartını kullanamayan cihazlar için aynı sahnelerin hazır video ve resimleri
- `fonts/`: Bricolage Grotesque, Manrope, DM Mono (OFL)
- `mixtape/`, `.well-known/`: ADTMusic davet bağlantıları

Yerelde denemek için `python3 -m http.server` çalıştırıp `http://localhost:8000` adresini aç.
