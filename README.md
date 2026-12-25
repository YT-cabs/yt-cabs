# YT Cabs — Standalone (Muse-ku veliya, free hosting)

Indha version Muse link illa. Thaniya website-a host pannina **live GPS location
velai seiyum** (Muse link-la iframe block pannudhu, adhaan indha version).
Domain vaanga thevai illa — free hosting-la `yt-cabs.onrender.com` maadhiri
link kidaikkum. Apram venumna sondha domain connect pannikalam.

## Enna irukku

- **Customer:** Tamil default, Tamil/English toggle (strict separation: Tamil mode Tamil UI only, English mode English only; server errors follow the toggle), "First 5 km ₹100 only"
  banner, Round Trip / Drop Taxi select, pickup/drop **place autocomplete**
  (type panna Tamil Nadu-biased Nominatim suggestions dropdown varum — pickup-
  kum drop-kum rendu-kumey; suggestion tap pannina coords fill aagi fare
  update aagum), distance-la fare estimate, ⓘ fare details (rate card
  customer-ku theriyaadhu), login/register first (phone+password, no guest booking).
  **Bottom tabs Book / Driver / Admin mattum dhaan — thani Track tab illa.**
  Login pannina Book page-laye active booking-oda live cab map, driver
  photo/car number/rating, ETA, status, SOS theriyum; My trips-la "Cab பார்"
  click panninaalum adhe Book page live view dhaan open aagum. Trip mudinja
  1–5 star rating + bill PNG download-um angaye irukkum. **Trip start-ku
  munnadi (waiting/offered/accepted) customer active panel-layum My trips-layum
  "❌ Booking cancel பண்ணு" button-la Tamil confirm-oda cancel pannalam;**
  cancel aana dispatch ninnudum, driver/Admin-ku cancelled-nu theriyum.
  Trip start aana apram cancel panna mudiyaadhu.
- **Driver:** self-registration (photo, licence/RC/permit/insurance/pollution +
  expiry, vehicle number, Mini/Sedan/SUV), login, live GPS irundha dhaan ONLINE,
  order alert sound + vibration (app open-la), accept/reject, odometer start/end
  km + photo, waiting/toll/parking, SOS, screen wake-lock.
- **Driver commission wallet:** driver wallet-la **evlo venumnaalum recharge**
  pannalam (quick ₹500/₹1000/₹2000 + custom amount; GPay/PhonePe/Paytm + QR,
  UPI `Ponnuvel.tl-2@oksbi`), payment screenshot + transaction ID upload pannanum.
  **AI screenshot correct-nu verify pannina (amount/txn match, duplicate illa)
  udane auto-approve aagi wallet credit aagum.** AI uncertain/wrong/key illa-na
  Admin manual approve/reject pannanum. Trip mudinja commission (5 km-ku mela
  5%) wallet-la irundhu automatic-a deduct aagum; balance/history driver
  page-la theriyum. **Balance zero/negative-na pudhu order varadhu** (dispatch/
  accept/manual assign block) — recharge approve aana dhaan order varum.
  Commission balance-a vida adhigam-na andha trip-la balance negative pogalam.
- **Admin:** password login, Today/Customers/Drivers/Bookings/Commission/
  Settings/Map tabs, driver approve/block + document photos paaralam, manual
  assign, dispatch restart, rates/commission/UPI/SOS phone settings, drivers
  live map, SOS alerts. Commission tab-la wallet recharge requests (proof +
  AI verdict, pending-na approve/reject), ella driver wallet balance + manual
  adjust (+/-) paaralam.
- **Trip types (customer login-ku apram select pannanum):**
  **🔁 Round Trip (போய் வருவது)** = pazhaiya rate card dhaan. **➡️ Drop Taxi
  (ஒரு வழி)** = **₹14/km ella km-kum** (Admin Settings-la `dropRate` maathalam;
  **customer UI-la per-km rate theriyaadhu — button-la "Drop Taxi (ஒரு வழி)"
  mattum, ⓘ-layum rate illa, total fare mattum theriyum**;
  first-5km ₹100 drop-ku illa). **Drop Taxi 50 km-ku mela pora trip-ku
  mattum** — 50 km-kulla Drop select panna mudiyaadhu, "Round Trip
  தேர்ந்தெடுங்க" message varum (server-um block pannum). Booking/driver/Admin/bill ella edathulayum
  trip type theriyum.
- **Fare (Round Trip):** first 5 km ₹100 fixed, commission illa. 5 km-ku mela
  ella km-kum: ≤30 km ₹30/km, 31–50 ₹20, 51–130 ₹15, >130 ₹13. Waiting
  ₹100/hour, first hour free **50 km-ku mela pona mattum**.
- **Fare (Drop Taxi):** ₹14/km flat (Admin editable). Waiting ₹100/hour,
  **free hour kedayaadhu — mudhal hour-la irundhe charge**, evlo dhooram
  ponaalum. Toll/parking extra. Commission 5% (fare + waiting; empty charge-ku commission kedaiyadhu), 5 km-ku mela
  (rendu trip type-kum).
- **Empty (pickup) distance charge:** cab pickup-ku varradhu **first 2 km
  free**; driver 2 km-ku mela irundhu vandha, **2 km-ku mela ulla km-ku
  ₹10/km** extra (Admin Settings-la `emptyRate` / `emptyFreeKm` maathalam).
  Booking estimate-la ⓘ-la indha note theriyum (appo driver yaar-nu theriyaadhu);
  driver accept pannadhum exact empty km + charge customer/driver/Admin-ku
  theriyum, final bill-layum breakup-oda serndhu varum. Commission base =
  fare + waiting (5 km-ku mela 5%; empty charge, toll, parking-ku commission kedaiyadhu).
- **AI dispatch:** customer-ku pakkathula (2 km) fastest driver-ku first offer,
  30 second-la accept pannalana adutha driver, apram 5 km / 10 km / evlo
  dhooramnaalum. Wallet balance zero/negative driver-ku pudhu order varadhu.
- 5 second auto-refresh, login remember aagum (secure token, password illa).
  Customer/Driver/Admin login **180 days** remember aagum (sliding — use
  panna extend aagum). Token phone localStorage + cookie rendu-la-yum
  save aagum; page open pannadhum `/api/me` verify panni auto-login aagum,
  name/phone login form-la prefill aagum. Token signed (HMAC) — Railway
  redeploy-la data file wipe aanaalum login pogadhu, customer account
  automatic-aa restore aagum (driver marupadi Admin approval venum).
  **Aana bookings/drivers/wallet/settings wipe aana thirumba varaadhu** —
  adha kaapatha Railway-la **Volume attach pannunga** (service → Settings →
  Volumes, mount path e.g. `/data`; `RAILWAY_VOLUME_MOUNT_PATH` automatic-aa
  use aagum), illa `DATA_FILE` env-la persistent path kudunga. Volume
  attach pannina apram oru redeploy-la data pudhu volume-ku pogum; pazhaya
  data migrate aagadhu. Optional: Railway Variables-la long random
  `SESSION_SECRET` add pannunga (illana `ADMIN_PASSWORD`-la irundhu derive
  aagum — admin password maathina ellarum oru thadava marupadi login
  panna vendi varum). `/api/health` → `persistentData: true` na volume ok.
- Admin form (Add driver / wallet adjust / settings) type pannitu irukkum bodhu
  auto-refresh form-a close/wipe pannaadhu; error vandha Tamil-la message
  varum, form appadiye irukkum, sari panni marupadi try pannalam.

## Local-la run panna

```bash
cd yt-cabs-standalone
ADMIN_PASSWORD=unga-password node server.js
# http://localhost:3000
npm test   # smoke test
```

## Free deploy — Render (domain thevai illa)

### Ponnuvel panna vendiyadhu (account steps, ~10 nimisham)
1. **GitHub account** create pannunga: https://github.com/signup
   (already irundha adhe use pannunga)
2. **Render account**: https://render.com → "Get Started" → **GitHub** vechu
   sign in pannunga. Card kekkaadhu free plan-ku.
3. Muse kitta sollunga — code-a GitHub repo-la push panna help pannuven,
   illa neengale repo create panni indha folder files-a upload pannunga.
4. Render dashboard → **New +** → **Web Service** → unga `yt-cabs` repo select
   pannunga.
5. Settings: Runtime **Node**, Build command *(empty)*, Start command
   `node server.js`, Instance type **Free**.
6. **Environment** section-la add pannunga:
   `ADMIN_PASSWORD` = unga sondha admin password (yaarukum solladhinga).
   AI document check venumna `GEMINI_API_KEY`-um add pannunga (keezha paarunga).
7. **Create Web Service** → konja nimishathula
   `https://yt-cabs-xxxx.onrender.com` link varum. Adhu dhaan unga YT Cabs
   link. Phone-la open panni **Add to Home Screen** pannikalam, QR code-um
   andha link-ku pottukalam.

### Muse panna mudiyadhu / panna mudiyum
- ✅ Code ready, test panniyachu. GitHub repo create panna apram push/deploy
  steps-la guide pannuven, problem vandha fix pannuven.
- ❌ Unga peru-la GitHub/Render account create panna mudiyaadhu, password/OTP
  naan poda mudiyaadhu. Andha steps neenga dhaan pannanum.

## Free plan caveats (mukkiyam)

- **Data:** ippo data oru file-la (`data.json`) save aagudhu. Render free
  plan-la server restart/redeploy aana andha file **azhinjudum** — drivers,
  bookings ellame pogum. Serious-a use panna munnadi free database
  (Neon/Supabase Postgres) connect pannanum — adhu adutha step, Muse
  panniduven, neenga andha account-um create pannanum.
- **Sleep:** free service 15 nimisham use pannalana thoongidum; adutha open-la
  ~1 nimisham load aagum. Customer booking time-la delay varalam.
- **Alert:** app close panna driver-ku push notification varadhu (website
  limit). Driver app open vechirukanum.
- **AI document check / screenshot AI check:** `GEMINI_API_KEY` set pannina
  Google Gemini (free tier) driver documents (profile/licence/RC/permit/
  insurance/pollution) + wallet recharge screenshot check panni Admin-la
  correct/wrong/uncertain + reason kaattum. Key illana / API fail aana
  "uncertain — manual check" varum, Admin photo paathu approve pannanum.
  Final approve/block eppovum Admin dhaan.
- Nightly 10pm email chart indha version-la illa (Muse app-la irukku).

## Files

- `server.js` — full backend (zero dependencies, Node 18+)
- `public/` — frontend (index.html, app.js, style.css, manifest.json)
- `render.yaml` — Render deploy config
- `test/smoke.js` — `npm test`

## AI document check — Gemini free key setup

1. https://aistudio.google.com/apikey → Google account vechu login →
   **Create API key** (free tier, card thevai illa; daily limit irukku,
   driver registration kammi dhaan varum, adhuve podhum).
2. Hosting-la (Railway/Render) **Variables / Environment**-la add pannunga:
   `GEMINI_API_KEY` = andha key. **Key-a yaarukum anuppadhinga, chat-la
   podadhinga.** Optional: `GEMINI_MODEL` (default `gemini-3.8-flash`).
3. Redeploy/restart aana apram pudhu driver register pannum podhu documents
   AI check aagum; wallet recharge screenshot-um AI check aagum (correct-na auto-credit). Result Admin →
   Drivers / Bookings-la theriyum.
4. Key illana website normal-a velai seiyum — AI verdict "uncertain" nu
   varum, neenga photo paathu manual-a approve pannunga.

## Groq backup AI — Help chat + daily ad (free, card illa)

Gemini dhaan main AI. Gemini down/limit aana Help chat + daily
advertisement text-ku Groq backup-a badhil sollum (adhe privacy rules).
Document/odometer/screenshot photo check Gemini mattum dhaan.

1. https://console.groq.com → login → **API Keys** → **Create API Key**
   (free tier, card thevai illa; daily limit irukku).
2. Railway **Variables**-la neengale add pannunga:
   `GROQ_API_KEY` = andha key. **Key-a chat-la podadhinga.**
   Optional: `GROQ_MODEL` (default `openai/gpt-oss-120b`).
3. Key illana Groq off — website ippo pola dhaan velai seiyum.
   `/api/health`-la `groqConfigured:true` vandha backup ready.
