# RunIcon × Cube Chess 512: test rozpoznawania, nie logowania

Pomysł Sebastiana Laskowskiego: własna animowana ikona 2D lub mikromodel 3D, przypięty do pola na jednym z ośmiu poziomów. Sekwencja może mieć znaczniki, na przykład dwie ikony, i ruch figury. Warianty wyglądu: kolor, krawędzie, tekstura i symbol; ich wygląd nie jest kluczem kryptograficznym.

## Test CPU
- 6000 syntetycznych gestów, 80 epok, kalibrator 12 wag; seed 5122026. Dwa testy po 1200 prób, oddzielne ziarna i niedostępne style. Poziom wybierany bez szumu. Testowano dwa końce pojedynczego ruchu, wieżę i skoczka na abstrakcyjnej planszy. Nie testowano ikon, rozpoznawania tekstur, przebiegu środka gestu, pozostałych figur ani reguł realnej rozgrywki, takich jak blokowanie figur.
- Nowe style: poprawna cała trasa 235/1200 (19,58%) → 400/1200 (33,33%). Silniejsza zmiana pomiaru: 59/1200 (4,92%) → 73/1200 (6,08%).
- Legalny, lecz niezamierzony ruch w modelu po treningu: 171/1200 i 287/1200. Zgodność z regułą ruchu nie dowodzi intencji. **Nie wdrażać automatycznego zatwierdzania na podstawie tej metody.**
- 9/9 deterministycznych przypadków kontraktu: wzór sam, brak ważnego potwierdzenia, potwierdzenie innej operacji i użyte potwierdzenie nie wystarczyły. Zasymulowano sygnał weryfikatora; to nie jest implementacja ani test WebAuthn.
- Brak ruchu do systemu logowania, GPU/H100, danych osobowych, prawdziwych haseł i testów użytkowników.
- Dwa niezależne, idealnie losowe pola dają najwyżej log2(512²) = 18 bitów przed uwzględnieniem ograniczeń i zachowania ludzi. Identyczność grafiki, zrzutu lub animacji nie jest dowodem posiadania klucza.

## Porównanie ról
- Pieczęć RunIcon: wyróżnik i gest użytkownika, w następnym prototypie wybór pola z podglądem i korektą zamiast zgadywania. Opcja tekstowa/klawiaturowa, kontrast i wyłączenie animacji; kolor nie może być jedyną wskazówką.
- WebAuthn: właściwe uwierzytelnienie przy rejestracji i logowaniu; dla poufnej operacji jednorazowe świeże potwierdzenie powiązane na serwerze z konkretną akcją. Klucz prywatny zostaje u dostawcy passkey / w urządzeniu, nie w grafice ani w logach. Odzyskiwanie konta nie może opierać się na ikonie.
- Piiranha v1 i OpenAI Privacy Filter: wykrywanie danych osobowych w tekście, nie uwierzytelnianie. Nie przeliczamy wyników PII na trafność gestów; OpenAI Privacy Filter nie uruchamiano w tym eksperymencie.
- Przejście z gpt-5.5-cyber-preview do modelu dostępnego w zatwierdzonej konfiguracji Daybreak dotyczy wewnętrznych prac obronnych. GPT-5.6 Cyber wymaga Red, GPT-6 Cyber osobnej zgody. Nie testowano ich na koncie ani nie wbudowywano w publiczne logowanie.

Źródła: [W3C WebAuthn 3](https://www.w3.org/TR/2026/REC-webauthn-3-20260825/), [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html), [OpenAI Daybreak](https://help.openai.com/en/articles/20001258-openai-daybreak-trusted-access), [OpenAI Privacy Filter](https://huggingface.co/openai/privacy-filter).

`node train.js` odtwarza kompletny strumień JSON Lines; uruchomiono eksperyment dwukrotnie z identycznym wynikiem. `run.jsonl` zawiera wszystkie zdarzenia poza oceną pojedynczych prób, której pełny zapis jest w `eval-*.csv`. Identyfikatory są wyłącznie indeksami rekordów syntetycznych. `weights.json` zawiera 12 współczynników.
