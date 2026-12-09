# Movie Night Picker

A shared movie-night app. A host creates an event and shares a link. Each friend adds their movie recommendations under their own name. Then the host draws a winner at random or runs a vote.

**Live app:** https://claude.ai/artifact/Pf7xSdkSTpVmsWufrSQz8A

The whole app is one file, [`index.html`](index.html). It runs as a **Claude artifact**: it uses the artifact platform's shared database, sign-in and Claude-powered search (see [How it works](#how-it-works)). Opening the file from GitHub or your own computer shows the screens, but it can't save or search there. To run it outside Claude, see [Running it outside Claude](#running-it-outside-claude).

---

## Using it

### 1. Host: create the event
1. Open the app.
2. Enter an **event name**, such as "Friday horror night".
3. Set **people voting** (2–30) and **movies per person** (1–10).
4. Click **Create event and get link**.

You'll land on the event page. The **invite link** and a **Copy link** button are at the top, under the marquee. The link opens straight to this event.

### 2. Friends: add recommendations
1. Open the invite link.
2. Type your **name** in the yellow ticket at the top. The app remembers it on that device.
3. **Search** for a movie by title. Results appear as poster cards with the year, director, genre, IMDb rating and Rotten Tomatoes score.
4. Tap the right poster to add it as your pick. If search can't find a title, use **Add "…" as typed**.
5. Repeat until you've used your picks. The ticket counts down how many you have left.

Picks are tracked by name, so each name can add up to the event's per-person limit. A film already on the board can't be added twice. You can **Remove** your own pick to swap it while picks are open.

The board shows every recommendation and who suggested it. Each person appears as a chip (for example `Priya 2/2`), and a progress bar tracks the total.

### 3. Host: choose the movie
Only the person who created the event sees the **Host booth** at the bottom. You can choose any time, including before everyone has finished.

| Option | What happens |
|---|---|
| **Draw at random** | A reel spins through the posters and lands on one winner. Everyone viewing sees the same result. |
| **Start a vote** | Set **votes per person**, then click **Start a vote**. Each person marks their favourites with **Vote**. When you click **Close vote and reveal**, the most votes wins and each film shows its vote count. Ties are broken at random. |
| **Start over / Cancel vote** | Reopens picks, clears the winner and the votes, and keeps the recommendations. |

---

## Sharing requirements

- Everyone needs a **Claude account** and must be signed in. The shared data lives in the artifact's database.
- When you share the artifact from claude.ai, give friends access that lets them **interact or edit**. A **view-only** person can see the board but can't add picks or vote.
- The first time someone searches, Claude asks them to allow the page to use Claude. If they decline, they can still add titles as typed.

---

## How it works

### Capabilities
`index.html` uses three artifact capabilities. Each one is declared on the artifact:

```json
{
  "db":     { "rules": [{ "path": "events", "read": "view", "write": "interact" }] },
  "user":   {},
  "sample": {}
}
```

- **`db`** is the shared, real-time store for events, picks and votes.
- **`user`** gives an opaque ID for the signed-in person. The app uses it to decide who is the host and who may remove a pick.
- **`sample`** handles movie search. The page asks Claude for up to six matching films, each with its title, year, director, genres, IMDb rating, Rotten Tomatoes score and three poster colours.

### Data model

```
events/{eventId}
  name, voters, perHead, votesPerHead, adminId, phase ("collect" | "vote" | "done"),
  winner { id, movie, method ("random" | "vote"), tie, at } | null, createdAt

events/{eventId}/recs/{recId}
  title, year, director, genre, imdb, rt, colors[3], by (typed name), byId, at

events/{eventId}/votes/{v-<name>}
  name, byId, picks [recId…], at
```

Event URLs use the hash, for example `…/artifact/<id>#ev-abc123`.

### Publish your own copy as a Claude artifact
1. Publish `index.html` as a new artifact. For example, ask Claude to publish the file.
2. Declare the capabilities shown above on that artifact.
3. Change the `BASE` constant near the top of the script to your artifact's URL, so the **Copy link** button produces the right invite link.

---

## Known limitations

- **The posters aren't real artwork.** Artifact pages can't load images from other sites, so each poster is drawn from the film's title, year and colours.
- **The ratings are approximate.** IMDb and Rotten Tomatoes scores come from Claude's knowledge, not live from those sites. They may be slightly out of date, and they're left off when Claude isn't confident.
- **The host controls are hidden, not locked.** Anyone with interact access could change event data through the database. That's fine for friends, but it isn't secure against misuse.
- Picks are keyed by the name people type, so two people who type the same name share one quota.

---

## Free movie databases

These two would replace the Claude search with real posters and live ratings:

| | **OMDb API** (recommended) | **TMDB API** |
|---|---|---|
| Sign-up | Free key by email at [omdbapi.com](https://www.omdbapi.com/apikey.aspx) | Free key from a [themoviedb.org](https://www.themoviedb.org/settings/api) account |
| Free limit | 1,000 requests/day | High (about 40 requests/second) |
| Poster | Yes, a `Poster` URL in each result | Yes, hosted posters and backdrops |
| IMDb rating | Yes (`imdbRating`) | No (TMDB's own user score instead) |
| Rotten Tomatoes | Yes, in the `Ratings` array | No |
| Genre / year | Yes | Yes |
| Terms | Free tier; Patreon removes the cap | Free for non-commercial use; attribution required |

**Why OMDb fits this app:** one call (`?t=` or `?i=`) returns the poster, year, genre, IMDb rating and Rotten Tomatoes score. A search box uses `?s=` for matches, then `?i=<imdbID>` for the film you pick. That's about 2 calls per pick, well inside 1,000 a day for a movie night. TMDB is the better choice if you later want trailers, cast or "trending" lists, but it has no Rotten Tomatoes score.

### Running it outside Claude
A standalone version, for example on GitHub Pages, needs two changes:
1. **Search:** replace the `sample` call with OMDb requests, and show the real `Poster` image instead of the drawn card.
2. **Shared storage:** replace `db` and `user` with a free hosted database such as Firebase Firestore or Supabase, so friends on different devices see the same event.

Don't commit API keys to a public repo. An OMDb key in front-end code is visible to anyone, so keep it low-stakes or route it through a small serverless function.
