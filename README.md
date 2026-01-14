# Geothermal Systems Database — Prototype Website

This is a lightweight prototype you can:
- host on GitHub Pages / Netlify / Vercel (static hosting), OR
- embed inside Wix via an iframe.

## What's included
- Story-style introduction section (scrolling steps)
- Leaflet map with filters (system type, status, site type) + search
- Click markers to open a project detail card
- Data driven by a single file: `data/projects.json`

## Quick start (local)
1) Download this folder
2) Open `index.html` in a local web server (recommended)

If you have Python:
```bash
python -m http.server 8000
```
Then open: http://localhost:8000/geothermal_site/

## Add / edit projects
Edit `data/projects.json`. Each project supports:

- id (unique)
- projectName, city, state
- system: GSHP | 4GDHC | 5GDHC | GDH
- status: Operating | Under Construction | Design Phase | Planned | Decommissioned | Unknown
- siteType (free text)
- size, users, ownership, funding, emissions, notes
- lat, lon (required for map marker)
- sources: [{ url: "https://..." }, ...]

### About coordinates
The prototype uses `lat`/`lon`. To scale up quickly:
- Add lat/lon columns in your master spreadsheet, OR
- Run a geocoding step (e.g., in Python with Nominatim/Mapbox) to fill lat/lon for each row.

## Deploy options
### Option A: GitHub Pages
- Create a repo, upload these files
- Settings → Pages → Deploy from branch

### Option B: Wix embed
- Host on any static host (GitHub Pages/Netlify)
- Wix → Add → Embed Code → Embed a site → paste your hosted URL
