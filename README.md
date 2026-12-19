# PHYS 2500 Activities

Phone app for the tutorial activities of PHYS 2500, Intermediate Classical Mechanics
(University of Windsor, Winter 2027). It is a web app that installs from the browser and
works offline.

## Install on a phone

1. Open https://licciard.github.io/phys2500-activities/ on the phone.
2. Android (Chrome): menu, then "Add to Home screen", then "Install".
   iPhone (Safari): Share, then "Add to Home Screen".

## Files

- `index.html`: screens and styles.
- `netforce-data.js`: Net Force missions, cards and rules (same content as the printed game, version 1).
- `netforce.js`: Net Force phone interface and rules engine.
- `shell.js`: navigation between screens; registers the offline cache.
- `sw.js`: offline cache. **Change `VERSION` in this file whenever any file changes**, or installed phones keep the old copy.
- `manifest.webmanifest`, `icons/`: app name and icon.
- `vendor/`: KaTeX 0.16.9 and the fonts (Barlow Condensed, IBM Plex Sans, IBM Plex Mono), bundled for offline use.

## Publish (once)

Repository Settings, then Pages, then "Deploy from a branch", branch `main`, folder `/ (root)`.
