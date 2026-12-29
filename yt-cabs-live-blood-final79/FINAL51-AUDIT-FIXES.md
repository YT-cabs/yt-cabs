# Final51 audit fixes

- Driver alert-service diagnostic label v4.3 -> v4.9.
- Admin commission help: removed offer wording; no offer, full fare, commission exactly Admin %.
- Waiting-rate defaults Rs.100 -> Rs.70 (frontend default, Help fallback, backend Db default). Live Admin setting in /data unchanged.
- Cache yt-cabs-final51, assets ?v=final51, app 4.9/code53, same APKs.
- Round Trip estimate/booking now on up+down total km: 50 km one-way = 100 km round = Rs.1,500 full fare (51-130 slab Rs.15/km). Drop Taxi one-way unchanged.
