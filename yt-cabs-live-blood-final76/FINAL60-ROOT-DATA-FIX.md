# final60 — root /data fix

final59 deployed but Railway returned 502: Dockerfile non-root uid 10001
could not open the existing root-owned /data volume; data untouched.
final60 is final59 with ONLY: Dockerfile USER reverted to root, cache
yt-cabs-final60, health version final60, asset version final60.
All final59 fixes kept. App 4.9/code53, APKs unchanged.
Re-adding non-root requires a verified /data backup + ownership migration.
