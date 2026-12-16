# Архітектура

```
data/levels.json, data/meta.json ──┐
art/sprites.webp + sprites.json ───┤
                                   ▼
   web/engine.js  ⇆ (парність) ⇆  src/engine.gd     ← правила, без малювання й часу
        │                               │
   web/board.js                    src/board_view.gd ← відтворення кроків, ввід на полі
   web/screens.js                  src/ui.gd          ← екрани, вікна, мета, потік гри
   web/fx.js, base.js, main.js     src/fx.gd, paint.gd, main.gd
   web/live.js                     src/live.gd, store.gd ← події, крамничка, покупки
                                   src/remind.gd      ← нагадування (плагін Android)
        │                               │
   preview/Picnic.html             Android APK (CI)
```

## Правила (engine)
- Стан — звичайні масиви (`item`, `ids`, `basket`, `cream`, `exists`), тож його можна зберегти в JSON і відновити посеред рівня.
- Хід (`swap`, `tap`, `tool`) одразу змінює стан і повертає список **кроків**: `swap`, `clear` (події з часом `d`: pop, merge, make, fire, basket, cream, goal, line, blast, fly, beam, exit), `fall` (переміщення та нові фішки), `shuffle`.
- Хвилі: збіги → бонуси в черзі за часом → падіння → нові збіги, доки поле не заспокоїться. Якщо ходів немає — перемішування.
- Генератор випадковості — xorshift32 з однаковим порядком викликів у JS і GDScript.

## Парність клієнтів
`tests/parity.js` записує 30 партій (свопи, бонуси, інструменти, святкування) у `tests/fixtures/parity.json`. `tests/parity.gd` програє їх у Godot і порівнює відбиток стану після кожної дії. Будь-яка зміна правил вимагає змін в обох файлах і нового запису (`node tests/parity.js --write`).

## Клієнти
- Малюють усе самі: HTML — на canvas, Godot — у трьох шарах `_draw()` (під полем, фішки з маскою клітинок, інтерфейс зверху). Однакові координати й розміри, тож вигляд збігається.
- Вид поля відстає від правил: він програє кроки з анімацією, а після кожного ходу звіряється зі станом (`sync`).
- Збереження: `localStorage` (HTML) і `user://picnic_v4.json` (Godot), версія 4.
- Код перенесення: `PIKNIK4-<fnv1a32 тіла>-<base64 JSON профілю без поточного рівня>`. Обидва клієнти пишуть і читають той самий формат (`PK.exportCode`/`readCode`, `main.export_code`/`read_code`).
- Музика: HTML грає `art/music/*.mp3` (точна довжина петлі — `loops.json`), Godot — `*.ogg`; mp3 до APK не потрапляють.
- HTML знижує щільність пікселів (2,5 → 2 → 1,5), якщо кадри тривають довше ~28 мс три секунди поспіль.
- QA-режим Godot: `godot --rendering-driver opengl3 --resolution 390x844 -- --qa=ТЕКА` проходить сценарій і зберігає знімки екрана.
