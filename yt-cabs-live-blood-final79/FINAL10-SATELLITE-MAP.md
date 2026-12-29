# final10 satellite map

Esri World Imagery full satellite tiles + CARTO voyager_only_labels overlay (shadowPane, below route/markers). Route black casing + yellow core unchanged, visible on satellite. Fallback: CARTO voyager road map, then Google embed. Cache final10 / yt-cabs-final10.

OSM/Google: no direct link exists between OpenStreetMap and Google Maps;
updates do not flow between them. Esri satellite + CARTO/OSM labels are
live tiles, so provider updates appear automatically. Place search stays
Nominatim+Photon (OSM-based, free). Google Maps proper needs a Google
Cloud API key + billing account (card); not added. Google embed remains
only as last-resort fallback if tiles are blocked.
