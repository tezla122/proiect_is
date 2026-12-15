**Autori:** Victor Stoica, Dan Rotar, Obada Alex
**Proiect:** Software Engineering (Ingineria Sistemelor Software)

Aplicație web interactivă pentru explorarea restaurantelor și cafenelelor din Cluj-Napoca. Proiectul folosește o arhitectură decuplată client-server: **Spring Boot REST API** (arhitectură pe straturi) în backend și **React 18** (Vite + MapLibre GL) în frontend.

![Demo Cluj Explorer](docs/media/brag.gif)

## Funcționalități

### Hartă și explorare spațială
- Harta folosește stilul Esri World Street Map (stradal) sau Esri World Imagery cu Reference Places (satelit), cu 398 de localuri reale și coordonate preluate din OpenStreetMap.
- Vibe Crawl: scenarii de tip „Cafea → Prânz → Cocktail”. Pentru fiecare scenariu sunt propuse 3 localuri apropiate și o rută pietonală (OSRM) cu distanța și timpul estimat.
- Filtrul „Deschis acum” folosește programul din `opening_hours` (OSM) sau un fallback editabil. Pin-urile localurilor închise devin semi-transparente.
- Clustering pe zone: la zoom mic, pin-urile se grupează pe cartiere sau străzi (de exemplu Piezișă sau Piața Muzeului), cu numărul de localuri și vibe-ul dominant.
- Locația curentă: controlul de geolocalizare (`maplibregl.GeolocateControl`) centrează harta pe utilizator la pornire.

### Vibe-uri
- Fiecare local afișează o bară procentuală cu cele mai votate 3 vibe-uri și segmentul „Altele”, care însumează 100%. Detaliile apar la hover și la click.
- Voturile se recalculează imediat după trimiterea unei recenzii cu până la 3 vibe-uri.
- Caruselul de vibe-uri se derulează cu săgeți, cu rotița mouse-ului sau cu scrollbar.
- Filtrare pe mai multe vibe-uri, cu comutatorul „Oricare / Toate”.
- Pin-urile preiau culoarea și pictograma vibe-ului dominant. Legenda este dinamică și permite filtrarea prin click.

### Căutare și sortare
- Căutare unificată după nume, stradă, bucătărie sau vibe-uri, cu selector de vibe-uri pe categorii și un șir cu vibe-urile populare.
- Sortare după relevanță, rating, numărul de voturi sau distanța față de centru.
- Filtru rapid pentru rating 4.5 și peste, buton „Surprinde-mă” și scurtături de tastatură: `Ctrl+K`, `/` și `Esc`.

### Fișa unui local
- Fotografii, nume, adresă, specificul culinar, bara procentuală a vibe-urilor, un citat dintr-o recenzie recentă și rating cu stele.

### Recenzii și voturi
- Panou de recenzii sub formă de notițe lipite pe un tablou sau de listă simplă. Sortare după popularitate, dată sau rating.
- Recomandarea comunității se afișează pe recenzia cu numărul 1.
- Selector de rating cu jumătăți de stea (1.0 – 5.0) și widget de vot cu sincronizare live.
- Fiecare recenzie poate avea mai multe vibe-uri și un bon fiscal scanat.
- Endpoint-uri: `POST /api/venues/{id}/reviews`, `POST /api/venues/{id}/reviews/{reviewId}/vote` și `POST /api/venues/{id}/vibe-vote`. Mediile ratingurilor se calculează în jumătăți de punct.

### Puncte Explorer și clasament
- Doar utilizatorii autentificați pot scrie recenzii și pot câștiga puncte.
- Recenzie standard (+15 puncte): cel mult una per local și per utilizator.
- Recenzie verificată (+75 puncte la prima, +25 la următoarele): nu are limită, dar necesită un bon fiscal scanat automat, cu ștampila „BON FISCAL VERIFICAT”.
- Bonus Pioneer Explorer (+35 puncte) pentru primele recenzii scrise la un local.
- Bonus Vibe Oracle (+20 puncte) când vibe-ul ales coincide cu cel dominant.
- Clasament săptămânal cu endpoint-ul `GET /api/leaderboard`, podium pentru primii trei, countdown până la resetarea săptămânală și ranguri de onoare: Novice Foodie, Vibe Hunter, Master Gourmet și Cluj Legend.

### Rezervări și evenimente private
- Rezervare standard, gratuită, sau VIP. Garanția VIP se poate plăti cu card bancar (simulare Luhn și 3D Secure 2.0) sau cu 100 de puncte Explorer.
- Eveniment privat sau grup mare (10 – 100+ persoane): nuntă, botez, eveniment corporate, aniversare sau o cerere personalizată. Sunt disponibile servicii opționale, precum terasă privată, meniu prestabilit, open bar, DJ sau tort.
- Cererile ajung direct la managerul localului, sub forma unui tichet digital.

### Cont și profil
- Înregistrare și autentificare cu JWT, parole criptate cu BCrypt.
- Conturile se salvează în PostgreSQL sau în H2.
- Roluri `USER` și `ADMIN`, verificare pentru utilizatorii blocați, portofel de puncte și listă de favorite.

### Administrare
- Panou admin cu mai multe tab-uri:
  - Utilizatori: căutare, blocare sau restaurare, sold de puncte.
  - Rezervări și evenimente: vizualizare live a rezervărilor și a cererilor.
  - RAG Vector Store: metrici și reindexare instantanee.

### Cluj Vibe AI (RAG)
- Recuperare hibridă: vector store TF-IDF normalizat L2 cu similaritate cosinus peste toate localurile și recenziile.
- Ontologie bilingvă RO/EN, cu peste 160 de expresii (de exemplu *fancy*, *horror*, *gotic*, *misterios*, *rooftop*, *study*, *romantic*).
- Extragere automată de constrângeri: tipul localului, rating minim, bon verificat.
- Generare dublă: Google Gemini API (variabila `GEMINI_API_KEY`) cu fallback pe un sintetizator RAG local, care funcționează offline, fără cheie.
- Reindexare automată la fiecare recenzie sau vot nou.
- Panou RAG Trace cu latența, scorurile, numărul de tokeni și sincronizarea cu filtrele hărții. Se deschide cu `Ctrl+K`.

### City Insights
- Dashboard cu pulsul vibe-urilor, histogramă de rating-uri, străzi cu cele mai multe localuri și top localuri.

### Rulare și infrastructură
- Scripturile `run.bat` și `run.ps1` detectează automat PostgreSQL și, dacă nu este pornit, folosesc baza de date H2 in-memory.
- `docker-compose.yml` pornește aplicația împreună cu PostgreSQL.
- Plățile Stripe sunt în mod demo. Detalii în secțiunea Stripe de mai jos.

## Arhitectura proiectului

Backend-ul urmează o arhitectură pe straturi (REST API), iar frontend-ul are o arhitectură bazată pe componente.

```
map-app/
├── frontend/                                   # Frontend React 18 (Vite)
│   ├── public/
│   │   └── venues.json                         # Date statice de fallback
│   ├── src/
│   │   ├── components/
│   │   │   ├── Map.jsx                         # Canvas MapLibre GL, GeolocateControl, Popups
│   │   │   ├── Sidebar.jsx                     # Panou lateral (căutare, statistici, filtre, carusel vibe-uri)
│   │   │   ├── VenueCard.jsx                   # Card de local cu fotografie, vibe-uri, rating
│   │   │   ├── ReviewPinBoard.jsx              # Tablou cu recenzii, scanare bon fiscal și puncte
│   │   │   ├── LeaderboardModal.jsx            # Clasament săptămânal cu podium și timer de resetare
│   │   │   ├── TopNav.jsx                      # Butoane de navigație (Leaderboard, Admin, etichete, toggle)
│   │   │   ├── AdminPanel.jsx                  # Panou de administrare (utilizatori, blocare, restaurare)
│   │   │   ├── PaymentReturnBanner.jsx         # Notificare cu rezultatul plății Stripe Checkout
│   │   │   ├── Legend.jsx                      # Legenda markerelor
│   │   │   ├── VibeBar.jsx                     # Bară procentuală (top 3 + Altele = 100%)
│   │   │   ├── VibeSelector.jsx                # Combobox cu 40+ vibe-uri și propunere de vibe nou
│   │   │   ├── AuthModal.jsx                   # Autentificare și înregistrare JWT
│   │   │   ├── ProfileModal.jsx                # Profil utilizator, portofel de puncte și favorite
│   │   │   ├── ReservationModal.jsx            # Rezervare (gratuită, Stripe Checkout sau 100 de puncte)
│   │   │   ├── RagAssistant.jsx                # Cluj Vibe AI: chat RAG cu carduri și RAG Trace
│   │   │   └── CityInsightsModal.jsx           # Dashboard cu analize pentru Cluj
│   │   ├── vibesConfig.js                      # Configurația celor 17 vibe-uri și a paletei de bilete
│   │   ├── App.jsx                             # Starea globală React
│   │   ├── main.jsx                            # Punct de intrare React
│   │   └── index.css                           # Stiluri UI, glassmorphism și tablou de corkboard
│   ├── index.html                              # Șablon HTML
│   ├── vite.config.js                          # Configurare Vite și proxy către Spring Boot
│   └── package.json                            # Dependențe React 18, MapLibre GL
│
├── src/main/java/com/mapapp/
│   ├── model/                                  # 1. Modele de domeniu
│   │   ├── Venue.java                          # Entitatea local (fotografii, vibe-uri, recenzii)
│   │   └── Review.java                         # Entitatea recenzie (autor, rating, culoare bilet, rotire)
│   ├── repository/                             # 2. Stratul de repository
│   │   └── VenueRepository.java                # Gestiunea datelor și a recenziilor (thread-safe)
│   ├── service/                                # 3. Stratul de servicii (logica de business)
│   │   ├── VenueService.java                   # Filtrare, căutare, recenzii și reindexare RAG
│   │   └── RagService.java                     # RAG hibrid (TF-IDF cosinus, ontologie RO/EN, Gemini)
│   ├── controller/                             # 4. Stratul de controlere (endpoint-uri REST)
│   │   ├── VenueController.java                # /api/venues, /api/venues/{id}/reviews (GET, POST)
│   │   └── RagController.java                  # /api/rag/chat, /api/rag/status, /api/rag/reindex
│   ├── config/
│   │   └── CorsConfig.java                     # Configurare CORS pentru serverul de dezvoltare
│   └── MapApplication.java                     # Clasa principală Spring Boot
│
└── src/main/resources/
    ├── application.properties
    └── static/                                 # 5. View (build-ul React integrat)
        ├── index.html                          # Bundle HTML Vite
        ├── assets/                             # JavaScript și CSS optimizat
        └── venues.json                         # Baza de date cu 398 de localuri din Cluj
```

## Cum rulezi proiectul

### Opțiunea 1: Rulare rapidă cu scriptul automat (recomandat)
Scriptul `run.bat` detectează dacă PostgreSQL este pornit. Dacă nu este, pornește aplicația cu baza de date H2 in-memory, fără instalări suplimentare:

```powershell
cd D:\map-app
.\run.bat
```

Sau direct prin Maven, cu profilul H2:
```powershell
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=h2"
```

Dacă PostgreSQL rulează pe portul 5432:
```powershell
.\mvnw.cmd spring-boot:run
```

Deschide în browser: **http://localhost:8080** (folosește `Ctrl + F5` pentru a reîncărca fără cache).

### Opțiunea 2: Docker Compose (recomandat pentru PostgreSQL și Stripe)

```powershell
cd D:\map-app
copy .env.example .env
# setează STRIPE_SECRET_KEY=sk_test_... și STRIPE_WEBHOOK_SECRET=whsec_...
docker compose up --build
```

Deschide: **http://localhost:8080**

### Opțiunea 3: Vite cu hot-reload

```powershell
cd D:\map-app\frontend
npm run dev
```

Deschide: **http://localhost:5173**

## Conturi seed

- Utilizator demo: `alex@cluj.ro` / `password123`
- Administrator: `admin@cluj.ro` / `admin123`

## Stripe (demo / test, fără bani reali)

VIP-ul plătit prin Stripe rămâne `PENDING_PAYMENT` până când webhook-ul confirmă plata.

1. Instalează CLI-ul Stripe: `winget install --id Stripe.StripeCli -e`
2. Cu aplicația pornită pe portul 8080, rulează:

```powershell
stripe listen --forward-to localhost:8080/api/payments/webhook --events checkout.session.completed
```

3. Copiază `whsec_...` în `.env`, în variabila `STRIPE_WEBHOOK_SECRET`, apoi rulează:
`docker compose up -d --force-recreate app`
4. Card de test: `4242 4242 4242 4242`

Rezervările gratuite și cele VIP plătite cu puncte se confirmă imediat, fără webhook.
