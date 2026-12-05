# RunIcon: druga próba kalibracji
Niezależna symulacja, nie te same dane co poprzednie porównanie. 6000 syntetycznych kontaktów, 24 urządzenia treningowe, 75 epok globalnego modelu 12 współczynników. Dwa testy po 1200 tras na osobnych symulowanych telefonach; nie uczono na etykietach tras testowych. Personalizacja używa tylko 9 znanych punktów kalibracyjnych po 3 kontakty, 100 iteracji na urządzenie. Podwójny pomiar uśrednia dwa kontakty na każdym końcu trasy. Poziom wybierany bez szumu. Testowane tylko końce pojedynczego ruchu wieży i skoczka.
 
| Wariant | Nowe urządzenia | Silny szum i zniekształcenie |
|---|---:|---:|
| Zaokrąglenie, 1 pomiar | 260/1200 | 37/1200 |
| Model globalny, 1 pomiar | 209/1200 | 37/1200 |
| Kalibracja, 1 pomiar | 780/1200 | 341/1200 |
| Zaokrąglenie, 2 pomiary | 290/1200 | 43/1200 |
| Kalibracja, 2 pomiary | 1016/1200 | 520/1200 |

W najlepszym wariancie wciąż 33 i 167 ruchów poprawnych geometrycznie, lecz niezamierzonych. Powtórzenie pomiaru to dodatkowy wysiłek; poprawy w użyteczności nie mierzono. Siedem niezależnie opisanych przypadków zgodności z jedną publiczną instrukcją przeszło, nie jest to dowód, że w trybie własnym można odgadnąć intencję. Używać dokładnego wyboru współrzędnych i podglądu, nie automatycznego zatwierdzania. Nie jest to uwierzytelnianie. Nie używano kont, prawdziwych telefonów, haseł, danych osobowych ani GPU. V6 dotyczy tekstu, więc nie jest zbiorem etykiet dotykowych dla tego eksperymentu. 
`node train.js` odtwarza 133 rekordy (epoki, końcowe wyniki każdego dopasowania, wyniki na każdym urządzeniu, podsumowania i testy zgodności). Nie zapisywano surowych gestów ani danych per pojedyncza próba.
