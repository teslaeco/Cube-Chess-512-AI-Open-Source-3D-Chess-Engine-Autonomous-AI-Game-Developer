# RunIcon: 10 minut uczenia na H100 PCIe

6 grudnia 2026, 01:01:04–01:11:04 UTC. NVIDIA H100 PCIe, CUDA 12.8.1, PyTorch 2.8.0+cu128. 600,020 s pomiaru zdarzeniami CUDA (sumowane odcinki między zdarzeniami dla grup kroków; nie czas samych jąder), 600,546 s zegara w pętli treningowej, 176 608 kroków po 4096 wygenerowanych przykładów, łącznie 723 386 368 przetworzonych próbek syntetycznych. Nie jest to liczba unikatowych danych z prawdziwych urządzeń.

Na osobnym syntetycznym holdoucie 32 768 trajektorii:
- ostatnia obserwacja: RMSE końca 0,20849;
- liniowa metoda najmniejszych kwadratów: 0,11316;
- trenowany model: 0,10601, czyli o 6,31% mniej błędu względem metody liniowej;
- 95. percentyl błędu końca: 0,17211.

To błąd współrzędnych syntetycznego generatora, nie odsetek poprawnych haseł ani ocena zabezpieczenia. Brak danych osobowych, prawdziwych haseł i testów na fizycznych telefonach. Nie zmieniano logowania ani nie wdrażano modelu. Plik wag nie został wyeksportowany; jego SHA-256 odnotowano w logu.

Uruchomiono tymczasowy pod bez publicznych portów i bez doładowania. Zatrzymanie zweryfikowano w panelu. Wyświetlane saldo konta spadło o około 0,51 USD w tym czasie, łącznie z pozostałym użyciem; nie jest to wyodrębniona faktura za pod. W publicznym pełnym logu usunięto tylko identyfikator GPU. Surowy log zachowano osobno.
