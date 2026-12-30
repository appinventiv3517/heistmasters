# HEIST MASTERS – The Ultimate Robbery

A real-time, browser-based multiplayer heist game for **2–8 players**. Every thief enters the same
high-security bank, steals as much loot as they can, dodges cameras, guards and lasers, sabotages
rivals — and has to **escape** before their loot counts. Highest secured value wins.

Everything runs on a **server-authoritative** Node.js simulation; the browser only renders and
predicts. No paid services, accounts or API keys are needed.

---

## Features

| Area | What's in the MVP |
|---|---|
| **Rooms** | 6-character room codes, invite links (`/?room=CODE`), public quick-play matchmaking, host settings (2–8 players, 3:00 / 4:30 / 6:00, 3 security levels, public/private), ready states, host kick (banned from rejoining), host migration, duplicate-session protection |
| **Lobby** | Live player cards, class selection, copy code / copy link / native share, start countdown with roster |
| **Computer players** | **Play vs Computer** sets up a heist against 1–7 bots, each with its own hero and difficulty (Easy, Medium, Hard); hosts can also add them to any lobby. They run on the server (`server/src/bots/Bot.ts`) and act through the same validated inputs as people. Heists with fewer than two people do not count towards stats or the leaderboard |
| **Heroes** | Kilnheart (Meltdown), Monsoon (Downpour), Tiltstrike (Multiball), Quiltguard (Pillow Fort), Clockburst (Skip a Beat), Rosebriar (Briar Snare), Paperwing (Paper Flock), Gravitide (Gravity Well), Fogbreaker (Fog Bank) – each with stats, perks, ability + cooldown |
| **Banks** | Four 64×44-tile banks, chosen by the host (Play Now rooms pick one at random): **First Meridian Reserve** (city bank), **Deepwater Depository** (sea floor), **Starfall Orbital Reserve** (space station) and **The Clockwork Mint** (clock tower). First Meridian has a main entrance, security room (console), central corridor, vault (vault door), server room, storage, laser gallery, deposit boxes, executive offices, teller hall, two patrol corridors, loading dock, underground parking, emergency exit |
| **Loot** | Cash $500 → Secret Vault Item $12,000 with value, grab time, weight and rarity; bag capacity per class; dropped loot can be picked up by anyone |
| **Security** | Sweeping cameras with ray-cast vision cones, guards with patrol → investigate → chase → return AI and A* pathfinding, timed laser grids, security console, global 0–100 % alarm with 4 levels and reinforcements |
| **PvP** | EMP, Smoke Bomb, Decoy, Stun Gadget (target drops 40 % of carried loot); 3-slot inventory, crates that restock, cooldowns and stun immunity |
| **Match flow** | 10 s preparation → heist → security escalation at half time (doors relock, new lasers, reinforcements, bonus high-value loot) → final 45 s escape → results |
| **Results** | Winner spotlight, rankings (secured / collected / lost / escapes / caught / detected), achievements, rematch votes, Play Again / Return to Lobby / Main Menu without page refresh |
| **Presentation** | Procedurally drawn top-down art (no binary assets), lighting/darkness overlay, particles, door animations, alarm vignettes, Web Audio SFX with mute + volume, on-screen joystick for touch devices |
| **Comic style** | Ink outlines, halftone shadows and burst words (ZAP!, KRAK!, BUSTED!) on top of the art; can be switched off in Settings |
| **3D view** | Real-time 3D (three.js) with modelled heroes, guards, police and banks, live shadows, flashlight beams and floating-point HDR lighting with bloom; the classic 2D view stays available in Settings and is the automatic fallback. Both share `client/src/game/HeistController.ts` |
| **Dash, streaks & surprises** | Shift dashes and knocks loot out of a loaded rival; quick grabs build a cash bonus; jackpots, cash rain, blackouts and double pay hit once each per heist |
| **Jail** | Getting caught lands you in a 3D cell; stop the pick in the green three times to break out early (checked on the server) |
| **Cinematic look** | Heroes sculpted from the painted artwork, opening camera sweep, letterboxing, edge blur, colour grade, light shafts and a generated score that follows the alarm |
| **Rewind** | Press F to step back to where you stood 3 s ago (35 s recharge, validated on the server) |
| **Graphics** | Renders at the screen's real pixel density, up to 4K, with sprites, map and text baked at matching detail. Auto lowers the resolution if the frame rate drops; Settings has 4K Ultra, Fast and an HDR-style colour and lighting switch (contrast, glow, Display-P3 where supported – not true HDR10 output) |
| **Netcode** | 20 Hz authoritative tick, client-side prediction with server correction, 110 ms snapshot interpolation, per-event rate limiting, reconnection with a 45 s in-match grace period |

## Tech stack

- **Client:** React 18, TypeScript, Vite 5, Tailwind CSS 3, Phaser 3, Zustand, Socket.IO client
- **Server:** Node.js (≥ 18.18), TypeScript, Express 4, Socket.IO 4
- **Shared:** a `shared/` TypeScript package with the network contract, constants, map and collision code used by both sides
- **Tests:** Vitest (unit + Socket.IO integration)

```
heistmasters/
├── shared/src/            # Types, socket event contract, balance constants, map, collision/LOS, scoring rules
├── server/
│   ├── src/
│   │   ├── game/          # Match simulation, scoring
│   │   ├── security/      # Guard AI, A* pathfinding
│   │   ├── rooms/         # Room + RoomManager (lobby lifecycle, isolation, reconnection)
│   │   ├── networking/    # Socket handlers, rate limiter
│   │   ├── systems/       # Profile stats / leaderboard persistence
│   │   └── utils/
│   └── test/              # map, match, scoring and multiplayer integration tests
└── client/src/
    ├── pages/             # Menu, create/join, lobby, game, results, how-to, leaderboard, settings
    ├── components/        # UI kit, avatars, class portraits, HUD
    ├── game/              # Phaser: scenes, entities, map renderer, effects, textures, net client
    ├── services/          # socket, audio, profile & settings persistence
    └── store/             # Zustand app + HUD stores
```

## Getting started

Requirements: **Node.js 18.18+** (Node 20/22 recommended) and npm 9+.

```bash
npm install
```

```bash
cp .env.example .env
```

### Development (hot reload)

```bash
npm run dev
```

This starts the game server on **http://localhost:3001** and the Vite client on
**http://localhost:5173** (Vite proxies `/socket.io` and `/api` to the server). Open
http://localhost:5173.

### Production build (single process)

```bash
npm run build
```

```bash
npm start
```

The server serves the built client itself, so the whole game is available at
**http://localhost:3001**.

### Checks and tests

```bash
npm run typecheck
```

```bash
npm test
```

The test suite covers the validity of every bank (loot, exits and guard routes reachable, vault sealed, a full robbery), loot collection,
duplicate-collection prevention, speed-hack and wall-clip rejection, capacity limits, door hacking,
stuns, guard detection/arrest/respawn, extraction (including double-extract prevention), scoring
tie-breakers and achievements, plus Socket.IO integration tests for create/join/start, error codes
(not found, full, in progress, kicked), session de-duplication and reconnection, an 8-player room
and two simultaneous rooms with isolated state.

## Adding a bank

Banks live in `shared/src/banks/`. Copy an existing file, change the layout and theme, then add the new
id to `BankId` in `shared/src/map.ts` and register it in `shared/src/banks/index.ts`. The lobby picker,
floor plans, server and tests pick it up from there. Doors must be one tile tall. Run `npm test`: it
reports blocked loot, unreachable exits and broken guard routes with their tile coordinates.

## Testing multiplayer locally

1. Run `npm run dev` (or `npm run build && npm start`).
2. **Two browser tabs:** open the game in two tabs. Each tab is its own player session (the session id
   lives in `sessionStorage`); give the second tab a different alias via the profile button.
   For fully separate profiles use a normal window + a private window.
3. In tab 1 click **Create Room**, then **Copy invite link** and open it in tab 2 (or use **Join Room**
   and type the code).
4. Tab 2: choose a class and **Ready up**. Tab 1 (host): **Start heist**.
5. **Other devices on your network:** the dev server listens on all interfaces. Open
   `http://<your-computer-LAN-IP>:5173` (dev) or `:3001` (production build) on a phone, tablet or
   another computer. Touch devices get an on-screen joystick automatically.

Tip: set `PREP_SECONDS=3` in `.env` to skip most of the preparation countdown while testing.
Adding `?debug=1` to the URL exposes a small automation hook (`window.__HEIST__`) used by browser
tests; it grants no extra power because the server validates everything.

## Controls

| Key | Action |
|---|---|
| W A S D / arrow keys | Move |
| E | Interact: steal loot, hack/force doors, disable cameras (Monsoon), security console, gadget crates, escape |
| Q | Hero ability |
| Shift | Dash |
| F | Rewind |
| Space | Use the selected gadget |
| R / 1–3 | Cycle / select gadget |
| Tab (hold) | Full standings |
| Esc | Menu (sound, volume, screen shake, leave heist) |

## How the game works

- **Loot is only yours once you escape.** Stand in a green exit zone (Loading Dock, Underground
  Parking, Emergency Exit) and press E – 3 seconds later your bag is banked and you leave the
  facility for good.
- **Caught by a guard:** you drop 50 % of your carried loot, are detained for 4 s and released at the
  main entrance. **Stunned by a rival:** you freeze for 2.5 s and drop 40 % of your loot.
- **Alarm** rises when cameras or guards spot you, doors are forced, hacks fail or lasers are tripped.
  At 25 / 50 / 75 % guards get faster and more perceptive; Lockdown (75 %) calls reinforcements.
- **Doors:** Monsoon cracks electronic doors quietly (never fails). Kilnheart forces them fast but loudly.
  Everyone else risks a 30 % hack failure. The vault always needs forcing unless you're Monsoon.
- **Winner:** highest secured value → most total loot collected → earliest extraction.

## Architecture notes

- **Authority.** The server owns positions, loot, inventories, doors, guards, cameras, alarm,
  timers and scores. Clients send *intent* (`game:move`, `game:interact`, `game:ability`,
  `game:gadget`); nothing the client says about loot, score or results is trusted.
- **Movement validation.** Clients predict their own movement with the same shared collision code
  and send positions at ≤ 20 Hz. The server checks each step against a speed budget derived from
  class, carried weight and active effects, and against the collision map. Invalid steps are
  clamped or rejected and the server bumps a *teleport generation* (`tp`) – the client snaps to the
  authoritative position and stale moves are ignored.
- **Sync.** 20 Hz snapshots (players, guards, cameras, lasers, doors, crates, smoke, decoys) go to the
  match's Socket.IO room; private state (inventory, cooldowns, action progress) is sent only to its
  owner, so rivals' bag values stay hidden. Loot changes are delta events. Remote entities are
  rendered 110 ms in the past and interpolated.
- **Isolation.** Each room has its own `Match` instance, timers and Socket.IO channels
  (`room:CODE`, `match:CODE`). Room state is sent per member so each client knows its own id.
- **Reconnection.** A per-tab session id survives refreshes. On reconnect the server re-attaches the
  socket and sends a full `match:init` resync. Disconnected players stay in the world for 45 s (lobby:
  15 s) before being removed; their unsecured loot is dropped.
- **Abuse protection.** Token-bucket rate limits per socket and event category, input validation on
  every payload, and payload size limits.

## Deployment

The simplest option is a single Node process that serves both the API and the built client.

```bash
npm ci && npm run build
```

```bash
PORT=8080 NODE_ENV=production npm start
```

- **Render / Railway / Fly.io / any VPS:** use `npm ci && npm run build` as the build command and
  `npm start` as the start command. WebSockets must be allowed (they are by default on these hosts).
  Mount a volume at `DATA_DIR` if you want the leaderboard to survive redeploys.
- **Separate frontend hosting (Netlify, Vercel, S3/CloudFront):** build the client with
  `VITE_SERVER_URL=https://your-game-server.example.com npm run build -w client` and deploy
  `client/dist`. Deploy the server separately and set `CORS_ORIGIN=https://your-frontend.example.com`.
- **Scaling:** game state is in memory, so run **one server instance** (or use sticky sessions and
  route each room to a single instance). A single instance comfortably runs many rooms – one
  8-player room costs well under 1 ms of CPU per 50 ms tick.

## Known limitations

- Game state lives in memory: restarting the server ends running matches (profiles/leaderboard are
  persisted to a JSON file).
- No account system – identity is a random profile id in `localStorage`, so stats are per browser
  and names are not unique across the server.
- Movement uses validated client prediction rather than full input replay; on very high latency
  (> 300 ms) occasional small position corrections can be visible.
- The full loot layout is sent to clients for rendering (it is hidden by the darkness overlay, but
  a determined player could inspect it). All gameplay outcomes are still decided on the server.
- Guards use a deliberately simple, learnable state machine and do not open doors.
- Audio is synthesised with the Web Audio API; there is no music track.
