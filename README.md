<p align="center">
  <img src="cover_photo.jpg" alt="V-Arcade Cover" width="760" />
</p>

<h1 align="center">V-ARCADE — 4-in-1 Board Game Hub</h1>

<p align="center">
  <img src="app_icon_v_crown.png" alt="V-Arcade App Icon" width="110" />
</p>

A mobile-first 4-in-1 classic tabletop & arcade board game hub built for **Android** with **Local PvP**, **Smart AI**, and **Real-Time Online Multiplayer**.

---

## Games Included

1. **Ludo Classic** — 2P, 3P, 4P, and 2v2 team mode with 4-corner dice, safe stars, and capture mechanics.
2. **Indian Ludo (Ashta Chamma)** — Traditional 5×5 board with cowrie-shell roll probabilities (`1, 2, 3, 4, 8`), outer-ring capture gate unlock, and inner-ring *Jodi* (pair) movement.
3. **Carrom** — HTML5 Canvas physics engine with slingshot aiming, Freestyle & Assigned Color rules, Red Queen cover & foul penalties, and Match-the-Stack rounds.
4. **Alignment** — 3-in-a-row tactical placement and sliding strategy game.

---

## Key Features

- **Real-Time Online Multiplayer**: Room-based Host & Join using **Cloudflare Workers + Durable Objects** WebSockets (`cloudflare-worker/`), with automatic app-resume reconnection, state resync, and opponent-exit detection.
- **No-Flip Perspective**: Each online player's board automatically orients to their own seat so neither player needs to rotate their phone.
- **Native Android Packaging**: Built with **Capacitor 8**, portrait-locked, hardware Back-button navigation, and custom adaptive launcher icons.

---

## Tech Stack

- **Frontend / Game Engines**: Vanilla JavaScript (ES6+), HTML5 Canvas (Carrom physics), SVG Boards, CSS3
- **Mobile Runtime**: Capacitor 8 (`@capacitor/android`, `@capacitor/app`)
- **Multiplayer Backend**: Cloudflare Workers & Durable Objects (WebSockets)
