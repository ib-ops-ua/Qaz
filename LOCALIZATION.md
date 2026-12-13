# 70 локалізацій
Додаткова вимога власника розширює розділ 38 початкового ТЗ. Пріоритет — основні державні мови країн Європи та колишніх республік СРСР, скандинавські мови, Індія й інші азійські ринки. Дві англійські локалі, обидва стандарти норвезької і дві писемності китайської пораховані окремо. Усі регіональні мови Європи та Азії до цього списку не входять.

Джерело — localization/catalog.txt. Рядки розділено вертикальною рискою, порядок полів визначено у tools/locales.js. Запусти node tools/locales.js і переглянь різницю strings.json. Не переставляй рядки без міграції числових ідентифікаторів. Переклади попередні. Автотест перевіряє структуру, вибір і відновлення. Потрібна вичитка носіями, перевірка складного письма, RTL і системних шрифтів на Android. Для мов з письмом справа наліво Canvas змінює напрям тексту, повного віддзеркалення інтерфейсу ще немає.

| № | Код | Назва |
|---|---|---|
| 1 | uk | Українська |
| 2 | en-US | English (US) |
| 3 | en-GB | English (UK) |
| 4 | de | Deutsch |
| 5 | fr | Français |
| 6 | it | Italiano |
| 7 | es | Español |
| 8 | pt-PT | Português |
| 9 | pl | Polski |
| 10 | nl | Nederlands |
| 11 | da | Dansk |
| 12 | sv | Svenska |
| 13 | nb | Norsk bokmål |
| 14 | nn | Norsk nynorsk |
| 15 | fi | Suomi |
| 16 | is | Íslenska |
| 17 | fo | Føroyskt |
| 18 | et | Eesti |
| 19 | lv | Latviešu |
| 20 | lt | Lietuvių |
| 21 | cs | Čeština |
| 22 | sk | Slovenčina |
| 23 | sl | Slovenščina |
| 24 | hr | Hrvatski |
| 25 | bs | Bosanski |
| 26 | cnr | Crnogorski |
| 27 | sr | Српски |
| 28 | mk | Македонски |
| 29 | bg | Български |
| 30 | ro | Română |
| 31 | hu | Magyar |
| 32 | el | Ελληνικά |
| 33 | sq | Shqip |
| 34 | mt | Malti |
| 35 | ga | Gaeilge |
| 36 | cy | Cymraeg |
| 37 | lb | Lëtzebuergesch |
| 38 | ca | Català |
| 39 | eu | Euskara |
| 40 | gl | Galego |
| 41 | be | Беларуская |
| 42 | ru | Русский |
| 43 | hy | Հայերեն |
| 44 | ka | ქართული |
| 45 | az | Azərbaycanca |
| 46 | kk | Қазақша |
| 47 | ky | Кыргызча |
| 48 | uz | O‘zbekcha |
| 49 | tg | Тоҷикӣ |
| 50 | tk | Türkmençe |
| 51 | tr | Türkçe |
| 52 | hi | हिन्दी |
| 53 | bn | বাংলা |
| 54 | ta | தமிழ் |
| 55 | te | తెలుగు |
| 56 | ur | اردو |
| 57 | zh-Hans | 简体中文 |
| 58 | zh-Hant | 繁體中文 |
| 59 | ja | 日本語 |
| 60 | ko | 한국어 |
| 61 | vi | Tiếng Việt |
| 62 | th | ไทย |
| 63 | id | Bahasa Indonesia |
| 64 | ms | Bahasa Melayu |
| 65 | fil | Filipino |
| 66 | ar | العربية |
| 67 | he | עברית |
| 68 | fa | فارسی |
| 69 | rm | Rumantsch |
| 70 | mr | मराठी |

0.1.2 • За відсутності профілю гра читає мову ОС або браузера. Невідома локаль переходить до en-US. Вибір із профілю має пріоритет. Кнопки для фінської і філіппінської тепер FI і FIL, а для китайської — 简 і 繁. RTL змінює порядок предметів на таці та кнопок дій. Координати головоломки залишаються сталими.

2.1 ships 74 draft locale options. IDs 70–73 are pt-BR, gu, pa (Gurmukhi), sr-Latn, appended to avoid renumbering earlier saves. Punjabi in Arabic script is not covered. Last page has four valid buttons. Confirm fonts and phrasing on hardware.
