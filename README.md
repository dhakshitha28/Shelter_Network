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

## Project Structure

```text
Shelter_Network/
├── index.html                  # Game shell, menus, settings, HUD & modals
├── style.css                   # Responsive dark tactical UI & animations
├── package.json                # Node test & audio generator scripts
├── assets/
│   ├── audio/
│   │   ├── environment/        # 5 environmental ambience WAV loops
│   │   ├── music/              # 8 menu, sector, victory, and game-over WAV themes
│   │   ├── sfx/                # 15 gameplay, alert, and progression WAV effects
│   │   └── ui/                 # UI click WAV sound
│   └── images/                 # SVG favicon, emblem, shelter, hazard, and preview assets
├── js/
│   ├── config.js               # Global config, colors, states, and 5-level definitions
│   ├── inputManager.js         # Pointer & keyboard tracking in logical 1280x720 space
│   ├── levelManager.js         # Runtime level cloning and lifecycle
│   ├── levelProgressionManager.js # Campaign unlocks, best scores, stars & persistence
│   ├── scoreManager.js         # Scoring breakdown, stars & achievement evaluation
│   ├── audioManager.js         # HTML5 Audio + Web Audio synthesis & settings
│   ├── hudManager.js           # Real-time HUD updates & notification queue
│   ├── menuManager.js          # Main menu, level select, settings & tutorial panels
│   ├── shelter.js              # Shelter entity (cabin, emergency, safe-zone)
│   ├── shelterManager.js       # Shelter registry, clamping, hover & selection
│   ├── obstacle.js             # 8 obstacle types including moving barriers
│   ├── obstacleManager.js      # Obstacle lifecycle and collision queries
│   ├── hazardManager.js        # Storm zones, water currents, floods & debris spawner
│   ├── challengeManager.js     # Survival objectives, attempt limits & rescue deadlines
│   ├── collisionManager.js     # AABB, circle, point, segment & path collision engine
│   ├── connectionManager.js    # Shelter link validation & BFS network reachability
│   ├── pathManager.js          # Interactive path drawing & crossing validation
│   ├── timerManager.js         # Countdown timer, alert thresholds & speed scaling
│   ├── player.js               # Operator movement & pointer-to-shelter interaction
│   ├── game.js                 # Core game loop, state machine & canvas renderer
│   └── main.js                 # DOM wiring & bootstrap
├── scripts/
│   └── generate-audio-assets.js # Deterministic 16-bit PCM WAV asset generator
└── tests/
    ├── helpers/loadModules.js  # Node VM test loader & mock Canvas/storage helpers
    └── *.test.js               # 14 unit and end-to-end simulation test suites
```

## Running Locally

Open `index.html` directly in a modern browser or serve the project directory with any static file server:

```bash
npx serve .
```

## Running Tests

Requires Node.js 18+:

```bash
npm test
```

To regenerate all 29 WAV audio assets under `assets/audio/`:

```bash
npm run generate:audio
```
