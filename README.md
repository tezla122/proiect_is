# Cluj Explorer — Proiect Ingineria Sistemelor Software (proiect_is) 📍🗺️

**Autori:** Victor Stoica, Dan Rotar  
**Proiect:** Software Engineering (Ingineria Sistemelor Software)

Aplicație web interactivă pentru explorarea restaurantelor și cafenelelor din Cluj-Napoca, dezvoltată pe o arhitectură decuplată client-server: **Spring Boot REST API (Layered Architecture)** în backend și **React 18 (Vite + MapLibre GL)** în frontend.

---

## 📋 Matrice Funcționalități (Requirements Status)

| Funcționalitate | Status | Detalii Implementare |
| :--- | :---: | :--- |
| **Feature de mapă** | ✅ Implementat | Hartă satelit Google Maps + etichete de străzi CartoDB (on/off), 398 de localuri reale cu coordonate precise de acoperiș din OpenStreetMap. |
| **Căutare după vibe** | ✅ Implementat | 17 categorii de vibe-uri (Romantic, Aesthetic, Business, Terasă, Specialty Coffee, Pet Friendly, Party, Fine Dining, etc.) cu filtrare instant și carusel interactiv. |
| **Locația curentă la pornire** | ✅ Implementat | Control de geolocalizare HTML5 integrat (`maplibregl.GeolocateControl`) care detectează și centrează automat utilizatorul pe hartă. |
| **Vizualizare Restaurant / Cafenea** | ✅ Implementat | • **Poze**: Fotografii de rezoluție înaltă specifice fiecărui local.<br>• **Titlu & Adresă**: Nume, stradă, număr, specific culinar.<br>• **Vibe-uri**: Tag-uri colorate cu iconițe emoji.<br>• **Recenzii**: Citat din recenzie recentă și rating cu steluțe. |
| **Guest Review Pin Board** | ✅ Implementat | Panou tip tablă de plută (*corkboard*) cu bilete post-it 3D înclinate realist, pioneze metalice, filtrare recenzii și formular interactiv cu previzualizare live. |
| **Sistem Adăugare Recenzii** | ✅ Implementat | Endpoint `POST /api/venues/{id}/reviews` care persistă noua notiță, recalculează media notelor și o afișează instant pe board. |
| **Autentificare & Profil Utilizator** | ✅ Implementat | Înregistrare, login, token-uri securizate JWT (HMAC-SHA256), profil utilizator, salvare localuri favorite cu inimioară ❤️ și vizualizare istoric rezervări active. Cont demo pre-configurat (`alex@cluj.ro` / `password123`). |
| **Rezervare loc la masă (plată / nu)** | ✅ Implementat | Selectare dată, oră, număr persoane, zonă (Terasă, Interior, Geam). Opțiune de rezervare gratuită sau Garanție Masă VIP (50 RON) cu **validare live și server a cardului prin Algoritmul Luhn (Mod 10 Checksum - ISO/IEC 7812)**, card 3D animat flip și generare bilet digital de confirmare (`RES-CLUJ-XXXX`). |
| **Admin Site** | ⏳ În Planificare | Panou securizat pentru moderare recenzii și adăugare/editare localuri noi. |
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
│   │   │   ├── ReviewPinBoard.jsx              # Tablou plută (Corkboard) cu recenzii sticky notes 3D
│   │   │   ├── TopNav.jsx                      # Butoane navigație (comutator etichete străzi, toggle)
│   │   │   └── Legend.jsx                      # Legendă markeri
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
