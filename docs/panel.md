# Panel hodowczyni (`/panel`)

Adres: `https://luxuryrosettes.co.uk/panel`. Nie ma do niego linku na stronie, a wyszukiwarki proszone są, żeby go nie pokazywały. Chroni go hasło.

Panel zmienia tylko listę kociąt (dokument `kittensPage` w Sanity). Ty dalej możesz używać Studio.

## Ustawienie (raz)

1. **Klucz do Sanity.** sanity.io/manage → projekt **Luxury Bengal Cattery** → **API → Tokens → Add API token**. Nazwa `panel`, uprawnienie **Editor**. Skopiuj klucz: Sanity pokazuje go tylko raz.
2. **Hasło.** W folderze projektu uruchom `npm run panel:password`. Wypisze hasło (dla hodowczyni) i jego skrót (dla Netlify). Hasła nigdzie nie zapisuje.
3. **Netlify.** Project configuration → **Environment variables**. Dodaj, oznaczając jako tajne (*Contains secret values*):
   - `SANITY_WRITE_TOKEN`: klucz z punktu 1
   - `PANEL_PASSWORD_HASH`: skrót z punktu 2

   `SANITY_PROJECT_ID` i `SANITY_DATASET` już tam są. Muszą być dostępne także dla **Functions** i dla gałęzi, na której działa panel.
4. **Nowe wdrożenie.** Deploys → **Trigger deploy**: zmienne działają dopiero po nim.
5. **Odświeżanie strony.** Publikacja w panelu zmienia Sanity, a stronę buduje na nowo webhook Sanity → Netlify. Build hook musi budować gałąź `main` (patrz `sanity-premiere-steps.md`, punkty 1 i 5).

Kluczy ani hasła nie wpisuj do plików projektu i nie wysyłaj na czacie.

## Potem

- **Zapomniane hasło albo zgubiony telefon:** `npm run panel:password`, podmień `PANEL_PASSWORD_HASH` w Netlify, wdróż ponownie. Nowe hasło wylogowuje wszystkie urządzenia.
- **Wyłączenie panelu:** usuń `PANEL_PASSWORD_HASH` i wdróż ponownie.
- **Zmiany w Studio:** opublikuj je od razu albo odrzuć. Niedokończony szkic (draft) opublikowany później zastąpi to, co hodowczyni zmieniła w międzyczasie.
- Logowanie trwa 30 dni. Z jednego adresu można spróbować 6 razy na minutę.

## W kodzie

`src/pages/panel.astro` i `src/scripts/panel.ts` to panel, `netlify/lib/panel.ts` to serwer, `netlify/functions/` łączy go z Netlify i Sanity, `tests/panel.spec.ts` to testy (na liście w pamięci, prawdziwej nie ruszają). Funkcje nie działają przy `npm run dev`.
