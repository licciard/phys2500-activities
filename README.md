# PHYS 2500 Activities

Phone app for the tutorial activities of PHYS 2500, Intermediate Classical Mechanics
(University of Windsor, Winter 2027). It is a web app that installs from the browser and
works offline.

## Layout

- `index.html`: front page, https://licciard.github.io/phys2500-activities/
- `phone/`: the phone app (installable, offline), https://licciard.github.io/phys2500-activities/phone/
- `pc/`: the full-size versions for a computer or tablet, one folder per activity
  (`pc/net-force/`, `pc/vector-magnets/`, `pc/helix-lab/`), each a single `index.html`.
- `pc/canadarm-lab/`: *Canadarm Lab*, the Lecture 1 activity (the station's robot arm, flown by
  typing the elbow and wrist vectors), https://licciard.github.io/phys2500-activities/pc/canadarm-lab/.
  `index.html` plus `fonts/`: the slides' typeface, CMU Sans Serif, with its licence (`OFL.txt`).
  Keep the folder together. The Earth is drawn with WebGL; without it the page shows a plain
  blue Earth and works the same.
- `pc/the-last-delivery/`: *The Last Delivery*, an optional point-and-click adventure (scene 1,
  "Essex Hall, 11:02 p.m."), https://licciard.github.io/phys2500-activities/pc/the-last-delivery/.
  One self-contained `index.html`: no other files, works offline when saved to disk, and keeps
  its progress in the player's own browser.
- `sw.js` (top level): only removes the old offline cache from phones that installed the app
  when it lived at the top level. Leave it in place.

## Install on a phone

1. Open https://licciard.github.io/phys2500-activities/phone/ on the phone.
2. Android (Chrome): menu, then "Add to Home screen", then "Install".
   iPhone (Safari): Share, then "Add to Home Screen".

## Files of the phone app (`phone/`)

- `index.html`: screens and styles.
- `netforce-data.js`: Net Force missions, cards and rules (same content as the printed game, version 1).
- `netforce.js`: Net Force phone interface and rules engine.
- `shell.js`: navigation between screens; registers the offline cache.
- `sw.js`: offline cache. **Change `VERSION` in this file whenever any file in `phone/` changes**, or installed phones keep the old copy.
- `manifest.webmanifest`, `icons/`: app name and icon.
- `vendor/`: KaTeX 0.16.9 and the fonts (Barlow Condensed, IBM Plex Sans, IBM Plex Mono), bundled for offline use.

## Keeping the two versions in step

Net Force exists twice: `phone/netforce-data.js` and inside `pc/net-force/index.html`. A change
to a card or a mission must be made in both, and in the printed game (`NetForce_v1.tex`).
