/* Lampac sources for tv.js: finds every dub of a title over all sources, merges them and resolves a stream.
 * No UI and no Lampa calls: the transport comes from outside, so it also runs in node. ES5 for old TVs. */
(function (root) {
    'use strict';

    var UA_SOURCE = /^(ex_animeon|ex_mikai|ex_ufdub|ashdi|tortuga|eneyida|uakino|hdvbua|kinoukr|bamboo|uafilm)/;
    var TECH = /^(\d{3,4}p?|4k|8k|sdr|hdr\d*\+?|dv|dolby vision|hevc|av1|fhd|uhd|hd|ukr|rus|eng|укр|рус|англ|по умолчанию)$/i;
    // video hostings find trailers and reviews by name, filmix plays a "log in" clip without an account; the rest are other languages
    var SKIP = /^(filmix|vkmovie|rutubemovie|kinoteatrkg|geosaitebi)$/;
    var PARALLEL = 3;
    var MAX_STEPS = 6;
    // sources that failed to play since Lampa started: tried last
    var broken = {};
    var LIFE_LIMIT = 20000;

    function norm(text) {
        return String(text || '').toLowerCase().replace(/ё/g, 'е').replace(/[ʼ’'`]/g, '')
            .replace(/[^0-9a-zа-яіїєґ぀-ヿ一-鿿]+/g, ' ').trim();
    }

    function unescape(text) {
        return text.replace(/&quot;/g, '"').replace(/&#0*39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    }

    /* Lampac answers with HTML: .videos__item are films, seasons or episodes, .videos__button are dubs */
    function parse(html) {
        var result = { items: [], voices: [] };
        var re = /<div class="(videos__(item|button)\b[^"]*)"([^>]*?)data-json='([^']*)'([^>]*)>/g;
        var m;
        while ((m = re.exec(html))) {
            var data;
            try { data = JSON.parse(unescape(m[4])); } catch (e) { continue; }
            var attrs = m[3] + m[5];
            var season = attrs.match(/\bs="(\d+)"/);
            var episode = attrs.match(/\be="(\d+)"/);
            var rest = html.slice(re.lastIndex, re.lastIndex + 1500);
            var text = m[2] == 'button' ? rest.match(/^([^<]*)/) : rest.match(/videos__item-title[^>]*>([^<]*)</);
            data.text = unescape(text ? text[1] : '').trim();
            data.active = /\bactive\b/.test(m[1]);
            if (season) data.season = +season[1];
            if (episode) data.episode = +episode[1];
            result[m[2] == 'button' ? 'voices' : 'items'].push(data);
        }
        return result;
    }

    function seasonOf(text) {
        var m = String(text || '').match(/(\d+)\s*(?:-?(?:й|ий|ій|st|nd|rd|th))?\s*(?:сезон|season)|(?:сезон|season)\s*(\d+)/i);
        return m ? +(m[1] || m[2]) : 0;
    }

    /* Sources search by name and return neighbours too ("Dune: Part Three" first for "Dune"), so only an exact name counts */
    function pickSimilar(items, card, season) {
        var names = [card.title, card.original_title].map(norm);
        var found = [];
        items.forEach(function (item) {
            var title = item.title || item.text || '';
            var number = seasonOf(title);
            if (number && season && number != season) return;
            var bare = title.replace(/\(?\d+\s*(сезон|season)\)?|\(?(сезон|season)\s*\d+\)?|\(\d{4}\)/ig, '');
            var same = bare.split(/\s*[\/|]\s*/).concat(bare).some(function (part) {
                part = norm(part);
                return part && names.indexOf(part) >= 0;
            });
            if (!same) return;
            var year = +(String(item.year || item.start_date || '').match(/\d{4}/) || (title + ' ' + (item.details || '')).match(/\b(?:19|20)\d\d\b/) || [0])[0];
            if (year && card.year && !card.serial && Math.abs(year - card.year) > 1) return;
            found.push({ item: item, score: (number ? 2 : 0) + (year && year == card.year ? 1 : 0) });
        });
        found.sort(function (a, b) { return b.score - a.score; });
        return found.length ? found[0].item : null;
    }

    function pickSeason(items, season) {
        for (var i = 0; i < items.length; i++) {
            var number = seasonOf(items[i].name || items[i].text) || +items[i].id;
            if (number == season) return items[i];
        }
        // some sources have one unnumbered entry for a single-season title
        return items.length == 1 && season == 1 && !seasonOf(items[0].name || items[0].text) ? items[0] : null;
    }

    /* "MVO [Ukr, DniproFilm, 4K, SDR]" -> Ukrainian, "Багатоголосе, DniproFilm" */
    function describe(text, source, details) {
        var raw = String(text || '');
        var all = raw + ' ' + (raw ? '' : details || '');
        var ours = UA_SOURCE.test(source.key);
        var lang;
        if (/subtitles|\bsub\b|субтит|\bсуб\b/i.test(raw)) lang = 'or';
        else if (/ukr|укр|\bua\b/i.test(raw)) lang = 'ua';
        else if (/rus|рус|росій/i.test(raw)) lang = 'ru';
        else if (/\beng\b|original|оригінал|оригинал/i.test(raw)) lang = 'or';
        else lang = ours ? 'ua' : 'ru';

        var kind = '';
        if (/дубл|\bdub(bed)?\b/i.test(all)) kind = 'Дубльоване';
        else if (/\bmvo\b|багатоголос|многоголос/i.test(raw)) kind = 'Багатоголосе';
        else if (/\bdvo\b|двоголос|двухголос/i.test(raw)) kind = 'Двоголосе';
        else if (/\bavo\b|\bvo\b|одноголос|авторськ|авторск/i.test(raw)) kind = 'Одноголосе';

        var studio = raw.replace(/[\[\]()|]/g, ',').split(',').map(function (part) {
            return part.replace(/дубляж\S*|дублирован\S*|дубльован\S*|дубл\.?|лиценз\S*|профес\S*|авторск\S*|авторськ\S*|оригинал\S*|оригінал\S*|\boriginal\b|багатоголос\S*|многоголос\S*|двоголос\S*|двухголос\S*|одноголос\S*|закадров\S*|\b(mvo|dvo|avo|vo|dub|ukr|ua|rus|eng|subtitles|sub)\b|субтитр\S*|украинск\S*|українськ\S*|русск\S*|російськ\S*|(^|\s)(укр|рус)\.?(?=\s|$)/ig, ' ')
                .replace(/^[\s.:+\-–]+|[\s.:+\-–]+$/g, '').replace(/\s+/g, ' ');
        }).filter(function (part) { return part && !TECH.test(part); }).join(', ');

        if (lang == 'or' && /sub|суб/i.test(raw)) kind = 'Субтитри';
        var name = [kind, studio].filter(Boolean).join(', ');
        return { lang: lang, name: name || (lang == 'or' ? 'Оригінал' : 'Основне озвучення'), key: lang + ':' + norm(name).replace(/ /g, '') };
    }

    function quality(data) {
        var best = 0;
        Object.keys(data.quality || {}).forEach(function (q) { best = Math.max(best, parseInt(q, 10) || 0); });
        return best || parseInt(data.maxquality, 10) || 0;
    }

    /* env: host, get(url, ok, fail) -> text, relay(json, run, fail) for sources that fetch through the TV */
    function Finder(env, card) {
        this.env = env;
        this.card = card;
        this.sources = null;
        this.life = null;
        this.waiting = [];
    }

    Finder.prototype.query = function (url) {
        var c = this.card;
        var q = {
            id: c.id, imdb_id: c.imdb_id, title: c.title, original_title: c.original_title, serial: c.serial ? 1 : 0,
            original_language: c.original_language, year: c.year, source: 'tmdb', clarification: 0, similar: false,
            rchtype: this.env.rchtype ? this.env.rchtype() : 'web', anime: c.anime ? 1 : ''
        };
        var parts = [];
        for (var name in q) if (q[name] !== undefined && q[name] !== '' && q[name] !== null) parts.push(name + '=' + encodeURIComponent(q[name]));
        return url + (url.indexOf('?') < 0 ? '?' : '&') + parts.join('&');
    };

    Finder.prototype.request = function (url, ok, fail, again) {
        var self = this;
        this.env.get(url, function (text) {
            if (typeof text != 'string') text = JSON.stringify(text);
            if (text.slice(0, 200).indexOf('"rch"') >= 0) {
                if (again) return fail('relay');
                var json;
                try { json = JSON.parse(text); } catch (e) { return fail('relay'); }
                return self.env.relay(json, function () { self.request(url, ok, fail, true); }, fail);
            }
            ok(text);
        }, fail);
    };

    /* Lampac checks the sources in the background and reports those that have the title as they answer */
    Finder.prototype.listen = function (onSources) {
        var self = this, started = Date.now(), memkey = '', seen = 0;

        function accept(list, ready) {
            onSources(list.filter(function (s) { return s.show !== false; }).map(function (s) {
                return { key: s.balanser || (s.url.match(/\/lite\/([^?\/]+)/) || [])[1] || s.name, name: s.name.replace(/\s*[~\-]\s*\d{3,4}p.*$|\s*\(.*?\)/g, '').replace(/^\[UA\]\s*/, ''),
                    url: s.url, index: s.index || 0, quality: parseInt((s.name.match(/(\d{3,4})p/) || [])[1], 10) || 0 };
            }), ready);
        }

        function poll() {
            var at = Date.now();
            self.env.get(self.query(self.env.host + '/lifeevents?memkey=' + memkey) + '&seen=' + seen, function (text) {
                var json;
                try { json = JSON.parse(text); } catch (e) { return again(); }
                var list = json.online || [];
                var ready = json.ready || Date.now() - started > LIFE_LIMIT;
                var news = list.length > seen;
                seen = list.length;
                accept(list, ready);
                // the server limits requests per second for the whole house
                if (!ready) setTimeout(poll, news || Date.now() - at >= 1000 ? 500 : 1000);
            }, again);
        }
        function again() {
            if (Date.now() - started <= LIFE_LIMIT) return setTimeout(poll, 1000);
            self.offline = !seen;
            accept([], true);
        }

        this.env.get(this.query(this.env.host + '/lite/events?life=true'), function (text) {
            var json;
            try { json = JSON.parse(text); } catch (e) { return accept([], true); }
            if (json.life) { memkey = json.memkey; poll(); }
            else accept(Array.isArray(json) ? json : [], true);
        }, function () { self.offline = true; accept([], true); });
    };

    /* Walks search results and seasons of one source down to the playable items */
    Finder.prototype.open = function (source, season, ok, fail) {
        var self = this, card = this.card;

        function step(url, left) {
            if (!left) return fail('steps');
            self.request(url, function (html) {
                var page = parse(html);
                var play = page.items.filter(function (i) { return i.method == 'play' || i.method == 'call'; });
                if (play.length) return ok(play, page.voices);
                var similar = page.items.filter(function (i) { return i.similar; });
                var next = similar.length ? pickSimilar(similar, card, season) : pickSeason(page.items, season || 1);
                if (next && next.url) step(next.url, left - 1);
                else fail('absent');
            }, fail);
        }
        step(this.query(source.url), MAX_STEPS);
    };

    /* onUpdate(options, done): options are merged dubs, best first. Each keeps the places it can be played from. */
    Finder.prototype.voices = function (season, onUpdate) {
        var self = this, options = {}, known = {}, queue = [], active = 0, ready = false, stopped = false;

        function add(text, source, place, details) {
            var d = describe(text, source, details);
            var option = options[d.key] || (options[d.key] = { key: d.key, lang: d.lang, name: d.name, places: [] });
            place.source = source;
            place.quality = place.quality || source.quality;
            if (option.places.some(function (p) { return p.source.key == source.key; })) return;
            option.places.push(place);
            option.places.sort(function (a, b) { return low(a) - low(b) || a.source.index - b.source.index; });
        }
        function low(place) { return place.quality && place.quality < 720 ? 1 : 0; }

        function list() {
            var order = { ua: 0, ru: 1, or: 2 };
            var kinds = ['Дубльоване', 'Основне', 'Багатоголосе', '', 'Двоголосе', 'Одноголосе'];
            function kind(o) {
                for (var i = 0; i < kinds.length; i++) if (kinds[i] && o.name.indexOf(kinds[i]) === 0) return i;
                return 3;
            }
            function native(o) { return o.places.some(function (p) { return UA_SOURCE.test(p.source.key) && !broken[p.source.key]; }) ? 0 : 1; }
            function dead(o) { return o.places.every(function (p) { return broken[p.source.key]; }) ? 1 : 0; }
            return Object.keys(options).map(function (k) { return options[k]; }).sort(function (a, b) {
                return order[a.lang] - order[b.lang] || dead(a) - dead(b) || native(a) - native(b) || low(a.places[0]) - low(b.places[0]) || kind(a) - kind(b) ||
                    a.places[0].source.index - b.places[0].source.index;
            });
        }

        function tell() { if (!stopped) onUpdate(list(), ready && !active && !queue.length); }

        function next() {
            while (active < PARALLEL && queue.length) run(queue.shift());
        }
        function run(source) {
            active++;
            function finish() { active--; next(); tell(); }
            self.open(source, season, function (items, voices) {
                if (!self.card.serial) {
                    items.forEach(function (item) {
                        add(item.translate || item.voice_name || item.text, source, { item: item, quality: quality(item) }, item.details);
                    });
                } else if (voices.length) {
                    voices.forEach(function (voice) {
                        add(voice.text, source, voice.active ? { items: items, quality: quality(items[0]) } : { url: voice.url, quality: 0 });
                    });
                } else add(items[0].voice_name || items[0].translate || '', source, { items: items, quality: quality(items[0]) }, items[0].details);
                finish();
            }, finish);
        }

        this.listen(function (sources, isReady) {
            if (stopped) return;
            var fresh = sources.filter(function (s) { return !known[s.key] && !SKIP.test(s.key) && s.index < 1000; });
            fresh.forEach(function (s) { known[s.key] = true; queue.push(s); });
            queue.sort(function (a, b) { return a.index - b.index; });
            ready = isReady;
            next();
            tell();
        });
        return { stop: function () { stopped = true; queue = []; } };
    };

    function firstUrl(url) { return String(url || '').split(' or '); }

    /* A stream for an option; a dead source gives way to the next one that has the same dub. skip: source keys already tried */
    Finder.prototype.stream = function (option, episode, skip, ok, fail) {
        var self = this;
        var places = option.places.filter(function (p) { return skip.indexOf(p.source.key) < 0; });
        places.sort(function (a, b) { return (broken[a.source.key] ? 1 : 0) - (broken[b.source.key] ? 1 : 0); });

        function resolve(item, place, next) {
            if (item.method == 'play') return done(item, item, place, next);
            self.request(item.url, function (text) {
                var json;
                try { json = JSON.parse(text); } catch (e) { return next(); }
                done(json, item, place, next);
            }, next);
        }
        function done(json, item, place, next) {
            if (!json.url) return next();
            var urls = firstUrl(json.url), levels = {};
            var given = json.quality || item.quality || {};
            for (var q in given) levels[q] = firstUrl(given[q] && given[q].url || given[q])[0];
            ok({
                url: urls[0], url_reserve: urls[1], quality: levels, subtitles: json.subtitles || item.subtitles,
                subtitles_call: json.subtitles_call || item.subtitles_call, segments: json.segments || item.segments,
                headers: json.headers || item.headers, hls_manifest_timeout: json.hls_manifest_timeout || item.hls_manifest_timeout,
                source: place.source, items: place.items
            });
        }
        function attempt(i) {
            if (i >= places.length) return fail('absent');
            var place = places[i];
            function next() { attempt(i + 1); }
            function fromItems() {
                var found = place.items.filter(function (item) { return (item.episode || item.e) == episode; })[0];
                if (found) resolve(found, place, next); else next();
            }
            if (place.item) return resolve(place.item, place, next);
            if (place.items) return fromItems();
            self.request(place.url, function (html) {
                place.items = parse(html).items.filter(function (item) { return item.method == 'play' || item.method == 'call'; });
                fromItems();
            }, next);
        }
        attempt(0);
    };

    root.TVSources = { Finder: Finder, broken: broken, parse: parse, describe: describe, pickSimilar: pickSimilar, pickSeason: pickSeason, norm: norm };
})(typeof window == 'undefined' ? module.exports : window);
