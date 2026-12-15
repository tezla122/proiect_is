# Cluj Explorer — Proiect Ingineria Sistemelor Software (proiect_is) 📍🗺️

**Autori:** Victor Stoica, Dan Rotar  
**Proiect:** Software Engineering (Ingineria Sistemelor Software)

Aplicație web interactivă pentru explorarea restaurantelor și cafenelelor din Cluj-Napoca, dezvoltată pe o arhitectură decuplată client-server: **Spring Boot REST API (Layered Architecture)** în backend și **React 18 (Vite + MapLibre GL)** în frontend.

---

## 🎬 Video de prezentare

![Cluj Explorer — previzualizare animată](docs/media/brag.gif)

*Previzualizare animată fără sunet. [Videoclipul complet (20 de secunde, 1920×1080, cu muzică)](docs/media/brag.mp4). Videoclipul folosește aplicația reală rulată local, fără backend.*

---

## 📋 Matrice Funcționalități (Requirements Status)

| Funcționalitate | Status | Detalii Implementare |
| :--- | :---: | :--- |
| **Feature de mapă** | ✅ Implementat | Hărți de înaltă rezoluție **Esri World Street Map** (stradal clar, fără watermark-uri) și **Esri World Imagery + Reference Places** (satelit), 398 de localuri reale cu coordonate precise de acoperiș din OpenStreetMap. |
| **Hartă & Explorare Spațială** | ✅ Implementat | • **Vibe Crawl**: scenarii tip „Cafea → Prânz → Cocktail”, 3 localuri apropiate + rută pietonală (OSRM) cu distanță & timp estimat.<br>• **Filtru Deschis acum**: `opening_hours` OSM / fallback editabil; pin-urile închise devin semi-transparente.<br>• **Clustering pe zone**: la zoom-out, pin-urile se grupează pe cartiere/străzi (Piezișă, Piața Muzeului etc.) cu număr de localuri și vibe dominant. |
| **Sistem Vibe-uri Procentuale & Dinamice** | ✅ Implementat | • **Top 3 Vibe-uri + Altele**: Fiecare local afișează o bară segmentată multicoloră cu top 3 cele mai votate vibe-uri + segmentul „Altele” (cu popover interactiv la hover și click), însumând strict 100%.<br>• **Recalculare în timp real**: La trimiterea unei recenzii cu vibe-uri (până la 3 selectabile), voturile se contorizează imediat.<br>• **Carusel Vibe-uri cu derulare**: Săgeți de navigare (`‹` și `›`), suport pentru rotița mouse-ului (`onWheel`) și scrollbar discret.<br>• **Filtrare Vibe Inteligentă**: Comutator minimalist Apple/Linear `[ Oricare \| Toate ]` când sunt selectate mai multe vibe-uri. |
| **Pin-uri cu Culoare & Emoji Dominant** | ✅ Implementat | Fiecare pin de pe hartă preia culoarea și iconița emoji a vibe-ului său dominant (Rank 1), creând o hartă termică a atmosferei orașului. Legendă dinamică cu filtrare directă la click. |
| **Căutare & Filtrare Modernă** | ✅ Implementat | Căutare unificată după nume, stradă, bucătărie sau vibe-uri, popover dedicat de selectare vibe cu categorii, strip orizontal de vibe-uri populare. |
| **Locația curentă la pornire** | ✅ Implementat | Control de geolocalizare HTML5 integrat (`maplibregl.GeolocateControl`) care detectează și centrează automat utilizatorul pe hartă. |
| **Vizualizare Restaurant / Cafenea** | ✅ Implementat | • **Poze**: Fotografii de rezoluție înaltă specifice fiecărui local.<br>• **Titlu & Adresă**: Nume, stradă, număr, specific culinar cu diacritice corecte.<br>• **Bară Procentuală Vibe**: Distribuția clară a voturilor de atmosferă.<br>• **Recenzii**: Citat din recenzie recentă și rating cu steluțe. |
| **Review Board Modern (Airbnb / Linear Style)** | ✅ Implementat | Panou unificat cu notițe post-it 3D sau listă curată: sortare automată (Populare, Recente, Rating), recomandare de comunitate pe recenzia #1, selector interactiv cu jumătăți de stea (1.0 - 5.0), widget compact de vot `[ ▲ score ▼ ]` cu sincronizare live, multi-vibe tags și scanare bon fiscal. |
| **Sistem Adăugare Recenzii & Vot Vibe** | ✅ Implementat | Endpoint-uri `POST /api/venues/{id}/reviews`, `POST /api/venues/{id}/reviews/{reviewId}/vote` și `POST /api/venues/{id}/vibe-vote` cu persistență instantanee și calcul al mediilor de rating în jumătăți de punct. |
| **Puncte Explorer & Gamification** | ✅ Implementat | • **Autentificare obligatorie**: Doar utilizatorii autentificați pot publica recenzii și câștiga puncte.<br>• **Recenzii Standard (+15 pct)**: Limită strictă de **maxim 1 recenzie standard per local** per utilizator pentru a preveni abuzul.<br>• **Recenzii Verificate (Trusted) (+75 pct prima / +25 pct)**: Fără limită de număr (oricâte vizite reale). Necesită poză bon fiscal / chitanță cu scanare automată și ștampilă oficială `🛡️ BON FISCAL VERIFICAT`.<br>• **Bonus Pioneer Explorer (+35 pct)**: La primele recenzii scrise la un local.<br>• **Bonus Vibe Oracle (+20 pct)**: Dacă vibe-ul ales coincide cu cel dominant! |
| **Leaderboard Săptămânal Cluj** | ✅ Implementat | Endpoint `GET /api/leaderboard`, podium 3D pentru Top 3 exploratori, contor countdown de resetare săptămânală, ranguri de onoare (*Novice Foodie 🌱, Vibe Hunter 🎯, Master Gourmet 💎, Cluj Legend 👑*). |
| **Rezervare Masă & Cereri Evenimente Private** | ✅ Implementat | • **Rezervare Standard**: Gratuită, Garanție VIP via Card Bancar (cu simulare Luhn & 3D Secure 2.0) sau **VIP cu 100 Puncte Explorer**.<br>• **Eveniment Privat / Grup Mare (10 - 100+ pers)**: Nuntă, cununie, botez, corporate, aniversare sau contact custom cu servicii opționale (terasă privată, meniu prestabilit, open bar, sonorizare DJ, tort), transmis direct managerului localului cu tichet digital dedicat. |
| **Autentificare & Profil Utilizator** | ✅ Implementat | Înregistrare / login JWT + **BCrypt**, conturi în **PostgreSQL** / **H2**, roluri (`USER`/`ADMIN`), ban check, portofel de puncte, favorite ❤️. Demo: `alex@cluj.ro` / `password123`. |
| **Admin Site (Centru de Comandă)** | ✅ Implementat | Panou admin multi-tab: **Utilizatori** (căutare, ban / restaurare, sold puncte), **Rezervări & Evenimente** (vizualizare live rezervări & cereri nunți/corporate) și **RAG Vector Store** (metrici + reindexare instant). Cont: `admin@cluj.ro` / `admin123`. |
| **Docker + PostgreSQL + H2 Fallback** | ✅ Implementat | `run.bat` și `run.ps1` pornesc instant cu detectare automată Postgres și fallback automat pe H2 in-memory (zero instalări). `docker-compose.yml` inclus. |
| **RAG pentru Vibe (Cluj Vibe AI)** | ✅ Implementat | • **Hybrid Vector Retrieval**: Vector Store TF-IDF normalizat L2 + Cosine Similarity peste toate cele 398 localuri și recenziile comunității + ontologie bilingvă RO/EN (160+ expresii pentru *fancy, horror, gotic, misterios, rooftop, study, romantic* etc.) + extragere automată de constrângeri (tip, rating minim, bon verificat).<br>• **Generare Dual-Mode**: Integrare **Google Gemini API** (`GEMINI_API_KEY`) cu fallback automat pe **Local Grounded RAG Synthesizer** (funcționează 100% offline/fără cheie, 0 halucinații).<br>• **Reindexare Live & RAG X-Ray**: Reindexare automată la fiecare recenzie/vot nou + inspector transparent `🔬 RAG Trace` (latență ms, scor Cosine/Vibe/Review, tokeni, sincronizare filtre pe hartă + scurtătură `Ctrl+K`). |
| **Cluj City Insights & Smart Discovery** | ✅ Implementat | Dashboard executiv **📊 City Insights** (pulsul vibe-urilor, histogramă rating-uri, străzi hotspot, top localuri), sortare multi-criteriu (*Relevanță, Rating ★, Cele mai votate, Aproape de centru*), filtru rapid `★ 4.5+`, buton **🎲 Surprinde-mă** și scurtături tastatură (`Ctrl+K`, `/`, `Esc`). |

---

## 🏗️ Arhitectura Proiectului

Proiectul adoptă **Layered Architecture (N-tier REST API)** în backend și **Component-Driven Architecture** în frontend:

```
map-app/
├── frontend/                                   # ⚛️ FRONTEND REACT 18 (Vite)
│   ├── public/
│   │   └── venues.json                         # Date statice de fallback
│   ├── src/
│   │   ├── components/
│   │   │   ├── Map.jsx                         # Canvas MapLibre GL, GeolocateControl, Popups
│   │   │   ├── Sidebar.jsx                     # Panou lateral (Search, Stats, Filtre, Carusel Vibe-uri)
│   │   │   ├── VenueCard.jsx                   # Card de local cu thumbnail foto, vibe-uri, rating
│   │   │   ├── ReviewPinBoard.jsx              # Tablou plută cu recenzii sticky notes, bon fiscal scanner & puncte
│   │   │   ├── LeaderboardModal.jsx            # Clasament săptămânal exploratori cu podium și timer reset
│   │   │   ├── TopNav.jsx                      # Butoane navigație (Leaderboard, Admin, etichete, toggle)
│   │   │   ├── AdminPanel.jsx                  # Panou administrare (listare utilizatori, ban / restore)
│   │   │   ├── PaymentReturnBanner.jsx         # Notificare rezultat plată Stripe Checkout
│   │   │   ├── Legend.jsx                      # Legendă dinamică markeri
│   │   │   ├── VibeBar.jsx                     # Bară segmentată procentuală (Top 3 + Altele = 100%)
│   │   │   ├── VibeSelector.jsx                # Combobox 40+ vibe-uri și propunere vibe nou
│   │   │   ├── AuthModal.jsx                   # Autentificare și înregistrare JWT
│   │   │   ├── ProfileModal.jsx                # Profil utilizator, portofel puncte și favorite
│   │   │   ├── ReservationModal.jsx            # Rezervare masă (gratuită, Stripe Checkout sau 100 pct Explorer)
│   │   │   ├── RagAssistant.jsx                # ✨ Cluj Vibe AI — Chat RAG cu carduri interactive & RAG X-Ray Trace
│   │   │   └── CityInsightsModal.jsx           # 📊 Dashboard Analytics Cluj (vibe-uri, rating-uri, străzi hotspot)
│   │   ├── vibesConfig.js                      # Configurația celor 17 vibe-uri și a paletei de bilete
│   │   ├── App.jsx                             # State management global React
│   │   ├── main.jsx                            # Punct de intrare React
│   │   └── index.css                           # Slate UI, Glassmorphism & Corkboard CSS
│   ├── index.html                              # Șablon HTML
│   ├── vite.config.js                          # Configurare Vite & proxy API Spring Boot
│   └── package.json                            # Dependențe React 18, MapLibre GL
│
├── src/main/java/com/mapapp/                   # 🍃 BACKEND SPRING BOOT (Layered REST)
│   ├── model/                                  # 1. DOMAIN MODELS
│   │   ├── Venue.java                          # Entitate Local (foto, vibe-uri, recenzii)
│   │   └── Review.java                         # Entitate Recenzie (autor, rating, culoare bilet, rotire)
│   ├── repository/                             # 2. REPOSITORY LAYER
│   │   └── VenueRepository.java                # Gestiune date și recenzii (thread-safe)
│   ├── service/                                # 3. SERVICE LAYER (Business Logic)
│   │   ├── VenueService.java                   # Filtrare, căutare, recenzii + reindexare RAG live
│   │   └── RagService.java                     # Hybrid RAG (TF-IDF Cosine + Ontologie RO/EN + Gemini LLM)
│   ├── controller/                             # 4. CONTROLLER LAYER (REST Endpoints)
│   │   ├── VenueController.java                # /api/venues, /api/venues/{id}/reviews (GET, POST)
│   │   └── RagController.java                  # /api/rag/chat, /api/rag/status, /api/rag/reindex
│   ├── config/
│   │   └── CorsConfig.java                     # Configurare CORS pentru dev server
│   └── MapApplication.java                     # Clasa principală Spring Boot
│
└── src/main/resources/
    ├── application.properties
    └── static/                                 # 5. VIEW (Build-ul React integrat)
        ├── index.html                          # Bundle HTML Vite
        ├── assets/                             # JavaScript și CSS optimizat
        └── venues.json                         # Baza de date cu 398 de localuri din Cluj
```

---

## 🚀 Cum rulezi proiectul

### Opțiunea 1: Rulare rapidă cu scriptul automat (Recomandat)
Scriptul `run.bat` detectează automat dacă ai un PostgreSQL pornit. Dacă nu, pornește instantaneu cu baza de date H2 in-memory (fără să necesite vreo instalare suplimentară):

```powershell
cd D:\map-app
.\run.bat
```

Sau direct prin Maven cu profilul H2:
```powershell
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=h2"
```

Dacă ai PostgreSQL pornit pe portul 5432:
```powershell
.\mvnw.cmd spring-boot:run
```

Deschide în browser:
👉 **http://localhost:8080** *(folosește `Ctrl + F5` pentru a reîncărca fără cache)*

---

### Opțiunea 2: Docker Compose (recomandat pentru Postgres + Stripe)

```powershell
cd D:\map-app
copy .env.example .env
# setează STRIPE_SECRET_KEY=sk_test_... și STRIPE_WEBHOOK_SECRET=whsec_...
docker compose up --build
```

Deschide: **http://localhost:8080**

### Opțiunea 3: Vite hot-reload

```powershell
cd D:\map-app\frontend
npm run dev
```

👉 **http://localhost:5173**

---

## Conturi seed

| Rol | Email | Parolă |
| :--- | :--- | :--- |
| User demo | `alex@cluj.ro` | `password123` |
| Admin | `admin@cluj.ro` | `admin123` |

---

## Stripe (demo / test — fără bani reali)

VIP Stripe rămâne `PENDING_PAYMENT` până când webhook-ul confirmă plata.

1. Instalează CLI: `winget install --id Stripe.StripeCli -e`
2. Cu app-ul pe 8080:

```powershell
stripe listen --forward-to localhost:8080/api/payments/webhook --events checkout.session.completed
```

3. Copiază `whsec_...` în `.env` → `STRIPE_WEBHOOK_SECRET`, apoi:
`docker compose up -d --force-recreate app`
4. Card test: `4242 4242 4242 4242`

Rezervările **gratuite** și **VIP cu puncte** confirmă imediat (fără webhook).
