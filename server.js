import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

/* Curated rating & metadata enrichment catalog + offline fallback */
const CATALOG = [
  { title: "Arrival", year: 2016, director: "Denis Villeneuve", genre: "Sci-Fi, Drama", imdb: 7.9, rt: 94, colors: ["#1d2b36", "#f4efe6", "#d98c4a"] },
  { title: "Parasite", year: 2019, director: "Bong Joon-ho", genre: "Thriller, Drama", imdb: 8.5, rt: 99, colors: ["#15241e", "#f7f3eb", "#c7a34b"] },
  { title: "Knives Out", year: 2019, director: "Rian Johnson", genre: "Mystery, Comedy", imdb: 7.9, rt: 97, colors: ["#2e1512", "#faf2e4", "#e3a83b"] },
  { title: "Get Out", year: 2017, director: "Jordan Peele", genre: "Horror, Mystery", imdb: 7.8, rt: 98, colors: ["#101820", "#f4f1ea", "#d64538"] },
  { title: "Hereditary", year: 2018, director: "Ari Aster", genre: "Horror, Drama", imdb: 7.3, rt: 90, colors: ["#1f1410", "#f5ebd8", "#c85d28"] },
  { title: "Midsommar", year: 2019, director: "Ari Aster", genre: "Horror, Mystery", imdb: 7.1, rt: 83, colors: ["#24301f", "#fff9e8", "#f0b936"] },
  { title: "The Thing", year: 1982, director: "John Carpenter", genre: "Horror, Sci-Fi", imdb: 8.2, rt: 85, colors: ["#0f2233", "#eef7ff", "#4cb8e8"] },
  { title: "Alien", year: 1979, director: "Ridley Scott", genre: "Horror, Sci-Fi", imdb: 8.5, rt: 93, colors: ["#0d1714", "#eaf7ec", "#63d471"] },
  { title: "The Shining", year: 1980, director: "Stanley Kubrick", genre: "Horror, Drama", imdb: 8.4, rt: 83, colors: ["#2b110d", "#fff2db", "#e85d24"] },
  { title: "Scream", year: 1996, director: "Wes Craven", genre: "Horror, Mystery", imdb: 7.4, rt: 81, colors: ["#191018", "#f7f3f5", "#d92638"] },
  { title: "Everything Everywhere All at Once", year: 2022, director: "Daniel Kwan, Daniel Scheinert", genre: "Sci-Fi, Comedy", imdb: 7.8, rt: 94, colors: ["#24141d", "#fff6ec", "#f29d35"] },
  { title: "Dune: Part Two", year: 2024, director: "Denis Villeneuve", genre: "Sci-Fi, Adventure", imdb: 8.5, rt: 92, colors: ["#331d0e", "#fdf3e2", "#e88b2e"] },
  { title: "Dune", year: 2021, director: "Denis Villeneuve", genre: "Sci-Fi, Adventure", imdb: 8.0, rt: 83, colors: ["#2b1e12", "#faf2e4", "#d9923b"] },
  { title: "Interstellar", year: 2014, director: "Christopher Nolan", genre: "Sci-Fi, Drama", imdb: 8.7, rt: 73, colors: ["#101c2b", "#f3f6fa", "#e0a44c"] },
  { title: "Inception", year: 2010, director: "Christopher Nolan", genre: "Sci-Fi, Action", imdb: 8.8, rt: 87, colors: ["#12212e", "#eef4f8", "#d47938"] },
  { title: "Blade Runner 2049", year: 2017, director: "Denis Villeneuve", genre: "Sci-Fi, Mystery", imdb: 8.0, rt: 88, colors: ["#2b1710", "#fcefe2", "#eb752f"] },
  { title: "The Grand Budapest Hotel", year: 2014, director: "Wes Anderson", genre: "Comedy, Adventure", imdb: 8.1, rt: 92, colors: ["#4d1c2b", "#fff5f0", "#f0a3b5"] },
  { title: "Spider-Man: Into the Spider-Verse", year: 2018, director: "Bob Persichetti, Peter Ramsey", genre: "Animation, Action", imdb: 8.4, rt: 97, colors: ["#241019", "#fff5f0", "#e63547"] },
  { title: "Spirited Away", year: 2001, director: "Hayao Miyazaki", genre: "Animation, Fantasy", imdb: 8.6, rt: 96, colors: ["#172c30", "#fdf5e6", "#d95645"] },
  { title: "Mad Max: Fury Road", year: 2015, director: "George Miller", genre: "Action, Sci-Fi", imdb: 8.1, rt: 97, colors: ["#3b1a0c", "#fff3df", "#f2811d"] },
  { title: "Whiplash", year: 2014, director: "Damien Chazelle", genre: "Drama, Music", imdb: 8.5, rt: 94, colors: ["#24160d", "#fcf4e6", "#e09d2b"] },
  { title: "La La Land", year: 2016, director: "Damien Chazelle", genre: "Musical, Romance", imdb: 8.0, rt: 91, colors: ["#15213d", "#fff6e5", "#f2c138"] },
  { title: "Past Lives", year: 2023, director: "Celine Song", genre: "Drama, Romance", imdb: 7.8, rt: 95, colors: ["#1c2733", "#f8f4ee", "#d49a6a"] },
  { title: "The Holdovers", year: 2023, director: "Alexander Payne", genre: "Comedy, Drama", imdb: 7.9, rt: 97, colors: ["#1d2b24", "#faf3e3", "#d4793b"] },
  { title: "No Country for Old Men", year: 2007, director: "Joel Coen, Ethan Coen", genre: "Crime, Thriller", imdb: 8.2, rt: 93, colors: ["#2b1f14", "#f7efe0", "#c96c2e"] },
  { title: "Ex Machina", year: 2014, director: "Alex Garland", genre: "Sci-Fi, Thriller", imdb: 7.7, rt: 92, colors: ["#192124", "#f3f6f7", "#e0483e"] },
  { title: "The Silence of the Lambs", year: 1991, director: "Jonathan Demme", genre: "Thriller, Crime", imdb: 8.6, rt: 95, colors: ["#1c1914", "#f7f0df", "#c99636"] },
  { title: "Superbad", year: 2007, director: "Greg Mottola", genre: "Comedy", imdb: 7.6, rt: 88, colors: ["#2e1318", "#fff5ec", "#f0b429"] },
  { title: "Game Night", year: 2018, director: "John Francis Daley, Jonathan Goldstein", genre: "Comedy, Mystery", imdb: 6.9, rt: 85, colors: ["#17222e", "#f7f3eb", "#e34234"] },
  { title: "Shaun of the Dead", year: 2004, director: "Edgar Wright", genre: "Comedy, Horror", imdb: 7.9, rt: 92, colors: ["#2b1214", "#fff4ea", "#e0352b"] },
  { title: "Hot Fuzz", year: 2007, director: "Edgar Wright", genre: "Action, Comedy", imdb: 7.8, rt: 91, colors: ["#142436", "#f5f7fa", "#e89f28"] },
  { title: "Palm Springs", year: 2020, director: "Max Barbakow", genre: "Comedy, Sci-Fi", imdb: 7.4, rt: 94, colors: ["#1d3336", "#fff6e8", "#f28d52"] },
  { title: "Sinners", year: 2025, director: "Ryan Coogler", genre: "Horror, Thriller", imdb: 7.8, rt: 97, colors: ["#2a110e", "#fbf0df", "#d95e26"] },
  { title: "Nosferatu", year: 2024, director: "Robert Eggers", genre: "Horror, Gothic", imdb: 7.3, rt: 84, colors: ["#141b21", "#f0ebe1", "#8ea8bd"] },
  { title: "The Lighthouse", year: 2019, director: "Robert Eggers", genre: "Drama, Horror", imdb: 7.4, rt: 90, colors: ["#171b1f", "#eff2f5", "#a3b5c4"] },
  { title: "A Quiet Place", year: 2018, director: "John Krasinski", genre: "Horror, Sci-Fi", imdb: 7.5, rt: 96, colors: ["#1d1613", "#f7eee5", "#c9402e"] },
  { title: "Nope", year: 2022, director: "Jordan Peele", genre: "Horror, Sci-Fi", imdb: 6.8, rt: 83, colors: ["#132333", "#f5f1e6", "#d9923b"] },
  { title: "Talk to Me", year: 2022, director: "Danny Philippou, Michael Philippou", genre: "Horror, Thriller", imdb: 7.1, rt: 94, colors: ["#1a1412", "#f6ede4", "#c74c36"] },
  { title: "Jurassic Park", year: 1993, director: "Steven Spielberg", genre: "Adventure, Sci-Fi", imdb: 8.2, rt: 91, colors: ["#1c2618", "#fdf4dc", "#d93d26"] },
  { title: "The Matrix", year: 1999, director: "Lana Wachowski, Lilly Wachowski", genre: "Sci-Fi, Action", imdb: 8.7, rt: 83, colors: ["#0c1f14", "#eaf7ec", "#38c966"] },
  { title: "Pulp Fiction", year: 1994, director: "Quentin Tarantino", genre: "Crime, Drama", imdb: 8.9, rt: 92, colors: ["#2e1312", "#fff4dc", "#f2b824"] },
  { title: "The Dark Knight", year: 2008, director: "Christopher Nolan", genre: "Action, Crime", imdb: 9.0, rt: 94, colors: ["#121a24", "#f0f4f8", "#d97a2b"] },
  { title: "Goodfellas", year: 1990, director: "Martin Scorsese", genre: "Crime, Drama", imdb: 8.7, rt: 94, colors: ["#291112", "#faf0e6", "#d9342b"] },
  { title: "Memories of Murder", year: 2003, director: "Bong Joon-ho", genre: "Crime, Mystery", imdb: 8.1, rt: 95, colors: ["#242117", "#f7f1e1", "#c99942"] },
  { title: "Portrait of a Lady on Fire", year: 2019, director: "Céline Sciamma", genre: "Drama, Romance", imdb: 8.1, rt: 97, colors: ["#192836", "#fcf3e6", "#e06d38"] },
  { title: "Ratatouille", year: 2007, director: "Brad Bird", genre: "Animation, Comedy", imdb: 8.1, rt: 96, colors: ["#2e1819", "#fff4e4", "#e38c36"] }
];

const norm = s => String(s || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const catalogMap = new Map(CATALOG.map(c => [`${norm(c.title)}:${c.year}`, c]));

function searchCatalog(q) {
  const nq = norm(q);
  if (!nq) return [];
  const words = nq.split(' ').filter(Boolean);
  return CATALOG
    .map(film => {
      const t = norm(film.title), g = norm(film.genre), d = norm(film.director);
      let score = 0;
      if (t === nq) score = 100;
      else if (t.startsWith(nq)) score = 80;
      else if (t.includes(nq)) score = 60;
      else if (words.every(w => t.includes(w) || g.includes(w) || d.includes(w))) score = 45;
      return { film, score };
    })
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score || (b.film.imdb || 0) - (a.film.imdb || 0))
    .slice(0, 6)
    .map(x => ({ ...x.film, posterUrl: '' }));
}

function resizeImdbPoster(url) {
  const s = String(url || '').trim();
  if (!s.startsWith('https://')) return '';
  return s.replace(/\._V1_\.(jpg|png|webp)$/i, '._V1_UX420_.$1').slice(0, 500);
}

async function searchImdb(raw) {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim();
  if (!cleaned) return [];
  const first = cleaned.replace(/[^a-z0-9]/g, '')[0] || 'a';
  const slug = encodeURIComponent(cleaned.slice(0, 40));
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://v3.sg.media-imdb.com/suggestion/${first}/${slug}.json`;
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; MovieNightPicker/2.1)'
      }
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    const items = (data.d || []).filter(item =>
      item && typeof item.id === 'string' && item.id.startsWith('tt') && item.l
    );

    /* Prioritize feature films & TV movies over series/shorts */
    const rankType = qid => {
      if (qid === 'movie') return 0;
      if (qid === 'tvMovie') return 1;
      if (qid === 'short' || qid === 'video') return 2;
      if (qid === 'tvSeries' || qid === 'tvMiniSeries') return 3;
      return 4;
    };
    items.sort((a, b) => rankType(a.qid) - rankType(b.qid));

    const seen = new Set();
    const out = [];
    for (const item of items) {
      const title = String(item.l).trim();
      const year = Number.isInteger(item.y) && item.y >= 1888 && item.y <= 2100 ? item.y : null;
      const dedupeKey = `${norm(title)}:${year || ''}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const enriched = catalogMap.get(dedupeKey) || null;
      const kindLabel = item.qid === 'tvSeries' ? 'TV Series'
        : item.qid === 'tvMiniSeries' ? 'Mini-Series'
        : item.qid === 'tvMovie' ? 'TV Movie'
        : item.qid === 'short' ? 'Short Film'
        : 'Feature Film';

      out.push({
        title: title.slice(0, 120),
        year,
        director: String(enriched?.director || item.s || '').slice(0, 100),
        genre: String(enriched?.genre || kindLabel).slice(0, 80),
        imdb: enriched?.imdb ?? null,
        rt: enriched?.rt ?? null,
        posterUrl: resizeImdbPoster(item.i?.imageUrl),
        colors: enriched?.colors || []
      });
      if (out.length >= 6) break;
    }
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function searchItunes(raw) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const url = `https://itunes.apple.com/search?media=movie&entity=movie&limit=8&term=${encodeURIComponent(raw)}`;
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { 'Accept': 'application/json', 'User-Agent': 'MovieNightPicker/2.1' }
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    const seen = new Set();
    const out = [];
    for (const item of data.results || []) {
      const title = String(item.trackName || '').trim();
      if (!title) continue;
      const yearMatch = String(item.releaseDate || '').match(/^(\d{4})/);
      const year = yearMatch ? Number(yearMatch[1]) : null;
      const dedupeKey = `${norm(title)}:${year || ''}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const enriched = catalogMap.get(dedupeKey) || null;
      const rawArt = String(item.artworkUrl100 || '');
      const posterUrl = rawArt.startsWith('https://')
        ? rawArt.replace(/100x100bb\.(jpg|png|webp)$/i, '600x600bb.$1')
        : '';

      out.push({
        title: title.slice(0, 120),
        year,
        director: String(item.artistName || enriched?.director || '').slice(0, 100),
        genre: String(enriched?.genre || item.primaryGenreName || '').slice(0, 80),
        imdb: enriched?.imdb ?? null,
        rt: enriched?.rt ?? null,
        posterUrl: posterUrl.slice(0, 500),
        colors: enriched?.colors || []
      });
      if (out.length >= 6) break;
    }
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/* Simple in-memory search cache (5 minutes) */
const searchCache = new Map();

/* Enable CORS on API routes so movies.pateltales.com (GitHub Pages) can query live search */
app.use('/api', (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/api/movies/search', async (req, res) => {
  const raw = String(req.query.q || '').trim().slice(0, 80);
  if (raw.length < 2) return res.json({ movies: [] });

  const cacheKey = raw.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) {
    return res.json({ movies: cached.movies });
  }

  let movies = await searchImdb(raw);
  if (!movies.length) movies = await searchItunes(raw);
  if (!movies.length) movies = searchCatalog(raw);

  if (searchCache.size > 300) searchCache.clear();
  searchCache.set(cacheKey, { at: Date.now(), movies });
  res.json({ movies });
});

app.get('/healthz', (_req, res) => res.json({ ok: true }));

app.use(express.static(path.join(__dirname, 'public'), {
  extensions: ['html'],
  maxAge: '5m'
}));

app.get('/{*splat}', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
app.listen(port, host, () => {
  console.log(`Movie Night Picker listening on http://localhost:${port}`);
});
