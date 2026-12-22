# Orbit Hopper

Orbit Hopper is Claude's one-tap space arcade game. The Pi Orbit implementation has been replaced by this
web app.

## Run locally

```powershell
cd "C:\Users\user\Desktop\슬롯파이기본소득"
python -m http.server 4173 --bind 127.0.0.1
```

Open `http://127.0.0.1:4173/index.html?sandbox=true`.

## Pi SDK

The app loads `https://sdk.minepi.com/pi-sdk.js` and performs Pi username authentication. Localhost and
`?sandbox=true` select Pi Sandbox; other hosts use Mainnet mode unless `?sandbox=false` is supplied.

## Project layout

- `index.html` - Orbit Hopper application
- `pi-orbit.html` - compatibility entry point
- `privacy.html` - app privacy policy
- `manifest.webmanifest` - PWA manifest
- `icon-192.png`, `icon-512.png` - install icons
- `docs/` - GitHub Pages build
- `orbit-hopper-assets/`, `docs/orbit-hopper-assets/` - listing and preview assets
