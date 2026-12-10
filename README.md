# G0668 – Shelter Network

![Shelter Network Preview](assets/images/shelter-network-preview.svg)

**G0668 – Shelter Network** is a 2D Survival Network Game built with **HTML5**, **CSS3**, **JavaScript**, and **HTML5 Canvas**. Connect isolated shelters across escalating storm sectors while avoiding static terrain obstacles, moving barriers, rising floodwaters, and dynamic hazard zones before emergency timers expire.

## Features

- **Five-Sector Campaign** with progressive unlocks, star ratings (1–3 Stars), best scores, and `localStorage` persistence.
- **Interactive Lifeline Path Drawing** supporting both click-and-drag path routing and click-to-connect shelter linking.
- **Real-Time Collision & Stability** checks against obstacles, playfield boundaries, moving hazards, and crossing paths (Levels 3+).
- **Dynamic Hazard Escalation** including storm zones, water currents, rising floods, moving barriers, and falling debris warnings.
- **Survival Challenges & Emergency Rescue Deadlines** tracking limited attempts, time pressure, and priority targets.
- **Dual-Layer Audio System** combining WAV sound effects, ambience, and sector music tracks with Web Audio synthesizer fallback.

## Controls

| Input | Action |
| --- | --- |
| **Mouse Click & Drag / Click** | Select a shelter and draw a lifeline to a destination shelter |
| **W A S D / Arrow Keys** | Move the operator unit across the tactical playfield |
| **Esc / P** | Pause or resume active gameplay |
| **R** | Restart the current sector |
| **M** | Toggle audio mute (synced with HUD and Settings) |
| **Space / Enter** | Deploy immediately during level intro screen |

## Five-Sector Campaign

| Sector | Name | Difficulty | Time Limit | Key Mechanics |
| --- | --- | --- | --- | --- |
| `LVL 01` | **First Connection** | Easy | 120s | 2 shelters, static rock obstacles, storm zone |
| `LVL 02` | **Dangerous Routes** | Moderate | 150s | 4 shelters, dense debris, water current, 5-attempt limit |
| `LVL 03` | **Double Rescue** | Challenging | 120s | 2 simultaneous targets, 75s priority rescue, falling debris |
| `LVL 04` | **Hazard Storm** | Hard | 100s | Moving barrier, rising flood, water & storm zones, 3 links |
| `LVL 05` | **Ultimate Survival** | Extreme | 90s | 7 shelters (1 damaged outpost), 60s Citadel rescue, combined hazards |

## Scoring & Achievements

- **Score Breakdown**: Base sector completion + per-link points + efficiency bonus + remaining-time multiplier + survival bonus + completed challenge bonuses − invalid/severed penalties.
- **7 Unlockable Achievements**:
  - `FIRST_CONNECTION` – Complete your first shelter connection.
  - `RESCUE_EXPERT` – Complete rescue objectives (Level 3+ or 2+ challenges).
  - `QUICK_SURVIVOR` – Finish a level with at least 50% time remaining.
  - `HAZARD_MASTER` – Complete a hazardous level (Level 4+).
  - `PERFECT_NETWORK` – Complete a level with zero penalties.
  - `ULTIMATE_SURVIVOR` – Complete Level 5.
  - `SHELTER_CHAMPION` – Complete all five sectors.
