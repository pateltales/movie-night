# Movie Night Picker

A shared movie-night web app styled like an elevated cinema lobby. A host starts a session, sets how many friends are joining and how many films each person can recommend, and shares an invite link. Each friend enters their name on their ticket stub, searches films with posters and details, and pins their picks. Once all picks are in, the host runs a group vote or spins the 35mm reel so everyone sees tonight's winner live.

- **Custom domain:** https://movie.pateltales.com
- **Cloud Run URL:** https://movie-night-picker-292562535961.us-east1.run.app

---

## How it works

1. **Start a session:** Name the movie night, choose the number of friends (2–30) and movies per person (1–10), sign in with Google, and copy the share link.
2. **Add recommendations:** Friends open the link, sign in with Google, enter or customize their name on their `Admit One` ticket stub, search films via `/api/movies/search` (or add any title as typed), and pin their picks to the shared poster wall.
3. **Choose tonight's feature:** Only the host sees the **Projection booth** to either:
   - **Draw at random** — spins a spoiler-free 35mm filmstrip reel visible live to everyone in the session.
   - **Start a vote** — lets participants vote for their favorites (up to the host's configured votes per person), reveals vote tally bars, and breaks ties at random.
   - **Start over / Cancel vote** — reopens picks and clears ballots while keeping all recommendations.

---

## Architecture

- **Frontend:** [public/index.html](public/index.html) + [src/app.js](src/app.js) bundled into `public/app.bundle.js` via `esbuild`, using Firebase Web SDK (`firebase/auth` + `firebase/firestore`).
- **Backend:** [server.js](server.js) (Node.js + Express) serving static files and `/api/movies/search` (live movie search with poster artwork + curated catalog enrichment/fallback).
- **Database & Security:** Named Firestore Enterprise database (`movie-night-db` in `us-east1` on project `movie-recom-83f60`), schema documented in [firebase-blueprint.json](firebase-blueprint.json) and enforced in [firestore.rules](firestore.rules).
- **Standalone artifact copy:** [index.html](index.html) remains available as a self-contained single-file version with local preview fallback.

---

## Local development

```bash
bun install
bun run build
npm start
```

Open `http://localhost:8080`.
