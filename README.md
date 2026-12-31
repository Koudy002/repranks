# RepRanks

Počítadlo opakování přes kameru s herními ranky. Dřepy, kliky, sedy-lehy a panáci.

**Aplikace:** https://koudy002.github.io/repranks/

## Instalace na plochu
- **Windows / Mac (Chrome, Edge):** ikona instalace v adresním řádku, nebo tlačítko *Nainstalovat*.
- **Android (Chrome):** menu ⋮ → *Přidat na plochu / Nainstalovat aplikaci*.
- **iPhone (Safari):** Sdílet → *Přidat na plochu*.

## Spuštění na vlastním počítači
`python -m http.server 8000` a otevři `http://localhost:8000`. Dvojklik na `index.html` nefunguje.

## Soukromí
Obraz z kamery se zpracovává jen v zařízení. Postup se ukládá v prohlížeči.
Při prvním cvičení se stáhne knihovna a model MediaPipe (potřeba internet), potom se berou z mezipaměti.

## Testy
`npm test`
