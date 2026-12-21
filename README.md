# PI ORBIT

PI ORBIT is a global browser arcade game with a 45-second mission, powerful enemies, bosses, collectibles, mission challenges, and Pi SDK integration hooks.

## Run locally

```powershell
python server.py
```

Open `http://localhost:4173/pi-orbit.html`.

## GitHub Pages

The `docs/` directory is the Pages publishing directory. Pushes to `main` deploy it through `.github/workflows/pages.yml`.

## Pi integration

The app is designed for Pi Sandbox/Mainnet embedding. Pi SDK login and payment calls are integration demos; real payment approval and completion must be verified by trusted server-side code.

## Project files

- `pi-orbit.html` - game page
- `pi-orbit.css` - visual design
- `pi-orbit.js` - gameplay and Pi SDK integration
- `server.py` - local Pi Sandbox development server
- `docs/` - GitHub Pages build
