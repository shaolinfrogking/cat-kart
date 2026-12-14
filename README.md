<p align="center"><img src="cover/cat-kart-cover.jpg" width="520" alt="CAT KART Birthday Edition cover"></p>

# CAT KART, Birthday Edition

A 16 bit kart racer made as a one of a kind birthday present. Cat takes on her rivals in a glamorous Grand Prix full of drifting, mini turbos and outrageous items.

## Features

* SNES style racing with drifting, mini turbo boosts and rocket starts
* Three tracks, **Prosecco Promenade**, **High Street Sale** and **Girls' Night Out** (with a jump ramp under the night sky)
* Cheeky items including thrown handbags, heels and vodka bottles, lipstick turbo boosts and a blinding powder puff
* A three race Grand Prix with points, trophies saved between sessions, Time Trial and an unlockable Diva Cup
* Plays on desktop and on phones

## How to play

Open [cat-kart.html](cat-kart.html) in any modern browser. Arrow keys drive and steer, hold a hop while steering to drift and press Enter to start. A ready to host version lives in [site/](site) and a zipped copy is attached to the [v1.0 release](../../releases).

## Screenshots

<table>
<tr><td><img src="shots/qa/02-countdown-desktop.png" width="260"></td><td><img src="shots/qa/03-in-race-desktop.png" width="260"></td><td><img src="shots/qa/05-item-roulette-desktop.png" width="260"></td></tr>
<tr><td><img src="shots/qa/11-race2-highstreet.png" width="260"></td><td><img src="shots/qa/14-race3-jump-ramp.png" width="260"></td><td><img src="shots/qa/20-title-diva-unlocked.png" width="260"></td></tr>
</table>

## Project structure

| Path | What it is |
| --- | --- |
| cat-kart.html | The built game, one self contained file |
| src/ | Source split into modules, rebuild with python3 src/build.py |
| site/ | Deploy ready index.html and social preview image |
| cover/ | Cover art and the script that made it |
| qa-tools/ | Automated QA and balance scripts (run npm install inside first) |
| shots/ | QA screenshots |
| CAT-CHARACTER-REFERENCE.md | Character design notes |

## Credits

Created by **Paul Froggatt** ([@shaolinfrogking](https://x.com/shaolinfrogking)).

## Licence

© 2026 Paul Froggatt. All rights reserved. This is a commercial creative work and is not open source. Please do not copy, redistribute or reuse any part of it without written permission.
