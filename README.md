# Retro Theft Auto 2: Anywhere City '99

A browser-based, top-down 2D/2.5D open-world action sandbox inspired by *Grand Theft Auto 2*. Built with zero external dependencies using vanilla HTML5 Canvas, CSS3, ES6 JavaScript, and procedural Web Audio API sound effects—ready to deploy directly to **GitHub Pages**.

---

## Features

- **Top-Down 2.5D Neon-Noir Cityscape:** Scrollable 7×7 city grid with multi-lane roads, crosswalks, parks, rooftop parallax perspective, and glowing neon signage.
- **Interactive LCD Pager Quests:** Receive and accept rotating syndicate contracts on your **Zaibatsu-Link 99 Pager** (*Zaibatsu Hit*, *Hot Export*, *Neon Courier*, and *Turf Mayhem*).
- **Glowing Dot Ballistics & Weapons:** Aim with your mouse and fire glowing high-velocity bullet dots with motion trails across 4 weapons (**9mm Pistol**, **Micro Uzi**, **Combat Shotgun**, and **RPG Launcher**).
- **Vehicles, Drift Physics & Police Heat:** Hijack 6 vehicle classes with handbrake drifting, ambient traffic AI, explosions, a 5-star Wanted system, and **Pay-N-Spray** garages.
- **Zero Build Step:** Pure static HTML/CSS/JS—works out of the box on GitHub Pages.

---

## Repository Structure

```text
retro-theft-auto-2/
├── index.html          # Main entry point & HUD layout
├── css/
│   └── style.css       # Retro arcade UI, LCD Pager & responsive styling
├── js/
│   ├── audio.js        # Procedural Web Audio API sound synthesizer
│   ├── world.js        # City grid generator, roads, parks, pickups & 2.5D roofs
│   ├── entities.js     # Vehicles, traffic/police AI, pedestrians & dot bullets
│   ├── quests.js       # LCD Pager contract system & objective tracking
│   └── game.js         # Core game loop, physics, camera & radar minimap
├── .nojekyll           # Ensures GitHub Pages serves all static files directly
├── LICENSE             # MIT License
└── README.md           # Project documentation & GitHub Pages setup guide
```

---

## Controls

| Key / Input | Action |
| :--- | :--- |
| **W A S D / Arrow Keys** | Move on foot / Steer & Accelerate vehicle |
| **Mouse + Left Click** | Aim & Fire weapon |
| **F** or **Enter** | Enter / Hijack / Exit nearest vehicle |
| **Spacebar** | Handbrake / Drift |
| **1 - 4** or **Mouse Wheel** | Switch weapons |
| **P** | Accept active Pager contract |
| **H** | Honk horn (while driving) |

---

## Deploying to GitHub Pages

1. **Create a new repository** on GitHub (e.g., `retro-theft-auto-2`).
2. **Upload the files** from this repository (preserving the `index.html`, `css/`, and `js/` structure) to the root of your `main` branch:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Retro Theft Auto 2"
   git branch -M main
   git remote add origin https://github.com/<your-username>/retro-theft-auto-2.git
   git push -u origin main
   ```
3. **Enable GitHub Pages:**
   - Open your repository on GitHub and go to **Settings → Pages**.
   - Under **Build and deployment → Source**, select **Deploy from a branch**.
   - Under **Branch**, choose **`main`** and **`/ (root)`**, then click **Save**.
4. Wait ~30–60 seconds for the build to complete, then open your live game at:
   `https://<your-username>.github.io/retro-theft-auto-2/`
