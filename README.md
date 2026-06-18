<div align="center">
  <img src="public/favicon.svg" alt="Tunnet Logo" width="120" />

  <h1>🌌 Tunnet</h1>
  <p><strong>The Psychological Architecture of Your Music</strong></p>

  <p>
    Tunnet bypasses generic genres. It computationally extracts the "TuneDNA" of your Spotify library and maps your listener genome in a traversable 3D universe.
  </p>
</div>

<br />

## 🚀 Overview

Traditional music apps categorize you into rigid genres. **Tunnet** treats your listening habits as mathematical vectors. By querying Spotify's raw Audio Features API (analyzing valence, tempo, acousticness, and energy), Tunnet clusters your favorite tracks into a beautiful, interactive 3D constellation using WebGL and advanced DSP (Digital Signal Processing) concepts.

## ✨ Key Features

* **🪐 3D Orbit Explorer:** Visualize your music library as a traversable, interactive 3D galaxy powered by `Three.js` and React Three Fiber.
* **🧠 Deep Audio Analysis:** Breaks down your music into core psychological and acoustic vectors (Energy vs. Valence, Acousticness, Danceability).
* **🕸️ Modern SaaS Architecture:** Stunning, hardware-accelerated UI featuring bento-box layouts, glassmorphism, and buttery-smooth `Framer Motion` scroll animations.
* **🔒 Secure & Private:** Purely client-side OAuth integration with the Spotify Web API. We don't store your personal data on external databases.
* **🖥️ Live Demo Mode:** Explore the interface and 3D engine without needing to connect a Spotify account using the built-in mock engine.

## 🛠️ Technology Stack

**Frontend Engine**
* **React 19 & TypeScript:** Strongly-typed component architecture.
* **Vite:** Next-generation, blazing-fast frontend tooling.
* **Three.js & React Three Fiber:** For rendering the interactive 3D Universe background and Orbit Explorer.
* **Framer Motion:** For cinematic, scroll-triggered entrance animations.
* **Recharts:** For rendering beautiful, responsive data visualizations.
* **Vanilla CSS:** Highly optimized, GPU-accelerated styling with zero reliance on heavy utility frameworks.

**Data & DSP (Digital Signal Processing)**
* **Spotify Web API:** Direct client-side integration for fetching user profiles, top tracks, and raw audio features.
* *(Planned Backend)* **Python & SciKit-Learn:** For advanced K-Means clustering and Principal Component Analysis (PCA) on audio vectors.

## 🚦 Getting Started

### Prerequisites
* Node.js (v18+)
* A Spotify Developer Account (to get a Client ID)

### Local Development Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/lakkshyajhaaa/Tunnet.git
   cd Tunnet
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure Environment Variables:**
   Create a `.env.local` file in the root directory and add your Spotify Client ID:
   ```env
   VITE_SPOTIFY_CLIENT_ID=your_spotify_client_id_here
   ```
   *(Note: Ensure your Spotify Developer Dashboard has `http://127.0.0.1:5173/callback` whitelisted as a Redirect URI).*

4. **Run the development server:**
   ```bash
   npm run dev
   ```

5. Open your browser and navigate to `http://127.0.0.1:5173`.

## 🎨 UI/UX Philosophy

Tunnet is designed to feel like a high-end, premium SaaS product rather than a typical web app. It utilizes aggressive negative letter-spacing for typography, soft-contrast color palettes, and avoids generic CSS grids in favor of asymmetrical Bento Box layouts. The landing page background is a custom-built WebGL particle system (eliminating heavy CSS filter lag) that responds to the environment.

## ⚖️ Legal & Compliance

* **Tunnet is an independent project and is not affiliated with, endorsed by, or certified by Spotify AB.**
* This project complies with Spotify's Developer Terms of Service by performing unsupervised ML clustering locally/ephemerally for visualization purposes only, without training global models.

---
<div align="center">
  <i>Crafted with intention by Lakks.</i>
</div>
