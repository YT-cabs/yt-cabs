# final8 — interface brand "YT Cabs" only (Karur removed from brand)

Ponnuvel: interface header "YT Cabs Karur" -> "YT Cabs" only.
- Header h1 is now plain "YT Cabs" (brand-city span + JS setter removed).
- All visible brand strings in app.js (festival greetings, bill header)
  "YT Cabs Karur" / "YT Cabs கரூர்" / "YT Cabs · Karur" -> "YT Cabs".
- Daily-ad prompt/fallback + Help AI identity in api.blood -> "YT Cabs".
- Page titles / og:site_name / og:title / twitter:title brand -> "YT Cabs".
Kept (not brand): business address/contact pages (Karur address),
SEO keywords + JSON-LD alternateName/areaServed/addressLocality,
descriptive "cab booking in Karur" copy, place-search example
"Karur bus stand", map centre comment.
Cache bumped final7 -> final8 (loader V, SW yt-cabs-final8, ?v=final8).
Everything else preserved from final7. NOT deployed.
