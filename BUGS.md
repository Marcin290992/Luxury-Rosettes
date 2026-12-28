# Błędy i poprawki

## Przewijanie na telefonie i tablecie było toporne

**Objaw:** palcem strona przewijała się ciężko i gumowo. Podążała za palcem z opóźnieniem i przesuwała się mniej niż on. Natywne przewijanie telefonu (bez Lenis) było za to za szybkie przy tylu długich scenach: jedno machnięcie przelatywało przez zbyt dużo animacji.

**Przyczyna:** dla dotyku (`SMOOTH_TOUCH`) były ustawione te same „ciężkie” wartości co dla kółka myszy: `touchMultiplier: 0.8` i `syncTouchLerp: 0.05`. W emulacji palec 400 px przesuwał stronę o około 320 px, a wygładzanie 0,05 jest bardzo ciężkie. Dla kółka to daje „kinowy” ciężar, a pod palcem sztywność.

**Poprawka:** zostaje Lenis z `syncTouch: true` (kontrola nad wybiegiem, której natywne przewijanie nie daje), ale lżejszy: `syncTouchLerp: 0.12` i `touchMultiplier: 1`. Strona idzie za palcem 1:1 (400 px → 402 px) i ma tylko lekkie wygładzenie. Dla porównania był chwilowy przełącznik `?scroll=normalize|native` (GSAP `normalizeScroll` na pudełku `#scroll-root` i przewijanie natywne). Wybrany został Lenis, przełącznik usunięto.

**Plik:** `src/scripts/settings.ts` (`SMOOTH_TOUCH`). Przełącznik testowy jest w historii Gita, commit `841edd1`, w `src/scripts/lenis.ts`.

**Gdyby wracało:** za ciężko → `syncTouchLerp` wyżej (np. 0,2). Za daleko po machnięciu → `touchInertiaExponent` niżej niż domyślne 1,7 (Lenis). Chcesz natywne przewijanie telefonu → `syncTouch: false`. Jeśli kiedyś trzeba GSAP-owego sterowania wybiegiem: `ScrollTrigger.normalizeScroll({ target: box, type: 'touch', momentum })` działa na `#scroll-root`, ale wyłącza Lenis na dotyku (oba przechwytują dotyk).

## About na mobile/tablecie: cofanie bez przejścia i ucięcie w połowie

**Objaw:** po cofnięciu z podstrony About na telefonie lub tablecie nie było przejścia między stronami. W połowie strona ucinała się twardo. Na innych podstronach działało poprawnie. Występowało tylko na mobile i tablecie, przy dużym portrecie ze zdjęciem.

**Przyczyna:** przy wyjściu ze strony kod wygaszał żywe warstwy, w tym duży portret z maską i filtrem. Na telefonie to się zacinało, a strona ucinała się w połowie.

**Poprawka:** na About, na ekranach do 1024px lub z dotykiem, strona jest zasłaniana jedną czarną warstwą (krycie 0 → 1 przez 0,5 s), zamiast wygaszania portretu.

**Plik:** `src/utils/pageTransitions.ts`, funkcja `preparePageExit`.

**Ograniczenie:** cofnięcie gestem krawędziowym w iOS Safari (swipe-back) ma animację przeglądarki, której kod strony nie przechwytuje.

## About na mobile: blur portretu zacinał animację

**Objaw:** portret na About miał na desktopie blur przy wejściu, a na mobile trzeba go było wyłączyć, bo animacja się zacinała.

**Przyczyna:** blur był animowany na kontenerze z maską, więc przy każdej klatce rozmywanie i maskowanie liczyło się od nowa.

**Poprawka:** blur jest tylko na samym zdjęciu, w jednym filtrze razem z szarością i jasnością (`grayscale contrast brightness blur`, 28px → 0). Kontener z maską animuje samo krycie.

**Plik:** `src/pages/about.astro`, funkcja `initAboutContent` (gałąź mobile).

**Gdyby zacinało:** zmniejszyć promień blura, np. do 16px.

## Why Bengals: skok na początku palenia i przesunięcie napisu

**Objaw:** gdy po napisie BENGALS zaczynało się palenie, plama pojawiała się od razu jako średnia, a napis lekko skakał. Miało rosnąć od małej plamki razem ze scrollem.

**Przyczyna:** trzy rzeczy naraz.
1. Miękka krawędź plamy w shaderze miała stałą szerokość (0,16), niezależną od promienia, więc już przy pierwszym ułamku scrolla pojawiała się plama o jej rozmiarze.
2. Napis w SVG ma `dominant-baseline: central`, a w canvasie (`bake`) było `textBaseline='middle'`. To różne środki, więc napis w canvasie leżał kilka px obok.
3. Po podmianie SVG na canvas canvas rysował się dopiero w następnej klatce, a zdjęcie i napis znikały od razu, więc przez jedną klatkę nie było nic.

**Poprawka:**
1. Szerokość miękkiej krawędzi rośnie z promieniem (`grow = clamp(uRadius / 0.35, 0.03, 1)`), a palenie ma łagodny start (`power1.in` zamiast `none`).
2. Linia bazowa napisu w canvasie liczona z metryk fontu (`fontBoundingBoxAscent` i `fontBoundingBoxDescent`), tekst z `textBaseline='alphabetic'`.
3. `show(true)` rysuje canvas natychmiast, zanim zniknie prawdziwe zdjęcie.

**Pliki:** `src/scripts/ember-burn.ts` (`FIELD_FRAGMENT`, `show`), `src/components/WhyBengals.astro` (`bake`, ease palenia). (Palenie, a potem chmura WebGL, zostały zastąpione pasami jak w Awards, `src/scripts/stripes.ts`; opis wyżej dotyczy starej wersji i nie ma już `ember-burn.ts` ani `bake`.)

**Gdyby wracało:** przyspieszony start → `power2.in` zamiast `power1.in`. Skok zdjęcia w literach → sprawdzić zgodność kadru (`object-position` w CSS i `0.35` w `drawImage`).

## Hero i druga sekcja zostają przyciemnione po powrocie na górę

**Objaw:** po przewinięciu strony w dół i powrocie na samą górę hero (razem z napisem) było ciemniejsze, jakby leżała na nim szara warstwa. Zostawało tak już na stałe, do odświeżenia strony. Dotyczyło laptopów i szerszych ekranów.

**Przyczyna:** hero przyciemnia się (`.stage-dim`), gdy zasłania je następna sekcja. Trigger tego przyciemnienia zależy od pozycji tej sekcji, która z kolei zależy od pin-spacera hero. Przy zmianie rozmiaru okna (także zmiana skali strony, otwarcie DevTools) ScrollTrigger mierzy wszystko od nowa. Trigger przyciemnienia był wtedy mierzony przed pin-spacerem hero, więc dostawał start `-870` i koniec `0`. Dla niego scroll od zawsze był „za końcem”, więc przyciemnienie zostawało na 0,5 na każdej pozycji. Odtworzone testem: przewinąć w głąb, zmienić rozmiar okna, wrócić na górę.

**Poprawka:** hero ma `refreshPriority: 2` (mierzone pierwsze), a trigger przyciemnienia `refreshPriority: 1` i `invalidateOnRefresh: true`. Po zmianie rozmiaru start wraca do tej samej wartości co przed nią (4680), a przyciemnienie na górze jest 0.

**Plik:** `src/scripts/stage/desktop.ts` (timeline hero i przyciemnienie przy zasłanianiu).

**Gdyby wracało:** to ten sam mechanizm, co przy WhyBengals: trigger zależny od pozycji elementu pod pinem musi mieć niższy `refreshPriority` niż pin, od którego zależy. Sprawdzić `ScrollTrigger.getAll()` po zmianie rozmiaru: start i koniec triggera nie mogą być ujemne.

## Page transition na telefonie: skoki wysokości przy przewiniętej stronie

**Objaw:** na Chrome Androidzie przy przejściu między stronami przewinięta strona „podskakiwała” o wysokość paska adresu zanim ruszyła animacja (karta rysowana za wysoko). Dlatego przejście było wyłączone.

**Przyczyna:** natywny View Transition rysuje zrzut strony w przestrzeni największego okna (pasek adresu schowany), a ekran pokazuje okno z paskiem. Różnica pojawia się tylko wtedy, gdy przewija się cały dokument, bo to on chowa i pokazuje pasek.

**Poprawka:** na urządzeniach dotykowych (`pointer: coarse`) dokument się nie przewija, tylko pełnoekranowy kontener `#scroll-root` (tak jak `.projects` w demo codegrid). Pasek adresu się nie rusza, okno ma stałą wysokość, więc zrzut nie ma czego przesuwać. ScrollTrigger dostaje ten kontener jako `scroller` (piny `fixed`), a odczyt i ustawianie scrolla idzie przez `scripts/scroller.ts`. Na laptopie nic się nie zmienia (`#scroll-root` ma tam `display: contents`, przewija okno i Lenis).

**Pliki:** `src/scripts/scroller.ts`, `src/layouts/Layout.astro` (`#scroll-root`, CSS pod `@media (pointer: coarse)`), `src/scripts/lifecycle.ts` (import ustawiający domyślny scroller przed komponentami).

**Pamiętaj przy nowym kodzie:** nie czytaj `window.scrollY` ani nie wołaj `window.scrollTo` — użyj `getScrollY` / `setScrollY` / `onPageScroll` ze `scripts/scroller.ts` (zdarzenie `scroll` kontenera nie dochodzi do `window` bez fazy przechwytywania). Przy `gsap.context()` selektor `scroller` nie działa (szuka tylko w zakresie kontekstu), dlatego domyślny scroller jest elementem, ustawianym po każdym swapie.

**Skutek uboczny:** na telefonie pasek adresu nie chowa się już przy przewijaniu.

### Jak to zrobiono, krok po kroku

**0. Co było wcześniej (i dlaczego nie wystarczyło).** Przez wiele commitów próbowano walczyć ze skutkiem, nie z przyczyną: mierzenie przesunięcia zrzutu (`--vt-old`, `--vt-new`, `measureScb`, `probeScb`), własne karty z kopii DOM (`touch-transition.ts`), welon z logo (`?vt=calm`), Lenis na dotyku i zamrażanie go przed zrzutem (`?vtkeep`). Żadne nie dało pewności, bo dokument nadal się przewijał, a przeglądarka dalej zmieniała wysokość okna. Na końcu przejście wyłączono (`PT_OFF`, `document.startViewTransition = undefined`).

**1. Diagnoza.** Demo codegrid (`src/codegrid-view-page-transition`) skacze tylko dlatego, że jego strony `.home`/`.info` są `100svh`, a `.projects` ma własny `overflow-y: auto`. Czyli tam, gdzie przewija się kontener, a nie dokument, nie ma ruchu paska adresu. Stąd decyzja: przenieść przewijanie z dokumentu do kontenera.

**2. Kontener `#scroll-root` (`Layout.astro`).**
- `<body><div id="scroll-root"><slot /></div></body>`.
- Domyślnie `display: contents` (laptop: kontener nie istnieje dla układu, przewija się okno, działa Lenis, nic się nie zmienia).
- W `@media (pointer: coarse)`: `html, body { height: 100%; overflow: hidden; overscroll-behavior: none }`, a `#scroll-root` to `position: fixed; inset: 0; overflow-y: auto` z ukrytym paskiem i `overscroll-behavior: none`. Podczas preloadera (`html.preloading`) kontener ma `overflow: hidden`, tak jak wcześniej dokument.
- `<ClientRouter>` podmienia `<body>`, więc nowy `#scroll-root` powstaje z każdą stroną; stan scrolla nowej strony zaczyna od 0.

**3. Moduł `src/scripts/scroller.ts`.** Jedno miejsce, które wie, gdzie jest scroll:
- `innerScroll()` — czy to dotyk (`pointer: coarse`),
- `scrollBox()`, `getScrollY()`, `setScrollY(y)` — odczyt/ustawienie pozycji (kontener na dotyku, okno na desktopie),
- `onPageScroll(fn)` — nasłuch na `window` w fazie przechwytywania (zdarzenie `scroll` kontenera nie bąbelkuje do `window`),
- `ScrollTrigger.defaults({ scroller: <element #scroll-root>, pinType: 'fixed' })` ustawiane przy starcie i po każdym `astro:after-swap`.

**4. Podmiana odczytów scrolla** na funkcje z `scroller.ts`: `NavPill.astro` (stan `is-scrolled`, „wróć na górę”), `Corridor.astro`, `ScrollExpand.astro`, `scroll-stack.ts` (nasłuch scrolla), `scroll-restore.ts` (powrót do zapisanej sekcji po cofnięciu), `touch-transition.ts` (kopia strony przewija się razem z kontenerem, wysokość liczona z kontenera). `lifecycle.ts` importuje `scroller.ts`, żeby domyślny scroller był ustawiony zanim komponenty utworzą triggery.

**5. Włączenie przejścia.** Usunięto skrypt zerujący `document.startViewTransition` i flagę `PT_OFF`; własne karty (`touch-transition.ts`) są tylko opcją testową (`?vt=cards`, `?vt=calm`, `?vt=native` wyłącza). Usunięto kod korygujący przesunięcie zrzutu (pomiary, `lift`, sondę `probeScb`, owijkę `startViewTransition`), bo przy `scrollY = 0` nic nie robi.

### Błąd po drodze: `Cannot read properties of undefined (reading '_gsap')`

Pierwsza wersja ustawiała `ScrollTrigger.defaults({ scroller: '#scroll-root' })` jako selektor. Komponenty budują triggery wewnątrz `gsap.context()`, a tam selektor jest szukany tylko w zakresie kontekstu, więc `#scroll-root` (leży na zewnątrz) nie był znaleziony i `ScrollTrigger` wywalał się przy tworzeniu (`cats/mobile.ts`, `WhyBengals.astro` itd.). **Rozwiązanie:** domyślny scroller to sam element, a nie selektor, ustawiany od nowa po każdym swapie (każda strona ma nowy element).

### Jak sprawdzono

- `npx astro check`: 0 błędów.
- Emulacja Pixel 7 (Chromium, `pointer: coarse`): `scrollY` dokumentu zawsze 0, `#scroll-root.scrollTop` rośnie; `innerHeight` = `clientHeight` kontenera (839) przez cały czas; piny i animacje na stronie głównej działają (zrzuty ekranu przy 400/2000/5000/9000 px).
- Nawigacja `/` → `/awards` → wstecz: `startViewTransition` wywołane raz, nowa strona na górze (`scrollTop = 0`), jeden `#scroll-root` w DOM, brak błędów w konsoli poza 404 na zewnętrznym zasobie.
- Próbkowanie `::view-transition-old/new(root)` co klatkę: stary widok kurczy się do 0,6, obraca i odjeżdża w lewo-dół, nowy wjeżdża z prawej-dołu, rośnie do 1; wysokość grupy stała (839px) — brak skoku wysokości.
- Porównanie z wersją sprzed zmian (stash): ten sam błąd `_gsap` nie występował, co pokazało, że to nasza zmiana — stąd poprawka z elementem zamiast selektora.

### Czego NIE sprawdzono (do przetestowania na telefonie)

- Prawdziwy Chrome Android przy przewiniętej stronie (czy zniknął skok o wysokość paska).
- Safari iOS (potrzebne iOS 18+ dla natywnego View Transition przy nawigacji między dokumentami/ClientRouter; niżej strony tylko się podmieniają). Sprawdzić też, czy kontener `position: fixed` nie zostawia pustego pasa pod paskiem narzędzi i czy gest cofnięcia krawędzią działa.
- Wszystkie pozostałe podstrony (`/our-cats`, `/available-kittens`) w trybie dotykowym; w razie problemów szukać odczytów `window.scrollY`/`getBoundingClientRect` zależnych od okna.

### Jak wrócić, gdyby coś się psuło

Najszybciej: w `Layout.astro` usunąć blok `@media (pointer: coarse)` dla `html, body, #scroll-root` (strona wraca do przewijania dokumentu; `scroller.ts` wtedy też przestaje działać, bo `scrollBox()` znajdzie kontener bez przewijania — wtedy zmienić `innerScroll()` na `false`). Żeby tylko wyłączyć przejście: w `<head>` dodać `document.startViewTransition = undefined;`.

### Safari mobile: miganie treści i menu znikające szybciej + za długie czekanie

**Objaw:** na Safari podczas przejścia treść czasem migała, a pasek menu (nav pill) znikał szybciej niż strona. Na wszystkich przeglądarkach przejście trwało za długo.

**Przyczyna (menu):** nav pill ma `backdrop-filter: blur`, a w przejściu jest osobną warstwą (`view-transition-name: navbar`), więc blur nie ma czego próbkować i Safari rysuje go inaczej (miga albo gaśnie przed resztą).

**Poprawka (menu):** na czas przejścia `html` dostaje klasę `vt-run` (ustawianą w `astro:after-preparation`, czyli przed zrzutem, zdejmowaną po `viewTransition.finished`, z zabezpieczeniem 4 s), a pill ma wtedy pełne, nieprzezroczyste tło bez blura (`NavPill.astro`).

**Poprawka (czas):** animacja telefonu 1100 → 800 ms, laptopa 1500 → 1100 ms (`Layout.astro`), karty własne `DURATION` 800 ms (`touch-transition.ts`). Klatki kluczowe są procentowe, więc skracają się proporcjonalnie.

**Nie zweryfikowane na Safari iOS** (brak urządzenia). Jeśli nadal miga: sprawdzić `will-change: transform` na `::view-transition-old/new(root)` (można zdjąć) i czy miga treść pod `#scroll-root` (wtedy spróbować `-webkit-transform: translateZ(0)` na kontenerze). Jeśli nadal za wolno: skrócić czekanie 650 ms na zwinięcie menu w `NavPill.astro` (`leaving`).

### Lenis na telefonie

Lenis był na dotyku wyłączony (commity `cf632b9`, `1e68e90`, `cc3d8e1`), bo przewijał dokument: po `window.scrollTo` w trakcie zrzutu i przez zmianę klas `lenis` na `<html>` (wysokość dokumentu) przejście skakało. Teraz dokument stoi, więc `initLenis()` dostaje `wrapper: #scroll-root, content: #scroll-root` (`lenis.ts`), a klasy `lenis` trafiają na kontener, nie na `<html>`. Zniszczenie/odtworzenie po swapie działa jak na desktopie (`mount`). Test w emulacji Pixel 7: kontener ma klasę `lenis`, gest przewija płynnie (`scrollY` dokumentu = 0), nawigacja bez błędów. Parametry gładkości na dotyku: `SMOOTH_TOUCH` w `settings.ts`. Wyłączenie testowe: `?nolenis=1`.

## Commity

- `51afbee` — wyjście z About na telefonie/tablecie przez czarną warstwę
- `f9dba08` — rozmyta kopia portretu (zastąpiona w kolejnym commicie)
- `d26577a` — prawdziwy blur na samym zdjęciu

### Safari: menu ładuje się dwa razy i treść mignęła po przejściu

- **Menu:** klasa `html.vt-run` była kasowana przez router przy podmianie `<html>`, więc stary pill był pełny, a nowy z blurem (dwie różne warstwy). Teraz na dotyku (`pointer: coarse`) pill ma zawsze pełne szkło bez `backdrop-filter` - wygląda tak samo przed, w trakcie i po przejściu. Mechanizm `vt-run` usunięty.
- **Treść:** zdjęcie nowej strony było robione, gdy strona nie była jeszcze zbudowana (scrollHeight 25002px, po ~500ms 45597px), więc na końcu zdjęcie podmieniało się na inną żywą stronę. Callback `startViewTransition` (Layout.astro) po swapie wywołuje teraz `settleLayout()` (scroller.ts): `ScrollTrigger.refresh(true)` + dokończenie scrubów.
- Niezweryfikowane na prawdziwym Safari iOS - do sprawdzenia przez użytkownika.

### Safari iOS: nadal migotanie przy natywnym VT

Natywny snapshot WebKit nadal migał (pasek menu i treść), a na Chrome nie. Dlatego na iOS domyślnie działa własne przejście na kartach (touch-transition.ts, czysty DOM, bez snapshotu) - wykrywane w skrypcie w <head> Layout.astro. ?vt=native wyłącza to na czas sesji (do porównań); Chrome Android zostaje na natywnym.

### Safari iOS: menu znikało i wczytywało się znowu przy przejściu (szczególnie przy cofaniu na Home)

**Objaw:** na Safari mobile podczas przejścia pasek menu znikał i pojawiał się od nowa, najbardziej przy cofnięciu na stronę główną. Chrome Android działał dobrze.

**Przyczyny (dwie):**
1. Menu leży w `#scroll-root` (`position: fixed` = własny stacking context), więc karty z `touch-transition.ts` (z-index 900 na `<html>`) przykrywały je w całości, a reguła `html.pt-run > body > :not(#main-nav)` chowała cały `#scroll-root`, bo menu nie jest już dzieckiem `body`. Menu znikało na czas przejścia i wracało na końcu.
2. `Hero.astro` przy każdym wejściu na Home chowało menu (`autoAlpha: 0`) i wsuwało je jako część intro, także po przejściu stron.

**Poprawka:**
1. `touch-transition.ts`: `makeNavCopy()` dokłada nieruchomą kopię menu na `<html>` (nad kartami, bez `id`, `inert`), a prawdziwe (stare) jest chowane, żeby półprzezroczyste szkła się nie sumowały. `syncNavCopy()` po swapie zgrywa `is-scrolled`. Kopia znika w `clean()`.
2. `Layout.astro` po `astro:after-swap` ustawia `window.__lrSwapped` i `intro-ready`; `Hero.astro` przy `arrived` nie chowa i nie animuje menu.

**Niezweryfikowane na prawdziwym iPhonie.** Miganie treści tuż przed przejściem (klon całego `body` na iOS) nie było ruszane - jeśli zostanie, podejrzewać `prepareCard` (dekodowanie zdjęć kopii, puste canvasy WebGL) i rozmiar klonowanej strony.

## Awards na iOS Safari: spirala WebGL mrugała przy wyjściu ze strony

**Objaw:** na Safari iOS, przy cofnięciu albo przejściu na inną stronę z Awards, canvas ze spiralą na chwilę mrugał (znikał na klatkę), a reszta strony była w porządku. Na Androidzie (Chrome) działało idealnie.

**Przyczyna:** przed przejściem canvas jest zamieniany na zwykłe zdjęcie swojej ostatniej klatki (`freeze` w `awards-spiral.ts`, bo WebGL w zrzucie przejścia jest składany osobno). W kolejnych wersjach były dwa błędy:
1. Canvas był chowany od razu, a zdjęcie jeszcze się dekodowało. Przez jedną klatkę nie było nic: ani canvasu, ani zdjęcia.
2. Jedna z wersji robiła całe zamrażanie w `requestAnimationFrame`. Router Astro odczytuje `loader` zaraz po zdarzeniu, więc `nav.loader` było podmieniane za późno i przejście w ogóle nie czekało na zdjęcie. Zrzut starej strony mógł zawierać pusty canvas.

**Poprawka (`src/scripts/awards-spiral.ts`, funkcja `freeze`):**
1. Zamrażanie jest synchroniczne, w tym samym zadaniu co `astro:before-preparation`: `renderer.render`, `toDataURL`, wstawienie `<img>` NAD canvasem i podmiana `nav.loader`.
2. Canvas jest chowany (`opacity: 0`) dopiero w `loader`, po `img.decode()`, i jeszcze jedna klatka (`requestAnimationFrame`) czeka, żeby zamiana została namalowana przed zrzutem starej strony. Zdjęcie leży na canvasie, więc nigdy nie ma klatki bez obrazu.
3. Renderer ma domyślne ustawienia (`preserveDrawingBuffer` nie jest potrzebne): `render` i `toDataURL` idą jedno po drugim w tym samym zadaniu, a wtedy bufor jeszcze trzyma klatkę. Sprawdzone pomiarem: zdjęcie zastępujące canvas różni się od canvasu o 0 pikseli na górze strony, w WebKit i Chromium.

## Awards: podwójne, lekko przesunięte zdjęcia spirali przy cofaniu (raz, rzadko)

**Objaw:** przy cofaniu albo przejściu z Awards na ułamek sekundy widać dwie kopie zdjęć spirali, lekko przesunięte względem siebie, które potem znikają, a przejście stron jest normalne. Zdarza się rzadko i tylko raz przy danym przejściu. iOS i Android.

**Przyczyna:** przed przejściem canvas jest zamieniany na zdjęcie swojej ostatniej klatki (`freeze`). Zdjęcie leży NAD żywym canvasem, a canvas jest chowany dopiero po jego zdekodowaniu (żeby nie było klatki bez obrazu). Przez te kilka klatek pętla rysowania (`draw`) dalej działała i spirala pod spodem dojeżdżała do pozycji po przewinięciu (wygładzanie `shown` → `target`). Zdjęcie ma przezroczyste tło, więc przez nie prześwitywała druga, już inna klatka: podwójny, przesunięty obraz. Widać to tylko wtedy, gdy spirala w chwili nawigacji jeszcze się porusza (puszczone przewijanie), stąd "rzadko".

**Poprawka (`awards-spiral.ts`):** od chwili zrobienia zdjęcia scena przestaje rysować (`frozen`), więc żywy canvas jest dokładnie tą samą klatką co zdjęcie. `thaw` (nawigacja się nie odbyła, po 5 s) wznawia rysowanie. Test w emulacji: scroll, potem zamrożenie w trakcie wygładzania. Różnica między klatką w oknie a samym zdjęciem: 9,1 → 0,05 (Edge) i 6,7 → 0,06 (WebKit); na zrzucie przed poprawką wyraźnie dwie kopie zdjęć, po niej jedna.

**Co NIE pomogło (nie wracać do tego):** zwiększenie rozdzielczości canvasu do pełnego 3x na telefonach (ostrzejsze krawędzie, ale to nie było to; cofnięte), czekanie na koniec przejścia z odsłonięciem canvasu (zostaje, ale dotyczyło innego momentu: wejścia na stronę).

**WebGL na telefonach: jak to działa na iOS i na Androidzie (podsumowanie):**
- **Wspólna zasada (oba systemy):** canvas WebGL w zrzucie przejścia jest składany osobno i na telefonach wychodził z inną wysokością niż reszta strony. Dlatego tuż przed przejściem canvas jest zamieniany na zwykłe zdjęcie swojej ostatniej klatki (`freeze` w `awards-spiral.ts`). Zdjęcie jest częścią strony jak każdy inny element, a ucieka tylko obraz, bo strona i tak odchodzi. `thaw` przywraca canvas, gdyby nawigacja się nie odbyła (po 5 s).
- **Android (Chrome):** działa natywne przejście przeglądarki i samo synchroniczne zamrożenie wystarcza. Dla zrzutu stosowane jest obejście wysokości (`::view-transition-group(root) { height: 100lvh }` i `object-fit: cover` w `Layout.astro`), bo zrzut ma rozmiar największego okna (pasek adresu schowany). Strona przewija się wewnątrz `#scroll-root`, więc dokument nie przewija się nigdy i zrzut nie "podskakuje".
- **iOS (Safari):** też natywne przejście (własne karty z `touch-transition.ts` zostały tylko jako test `?vt=cards`). Potrzebne było: (1) kolejność zamrożenia z wpisu wyżej (zdjęcie na wierzchu, canvas chowany po `decode()`), (2) w `Layout.astro` blok `@supports (-webkit-touch-callout: none)`, który wyłącza obejście `100lvh` / `cover` tylko na iOS (zrzut nie jest tam tak wysoki, więc `cover` go rozciągał i strona na końcu przejścia "skakała" w rozmiarze), (3) menu bez własnej warstwy w przejściu (`view-transition-name: navbar` usunięte), bo osobna warstwa z `backdrop-filter` migała w WebKit.
- **Przełącznik diagnostyczny:** `WEBGL_ENABLED` w `src/scripts/settings.ts` wyłącza obie sceny WebGL (spiralę Awards i palenie w Why Bengals) na czas testów; obie mają zapasową wersję bez WebGL. Domyślnie `true`.
- **Why Bengals:** kiedyś palenie, potem chmura w WebGL, teraz zwykłe pasy (bez WebGL). Ta scena nie miała problemu z przejściem strony.

**Co NIE pomogło (nie wracać do tego):**
- Czekanie przejścia na załadowanie tekstur spirali (`holdTransition` / `awaitHeld` w osobnym pliku): psuło przejście przy cofaniu na iOS, cofnięte.
- `preserveDrawingBuffer: true` (także z wykrywaniem iOS po user-agencie), `visibilitychange` i wymuszony render po `astro:after-swap`: bez efektu, usunięte przy przepisywaniu. Po wymianie strony scena i tak jest budowana od nowa, a ticker rysuje każdą klatkę.

**Pokrewne poprawki na Awards (ten sam dzień):**
- Mały napis ("Every title earned…") pojawiał się słowo po słowie, na Androidzie też. Słowa miały inline `transition-delay`, a domyślne przejście obejmuje `visibility`, więc po zdjęciu `sp-pending` każde słowo stawało się widoczne z własnym opóźnieniem. Poprawka: ten napis nie jest już dzielony na słowa (`SplitText` tylko dla dwóch dużych słów), więc nie ma czego opóźniać. Różnica po przepisaniu: tekst jest zwykłym tekstem, a nie ciągiem `inline-block`, więc subpikselowo renderuje się odrobinę inaczej (0,03% pikseli ekranu).
- Na starcie widać było tylko "NS" i "BY" z krawędzi: duże słowa startowały o 1/6 wsunięte. Teraz `slide = clamp01(px / (vh * 3.2))`, na samej górze są poza ekranem.
- Rozmycie dużych słów (`is-in`) startuje dopiero po zakończeniu przejścia (czekanie na zdjęcie `data-astro-transition` z `<html>`, awaryjnie 3 s), a nie w trakcie, gdy strona jest jeszcze pomniejszona.

**Pliki:** `src/scripts/awards-spiral.ts`, `src/components/AwardsSpiral.astro`.

**Gdyby wracało:** sprawdzić najpierw kolejność w `freeze` (zdjęcie na wierzchu, canvas chowany po `decode()`), potem czy `nav.loader` jest podmieniane synchronicznie. Test bez telefonu: w WebKit (Playwright) Home → Awards → wstecz → naprzód, w konsoli nie powinno być błędów; mrugnięcia kompozytora iOS emulacja nie odtworzy, trzeba sprawdzić na iPhonie.

## Awards: rozmazane, podwójne krawędzie zdjęć spirali przy pierwszym wejściu na stronę

**Objaw:** tylko przy pierwszej wizycie na stronie Awards (pierwszy raz po wyczyszczeniu danych), na początku pojawiania się spirali, krawędzie zdjęć wyglądały na podwójne albo rozmazane. Przy kolejnych wejściach, i dalej przy przewijaniu, było idealnie. Wyglądało jak drgnięcie, ale to nie było drgnięcie.

**Przyczyna:** spirala używa dziewięciu zdjęć po 1200 px jako tekstur. Przy pierwszej wizycie (nic w pamięci podręcznej) wszystkie były dekodowane i wgrywane na GPU naraz, w pierwszych klatkach, kiedy canvas już był widoczny. Telefon gubił wtedy klatki, a to na krawędziach zdjęć wygląda jak podwojenie i rozmazanie. Dodatkowo kadrowanie (`uCrop`) ustawiało się dopiero po załadowaniu każdego zdjęcia, więc pierwsze klatki rysowały zdjęcia bez kadru. Za drugim razem zdekodowane obrazy są w pamięci, stąd "tylko za pierwszym razem".

**Poprawka (`src/scripts/awards-spiral.ts`, blok wczytywania zdjęć):**
1. Canvas jest niewidoczny (`opacity: 0`), dopóki wszystkie zdjęcia nie są załadowane, zdekodowane i wgrane na GPU. Potem wchodzi łagodnym przenikaniem (0,3 s).
2. Każde zdjęcie jest dekodowane poza głównym wątkiem (`img.decode()`).
3. Wgrywanie na GPU idzie po jednej teksturze na klatkę (`renderer.initTexture`), a nie wszystkie naraz.
4. Bezpiecznik, po którym canvas pokazuje się w każdym razie (żeby zdjęcie, które się nie załaduje, nie trzymało spirali w ukryciu), ma **10 s**. Pierwsza wersja miała 1,5 s i to był błąd: na pierwszej wizycie przez sieć komórkową dziewięć zdjęć po ok. 150 KB nie zdąża się pobrać w 1,5 s, więc canvas wchodził bez zdjęć i bez kadrowania, a zdjęcia wskakiwały później jedno na drugie. Problem wrócił właśnie dlatego ("raz na sesję", potem dobrze, bo zdjęcia są już w pamięci podręcznej). Test: symulacja opóźnienia 2,5 s na każde zdjęcie, canvas wchodzi dopiero po ich załadowaniu (ok. 3,8 s).

Cena: na zimnej pamięci spirala pojawia się ok. 0,5 s później niż wcześniej (zmierzone w emulacji).

**Pokrewne: bardzo lekkie rozmycie zdjęć raz przy wejściu po cofnięciu (iOS i Android).** Po cofnięciu zdjęcia są już w pamięci podręcznej, więc canvas wchodził w trakcie przejścia, gdy nowa strona rośnie z 85% do pełnego rozmiaru. Warstwa z canvasem jest wtedy skalowana i przez chwilę jest lekko miękka. Poprawka: canvas wchodzi dopiero, gdy zdjęcia są gotowe **i** przejście się skończyło (`revealIfReady` w `awards-spiral.ts`, ten sam warunek `transitionOver` co dla dużych słów; awaryjnie po 3 s). Przy bezpośrednim otwarciu strony (bez przejścia) wchodzi od razu po załadowaniu zdjęć. To hipoteza, sprawdzona tylko pomiarem momentu pojawienia się, nie na telefonie.

**Co NIE było przyczyną (sprawdzone):** kompilacja shaderów na żądanie (`renderer.compileAsync` przed pokazaniem canvasu nie zmieniła zacięć po pojawieniu się spirali, wycofane), pozycja przewinięcia (zostaje na 0), zamiana canvasu na zdjęcie (różnica 0 pikseli), zwykła siatka zdjęć pod canvasem (jest ukryta do czasu włączenia spirali), wolne pobranie modułu three.js (ukrywanie wytrzymuje).

**Gdyby wracało:** sprawdzić najpierw rozmiar tekstur (`getImage({ width: 1200 })` w `AwardsSpiral.astro`). Mniejsze zdjęcia (np. 800 px) to mniej pracy dla dekodera i GPU. Test: wyczyścić dane witryny w Safari i wejść na Awards po raz pierwszy.

## Przepisanie spirali Awards na czysto (bez nawarstwionych łatek)

Po serii poprawek `awards-spiral.ts` i `AwardsSpiral.astro` zostały przepisane na czysto, z tym samym zachowaniem (porównanie pikseli ze stanem sprzed przepisania: te same zrzuty w WebKit i Chromium na czterech pozycjach przewinięcia, jedyna różnica to subpikselowy tekst małego napisu). Usunięte jako zbędne: blok diagnostyczny `?debug=1` w spirali, wykrywanie iOS po user-agencie i `preserveDrawingBuffer`, nasłuchiwanie `visibilitychange` i wymuszony render po `astro:after-swap`, dzielenie małego napisu na słowa. Matematyka sceny (spirala, karty, shadery) bez zmian. Plik: 713 → 624 linii.

### Lenis na dotyku: próbnie wyłączony, przywrócony

Na chwilę Lenis był wyłączony na dotyku (natywne przewijanie), ale wrócił. Żeby było mniej oporu, `SMOOTH_TOUCH` ma teraz `syncTouchLerp: 0.15` i `touchMultiplier: 1` (było 0.12, potem 0.25 i 1.15, za lekko). Za lekko → obniżyć `syncTouchLerp`, za ciężko → podnieść.

## Okno kontaktu (Enquire): część sekcji nagle robiła się biała

**Objaw:** po kliknięciu Inquire / Get in touch niektóre sekcje (np. „From first message to your kitten” na stronie głównej, karty Process) od razu robiły się białe, zamiast zostać widoczne, dopóki nie zakryją ich ciemne paski. Inne sekcje (przypięte przez ScrollTrigger) otwierały się dobrze.

**Przyczyna:** `html.contact-open` ustawiał `overflow: hidden` jednocześnie na `<html>` i na `<body>`. Gdy oba mają `overflow: hidden`, `<body>` staje się własnym kontenerem przewijania, a elementy z `position: sticky` (karty Process, lista nagród) przestają się lepić do ekranu. Odjeżdżają i znikają, zanim paski je zakryją. Przypięcia ScrollTriggera (`position: fixed`) tego nie dotyczy, stąd „na niektórych sekcjach”.

**Poprawka:** `<body>` dostaje `overflow: clip` zamiast `hidden` (`<html>` zostaje `hidden`). Strona dalej się nie przewija pod oknem, ale sticky działa. Zmierzone w emulacji laptopa: po otwarciu okna sekcja Process zostaje na miejscu, wcześniej była pusta.

**Plik:** `src/components/ContactModal.astro` (reguły `html.contact-open` na końcu stylów).

**Gdyby wracało:** nie dawać `overflow: hidden` na `body` razem z `html`. Sprawdzić każdą sekcję z `position: sticky` po otwarciu okna.

## Ustawienia scrolla (Lenis): stan uznany za idealny

Te wartości są dobrze dobrane i nie należy ich ruszać bez powodu. Wszystko jest w jednym miejscu: `src/scripts/settings.ts`. Zmiana tam zmienia przewijanie na całej stronie, razem z galerią.

**Kółko myszy (laptop):** `SMOOTH_WHEEL = { duration: 1.6, wheelMultiplier: 0.65 }`
- `duration: 1.6`: jedno kliknięcie kółka ślizga się 1,6 s. Krzywa wygaszania jest domyślna u Lenisa (`min(1, 1.001 - 2^(-10t))`, gwałtowny start, długie wygaszanie). Było 2,4 s i strona była za ciężka. 1,2 s było trochę za nerwowe.
- `wheelMultiplier: 0.65`: jedno kliknięcie przesuwa około 65 px (domyślne Lenisa to 1, czyli około 100 px). Było 0,4 (40 px) i trzeba było za dużo przewijać; 0,7 przyspiesza zbyt mocno sceny spięte ze scrollem.

**Palec (telefon, tablet):** `SMOOTH_TOUCH = { syncTouch: true, syncTouchLerp: 0.15, touchMultiplier: 1 }`
- Strona idzie za palcem 1:1 (`touchMultiplier: 1`), z lekkim wygładzeniem (`syncTouchLerp: 0.15`; niższe = ciężej, wyższe = bliżej natywnego).
- Natywne przewijanie telefonu zamiast Lenisa można włączyć na próbę przez `?native=1` w adresie (`?native=0` wyłącza; zapamiętane na sesję).

**Reszta opcji** (`src/scripts/lenis.ts`): `smoothWheel: true`, `autoRaf: false` (klatki napędza ticker GSAP, żeby piny ScrollTrigger były zsynchronizowane), `stopInertiaOnNavigate: true`. Na dotyku Lenis wygładza pudełko `#scroll-root`, a nie okno (`wrapper` i `content` to to samo pudełko).

**Galeria** (`/gallery`) ma własny scroll po transformie, ale używa tych samych liczb: `createLerp({ glide: SMOOTH_WHEEL.duration })` dla kółka (ta sama krzywa, ślizg od aktualnej pozycji), a dla palca `lerpFactor: 0.15`. Mnożniki kółka i palca w `scrollGestures` też są z `settings.ts`. Dzięki temu czuć ją tak samo jak resztę strony. Na telefonie dodatkowo `touchInertia: 350` (patrz niżej).

**Porównanie z Belgrade Arbor** (odczytane z ich działającej strony): `duration: 2`, `wheelMultiplier: 1`, ta sama krzywa, **`syncTouch: false`** (na telefonie przewijanie natywne, bez Lenisa). Ich strona nie ma długich przypiętych scen, dlatego wystarcza im pełny mnożnik 1. U nas mnożnik 1 przyspieszałby wszystkie sceny ze scrollem.

**Gdyby wracało:** za ciężko na myszy → `duration` niżej (np. 1,3). Za daleko po jednym kliknięciu → `wheelMultiplier` niżej (0,55). Telefon za ciężki → `syncTouchLerp` wyżej (0,2) albo `syncTouch: false`. Zmiany `wheelMultiplier` zmieniają tempo wszystkich scen spiętych ze scrollem (intro, opowieść, lista nagród), więc po zmianie przejść stronę główną i Awards.

**Galeria na telefonie była cięższa niż reszta strony:** po puszczeniu palca zatrzymywała się natychmiast, a Lenis (`syncTouch`) niesie stronę jeszcze chwilę. Naprawa: `scrollGestures` w `src/scripts/luxurybengal-scroll.ts` liczy prędkość palca i po `touchend` dosyła dodatkowy ruch (`velocity * touchInertia`, max 2500 px), tylko jeśli palec ruszał się w ostatnich 80 ms. Galeria ustawia `touchInertia: 350` w `luxurybengal-gallery.ts` (domyślnie 0, inne użycia bez zmian). Za daleko po machnięciu → 250; za blisko → 500.

## Hero i opowieść na telefonie: brak powrotu do hero, za szybkie tempo, puste przesunięcie na zdjęciu 02

**Objaw (telefon, palec):** z drugiej sekcji (opowieść, kroki 01–03) nie dało się wrócić do hero. Tempo przejść było bardzo szybkie. Na zdjęciu 02 pierwsze przesunięcie palcem nic nie robiło, strona reagowała dopiero na drugie. W emulacji kółkiem (iframe 430 px) tego nie było widać, bo problem robią wybieg palca po puszczeniu i dociąganie.

**Przyczyny:**
1. **Puste odcinki.** Opowieść zaczynała pierwszą zmianę dopiero po `STAGE_PHONE.first = 0.15`, a między końcem kroku (`settled = 1.9`) a początkiem następnej zmiany (`gap = 2.1`) było 0,2 jednostki postoju (około 120 px strony, około 170 px palca). Strona po dociągnięciu stała na początku takiego postoju, więc pierwsze przesunięcie przewijało pustkę.
2. **Wolny wybieg w oku.** Po puszczeniu palca w trakcie wjazdu w oko (hero, tryb `exact`) Lenis niósł stronę swoim wybiegiem (`lenis.ts`, do 900 px). Animacja szła 1:1 za stroną, więc machnięcie przelatywało cały wjazd w pół sekundy albo wyrzucało za hero.
3. **Dociąganie dopasowane do palca.** `glideTo` w opowieści skracało czas do prędkości palca (`matchSecs`), nawet do 0,35 s na całą zmianę kroku.
4. Powrót w górę lądował na `starts[0] = 0.15`, czyli w pustym odcinku nad końcem hero, i tam się zatrzymywał.

**Poprawka:**
1. `src/scripts/settings.ts`, `STAGE_PHONE`: `first: 0` (było 0,15) i `gap: 1.9` (było 2,1, teraz równe `settled`). Krok jest pełny dokładnie tam, gdzie zaczyna się następna zmiana, więc każdy ruch palcem od razu coś zmienia. Strona zawsze dociąga do pełnego kroku, więc postój nie jest potrzebny.
2. `src/scripts/stage/pace.ts`, `onRelease` (tylko `follow === 'exact'`, czyli telefon): na `touchend` w środku ruchu strona robi jeden ruch `lenis.scrollTo` do końca ruchu w kierunku palca (dalej do kroku 01 albo z powrotem na górę hero). Kierunek bierze z `lenis.targetScroll − animatedScroll`. Czas to część `minSecs` (tempo wjazdu, `DIVE_PACE.minSecs` = 3 s), minimum 0,4 s. Krzywa to `1 − (1 − u)^p`, gdzie `p = v0 · czas / dystans` (ograniczone do 1,2–4), więc ruch zaczyna się z prędkością strony pod palcem i nic nie hamuje. Nasłuch jest na `window` i jest dodany po nasłuchu `lenis.ts` (na pudełku), więc jego `scrollTo` zastępuje wybieg. Jest też przed nasłuchem opowieści, która widzi `targetScroll` w hero i nic nie robi. Usuwany w `kill()`.
3. `src/scripts/stage/mobile.ts`, `glideTo`: czas zawsze z tempa opowieści (`dystans × tl.duration/(st.end − st.start) × settleTempo`, minimum 0,5 s, maksimum `settleSecs`), bez skracania do palca. Przy machnięciu (prędkość > 50 px/s) krzywa to `1 − (1 − u)^p` z `p` dopasowanym do prędkości palca (1,2–4), bez machnięcia zostaje `glideEase`.

Sprawdzone na telefonie przez właściciela: działa. Commit `2373326`.

**Gdyby wracało:** za szybko/za wolno w opowieści → `?tempo=1.3` w adresie (`STAGE_PHONE.settleTempo`). Wjazd w oko → `?divesecs=3.5` (`DIVE_PACE.minSecs`). Znów puste przesunięcie → sprawdzić, czy `gap` nie jest większe niż `settled` i czy `first` jest 0. Nie przywracać `matchSecs` w `glideTo`, bo to on dawał 0,35 s na zmianę kroku.

## Android (tablet Xiaomi): zdjęcia mrugały, białe glitche w Our Cats

**Objaw:** na tablecie Xiaomi (Chrome) zdjęcia na ułamek sekundy znikały albo pokazywały się bez kawałka: przy zbliżeniu na oko, w łatkach historii, przy ostatnim zdjęciu w corridor, w trzeciej łatce Why Bengals, na dole hero w Our Cats (białe) i przy harmonijce kotów. Trzy wcześniejsze rundy poprawek (`aeaefb2`, `1635701`, `e326529`) nie pomogły.

**Na czym polegał problem:**
1. **Poprawki mogły się w ogóle nie uruchamiać.** Były za testem `/Android/` w `navigator.userAgent`, a Chrome na dużych tabletach domyślnie prosi o wersję strony na komputer i przedstawia się jako `X11; Linux x86_64`, bez słowa Android. (Najbardziej prawdopodobne wyjaśnienie, na samym tablecie nie odczytane; pokazuje to `?debug=1`.)
2. **Maski liczone w każdej klatce.** Zdjęcie skalowane, cięte (`clip-path`), maskowane albo z filtrem to dla przeglądarki osobna warstwa z kafelków plus maska, rysowane od nowa przy każdym ruchu. Gdy tablet nie zdąży z jednym z tych elementów, pokazuje klatkę bez niego. `gsap.config({ force3D: true })` takich warstw jeszcze dokładał. To wniosek z kodu i z tego, co pomogło: emulacja samych mignięć nie odtwarza.
3. **Błąd w `android-spots.ts`:** wielokąt zastępujący ścieżkę SVG czytał tylko `d`, a łatki w Why Bengals rosną przez `transform` ścieżki.

**Poprawka (tylko Android, reszta systemów bez zmian):**
- `android.ts`: Androidem jest też Linux, na którym głównym wskaźnikiem jest palec (`navigator.platform`, `maxTouchPoints`, `pointer: coarse`). Wszystkie poprawki używają jednego `isAndroid`.
- `photo-canvas.ts` + `android-scenes.ts`: oko, łatki historii, łatki Why Bengals i twarz po corridor są rysowane na canvasie. Canvas to jeden gotowy obraz: widać nową klatkę albo poprzednią, nigdy pustą. GSAP dalej porusza ukrytymi `<img>`, a canvas po każdej klatce powtarza ich `transform`, przycięcie i krycie, więc animacje są te same. Przed przejściem między stronami canvasy znikają (`astro:before-preparation`) i zostają zwykłe zdjęcia.
- `dolly-gallery.ts` (corridor): pozycja i rozmiar liczone w 2D zamiast perspektywy 3D. Perspektywa musi być ta z CSS sceny (1000 px), nie `perspective` z ustawień (900).
- `CatSpreads.astro` (harmonijka): pięć pełnych pasów w kolorze tła zamiast `clip-path` na całym ekranie. Treść kota znika, zanim pasy się rozsuną.
- `why-bengals.ts`: zdjęcie po corridor nie ma zaokrąglonych rogów w trakcie wejścia (później usunięte na wszystkich urządzeniach).

**Druga runda: hero w Our Cats.** Po powyższym glitche zniknęły wszędzie poza tym hero. Obliczenia były dobre (klatka po klatce w emulacji zdjęcie maleje równo), zostały trzy ryzykowne miejsca w `shrink-intro.ts`:
- Podmiana `<img>` na canvas dokładnie w chwili, gdy zdjęcie rusza. Teraz canvas leży na zdjęciu od początku i niczego się nie podmienia.
- Szesnaście małych zdjęć wjeżdżających od dołu, każde z własnym `filter`, `opacity` i zaokrągleniem. Teraz każde jest raz narysowane w gotowym wyglądzie i tylko przesuwane (`bakeTile`).
- Canvas na cały ekran w gęstości 2x. Teraz najwyżej 1,5x, bo plik i tak nie ma więcej szczegółów.

**Przy okazji:** na tablecie w pionie (600–1023 px) łatki 2–4 w Why Bengals mają rozmiar pierwszej (`min(72%, 34svh)`), wcześniej miały 90% szerokości (`WhyBengals.astro`).

**Stan:** pierwsza runda sprawdzona na tablecie przez właściciela, działa (commit `c385de6`). Druga runda sprawdzona tylko w emulacji, czeka na sprawdzenie na tablecie.

**Uwaga przy zmianach w `photo-canvas.ts`:** `begin()` musi robić `ctx.reset()`. Samo `clearRect` zostawia przycięcie z poprzedniej klatki: łatki robią się za małe, a wokół zdjęć zostają obrysy.

**Gdyby wracało:** otworzyć stronę z `?debug=1` i sprawdzić w linii na dole `android true`. Jeśli `false`, poprawić wykrywanie w `android.ts`. Jeśli `true`, szukać w tym miejscu `clip-path`, `mask`, `filter` albo zaokrąglenia z `overflow: hidden` na czymś, co się rusza, i narysować to na canvasie. Nie wracać do `will-change` / `force3D` ani do samego `decoding="sync"`: nie wystarczyły.

## Mac (M1 i M5): animacje szły w około 30 fps

**Objaw:** na MacBookach Air M1 i M5 sceny WebGL chodziły jak w 30 fps, a potem mniej klatek było też w sekcji Why Bengals na Home. Na Windowsie i iPhonie było płynnie. To nie był limit systemu ani przeglądarki: testufo.com pokazywało na tym samym Macu 60 fps.

**Na czym polegał problem:** za dużo pełnoekranowego malowania w każdej klatce, w gęstości Retina (2x, czyli cztery razy więcej pikseli).
1. **Szkło menu.** `backdrop-filter` nad czymś, co się rusza, jest liczony od nowa w każdej klatce. Nad nieruchomym tłem prawie nic nie kosztuje.
2. **Sceny WebGL i ślad kursora**, dwa canvasy na cały ekran jeden nad drugim, w wysokiej gęstości.
3. **Why Bengals, napis BENGALS.** Papier z wyciętym napisem był maską SVG, którą przeglądarka malowała od nowa na cały ekran przy każdej zmianie skali.
4. **Why Bengals, wejście zdjęcia kota.** Zdjęcie z dwiema maskami też było malowane od nowa przy każdej zmianie rozmiaru.

**Poprawka (tylko Mac z myszą lub gładzikiem, `lightMac()` w `mac.ts`; reszta bez zmian):**
- `nav-pill.ts`, `NavPill.astro`: na Awards, w Galerii, na Kittens i nad sekcją Why Bengals zwinięty pasek jest ciemny, bez rozmycia (`.plain-glass`). Otwarte menu jest szklane wszędzie. Rozmycie włącza się i wyłącza tylko pod pełnym kolorem, żeby nie mrugało.
- `luxuryrosettes-spiral.ts`, `spin-shutter.ts`, `luxurybengal-paper.ts`: pod otwartym menu sceny stoją (zdarzenie `nav-menu`), więc szkło nie ma czego przeliczać.
- `render-scale.ts`, `spin-shutter.ts`, `CursorTrail.astro`: mniejsza gęstość scen (około 1,5x), ślad kursora ukryty, gdy się nie rusza.
- `knock-canvas.ts`: napis BENGALS rysowany na canvasie zamiast maski SVG. Rozmiar, krój i kolor czyta z ukrytego SVG.
- `why-bengals.ts`: zdjęcie ma własną warstwę (`will-change`), jest malowane raz i potem tylko skalowane.

**Pomiar Why Bengals** (emulacja Maca, 1440 × 900 w 2x; czas procesora w procesie strony na tym samym odcinku przewijania, nie fps):

| Moment | Przed | Po |
|---|---|---|
| wejście zdjęcia | 2,3 s | 1,6 s |
| napis BENGALS | 4,4 s | 1,1 s |
| ciemne pasy | 2,5 s | 0,9 s |

Samo rozmycie paska podwajało pracę procesu graficznego przy karcie i napisie (0,37–0,39 s z nim, 0,19 s bez niego).

**Stan:** właściciel potwierdził na Macu, że działa płynnie (commity `ee4a9c1`, `38e09d2`, `38f25c1`). Liczb fps z Maca nie zapisano. Nie wiadomo też, ile na scenach WebGL dało samo szkło, a ile lżejsze sceny i ślad kursora, bo zmieniły się naraz.

**Gdyby wracało:** `?fps=1` pokazuje licznik klatek (`?fps=0` wyłącza), `?gl=full` wyłącza poprawki dla Maca, `?gl=light` je przywraca. Szukać `backdrop-filter`, maski SVG albo `mask-image` na czymś dużym, co się rusza lub skaluje. Odstępy między klatkami w emulacji nic nie pokazują (zawsze 16 ms): trzeba mierzyć czas procesora (`SystemInfo.getProcessInfo` w Chrome).

## Home: karta „Born with rosettes” pojawiała się nagle

**Objaw:** na zdjęciu kota po corridor karta z napisem „Born with rosettes” nie wchodziła płynnie, tylko wyskakiwała. Na każdym sprzęcie.

**Przyczyna:** to nie był brak płynności, tylko za krótkie wejście. Animacja jest przywiązana do przewijania, a krycie karty miało krzywą `power3.out`, która prawie całą zmianę robi na samym początku. Karta przechodziła od niewidocznej do 62% (laptop) i 71% (telefon) na 1/10 wysokości ekranu, czyli przy jednym ruchu kółka lub krótkim machnięciu palcem. Znikała podobnie szybko.

**Dwie pierwsze poprawki nie wystarczyły.** Dłuższe wejście przywiązane do przewijania (`ea33b85`, `a151aaf`) nadal zależało od szybkości ruchu: przy szybkim tekst wskakiwał, przy wolnym zostawał w połowie. Tekst miał też własny ruch wewnątrz ruszającej się karty. Do tego karta zaczynała wchodzić, zanim zdjęcie wypełniło ekran.

**Poprawka (wszystkie urządzenia):** `src/scripts/why-bengals.ts`, `arriveFact`.
- Karta odgrywa się sama, we własnym tempie, gdy zdjęcie wypełni cały ekran (jeden ekran przewijania od początku `.why-track`). Szybkość przewijania nie ma na to wpływu.
- Karta rozjaśnia się przez 1 s i podnosi o 24 px. Nagłówek i opis tylko się rozjaśniają (po 1,1 s, jeden po drugim), bez własnego ruchu. Całość trwa około 1,7 s.
- Przy cofaniu karta znika trzy razy szybciej, bo zdjęcie zaraz się zmniejsza.
- Zniknięcie w dół dalej idzie za przewijaniem, ale na pudełku `.why-fact`, żeby dwie animacje nie sterowały tym samym elementem.
- Reszta osi czasu sekcji zaczyna się dokładnie wtedy, gdy zdjęcie jest pełne (pętla `fullAt` na końcu skryptu). Sekcja jest dłuższa o 0,35 ekranu (`--screens` w `WhyBengals.astro`), żeby dalsza część nie przyspieszyła.

**Stan:** sprawdzone w emulacji laptopa, telefonu i tabletu z Androidem: przed pełnym zdjęciem karty nie ma, a po nagłym przeskoku przewijania i tak wchodzi równo. Na prawdziwym sprzęcie jeszcze niepotwierdzone.

**Gdyby wracało:** tempo zmieniają `duration` w `arriveFact`. Tekstu do czytania nie przywiązywać do przewijania: lepiej uruchomić go w wybranym miejscu i dać mu własny czas.

## Home: przeskok przy zdjęciu kota przy pierwszym wejściu w nowej sesji

**Objaw:** w nowej sesji pierwsze dojście do zdjęcia kota po corridor przeskakiwało. Za drugim razem było dobrze.

**Przyczyna:** układ strony się nie ruszał. Cała praca nad zdjęciem wypadała dokładnie w chwili jego wejścia:
1. **Pobieranie.** Zdjęcie miało `loading="lazy"`, więc ruszało po plik dopiero niedaleko sceny. Przy 3 Mb/s i szybkim przewijaniu nie zdążyło w ogóle. Potem było już w pamięci przeglądarki, dlatego za drugim razem działało.
2. **Dekodowanie.** Zdjęcie było do końca ukryte (`visibility: hidden`), więc przeglądarka rozpakowywała je dopiero przy pokazaniu: 39 ms jednym ciągiem na laptopie.
3. **Animowane zaokrąglenie rogów** (28 → 0). Każda zmiana `border-radius` kazała malować cały kadr z maskami od nowa. To działo się przy każdym wejściu, ale przy pierwszym dokładało się do reszty.

**Poprawka:**
- `src/scripts/warm-photos.ts` (nowy): `warmPhotos` pobiera i dekoduje zdjęcia corridor i zdjęcie kota w tle, po załadowaniu strony, więc pierwszy ekran na nie nie czeka. `fadeWhenLate`: jeśli zdjęcie mimo to się spóźni, wchodzi łagodnie przez 0,7 s.
- `src/scripts/why-bengals.ts`: zdjęcie startuje z krycia 0,001 zamiast 0, żeby przeglądarka namalowała je przed wejściem. Ma własną warstwę (`will-change`) na wszystkich urządzeniach poza Androidem, gdzie jest canvas. Rogi są od początku proste.

**Pomiar** (emulacja laptopa 1440 × 900 w 2x, malowanie od początku wejścia zdjęcia do pojawienia się karty): około 815 ms przed usunięciem zaokrąglenia, około 20 ms po.

**Stan:** sprawdzone w emulacji laptopa, telefonu i tabletu z Androidem, z pustą pamięcią przeglądarki. Na prawdziwym sprzęcie jeszcze niepotwierdzone.

**Gdyby wracało:** testować w nowym oknie prywatnym z ograniczoną siecią, bo zwykłe odświeżenie ma już zdjęcia w pamięci. Nie animować `border-radius` na dużych zdjęciach.
