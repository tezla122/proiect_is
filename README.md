# Cluj Explorer — Proiect Ingineria Sistemelor Software (proiect_is) 📍🗺️

**Autori:** Victor Stoica, Dan Rotar  
**Proiect:** Software Engineering (Ingineria Sistemelor Software)

Aplicație web interactivă pentru explorarea restaurantelor și cafenelelor din Cluj-Napoca, dezvoltată pe o arhitectură decuplată client-server: **Spring Boot REST API (Layered Architecture)** în backend și **React 18 (Vite + MapLibre GL)** în frontend.

---

## 📋 Matrice Funcționalități (Requirements Status)

| Funcționalitate | Status | Detalii Implementare |
| :--- | :---: | :--- |
| **Feature de mapă** | ✅ Implementat | Hartă satelit Google Maps + etichete de străzi CartoDB (on/off), 398 de localuri reale cu coordonate precise de acoperiș din OpenStreetMap. |
| **Sistem Vibe-uri Procentuale & Dinamice** | ✅ Implementat | • **Top 3 Vibe-uri + Altele**: Fiecare local afișează o bară segmentată multicoloră cu top 3 cele mai votate vibe-uri + segmentul „Altele”, însumând strict 100%.<br>• **Recalculare în timp real**: La trimiterea unei recenzii cu un anumit vibe, votul se contorizează imediat și recalculează procentele și vibe-ul dominant.<br>• **Peste 40 de stări/vibe-uri**: De la clasice (Romantic, Aesthetic, Cozy) la stări puternice (Terrific, Horror, Scary, Sad, Gothic, Euphoric, Nostalgic, etc.).<br>• **Propunere Vibe Personalizat**: Utilizatorii pot crea un vibe nou dacă nu îl găsesc în listă, marcat ca `⏳ În curs de verificare de admin/comunitate`. |
| **Pin-uri cu Culoare & Emoji Dominant** | ✅ Implementat | Fiecare pin de pe hartă preia culoarea și iconița emoji a vibe-ului său dominant (Rank 1), creând o hartă termică a atmosferei orașului. Legendă dinamică cu filtrare directă la click. |
| **Căutare & Filtrare Modernă** | ✅ Implementat | Căutare unificată după nume, stradă, bucătărie sau vibe-uri, popover dedicat de selectare vibe cu categorii, strip orizontal de vibe-uri populare (fără scrollbar de browser). |
| **Locația curentă la pornire** | ✅ Implementat | Control de geolocalizare HTML5 integrat (`maplibregl.GeolocateControl`) care detectează și centrează automat utilizatorul pe hartă. |
| **Vizualizare Restaurant / Cafenea** | ✅ Implementat | • **Poze**: Fotografii de rezoluție înaltă specifice fiecărui local.<br>• **Titlu & Adresă**: Nume, stradă, număr, specific culinar.<br>• **Bară Procentuală Vibe**: Distribuția clară a voturilor de atmosferă.<br>• **Recenzii**: Citat din recenzie recentă și rating cu steluțe. |
| **Guest Review Pin Board** | ✅ Implementat | Panou tip tablă de plută (*corkboard*) cu bilete post-it 3D înclinate realist, pioneze metalice, antet cu distribuție de vibe-uri și formular de recenzie cu selector avansat de vibe. |
| **Sistem Adăugare Recenzii & Vot Vibe** | ✅ Implementat | Endpoint-uri `POST /api/venues/{id}/reviews` și `POST /api/venues/{id}/vibe-vote` care persistă noua notiță, contorizează votul și actualizează media și vibe-ul dominant. |
| **Puncte Explorer & Gamification** | ✅ Implementat | • **Autentificare obligatorie**: Doar utilizatorii autentificați pot publica recenzii și câștiga puncte.<br>• **Recenzii Standard (+15 pct)**: Limită strictă de **maxim 1 recenzie standard per local** per utilizator pentru a preveni abuzul și spam-ul.<br>• **Recenzii Verificate (Trusted) (+75 pct prima / +25 pct)**: Fără limită de număr (oricâte vizite reale). Necesită upload poză bon fiscal / chitanță cu scanare automată și ștampilă oficială `🛡️ BON FISCAL VERIFICAT`.<br>• **Bonus Pioneer Explorer (+35 pct)**: La primele 3 recenzii scrise la un local nou.<br>• **Bonus Vibe Oracle (+20 pct)**: Dacă vibe-ul ales este sau devine vibe-ul dominant al comunității! |
| **Leaderboard Săptămânal Cluj** | ✅ Implementat | Endpoint `GET /api/leaderboard`, podium 3D pentru Top 3 exploratori, contor countdown de resetare săptămânală (în fiecare duminică la miezul nopții), ranguri de onoare (*Novice Foodie 🌱, Vibe Hunter 🎯, Master Gourmet 💎, Cluj Legend 👑*). |
| **Rezervare VIP cu Puncte Explorer** | ✅ Implementat | Opțiune exclusivă în modulul de rezervare: utilizatorii pot debloca masa VIP garantată (la geam sau pe terasă) consumând **100 de Puncte Explorer**, fără a mai introduce date de card bancar! |
| **Autentificare & Profil Utilizator** | ✅ Implementat | Înregistrare, login, token-uri securizate JWT (HMAC-SHA256), profil utilizator cu portofel de puncte, salvare localuri favorite cu inimioară ❤️ și vizualizare istoric rezervări active. Cont demo pre-configurat (`alex@cluj.ro` / `password123`). |
| **Rezervare loc la masă (plată / nu)** | ✅ Implementat | Selectare dată, oră, număr persoane, zonă (Terasă, Interior, Geam). Opțiune de rezervare gratuită sau Garanție Masă VIP (50 RON) cu **validare live și server a cardului prin Algoritmul Luhn (Mod 10 Checksum - ISO/IEC 7812)**, card 3D animat flip și generare bilet digital de confirmare (`RES-CLUJ-XXXX`). |
| **Admin Site** | ⏳ În Planificare | Panou securizat pentru moderare recenzii, validare vibe-uri propuse de utilizatori și adăugare/editare localuri noi. |
| **RAG pentru Vibe** | ⏳ În Planificare | Modul de Retrieval-Augmented Generation (LLM) pentru recomandări inteligente în limbaj natural („Vreau un loc liniștit de citit aproape de centru cu ceai bun”). |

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
│   │   │   ├── TopNav.jsx                      # Butoane navigație (Leaderboard, comutator etichete, toggle)
│   │   │   ├── Legend.jsx                      # Legendă dinamică markeri
│   │   │   ├── VibeBar.jsx                     # Bară segmentată procentuală (Top 3 + Altele = 100%)
│   │   │   ├── VibeSelector.jsx                # Combobox 40+ vibe-uri și propunere vibe nou
│   │   │   ├── AuthModal.jsx                   # Autentificare și înregistrare JWT
│   │   │   ├── ProfileModal.jsx                # Profil utilizator, portofel puncte și favorite
│   │   │   └── ReservationModal.jsx            # Rezervare masă (gratuită, plată Luhn card sau 100 pct Explorer)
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
│   │   ├── Review.java                         # Entitate Recenzie (autor, rating, culoare bilet, rotire)
│   │   └── Marker.java                         # Entitate Marker
│   ├── repository/                             # 2. REPOSITORY LAYER
│   │   ├── VenueRepository.java                # Gestiune date și recenzii (thread-safe)
│   │   └── MarkerRepository.java               # Gestiune markeri
│   ├── service/                                # 3. SERVICE LAYER (Business Logic)
│   │   ├── VenueService.java                   # Filtrare, căutare și adăugare recenzii
│   │   └── MarkerService.java                  # Serviciu markeri
│   ├── controller/                             # 4. CONTROLLER LAYER (REST Endpoints)
│   │   ├── VenueController.java                # /api/venues, /api/venues/{id}/reviews (GET, POST)
│   │   └── MarkerController.java               # /api/markers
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

### Opțiunea 1: Rulare integrată prin Spring Boot (Recomandat)
Spring Boot servește direct atât API-ul REST, cât și bundle-ul compilat React la portul `8080`:

```powershell
cd D:\map-app
.\mvnw.cmd spring-boot:run
```
Deschide în browser:
👉 **http://localhost:8080** *(folosește `Ctrl + F5` pentru a reîncărca fără cache)*

---

### Opțiunea 2: Dezvoltare React cu Hot Reloading (Vite)
Dacă dorești să modifici componentele React în timp real:

1. **Pornește backend-ul Spring Boot** (într-un terminal):
```powershell
cd D:\map-app
.\mvnw.cmd spring-boot:run
```

2. **Pornește serverul de dezvoltare Vite** (în al doilea terminal):
```powershell
cd D:\map-app\frontend
npm run dev
```
Deschide în browser:
👉 **http://localhost:5173**

3. **Recompilare bundle React pentru producție**:
Când finalizezi modificările pe frontend:
```powershell
cd D:\map-app\frontend
npm run build
```
Fisierele se compilează automat în `src/main/resources/static/`.
