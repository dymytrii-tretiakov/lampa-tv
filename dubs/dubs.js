/* Which titles have a Ukrainian dub, and since when: the TV asks POST /check, the answer is what is known now,
 * unknown titles are looked up in the background. Titles asked with follow are checked again every few hours.
 * Nothing here says whose title it is. No dependencies; the source finder is the one the TV uses. */
'use strict';
const http = require('http');
const fs = require('fs');
const { Finder, describe } = require(process.env.FINDER || './tv-sources.js').TVSources;

const LAMPAC = process.env.LAMPAC || 'http://lampac:9118';
const ANIMAP = process.env.ANIMAP || 'http://animap:8100';
const ANIMEON = 'https://animeon.club';
const FILE = process.env.STATE || '/data/dubs.json';
const HOUR = 3600e3, DAY = 24 * HOUR;
const WORKERS = 3, GAP = 250, LIMIT = 20000;

/* "tv1396:2" -> {card, ua, episode, at, checked, followed}
 * episode: the last one dubbed, 0 if it cannot be matched with TMDB; at: when a new dub was noticed, 0 for what was there at first */
let state = {};
try { state = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { if (e.code != 'ENOENT') console.log('state: ' + e.message); }

let saving = null;
function save() {
    if (saving) return;
    saving = setTimeout(() => {
        saving = null;
        const keys = Object.keys(state);
        if (keys.length > LIMIT) keys.sort((a, b) => state[a].checked - state[b].checked).slice(0, keys.length - LIMIT).forEach(k => delete state[k]);
        fs.writeFileSync(FILE + '.new', JSON.stringify(state));
        fs.renameSync(FILE + '.new', FILE);
    }, 2000);
}

// ── sources ──
let free = 0;
async function load(url) {
    const now = Date.now(), at = Math.max(now, free);
    free = at + GAP;
    await new Promise(r => setTimeout(r, at - now));
    const answer = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!answer.ok) throw Object.assign(new Error('HTTP ' + answer.status), { absent: true });      // Lampac says 503 for "no such title"
    return answer.text();
}
/* trouble.down: no answer at all, so "not found" would be a guess */
const envFor = trouble => ({
    host: LAMPAC,
    get: (url, ok, fail) => { load(url).then(ok).catch(e => { if (!e.absent) trouble.down = e.message; fail(e.message); }); },
    relay: (json, run, fail) => fail('relay')      // needs a TV
});

/* The sources that answer the server itself; the others fetch pages through the TV */
function site(card, key, trouble) {
    return new Promise(resolve => {
        const source = { key, name: key, url: LAMPAC + '/lite/' + key, index: 0 };
        new Finder(envFor(trouble), card).open(source, card.season, (items, voices) => {
            const ours = (voices.length ? voices.map(v => v.text) : items.map(i => i.translate || i.voice_name || '')).some(t => describe(t, source).lang == 'ua');
            resolve(ours ? { ua: true, episode: Math.max(0, ...items.map(i => +(i.e || i.episode) || 0)) } : null);
        }, () => resolve(null));
    });
}

/* AnimeON tells dubs from subtitles; animap says which of its titles make up a TMDB season. Only Ashdi plays on the TV */
async function anime(card) {
    const map = JSON.parse(await load(`${ANIMAP}/animap?tmdb=${card.id}&type=${card.serial ? 'tv' : 'movie'}`));
    let parts = (map.entries || []).filter(e => !card.serial || e.tmdb_season == card.season);
    const exact = parts.length > 0;
    if (!exact) parts = (map.entries || []).filter(e => e.tmdb_season == null);
    const best = { ua: false, episode: 0 };
    for (const part of parts.slice(-3)) {
        if (!part.title_ua) continue;
        const found = (JSON.parse(await load(`${ANIMEON}/api/anime/search?text=${encodeURIComponent(part.title_ua)}`)).result || []).find(a => +a.malId == part.mal_id);
        if (!found) continue;
        const list = JSON.parse(await load(`${ANIMEON}/api/player/${found.id}/translations`)).translations || [];
        for (const t of list) {
            if (!t.translation || t.translation.isSub) continue;
            for (const p of t.player || []) {
                if (!/^ashdi$/i.test(p.name) || !p.episodesCount) continue;
                best.ua = true;
                if (exact && card.serial) best.episode = Math.max(best.episode, (part.episode_offset || 0) + p.episodesCount);
            }
        }
    }
    return best.ua ? best : null;
}

async function look(card) {
    const trouble = {};
    if (card.anime) {
        const found = await anime(card).catch(e => { if (!e.absent) trouble.down = e.message; return null; });
        if (found) return found;
    }
    let best = null;
    for (const key of ['eneyida', 'uakino']) {
        const found = await site(card, key, trouble);
        if (found && (!best || found.episode > best.episode)) best = found;
        if (best && !card.serial) break;
    }
    if (!best && trouble.down) throw new Error(trouble.down);
    return best || { ua: false, episode: 0 };
}

// ── queue ──
const queue = [], waiting = new Set();
let busy = 0;
function ask(key, first) {
    if (waiting.has(key)) return;
    waiting.add(key);
    if (first) queue.unshift(key); else queue.push(key);
    work();
}
function work() {
    while (busy < WORKERS && queue.length) {
        const key = queue.shift();
        busy++;
        const row = state[key];
        look(row.card).then(found => { merge(row, found, Date.now()); row.checked = Date.now(); }).catch(e => console.log(key + ': ' + e.message))
            .then(() => { busy--; waiting.delete(key); save(); work(); });
    }
}
/* A source that is down must not take a known dub away, and what was there at the first look is not news */
function merge(row, found, now) {
    const first = !row.checked;
    if (!found.ua) return;
    if (!first && (!row.ua || (row.episode && found.episode > row.episode))) row.at = now;
    row.ua = true;
    row.episode = Math.max(row.episode, found.episode);
}
function stale(row, now) {
    const age = now - row.checked;
    if (row.followed > now - 30 * DAY && (row.card.serial || !row.ua)) return age > 3 * HOUR;
    return age > (row.ua ? 30 : 2) * DAY;
}
function refresh() {
    const now = Date.now();
    for (const key in state) if (state[key].followed > now - 30 * DAY && stale(state[key], now)) ask(key);
}

// ── answers ──
function cardOf(item) {
    const text = v => typeof v == 'string' ? v.slice(0, 200) : undefined;
    if (!item || !Number.isInteger(item.id) || item.id < 1 || !text(item.title)) return null;
    const serial = !!item.serial, season = serial ? item.season : 0;
    if (serial && !(Number.isInteger(season) && season > 0 && season < 200)) return null;
    return { id: item.id, serial, season, anime: !!item.anime, title: text(item.title), original_title: text(item.original_title) || text(item.title),
        original_language: text(item.original_language), imdb_id: text(item.imdb_id), year: Number.isInteger(item.year) ? item.year : 0 };
}
function check(body) {
    const answer = {}, now = Date.now(), items = Array.isArray(body.items) ? body.items.slice(0, 60) : [];
    items.map(cardOf).filter(Boolean).reverse().forEach(card => {
        const key = (card.serial ? 'tv' : 'movie') + card.id + ':' + card.season;
        const row = state[key] || (state[key] = { ua: false, episode: 0, at: 0, checked: 0, followed: 0 });
        row.card = card;
        if (body.follow) row.followed = now;
        if (stale(row, now)) ask(key, true);
        answer[key] = row.checked ? { ua: row.ua, episode: row.episode, at: row.at } : null;
    });
    save();
    return answer;
}

// ── intro and credits of anime: AniSkip knows them by MAL id and the episode inside that entry ──
const skips = new Map();
/* Parts of one TMDB season follow each other by offset; null when the episode belongs to none of them */
function partOf(entries, season, episode) {
    const part = entries.filter(e => e.type != 'MOVIE' && e.tmdb_season === season && (e.episode_offset || 0) < episode)
        .sort((a, b) => (b.episode_offset || 0) - (a.episode_offset || 0))[0];
    if (!part) return null;
    const number = episode - (part.episode_offset || 0);
    return part.episodes && number > part.episodes ? null : { mal: part.mal_id, episode: number };
}
/* One opening and one ending; "mixed" ones have the story going on under the titles, so they only fill in */
function skipOf(results) {
    return ['op', 'ed'].map(type => {
        const all = results.filter(r => r.interval && r.interval.endTime > r.interval.startTime);
        const one = all.find(r => r.skipType == type) || all.find(r => r.skipType == 'mixed-' + type);
        return one && { start: one.interval.startTime, end: one.interval.endTime };
    }).filter(Boolean);
}
async function skip(tmdb, season, episode) {
    const key = [tmdb, season, episode].join(':'), known = skips.get(key);
    if (known && known.until > Date.now()) return known.list;
    const ask = async url => {
        const answer = await fetch(url, { signal: AbortSignal.timeout(10000) });
        if (answer.status == 404) return {};
        if (!answer.ok) throw new Error('HTTP ' + answer.status);
        return answer.json();
    };
    const part = partOf((await ask(`${ANIMAP}/animap?tmdb=${tmdb}&type=tv`)).entries || [], season, episode);
    const list = part ? skipOf((await ask(`https://api.aniskip.com/v2/skip-times/${part.mal}/${part.episode}?types=op&types=ed&types=mixed-op&types=mixed-ed&episodeLength=0`)).results || []) : [];
    if (skips.size > 2000) skips.clear();
    skips.set(key, { list, until: Date.now() + (list.length ? 30 : 1) * DAY });
    return list;
}

if (require.main === module) {
    http.createServer((req, res) => {
        const reply = (code, json) => { res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(json)); };
        if (req.url == '/health') return reply(200, { titles: Object.keys(state).length, queue: queue.length + busy });
        const want = new URL(req.url, 'http://dubs');
        if (want.pathname == '/skip') {
            const ids = ['tmdb', 'season', 'episode'].map(n => +want.searchParams.get(n));
            if (!ids.every(n => Number.isInteger(n) && n > 0 && n < 1e8)) return reply(400, {});
            return skip(...ids).then(list => reply(200, { skip: list }), e => { console.log('skip ' + ids.join(':') + ': ' + e.message); reply(502, {}); });
        }
        if (req.url != '/check' || req.method != 'POST') return reply(404, {});
        let body = '';
        req.setEncoding('utf8');
        req.on('data', part => { body += part; if (body.length > 100000) req.destroy(); });
        req.on('end', () => {
            let json;
            try { json = JSON.parse(body); } catch (e) { return reply(400, {}); }
            reply(200, check(json || {}));
        });
    }).listen(+process.env.PORT || 9119);
    process.on('SIGTERM', () => process.exit(0));
    setInterval(refresh, 10 * 60e3);
    refresh();
}
module.exports = { merge, stale, cardOf, partOf, skipOf };
