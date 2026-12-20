# Tetris

Online oyna: **[Kaanefebaskan.github.io/tetris](https://Kaanefebaskan.github.io/tetris/)**


Tarayicida calisan klasik Tetris. Tek klasor, sifir bagimlilik: `index.html` dosyasini acman yeterli.

## Calistirma

```bash
git clone https://github.com/Kaanefebaskan/tetris.git
cd tetris
start index.html   # Windows / open index.html (macOS) / xdg-open (Linux)
```

## Oynanis

| Tus | Islev |
| --- | ----- |
| `←` `→` | Kaydir |
| `↑` / `Z` | Cevir |
| `↓` / `S` | Yavaslat |
| `Bosluk` | Sert birak |
| `P` / `Esc` | Duraklat |
| `R` | Yeniden baslat |

Klasik puanlama: 1 / 2 / 3 / 4 satir = 100 / 300 / 500 / 800 x seviye. Yumusak dusus +1, sert birakisma hucre basi +2. Her 10 satirda seviye atlar, dusme hizi artar. En yuksek skor tarayicida saklanir.

## Ozellikler

- 10x20 tahta, 7 standart parca, torba (7-bag) dagitimi
- Catisma + donus denemesi (kick) mantigi, hayalet parca onizlemesi
- NES tarzi 8-bit ses motoru: Web Audio ile anlik sentezlenen
  Korobeiniki melodisi ve efektler (harici ses dosyasi yok)
- Sesi ac/kapa; tercih localStorage'da hatirlanir
- Node ile calisan sahte-DOM testleri (`test/` klasoru)

```bash
node test/test-game.js     # oyun kurallari + butunlesiklik
node test/test-sfx.js      # ses motoru
```

## Lisans

MIT
