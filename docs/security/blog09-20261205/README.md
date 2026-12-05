# WORLDIFACT Blog 09 — rozszerzona próba obronna

Dwie powtarzalne próby CPU z 5 grudnia 2026 r. To nie jest certyfikat, test penetracyjny live ani pomiar odporności na omijanie zabezpieczeń. Nie było GPU, prawdziwych haseł, danych osobowych ani dostępu do realnych zasobów. Publikujemy pełne logi tych przebiegów, wagi, hashe i kod; nie publikujemy surowych przykładów, wartości sekretów ani zrzutu z 2024 r.

## Brama autoryzacji przed pobraniem danych

Na 1000 syntetycznych scenariuszy model z interakcjami cech podał 995 poprawnych etykiet; prosty liniowy 933. Model z interakcjami dał 0 błędnych zezwoleń na 985 przypadków wymagających blokady lub przeglądu, ale pięć przypadków wymagających blokady odesłał do przeglądu. Brama reguł przeszła 32 osobno oznaczone przypadki, a w symulacji żadna z 1016 blokowanych operacji nie wywołała pobrania danych. Etykiety testu 1000 wylosowanych rekordów wynikają z tej samej polityki, więc to test spójności, nie niezależny dowód ochrony.

## V6: kierowanie próśb o minimalizację

Użyliśmy ośmiu syntetycznych szablonów prywatności z przypiętego V6 (bd87416d9fec1bf24bce6e794c879d6174d614f8). Repozytorium zawiera generator oraz statystyki, nie 40 000 gotowych wierszy w przeglądarce. Wygenerowaliśmy 800 rekordów z 27 unikatowymi układami; użyliśmy celu i abstrakcyjnych nagłówków, nie treści bloków ani danych osób. Na ręcznie przygotowanych przykładach wynik wyniósł 23/24 przy znanych nagłówkach i 11/24 po zmianie nazw nagłówków. Wniosek: nadmierne dopasowanie; bez wdrożenia. Dane CH dotyczą szachów/Unreal, nie mają potrzebnych etykiet; zasada autorytatywnego serwera jest przydatna, dane nie zostały użyte.

## Co wdrażać, co porównywać

- Przed odczytem serwer i baza sprawdzają konto, zakres i ważność zgody oraz ograniczają wielkość zwracanych danych. Model nie przyznaje dostępu. Przy niejasności system odmawia lub kieruje do ręcznej kontroli.
- Cube Chess 512 może pomóc człowiekowi rozpoznać, którą operację zatwierdza. Ruchy i współrzędne nie są same w sobie kryptografią ani niezależnym czynnikiem uwierzytelniającym. Nie ma powodu trenować na prawdziwych hasłach.
- Do dalszej oceny redakcji na niezależnym syntetycznym materiale PL, NL i EN nadają się OpenAI Privacy Filter, Presidio i dotychczasowe filtry z artykułu. Redakcję porównujemy na tej samej etykietowanej próbce i osobno od autoryzacji. Nie uruchomiono dziś zewnętrznych modeli. Poprzedni filtr A40 z Bloga #9 bada inne zadanie.

Źródła: [Blog #9](https://worldifact.com/blog/cube-chess-512-ochrona-danych/) · [V6](https://huggingface.co/datasets/8Planetterraforming/Parameter-Golf-V6-Privacy-Web-Filtering/tree/bd87416d9fec1bf24bce6e794c879d6174d614f8) · [NIST SP 800‑63B](https://pages.nist.gov/800-63-4/sp800-63b.html) · [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [OpenAI Privacy Filter](https://huggingface.co/openai/privacy-filter) · [Presidio](https://github.com/data-privacy-stack/presidio)

Szczegóły uruchamiania i hashe plików są w obu folderach.
