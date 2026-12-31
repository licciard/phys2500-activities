# PHYS 2500 Activities

Phone app for the tutorial activities of PHYS 2500, Intermediate Classical Mechanics
(University of Windsor, Winter 2027). It is a web app that installs from the browser and
works offline.

## Layout

Sorted as the course is: one folder per lecture and per tutorial, two-digit numbers, with the
activities inside. Site: https://licciard.github.io/phys2500-activities/

| Folder | Activity |
|---|---|
| `lecture-01/canadarm-mission/` | Canadarm Mission (`index.html` + `fonts/`, the slides' typeface with its licence; keep them together) |
| `lecture-02/helix-lab/` | Helix Lab |
| `tutorial-01/vector-magnets/` | Vector Magnets, **version 4 (working copy)**, both boards: `#cartesian` for Tutorial 1, `#polar` for Tutorial 2. Same missions as version 3 (Week 1: M1 The hexagon, M2 The antenna frame, M3 Docking approach, M4 Solar panel, E1 to E4; Week 2: P1 to P3, E5 to E7). New in version 4: the arrows have a rounded tip and rounded barb corners, as on the printed kit. Progress saved in version 3 is copied over the first time. |
| `tutorial-01/vector-magnets/v3/` | Vector Magnets, **version 3, frozen 2026-12-31** (the file as it was at commit `a5498da`; only its title and header were changed to say it is frozen). Do not edit. It keeps its own saved progress. |
| `tutorial-01/vector-magnets/v2/` | Vector Magnets, **version 2, frozen 2026-12-30** (the file as it was at commit `0073d63`; only its title and header were changed to say it is frozen). Do not edit. It keeps its own saved progress. |
| `tutorial-01/vector-magnets/v1/` | Vector Magnets, **version 1, frozen 2026-12-28** (the file as it was at commit `263757f`). Do not edit. It keeps its own saved progress. |
| `tutorial-02/` | page only, opens Vector Magnets at `#polar` |
| `tutorial-03/net-force/` | Net Force |
| `tutorial-04/` | page only, opens the same Net Force until Tutorial 4 has its own version |
| `extras/the-last-delivery/` | *The Last Delivery*, optional adventure game, one self-contained file |

- `index.html`: front page. Each lecture and tutorial folder has its own `index.html` listing its
  activities. They share `site.css`.
- `phone/`: the phone app (installable, offline).
- `pc/`: the old addresses. Each page only forwards to the new place. Leave it.
- **To add an activity:** put it in `lecture-NN/<name>/` or `tutorial-NN/<name>/`, add a row to that
  folder's `index.html` (copy one from another lecture for a new folder), and a row to the front page
  and to `phone/index.html`.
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

Net Force exists twice: `phone/netforce-data.js` and inside `tutorial-03/net-force/index.html`. A change
to a card or a mission must be made in both, and in the printed game (`NetForce_v1.tex`).
