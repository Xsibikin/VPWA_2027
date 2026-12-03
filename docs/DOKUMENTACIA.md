# Gather — Projektová dokumentácia (Fáza 2)

**Predmet:** Vývoj progresívnych webových aplikácií (VPWA)
**Technológie:** Vue 3, Quasar v2 (PWA), TypeScript, Pinia, AdonisJS 7, `@rlanz/socket`, PostgreSQL (Lucid ORM)

---

## 1. Zadanie

Cieľom projektu bolo navrhnúť a implementovať progresívnu webovú aplikáciu (PWA) typu Slack/IRC pre tímovú komunikáciu v reálnom čase (**Gather**, pracovný priestor **Studio North**) s responzívnym rozhraním (desktop aj mobil) a plne funkčným backendom v AdonisJS nad relačnou databázou PostgreSQL.

### Implementované prípady použitia

| # | Prípad použitia | Stav |
|---|---|---|
| 1 | Registrácia, prihlásenie a odhlásenie používateľa (`name`, `lastName`, `nick`, `email`, `password`) | Hotové |
| 2 | Zoznam kanálov (verejné aj súkromné), pozvánky pripnuté a zvýraznené navrchu zoznamu, neprečítané správy, automatické mazanie neaktívnych kanálov po 30 dňoch | Hotové |
| 3 | Príkazový riadok a príkazy `/join channelName [private]`, `/invite nickName`, `/revoke nickName`, `/kick nickName` (admin okamžite, inak 3 hlasy = trvalý ban), `/quit`, `/cancel`, `/list` | Hotové |
| 4 | Správa verejných a súkromných kanálov, oprávnenia správcu (vlastníka kanála) | Hotové |
| 5 | Opustenie a zatvorenie kanála vrátane notifikácie ostatných členov v reálnom čase | Hotové |
| 6 | Odosielanie a prijímanie správ v reálnom čase, adresovanie používateľov cez `@nickName` so zvýraznením | Hotové |
| 7 | Nekonečné načítavanie histórie správ (infinite scroll po stranách po 30 správ) | Hotové |
| 8 | Systémové notifikácie (Web Notification API) zobrazované iba pri neviditeľnej aplikácii (`$q.appVisible === false`), rešpektujúce stav **DND** a nastavenie **len zmienky (`@nick`)**, pre kanály aj súkromné správy | Hotové |
| 9 | Používateľské stavy **Online**, **DND**, **Offline**: živá propagácia zmeny stavu všetkým používateľom, blokovanie doručovania správ a „píše…“ na serveri v stave **Offline** a automatické dočítanie zmeškaných správ po návrate do **Online** | Hotové |
| 10 | Zoznam členov kanála (`/list` a dialóg členov) so živými indikátormi stavu | Hotové |
| 11 | Indikátor „píše…“ v reálnom čase vrátane živého náhľadu rozpísaného textu (pre kanály aj DM) | Hotové |
| + | Súkromné správy (Direct Messages), obľúbené konverzácie, svetlý/tmavý režim, PWA inštalácia | Hotové |

---

## 2. Fyzický dátový model

Databáza beží na PostgreSQL a pozostáva z **12 tabuliek** definovaných v migráciách (`apps/backend/database/migrations/`).

![Fyzický dátový model](physical_erd.svg)

### Prehľad tabuliek

- **`users`** — používateľské účty, unikátne `nick` a `email`, zahashované `password`, `state` (`Online | DND | Offline`), `mention_only_notif`.
- **`channels`** — verejné a súkromné kanály, vlastník (`owner_id`), téma a `last_activity_at` (pre pravidlo 30 dní neaktivity).
- **`channel_users`** — M:N väzba členstva v kanáli s príznakmi `banned`, `favorite`, `last_read_at` a unikátnym kľúčom `(user_id, channel_id)`.
- **`invites`** — pozvánky do kanálov so stavom `pending | accepted | rejected`.
- **`vote_kicks` a `vote_kick_voters`** — hlasovanie za vyhodenie člena z verejného kanála (3 hlasy → `channel_users.banned = true`).
- **`direct_chats` a `direct_chat_members`** — súkromné 1-na-1 konverzácie s príznakmi `favorite` a `last_read_at`.
- **`messages`** — správy v kanáloch aj súkromných konverzáciách (`bigserial id`, voliteľné `parent_id` pre vlákna, index `(channel_id, id)`).
- **`message_mentions`** — väzba medzi správou a zmienenými používateľmi (`@nick`).
- **`reactions` a `saved_messages`** — pripravené tabuľky pre reakcie a uložené správy.

---

## 3. Zdôvodnenie zmien oproti logickému modelu z fázy 1

Oproti pôvodnému logickému modelu z 1. fázy boli pri implementácii fyzického modelu urobené nasledujúce cielené zmeny:

1. **Celočíselné identifikátory (`serial` / `bigserial`) namiesto `UUID`:**
   - Pre efektívne a stabilné kurzorové stránkovanie histórie správ (*infinite scroll*, prípad použitia 7) potrebujeme deterministické poradie: *„načítaj 30 správ s `id < before` zoradených zostupne“*.
   - Monotónne rastúce `bigserial` ID v kombinácii so zloženým B-tree indexom `(channel_id, id)` umožňuje rýchle a jednoznačné stránkovanie bez problémov s rovnakým časovým razítkom `created_at` a bez fragmentácie indexov typickej pre náhodné UUIDv4.

2. **Príznaky `banned`, `favorite` a `last_read_at` priamo v tabuľkách členstva (`channel_users`, `direct_chat_members`):**
   - Namiesto samostatných tabuliek pre bany, obľúbené položky a stav prečítania sú tieto atribúty uložené priamo na väzbe používateľ–konverzácia.
   - `banned = true` zachováva riadok v `channel_users`, takže príkaz `/join` okamžite rozpozná zabanovaného používateľa a odmietne opätovné pripojenie (kým ho nepozve správca).
   - `last_read_at` umožňuje jedným `COUNT(*)` dotazom spočítať presný počet neprečítaných správ pre odznaky v bočnom paneli aj po offline období.

3. **Integritné obmedzenie `CHECK` na tabuľke `messages`:**
   ```sql
   ALTER TABLE messages
   ADD CONSTRAINT messages_one_conversation
   CHECK ((channel_id IS NULL) <> (direct_chat_id IS NULL));
   ```
   - Správy z kanálov aj súkromných rozhovorov zdieľajú jednu tabuľku `messages` (a rovnaké väzby na zmienky, reakcie a uložené správy).
   - Databázová podmienka `CHECK` na úrovni SŘBD garantuje, že každá správa patrí **práve jednej** konverzácii — buď kanálu, alebo súkromnému chatu, nikdy obom a nikdy žiadnej.

---

## 4. Architektúra aplikácie

Aplikácia je rozdelená do monorepozitára (`pnpm` workspace) na samostatného PWA klienta (`apps/frontend`), API/WebSocket server (`apps/backend`) a zdieľané typy (`packages/shared`).

![Architektúra aplikácie](architecture.svg)

### Tok dát

1. **Klient (Quasar v2 PWA):**
   - Komponenty pracujú výhradne s Pinia store-mi (`auth`, `workspace`, `chat`).
   - Všetka sieťová komunikácia je izolovaná v `src/services/api.ts` (REST cez `axios`) a `src/services/socket.ts` + `src/services/realtime.ts` (WebSocket cez `@rlanz/socket/client`).
   - Service Worker (Workbox `GenerateSW`) kešuje statické súbory aplikácie a ignoruje trasy `/api` a `/socket`.
2. **Server (AdonisJS 7):**
   - **HTTP kontroléry** (`/api/v1/*`) validujú vstupy cez VineJS a delegujú biznis pravidlá na **služby** (`channel_service.ts`, `direct_chat_service.ts`).
   - **WebSocket kanály** (`MessageChannel` pre `channels/:id`, `DirectChatChannel` pre `dms/:id`, `UserChannel` pre `users/:id`) spracúvajú načítanie histórie, odosielanie správ a živý náhľad písania cez `MessageRepository`.
3. **Databáza (PostgreSQL):**
   - Prístup cez Lucid ORM modely, transakcie a indexované dotazy.

---

## 5. Kľúčové návrhové rozhodnutia

### 5.1 Session cookie namiesto Bearer tokenu
- Autentifikácia využíva `HttpOnly` session cookie (`@adonisjs/session` + `@adonisjs/auth`) s `withCredentials: true` v Axiose.
- Rovnaká cookie sa automaticky posiela aj pri WebSocket HTTP upgrade požiadavke (`/socket`), takže `@rlanz/socket` autentifikuje pripojenie rovnakým middleware bez nutnosti ukladať citlivé tokeny do `localStorage` (ochrana proti XSS).

### 5.2 Indikátor „píše…“ cez server namiesto klientskeho `whisper`
- Namiesto priameho klient-klient `whisper` posiela klient rozpísaný text udalosťou `typing` na server (obmedzené na max. 1× za 300 ms, príkazy začínajúce `/` sa neposielajú).
- Server overí členstvo v kanáli/DM, pripojí overené `userId` odosielateľa (nikto sa nemôže vydávať za iného používateľa) a v stave **Offline** udalosť vôbec nerozosiela ani nedoručuje.

### 5.3 Osobný kanál používateľa `users/:id`
- Každý prihlásený používateľ počúva na svojom osobnom kanáli `users/:id` (middleware overí, že `params.id === socket.user.id`).
- Cez `users/:id` server doručuje všetky push udalosti: správy a písanie v kanáloch (`channelMessage`, `channelTyping`), súkromné správy a písanie (`directMessage`, `dmTyping`), pozvánky (`invited`), odobratie z kanála (`removed`) a živé zmeny stavu používateľov (`userState`).
- Toto centralizované smerovanie zabezpečuje dve zásadné veci:
  1. Používateľ dostáva súkromné správy a pozvánky aj vtedy, keď danú konverzáciu nemá otvorenú.
  2. Server pred každým odoslaním kontroluje stav príjemcu (`state !== 'Offline'`), takže **v stave Offline nedoručí žiadnu správu ani indikátor písania** naprieč `channels/:id`, `dms/:id` aj `users/:id`. Po návrate do **Online** klient automaticky zavolá `refresh()` a dočíta zmeškané správy a počty neprečítaných.

---

## 6. Konfigurácia produkčného PWA buildu

- **Klient (`apps/frontend`):**
  - PWA mód je nakonfigurovaný v `src-pwa/manifest.json` (ikony 128–512 px, `display: "standalone"`, farba témy `#34795c`) a `quasar.config.ts` (Workbox `GenerateSW`).
  - Produkčný build:
    ```sh
    API_URL=http://localhost:3333 pnpm build:pwa
    ```
  - Ak `API_URL` nie je zadané, klient automaticky použije port `3333` na rovnakom hoste.
- **Server (`apps/backend`):**
  - V `config/cors.ts` a `config/socket.ts` je pre produkčný režim (`NODE_ENV=production`) povolený zoznam povolených originov klienta konfigurovateľný cez premennú prostredia `CORS_ORIGIN` (predvolene `http://localhost:9000,http://127.0.0.1:9000,http://localhost:4173`).

---

## 7. Snímky obrazovky

### 7.1 Prihlásenie a registrácia
![Prihlásenie a registrácia](screenshots/01-auth.png)

### 7.2 Hlavné rozhranie kanála (`#general`), pozvánky a zvýraznené zmienky (`@alex`)
![Hlavné rozhranie kanála](screenshots/02-channel-chat.png)

### 7.3 Súkromné správy (Direct Messages)
![Súkromné správy](screenshots/03-direct-message.png)

### 7.4 Príkazový riadok a našepkávač príkazov (`/join`, `/invite`, `/kick`, `/list`…)
![Príkazový riadok](screenshots/04-commands-autocomplete.png)

### 7.5 Nastavenia používateľa — stavy Online / DND / Offline a notifikácie
![Nastavenia používateľa](screenshots/05-settings-presence.png)

### 7.6 Tmavý režim a zoznam členov kanála (`/list`) so živými indikátormi stavu
![Tmavý režim a členovia kanála](screenshots/06-dark-mode-members.png)
