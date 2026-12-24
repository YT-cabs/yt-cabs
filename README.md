# YT Cabs — Standalone (Muse-ku veliya, free hosting)

Indha version Muse link illa. Thaniya website-a host pannina **live GPS location
velai seiyum** (Muse link-la iframe block pannudhu, adhaan indha version).
Domain vaanga thevai illa — free hosting-la `yt-cabs.onrender.com` maadhiri
link kidaikkum. Apram venumna sondha domain connect pannikalam.

## Enna irukku

- **Customer:** Tamil default, Tamil/English toggle, "First 5 km ₹100 only"
  banner, pickup/drop, distance-la fare estimate, ⓘ fare details (rate card
  customer-ku theriyaadhu), guest booking + phone/password login, booking code
  lookup, driver accept pannina photo/car number/rating + live cab map, SOS,
  trip mudinja 1–5 star rating, bill PNG download.
- **Driver:** self-registration (photo, licence/RC/permit/insurance/pollution +
  expiry, vehicle number, Mini/Sedan/SUV), login, live GPS irundha dhaan ONLINE,
  order alert sound + vibration (app open-la), accept/reject, odometer start/end
  km + photo, waiting/toll/parking, commission pay (GPay/PhonePe/Paytm + QR,
  UPI `Ponnuvel.tl-2@oksbi`), screenshot proof + transaction ID, SOS, screen
  wake-lock.
- **Admin:** password login, Today/Customers/Drivers/Bookings/Commission/
  Settings/Map tabs, driver approve/block + document photos paaralam, manual
  assign, dispatch restart, rates/commission/UPI/SOS phone settings, drivers
  live map, SOS alerts.
- **Fare:** first 5 km ₹100 fixed, commission illa. 5 km-ku mela ella km-kum:
  ≤30 km ₹30/km, 31–50 ₹20, 51–130 ₹15, >130 ₹13. Waiting ₹100/hour, first
  hour free **50 km-ku mela pona mattum**. Toll/parking extra. Commission 5%
  (fare + waiting), 5 km-ku mela.
- **AI dispatch:** customer-ku pakkathula (2 km) fastest driver-ku first offer,
  30 second-la accept pannalana adutha driver, apram 5 km / 10 km / evlo
  dhooramnaalum. Commission pay pannadha driver-ku pudhu order varadhu.
- 5 second auto-refresh, login remember aagum (secure token, password illa).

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
- **AI document check / screenshot AI check:** indha version-la illa. Admin
  document photo paathu approve pannanum; commission screenshot + transaction
  ID check manual (duplicate transaction ID mattum auto-block aagum).
- Nightly 10pm email chart indha version-la illa (Muse app-la irukku).

## Files

- `server.js` — full backend (zero dependencies, Node 18+)
- `public/` — frontend (index.html, app.js, style.css, manifest.json)
- `render.yaml` — Render deploy config
- `test/smoke.js` — `npm test`
