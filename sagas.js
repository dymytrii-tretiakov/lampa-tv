#!/usr/bin/env node
/* Builds plugin/tv-sagas.js: the film franchises (TMDB collections) that the most voted films belong to.
   Only the list is stored, the films of a franchise are always asked from TMDB, so run it again once in a while for new franchises:
   TMDB_KEY=... node sagas.js */
const fs = require('fs'), path = require('path');
const KEY = process.env.TMDB_KEY, PAGES = 300, SHORT = 45;
const MARVEL = '180547';   // the Marvel universe is a keyword, not a collection
const GENRES = [28, 12, 16, 35, 80, 18, 10751, 14, 27, 878, 53];

async function get(url, query) {
    for (let i = 0; i < 5; i++) {
        try {
            const r = await fetch('https://api.themoviedb.org/3/' + url + '?api_key=' + KEY + '&language=uk-UA' + (query || ''), { signal: AbortSignal.timeout(15000) });
            if (r.ok) return await r.json();
            if (r.status == 404) return null;
        } catch (e) { /* asked again below */ }
        await new Promise(done => setTimeout(done, 1500 * (i + 1)));
    }
    throw new Error('TMDB does not answer: ' + url);
}
async function pool(list, size, run) {
    const out = [];
    let next = 0;
    await Promise.all(Array.from({ length: size }, async () => { while (next < list.length) { const i = next++; out[i] = await run(list[i]); } }));
    return out.filter(Boolean);
}
const NAMES = { 425164: 'Dragon Ball Z', 145553: 'Slayers' };   // only Japanese names at TMDB
const cyrillic = s => /[а-яіїєґ]/i.test(s);
/* TMDB adds "| Колекція" or "Collection"; without a Ukrainian name the first film gives its own */
function nameOf(c, films) {
    if (NAMES[c.id]) return NAMES[c.id];
    const name = c.name.split('|')[0].trim();
    if (cyrillic(name)) return name;
    const first = films.find(f => cyrillic(f.title));
    return first ? first.title.replace(/\s+1$/, '') : name.replace(/\s*(Collection|Series|Trilogy|Saga|Filmreihe)\s*$/i, '').replace(/[\s,-]+$/, '') || name;
}

(async () => {
    if (!KEY) throw new Error('set TMDB_KEY');
    const today = new Date().toISOString().slice(0, 10);
    const pages = await pool(Array.from({ length: PAGES }, (_, i) => i + 1), 8, n => get('discover/movie', '&sort_by=vote_count.desc&page=' + n));
    const films = await pool([...new Set(pages.flatMap(p => p.results.map(f => f.id)))], 10, id => get('movie/' + id));
    const ids = [...new Set(films.filter(f => f.belongs_to_collection).map(f => f.belongs_to_collection.id))];
    const sets = await pool(ids, 8, id => get('collection/' + id));
    const marvel = { id: MARVEL, name: 'Кіновсесвіт Marvel', parts: [] };
    for (let n = 1, total = 1; n <= total; n++) {
        const page = await get('discover/movie', '&with_companies=420&with_runtime.gte=60&without_genres=99&with_keywords=' + MARVEL + '&page=' + n);
        total = page.total_pages;
        marvel.parts.push(...page.results);
    }
    // short extras are not parts; their length is only in the details
    const length = {};
    films.forEach(f => { length[f.id] = f.runtime; });
    const unknown = [...new Set(sets.flatMap(c => (c.parts || []).map(f => f.id)))].filter(id => !(id in length));
    (await pool(unknown, 10, id => get('movie/' + id))).forEach(f => { length[f.id] = f.runtime; });
    const list = sets.concat(marvel).map(c => {
        const out = (c.parts || []).filter(f => !f.adult && f.poster_path && f.release_date && f.release_date <= today && !(length[f.id] && length[f.id] < SHORT)).sort((a, b) => a.release_date < b.release_date ? -1 : 1);
        const known = out.slice().sort((a, b) => b.vote_count - a.vote_count), wide = known.find(f => f.backdrop_path);
        return {
            id: c.id, count: out.length, votes: out.reduce((n, f) => n + f.vote_count, 0), name: nameOf(c, out),
            rating: out.reduce((n, f) => n + f.vote_average * f.vote_count, 0) / (out.reduce((n, f) => n + f.vote_count, 0) || 1),
            year: out[0] && out[0].release_date.slice(0, 4), last: out.length && out[out.length - 1].release_date,
            picture: c.backdrop_path || wide && wide.backdrop_path || '', genres: GENRES.filter(g => out.filter(f => f.genre_ids.includes(g)).length * 2 >= out.length)
        };
    }).filter(c => c.count > 1).sort((a, b) => b.votes - a.votes);
    const same = {};
    list.forEach(c => { same[c.name] = (same[c.name] || 0) + 1; });
    const rows = list.map(c => JSON.stringify([c.id, same[c.name] > 1 ? c.name + ' (' + c.year + ')' : c.name, c.picture, c.genres, +c.rating.toFixed(2), c.votes, +c.year, c.last, c.count]));
    fs.writeFileSync(path.join(__dirname, 'plugin/tv-sagas.js'), '/* Built by sagas.js: TMDB collection, name, picture, genres, rating, votes, first year, last release, films; the best known first */\nwindow.TVSagas = [\n' + rows.join(',\n') + '\n];\n');
    console.log(films.length + ' films, ' + list.length + ' franchises');
})().catch(e => { console.error(e.message); process.exit(1); });
