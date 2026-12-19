/* Lampa plugin: an Apple TV-like interface instead of the standard home screen and side menu.
 * "Watch" plays at once through Lampac: tv-sources.js finds the dubs, the player is Lampa's own.
 * "TV interface" in Lampa's settings (Interface) turns it off. ES5 for old TVs. */
(function () {
    'use strict';

    if (window.plugin_tv) return;
    window.plugin_tv = true;

    var script = document.currentScript && document.currentScript.src;
    var HOST = script ? script.replace(/^(https?:\/\/[^\/]+).*$/, '$1') : location.origin;
    var BASE = script ? script.replace(/[^\/]*$/, '') : HOST + '/custom/';
    var HOSTKEY = HOST.replace(/^https?:\/\//, '');
    var MIKAI = 'https://api.mikai.me/v1/';
    var WATCHED = 90;

    var SECTIONS = [
        { id: 'home', title: 'Головна' }, { id: 'films', title: 'Фільми' }, { id: 'series', title: 'Серіали' },
        { id: 'cartoons', title: 'Мультфільми' }, { id: 'anime', title: 'Аніме' }, { id: 'docs', title: 'Документальні' },
        { id: 'shows', title: 'Шоу' }
    ];
    // TMDB discover filters; the first chip of a section is its default
    var CHIPS = {
        films: { media: 'movie', base: 'without_genres=16,99', chips: [['Усе', ''], ['Бойовик', '28'], ['Комедія', '35'], ['Драма', '18'], ['Фантастика', '878'], ['Фентезі', '14'], ['Трилер', '53'], ['Жахи', '27'], ['Кримінал', '80'], ['Мелодрама', '10749']] },
        series: { media: 'tv', base: 'without_genres=16,99,10763,10764,10767', chips: [['Усе', ''], ['Виходять зараз', '', 'tv', ongoing], ['Драма', '18'], ['Комедія', '35'], ['Кримінал', '80'], ['Фантастика', '10765'], ['Бойовик', '10759'], ['Детектив', '9648'], ['Сімейні', '10751']] },
        cartoons: { media: 'movie', rare: true, base: 'with_genres=16', skip: 'ja', chips: [['Повнометражні', ''], ['Мультсеріали', '', 'tv'], ['Сімейні', '10751'], ['Комедія', '35'], ['Пригоди', '12'], ['Українські', '', 'movie', 'with_original_language=uk']] },
        anime: { media: 'tv', sort: 'airing', base: 'with_genres=16&with_original_language=ja', chips: [['Усе', ''], ['Онгоїнги', '', 'tv', ongoing], ['Повнометражні', '', 'movie'], ['Бойовик', '10759'], ['Фентезі', '10765'], ['Комедія', '35'], ['Драма', '18'], ['Детектив', '9648']] },
        docs: { media: 'movie', rare: true, base: 'with_genres=99', chips: [['Фільми', ''], ['Серіали', '', 'tv'], ['Історія', '36'], ['Музика', '10402'], ['Війна', '10752']] },
        shows: { media: 'tv', rare: true, base: '', chips: [['Реаліті', '10764'], ['Вечірні шоу', '10767'], ['Новини', '10763']] }
    };
    /* id, name, TMDB networks (its own series), [country, TMDB watch provider] (films to stream), logo, tile colour */
    var SERVICES = [
        ['netflix', 'Netflix', '213', ['UA', 8], '/wwemzKWzjKYJFfCeiB57q3r4Bcm.png', '#a5070f'],
        ['disney', 'Disney+', '2739', ['US', 337], '/1edZOYAfoyZyZ3rklNSiUpXX30Q.png', '#0d2c7c'],
        ['hbo', 'HBO Max', '49|3186|8304', ['US', 1899], '/gqWI9y0owo9sxgzZD7TXOeILYI9.png', '#3c1b86'],
        ['apple', 'Apple TV', '2552', ['UA', 350], '/bngHRFi794mnMq34gfVcm9nDxN1.png', '#2b2d34'],
        ['prime', 'Prime Video', '1024', ['US', 9], '/w7HfLNm9CWwRmAMU58udl2L7We7.png', '#0b5ea8'],
        ['paramount', 'Paramount+', '4330', ['US', 2303], '/fi83B1oztoS47xxcemFdPMhIzK.png', '#0a49c4'],
        ['hulu', 'Hulu', '453', ['US', 15], '/pqUTCleNUiTLAVlelGxUgWn1ELh.png', '#0c7a4b'],
        ['peacock', 'Peacock', '3353', ['US', 386], '/gIAcGTjKKr0KOHL5s4O36roJ8p7.png', '#2f3038'],
        ['amc', 'AMC', '174', null, '/pmvRmATOCaDykE6JrVoeYxlFHw3.png', '#4a3a12'],
        ['fx', 'FX', '88', null, '/aexGjtcs42DgRtZh7zOxayiry4J.png', '#3a3d47'],
        ['bbc', 'BBC One', '4', null, '/uJjcCg3O4DMEjM0xtno9OWFciRP.png', '#8f1d24'],
        ['natgeo', 'National Geographic', '43', null, '/q9rPBG1rHbUjII1Qn98VG2v7cFa.png', '#6b5200'],
        ['discovery', 'Discovery', '64', null, '/tmttRFo2OiXQD0EHMxxlw8EzUuZ.png', '#14477e'],
        ['history', 'History', '65', null, '/9fGgdJz17aBX7dOyfHJtsozB7bf.png', '#5c4318']
    ];
    SERVICES.forEach(function (s) {
        var own = 'with_networks=' + encodeURIComponent(s[2]);
        var films = s[3] && 'watch_region=' + s[3][0] + '&with_watch_monetization_types=flatrate&with_watch_providers=' + s[3][1];
        CHIPS['on_' + s[0]] = {
            title: s[1], media: 'tv', base: '', chips: [['Серіали', '', 'tv', own]].concat(films ? [['Фільми', '', 'movie', films]] : [],
                [['Драма', '18', 'tv', own], ['Комедія', '35', 'tv', own], ['Кримінал', '80', 'tv', own], ['Фантастика', '10765', 'tv', own], ['Документальні', '99', 'tv', own]])
        };
    });
    /* id, name, TMDB companies, logo, tile colour, chips: by genre for the big ones */
    var MANY = [['Бойовики', '28'], ['Комедії', '35'], ['Драми', '18'], ['Фантастика', '878'], ['Жахи', '27'], ['Мультфільми', '16']];
    var STUDIOS_OF = [
        ['marvel', 'Marvel Studios', '420', '/mIkZDuulwMPzESbzF9lg3rD8CcO.png', '#a3121c'],
        ['disney', 'Disney', '2|6125', '/wdrCwmRnLFJhEoH8GSfymY85KHT.png', '#0d2c7c', MANY],
        ['pixar', 'Pixar', '3', '/1TjvGVDMYsj6JBxOAkUHpPEwLf7.png', '#1c6ea4'],
        ['warner', 'Warner Bros.', '174', '/88GEmsC7FLTZ0761UOF0wWomozW.png', '#12408f', MANY],
        ['dreamworks', 'DreamWorks', '521', '/3BPX5VGBov8SDqTV7wC1L1xShAS.png', '#22547a'],
        ['universal', 'Universal', '33', '/8lvHyhjr8oUKOOy2dKXoALWKdp0.png', '#1d3a5f', MANY],
        ['illumination', 'Illumination', '6704', '/fOG2oY4m1YuYTQh4bMqqZkmgOAI.png', '#8a6a00'],
        ['ghibli', 'Studio Ghibli', '10342', '/uFuxPEZRUcBTEiYIxjHJq62Vr77.png', '#1f6b63'],
        ['paramount', 'Paramount', '4', '/mMr8s78RBL5nzBzkvak9YtwjWQO.png', '#0a49c4', MANY],
        ['century', '20th Century', '25|127928', '/h0rjX5vjW5r8yEnUBStFarjcLT4.png', '#6b4a0f', MANY],
        ['sony', 'Columbia і Sony', '5|34', '/71BqEFAF4V3qjjMPCpLuyJFB9A.png', '#33415c', MANY],
        ['lucasfilm', 'Lucasfilm', '1', '/tlVSws0RvvtPBwViUyOFAO0vcQS.png', '#1c4b3a'],
        ['dc', 'DC', '128064|9993', '/13F3Jf7EFAcREU0xzZqJnVnyGXu.png', '#0b4f9e'],
        ['legendary', 'Legendary', '923', '/5UQsZrfbfG2dYJbx8DxfoTr2Bvu.png', '#3a3d47'],
        ['a24', 'A24', '41077', '/1ZXsGaFPgrgS6ZZGS37AqD5uU12.png', '#2b2d34', MANY.slice(0, 5)],
        ['blumhouse', 'Blumhouse', '3172', '/rzKluDcRkIwHZK2pHsiT667A2Kw.png', '#4a1620'],
        ['lionsgate', 'Lionsgate', '1632', '/cisLn1YAUuptXVBa0xjq7ST9cH0.png', '#5c3a14', MANY.slice(0, 5)]
    ];
    STUDIOS_OF.forEach(function (c) {
        var own = 'with_companies=' + encodeURIComponent(c[2]), films = own + '&with_runtime.gte=50';      // Pixar and Disney have more shorts than films
        CHIPS['by_' + c[0]] = { title: c[1], media: 'movie', rare: true, base: '', chips: [['Фільми', '', 'movie', films], ['Серіали', '', 'tv', own]].concat((c[5] || []).map(function (g) { return [g[0], g[1], 'movie', films]; })) };
    });
    /* The best known ones, put together by hand: id, name, TMDB collections that belong together (a string is a keyword), picture, genres.
       All the others come from tv-sagas.js */
    var SAGAS = [
        ['potter', 'Гаррі Поттер', [1241, 435259]], ['rings', 'Володар перснів', [119, 121938]], ['mcu', 'Кіновсесвіт Marvel', ['180547'], '', [28, 12, 878]], ['starwars', 'Зоряні війни', [10]],
        ['pirates', 'Пірати Карибського моря', [295]], ['fast', 'Форсаж', [9485]], ['spider', 'Людина-павук', [531241, 125574, 556]], ['jurassic', 'Парк Юрського періоду', [328]],
        ['bond', 'Джеймс Бонд', [645]], ['mission', 'Місія неможлива', [87359]], ['wick', 'Джон Вік', [404609]], ['future', 'Назад у майбутнє', [264]],
        ['batman', 'Темний лицар', [263]], ['matrix', 'Матриця', [2344]], ['dune', 'Дюна', [726871]], ['avatar', 'Аватар', [87096]], ['hunger', 'Голодні ігри', [131635, 1701563]],
        ['shrek', 'Шрек', [2150]], ['dragon', 'Як приборкати дракона', [89137, 1458864]], ['minions', 'Нікчемний Я і Посіпаки', [86066, 544669]], ['iceage', 'Льодовиковий період', [8354]],
        ['toys', 'Історія іграшок', [10194]], ['panda', 'Панда Кунг-Фу', [77816]], ['madagascar', 'Мадагаскар', [14740]], ['narnia', 'Хроніки Нарнії', [420]], ['twilight', 'Сутінки', [33514]],
        ['xmen', 'Люди Ікс', [748, 453993, 448150]], ['transformers', 'Трансформери', [8650]], ['apes', 'Планета мавп', [173710, 1709]], ['indiana', 'Індіана Джонс', [84]],
        ['terminator', 'Термінатор', [528]], ['alien', 'Чужий', [8091]], ['predator', 'Хижак', [399, 115762]], ['madmax', 'Скажений Макс', [8945]], ['diehard', 'Міцний горішок', [1570]],
        ['bourne', 'Борн', [31562]], ['ocean', 'Друзі Оушена', [304]], ['godfather', 'Хрещений батько', [230]], ['rocky', 'Роккі', [1575]], ['mib', 'Люди в чорному', [86055]],
        ['knives', 'Ножі наголо', [722971]], ['hangover', 'Похмілля', [86119]], ['home', 'Сам удома', [9888]], ['conjuring', 'Закляття', [313086]], ['saw', 'Пила', [656]], ['scream', 'Крик', [2602]]
    ];
    /* id, name, TMDB keywords; best rated first, so a collection answers "what is worth watching" */
    var SETS = [
        ['time', 'Подорожі в часі', '4379|10854'], ['true', 'За реальними подіями', '9672'], ['twist', 'Неочікуваний фінал', '275311'],
        ['heist', 'Пограбування', '10051'], ['space', 'Космос', '3801'], ['after', 'Після апокаліпсису', '4458|12377'],
        ['dystopia', 'Антиутопії', '4565'], ['detective', 'Хто вбивця?', '12570|381354'], ['mafia', 'Мафія', '10391'],
        ['ai', 'Штучний інтелект', '310|12190'], ['survive', 'Виживання', '10349'], ['hero', 'Супергерої', '9715'],
        ['game', 'За відеоіграми', '41645'], ['xmas', 'Різдвяне', '207317']
    ];
    SETS.forEach(function (c) {
        CHIPS['set_' + c[0]] = { title: c[1], media: 'movie', rare: true, sort: 'best', base: 'with_keywords=' + encodeURIComponent(c[2]), chips: [['Фільми', ''], ['Серіали', '', 'tv']] };
    });
    var FLAG = {
        ua: '<svg class="tv-flag" viewBox="0 0 48 32"><path fill="#0057b7" d="M0 0h48v16H0z"/><path fill="#ffd700" d="M0 16h48v16H0z"/></svg>',
        ru: '<svg class="tv-flag" viewBox="0 0 48 32"><path fill="#000" d="M0 0h48v32H0z"/><path d="M.5.5h47v31H.5z" fill="none" stroke="#8b8e98"/><g stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M13 19l22 9M35 19l-22 9"/></g><path fill="#fff" d="M24 4c-5.500 0-9 3.600-9 8 0 2.900 1.500 4.700 3.500 5.800V21h11v-3.200c2-1.100 3.500-2.900 3.500-5.800 0-4.400-3.500-8-9-8z"/><g fill="#000"><circle cx="20.500" cy="12" r="2.200"/><circle cx="27.500" cy="12" r="2.200"/><path d="M24 14.500l1.300 2.500h-2.600zM21.500 18.500h1v2.500h-1zM25.500 18.500h1v2.500h-1z"/></g></svg>',
        or: '<svg class="tv-flag" viewBox="0 0 48 32" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round"><rect x="2" y="2" width="44" height="28" rx="5"/><path d="M10 16h10M26 16h12M10 23h18M34 23h4"/></svg>'
    };
    var LANG = { ua: 'Українською', ru: 'Російською', or: 'Оригінал' };
    function line(d) { return '<svg class="tv-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + d + '</svg>'; }
    var ICON = {
        play: '<svg class="tv-ico" viewBox="0 0 24 24" fill="currentColor"><path d="M6 3.500v17l14-8.500z"/></svg>',
        trailer: line('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9.500v5l4.500-2.500z"/>'),
        bell: line('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500h4"/>'),
        mark: line('<path d="M7 4h10v16l-5-4-5 4z"/>'),
        done: line('<path d="M5 12.500l4.500 4.500L19 7.500"/>'),
        calendarline: line('<rect x="4" y="5.500" width="16" height="14.500" rx="2.500"/><path d="M4 10.500h16M8.500 3v4M15.500 3v4"/>'),
        star: '<svg class="tv-ico" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l2.700 5.800 6.300.8-4.600 4.400 1.200 6.300L12 17.200 6.400 20.300 7.600 14 3 9.600l6.300-.8z"/></svg>',
        more: '<svg class="tv-ico" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2.200"/><circle cx="12" cy="12" r="2.200"/><circle cx="19" cy="12" r="2.200"/></svg>',
        sort: line('<path d="M7 5v14M7 19l-3-3M7 19l3-3M13 7h7M13 12h5M13 17h3"/>'),
        filter: line('<path d="M4 6h16l-6.500 7.500V19l-3 1.500v-7z"/>'),
        notices: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 20.500h4"/>',
        list: '<path d="M7 4h10v16l-5-4-5 4z"/>',
        search: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>',
        calendar: '<rect x="4" y="5.500" width="16" height="14.500" rx="2.500"/><path d="M4 10.500h16M8.500 3v4M15.500 3v4"/>',
        settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'
    };

    // ── helpers ──
    function esc(text) { return $('<div></div>').text(text == null ? '' : text).html().replace(/"/g, '&quot;'); }

    function plural(n, one, few, many) {
        var d = n % 10, h = n % 100;
        return n + ' ' + (d == 1 && h != 11 ? one : d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many);
    }

    // through Lampac, not Lampa.TMDB.image(): plugins point that at proxies of their own, and one returns 500 px for every big size
    function image(path, size) { return path ? HOST + '/tmdb/img/t/p/' + size + path : ''; }

    function cover(url) { return url ? ' style="background-image:url(\'' + esc(url) + '\')"' : ''; }

    function runtime(minutes) {
        if (!minutes) return '';
        return minutes < 60 ? minutes + ' хв' : Math.floor(minutes / 60) + ' год' + (minutes % 60 ? ' ' + minutes % 60 + ' хв' : '');
    }

    function load(url, ok, fail) {
        var net = new Lampa.Reguest();
        net.timeout(15000);
        net.silent(url, ok, fail || function () {});
    }

    function silent() { Lampa.Noty.show('Каталог не відповідає. Спробуйте ще раз'); }

    var cache = {};
    // the TV stays on for days: the oldest answers go first
    function keep(url, json) {
        delete cache[url];
        cache[url] = { at: Date.now(), json: json };
        var urls = Object.keys(cache);
        urls.slice(0, Math.max(0, urls.length - 200)).forEach(function (u) { delete cache[u]; });
    }
    function tmdb(path, params, ok, fail) {
        var url = Lampa.TMDB.api(path + '?api_key=' + Lampa.TMDB.key() + '&language=uk-UA&include_adult=false' + (params ? '&' + params : ''));
        var hit = cache[url];
        if (hit && Date.now() - hit.at < 30 * 60000) return ok(hit.json);
        load(url, function (json) {
            readable(json, url, function () { keep(url, json); ok(json); });
        }, fail);
    }

    /* The IMDb rating and what kind of copy is around: TMDB has neither, the mirror Lampa itself uses adds them */
    var SCORES = {}, POOR = /^(ts|tc|cam|camrip|hdts|hdcam|telesync|telecine|scr|dvdscr)$/i, GOOD = /^(web-?dl|web-?dl-?rip|web-?rip|bd|bd-?rip|bd-?remux|blu-?ray|hd-?rip|hdtv)$/i;
    function scores(card, ok) {
        var key = (isSerial(card) ? 'tv/' : 'movie/') + card.id;
        if (SCORES[key]) return ok(SCORES[key]);
        load(HOST + '/cub/tmdb./3/' + key + '?api_key=' + Lampa.TMDB.key() + '&language=uk-UA', function (json) {
            var rate = parseFloat(json.imdb_rating), copy = isSerial(card) ? '' : String(json.release_quality || '');
            ok(SCORES[key] = { imdb: rate > 0 ? Math.min(10, rate).toFixed(1) : '', copy: POOR.test(copy) ? 'Поки лише екранка' : GOOD.test(copy) ? 'HD' : '' });
        });
    }

    // ── names people can read ──
    /* TMDB gives the original name when there is no Ukrainian one, so Japanese or Tamil ends up on screen. Anime gets its
     * Ukrainian name from Hikka, everything else the English one. key -> {name, slug, at} */
    var NAMES = null;
    function foreign(text) { return !/[\u0400-\u04ff]/.test(text || '') && /[\u0530-\u1dff\u2e80-\ufaff\uff66-\uffdc]/.test(text || ''); }
    function nameKey(card) { return (card.title === undefined && card.name !== undefined ? 'tv_' : 'movie_') + card.id; }
    function knownName(card) { NAMES = NAMES || Lampa.Storage.cache('tv_names', 800, {}); return NAMES[nameKey(card)]; }
    function setName(card, name) { if (card.title === undefined) card.name = name; else card.title = name; }

    function readable(json, url, ok) {
        var cards = [json].concat(json.results || [], json.cast || []).filter(function (c) {
            return c && c.id && c.media_type != 'person' && foreign(c.title === undefined ? c.name : c.title);
        });
        var now = Date.now(), unknown = cards.filter(function (c) { var k = knownName(c); return !k || (!k.slug && now - k.at > 7 * 86400000); });
        var left = unknown.length ? 1 : 0, timer, over = false;
        function finish() {
            clearTimeout(timer);
            if (unknown.length) Lampa.Storage.set('tv_names', NAMES);
            if (over) return;
            over = true;
            cards.forEach(function (c) { var k = knownName(c); if (k && k.name) setName(c, k.name); });
            ok();
        }
        function done() { if (!--left) finish(); }
        if (!left) return finish();
        timer = setTimeout(finish, 3000);
        load(url.replace('language=uk-UA', 'language=en-US'), function (en) {
            var all = [en].concat(en.results || [], en.cast || []);
            unknown.forEach(function (c) {
                var same = all.filter(function (e) { return e.id == c.id && nameKey(e) == nameKey(c); })[0], name = same && (same.title || same.name);
                if (!(NAMES[nameKey(c)] || {}).slug) NAMES[nameKey(c)] = { name: name && !foreign(name) ? name : '', at: now };
            });
            done();
        }, done);
        unknown.filter(isAnime).forEach(function (c) {
            left++;
            hikka(c, function (found) { if (found) NAMES[nameKey(c)] = { name: found.title_ua, slug: found.slug, at: now }; done(); });
        });
    }

    function hikka(card, ok) {
        var native = card.original_name || card.original_title, plain = function (t) { return String(t || '').replace(/[\s~～〜・:：!！?？。、,.\-–]/g, '').toLowerCase(); };
        if (!window.fetch) return ok();
        fetch('https://api.hikka.io/anime?size=10', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: native.slice(0, 60) }) })
            .then(function (r) { return r.json(); })
            .then(function (json) { return (json.list || []).filter(function (x) { return x.title_ua && plain(x.title_native) == plain(native); })[0]; })
            .then(ok, function () { ok(); });
    }

    var genres = {};
    function loadGenres() {
        ['movie', 'tv'].forEach(function (media) {
            tmdb('genre/' + media + '/list', '', function (json) {
                (json.genres || []).forEach(function (g) { genres[g.id] = g.name; });
            });
        });
    }

    function isSerial(card) { return !!(card.name || card.first_air_date || card.original_name); }
    function titleOf(card) {
        var title = card.title || card.name || '', known = foreign(title) && knownName(card);
        return known && known.name || title;
    }
    function originalOf(card) { return card.original_title || card.original_name || titleOf(card); }
    function yearOf(card) { return +String(card.release_date || card.first_air_date || '').slice(0, 4) || 0; }
    function rateOf(card) { return card.vote_average ? (+card.vote_average).toFixed(1) : ''; }
    function genreIds(card) { return card.genre_ids || (card.genres || []).map(function (g) { return g.id; }); }
    function isAnime(card) { return card.original_language == 'ja' && genreIds(card).indexOf(16) >= 0; }

    function kindOf(card) {
        var ids = genreIds(card);
        if (isAnime(card)) return 'Аніме';
        if (ids.indexOf(16) >= 0) return 'Мультфільм';
        if (ids.indexOf(99) >= 0) return 'Документальний';
        if (ids.indexOf(10764) >= 0 || ids.indexOf(10767) >= 0) return 'Шоу';
        return isSerial(card) ? 'Серіал' : 'Фільм';
    }

    function facts(list) {
        return '<div class="tv-facts">' + list.filter(Boolean).map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>';
    }

    function genreNames(card, limit) {
        var names = card.genres ? card.genres.map(function (g) { return g.name; }) : genreIds(card).map(function (id) { return genres[id]; });
        names = names.filter(Boolean).slice(0, limit).join(', ').toLowerCase();
        return names.charAt(0).toUpperCase() + names.slice(1);
    }

    /* What Lampa's own history and bookmarks need, plus the wide picture */
    function slim(card) {
        var out = { source: 'tmdb' };
        ['id', 'title', 'name', 'original_title', 'original_name', 'original_language', 'release_date', 'first_air_date', 'poster_path',
            'backdrop_path', 'vote_average', 'genre_ids', 'number_of_seasons', 'number_of_episodes', 'overview', 'imdb_id'].forEach(function (f) {
            if (card[f] !== undefined && card[f] !== null) out[f] = card[f];
        });
        if (!out.genre_ids) out.genre_ids = genreIds(card);
        return out;
    }

    // ── progress ──
    var HIDDEN = 'tv_hidden', NOTICED = 'tv_noticed';
    var LAST = 'tv_last';      // key -> {card, season, episode, runtime, left, next, at}
    var VOICE = 'tv_voice';    // key -> {key, lang, name}
    var STUDIOS = 'tv_studios';   // see studioOf()

    function keyOf(card) { return (isSerial(card) ? 'tv_' : 'movie_') + card.id; }
    // Lampa keeps history and positions per account profile, so what is remembered here is split the same way
    function profile() {
        var permit = Lampa.Account.Permit;
        return permit && permit.sync && permit.account.profile ? permit.account.profile : null;
    }
    function scoped(name) { var p = profile(); return name + (p ? '_' + p.id : ''); }
    function stored(name) { return Lampa.Storage.cache(scoped(name), 300, {}); }
    function store(name, key, value) {
        var all = stored(name);
        delete all[key];
        if (value) all[key] = value;
        Lampa.Storage.set(scoped(name), all);
    }

    function road(card, season, episode) {
        var view = {};
        if (isSerial(card)) { view.id = card.id; view.original_name = card.original_name || card.name; view.source = 'tmdb'; }
        else { view.id = card.id; view.original_title = card.original_title || card.title; view.source = 'tmdb'; }
        return isSerial(card) ? Lampa.Timeline.watchedEpisode(view, season, episode, true) : Lampa.Timeline.watched(view, true);
    }

    function leftText(view) {
        if (!view || !view.duration || view.percent >= WATCHED) return '';
        return 'ще ' + runtime(Math.max(1, Math.round((view.duration - view.time) / 60)));
    }

    function aired(episode) { return !episode.air_date || new Date(episode.air_date).getTime() <= Date.now(); }

    /* The episode to go on with: the latest started one, or the one after it when it is finished */
    function nextEpisode(card) {
        var seasons = (card.seasons || []).filter(function (s) { return s.season_number > 0 && s.episode_count; });
        var last = null;
        seasons.forEach(function (s) {
            for (var e = 1; e <= s.episode_count; e++) {
                var view = road(card, s.season_number, e);
                if (view.percent && (!last || view.updated >= last.view.updated)) last = { season: s.season_number, episode: e, view: view, count: s.episode_count };
            }
        });
        if (!last) return soon({ season: seasons.length ? seasons[0].season_number : 1, episode: 1, fresh: true });
        if (last.view.percent < WATCHED) return last;
        if (last.episode < last.count) return soon({ season: last.season, episode: last.episode + 1 });
        var after = seasons.filter(function (s) { return s.season_number > last.season; })[0];
        return after ? soon({ season: after.season_number, episode: 1 }) : { season: last.season, episode: last.episode, done: true };
        function soon(n) { n.soon = unreleased(card, n.season, n.episode); return n; }
    }

    /* Gone from the row until it is played again. The account history is cleaned too, but the server does that later */
    function forget(card) {
        store(LAST, keyOf(card));
        store(HIDDEN, keyOf(card), { at: Date.now() });
        Lampa.Favorite.remove('history', slim(card));
    }

    /* Marks episodes [season, episode] watched or not, in small portions: every mark is saved and sent to the account */
    function setSeen(card, list, seen, ok) {
        list = list.slice();
        var end = list[list.length - 1];
        (function part() {
            list.splice(0, 12).forEach(function (n) {
                var view = road(card, n[0], n[1]);
                // the last one is marked again even if it was seen: the next episode is counted from the latest mark
                if (!(seen && n == end) && (view.percent >= WATCHED) == seen && (seen || !view.percent)) return;
                view.percent = seen ? 100 : 0;
                view.time = 0;
                Lampa.Timeline.update(view);
            });
            if (list.length) setTimeout(part, 40); else ok();
        })();
    }
    function episodesOf(card, season, episode) {
        var list = [];
        (card.seasons || []).forEach(function (s) {
            if (s.season_number < 1 || (season && s.season_number > season)) return;
            for (var e = 1; e <= s.episode_count && !(episode && s.season_number == season && e > episode); e++) if (!unreleased(card, s.season_number, e)) list.push([s.season_number, e]);
        });
        return list;
    }
    function unreleased(card, season, episode) {
        function real(e) { return e && e.season_number > 0 ? e : null; }      // a special says nothing about the seasons
        var last = real(card.last_episode_to_air), next = real(card.next_episode_to_air);
        function after(e) { return season > e.season_number || (season == e.season_number && episode > e.episode_number); }
        if (next && next.air_date && aired(next) && season == next.season_number) {
            // out today, but TMDB has not moved it to the released ones yet; a season that starts may have come out whole
            if (episode == next.episode_number || (next.episode_number == 1 && episode > 1)) return false;
        }
        if (last) return after(last);
        if (next) return after(next) || (season == next.season_number && episode == next.episode_number);
        var own = (card.seasons || []).filter(function (s) { return s.season_number == season; })[0];
        return !!own && !aired(own);
    }
    /* How many episodes of a season are out */
    function released(full, season) {
        var s = ((full || {}).seasons || []).filter(function (s) { return s.season_number == season; })[0], count = s ? s.episode_count : 0;
        while (count && unreleased(full, season, count)) count--;
        return count;
    }
    /* "Вийде 5 березня" for a film that is not out yet */
    function premiere(card) {
        if (!card.release_date || aired({ air_date: card.release_date })) return '';
        var day = new Date(card.release_date), far = day.getFullYear() != new Date().getFullYear();
        return 'Вийде ' + day.toLocaleDateString('uk-UA', far ? { day: 'numeric', month: 'long', year: 'numeric' } : { day: 'numeric', month: 'long' });
    }
    function comes(card, season, episode) {
        var next = card.next_episode_to_air, whole = episode == 1 && season > 1, name = whole ? 'Сезон ' + season : 'Серія ' + episode;
        if (!next || !next.air_date || next.season_number != season || next.episode_number != episode) return name + (whole ? ' ще не вийшов' : ' ще не вийшла');
        var day = new Date(next.air_date), days = Math.round((new Date(day).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
        return name + ' вийде ' + (days <= 0 ? 'сьогодні' : days == 1 ? 'завтра' : day.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' }));
    }
    /* Everything up to this episode was watched somewhere else: go on from the next one */
    function seenUpTo(card, season, episode, after) {
        var list = episodesOf(card, season, episode);
        if (!list.length) return;
        var last = list[list.length - 1], count = (card.seasons || []).filter(function (s) { return s.season_number == last[0]; })[0].episode_count;
        setSeen(card, list, true, function () {
            store(HIDDEN, keyOf(card));
            var next = nextEpisode(card);
            if (next.done) store(LAST, keyOf(card));
            else store(LAST, keyOf(card), { card: slim(card), season: next.season, episode: next.episode, count: next.season == last[0] ? count : undefined, at: Date.now() });
            Lampa.Noty.show('Позначено переглянутим: ' + plural(list.length, 'серія', 'серії', 'серій'));
            after();
        });
    }
    function choice(title, items, back) {
        Lampa.Select.show({
            title: title, items: items,
            onSelect: function (item) { Lampa.Controller.toggle('content'); item.run(); },
            onBack: back || function () { Lampa.Controller.toggle('content'); }
        });
    }
    function sure(title, yes, run) {
        choice(title, [{ title: 'Ні, нічого не змінювати', run: function () {} }, { title: yes, run: run }]);
    }
    function seenMenu(card, after) {
        var items = [], serial = isSerial(card), key = keyOf(card);
        if (serial) {
            var seasons = (card.seasons || []).filter(function (s) { return s.season_number > 0 && s.episode_count && !unreleased(card, s.season_number, 1); });
            items.push({ title: 'Я вже дивився до серії…', subtitle: 'Позначити все, що переглянуто деінде', run: function () {
                function pick(s) {
                    var list = [];
                    for (var e = s.episode_count; e >= 1; e--) if (!unreleased(card, s.season_number, e)) (function (e) {
                        list.push({ number: e, title: 'Серія ' + e, run: function () { seenUpTo(card, s.season_number, e, after); } });
                    })(e);
                    var name = 'Сезон ' + s.season_number + ': остання переглянута';
                    if (list.length <= LONG) return choice(name, list);
                    var parts = [];
                    // counted from the first episode, as on the page
                    for (var left = list.slice(), size = list.length % PART || PART; left.length; size = PART) (function (part) {
                        parts.push({ title: 'Серії ' + part[part.length - 1].number + '–' + part[0].number, run: function () { choice(name, part); } });
                    })(left.splice(0, size));
                    choice(name, parts);
                }
                if (seasons.length == 1) return pick(seasons[0]);
                choice('До якого сезону дійшов?', seasons.map(function (s) { return { title: 'Сезон ' + s.season_number, run: function () { pick(s); } }; }));
            } });
            items.push({ title: 'Увесь серіал переглянуто', run: function () { sure('Позначити всі серії переглянутими?', 'Так, переглянуто все', function () { seenUpTo(card, 0, 0, after); }); } });
        } else {
            var view = road(card), seen = view.percent >= WATCHED;
            items.push({ title: seen ? 'Позначити непереглянутим' : 'Позначити переглянутим', run: function () {
                setSeen(card, [[0, 0]], !seen, function () { if (!seen) forget(card); after(); });
            } });
        }
        if (continueList().some(function (row) { return keyOf(row.card) == key; })) items.push({ title: 'Прибрати з «Продовжити перегляд»', run: function () { forget(card); Lampa.Noty.show('Прибрано'); after(); } });
        items.push({ title: 'Скинути весь перегляд', subtitle: 'Ніби ще не вмикав', run: function () {
            sure('Скинути весь перегляд?', 'Так, почати з нуля', function () {
                setSeen(card, serial ? episodesOf(card) : [[0, 0]], false, function () { forget(card); Lampa.Noty.show('Перегляд скинуто'); after(); });
            });
        } });
        choice(titleOf(card), items);
    }

    /* Rows with check are shown only after locate(): the next episode may not be out, or there may be none */
    function continueList() {
        var all = stored(LAST), hidden = stored(HIDDEN), have = {}, list = [];
        Object.keys(all).map(function (k) { return all[k]; }).filter(function (row) { return row.card; }).sort(function (a, b) { return b.at - a.at; }).forEach(function (row) {
            var key = keyOf(row.card);
            have[key] = true;
            if (hidden[key]) return;
            var view = road(row.card, row.season, row.episode);
            if (view.percent < WATCHED) return list.push({ card: row.card, season: row.season, episode: row.episode, view: view, check: !!row.season && !view.percent });
            // finished: a series may go on with the next episode or season, one left long ago comes back through "Ви пропустили"
            if (row.season && Date.now() - row.at < 60 * 86400000) list.push({ card: row.card, check: true });
        });
        // started on another TV or in the standard interface: the episode is looked up by the positions, see locate()
        ['tv', 'anime', 'movie'].forEach(function (type) {
            (Lampa.Favorite.continues(type) || []).forEach(function (card) {
                var key = keyOf(card), view;
                if (have[key] || hidden[key] || (card.source && card.source != 'tmdb' && card.source != 'cub')) return;
                have[key] = true;
                if (isSerial(card)) return list.push({ card: card, check: true });
                view = road(card);
                if (view.percent < WATCHED) list.push({ card: card, view: view });
            });
        });
        return list.slice(0, 20);
    }

    /* Fills in the episode to go on with; ok(false) when there is nothing to watch yet */
    function locate(item, ok) {
        tmdb('tv/' + item.card.id, 'append_to_response=external_ids', function (full) {
            if (item.season) return ok(!unreleased(full, item.season, item.episode));
            var n = nextEpisode(full);
            if (n.done || n.soon) return ok(false);
            item.season = n.season;
            item.episode = n.episode;
            item.view = road(full, n.season, n.episode);
            ok(true);
        }, function () { ok(true); });
    }

    // ── Lampac transport ──
    function account(url) {
        [['account_email', 'account_email'], ['uid', 'lampac_unic_id'], ['nws_id', 'lampac_nws_id']].forEach(function (p) {
            var value = Lampa.Storage.get(p[1], '');
            if (value && url.indexOf(p[0] + '=') < 0) url = Lampa.Utils.addUrlComponent(url, p[0] + '=' + encodeURIComponent(value));
        });
        return url;
    }

    var env = {
        host: HOST,
        rchtype: function () { return (window.rch_nws && window.rch_nws[HOSTKEY] && window.rch_nws[HOSTKEY].type) || 'web'; },
        get: function (url, ok, fail) {
            var net = new Lampa.Reguest();
            net.timeout(30000);
            net['native'](url.indexOf(HOST) === 0 ? account(url) : url, ok, function () { fail('network'); }, false, { dataType: 'text' });
        },
        /* Some sources only answer the TV itself: the server sends it the requests over a socket that online.js knows how to serve */
        relay: function (json, run, fail) {
            var registry = window.rch_nws && window.rch_nws[HOSTKEY], over = false;
            if (!registry || !registry.Registry) return fail('relay');
            // a socket that never answers must not keep the search waiting
            var timer = setTimeout(function () { over = true; fail('relay'); }, 10000);
            function ready() { if (over) return; over = true; clearTimeout(timer); run(); }
            function connect() {
                var clients = window.nwsClient || (window.nwsClient = {});
                var client = clients[HOSTKEY];
                if (client && client.connectionId != null) return ready();
                if (client) { if (client.reconnect) client.reconnect(ready); return; }
                client = clients[HOSTKEY] = new window.NativeWsClient(json.nws, { autoReconnect: true });
                client.on('Connected', function () { registry.Registry(client, ready); });
                client.connect();
            }
            if (window.NativeWsClient) connect();
            else Lampa.Utils.putScriptAsync([HOST + '/js/nws-client-es5.js'], connect);
        }
    };
    var OFFLINE = 'Сервер відео не відповідає. Спробуйте трохи згодом';

    function finderFor(card) {
        return new window.TVSources.Finder(env, {
            id: card.id, imdb_id: card.imdb_id || (card.external_ids && card.external_ids.imdb_id), title: titleOf(card), original_title: originalOf(card),
            original_language: card.original_language, year: yearOf(card), serial: isSerial(card), anime: isAnime(card)
        });
    }

    /* Dubs of a title, found once and shared by the card and the player */
    var sessions = {};
    function session(card, season) {
        var key = keyOf(card) + '_' + (season || 0);
        var s = sessions[key];
        if (s && Date.now() - s.at < 20 * 60000) return s;
        for (var k in sessions) if (Date.now() - sessions[k].at >= 20 * 60000) delete sessions[k];
        s = sessions[key] = { at: Date.now(), options: [], done: false, listeners: [], finder: finderFor(card) };
        s.finder.voices(season || 0, function (options, done) {
            s.options = options;
            s.done = done;
            // sources answer one by one: the choice is made once, when the first Ukrainian dubs have had time to gather
            if (!s.timer && options.some(function (o) { return o.lang == 'ua'; })) s.timer = setTimeout(function () { s.settled = true; tell(); }, 2500);
            if (done) s.settled = true;
            if (done && !options.length) delete sessions[key];
            tell();
        });
        setTimeout(function () { s.settled = true; tell(); }, 6000);
        function tell() { s.listeners.slice().forEach(function (fn) { fn(); }); }
        return s;
    }
    function listen(s, fn) {
        s.listeners.push(fn);
        fn();
        return function () { var i = s.listeners.indexOf(fn); if (i >= 0) s.listeners.splice(i, 1); };
    }

    /* Favourite studios: theirs is the dub a new title starts with */
    function studioOf(option) { return option.lang + ':' + window.TVSources.norm(option.name.replace(/^(Дубльоване|Багатоголосе|Двоголосе|Одноголосе|Субтитри), /, '')); }
    function liked(option) { return !!stored(STUDIOS)[studioOf(option)]; }
    function hasLiked() { return Object.keys(stored(STUDIOS)).length > 0; }

    function choose(card, options) {
        var saved = stored(VOICE)[keyOf(card)], lang = options;
        if (saved) {
            var same = options.filter(function (o) { return o.key == saved.key; })[0];
            if (same) return same;
            lang = options.filter(function (o) { return o.lang == saved.lang; });
        }
        return lang.filter(liked)[0] || lang[0] || options[0];
    }

    /* The dub to show: stays the same once shown, only a Ukrainian one may replace a foreign one */
    function settled(card, s) {
        var best = s.options.length && choose(card, s.options), saved = stored(VOICE)[keyOf(card)];
        if (!best) return null;
        if (saved && best.key == saved.key) return best;
        var shown = s.pick && s.options.filter(function (o) { return o.key == s.pick; })[0];
        if (shown && (shown.lang == best.lang || best.lang != 'ua')) return shown;
        if (!s.settled) return null;
        s.pick = best.key;
        return best;
    }

    // ── playback ──
    var playing = null;

    /* like: the dub of the season before, kept when this season has it too */
    function play(card, season, episode, wanted, like, known) {
        var serial = isSerial(card);
        if (serial && !season) season = 1;
        if (serial && !episode) episode = 1;
        if (playing && playing.cancel) playing.cancel();

        // a dub changed in the player comes with the list it was chosen from
        var s = known || session(card, serial ? season : 0);
        var job = playing = { card: card, season: season, episode: episode, tried: [], failed: [], session: s };
        var controller = Lampa.Controller.enabled().name;
        var started = Date.now(), stop, timer, limit, over = false;

        function finish() { over = true; clearTimeout(timer); clearTimeout(limit); if (stop) stop(); Lampa.Loading.stop(); }
        job.cancel = function () { if (over) return; finish(); Lampa.Controller.toggle(controller); };
        Lampa.Loading.start(job.cancel, 'Шукаю відео');
        details(job);

        function check() {
            if (over) return;
            var same = like && s.options.filter(function (o) { return o.key == like.key; })[0];
            var option = wanted || same || settled(card, s) || choose(card, s.options);
            var saved = stored(VOICE)[keyOf(card)];
            // a Ukrainian or the remembered dub starts at once, anything else waits for the rest of the sources a little
            var good = option && (wanted || same || (saved ? option.key == saved.key : option.lang == 'ua' && (s.settled || liked(option) || !like && !hasLiked())));
            if (good || (option && (s.done || Date.now() - started > 6000))) { finish(); s.pick = option.key; launch(job, option); }
            else if (s.done) {
                finish();
                Lampa.Controller.toggle(controller);
                Lampa.Noty.show(s.finder.offline ? OFFLINE : 'Відео поки немає в жодному джерелі');
            }
        }
        timer = setTimeout(check, 6100);
        limit = setTimeout(function () {
            if (over) return;
            job.cancel();
            Lampa.Noty.show('Джерела відповідають надто довго. Спробуйте ще раз');
        }, 45000);
        stop = listen(s, check);
        if (over) stop();
    }

    /* A stream from the dub, or from the next one when no source of it has the episode: the same language first */
    function seek(job, option, episode, tried, failed, ok, fail) {
        job.session.finder.stream(option, episode, tried, function (stream) { ok(stream, option); }, function () {
            failed.push(option.key);
            var rest = job.session.options.filter(function (o) { return failed.indexOf(o.key) < 0; });
            var next = rest.filter(function (o) { return o.lang == option.lang; })[0] || rest[0];
            if (next && failed.length < 6) seek(job, next, episode, [], failed, ok, fail);
            else fail();
        });
    }

    function launch(job, option) {
        var controller = Lampa.Controller.enabled().name;
        // every start has its own mark: a late answer of the one before must not play
        var turn = job.turn = {}, limit = setTimeout(nothing, 45000);
        function off() { return job.turn != turn; }
        function nothing() {
            if (off()) return;
            job.turn = null;
            clearTimeout(limit);
            Lampa.Loading.stop();
            Lampa.Controller.toggle(controller);
            Lampa.Noty.show('Жодне джерело не віддало відео');
        }
        job.cancel = function () { if (off()) return; job.turn = null; clearTimeout(limit); Lampa.Loading.stop(); Lampa.Controller.toggle(controller); };
        Lampa.Loading.start(job.cancel, 'Вмикаю відео');
        seek(job, option, job.episode, job.tried, job.failed, function (stream, found) {
            if (off()) return;
            if (found != option) job.tried = [];
            job.option = found;
            job.source = stream.source.key;
            intro(job.card, job.season, job.episode, function (marks) {
                if (off()) return;
                job.turn = null;
                clearTimeout(limit);
                Lampa.Loading.stop();
                run(job, marked(stream, marks));
            });
        }, nothing);
    }

    /* Lampa turns the whole playlist into text, and the cast would be in it once per episode */
    function light(card) {
        var copy = {};
        for (var f in card) if (['credits', 'videos', 'seasons', 'recommendations'].indexOf(f) < 0) copy[f] = card[f];
        return copy;
    }

    function element(job, episode, stream) {
        var card = job.card, serial = isSerial(card), view = road(card, job.season, episode);
        var item = {
            title: serial ? 'Серія ' + episode : titleOf(card),
            card: light(card), season: serial ? job.season : undefined, episode: serial ? episode : undefined,
            timeline: view, voice_name: job.option.name, isonline: true
        };
        return stream ? fill(item, stream) : item;
    }

    function fill(item, stream) {
        ['url', 'url_reserve', 'subtitles', 'segments', 'headers', 'hls_manifest_timeout'].forEach(function (f) { if (stream[f]) item[f] = stream[f]; });
        if (Object.keys(stream.quality).length) {
            item.quality = stream.quality;
            for (var q in stream.quality) if (parseInt(q, 10) == Lampa.Storage.field('video_quality_default')) item.url = stream.quality[q];
        }
        return item;
    }

    /* The dubs to choose from in the player. Every episode needs its own list, Lampa reads it when the episode starts */
    function dubs(job, item) {
        if (job.session.options.length < 2) return item;
        var now = job.option;
        item.voiceovers = job.session.options.filter(function (o, i, a) {
            return o.key == now.key || a.slice(0, i).filter(function (p) { return p.lang == o.lang; }).length < 8;
        }).map(function (o) {
            return {
                language: LANG[o.lang], label: o.name, selected: o.key == now.key, enabled: o.key == now.key,
                onSelect: function () {
                    if (o.key == now.key) return;
                    store(VOICE, keyOf(job.card), { key: o.key, lang: o.lang, name: o.name });
                    job.switching = true;
                    closePlayer();
                    setTimeout(function () { play(job.card, job.season, job.episode, o, null, job.session); }, 50);
                }
            };
        });
        return item;
    }

    function run(job, stream) {
        var card = job.card, serial = isSerial(card);
        var first = origin(dubs(job, element(job, job.episode, stream)), job), playlist = [first];

        if (serial) {
            var list = (stream.items || []).map(function (i) { return i.episode || i.e; }).filter(function (e, i, a) { return e && a.indexOf(e) == i; });
            list.sort(function (a, b) { return a - b; });
            var now = list.indexOf(job.episode);
            // this dub may be behind the series: the episodes after it are looked for in the other dubs
            if (now >= 0) for (var e = list[list.length - 1] + 1, out = released(job.full, job.season); e <= out; e++) list.push(e);
            job.count = Math.max.apply(null, list.concat([job.count || 0]));
            if (now >= 0) playlist = list.slice(Math.max(0, now - 20), now + 60).map(function (number) {
                // a copy: Lampa serializes the item with its playlist, so it must not contain itself
                return number == job.episode ? origin(dubs(job, element(job, number, stream)), job) : cell(job, number);
            });
        }
        if (playlist.length > 1) first.playlist = playlist;

        playing = job;
        remember(job);
        Lampa.Favorite.add('history', slim(card), 100);
        Lampa.Player.play(first);
        Lampa.Player.playlist(playlist);
        if (stream.subtitles_call) load(account(stream.subtitles_call), function (subs) { Lampa.Player.subtitles(subs); });
    }

    /* Where the stream of an episode came from: names only, Lampa turns the playlist into text */
    function origin(item, job) { item.tv_option = job.option.key; item.tv_source = job.source; return item; }

    /* An episode of the playlist; its stream is looked for when its turn comes */
    function cell(job, number) {
        var item = element(job, number);
        item.url = function (call) {
            // another episode may be chosen meanwhile, then this answer is late
            var wait = job.wait = {}, timer = setTimeout(absent, 40000);
            function current() { return playing == job && job.wait == wait && Lampa.Player.opened(); }
            function absent() {
                clearTimeout(timer);
                // listed by the source but not out yet: without a video the player would stay open and black
                if (!current()) return;
                job.wait = null;
                var view = Lampa.Player.playdata().timeline;
                Lampa.Noty.show('Серія ' + number + ' поки недоступна');
                closePlayer();
                // chosen by hand in the middle of an episode: back to that episode
                if (view && view.percent < WATCHED) setTimeout(function () { if (playing == job) launch(job, job.option); }, 50);
            }
            seek(job, job.option, number, [], [], function (stream, option) {
                intro(job.card, job.season, number, function (marks) {
                    if (!current()) return;
                    clearTimeout(timer);
                    job.wait = null;
                    if (option != job.option) Lampa.Noty.show('Серія ' + number + ', озвучення: ' + option.name);
                    job.option = option;
                    job.source = stream.source.key;
                    job.episode = number;
                    job.tried = [];
                    job.failed = [];
                    origin(item, job);
                    fill(item, marked(stream, marks));
                    item.voice_name = option.name;
                    dubs(job, item);
                    remember(job);
                    call();
                });
            }, absent);
        };
        return item;
    }

    function remember(job) {
        store(HIDDEN, keyOf(job.card));
        store(LAST, keyOf(job.card), { card: slim(job.card), season: job.season, episode: job.episode, count: job.count, at: Date.now() });
    }

    // ── what comes after ──
    /* Release dates, seasons and the other films of the series; playback does not wait for them */
    function details(job) {
        var serial = isSerial(job.card);
        tmdb((serial ? 'tv/' : 'movie/') + job.card.id, 'append_to_response=external_ids', function (full) {
            job.full = full;
            if (serial || !full.belongs_to_collection) return job.relabel && job.relabel();
            tmdb('collection/' + full.belongs_to_collection.id, '', function (json) {
                if (!full.release_date) return;
                job.sequel = (json.parts || []).filter(function (c) { return !c.adult && c.id != full.id && c.release_date && c.release_date > full.release_date; })
                    .sort(function (a, b) { return a.release_date < b.release_date ? -1 : 1; })[0];
            });
        });
    }

    function auto() { return !!Lampa.Storage.field('playlist_next'); }

    /* {head, title, picture, run, auto}; without run it only tells when the next one comes out */
    function ahead(job) {
        var card = job.card, full = job.full, season = job.season, picture = image(card.backdrop_path, 'w500');
        if (!isSerial(card)) {
            var film = job.sequel;
            if (film && premiere(film)) return { head: premiere(film), title: titleOf(film), picture: image(film.backdrop_path || film.poster_path, 'w500') };
            return film ? { head: 'Продовження', title: titleOf(film), picture: image(film.backdrop_path || film.poster_path, 'w500'), run: function () { closePlayer(); setTimeout(function () { play(film); }, 50); } } : null;
        }
        if (Lampa.PlayerPlaylist.canNext()) {
            var later = Lampa.PlayerPlaylist.get().filter(function (i) { return i.episode > job.episode; })[0];
            return { head: 'Далі', title: 'Серія ' + (later ? later.episode : job.episode + 1), picture: picture, auto: true, run: function () { Lampa.PlayerPlaylist.next(); } };
        }
        var seasons = ((full || {}).seasons || []).filter(function (s) { return s.season_number >= season && s.season_number > 0 && s.episode_count; });
        var here = seasons.filter(function (s) { return s.season_number == season; })[0], after = seasons.filter(function (s) { return s.season_number > season; })[0];
        if (!here) return null;
        if (job.episode < here.episode_count) return unreleased(full, season, job.episode + 1) ? { head: 'Далі буде', title: comes(full, season, job.episode + 1), picture: picture } :
            // the list of released episodes came after the playlist was made
            { head: 'Далі', title: 'Серія ' + (job.episode + 1), picture: picture, auto: true, run: function () { closePlayer(); setTimeout(function () { play(card, season, job.episode + 1, null, job.option); }, 50); } };
        if (!after) return null;
        if (unreleased(full, after.season_number, 1)) return { head: 'Далі буде', title: comes(full, after.season_number, 1), picture: picture };
        return { head: 'Далі', title: 'Сезон ' + after.season_number, picture: picture, auto: true, season: true, run: function () { closePlayer(); setTimeout(function () { play(card, after.season_number, 1, null, job.option); }, 50); } };
    }

    function closePlayer() {
        Lampa.Player.close();
        // with the playback info open the first call closes only that window
        if (Lampa.Player.opened()) Lampa.Player.close();
    }

    /* Lampa only knows how to go to the next episode of the playlist: after the last one its player would stay open and black */
    function finish(asked) {
        var after = playing && (asked || auto()) && ahead(playing);
        if (after && after.auto) after.run(); else closePlayer();
    }

    /* The page under the player learns what was watched: with the rating window on top Lampa does not start it again */
    function watchedNow() {
        var on = Lampa.Activity.active(), page = on && on.activity && on.activity.component;
        if (Lampa.Player.opened() || !(page instanceof Screen) || !page.refresh) return;
        page.refresh();
        if (Lampa.Controller.enabled().name == 'content' && !(page.last && document.body.contains(page.last))) page.top();
    }
    function followPlayer() {
        dressPlayer();
        nextCard();
        var ticking = null, over = null, spare = null;
        Lampa.Player.listener.follow('start', function (data) { over = null; spare = data.url_reserve ? data : null; });
        Lampa.PlayerVideo.listener.follow('timeupdate', function (e) {
            ticking = Lampa.Player.playdata();
            if (over && e.duration - e.current > 2) over = null;   // rewound
        });
        Lampa.PlayerVideo.listener.follow('ended', function () {
            var item = Lampa.Player.playdata();
            // Lampa hears this first and may have started the next episode already: that one has not ticked yet
            if (!item || !item.isonline || item != ticking) return;
            if (playing && playing.wait) return;      // the next episode is being looked up
            // it does not go on while a menu is open, so the end waits for the menu
            if (Lampa.Select.opened()) { over = item; return; }
            if (auto() && Lampa.PlayerPlaylist.canNext()) return;
            finish();
        });
        Lampa.Select.listener.follow('hide', function () {
            if (over) setTimeout(function () { if (over && over == Lampa.Player.playdata() && !Lampa.Select.opened()) { over = null; finish(); } }, 100);
        });
        // the credits button asks for the next episode even after the last one
        var next = Lampa.PlayerPlaylist.next;
        Lampa.PlayerPlaylist.next = function () {
            var item = Lampa.Player.playdata();
            if (Lampa.PlayerPlaylist.canNext() || !item || !item.isonline) next(); else finish(true);
        };
        Lampa.PlayerPlaylist.listener.follow('select', function (e) {
            over = null;      // the choice was made in the menu that was open at the end
            // an episode without a stream yet is remembered when it gets one, see cell()
            if (!playing || !e.item || !e.item.isonline || !e.item.episode || typeof e.item.url == 'function') return;
            playing.wait = null;
            playing.episode = e.item.episode;
            playing.option = playing.session.options.filter(function (o) { return o.key == e.item.tv_option; })[0] || playing.option;
            playing.source = e.item.tv_source || playing.source;
            playing.tried = [];
            playing.failed = [];
            remember(playing);
        });
        // a broken stream: the next source with the same dub, then the next dub
        Lampa.PlayerVideo.listener.follow('error', function (e) {
            var job = playing, data = Lampa.Player.playdata();
            if (!e.fatal || !job || !job.source || job.retrying || !Lampa.Player.opened()) return;
            // Lampa has just switched to the spare address of the same source
            if (spare && spare == data && !data.url_reserve) { spare = null; return; }
            job.retrying = true;
            job.tried.push(job.source);
            window.TVSources.broken[job.source] = true;
            Lampa.Noty.show('Джерело не відповідає, вмикаю наступне');
            setTimeout(function () {
                if (playing != job || !Lampa.Player.opened()) { job.retrying = false; return; }
                closePlayer();
                setTimeout(function () { job.retrying = false; launch(job, job.option); }, 50);
            }, 400);
        });
    }

    /* The last seconds: what comes next and when it starts. OK goes there at once, Back hides it */
    function nextCard() {
        var root = Lampa.Player.render(), LEFT = 20, shown = null, plan = null, closed = null;
        var card = $('<div class="tv-next selector hide"><div class="tv-next__img"></div><div class="tv-next__text"><div class="tv-next__head"></div><b></b><div class="tv-next__note"></div></div></div>').appendTo(root);
        function hide() {
            if (!shown) return;
            shown = plan = null;
            card.addClass('hide').removeClass('focus');
            root.removeClass('tv-player--next');
            if (Lampa.Controller.enabled().name == 'tv_next') Lampa.Controller.toggle('player');
        }
        function toPlayer() { Lampa.Controller.toggle('player'); }
        card.on('hover:enter', function () { var run = plan && plan.run; if (run) { closed = shown; hide(); run(); } });
        Lampa.Controller.add('tv_next', {
            toggle: function () { Lampa.Controller.collectionSet(root); Lampa.Controller.collectionFocus(card[0], root); },
            up: function () { Lampa.PlayerPanel.toggle(); }, down: function () { Lampa.PlayerPanel.toggle(); }, left: toPlayer, right: toPlayer,
            playpause: function () { Lampa.PlayerVideo.playpause(); }, play: function () { Lampa.PlayerVideo.play(); }, pause: function () { Lampa.PlayerVideo.pause(); },
            gone: function () { card.removeClass('focus'); },
            back: function () { closed = shown; hide(); }
        });
        Lampa.PlayerVideo.listener.follow('timeupdate', function (e) {
            var item = Lampa.Player.playdata(), left = e.duration - e.current;
            if (!playing || !item || !item.isonline || !(e.duration > 60) || left > LEFT || closed == item) return hide();
            if (shown != item) {
                hide();
                plan = ahead(playing);
                if (!plan) return;
                shown = item;
                card.toggleClass('tv-next--info', !plan.run).find('.tv-next__img').css('background-image', plan.picture ? 'url("' + plan.picture + '")' : '');
                card.find('.tv-next__head').text(plan.head);
                card.find('b').text(plan.title);
                card.removeClass('hide');
                root.toggleClass('tv-player--next', !!plan.run);
                if (plan.run && ['player', 'player_skip'].indexOf(Lampa.Controller.enabled().name) >= 0) Lampa.Controller.toggle('tv_next');
            }
            card.find('.tv-next__note').text(!plan.run ? '' : plan.auto && auto() ? 'Почнеться через ' + Math.max(1, Math.ceil(left)) + ' с' : 'OK, щоб увімкнути');
        });
        Lampa.Player.listener.follow('start', function () { closed = null; hide(); label(); });
        Lampa.Player.listener.follow('destroy', hide);
        Lampa.Player.listener.follow('destroy', function () { setTimeout(watchedNow, 400); });
        Lampa.PlayerPlaylist.listener.follow('set', label);
        // Lampa's button over the credits always says "next episode"
        function label() {
            var job = playing, text = 'Наступна серія';
            if (job) job.relabel = label;
            if (job && !Lampa.PlayerPlaylist.canNext()) { var after = ahead(job); text = after && after.season ? 'Наступний сезон' : after && after.auto ? 'Наступна серія' : 'Завершити перегляд'; }
            Lampa.Lang.add({ player_segments_next: { uk: text, ru: text, en: text } });
        }
    }

    // ── player ──
    /* Lampa's own player does the work (seeking, subtitles, resume); here it gets our look and a two-row remote:
     * the timeline with the play button, and the buttons under it */
    function dressPlayer() {
        var root = Lampa.Player.render(), panel = Lampa.PlayerPanel.render(), info = Lampa.PlayerInfo.render();
        var body = panel.find('.player-panel__body'), row = 0, pill = null, iptv = false;
        function part(name) { return panel.find('.player-panel__' + name); }
        var seek = $('<div class="tv-seek"></div>').append(part('playpause'), part('timenow'), part('timeline'), part('timeend'));
        var pills = $('<div class="tv-pills"></div>').append(part('playlist'), part('tracks'), part('subs'), part('quality'), part('flow'), part('playinfo'), part('settings'), part('next'));
        body.append(seek, pills);
        var head = $('<div class="tv-playing"><h1></h1><div></div></div>').prependTo(info.find('.player-info__body'));
        root.addClass('tv-player');

        function visible() { return pills.children('.selector').not('.hide').toArray(); }
        function draw() {
            var list = visible();
            if (!list.length) row = 0;
            Lampa.Controller.collectionSet(panel);
            Lampa.Controller.collectionFocus(row ? (list.indexOf(pill) >= 0 ? pill : list[0]) : part('playpause')[0], panel);
        }
        function side(step) {
            if (!row) return Lampa.PlayerVideo.rewind(step > 0);
            var list = visible(), next = list[list.indexOf(panel.find('.focus')[0]) + step];
            if (next) { pill = next; draw(); }
        }
        function remote() {
            Lampa.Controller.add('player_panel', {
                toggle: draw,
                left: function () { side(-1); },
                right: function () { side(1); },
                up: function () {
                    if (row) { row = 0; return draw(); }
                    if (root.hasClass('tv-player--next')) return Lampa.Controller.toggle('tv_next');
                    var skip = root.find('.player-skip').not('.hide,.player-skip--preview');
                    Lampa.Controller.toggle(skip.length ? 'player_skip' : 'player');
                },
                down: function () { if (!row) { row = 1; draw(); } },
                gone: function () { pill = row ? panel.find('.tv-pills .focus')[0] || pill : pill; panel.find('.selector').removeClass('focus'); },
                back: function () { Lampa.PlayerPanel.toPlayer(); }
            });
        }
        Lampa.Player.listener.follow('start', function (data) {
            var name = data.card && titleOf(data.card) || data.title || '';
            iptv = !!data.iptv;
            pill = null;
            head.find('h1').text($('<div>' + name + '</div>').text());
            head.children('div').text(data.season && data.episode ? 'Сезон ' + data.season + ', серія ' + data.episode : '');
            root.toggleClass('tv-player--torrent', !!data.torrent_hash);
        });
        Lampa.PlayerPlaylist.listener.follow('set', function (e) { part('playlist').toggleClass('hide', e.playlist.length < 2); });
        Lampa.Player.listener.follow('destroy', function () { part('playlist').addClass('hide'); part('next').addClass('hide'); });
        // a button by default, not a silent jump; the player settings can still change it
        if (!Lampa.Storage.get('player_segments_skip', '')) Lampa.Storage.set('player_segments_skip', 'user');
        // the Skip Intro plugin does the same with a button of its own, two would show up
        if (!Lampa.Storage.get('tv_skip_ours', '')) { Lampa.Storage.set('tv_skip_ours', '1'); Lampa.Storage.set('skip_intro_enabled', false); }
        Lampa.Lang.add({
            player_segments_skip_now: { uk: 'Пропустити заставку', ru: 'Пропустити заставку' }, player_segments_skip_in: { uk: 'Заставка через', ru: 'Заставка через' },
            player_playlist: { uk: 'Серії', ru: 'Серії', en: 'Серії' }, player_segments_next_in: { uk: 'Титри через', ru: 'Титри через' }
        });
        // Lampa registers its own remote whenever the player starts, ours goes over it
        Lampa.Controller.listener.follow('toggle', function (e) { if (e.name == 'player') { row = 0; if (!iptv) remote(); } });
    }

    // ── screens ──
    function badge() { return '<b class="tv-badge' + (unread ? '' : ' hide') + '">' + Math.min(unread, 99) + '</b>'; }
    function menu(active) {
        function icon(id, name) {
            return '<div class="tv-nav__icon selector' + (active == id ? ' active' : '') + '" data-go="' + id + '" aria-label="' + name + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">' + ICON[id] + '</svg>' + (id == 'notices' ? badge() : '') + '</div>';
        }
        return '<div class="tv-nav tv-line" data-nav="1"><div class="tv-nav__list">' + SECTIONS.map(function (s) {
            return '<div class="tv-nav__item selector' + (active == s.id ? ' active' : '') + '" data-go="' + s.id + '">' + s.title + '</div>';
        }).join('') + '</div><div class="tv-nav__icons">' + icon('search', 'Пошук') + icon('list', 'Мій список') + icon('calendar', 'Розклад') + icon('notices', 'Сповіщення') + icon('settings', 'Керування') + '</div>' +
            (profile() ? '<div class="tv-nav__me selector" data-go="profile" aria-label="Профіль"' + cover(Lampa.Account.Profile.icon()) + '></div>' : '') + '</div>';
    }

    function go(id) {
        if (id == 'settings') return Lampa.Controller.toggle('settings');
        if (id == 'profile') return Lampa.Activity.push({ component: 'tv_owner', url: '', title: 'Профіль', page: 1 });
        var now = Lampa.Activity.active();
        var target = id == 'home' ? { component: 'main' } : CHIPS[id] ? { component: 'tv_section', section: id } : { component: 'tv_' + id };
        if (now && now.component == target.component && now.section == target.section) return now.activity.component.top();
        var name = id;
        SECTIONS.forEach(function (s) { if (s.id == id) name = s.title; });
        target.url = '';
        target.title = name;
        target.page = 1;
        // sections replace each other, so Back always leads home and not through every visited one
        if (id == 'home') {
            while (Lampa.Activity.all().length > 2) Lampa.Activity.all().splice(1, 1)[0].activity.destroy();
            if (Lampa.Activity.all().length > 1) return Lampa.Activity.backward();
            return Lampa.Activity.replace(target);
        }
        if (Lampa.Activity.all().length > 1) Lampa.Activity.replace(target, true);
        else Lampa.Activity.push(target);
    }

    function openCard(card) {
        Lampa.Activity.push({ component: 'tv_title', url: '', title: titleOf(card), card: slim(card), page: 1 });
    }

    /* A screen is a column of lines (.tv-line) with .selector items; focus is kept per line.
     * .tv-weak lines are passed over on the way down: they are reached from the line below. */
    function Screen(active) {
        this.html = $('<div class="tv"></div>');
        this.html.append('<div class="tv-bg"></div><div class="tv-view"><div class="tv-body"></div></div>' + menu(active));
        this.body = this.html.find('.tv-body');
        this.last = null;
        this.bind(this.html.find('.tv-nav'));
    }

    Screen.prototype = {
        bind: function (root) {
            var self = this;
            root.find('.selector').add(root.filter('.selector')).each(function () {
                if (this.tv_bound) return;
                this.tv_bound = true;
                $(this).on('hover:focus', function () { self.focused(this); }).on('hover:enter', function () {
                    var id = this.getAttribute('data-go');
                    if (id) go(id); else if (this.tv_enter) this.tv_enter();
                }).on('hover:long', function () { if (this.tv_long) this.tv_long(); });
            });
            return root;
        },
        render: function (js) { return js ? this.html[0] : this.html; },
        lines: function () {
            return Array.prototype.filter.call(this.html[0].querySelectorAll('.tv-line'), function (line) {
                return line.offsetParent !== null && line.querySelector('.selector');
            }).sort(function (a, b) { return (b.hasAttribute('data-nav') ? 1 : 0) - (a.hasAttribute('data-nav') ? 1 : 0); });
        },
        items: function (line) { return Array.prototype.slice.call(line.querySelectorAll('.selector')); },
        focus: function (elem) {
            if (!elem) return;
            Lampa.Controller.collectionSet(this.html);
            Lampa.Controller.collectionFocus(elem, this.html);
        },
        focused: function (elem) {
            var line = $(elem).closest('.tv-line')[0];
            this.last = elem;
            if (!line) return;
            line.tv_last = elem;
            if (!line.hasAttribute('data-nav')) this.reveal(line, elem);
            if (this.onFocus) this.onFocus(elem, line);
        },
        reveal: function (line, elem) { this.slide(line, elem); this.scroll(line); },
        slide: function (line, elem) {
            var track = line.querySelector('.tv-track');
            if (track) {
                var room = line.clientWidth, pad = parseFloat(getComputedStyle(line).paddingLeft) || 0;
                var max = Math.max(0, track.scrollWidth - (room - pad * 2));
                var x = Math.min(max, Math.max(0, elem.offsetLeft - pad * 0.2 - (room - pad * 2 - elem.offsetWidth) * 0.12));
                if (elem.offsetLeft + elem.offsetWidth <= room - pad * 2 - elem.offsetWidth * 0.2) x = 0;
                track.style.transform = 'translate3d(' + -Math.round(x) + 'px,0,0)';
            }
        },
        /* default: the page goes up only as far as the focused line needs */
        scroll: function (line) {
            var view = line.closest('.tv-view') || this.html.find('.tv-view')[0], body = line.closest('.tv-body') || this.body[0];
            var top = 0, node = line;
            while (node && node != body) { top += node.offsetTop; node = node.offsetParent; }
            var y = Math.max(0, top + line.offsetHeight + vw(50) - view.clientHeight);
            body.style.transform = 'translate3d(0,' + -Math.round(y) + 'px,0)';
            this.html.toggleClass('tv--scrolled', y > vw(60));
        },
        move: function (side) {
            var lines = this.lines(), line = this.last && $(this.last).closest('.tv-line')[0], at = lines.indexOf(line);
            if (at < 0) return this.top(true);
            var items = this.items(line), index = items.indexOf(this.last);
            if (side == 'left' || side == 'right') {
                var near = items[index + (side == 'left' ? -1 : 1)];
                if (near) return this.focus(near);
                if (this.edge) this.edge(side, line);
                return;
            }
            var next = at + (side == 'up' ? -1 : 1);
            if (side == 'down' && lines[next] && lines[next].classList.contains('tv-weak') && lines[next + 1]) next++;
            if (!lines[next]) { if (side == 'down' && this.end) this.end(); return; }
            var to = this.items(lines[next]), target = lines[next].tv_last;
            if (lines[next].hasAttribute('data-nav')) target = lines[next].querySelector('.active') || target;
            else if (lines[next].hasAttribute('data-grid') && line.hasAttribute('data-grid')) target = to[Math.min(index, to.length - 1)];
            if (to.indexOf(target) < 0) target = lines[next].querySelector('.active.selector') || to[0];
            this.focus(target);
            if (side == 'down' && next >= lines.length - 2 && this.end) this.end();
        },
        /* asked: a key was pressed or the page has nothing to wait for, so the navigation will do */
        top: function (asked) {
            var lines = this.lines();
            // nothing but the navigation yet: the focus waits for the content
            if (lines[1]) this.focus(this.items(lines[1])[0]);
            else if (asked || this.settled) this.focus(this.html.find('.tv-nav .active')[0] || this.html.find('.tv-nav .selector')[0]);
        },
        /* The page could not be loaded: says so and offers to try again */
        trouble: function (retry) {
            var self = this, box = $('<div class="tv-row tv-trouble"><div class="tv-row__title">Не вдалося завантажити. Перевірте інтернет</div><div class="tv-line"><div class="tv-btn selector">Спробувати ще</div></div></div>');
            if (this.dead) return;
            this.body.find('.tv-trouble').remove();
            box.find('.tv-btn')[0].tv_enter = function () { box.remove(); self.last = null; retry(); };
            this.body.append(this.bind(box));
            if (Lampa.Activity.own(this) && Lampa.Controller.enabled().name == 'content' && (!this.last || !document.body.contains(this.last))) this.top();
        },
        home: function () {
            var line = this.last && $(this.last).closest('.tv-line')[0], lines = this.lines();
            return !line || lines.indexOf(line) <= 1;
        },
        start: function () {
            var self = this;
            $('body').addClass('tv-on');
            if (this.refresh) this.refresh();
            relabel();   // the bookmark may have changed on another screen
            this.controls = {
                invisible: true,
                toggle: function () {
                    Lampa.Controller.collectionSet(self.html);
                    if (self.last && document.body.contains(self.last)) self.focus(self.last); else self.top();
                },
                left: function () { self.move('left'); },
                right: function () { self.move('right'); },
                up: function () { self.move('up'); },
                down: function () { self.move('down'); },
                back: function () { self.back(); }
            };
            this.control();
        },
        control: function () {
            Lampa.Controller.add('content', this.controls);
            Lampa.Controller.toggle('content');
        },
        back: function () { Lampa.Activity.backward(); },
        pause: function () {},
        stop: function () {},
        destroy: function () { this.dead = true; if (this.clean) this.clean(); this.html.remove(); }
    };

    function vw(px) { return px * window.innerWidth / 1920; }

    function extend(setup, methods) {
        function Component(object) { setup.call(this, object); }
        Component.prototype = Object.create(Screen.prototype);
        for (var name in methods) Component.prototype[name] = methods[name];
        return Component;
    }

    function cardMenu(card, extra, after, first) {
        var items = (first || []).concat([
            { title: isSerial(card) ? (follows(card) ? 'Не слідкувати' : 'Слідкувати') : follows(card) ? 'Прибрати із закладок' : 'У закладки', where: 'book' },
            { title: 'Переглянуто…', menu: true }
        ]).concat(extra || []);
        Lampa.Select.show({
            title: titleOf(card), items: items,
            onSelect: function (item) {
                if (item.menu) {
                    Lampa.Controller.toggle('content');
                    if (!isSerial(card)) return seenMenu(card, after || function () {});
                    return tmdb('tv/' + card.id, 'append_to_response=external_ids', function (full) { seenMenu(full, after || function () {}); }, silent);
                }
                if (item.where == 'book') follow(card); else if (item.where) Lampa.Favorite.toggle(item.where, slim(card)); else item.run();
                Lampa.Controller.toggle('content');
                if (after) after();
            },
            onBack: function () { Lampa.Controller.toggle('content'); }
        });
    }

    /* A series is ongoing while an episode is still ahead; two weeks, so that a skipped week does not count as the end */
    function ongoing() {
        function day(n) { return new Date(Date.now() + n * 86400000).toISOString().slice(0, 10); }
        return 'air_date.gte=' + day(1) + '&air_date.lte=' + day(15);
    }
    /* One list for all anime cards, asked once a day, instead of a request per card */
    var airing = null;
    function label(elem) {
        var card = elem.tv_card, e = $(elem), on = follows(card), mark = e.children('.tv-card__mark');
        e.toggleClass('tv-card--airing', !!(airing && airing[card.id] && isSerial(card) && isAnime(card)));
        if (on && !mark.length) e.append('<div class="tv-card__mark">' + (isSerial(card) ? ICON.bell : ICON.mark) + '</div>');
        else if (!on) mark.remove();
    }
    function relabel() { $('.tv-card').each(function () { if (this.tv_card) label(this); }); }
    function loadAiring() {
        var found = {};
        (function next(page) {
            tmdb('discover/tv', 'sort_by=popularity.desc&with_genres=16&with_original_language=ja&' + ongoing() + '&page=' + page, function (json) {
                (json.results || []).forEach(function (c) { found[c.id] = true; });
                airing = found;
                relabel();
                if (page < Math.min(json.total_pages || 1, 10)) next(page + 1);
            });
        })(1);
        setTimeout(loadAiring, 86400000);
    }

    function attach(elem, card, options) {
        options = options || {};
        elem = elem[0];
        elem.tv_card = card;
        label(elem);
        elem.tv_enter = options.enter || function () { openCard(card); };
        elem.tv_play = options.play || function () {
            if (!isSerial(card)) return play(card);
            tmdb('tv/' + card.id, 'append_to_response=external_ids', function (full) {
                var n = nextEpisode(full);
                if (n.soon) Lampa.Noty.show(comes(full, n.season, n.episode)); else play(full, n.season, n.episode);
            }, silent);
        };
        elem.tv_long = function () { cardMenu(card, options.extra, options.after, options.first); };
    }

    function wide(card, note, percent) {
        var picture = image(card.backdrop_path, 'w780') || image(card.poster_path, 'w500');
        return $('<div class="tv-card tv-card--wide selector"' + cover(picture) + '><div class="tv-card__shade"></div><div class="tv-card__text' + (percent ? ' tv-card__text--bar' : '') + '"><div class="tv-card__name">' + esc(titleOf(card)) + '</div>' +
            (note ? '<div class="tv-card__note">' + esc(note) + '</div>' : '') + '</div>' + (percent ? bar(percent) : '') + '</div>');
    }
    function poster(card) {
        return $('<div class="tv-card tv-card--poster selector"' + cover(image(card.poster_path, 'w500')) + '><div class="tv-card__shade"></div><div class="tv-card__text"><div class="tv-card__name">' + esc(titleOf(card)) + '</div><div class="tv-card__note">' +
            esc([yearOf(card) || '', rateOf(card) ? '★ ' + rateOf(card) : ''].filter(Boolean).join(', ')) + '</div></div></div>');
    }
    function bar(percent) { return '<div class="tv-bar"><div style="width:' + Math.min(100, percent) + '%"></div></div>'; }

    function row(title, id) {
        return $('<div class="tv-row" data-id="' + id + '"><div class="tv-row__title">' + title + '</div><div class="tv-line"><div class="tv-track"></div></div></div>');
    }

    /* Mikai knows titles by its own ids; TMDB is needed for pictures, episodes and sources */
    function matchAnime(names, year, ok) {
        names = names.filter(Boolean).map(function (n) { return n.replace(/[\s\-–,.:(]*(\d+\s*(сезон|season)|(сезон|season|s)[\s-]*\d+)\)?\s*$/i, '').trim(); });
        var key = 'a_' + window.TVSources.norm(names[0]), saved = Lampa.Storage.cache('tv_anime', 600, {});
        if (saved[key]) return ok(saved[key].id ? saved[key] : null);
        function attempt(i) {
            if (i >= names.length) { saved = Lampa.Storage.cache('tv_anime', 600, {}); saved[key] = { none: 1 }; Lampa.Storage.set('tv_anime', saved); return ok(null); }
            tmdb('search/multi', 'query=' + encodeURIComponent(names[i]), function (json) {
                var list = (json.results || []).filter(function (r) { return (r.media_type == 'tv' || r.media_type == 'movie') && genreIds(r).indexOf(16) >= 0; });
                var found = list.filter(function (r) { return year && yearOf(r) == year; })[0] || list[0];
                if (!found) return attempt(i + 1);
                saved = Lampa.Storage.cache('tv_anime', 600, {});
                saved[key] = slim(found);
                Lampa.Storage.set('tv_anime', saved);
                ok(saved[key]);
            }, function () { ok(null); });
        }
        attempt(0);
    }

    // ── following ──
    /* Following a series is Lampa's own bookmark: it is kept per account profile, synced, and CUB sends notices by it */
    /* With the account sync on, Lampa changes the bookmark only after the server answers; until then the choice is kept here */
    var chosen = {};
    function follows(card) {
        var saved = !!Lampa.Favorite.check(slim(card)).book, mine = chosen[keyOf(card)];
        if (mine && (mine.on == saved || Date.now() - mine.at > 15000)) mine = chosen[keyOf(card)] = null;
        return mine ? mine.on : saved;
    }
    function follow(card) {
        var on = !follows(card);
        chosen[keyOf(card)] = { on: on, at: Date.now() };
        Lampa.Favorite[on ? 'add' : 'remove']('book', slim(card));
        relabel();
    }
    function markHtml(card) { return (follows(card) ? ICON.done : isSerial(card) ? ICON.bell : ICON.mark) + markText(card); }
    function markText(card) {
        if (isSerial(card)) return follows(card) ? 'Слідкую' : 'Слідкувати';
        return follows(card) ? 'У закладках' : 'У закладки';
    }

    var FRESH = 30 * 86400000;   // older episodes are a backlog, not something just missed

    function followed() {
        var last = stored(LAST), seen = {};
        return (Lampa.Favorite.get({ type: 'book' }) || []).concat(Object.keys(last).map(function (k) { return last[k].card; })).filter(function (card) {
            if (!card || !isSerial(card) || (card.source && card.source != 'tmdb' && card.source != 'cub') || seen[card.id]) return false;
            return (seen[card.id] = true);
        }).slice(0, 40);
    }

    /* For every followed series: what came out lately and is not watched, and what comes next */
    function news(ok) {
        var cards = followed(), out = [], left = cards.length;
        if (!left) return ok([]);
        function done() { if (!--left) ok(out.filter(Boolean).sort(function (a, b) { return b.at - a.at; })); }
        cards.forEach(function (card, i) {
            tmdb('tv/' + card.id, 'append_to_response=external_ids', function (full) {
                var now = full.next_episode_to_air || full.last_episode_to_air;
                if (!now || (!full.next_episode_to_air && Date.now() - new Date(now.air_date).getTime() > FRESH)) return done();
                var numbers = [now.season_number], before = full.last_episode_to_air;
                if (before && before.season_number != now.season_number) numbers.push(before.season_number);
                var item = out[i] = { card: full, missed: [], coming: [], at: 0 }, wait = numbers.length;
                numbers.forEach(function (number) {
                    function ready() { if (!--wait) { item.missed.sort(function (a, b) { return a.at - b.at; }); done(); } }
                    tmdb('tv/' + card.id + '/season/' + number, '', function (json) {
                        (json.episodes || []).forEach(function (ep) {
                            if (!ep.air_date) return;
                            var e = { season: number, episode: ep.episode_number, date: ep.air_date, at: new Date(ep.air_date).getTime() };
                            if (e.at > Date.now()) return item.coming.push(e);
                            if (Date.now() - e.at > FRESH || road(full, number, e.episode).percent >= WATCHED) return;
                            item.missed.push(e);
                            item.at = Math.max(item.at, e.at);
                        });
                        ready();
                    }, ready);
                });
            }, done);
        });
    }

    function missedText(list) {
        if (list.length == 1) return 'Серія ' + list[0].episode;
        if (list.length == 2) return 'Серії ' + list[0].episode + ' і ' + list[1].episode;
        return 'Серії ' + list[0].episode + '–' + list[list.length - 1].episode;
    }
    function ago(at) {
        var days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86400000);
        return days <= 0 ? 'сьогодні' : days == 1 ? 'учора' : plural(days, 'день', 'дні', 'днів') + ' тому';
    }
    /* Plays the first missed episode; whoever is further behind gets the card, so nothing is spoiled */
    function catchUp(item) {
        var next = nextEpisode(item.card), first = item.missed[0];
        if (next.season == first.season && next.episode == first.episode) play(item.card, first.season, first.episode);
        else openCard(item.card);
    }

    // ── Ukrainian dubs: the dubs service next to Lampac knows which titles have one (media/lampac/dubs) ──
    var DUBS = HOST.replace(/:\d+$/, ':9119') + '/check';
    function dubKey(card, season) { return (isSerial(card) ? 'tv' : 'movie') + card.id + ':' + (isSerial(card) ? season : 0); }
    /* list: [card, season]; the answer is {key: {ua, episode, at}}, null while a title is being looked up */
    function askDubs(list, follow, ok, fail) {
        var x = new XMLHttpRequest();
        x.open('POST', DUBS);
        x.timeout = 10000;
        x.onload = function () { var json; try { json = JSON.parse(x.responseText); } catch (e) { return fail(); } if (x.status == 200) ok(json); else fail(); };
        x.onerror = x.ontimeout = fail;
        x.send(JSON.stringify({ follow: follow, items: list.map(function (p) {
            return { id: p[0].id, serial: isSerial(p[0]), season: p[1], anime: isAnime(p[0]), title: titleOf(p[0]), original_title: originalOf(p[0]), original_language: p[0].original_language, year: +yearOf(p[0]) || 0, imdb_id: p[0].imdb_id || undefined };
        }) }));
    }

    // ── intro and credits: timings added by viewers, TheIntroDB and for anime also AniSkip (through the dubs service) ──
    var marks = {};
    function intro(card, season, episode, ok) {
        if (!isSerial(card)) return ok(null);
        var key = card.id + ':' + season + ':' + episode, over = false, found = [], left = isAnime(card) ? 2 : 1, lost = false;
        if (marks[key] !== undefined) return ok(marks[key]);
        function done() { if (!over) { over = true; clearTimeout(timer); ok(found[0] || found[1] || null); } }
        function answer(place, list) {
            if (!list) lost = true;
            else if (list.length) found[place] = { skip: list };
            if (--left) { if (found[0]) done(); return; }
            if (found[0] || found[1] || !lost) marks[key] = found[0] || found[1] || null;
            done();
        }
        var timer = setTimeout(done, 2500);      // the episode must not wait for it
        load('https://api.theintrodb.org/v2/media?tmdb_id=' + card.id + '&season=' + season + '&episode=' + episode, function (json) {
            var list = [];
            (json.intro || []).forEach(function (m) { if (m.end_ms) list.push({ start: (m.start_ms || 0) / 1000, end: m.end_ms / 1000 }); });
            // no end means "to the end of the file"
            (json.credits || []).forEach(function (m) { if (m.start_ms) list.push({ start: m.start_ms / 1000, end: m.end_ms ? m.end_ms / 1000 : 1000000 }); });
            answer(0, list);
        }, function () { answer(0); });
        if (isAnime(card)) load(DUBS.replace('/check', '/skip') + '?tmdb=' + card.id + '&season=' + season + '&episode=' + episode, function (json) { answer(1, json.skip || []); }, function () { answer(1); });
    }
    /* Timings of the source itself fit its file better */
    function marked(stream, found) {
        var own = stream.segments && stream.segments.skip && stream.segments.skip.length;
        if (!own && found) stream.segments = { ad: (stream.segments || {}).ad || [], skip: found.skip };
        return stream;
    }

    // ── notices ──
    var unread = 0;
    /* Events of followed series (from news) and of bookmarked films, newest first; key marks what was already seen */
    function notices(items, ok) {
        var list = [], now = Date.now(), DAY = 86400000;
        function put(card, key, at, head, enter) { list.push({ key: keyOf(card) + ':' + key, card: card, at: at, head: head, enter: enter || function () { openCard(card); } }); }
        function when(at) {
            var days = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / DAY);
            return days <= 0 ? 'Сьогодні' : days == 1 ? 'Завтра' : 'Через ' + plural(days, 'день', 'дні', 'днів');
        }
        items.forEach(function (item) {
            if (item.missed.length) {
                var last = item.missed[item.missed.length - 1];
                put(item.card, last.season + 'x' + last.episode, last.at, (item.missed.length > 1 ? 'Вийшли ' + missedText(item.missed).toLowerCase() : last.episode == 1 ? 'Вийшов сезон ' + last.season : 'Вийшла серія ' + last.episode), function () { catchUp(item); });
            }
            var next = item.coming.slice().sort(function (a, b) { return a.at - b.at; })[0];
            if (next && next.at - now < (next.episode == 1 ? 14 : 1) * DAY) put(item.card, 'soon' + next.season + 'x' + next.episode, next.at, when(next.at) + (next.episode == 1 ? ' новий сезон' : ' серія ' + next.episode));
        });
        var films = (Lampa.Favorite.get({ type: 'book' }) || []).filter(function (c) { return !isSerial(c) && (!c.source || c.source == 'tmdb' || c.source == 'cub'); }).slice(0, 40), left = films.length;
        function done() {
            if (left-- > 0) return;
            list.sort(function (a, b) { return b.at - a.at; });
            var seen = stored(NOTICED);
            unread = list.filter(function (n) { return !seen[n.key]; }).length;
            $('.tv-badge').replaceWith(badge());
            if (ok) ok(list);
        }
        // a dub noticed by the service after the title was followed
        left++;
        var watch = followed(), count = watch.length, pairs = films.map(function (c) { return [c, 0]; });
        function asked() {
            if (!pairs.length) return done();
            askDubs(pairs.slice(0, 60), true, function (json) {
                pairs.forEach(function (p) {
                    var a = json[dubKey(p[0], p[1])], serial = isSerial(p[0]);
                    if (!a || !a.ua || !a.at || now - a.at > FRESH || (a.episode || !serial) && road(p[0], p[1], a.episode).percent >= WATCHED) return;
                    put(p[0], 'ua' + p[1] + 'x' + a.episode, a.at, a.episode ? 'Серія ' + a.episode + ' вже українською' : 'З’явилося українське озвучення');
                });
                done();
            }, done);
        }
        if (!count) asked();
        watch.forEach(function (card) {
            function one() { if (!--count) asked(); }
            tmdb('tv/' + card.id, 'append_to_response=external_ids', function (full) {
                if (full.last_episode_to_air && full.last_episode_to_air.season_number) pairs.push([full, full.last_episode_to_air.season_number]);
                one();
            }, one);
        });
        // the digital release, not the cinema one: that is when a good copy appears
        films.forEach(function (card) {
            tmdb('movie/' + card.id, 'append_to_response=release_dates', function (full) {
                var dates = [];
                ((full.release_dates || {}).results || []).forEach(function (c) { c.release_dates.forEach(function (d) { if (d.type == 4) dates.push(new Date(d.release_date).getTime()); }); });
                var at = Math.min.apply(null, dates);
                if (dates.length && now - at < FRESH && at - now < 7 * DAY && road(full).percent < WATCHED) put(full, 'digital' + (at > now ? 'soon' : ''), at, at > now ? when(at) + ' цифровий реліз' : 'Вийшов у цифрі');
                done();
            }, done);
        });
        done();
    }

    var Notices = extend(function () { Screen.call(this, 'notices'); }, {
        create: function () {
            var self = this;
            this.body.addClass('tv-page').html('<div class="tv-page__head"><h1>Сповіщення</h1></div>');
            this.activity.loader(true);
            news(function (items) { notices(items, function (list) { if (!self.dead) self.build(list); }); });
        },
        build: function (list) {
            var self = this, seen = stored(NOTICED);
            this.activity.loader(false);
            list.forEach(function (n) {
                var days = ago(n.at), e = $('<div class="tv-line tv-notice__line"><div class="tv-notice selector' + (seen[n.key] ? '' : ' new') + '"><div class="tv-notice__img"' + cover(image(n.card.backdrop_path || n.card.poster_path, 'w500')) + '></div><div class="tv-notice__text"><b>' + esc(n.head) + '</b><div>' + esc(titleOf(n.card)) + '</div></div>' +
                    (n.at > Date.now() ? '' : '<div class="tv-notice__when">' + esc(days.charAt(0).toUpperCase() + days.slice(1)) + '</div>') + '</div></div>');
                e.children()[0].tv_enter = n.enter;
                self.body.append(e);
            });
            this.settled = true;
            if (!list.length) this.body.append('<div class="tv-note">Поки нічого нового. Натисніть «Слідкувати» на картці серіалу, і нові серії з’являться тут.</div>');
            list.forEach(function (n) { store(NOTICED, n.key, { at: Date.now() }); });
            unread = 0;
            $('.tv-badge').addClass('hide');
            this.bind(this.body);
            if (Lampa.Activity.own(this) && Lampa.Controller.enabled().name == 'content') this.focus(this.body.find('.tv-notice')[0] || this.html.find('.tv-nav .active')[0]);
        }
    });

    // ── whose TV it is ──
    var Owner = extend(function () {
        Screen.call(this, '');
        this.html.addClass('tv-owner').find('.tv-nav').remove();
    }, {
        create: function () {
            var self = this;
            this.body.html('<h1>Чий це телевізор?</h1><p>Історія, серії та озвучення будуть тільки цього профілю</p><div class="tv-line tv-faces"></div>');
            this.activity.loader(true);
            Lampa.Account.Api.load('profiles/all').then(function (json) { if (!self.dead) self.build(json.profiles || []); })['catch'](function () {
                if (self.dead) return;
                self.activity.loader(false);
                Lampa.Noty.show('Не вдалося завантажити профілі');
                self.back();
            });
        },
        build: function (list) {
            var self = this, line = this.body.find('.tv-faces'), now = profile(), most = Lampa.Account.hasPremium() ? 8 : 3;
            this.activity.loader(false);
            list.forEach(function (p) {
                var base = Lampa.Account.Profile.icon();
                var e = self.face(p.name || '', base ? cover(base.replace(/[^\/]+\.png$/, (p.icon || 'l_1') + '.png')) : '', function () { self.pick(p); });
                if (now && now.id == p.id) e.addClass('active');
                line.append(e);
            });
            if (list.length < most) line.append(this.face('Додати', null, function () { self.add(); }).addClass('tv-face--add'));
            this.bind(line);
            this.last = line.find('.active')[0] || null;
            if (Lampa.Activity.own(this) && Lampa.Controller.enabled().name == 'content') this.focus(this.last || this.items(line[0])[0]);
        },
        face: function (name, picture, enter) {
            var e = $('<div class="tv-face selector"><div class="tv-face__img"' + (picture || '') + '>' + (picture ? '' : picture === null ? '+' : esc(name.charAt(0))) + '</div><div class="tv-face__name">' + esc(name) + '</div>' + '</div>');
            e[0].tv_enter = enter;
            return e;
        },
        pick: function (p) {
            var account = Lampa.Account.Permit.account;
            Lampa.Storage.set('tv_owner', p.id);
            if (!account.profile || account.profile.id != p.id) {
                account.profile = p;
                Lampa.Storage.set('account', account);
                Lampa.Account.listener.send('profile_select', { profile: p });
            }
            restart();
        },
        add: function () {
            var self = this;
            Lampa.Input.edit({ title: 'Ім’я', value: '', free: true, nosave: true, nomic: true }, function (name) {
                Lampa.Controller.toggle('content');
                if (!name) return;
                Lampa.Account.Api.load('profiles/create', {}, { name: name }).then(function () {
                    if (!self.dead) { self.last = null; self.create(); }
                })['catch'](function () { Lampa.Noty.show('Не вдалося додати профіль'); });
            });
        },
        top: function () { var line = this.lines()[0]; if (line) this.focus(this.items(line)[0]); },
        scroll: function () {},
        back: function () { if (Lampa.Activity.all().length > 1) Lampa.Activity.backward(); else restart(); }
    });

    /* Everything on screen belongs to the previous profile, so the home is opened anew */
    function restart() {
        while (Lampa.Activity.all().length > 1) Lampa.Activity.all().shift().activity.destroy();
        Lampa.Activity.replace({ component: 'main', url: '', title: 'Головна', page: 1 }, true);
    }

    // ── home ──
    /* The last card of a row opens everything the row is a part of */
    var ALL = { films: 'Усі фільми', series: 'Усі серіали', anime: 'Усе аніме', cartoons: 'Усі мультфільми', docs: 'Усі документальні' };
    function allCard(title, text, tint, enter) {
        var e = wide({ title: title }).addClass('tv-tonight--' + tint);
        e[0].tv_tonight = { title: title, tonight: text };
        e[0].tv_enter = enter;
        return e;
    }
    var Home = extend(function () {
        var self = this;
        Screen.call(this, 'home');
        this.html.addClass('tv-home');
        this.hero = $('<div class="tv-hero"></div>').insertBefore(this.html.find('.tv-view'));
    }, {
        create: function () {
            var self = this, today = new Date().toISOString().slice(0, 10);
            var month = new Date(Date.now() - 120 * 86400000).toISOString().slice(0, 10);
            this.add('Продовжити перегляд', 'continue').find('.tv-row__title').append('<span class="tv-hint">Утримуйте OK, щоб прибрати</span>');
            this.add('Ви пропустили', 'missed');
            this.tonight();
            this.add('', 'because0');
            this.feed('Популярне зараз', 'popular', 'trending/all/week');
            this.add('', 'because1');
            this.services();
            this.weekly();
            this.sagas();
            this.studios();
            this.sets();
            this.feed('Нові фільми', 'films', 'discover/movie', 'sort_by=popularity.desc&without_genres=16,99&primary_release_date.gte=' + month + '&primary_release_date.lte=' + today);
            this.feed('Нові серіали', 'series', 'discover/tv', 'sort_by=popularity.desc&without_genres=16,99,10763,10764,10767&first_air_date.gte=' + month + '&first_air_date.lte=' + today);
            this.anime();
            this.feed('Мультфільми', 'cartoons', 'discover/movie', 'sort_by=popularity.desc&with_genres=16', function (c) { return c.original_language != 'ja'; });
            this.feed('Документальні', 'docs', 'discover/movie', 'sort_by=popularity.desc&with_genres=99');
        },
        tonight: function () {
            var r = this.add('Що подивитись сьогодні', 'tonight'), track = r.find('.tv-track');
            TONIGHT.forEach(function (t) {
                var e = wide({ title: t.title }).addClass('tv-tonight tv-tonight--' + t.id);
                e[0].tv_tonight = t;
                e[0].tv_enter = function () { Lampa.Activity.push({ component: 'tv_tonight', kind: t.id, url: '', title: t.title, page: 1 }); };
                track.append(e);
            });
            this.bind(r);
        },
        /* Rows from what this profile watched last; drawn again only when that changes */
        because: function () {
            var self = this, seeds = watched().slice(0, 12), known = {}, look = seeds.slice(0, 2).map(keyOf).join();
            if (this.seeds == look || (this.last && $(this.last).closest('[data-id^="because"]').length)) return;
            this.seeds = look;
            watched().forEach(function (c) { known[keyOf(c)] = true; });
            [0, 1].forEach(function (n) {
                var r = self.body.find('[data-id="because' + n + '"]').addClass('hide'), seed = seeds[n];
                r.find('.tv-track').empty().css('transform', '');
                if (!seed) return;
                r.find('.tv-row__title').text('Бо ви дивилися «' + titleOf(seed) + '»');
                alike(seed, function (cards) {
                    if (self.seeds != look) return;
                    cards = cards.filter(function (c) { return !known[keyOf(c)] && (known[keyOf(c)] = true); });
                    if (cards.length > 3) self.put(r, cards);
                });
            });
        },
        services: function () {
            var r = this.add('Стрімінги', 'services'), track = r.find('.tv-track');
            SERVICES.forEach(function (s) {
                var e = $('<div class="tv-card tv-card--wide tv-service selector" aria-label="' + s[1] + '" style="background-color:' + s[5] + '"><div' + cover(image(s[4], 'w500_filter(duotone,ffffff,ffffff)')) + '></div></div>');
                e[0].tv_service = s;
                e[0].tv_enter = function () { Lampa.Activity.push({ component: 'tv_section', section: 'on_' + s[0], url: '', title: s[1], page: 1 }); };
                track.append(e);
            });
            this.bind(r);
        },
        studios: function () {
            var r = this.add('Студії', 'studios'), track = r.find('.tv-track');
            STUDIOS_OF.forEach(function (c) {
                var e = $('<div class="tv-card tv-card--wide tv-service selector" aria-label="' + c[1] + '" style="background-color:' + c[4] + '"><div' + cover(image(c[3], 'w500_filter(duotone,ffffff,ffffff)')) + '></div></div>');
                e[0].tv_studio = c;
                e[0].tv_enter = function () { Lampa.Activity.push({ component: 'tv_section', section: 'by_' + c[0], url: '', title: c[1], page: 1 }); };
                track.append(e);
            });
            this.bind(r);
        },
        sagas: function () {
            var r = this.add('Франшизи', 'sagas'), track = r.find('.tv-track'), list = SAGAS.slice(0, 20), self = this;
            list.forEach(function (s) { track.append(sagaCard(s)); });
            var all = allCard('Усі франшизи', 'За жанрами: бойовики, фантастика, мультфільми, комедії, жахи…', 'film', function () {
                Lampa.Activity.push({ component: 'tv_sagas', url: '', title: 'Франшизи', page: 1 });
            });
            track.append(all);
            this.bind(r);
            allSagas(function (every) {
                if (every.length > SAGAS.length) all[0].tv_tonight.tonight = 'Ще ' + (every.length - list.length) + '. ' + all[0].tv_tonight.tonight;
                sagaPictures(self, track.children().toArray());
            });
        },
        sets: function () {
            var self = this, r = this.add('Добірки', 'sets'), track = r.find('.tv-track'), used = {};
            var month = new Date().getMonth(), list = SETS.filter(function (c) { return c[0] != 'xmas'; });
            if (month == 11 || !month) list.unshift(SETS.filter(function (c) { return c[0] == 'xmas'; })[0]);
            list.forEach(function (c) {
                var e = wide({ title: c[1] });
                e[0].tv_set = c;
                e[0].tv_enter = function () { Lampa.Activity.push({ component: 'tv_section', section: 'set_' + c[0], url: '', title: c[1], page: 1 }); };
                track.append(e);
            });
            this.bind(r);
            // pictures come one after another: the server counts requests
            (function picture(i) {
                if (self.dead || !list[i]) return;
                tmdb('discover/movie', CHIPS['set_' + list[i][0]].base + sorting('best', 'movie', 'primary_release_date', true), function (json) {
                    var cards = (json.results || []).filter(function (c) { return c.backdrop_path; }), card = cards.filter(function (c) { return !used[c.id]; })[0];
                    if (card) {
                        used[card.id] = true;
                        track.children().eq(i).css('background-image', 'url("' + image(card.backdrop_path, 'w780') + '")')[0].tv_films = cards;
                    }
                    picture(i + 1);
                }, function () { picture(i + 1); });
            })(0);
        },
        /* what users of the Community Watches plugin opened this week: ids only, the cards come from TMDB */
        weekly: function () {
            var self = this, r = this.add('Топ тижня', 'weekly');
            load('https://wh.lme.isroot.in/v2/top?period=7d&top=desc&page=1&per_page=16', function (json) {
                var items = json.items || [], found = [], left = items.length;
                items.forEach(function (item, i) {
                    var id = String(item.id).split(':');
                    function done(card) {
                        if (card && card.backdrop_path && !card.adult) found[i] = card;
                        if (!--left) self.put(r, found.filter(Boolean));
                    }
                    if (!/^(movie|tv)$/.test(id[0]) || !+id[1]) return done();
                    tmdb(id[0] + '/' + id[1], '', done, function () { done(); });
                });
            });
        },
        add: function (title, id) { var r = row(title, id).addClass('hide'); this.body.append(r); return r; },
        feed: function (title, id, path, params, filter) {
            var self = this, r = this.add(title, id);
            tmdb(path, params, function (json) {
                var cards = (json.results || []).filter(function (c) { return c.backdrop_path && c.media_type != 'person' && (!filter || filter(c)); });
                self.put(r, cards);
            }, function () {
                if (id != 'popular' || self.dead) return;
                if (self.hero.is(':empty')) self.hero.html('<h1>Немає зв’язку</h1><p>Каталог фільмів і серіалів не відповідає.</p>');
                self.trouble(restart);
            });
        },
        put: function (r, cards) {
            if (this.dead || !cards.length) return;
            var track = r.find('.tv-track');
            cards.forEach(function (card) { var e = wide(card); attach(e, card); track.append(e); });
            var id = r.attr('data-id');
            if (ALL[id]) track.append(allCard(ALL[id], CHIPS[id].chips.slice(0, 7).map(function (c) { return c[0]; }).filter(function (n) { return n != 'Усе'; }).join(', ') + '…', id, function () { go(id); }));
            this.bind(r.removeClass('hide'));
            if (id == 'popular') this.body.find('[data-id="tonight"],[data-id="services"],[data-id="sagas"],[data-id="studios"],[data-id="sets"]').removeClass('hide');
            this.first();
        },
        anime: function () {
            var self = this, r = this.add('Аніме українською', 'anime');
            load(HOST + '/catalog/list?plugin=mikai&cat=' + encodeURIComponent('statuses=ongoing') + '&sort=views', function (json) {
                var list = (json.results || []).slice(0, 15), found = [], left = list.length;
                list.forEach(function (item, i) {
                    matchAnime([item.original_name, item.name], +String(item.first_air_date || item.release_date || '').slice(0, 4), function (card) {
                        if (card && card.backdrop_path) found[i] = card;
                        if (--left) return;
                        var seen = {};
                        self.put(r, found.filter(function (c) { return c && !seen[c.id] && (seen[c.id] = true); }));
                    });
                });
            });
        },
        refresh: function () {
            this.because();
            var self = this, r = this.body.find('[data-id="continue"]'), track = r.find('.tv-track');
            var inside = this.last && r[0].contains(this.last), index = inside ? $(this.last).index() : 0;
            var list = continueList(), cards = [], turn = this.turn = (this.turn || 0) + 1;
            track.empty().css('transform', '');
            function draw(item, i) {
                var left = item.view && leftText(item.view), number = item.episode && (item.season > 1 ? 'Сезон ' + item.season + ', серія ' : 'Серія ') + item.episode;
                var note = [number, left].filter(Boolean).join(', ');
                var e = cards[i] = wide(item.card, note.charAt(0).toUpperCase() + note.slice(1), item.view && item.view.percent);
                var start = function () { resume(item); };
                attach(e, item.card, {
                    enter: start, play: start,
                    first: [{ title: 'Прибрати з ряду', run: function () { forget(item.card); } }],
                    extra: [{ title: 'Відкрити картку', run: function () { setTimeout(function () { openCard(item.card); }, 10); } }],
                    after: function () { self.refresh(); self.top(); }
                });
                // some are checked first and come later, each still gets its own place
                var later = cards.slice(i + 1).filter(Boolean)[0];
                if (later) e.insertBefore(later); else track.append(e);
                self.bind(e);
                r.removeClass('hide');
            }
            r.addClass('hide');
            list.forEach(function (item, i) { if (!item.check) draw(item, i); });
            list.forEach(function (item, i) {
                if (item.check) locate(item, function (ready) {
                    if (!ready || self.dead || self.turn != turn) return;
                    draw(item, i);
                    self.first();
                });
            });
            if (inside) this.last = track.children()[Math.min(index, track.children().length - 1)] || null;
            var have = {};
            list.forEach(function (item) { have[item.card.id] = true; });
            news(function (items) {
                notices(items);
                if (!self.dead) self.missed(items.filter(function (item) { return item.missed.length && !have[item.card.id]; }));
            });
        },
        missed: function (list) {
            var self = this, r = this.body.find('[data-id="missed"]'), track = r.find('.tv-track');
            var inside = this.last && r[0].contains(this.last), index = inside ? $(this.last).index() : 0;
            track.empty().css('transform', '');
            list.forEach(function (item) {
                var e = wide(item.card, missedText(item.missed) + ', ' + ago(item.at)), start = function () { catchUp(item); };
                attach(e, item.card, {
                    enter: start, play: start,
                    extra: [{ title: 'Відкрити картку', run: function () { setTimeout(function () { openCard(item.card); }, 10); } }],
                    after: function () { self.refresh(); self.top(); }
                });
                track.append(e);
            });
            this.bind(r.toggleClass('hide', !list.length));
            if (!inside) return this.first();
            this.last = track.children()[Math.min(index, list.length - 1)] || null;
            if (Lampa.Activity.own(this) && Lampa.Controller.enabled().name == 'content') { if (this.last) this.focus(this.last); else this.top(); }
        },
        first: function () {
            var line = this.last && $(this.last).closest('.tv-line')[0];
            // rows arrive in any order: the focused one keeps its place, and the first focus waits for the top of the page
            if (line && !line.hasAttribute('data-nav')) return this.scroll(line);
            if (this.last || Lampa.Controller.enabled().name != 'content' || !Lampa.Activity.own(this)) return;
            if (this.body.find('[data-id="continue"],[data-id="missed"],[data-id="popular"]').not('.hide').length) this.top();
        },
        onFocus: function (elem) {
            var card = elem.tv_card || elem.tv_service || elem.tv_set || elem.tv_tonight || elem.tv_saga || elem.tv_studio, self = this;
            if (!card || this.shown == card) return;
            this.shown = card;
            clearTimeout(this.timer);
            this.timer = setTimeout(function () { self.show(card); }, this.hero.is(':empty') ? 0 : 180);
        },
        show: function (card) {
            var self = this;
            if (card.tonight) return this.hero.html('<h1>' + esc(card.title) + '</h1><p>' + esc(card.tonight) + '</p>');
            if (SAGAS.indexOf(card) >= 0) {
                this.hero.html('<h1>' + esc(card[1]) + '</h1><p></p>');
                return sagaParts(card, function (groups) {
                    if (self.dead || self.shown != card) return;
                    var films = flat(groups), wide = films.filter(function (c) { return c.backdrop_path; });
                    self.hero.find('p').text(films.slice(0, 4).map(titleOf).join(', ') + (films.length > 4 ? '…' : ''));
                    if (wide[0]) backdrop(self, wide[0]);
                });
            }
            if (STUDIOS_OF.indexOf(card) >= 0) {
                this.hero.html('<h1>' + esc(card[1]) + '</h1><p></p>');
                return tmdb('discover/movie', CHIPS['by_' + card[0]].chips[0][3] + '&sort_by=popularity.desc', function (json) {
                    if (self.dead || self.shown != card) return;
                    var list = (json.results || []).filter(function (c) { return c.backdrop_path; });
                    self.hero.find('p').text(list.length ? 'Зараз дивляться: ' + list.slice(0, 4).map(titleOf).join(', ') : '');
                    if (list[0]) backdrop(self, list[0]);
                });
            }
            if (Array.isArray(card) && CHIPS['set_' + card[0]]) {
                var films = (this.body.find('.tv-track').children().filter(function () { return this.tv_set == card; })[0] || {}).tv_films || [];
                this.hero.html('<h1>' + esc(card[1]) + '</h1><p>' + esc(films.length ? 'Найкраще: ' + films.slice(0, 4).map(titleOf).join(', ') : '') + '</p>');
                return films[0] && backdrop(this, films[0]);
            }
            if (Array.isArray(card)) {
                this.hero.html('<h1>' + esc(card[1]) + '</h1><p></p>');
                return tmdb('discover/tv', 'sort_by=popularity.desc&with_networks=' + encodeURIComponent(card[2]), function (json) {
                    if (self.dead || self.shown != card) return;
                    var list = (json.results || []).filter(function (c) { return c.backdrop_path; });
                    self.hero.find('p').text(list.length ? 'Зараз дивляться: ' + list.slice(0, 4).map(titleOf).join(', ') : '');
                    if (list[0]) backdrop(self, list[0]);
                });
            }
            this.hero.html('<h1>' + esc(titleOf(card)) + '</h1>' + facts([kindOf(card), yearOf(card), genreNames(card, 2), rateOf(card) && '★ ' + rateOf(card)]) +
                '<p>' + esc(card.overview || '') + '</p>');
            backdrop(this, card);
        },
        /* the focused row always stands right under the description */
        scroll: function (line) {
            var r = $(line).closest('.tv-row')[0];
            if (r) this.body[0].style.transform = 'translate3d(0,' + -r.offsetTop + 'px,0)';
        },
        back: function () { if (this.home()) Lampa.Activity.backward(); else this.top(); },
        clean: function () { clearTimeout(this.timer); }
    });

    function backdrop(screen, card) {
        var box = screen.html.find('.tv-bg'), url = image(card.backdrop_path, 'w1920_and_h1080_bestv2');
        if (!url) return box.empty();
        var img = new Image();
        img.onload = function () {
            if (screen.dead) return;
            var layer = $('<div class="tv-bg__img"' + cover(url) + '></div>');
            box.append(layer);
            setTimeout(function () { layer.addClass('show'); }, 20);
            setTimeout(function () { layer.prevAll().remove(); }, 500);
        };
        img.src = url;
    }

    // ── what to watch tonight ──
    var TONIGHT = [
        { id: 'film', title: 'Фільм на вечір', tonight: 'Один фільм за вашим смаком. Не підходить, то буде інший.' },
        { id: 'series', title: 'Новий серіал', tonight: 'Один серіал, якого ви ще не починали.' },
        { id: 'anime', title: 'Аніме', tonight: 'Одне аніме за тим, що ви вже дивилися.' }
    ];
    var PASSED = 'tv_passed';   // key -> {until}: refused or already seen

    /* What this profile watched, the latest first */
    function watched() {
        var last = stored(LAST), have = {};
        return Object.keys(last).map(function (k) { return last[k]; }).filter(function (row) { return row.card; }).sort(function (a, b) { return b.at - a.at; })
            .map(function (row) { return row.card; }).concat(saved('history')).filter(function (c) { return !have[keyOf(c)] && (have[keyOf(c)] = true); });
    }
    function alike(card, ok) {
        tmdb((isSerial(card) ? 'tv/' : 'movie/') + card.id + '/recommendations', '', function (json) {
            ok((json.results || []).filter(function (c) { return c.backdrop_path && !c.adult && c.media_type != 'person'; }));
        }, function () { ok([]); });
    }
    function tonightKind(card) { return isAnime(card) ? 'anime' : isSerial(card) ? 'series' : 'film'; }

    /* ok([{card, why}]), the best first. Liked by several watched titles counts more, chance keeps the evenings different */
    function pick(kind, ok, fail) {
        var all = watched(), skip = {}, found = {}, passed = stored(PASSED);
        var seeds = all.filter(function (c) { return tonightKind(c) == kind; }).slice(0, 6);
        // films on a new release run are usually out as a camera copy only
        var ready = new Date(Date.now() - (kind == 'film' ? 75 : 0) * 86400000).toISOString().slice(0, 10);
        all.forEach(function (c) { skip[keyOf(c)] = true; });
        Object.keys(passed).forEach(function (k) { if (passed[k].until > Date.now()) skip[k] = true; });
        function take(card, why, score) {
            var key = keyOf(card), ids = genreIds(card), date = card.release_date || card.first_air_date;
            if (skip[key] || tonightKind(card) != kind || !card.backdrop_path || !date || date > ready) return;
            if (ids.indexOf(99) >= 0 || ids.indexOf(10764) >= 0 || ids.indexOf(10767) >= 0 || ids.indexOf(10763) >= 0) return;
            if (score < 2 && ((card.vote_average || 0) < 6.5 || (card.vote_count || 0) < 100)) return;
            if (!found[key]) found[key] = { card: card, why: why, score: (card.vote_average || 0) * 0.6 + Math.random() * 1.5 };
            found[key].score += score;
        }
        function done(lost) {
            var list = Object.keys(found).map(function (k) { return found[k]; }).sort(function (a, b) { return b.score - a.score; });
            if (list.length || !lost) ok(list); else fail();
        }
        saved('book').forEach(function (c) { take(c, 'З вашого списку', 2); });
        (function next(i) {
            if (seeds[i]) return alike(seeds[i], function (cards) {
                cards.forEach(function (c) { take(c, 'Бо ви дивилися «' + titleOf(seeds[i]) + '»', 1); });
                next(i + 1);
            });
            if (Object.keys(found).length >= 12) return done();
            var page = 1 + Math.floor(Math.random() * 3), date = kind == 'film' ? 'primary_release_date' : 'first_air_date';
            tmdb('discover/' + (kind == 'film' ? 'movie' : 'tv'), 'sort_by=popularity.desc&vote_average.gte=7.2&vote_count.gte=500&' + date + '.lte=' + ready + '&page=' + page +
                (kind == 'anime' ? '&with_genres=16&with_original_language=ja' : '&without_genres=16,99,10763,10764,10767'), function (json) {
                (json.results || []).forEach(function (c) { take(c, 'Високо оцінили глядачі', 0); });
                done();
            }, function () { done(true); });
        })(0);
    }

    function resume(item) {
        if (!isSerial(item.card)) return play(item.card);
        if (!item.episode) return openCard(item.card);
        play(item.card, item.season, item.episode);
    }

    /* Anime without a Ukrainian description at TMDB often has one at Hikka. The page waits for it, so nothing moves later */
    function synopsis(card, ok) {
        var known = !card.overview && knownName(card), over = false, timer;
        function done() { if (over) return; over = true; clearTimeout(timer); ok(); }
        if (!known || !known.slug || !window.fetch) return done();
        timer = setTimeout(done, 1500);
        fetch('https://api.hikka.io/anime/' + known.slug).then(function (r) { return r.json(); }).then(function (json) {
            card.overview = String(json.synopsis_ua || '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_]{2,}/g, '');
        }).then(done, done);
    }

    // ── title ──
    var LONG = 60, PART = 50;   // hundreds of cards at once take a TV several seconds
    var Title = extend(function (object) {
        Screen.call(this, '');
        this.card = object.card;
        this.html.addClass('tv-title');
    }, {
        create: function () {
            var self = this, media = isSerial(this.card) ? 'tv' : 'movie';
            backdrop(this, this.card);
            this.activity.loader(true);
            tmdb(media + '/' + this.card.id, 'append_to_response=credits,videos,external_ids,recommendations&include_video_language=uk,en,null', function (full) {
                if (self.dead) return;
                if (!self.card.backdrop_path) backdrop(self, full);
                self.card = full;
                synopsis(full, function () { if (!self.dead) self.build(); });
            }, function () {
                if (self.dead) return;
                if (media == 'movie') return self.build();
                // without seasons the page would offer the first episode and lose the place
                self.activity.loader(false);
                self.trouble(function () { self.create(); });
            });
        },
        build: function () {
            var self = this, card = this.card, serial = isSerial(card), credits = card.credits || {};
            this.activity.loader(false);
            var director = (credits.crew || []).filter(function (p) { return p.job == 'Director'; }).map(function (p) { return p.name; }).slice(0, 2).join(', ');
            var seasons = (card.seasons || []).filter(function (s) { return s.season_number > 0 && s.episode_count; });

            this.body.html('<div class="tv-head"><h1' + (titleOf(card).length > 60 ? ' class="long longer"' : titleOf(card).length > 26 ? ' class="long"' : '') + '>' + esc(titleOf(card)) + '</h1>' +
                facts([serial ? kindOf(card) : '', yearOf(card), serial ? '' : runtime(card.runtime), genreNames(card, 2), serial && card.number_of_episodes ? plural(card.number_of_episodes, 'серія', 'серії', 'серій') : '', rateOf(card) && '★ ' + rateOf(card)]) +
                '<p>' + esc(card.overview || '') + '</p>' + (director ? '<div class="tv-director">Режисер: ' + esc(director) + '</div>' : '') +
                '<div class="tv-line tv-buttons"></div></div>');

            this.buttons = this.body.find('.tv-buttons');
            this.scores();
            this.main = this.button('tv-btn--main', '', function () {
                if (!serial && premiere(card)) return Lampa.Noty.show(premiere(card));
                if (self.next && self.next.soon) return Lampa.Noty.show(comes(card, self.next.season, self.next.episode));
                play(card, self.next && self.next.season, self.next && self.next.episode);
            });
            this.voice = this.button('tv-btn--voice', 'Шукаю озвучення', function () { self.panel(); });
            var trailer = this.trailer();
            if (trailer) this.button('', ICON.trailer + 'Трейлер', function () { Lampa.YouTube.play(trailer); });
            this.mark = this.button('', '', function () { follow(card); self.mark.html(markHtml(card)); });
            this.button('tv-btn--icon', ICON.more, function () { seenMenu(card, function () { self.refresh(); }); }).attr('aria-label', 'Ще');

            if (serial && seasons.length) {
                var block = $('<div class="tv-episodes"><div class="tv-seasons tv-line tv-weak' + (seasons.length > 1 ? '' : ' hide') + '"><div class="tv-track"></div></div><div class="tv-ranges tv-seasons tv-line tv-weak hide"><div class="tv-track"></div></div><div class="tv-line"><div class="tv-track"></div></div></div>');
                this.body.append(block);
                this.seasons = block.find('.tv-track').eq(0);
                this.ranges = block.find('.tv-track').eq(1);
                this.episodes = block.find('.tv-track').eq(2);
                seasons.forEach(function (s) {
                    var chip = $('<div class="tv-chip selector" data-season="' + s.season_number + '">Сезон ' + s.season_number + '</div>');
                    chip[0].tv_enter = function () { self.season(s.season_number); };
                    self.seasons.append(chip);
                });
                this.bind(block);
            }
            if (card.belongs_to_collection) this.saga(card.belongs_to_collection);
            var cast = (credits.cast || []).slice(0, 14);
            if (cast.length) {
                var people = row('Актори', 'cast').addClass('tv-people');
                cast.forEach(function (p) {
                    var e = $('<div class="tv-person selector"><div class="tv-person__img"' + cover(image(p.profile_path, 'w185')) + '></div><div class="tv-person__name">' + esc(p.name) + '</div><div class="tv-person__role">' + esc(p.character) + '</div></div>');
                    e[0].tv_enter = function () { Lampa.Activity.push({ component: 'tv_person', url: '', title: p.name, person: { id: p.id, name: p.name }, page: 1 }); };
                    people.find('.tv-track').append(e);
                });
                this.body.append(this.bind(people));
            }
            var near = ((card.recommendations || {}).results || []).filter(function (c) { return c.backdrop_path && !c.adult && c.media_type != 'person'; });
            if (near.length) this.cards(row('Схоже на це', 'near'), near);
            this.refresh();
            this.last = null;
            if (Lampa.Activity.own(this) && Lampa.Controller.enabled().name == 'content') this.top();
        },
        scores: function () {
            var box = this.body.find('.tv-head .tv-facts');
            scores(this.card, function (s) {
                [s.imdb && 'IMDb ' + s.imdb, s.copy].filter(Boolean).forEach(function (t) { box.append($('<span></span>').text(t)); });
            });
        },
        button: function (cls, text, enter) {
            var b = $('<div class="tv-btn selector ' + cls + '">' + text + '</div>');
            b[0].tv_enter = enter;
            this.buttons.append(b);
            this.bind(b);
            return b;
        },
        cards: function (r, list, note) {
            var track = r.find('.tv-track');
            list.forEach(function (c) { var e = wide(c, note ? note(c) : ''); attach(e, c); track.append(e); });
            if (!r.parent().length) this.body.append(r);
            this.bind(r);
        },
        /* every film of the series in the order of release; the row keeps its place while it loads */
        saga: function (set) {
            var self = this, id = this.card.id, r = row('Усі частини', 'saga').addClass('tv-saga');
            this.body.append(r);
            tmdb('collection/' + set.id, '', function (json) {
                if (self.dead) return;
                var list = (json.parts || []).filter(function (c) { return (c.backdrop_path || c.poster_path) && !c.adult; });
                if (list.length < 2) return r.remove();
                list.sort(function (a, b) { return (a.release_date || '9') < (b.release_date || '9') ? -1 : 1; });
                self.cards(r, list, function (c) { return (yearOf(c) || 'Ще не вийшов') + (c.id == id ? ', ця частина' : road(c).percent >= WATCHED ? ', переглянуто' : ''); });
                list.forEach(function (c, i) { if (c.id == id) { var line = r.find('.tv-line')[0], e = r.find('.tv-card')[i]; line.tv_last = e; self.slide(line, e); } });
            }, function () { r.remove(); });
        },
        trailer: function () {
            var list = ((this.card.videos || {}).results || []).filter(function (v) { return v.site == 'YouTube' && /Trailer|Teaser/.test(v.type); });
            list.sort(function (a, b) { return (b.iso_639_1 == 'uk') - (a.iso_639_1 == 'uk') || (b.type == 'Trailer') - (a.type == 'Trailer'); });
            return list.length ? list[0].key : '';
        },
        refresh: function () {
            if (!this.main) return;
            var card = this.card, view;
            if (isSerial(card)) {
                var n = this.next = nextEpisode(card);
                view = road(card, n.season, n.episode);
                this.main.html(n.soon ? ICON.calendarline + comes(card, n.season, n.episode) : ICON.play + (n.done ? 'Дивитися знову ' : n.fresh ? 'Дивитися ' : 'Продовжити ') + n.episode + ' серію');
                this.season(this.opened && this.opened != this.was ? this.opened : n.season);
                this.was = n.season;
            } else {
                view = road(card);
                this.main.html(premiere(card) && !view.percent ? ICON.calendarline + premiere(card) : ICON.play + (view.percent && view.percent < WATCHED ? 'Продовжити, ' + leftText(view) : 'Дивитися'));
                this.follow(0);
            }
            this.mark.html(markHtml(card));
        },
        follow: function (season) {
            var self = this;
            if (this.unlisten) this.unlisten();
            this.found = session(this.card, season);
            this.unlisten = listen(this.found, function () { self.voices(); });
        },
        voices: function () {
            var s = this.found, option = settled(this.card, s);
            this.voice.html(option ? FLAG[option.lang] + '<span>' + esc(option.name) + '</span>' : s.done && !s.options.length ? (s.finder.offline ? 'Сервер не відповідає' : 'Озвучень поки немає') : 'Шукаю озвучення');
            if (this.side) this.side();
        },
        /* range: which fifty of a long season to show; without it, the one with the next episode */
        season: function (number, range, start) {
            var self = this, card = this.card;
            if (!this.episodes) return this.follow(number);
            this.seasons.children().removeClass('active').filter('[data-season="' + number + '"]').addClass('active');
            var chips = this.seasons.parent()[0], chip = this.seasons.children('.active')[0];
            chips.tv_last = chip;
            if (chip && (!this.last || !chips.contains(this.last))) this.slide(chips, chip);
            var changed = this.opened != number || range !== undefined;
            if (this.opened != number) this.range = -1;
            if (range !== undefined) this.range = range;
            if (this.opened != number || range === undefined) this.follow(number);
            this.opened = number;
            tmdb('tv/' + card.id + '/season/' + number, '', function (json) {
                if (self.dead || self.opened != number) return;
                var inside = self.last && self.episodes[0].contains(self.last), index = inside && !changed ? $(self.last).index() : -1, current = 0;
                var all = json.episodes || [], from = 0;
                if (all.length > LONG) {
                    var at = -1;
                    if (self.next.season == number) all.forEach(function (ep, i) { if (ep.episode_number == self.next.episode) at = i; });
                    // a new next episode moves the range too, unless another one was opened by hand
                    if (range === undefined && (self.range < 0 || (self.auto && at >= 0))) { self.range = Math.max(0, Math.floor(at / PART)); self.auto = true; }
                    else if (range !== undefined) self.auto = false;
                    from = self.range * PART;
                }
                var list = all.length > LONG ? all.slice(from, from + PART) : all;
                self.drawRanges(number, all);
                var look = number + ':' + from + ':' + self.next.season + ':' + self.next.episode + ':' + list.map(function (ep) { return Math.round(road(card, number, ep.episode_number).percent || 0); }).join();
                if (look == self.look && self.episodes.children().length) return;
                self.look = look;
                self.episodes.empty();
                list.forEach(function (ep, i) {
                    var view = road(card, number, ep.episode_number), ready = aired(ep);
                    var note = !ready ? new Date(ep.air_date).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' }) : view.percent >= WATCHED ? 'переглянуто' : leftText(view) || runtime(ep.runtime);
                    var e = $('<div class="tv-card tv-card--ep selector' + (ready ? '' : ' soon') + '"' + cover(image(ep.still_path || card.backdrop_path, ep.still_path ? 'w300' : 'w780')) + '><div class="tv-card__shade"></div><div class="tv-card__text' + (view.percent ? ' tv-card__text--bar' : '') + '"><span>Серія ' + ep.episode_number + '</span><span class="tv-card__note">' + esc(note) + '</span></div>' + (view.percent ? bar(view.percent) : '') + '</div>');
                    e[0].tv_enter = e[0].tv_play = function () {
                        if (!ready) return Lampa.Noty.show('Серія ще не вийшла');
                        play(card, number, ep.episode_number);
                    };
                    e[0].tv_long = function () {
                        var seen = view.percent >= WATCHED;
                        choice('Серія ' + ep.episode_number, [
                            { title: 'Переглянуто все до цієї серії', run: function () { seenUpTo(card, number, ep.episode_number, function () { self.refresh(); }); } },
                            { title: seen ? 'Позначити непереглянутою' : 'Переглянуто лише цю серію', run: function () { setSeen(card, [[number, ep.episode_number]], !seen, function () { self.refresh(); }); } }
                        ]);
                    };
                    if (self.next.season == number && self.next.episode == ep.episode_number) current = i;
                    self.episodes.append(e);
                });
                self.bind(self.episodes);
                var line = self.episodes.parent()[0], items = self.items(line);
                line.tv_last = items[start == 'end' ? items.length - 1 : index >= 0 ? index : current];
                if (start && Lampa.Activity.own(self) && Lampa.Controller.enabled().name == 'content') return self.focus(line.tv_last);
                if (line.tv_last) {
                    if (inside) { self.last = line.tv_last; if (Lampa.Controller.enabled().name == 'content') self.focus(self.last); }
                    else self.reveal(line, line.tv_last), self.body[0].style.transform = self.last ? self.body[0].style.transform : '';
                    if (!inside && self.last) self.reveal($(self.last).closest('.tv-line')[0] || line, self.last);
                }
            }, function () {
                if (self.dead || self.opened != number) return;
                silent();
                if (!changed || (self.last && self.episodes[0].contains(self.last))) return;
                // the cards of the season before would play that season
                self.episodes.empty();
                self.look = '';
                self.opened = 0;
            });
        },
        drawRanges: function (number, all) {
            var self = this, line = this.ranges.parent(), long = all.length > LONG, look = number + ':' + all.length;
            line.toggleClass('hide', !long);
            this.parts = long ? Math.ceil(all.length / PART) : 0;
            if (!long) return;
            if (this.ranges[0].tv_look != look) {
                this.ranges[0].tv_look = look;
                this.ranges.empty();
                for (var i = 0; i < this.parts; i++) (function (i) {
                    var chip = $('<div class="tv-chip selector">' + all[i * PART].episode_number + '–' + all[Math.min(all.length, (i + 1) * PART) - 1].episode_number + '</div>');
                    chip[0].tv_enter = function () { self.season(number, i); };
                    self.ranges.append(chip);
                })(i);
                this.bind(this.ranges);
            }
            var active = this.ranges.children().removeClass('active').eq(this.range).addClass('active')[0];
            line[0].tv_last = active;
            if (!this.last || !line[0].contains(this.last)) this.slide(line[0], active);
        },
        // past the last card of a range goes the next range
        edge: function (side, line) {
            if (!this.parts || line != this.episodes.parent()[0]) return;
            var to = this.range + (side == 'right' ? 1 : -1);
            if (to >= 0 && to < this.parts) this.season(this.opened, to, side == 'right' ? 'start' : 'end');
        },
        /* every dub from every source, grouped by language */
        panel: function () {
            var self = this, card = this.card, wide = {}, at = 0, rows;
            var box = $('<div class="tv-panel"><div class="tv-panel__title">Озвучення<span>Утримуйте OK, щоб додати студію в улюблені</span></div><div class="tv-panel__view"><div class="tv-panel__body"></div></div></div>');
            this.html.append(box);
            function close() { self.side = null; box.remove(); Lampa.Controller.toggle('content'); }

            function draw() {
                var s = self.found, now = settled(card, s), body = box.find('.tv-panel__body').empty();
                ['ua', 'ru', 'or'].forEach(function (lang) {
                    var list = s.options.filter(function (o) { return o.lang == lang; });
                    if (!list.length) return;
                    list = list.filter(liked).concat(list.filter(function (o) { return !liked(o); }));
                    body.append('<div class="tv-panel__lang">' + FLAG[lang] + '<span>' + LANG[lang] + '</span></div>');
                    list.forEach(function (o, i) {
                        if (i >= 6 && !wide[lang] && o != now) return;
                        var best = Math.max.apply(null, o.places.map(function (p) { return p.quality || 0; }));
                        var e = $('<div class="tv-voice selector' + (o == now ? ' active' : '') + '" data-key="' + esc(o.key) + '"><div>' + (liked(o) ? ICON.star : '') + esc(o.name) + '</div><div class="tv-voice__from">' + (best ? best + 'p, ' : '') + plural(o.places.length, 'джерело', 'джерела', 'джерел') + '</div></div>');
                        e.on('hover:long', function () {
                            store(STUDIOS, studioOf(o), liked(o) ? null : { name: o.name, at: Date.now() });
                            s.pick = '';
                            draw.key = o.key;
                            draw();
                            self.voices();
                        });
                        e.on('hover:enter', function () {
                            store(VOICE, keyOf(card), { key: o.key, lang: o.lang, name: o.name });
                            self.voices();
                            close();
                        });
                        body.append(e);
                    });
                    if (list.length > 7 && !wide[lang]) {
                        body.append($('<div class="tv-voice selector" data-key="more_' + lang + '"><div>Показати ще ' + (list.length - 6) + '</div></div>').on('hover:enter', function () { wide[lang] = true; draw(); }));
                    }
                });
                if (!s.done) body.append('<div class="tv-panel__wait">Перевіряю решту джерел…</div>');
                else if (!s.options.length) body.append('<div class="tv-panel__wait">' + (s.finder.offline ? OFFLINE : 'Жодне джерело поки не має цього відео') + '.</div>');
                rows = body.find('.selector').toArray();
                var key = draw.key, index = -1;
                rows.forEach(function (e, i) {
                    if (key ? e.getAttribute('data-key') == key : $(e).hasClass('active')) index = i;
                    $(e).on('hover:focus', function () { at = i; draw.key = e.getAttribute('data-key'); reveal(e); });
                });
                at = index >= 0 ? index : Math.min(at, Math.max(0, rows.length - 1));
                Lampa.Controller.collectionSet(box);
                if (rows[at]) Lampa.Controller.collectionFocus(rows[at], box);
            }
            function reveal(e) {
                var view = box.find('.tv-panel__view')[0], body = box.find('.tv-panel__body')[0];
                var y = Math.max(0, Math.min(body.scrollHeight - view.clientHeight, e.offsetTop - view.clientHeight / 2));
                body.style.transform = 'translate3d(0,' + -Math.round(y) + 'px,0)';
            }
            function step(d) { if (rows[at + d]) Lampa.Controller.collectionFocus(rows[at + d], box); }

            Lampa.Controller.add('tv_panel', { invisible: true, toggle: draw, up: function () { step(-1); }, down: function () { step(1); }, left: close, right: function () {}, back: close });
            this.side = function () { if (Lampa.Controller.enabled().name == 'tv_panel') draw(); };
            Lampa.Controller.toggle('tv_panel');
        },
        clean: function () { if (this.unlisten) this.unlisten(); }
    });

    // ── one title for tonight ──
    var Tonight = extend(function (object) {
        Screen.call(this, '');
        this.kind = object.kind;
        this.html.addClass('tv-title tv-evening');
    }, {
        create: function () {
            var self = this;
            this.activity.loader(true);
            pick(this.kind, function (list) { if (self.dead) return; self.list = list; self.next(); }, function () {
                if (self.dead) return;
                self.activity.loader(false);
                self.trouble(function () { self.create(); });
            });
        },
        next: function () {
            var self = this, item = this.list.shift();
            if (!item) {
                this.activity.loader(false);
                this.settled = true;
                this.last = null;
                this.body.html('<div class="tv-note">Більше варіантів немає. Загляньте сюди завтра.</div>');
                return this.top();
            }
            var media = isSerial(item.card) ? 'tv/' : 'movie/', busy = this.busy = {};
            function draw(full) { if (!self.dead && self.busy == busy) { self.busy = null; synopsis(full, function () { if (!self.dead) self.draw(full, item.why); }); } }
            tmdb(media + item.card.id, 'append_to_response=external_ids', draw, function () { draw(item.card); });
        },
        draw: function (card, why) {
            var self = this, serial = isSerial(card), again = this.last && this.last.tv_other;
            this.activity.loader(false);
            this.card = card;
            backdrop(this, card);
            this.body.html('<div class="tv-head"><div class="tv-why">' + esc(why) + '</div><h1' + (titleOf(card).length > 60 ? ' class="long longer"' : titleOf(card).length > 26 ? ' class="long"' : '') + '>' + esc(titleOf(card)) + '</h1>' +
                facts([yearOf(card), serial ? card.number_of_seasons && plural(card.number_of_seasons, 'сезон', 'сезони', 'сезонів') : runtime(card.runtime), genreNames(card, 2), rateOf(card) && '★ ' + rateOf(card)]) +
                '<p>' + esc(card.overview || '') + '</p><div class="tv-line tv-buttons"></div></div>');
            this.buttons = this.body.find('.tv-buttons');
            this.scores();
            this.button('tv-btn--main', ICON.play + 'Дивитися', function () { play(card); });
            var other = this.button('', 'Інший варіант', function () { self.pass(14); });
            other[0].tv_other = true;
            this.button('', 'Уже бачили', function () { setSeen(card, serial ? episodesOf(card) : [[0, 0]], true, function () {}); self.pass(3650); });
            this.button('', 'Докладніше', function () { openCard(card); });
            this.last = null;
            if (Lampa.Activity.own(this) && Lampa.Controller.enabled().name == 'content') { if (again) this.focus(other[0]); else this.top(); }
        },
        /* Not offered again for so many days */
        pass: function (days) {
            if (this.busy) return;
            store(PASSED, keyOf(this.card), { until: Date.now() + days * 86400000 });
            this.next();
        },
        // after the player: what was started has left the choice
        refresh: function () {},
        scores: Title.prototype.scores,
        button: Title.prototype.button
    });

    // ── grids: sections, people ──
    function grid(screen, cards, columns, options) {
        var last = screen.body.find('.tv-grid').last();
        cards.forEach(function (card) {
            if (!last.length || last.children().length >= columns) last = $('<div class="tv-line tv-grid" data-grid="1"></div>').appendTo(screen.body);
            var e = poster(card);
            attach(e, card, options);
            last.append(e);
            screen.bind(e);
        });
    }

    var SORT = [
        ['airing', 'Спершу онгоїнги', 'Потім решта популярного'], ['popular', 'Популярне'], ['best', 'Найвищий рейтинг', 'Найкраще за всі часи'], ['recent', 'Найкраще за 3 роки'],
        ['gems', 'Приховані перлини', 'Висока оцінка, але мало хто бачив'], ['fresh', 'Спершу нові']
    ];
    // few votes make a random 10.0, so ratings ask for enough of them; rare: topics with few votes at TMDB
    var YEARS = [['', 'Будь-який рік']], THIS = new Date().getFullYear();
    [0, 1, 2].forEach(function (n) { YEARS.push([(THIS - n) + '-' + (THIS - n), String(THIS - n)]); });
    YEARS.push(['2020-2029', '2020-ті'], ['2010-2019', '2010-ті'], ['2000-2009', '2000-ні'], ['1990-1999', '90-ті'], ['1980-1989', '80-ті'], ['1900-1979', 'До 1980']);
    var LANDS = [['', 'Будь-яка країна'], ['UA', 'Україна'], ['US', 'США'], ['GB', 'Велика Британія'], ['KR', 'Південна Корея'], ['JP', 'Японія'], ['FR', 'Франція'], ['DE', 'Німеччина'],
        ['ES', 'Іспанія'], ['IT', 'Італія'], ['PL', 'Польща'], ['TR', 'Туреччина'], ['SE', 'Швеція'], ['DK', 'Данія'], ['CN', 'Китай'], ['IN', 'Індія'], ['CA', 'Канада'], ['AU', 'Австралія']];
    var LENGTHS = [['', 'Будь-яка тривалість'], ['1-90', 'До 1,5 години'], ['1-120', 'До 2 годин'], ['120-999', 'Понад 2 години']];
    function named(list, id) { return list.filter(function (o) { return o[0] == id; })[0][1]; }
    /* Narrows params by the chosen filters. Sorting may have set dates already, and TMDB takes one value of each */
    function narrow(params, f, media, date) {
        if (f.land) params += '&with_origin_country=' + f.land;
        if (f.length && media == 'movie') params += '&with_runtime.gte=' + f.length.split('-')[0] + '&with_runtime.lte=' + f.length.split('-')[1];
        // the popular short films are mostly obscure erotica without it
        if (f.length && media == 'movie' && !/vote_count/.test(params)) params += '&vote_count.gte=100';
        if (f.year) {
            var from = f.year.split('-')[0] + '-01-01', to = f.year.split('-')[1] + '-12-31';
            params = params.replace(new RegExp('&' + date + '\\.(gte|lte)=([0-9-]+)', 'g'), function (all, side, day) {
                if (side == 'lte' && day < to) to = day;
                return '';
            }) + '&' + date + '.gte=' + from + '&' + date + '.lte=' + to;
        }
        return params;
    }
    function sorting(id, media, date, rare) {
        var now = new Date(), many = media == 'tv' ? 300 : 1500;
        if (rare) many = Math.round(many / (rare === true ? 5 : rare));
        if (id == 'best') return '&sort_by=vote_average.desc&vote_count.gte=' + many;
        if (id == 'recent') return '&sort_by=vote_average.desc&vote_count.gte=' + Math.round(many / 3) + '&' + date + '.gte=' + (now.getFullYear() - 3) + now.toISOString().slice(4, 10);
        if (id == 'gems') return '&sort_by=vote_average.desc&vote_average.gte=7.2&vote_count.gte=' + Math.round(many / 5) + '&vote_count.lte=' + many;
        if (id == 'fresh') return '&sort_by=' + date + '.desc&vote_count.gte=10&' + date + '.lte=' + now.toISOString().slice(0, 10);
        return '&sort_by=popularity.desc';
    }

    var Section = extend(function (object) {
        Screen.call(this, object.section);
        this.id = object.section;
        this.chip = 0;
        this.sort = CHIPS[object.section].sort || 'popular';
    }, {
        create: function () {
            var self = this, conf = CHIPS[this.id], name = conf.title || SECTIONS.filter(function (s) { return s.id == self.id; })[0].title;
            this.body.addClass('tv-page').html('<div class="tv-page__head"><h1>' + name + '</h1></div><div class="tv-line"><div class="tv-track tv-chips"></div></div>');
            var box = this.body.find('.tv-chips');
            this.order = $('<div class="tv-chip tv-chip--order selector"></div>');
            this.order[0].tv_enter = function () {
                choice('Сортування', SORT.filter(function (o) { return o[0] != 'airing' || self.media() == 'tv'; }).map(function (o) { return { title: o[1], subtitle: o[2], selected: o[0] == self.sortId(), run: function () { self.sort = o[0]; self.reset(); } }; }));
            };
            box.append(this.order);
            this.filter = {};
            this.filters = $('<div class="tv-chip tv-chip--order selector"></div>');
            this.filters[0].tv_enter = function () { self.choose(); };
            box.append(this.filters);
            conf.chips.forEach(function (c, i) {
                var chip = $('<div class="tv-chip selector">' + c[0] + '</div>');
                chip[0].tv_enter = function () { self.chip = i; self.reset(); };
                box.append(chip);
            });
            this.bind(this.body);
            this.reset();
        },
        choose: function (changed) {
            var self = this, f = this.filter, film = this.media() == 'movie';
            function pick(field, title, list) {
                return { title: named(list, f[field] || ''), run: function () {
                    choice(title, list.map(function (o) { return { title: o[1], selected: o[0] == (f[field] || ''), run: function () { f[field] = o[0]; self.reset(); setTimeout(function () { self.choose(); }, 10); } }; }), function () { self.choose(); });
                } };
            }
            choice('Фільтри', [
                pick('year', 'Рік', YEARS), pick('land', 'Країна', LANDS)
            ].concat(film ? [pick('length', 'Тривалість', LENGTHS)] : [], this.active() ? [{ title: 'Скинути фільтри', run: function () { self.filter = {}; self.reset(); } }] : []));
        },
        active: function () { var f = this.filter; return (f.year ? 1 : 0) + (f.land ? 1 : 0) + (f.length && this.media() == 'movie' ? 1 : 0); },
        /* TMDB counts a film in when any of its cuts fits, more than half of "up to 1.5 hours" were longer */
        measured: function (cards, ok) {
            var edge = this.filter.length.split('-'), fit = [], left = cards.length;
            if (!left) return ok([]);
            cards.forEach(function (card, i) {
                function done(full) { if (full && full.runtime >= +edge[0] && full.runtime <= +edge[1]) fit[i] = card; if (!--left) ok(fit.filter(Boolean)); }
                tmdb('movie/' + card.id, '', done, function () { done(); });
            });
        },
        media: function () { var conf = CHIPS[this.id]; return conf.chips[this.chip][2] || conf.media; },
        sortId: function () { return this.sort == 'airing' && this.media() != 'tv' ? 'popular' : this.sort; },
        reset: function () {
            var self = this;
            this.body.find('.tv-grid,.tv-note,.tv-trouble').remove();
            this.body.find('.tv-chip').not('.tv-chip--order').removeClass('active').eq(this.chip).addClass('active');
            this.order.html(ICON.sort + SORT.filter(function (o) { return o[0] == self.sortId(); })[0][1]);
            var on = this.active();
            this.filters.html(ICON.filter + 'Фільтри' + (on ? ': ' + on : '')).toggleClass('on', !!on);
            this.page = 0;
            this.total = 1;
            this.rest = false;   // the ongoing ones are over
            this.seen = {};
            this.turn = (this.turn || 0) + 1;
            this.busy = false;
            this.end();
        },
        end: function () {
            var self = this, conf = CHIPS[this.id], c = conf.chips[this.chip], media = c[2] || conf.media, turn = this.turn;
            if (this.busy || this.page >= this.total) return;
            this.busy = true;
            var order = this.sortId(), first = order == 'airing' && !this.rest && c[3] != ongoing;
            var params = conf.base, date = media == 'tv' ? 'first_air_date' : 'primary_release_date';
            if (c[1]) params = /with_genres=/.test(params.replace('without_genres', '')) ? params.replace(/(^|&)with_genres=(\d+)/, '$1with_genres=$2,' + c[1]) : params + '&with_genres=' + c[1];
            if (c[3]) params += '&' + (typeof c[3] == 'function' ? c[3]() : c[3]);
            if (this.filter.length) params = params.replace('&with_runtime.gte=50', '');
            params = params.replace(/^&/, '') + narrow(sorting(order, media, date, this.filter.land && this.filter.land != 'US' ? 30 : conf.rare) + (first ? '&' + ongoing() : ''), this.filter, media, date);
            tmdb('discover/' + media, params + '&page=' + (this.page + 1), function (json) {
                if (self.dead || self.turn != turn) return;
                self.busy = false;
                self.page++;
                self.total = Math.min(json.total_pages || 1, 100);
                if (first && self.page >= self.total) { self.rest = true; self.page = 0; self.total = 1; }
                var cards = (json.results || []).filter(function (card) {
                    return card.poster_path && card.original_language != conf.skip && !self.seen[card.id] && (self.seen[card.id] = true);
                });
                self.busy = true;
                if (self.filter.length && media == 'movie') self.measured(cards, function (fit) { if (!self.dead && self.turn == turn) draw(fit); });
                else draw(cards);
                function draw(cards) {
                    grid(self, cards, 5);
                    shown();
                }
                function shown() {
                    self.busy = false;
                    var count = self.body.find('.tv-grid .tv-card').length;
                    if (count < 15 && (first && self.rest || self.filter.length && self.page < Math.min(self.total, 6))) return self.end();
                    if (!count) self.body.append('<div class="tv-note">Тут поки порожньо</div>');
                    if (!self.last && Lampa.Activity.own(self)) self.top();
                }
            }, function () {
                if (self.dead || self.turn != turn) return;
                self.busy = false;
                if (!self.page) self.trouble(function () { self.reset(); });
            });
        },
        top: function () { var first = this.body.find('.tv-grid .selector')[0] || this.body.find('.selector')[0]; this.focus(first); },
        back: function () { if (this.home() || !this.html.hasClass('tv--scrolled')) Lampa.Activity.backward(); else this.top(); }
    });

    var Person = extend(function (object) { Screen.call(this, ''); this.person = object.person; }, {
        create: function () {
            var self = this;
            this.body.addClass('tv-page').html('<div class="tv-page__head"><h1>' + esc(this.person.name) + '</h1></div>');
            tmdb('person/' + this.person.id + '/combined_credits', '', function (json) {
                if (self.dead) return;
                var seen = {};
                grid(self, (json.cast || []).filter(function (c) {
                    return c.poster_path && !c.adult && genreIds(c).indexOf(10767) < 0 && !seen[c.media_type + c.id] && (seen[c.media_type + c.id] = true);
                }).sort(function (a, b) { return b.vote_count - a.vote_count; }).slice(0, 60), 5);
                self.settled = true;
                if (Lampa.Activity.own(self)) self.top();
            }, function () { self.trouble(function () { self.create(); }); });
        }
    });

    // ── franchises: all films of one story, in the order they came out ──
    function flat(groups) { return groups.reduce(function (all, g) { return all.concat(g.films); }, []); }
    /* ok([{name, films}]), a group per collection; fail only when nothing came */
    function sagaParts(saga, ok, fail) {
        var groups = [], used = {};
        (function next(i) {
            var id = saga[2][i];
            if (!id) return groups.length ? ok(groups) : fail && fail();
            function put(name, list) {
                var films = list.filter(function (c) { return c.poster_path && !c.adult && !used[c.id] && (used[c.id] = true); })
                    .sort(function (a, b) { return (a.release_date || '9') < (b.release_date || '9') ? -1 : 1; });
                if (films.length) groups.push({ name: name, films: films });
                next(i + 1);
            }
            function lost() { next(i + 1); }
            if (typeof id == 'number') return tmdb('collection/' + id, '', function (json) { put(String(json.name || '').split('|')[0].trim(), json.parts || []); }, lost);
            var all = [];   // the keyword is also on the films about the making
            (function page(n) {
                tmdb('discover/movie', 'with_companies=420&with_runtime.gte=60&sort_by=primary_release_date.asc&with_keywords=' + id + '&page=' + n, function (json) {
                    all = all.concat((json.results || []).filter(function (c) { return genreIds(c).indexOf(99) < 0 && !/podcast/i.test(c.title); }));
                    if (n < Math.min(json.total_pages || 1, 5)) page(n + 1); else put('', all);
                }, lost);
            })(1);
        })(0);
    }
    /* Numbers for sorting, of all the collections of a franchise together */
    function sagaFacts(sets) {
        if (!sets.length) return null;
        var f = { sum: 0, votes: 0, first: 9999, last: '', count: 0 };
        sets.forEach(function (c) {
            f.sum += c[4] * c[5]; f.votes += c[5]; f.count += c[8];
            if (c[6] < f.first) f.first = c[6];
            if (c[7] > f.last) f.last = c[7];
        });
        f.rating = f.votes ? f.sum / f.votes : 0;
        f.rank = (f.sum + 2000 * 6.5) / (f.votes + 2000);   // a few votes do not make the best one
        return f;
    }
    function less(a, b) { return a < b ? -1 : a > b ? 1 : 0; }
    /* id, title, subtitle, order, what the card says */
    var SAGA_SORT = [
        ['known', 'Найвідоміші'],
        ['best', 'Найвищий рейтинг', 'Середня оцінка всіх частин', function (a, b) { return b.rank - a.rank; }],
        ['fresh', 'Спершу нові', 'За датою останньої частини', function (a, b) { return less(b.last, a.last); }, function (f) { return 'Остання частина: ' + f.last.slice(0, 4); }],
        ['old', 'Спершу класика', 'За роком першої частини', function (a, b) { return a.first - b.first; }, function (f) { return 'Перша частина: ' + f.first; }],
        ['long', 'Найбільше частин', '', function (a, b) { return b.count - a.count || b.votes - a.votes; }],
        ['name', 'За абеткою']
    ];
    var PART_SORT = [
        ['', 'За порядком виходу'],
        ['best', 'Найвищий рейтинг', '', function (a, b) { return (b.vote_count ? b.vote_average : 0) - (a.vote_count ? a.vote_average : 0); }],
        ['fresh', 'Спершу нові', '', function (a, b) { return less(b.release_date || '9', a.release_date || '9'); }]
    ];
    function sortBy(list, id) { return list.filter(function (o) { return o[0] == id; })[0]; }
    function sortMenu(list, now, ok) {
        choice('Сортування', list.map(function (o) { return { title: o[1], subtitle: o[2], selected: o[0] == now, run: function () { ok(o[0]); } }; }));
    }
    /* ok(every franchise); without the file only those put together by hand */
    function allSagas(ok) {
        if (allSagas.list) return ok(allSagas.list);
        function join() {
            var known = {}, used = {};
            (window.TVSagas || []).forEach(function (c) { known[c[0]] = c; });
            var list = SAGAS.map(function (s) {
                s[2].forEach(function (id) { used[id] = true; });
                var own = known[s[2][0]];
                if (own) { s[3] = own[2]; s[4] = own[3]; }
                s[5] = sagaFacts(s[2].map(function (id) { return known[id]; }).filter(Boolean));
                return s;
            });
            (window.TVSagas || []).forEach(function (c) { if (!used[c[0]]) list.push(['c' + c[0], c[1], [c[0]], c[2], c[3], sagaFacts([c])]); });
            if (window.TVSagas) allSagas.list = list;
            ok(list);
        }
        if (window.TVSagas) join(); else Lampa.Utils.putScriptAsync([BASE + 'tv-sagas.js'], join, join);
    }
    function sagaCard(saga, note) {
        var e = wide({ title: saga[1] }, note);
        e[0].tv_saga = saga;
        e[0].tv_enter = function () { Lampa.Activity.push({ component: 'tv_saga', saga: saga, url: '', title: saga[1], page: 1 }); };
        return e;
    }
    /* One after another: the server counts requests */
    function sagaPictures(screen, elems) {
        (function next(i) {
            var elem = elems[i];
            if (screen.dead || !elem) return;
            if (!elem.tv_saga) return next(i + 1);
            function draw(card) { if (card && card.backdrop_path) $(elem).css('background-image', 'url("' + image(card.backdrop_path, 'w780') + '")'); next(i + 1); }
            if (elem.tv_saga[3]) { draw({ backdrop_path: elem.tv_saga[3] }); return; }
            var id = elem.tv_saga[2][0];
            if (typeof id == 'number') tmdb('collection/' + id, '', draw, function () { next(i + 1); });
            else sagaParts(elem.tv_saga, function (groups) { draw(flat(groups).sort(function (a, b) { return b.vote_count - a.vote_count; })[0]); }, function () { next(i + 1); });
        })(0);
    }

    var Sagas = extend(function () { Screen.call(this, ''); this.settled = true; this.genre = 0; this.sort = 'known'; }, {
        kinds: [['Усі', 0], ['Бойовики', 28], ['Фантастика', 878], ['Фентезі', 14], ['Пригоди', 12], ['Мультфільми', 16], ['Комедії', 35], ['Жахи', 27], ['Трилери', 53], ['Кримінал', 80], ['Драми', 18], ['Сімейні', 10751]],
        create: function () {
            var self = this;
            this.body.addClass('tv-page').html('<div class="tv-page__head"><h1>Франшизи</h1></div><div class="tv-line"><div class="tv-track tv-chips"></div></div>');
            this.order = $('<div class="tv-chip tv-chip--order selector"></div>').appendTo(this.body.find('.tv-chips'));
            this.order[0].tv_enter = function () { if (self.list) sortMenu(SAGA_SORT, self.sort, function (id) { self.sort = id; self.reset(); }); };
            this.order.html(ICON.sort + SAGA_SORT[0][1]);
            this.kinds.forEach(function (k) {
                var chip = $('<div class="tv-chip selector">' + k[0] + '</div>');
                chip[0].tv_enter = function () { self.genre = k[1]; self.reset(); };
                self.body.find('.tv-chips').append(chip);
            });
            this.bind(this.body);
            allSagas(function (list) {
                if (self.dead) return;
                self.list = list;
                self.reset();
                if (Lampa.Activity.own(self) && Lampa.Controller.enabled().name == 'content') self.top();
            });
        },
        reset: function () {
            var self = this;
            this.body.find('.tv-grid').remove();
            var by = sortBy(SAGA_SORT, this.sort);
            this.order.html(ICON.sort + by[1]);
            this.body.find('.tv-chip').not('.tv-chip--order').each(function (i) { $(this).toggleClass('active', self.kinds[i][1] == self.genre); });
            this.rest = this.list.filter(function (s) { return (!self.genre || (s[4] || []).indexOf(self.genre) >= 0) && (!by[3] || s[5]); });
            if (by[3]) this.rest.sort(function (a, b) { return by[3](a[5], b[5]); });
            if (this.sort == 'name') this.rest.sort(function (a, b) { return a[1].localeCompare(b[1], 'uk'); });
            this.end();
        },
        end: function () {
            var by = sortBy(SAGA_SORT, this.sort), line, cards = (this.rest || []).splice(0, 24).map(function (s) {
                var f = s[5];
                return sagaCard(s, f && (by[4] ? by[4](f) : plural(f.count, 'фільм', 'фільми', 'фільмів') + ', ★ ' + f.rating.toFixed(1)));
            });
            for (var i = 0; i < cards.length; i++) {
                if (i % 4 == 0) line = $('<div class="tv-line tv-grid" data-grid="1"></div>').appendTo(this.body);
                line.append(this.bind(cards[i]));
            }
            sagaPictures(this, cards.map(function (c) { return c[0]; }));
        },
        top: function () { this.focus(this.body.find('.tv-grid .selector')[0] || this.html.find('.tv-nav .selector')[0]); },
        back: function () { if (this.home() || !this.html.hasClass('tv--scrolled')) Lampa.Activity.backward(); else this.top(); }
    });

    var Saga = extend(function (object) {
        Screen.call(this, '');
        this.saga = object.saga;
        this.sort = '';
    }, {
        create: function () {
            var self = this;
            this.body.addClass('tv-page').html('<div class="tv-page__head"><h1>' + esc(this.saga[1]) + '</h1></div>');
            this.activity.loader(true);
            sagaParts(this.saga, function (groups) {
                if (self.dead) return;
                self.shorts(groups, function (groups) {
                    if (self.dead) return;
                    self.activity.loader(false);
                    self.groups = groups;
                    self.draw();
                    if (Lampa.Activity.own(self) && Lampa.Controller.enabled().name == 'content') self.top();
                });
            }, function () {
                if (self.dead) return;
                self.activity.loader(false);
                self.trouble(function () { self.create(); });
            });
        },
        /* TMDB keeps short extras among the films; they go last and are not offered as the next part */
        shorts: function (groups, ok) {
            var all = flat(groups), left = all.length, short = {};
            if (left > 30) return ok(groups);   // the list by keyword has none
            all.forEach(function (card) {
                function done(full) {
                    if (full && full.runtime && full.runtime < 45) short[card.id] = true;
                    if (--left) return;
                    var extra = all.filter(function (c) { return short[c.id]; });
                    if (!extra.length || extra.length == all.length) return ok(groups);
                    groups.forEach(function (g) { g.films = g.films.filter(function (c) { return !short[c.id]; }); });
                    ok(groups.filter(function (g) { return g.films.length; }).concat({ name: 'Короткометражні', films: extra, extra: true }));
                }
                tmdb('movie/' + card.id, '', done, function () { done(); });
            });
        },
        draw: function () {
            var self = this, films = flat(this.groups.filter(function (g) { return !g.extra; })).filter(function (c) { return c.release_date && !premiere(c); });
            var left = films.filter(function (c) { return road(c).percent < WATCHED; }), next = left[0], started = next && road(next).percent > 0;
            this.body.children().not('.tv-page__head').remove();
            var by = sortBy(PART_SORT, this.sort), buttons = $('<div class="tv-line tv-buttons"></div>'), groups = this.groups;
            if (next) $('<div class="tv-btn tv-btn--main selector">' + ICON.play + esc((started || left.length < films.length ? 'Далі: ' : 'Почати: ') + titleOf(next)) + '</div>').appendTo(buttons)[0].tv_enter = function () { play(next); };
            $('<div class="tv-btn selector">' + ICON.sort + by[1] + '</div>').appendTo(buttons)[0].tv_enter = function () { sortMenu(PART_SORT, self.sort, function (id) { self.sort = id; self.refresh(); }); };
            this.body.append(this.bind(buttons));
            // another order is for the whole franchise, not for each of its series
            if (by[3]) groups = [{ name: '', films: flat(groups.filter(function (g) { return !g.extra; })).sort(by[3]) }].concat(groups.filter(function (g) { return g.extra; }));
            this.body.append('<div class="tv-saga__note">' + (left.length < films.length ? 'Переглянуто ' + (films.length - left.length) + ' з ' + films.length : plural(films.length, 'фільм', 'фільми', 'фільмів')) + '</div>');
            groups.forEach(function (g) {
                if (groups.length > 1 && g.name && (g.name != self.saga[1] || g.extra)) self.body.append('<div class="tv-row__title tv-saga__title">' + esc(g.name) + '</div>');
                var before = self.body.find('.tv-grid').length;
                for (var i = 0; i < g.films.length; i += 5) {
                    self.body.append('<div class="tv-line tv-grid" data-grid="1"></div>');
                    grid(self, g.films.slice(i, i + 5), 5, { after: function () { self.refresh(); } });
                }
                self.body.find('.tv-grid').slice(before).find('.tv-card').each(function () {
                    var card = this.tv_card, seen = road(card).percent;
                    if (!card.release_date || premiere(card)) $(this).find('.tv-card__note').text(premiere(card) || 'Ще не вийшов');
                    else if (seen >= WATCHED) $(this).find('.tv-card__note').text(yearOf(card) + ', переглянуто');
                });
            });
        },
        // a film may have been watched meanwhile
        refresh: function () {
            if (!this.groups) return;
            var at = this.last ? this.body.find('.selector').index(this.last) : -1, count = this.body.find('.selector').length;
            this.draw();
            var all = this.body.find('.selector');
            if (at >= 0) { this.last = all[Math.max(0, Math.min(at + all.length - count, all.length - 1))]; if (Lampa.Activity.own(this) && Lampa.Controller.enabled().name == 'content') this.focus(this.last); }
        },
        back: function () { if (this.home() || !this.html.hasClass('tv--scrolled')) Lampa.Activity.backward(); else this.top(); }
    });

    // ── my list: what is followed, bookmarked and watched ──
    var LISTS = [
        ['Серіали', 'Натисніть «Слідкувати» на картці серіалу, і він з’явиться тут.', function () { return saved('book').filter(isSerial); }],
        ['Фільми', 'Натисніть «У закладки» на картці фільму, і він з’явиться тут.', function () { return saved('book').filter(function (c) { return !isSerial(c); }); }],
        ['Історія', 'Тут буде все, що ви вмикали.', function () { return saved('history'); }]
    ];
    function saved(type) {
        return (Lampa.Favorite.get({ type: type }) || []).filter(function (c) { return c && c.id && (!c.source || c.source == 'tmdb' || c.source == 'cub'); });
    }
    var List = extend(function () { Screen.call(this, 'list'); this.tab = -1; this.settled = true; }, {
        create: function () {
            var self = this;
            this.body.addClass('tv-page').html('<div class="tv-page__head"><h1>Мій список</h1></div><div class="tv-line"><div class="tv-track tv-chips"></div></div>');
            this.chips = this.body.find('.tv-chips');
            LISTS.forEach(function (l, i) {
                var chip = $('<div class="tv-chip selector"></div>');
                chip[0].tv_enter = function () { self.tab = i; self.draw(); };
                self.chips.append(chip);
            });
            this.bind(this.chips);
            this.draw();
        },
        // something may have been added or removed on a card
        refresh: function () { if (this.chips && this.look != this.state()) this.draw(); },
        state: function () { return this.tab + ':' + LISTS.map(function (l) { return l[2]().map(keyOf).join(); }).join(';'); },
        draw: function () {
            var lists = LISTS.map(function (l) { return l[2](); }), inside = this.last && $(this.last).closest('.tv-grid').length;
            var at = inside ? this.body.find('.tv-grid .selector').index(this.last) : 0;
            if (this.tab < 0) this.tab = Math.max(0, lists.map(function (l) { return l.length > 0; }).indexOf(true));
            this.look = this.state();
            this.chips.children().each(function (i) { $(this).text(LISTS[i][0] + ' ' + lists[i].length); }).removeClass('active').eq(this.tab).addClass('active');
            this.body.find('.tv-grid,.tv-note').remove();
            this.rest = lists[this.tab];
            if (!this.rest.length) this.body.append('<div class="tv-note">' + LISTS[this.tab][1] + '</div>');
            do this.end(); while (this.rest.length && this.body.find('.tv-grid .selector').length <= at);
            if (inside) {
                var cards = this.body.find('.tv-grid .selector');
                this.last = cards[Math.min(at, cards.length - 1)] || this.chips.children('.active')[0];
            }
        },
        end: function () {
            var self = this;
            grid(this, this.rest.splice(0, 25), 5, { after: function () { self.refresh(); self.focus(self.last); } });
        },
        top: function () { this.focus(this.body.find('.tv-grid .selector')[0] || this.chips.children('.active')[0]); },
        back: function () { if (this.home() || !this.html.hasClass('tv--scrolled')) Lampa.Activity.backward(); else this.top(); }
    });

    // ── search ──
    var LAYOUT = ['абвгґд', 'еєжзиі', 'їйклмн', 'опрсту', 'фхцчшщ', 'ьюя’12', '345678', '90'];
    var LATIN = ['abcdef', 'ghijkl', 'mnopqr', 'stuvwx', 'yz1234', '567890'];
    var Search = extend(function () {
        Screen.call(this, 'search');
        this.text = '';
        this.kind = '';
        this.latin = false;
        this.html.addClass('tv-search');
    }, {
        create: function () {
            this.body.html('<div class="tv-keys"><h1>Пошук</h1><div class="tv-input"></div><div class="tv-keys__list"></div></div>');
            this.found = $('<div class="tv-view tv-found"><div class="tv-body"></div></div>').insertAfter(this.html.find('.tv-view'));
            this.list = this.found.find('.tv-body');
            this.keys();
            this.type('');
        },
        keys: function () {
            var self = this, box = this.body.find('.tv-keys__list').empty();
            (this.latin ? LATIN : LAYOUT).forEach(function (letters) {
                var line = $('<div class="tv-line tv-keys__row" data-grid="1" data-keys="1"></div>');
                letters.split('').forEach(function (ch) {
                    var key = $('<div class="tv-key selector">' + ch + '</div>');
                    key[0].tv_enter = function () { self.type(self.text + ch); };
                    line.append(key);
                });
                box.append(line);
            });
            var tools = $('<div class="tv-line tv-keys__row" data-keys="1"></div>');
            [['Пробіл', function () { self.type(self.text + ' '); }], ['Стерти', function () { self.type(self.text.slice(0, -1)); }],
                [this.latin ? 'Укр' : 'ABC', function () { self.latin = !self.latin; self.keys(); self.focus(self.body.find('.tv-key').last()[0]); }]].forEach(function (t) {
                var key = $('<div class="tv-key tv-key--wide selector">' + t[0] + '</div>');
                key[0].tv_enter = t[1];
                tools.append(key);
            });
            this.bind(box.append(tools));
        },
        type: function (text) {
            var self = this;
            this.text = text.replace(/^\s+/, '');
            this.kind = '';
            this.body.find('.tv-input').text(this.text || 'Почніть вводити назву').toggleClass('empty', !this.text);
            clearTimeout(this.timer);
            this.timer = setTimeout(function () { self.query(); }, this.text ? 350 : 0);
        },
        query: function () {
            var self = this, text = this.text.trim();
            if (text.length < 2) return tmdb('trending/all/week', '', function (json) { if (self.text.trim() == text) self.show(json.results || [], 'Часто дивляться'); });
            var cards = [], left = 2, lost = 0, q = 'query=' + encodeURIComponent(text);
            function got(json) {
                cards = cards.concat(json && json.results || []);
                if (!json) lost++;
                if (--left || self.dead || self.text.trim() != text) return;
                if (lost == 2) return self.list.empty().css('transform', '').append('<div class="tv-note">Пошук не відповідає. Перевірте інтернет і змініть запит, щоб спробувати ще.</div>');
                self.show(cards);
            }
            [1, 2].forEach(function (page) { tmdb('search/multi', q + '&page=' + page, got, function () { got(); }); });
        },
        show: function (cards, title) {
            var self = this, groups = {}, order = [];
            cards.forEach(function (card) {
                if (card.media_type == 'person' || card.adult || !(card.backdrop_path || card.poster_path)) return;
                var kind = title || { 'Фільм': 'Фільми', 'Серіал': 'Серіали', 'Мультфільм': 'Мультфільми', 'Документальний': 'Документальні' }[kindOf(card)] || kindOf(card);
                if (!groups[kind]) { groups[kind] = []; order.push(kind); }
                groups[kind].push(card);
            });
            this.list.empty().css('transform', '');
            if (!order.length) return this.list.append('<div class="tv-note">Нічого не знайшлося. Зітріть останню літеру або спробуйте оригінальну назву.</div>');
            if (!title && order.length > 1) {
                var chips = $('<div class="tv-line"><div class="tv-track tv-chips"></div></div>');
                [''].concat(order).forEach(function (kind) {
                    var count = kind ? groups[kind].length : order.reduce(function (n, k) { return n + groups[k].length; }, 0);
                    var chip = $('<div class="tv-chip selector' + (kind == self.kind ? ' active' : '') + '">' + (kind || 'Усе') + ' ' + count + '</div>');
                    chip[0].tv_enter = function () { self.kind = kind; self.show(cards); self.focus(self.list.find('.tv-chip.active')[0]); };
                    chips.children().append(chip);
                });
                this.list.append(chips);
            }
            order.forEach(function (kind) {
                if (self.kind && kind != self.kind) return;
                self.list.append('<div class="tv-row__title">' + kind + '</div>');
                for (var i = 0; i < groups[kind].length; i += 2) {
                    var line = $('<div class="tv-line tv-pair" data-grid="1"></div>');
                    groups[kind].slice(i, i + 2).forEach(function (card) {
                        var e = wide(card, [yearOf(card) || '', rateOf(card) ? '★ ' + rateOf(card) : ''].filter(Boolean).join(', '));
                        attach(e, card);
                        line.append(e);
                    });
                    self.list.append(line);
                }
            });
            this.bind(this.list);
        },
        /* two columns: the keyboard and the results */
        lines: function () {
            var all = Screen.prototype.lines.call(this), right = this.last && this.found[0].contains(this.last);
            return all.filter(function (line) { return line.hasAttribute('data-nav') || line.hasAttribute('data-keys') != right; });
        },
        edge: function (side) {
            var right = this.found[0].contains(this.last);
            if (side == 'right' && !right) {
                this.key = this.last;
                var first = this.list.find('.tv-pair .selector')[0];
                if (first) this.focus(first);
            } else if (side == 'left' && right) this.focus(this.key && document.body.contains(this.key) ? this.key : this.body.find('.tv-key')[0]);
        },
        scroll: function (line) { if (this.found[0].contains(line)) Screen.prototype.scroll.call(this, line); this.html.removeClass('tv--scrolled'); },
        back: function () { if (this.last && this.found[0].contains(this.last)) this.edge('left'); else Lampa.Activity.backward(); },
        clean: function () { clearTimeout(this.timer); }
    });

    // ── calendar: followed series from TMDB, anime from Mikai's public schedule (Japanese air dates, as the site shows them) ──
    var DAYS = ['Неділя', 'Понеділок', 'Вівторок', 'Середа', 'Четвер', 'П’ятниця', 'Субота'];
    var Calendar = extend(function () {
        Screen.call(this, 'calendar');
        this.day = -1;      // -1 is what was missed
        this.mine = true;
    }, {
        create: function () {
            var self = this;
            this.body.addClass('tv-page').html('<div class="tv-page__head"><h1>Розклад серій</h1></div><div class="tv-line"><div class="tv-chips tv-modes"></div></div><div class="tv-line tv-week"></div><div class="tv-day"></div>');
            this.activity.loader(true);
            var result, items;
            function both() { if (result && items && !self.dead) self.build(result, items); }
            load(MIKAI + 'schedule', function (json) { result = json.result || {}; both(); }, function () { self.offline = true; result = {}; both(); });
            news(function (list) { items = list; both(); });
        },
        build: function (result, items) {
            var self = this, all = [];
            this.activity.loader(false);
            for (var name in result) all = all.concat(result[name]);
            this.days = [];
            for (var i = 0; i < 7; i++) {
                var d = new Date(Date.now() + i * 86400000);
                var date = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
                this.days.push({ date: d, list: this.series(items, date).concat(all.filter(function (x) { return String(x.airing).slice(0, 10) == date; }).map(this.anime, this)).sort(function (a, b) { return a.time < b.time ? -1 : 1; }) });
            }
            this.missed = items.filter(function (item) { return item.missed.length; }).map(function (item) {
                return { time: missedText(item.missed), name: titleOf(item.card), note: (item.missed.length > 1 ? 'Остання вийшла ' : 'Вийшла ') + ago(item.at), img: image(item.card.poster_path, 'w185'), own: true, count: item.missed.length, enter: function () { catchUp(item); } };
            });
            ['Слідкую', 'Усе'].forEach(function (title, i) {
                var chip = $('<div class="tv-chip selector">' + title + '</div>');
                chip[0].tv_enter = function () { self.mine = i == 0; self.draw(); };
                self.body.find('.tv-modes').append(chip);
            });
            [-1].concat(this.days.map(function (d, i) { return i; })).forEach(function (i) {
                var day = self.days[i], week = day && day.date.getDay();
                var e = $('<div class="tv-date selector"><span>' + (!day ? 'Пропущене' : i ? ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'][week] : 'Сьогодні') + '</span><b>' + (day ? day.date.getDate() : '') + '</b><span></span></div>');
                e[0].tv_enter = function () { self.day = i; self.draw(); };
                self.body.find('.tv-week').append(e);
            });
            if (!this.missed.length) this.day = 0;
            this.bind(this.body);
            this.draw();
            this.last = null;
            if (Lampa.Activity.own(this) && Lampa.Controller.enabled().name == 'content') this.focus(this.body.find('.tv-date.active')[0]);
        },
        /* Mikai lists the same anime with times, so a followed anime is taken from there */
        series: function (items, date) {
            var out = [];
            items.forEach(function (item) {
                if (isAnime(item.card)) return;
                item.coming.concat(item.missed).forEach(function (ep) {
                    if (ep.date == date) out.push({ time: '', name: titleOf(item.card), note: 'Сезон ' + ep.season + ', серія ' + ep.episode, img: image(item.card.poster_path, 'w185'), own: true, enter: function () { openCard(item.card); } });
                });
            });
            return out;
        },
        anime: function (x) {
            var names = x.anime.details.names, media = x.anime.media, mine = this.names || (this.names = this.own());
            return {
                time: String(x.airing).slice(11, 16), name: names.name, note: 'Серія ' + x.episode,
                img: 'https://images.mikai.me/poster/small/' + (media.uaPoster ? media.uaPoster.posterUid : media.posterUid) + '.webp',
                own: [names.name, names.nameEnglish, names.nameNative].some(function (n) { return n && mine[window.TVSources.norm(n.replace(/\s*\d+\s*сезон.*$/i, ''))]; }),
                enter: function () {
                    matchAnime([names.nameEnglish, names.nameNative, names.name], 0, function (card) {
                        if (card) openCard(card); else Lampa.Noty.show('Цього аніме немає в TMDB');
                    });
                }
            };
        },
        own: function () {
            var names = {};
            followed().forEach(function (card) { [titleOf(card), originalOf(card)].forEach(function (n) { if (n) names[window.TVSources.norm(n)] = true; }); });
            return names;
        },
        draw: function () {
            var self = this, late = this.day < 0, day = this.days[this.day], box = this.body.find('.tv-day').empty();
            function shown(list) { return list.filter(function (x) { return !self.mine || x.own; }); }
            this.body.find('.tv-modes .tv-chip').removeClass('active').eq(this.mine ? 0 : 1).addClass('active');
            this.body.find('.tv-date').removeClass('active').eq(this.day + 1).addClass('active').end().each(function (i) {
                var n = i ? shown(self.days[i - 1].list).length : self.missed.reduce(function (sum, x) { return sum + x.count; }, 0);
                if (!i) $(this).find('b').text(n);
                $(this).find('span').last().text(i ? plural(n, 'серія', 'серії', 'серій') : plural(n, 'серія', 'серії', 'серій').replace(/^\d+\s*/, ''));
            });
            box.append('<div class="tv-row__title">' + (late ? 'Ви пропустили' : DAYS[day.date.getDay()] + ', ' + day.date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })) + '</div>');
            var line, list = late ? this.missed : shown(day.list);
            list.forEach(function (x, i) {
                if (i % 3 == 0) line = $('<div class="tv-line tv-airs" data-grid="1"></div>').appendTo(box);
                var e = $('<div class="tv-air selector"><div class="tv-air__img"' + cover(x.img) + '></div><div class="tv-air__text">' + (x.time ? '<b>' + esc(x.time) + '</b>' : '') + '<div class="tv-air__name">' + esc(x.name) + '</div><div>' + esc(x.note) + (x.own && !late && !self.mine ? ', слідкую' : '') + '</div></div></div>');
                e[0].tv_enter = x.enter;
                line.append(e);
            });
            if (!list.length) box.append('<div class="tv-note">' + (late ? 'Нічого не пропущено.' : this.mine ? 'Цього дня не виходить нічого з того, за чим ви слідкуєте.' : this.offline ? 'Mikai зараз не відповідає. Спробуйте пізніше.' : 'Цього дня нових серій немає.') + '</div>');
            this.bind(box);
        }
    });

    // ── look: sizes are pixels of a 1920-wide screen ──
    var CSS = [
        'body.tv-on .head,body.tv-on .wrap__left,body.tv-on .menu,body.tv-on .navigation-bar,body.tv-on .background{display:none!important}',
        'body.tv-on .wrap,body.tv-on .wrap__content,body.tv-on .activitys,body.tv-on .activity,body.tv-on .activity__body{padding:0!important;margin:0!important;transform:none!important;will-change:auto!important;width:100%!important;max-width:none!important}',
        '.tv{position:fixed;top:0;left:0;width:100vw;height:100vh;overflow:hidden;background:#0b0c10;color:#fff;font:500 32px/1.3 Onest,system-ui,sans-serif}',
        '.tv *{box-sizing:border-box}.tv .hide{display:none!important}',
        '.tv h1{margin:0;font-size:84px;line-height:1.02;font-weight:800;letter-spacing:-2px}.tv p{margin:0;font-size:36px;line-height:1.35;font-weight:400}',
        '.tv-bg,.tv-bg__img{position:absolute;top:0;left:0;right:0;bottom:0}.tv-bg__img{background-size:cover;background-position:center 20%;opacity:0;transition:opacity .4s}.tv-bg__img.show{opacity:1}',
        '.tv-bg{z-index:0;overflow:hidden}.tv-view{z-index:2}.tv-bg:after{content:"";position:absolute;top:0;left:0;right:0;bottom:0;z-index:1;background:linear-gradient(0deg,#0b0c10 6%,rgba(11,12,16,.6) 45%,rgba(11,12,16,.1) 78%),linear-gradient(90deg,rgba(11,12,16,.85),rgba(11,12,16,0) 66%);transition:background .3s}',
        '.tv--scrolled .tv-bg{opacity:.25}',
        '.tv-view{position:absolute;top:0;left:0;right:0;bottom:0;overflow:hidden}.tv-body{position:relative;transition:transform .28s}.tv-track{display:flex;position:relative;transition:transform .28s}',
        // navigation
        '.tv-nav{position:absolute;z-index:5;top:44px;left:0;right:0;display:flex;justify-content:center;transition:opacity .2s}.tv--scrolled .tv-nav:not(.on){opacity:0}',
        '.tv-nav__list{display:flex;margin-right:240px;padding:8px;border-radius:40px;background:rgba(12,14,20,.62)}.tv-nav__item{padding:0 22px;height:60px;line-height:60px;border-radius:32px;font-size:30px;font-weight:600;margin-right:4px}.tv-nav__item:last-child{margin-right:0}',
        '.tv-nav__icons{position:absolute;right:80px;top:8px;display:flex}.tv-nav__icon{width:60px;height:60px;border-radius:30px;margin-left:10px;display:flex;align-items:center;justify-content:center;background:rgba(12,14,20,.62);position:relative}.tv-badge{position:absolute;right:-8px;top:-8px;min-width:34px;height:34px;padding:0 8px;border-radius:17px;background:#e5484d;color:#fff;font-size:22px;line-height:34px;font-weight:700;text-align:center}.tv-nav__icon svg{width:30px;height:30px}',
        '.tv-nav .active{background:#fff;color:#0b0c10}.tv-nav__me{position:absolute;left:80px;top:2px;width:72px;height:72px;border-radius:36px;background:#2d313d center/cover}',
        // notices
        '.tv-notice__line{margin-bottom:18px}.tv-notice{display:flex;align-items:center;padding:18px;border-radius:26px;background:rgba(255,255,255,.08)}.tv .tv-notice.focus{transform:scale(1.015)}.tv-notice__img{flex:none;width:210px;height:118px;margin-right:28px;border-radius:16px;background:#22252f center/cover}.tv-notice__text{flex:1 1 0;min-width:0;font-size:32px}.tv-notice__text b{display:block;margin-bottom:6px;font-size:36px;line-height:1.2;font-weight:800}.tv-notice.new b:before{content:"";display:inline-block;width:16px;height:16px;margin-right:16px;border-radius:8px;background:#e5484d;vertical-align:middle}.tv-notice__when{flex:none;padding:0 14px;font-size:30px}',
        '.tv-saga{padding-top:36px}.tv-saga .tv-track{min-height:236px}',
        // ongoing and followed
        '.tv-card__mark{position:absolute;z-index:1;right:14px;top:14px;width:48px;height:48px;border-radius:24px;display:flex;align-items:center;justify-content:center;background:#fff;color:#0b0c10}.tv-card__mark .tv-ico{width:30px;height:30px;margin:0}',
        '.tv-card--airing:before{content:"Виходить";position:absolute;z-index:1;left:14px;top:14px;height:44px;padding:0 16px;border-radius:22px;background:#1f9d55;color:#fff;font-size:26px;line-height:44px;font-weight:700}',
        // owner
        '.tv-owner .tv-body{height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}.tv-owner p{margin-top:22px}.tv-faces{display:flex;justify-content:center;margin-top:80px}.tv-face{width:340px;margin:0 22px;padding:30px 10px;border-radius:32px}.tv-face__img{width:230px;height:230px;margin:0 auto 30px;border-radius:50%;background:#2d313d center/cover;font-size:120px;line-height:220px;font-weight:500}.tv-face__name{font-size:44px;line-height:1.15;font-weight:800}',
        // focus
        '.tv .selector{transition:transform .18s,box-shadow .18s}.tv .selector.focus{box-shadow:0 0 0 4px #0b0c10,0 0 0 9px #fff;transform:scale(1.05);position:relative;z-index:2}',
        '.tv .tv-card.focus{box-shadow:0 0 0 5px #fff,0 24px 48px rgba(0,0,0,.55);transform:scale(1.07)}',
        // cards
        '.tv-card{position:relative;flex:none;border-radius:18px;overflow:hidden;background:#22252f center/cover no-repeat}.tv-card__shade{position:absolute;top:0;left:0;right:0;bottom:0;background:linear-gradient(0deg,rgba(0,0,0,.85),rgba(0,0,0,0) 65%)}',
        '.tv-card--wide{width:420px;height:236px;margin-right:32px}.tv-card--poster{width:323px;height:484px;margin-right:36px}.tv-card--poster:last-child{margin-right:0}.tv-card--ep{width:350px;height:197px;margin-right:28px}.tv-card--ep.soon{opacity:.55}',
        '.tv-card__text{position:absolute;left:18px;right:18px;bottom:16px}.tv-card__text--bar{bottom:36px}.tv-card__name{font-size:32px;line-height:1.12;font-weight:700;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.tv-card__note{margin-top:5px;font-size:30px;line-height:1.2;font-weight:500}',
        '.tv-service{display:flex;align-items:center;justify-content:center}.tv-service div{width:250px;height:110px;background:center/contain no-repeat}',
        '.tv-card--ep .tv-card__text{display:flex;justify-content:space-between;align-items:baseline;font-size:30px;font-weight:700;white-space:nowrap}.tv-card--ep .tv-card__note{margin:0}',
        '.tv-bar{position:absolute;left:18px;right:18px;bottom:16px;height:7px;border-radius:4px;background:rgba(255,255,255,.35);overflow:hidden}.tv-bar div{height:100%;background:#fff}',
        '.tv-row__title{padding:0 80px;font-size:40px;line-height:1.2;font-weight:700}.tv-line{position:relative}.tv-row .tv-line{padding:22px 80px 34px}',
        '.tv-hint{margin-left:28px;font-size:30px;font-weight:500;opacity:.6}.tv-facts{display:flex;font-weight:600;white-space:nowrap}.tv-facts span{margin-right:26px}',
        // home
        '.tv-hero{position:absolute;z-index:1;left:80px;width:1160px;top:130px;height:490px;display:flex;flex-direction:column;justify-content:flex-end}.tv-hero h1{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;flex:none;padding-bottom:6px}.tv-hero .tv-facts{margin:18px 0}.tv-hero p{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;flex:none}',
        '.tv-home .tv-view{top:660px}.tv-home .tv-row{height:345px}',
        // title
        '.tv-title .tv-head{height:745px;padding:0 80px;display:flex;flex-direction:column;justify-content:flex-end;align-items:flex-start}.tv-title h1{font-size:100px;letter-spacing:-3px;max-width:1500px}.tv-title h1.long{font-size:76px;letter-spacing:-2px}.tv-title h1.longer{font-size:56px;line-height:1.1;letter-spacing:-1px;max-width:1300px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;flex:none;padding-bottom:6px}.tv-title .tv-facts{margin:24px 0 20px}.tv-title p{max-width:1200px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;flex:none}.tv-director{margin-top:16px}',
        '.tv-buttons{display:flex;margin-top:32px}.tv-btn{display:flex;align-items:center;height:88px;padding:0 42px;margin-right:22px;border-radius:44px;font-size:34px;font-weight:700;white-space:nowrap;background:rgba(70,74,86,.75)}.tv-btn--main{background:#fff;color:#0b0c10}.tv-btn--icon{padding:0 28px}.tv-btn--icon .tv-ico{margin:0}.tv-btn--voice{justify-content:center;width:440px;padding:0 30px}.tv-btn span{max-width:420px;overflow:hidden;text-overflow:ellipsis}.tv-ico{width:32px;height:32px;margin-right:16px}.tv-flag{flex:none;width:48px;height:32px;margin-right:16px;border-radius:5px}',
        '.tv-episodes{padding-top:24px}.tv-episodes .tv-line:last-child .tv-track{min-height:197px}.tv-title .tv-body{animation:tv-in .25s}@keyframes tv-in{from{opacity:0}to{opacity:1}}.tv-episodes .tv-line{padding:12px 80px 24px}.tv-seasons{padding-bottom:10px!important}.tv-seasons .tv-chip{height:60px;padding:0 26px;font-size:30px}',
        '.tv-people{padding-top:36px}.tv-person{flex:none;width:250px;padding:16px 8px;margin-right:16px;border-radius:24px;text-align:center}.tv-person__img{width:132px;height:132px;margin:0 auto 12px;border-radius:50%;background:#2d313d center 20%/cover no-repeat}.tv-person__name{font-size:30px;line-height:1.15;font-weight:700}.tv-person__role{margin-top:4px;font-size:30px;line-height:1.15;max-height:70px;overflow:hidden}',
        // chips, pages
        '.tv-chips{display:flex}.tv-chip{flex:none;display:flex;align-items:center;height:80px;padding:0 32px;margin-right:16px;border-radius:40px;font-weight:600;white-space:nowrap;background:rgba(255,255,255,.18)}.tv-chip.active{background:#fff;color:#0b0c10}.tv-chip--order{margin-right:14px;background:rgba(255,255,255,.1)}.tv-chip--order+.tv-chip:not(.tv-chip--order){margin-left:26px}.tv-chip--order.on{box-shadow:inset 0 0 0 3px #fff}',
        '.tv-page{padding:160px 0 80px}.tv-page__head{padding:0 80px}.tv-page h1{font-size:64px;letter-spacing:-1px}.tv-page>.tv-line{padding:26px 80px 10px}.tv-page>.tv-grid{display:flex;padding:26px 80px 10px}.tv-note{padding:40px 80px;font-size:36px;line-height:1.4}',
        // search
        '.tv-search h1{font-size:64px;letter-spacing:-1px}.tv-keys{position:absolute;top:150px;left:80px;width:600px}.tv-input{height:84px;margin:20px 0;padding:0 28px;border-radius:20px;background:#fff;color:#0b0c10;font-size:36px;line-height:84px;font-weight:600;white-space:nowrap;overflow:hidden}.tv-input.empty{color:#555a66}.tv-keys__row{display:flex;margin-bottom:10px}.tv-key{width:92px;height:70px;margin-right:9.6px;border-radius:16px;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:600;background:rgba(255,255,255,.14)}.tv-key--wide{width:193px}',
        '.tv-found{top:140px;left:730px}.tv-found .tv-body{padding:20px 0 60px}.tv-found .tv-line{padding:0 30px 26px}.tv-found .tv-row__title{padding:6px 30px 18px}.tv-pair{display:flex}.tv-pair .tv-card{width:530px;height:280px}.tv-found .tv-note{padding:40px 80px 0 30px}',
        // calendar
        '.tv-week{display:flex}.tv-date{flex:1 1 0;min-width:0;height:156px;margin-right:16px;border-radius:22px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:30px;line-height:1.2;background:rgba(255,255,255,.18)}.tv-date:last-child{margin-right:0}.tv-date b{font-size:44px;line-height:1.1}.tv-date.active{background:#fff;color:#0b0c10}.tv-day{padding-top:30px}',
        '.tv-airs{display:flex;padding:20px 80px 6px}.tv-air{width:570px;min-height:178px;margin-right:24px;padding:16px;border-radius:22px;display:flex;align-items:center;background:rgba(255,255,255,.1)}.tv-air:last-child{margin-right:0}.tv-air__img{flex:none;width:104px;height:146px;margin-right:24px;border-radius:12px;background:#2d313d center/cover}.tv-air__text{min-width:0;font-size:30px;line-height:1.2}.tv-air b{font-size:38px}.tv-air__name{margin:4px 0;font-size:32px;font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
        // player
        '.tv-player{font-family:Onest,sans-serif}.tv-player .player-video__overlay{background:linear-gradient(0deg,rgba(6,7,10,.94) 6%,rgba(6,7,10,.6) 34%,rgba(6,7,10,0) 58%),linear-gradient(180deg,rgba(6,7,10,.7),rgba(6,7,10,0) 26%)}.tv-player.player--panel-visible .player-video__paused{display:none}',
        '.tv-player .player-info__body{padding:56px 80px}.tv-playing{max-width:1300px;color:#fff}.tv-playing h1{margin:0;font-size:46px;line-height:1.15;font-weight:800;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.tv-playing div{margin-top:8px;font-size:34px;line-height:1.2}.tv-player .player-info__title,.tv-player .player-info__name,.tv-player:not(.tv-player--torrent) .player-info__values{display:none}',
        '.tv-player .player-info__time{top:56px;right:80px;padding:0}.tv-player .player-info__time span{font-size:46px;line-height:1.15;font-weight:700}.tv-player .player-info__time-end{top:117px;right:80px}.tv-player .player-info__time-end span{font-size:30px}.tv-player .player-info__error{font-size:30px}',
        '.tv-player .player-panel__body{padding:0 80px 56px}.tv-player:not(.iptv) .player-panel__line,.tv-player .player-next,.tv-player.iptv .tv-seek,.tv-player.iptv .tv-pills{display:none}.tv-player .player-panel__apex{transform:none;margin-bottom:30px}',
        '.tv-seek{display:flex;align-items:center;font-size:32px;font-weight:600;white-space:nowrap}.tv-player .panel--norewind .player-panel__timenow,.tv-player .panel--norewind .player-panel__timeend{display:none}.tv-player .tv-seek .player-panel__timeline{flex:1 1 0;height:12px;margin:0 26px;border-radius:6px;background:rgba(255,255,255,.3)}.tv-player .player-panel__timeend{margin:0}',
        '.tv-player .tv-seek .player-panel__playpause{width:76px;height:76px;margin:0 26px 0 0;padding:20px;font-size:30px;background:rgba(255,255,255,.18);color:#fff}.tv-player .tv-seek .player-panel__playpause svg{display:block;width:36px!important;height:36px!important}.tv-player .tv-seek .player-panel__playpause.focus{box-shadow:0 0 0 4px #0b0c10,0 0 0 9px #fff}',
        '.tv-pills{display:flex;margin-top:30px}.tv-player .tv-pills .button{width:auto!important;height:80px;margin-right:14px;padding:0 32px!important;border-radius:40px!important;font-size:32px;font-weight:600;white-space:nowrap;text-transform:none;background:rgba(255,255,255,.18);transition:transform .18s}.tv-player .tv-pills .button.focus{background:rgba(255,255,255,.18);color:#fff;box-shadow:0 0 0 4px #0b0c10,0 0 0 9px #fff;transform:scale(1.05)}.tv-player .tv-pills .button svg{width:32px!important;height:32px!important;margin-right:14px;flex:none}.tv-pills .button .tooltip,.tv-player .tv-pills .hide{display:none!important}.tv-player .tv-pills .player-panel__next{margin:0 0 0 auto}',
        '.tv-pills .player-panel__playlist:after{content:"Серії"}.tv-pills .player-panel__tracks:after{content:"Озвучення"}.tv-pills .player-panel__subs:after{content:"Субтитри"}.tv-pills .player-panel__quality:before{content:"Якість";margin-right:12px}.tv-pills .player-panel__flow:after{content:"Потік"}.tv-pills .player-panel__playinfo:after{content:"Інформація"}.tv-pills .player-panel__settings:after{content:"Ще"}.tv-pills .player-panel__next:after{content:"Наступна серія"}',
        '.tv-player .player-skip{right:80px;bottom:56px;padding:24px 42px;border-radius:44px;font-weight:700;background:rgba(12,14,20,.75)}.tv-player .player-skip__text{font-size:34px}.tv-player .player-skip.focus{background:rgba(12,14,20,.75);color:#fff;box-shadow:0 0 0 4px #0b0c10,0 0 0 9px #fff;transform:scale(1.05)}.tv-player .player-skip__progress{display:none}.tv-player.player--panel-visible .player-skip{bottom:320px}.tv-player.player--panel-visible .player-video__subtitles{transform:translate3d(0,-250px,0)}',
        // next episode
        '.tv-next{position:absolute;z-index:6;right:80px;bottom:56px;width:720px;display:flex;align-items:center;padding:18px;border-radius:26px;background:rgba(12,14,20,.88);color:#fff;transition:bottom .3s,transform .18s}.tv-next.hide{display:none}.tv-next--info{right:auto;left:80px}.tv-next.focus{box-shadow:0 0 0 4px #0b0c10,0 0 0 9px #fff;transform:scale(1.03)}.tv-next__img{flex:none;width:230px;height:130px;margin-right:28px;border-radius:16px;background:#22252f center/cover}.tv-next__text{min-width:0}.tv-next__head,.tv-next__note{font-size:30px;line-height:1.25;font-weight:500}.tv-next b{display:block;margin:4px 0;font-size:40px;line-height:1.15;font-weight:800}.tv-player--next .player-skip{display:none}.tv-player.player--panel-visible .tv-next{bottom:320px}',
        '.tv-saga__note{padding:22px 80px 0;font-size:34px;font-weight:500;opacity:.75}.tv-saga__title{margin-top:34px}',
        '.tv-tonight--cartoons{background:linear-gradient(135deg,#1f6b55,#14353a)}',
        '.tv-trouble .tv-btn{display:inline-flex}.tv-title .tv-trouble{margin-top:460px}.tv-why{margin-bottom:14px;font-size:34px;font-weight:600;opacity:.8}.tv-evening .tv-head{height:940px}.tv-tonight--film,.tv-tonight--films{background:linear-gradient(135deg,#7a2d4c,#2a1a3c)}.tv-tonight--series,.tv-tonight--docs{background:linear-gradient(135deg,#1f5a7d,#152a4a)}.tv-tonight--anime{background:linear-gradient(135deg,#8a4a1f,#4a1f33)}',
        // Lampa's rating window
        'body.tv-on .reaction-ask{font-family:Onest,sans-serif}body.tv-on .reaction-ask__title{font-size:44px;font-weight:800}body.tv-on .reaction-ask__descr{font-size:30px}body.tv-on .reaction-ask__item.focus{background:rgba(255,255,255,.1);box-shadow:0 0 0 4px #0b0c10,0 0 0 9px #fff}',
        // Lampa's side menus and settings
        'body.tv-on .selectbox__content,body.tv-on .settings__content{font-family:Onest,sans-serif;background:#171922!important}body.tv-on .selectbox__title,body.tv-on .settings__title{font-size:44px;line-height:1.15;font-weight:800}body.tv-on .selectbox__head,body.tv-on .settings__head{padding:44px 48px 20px}',
        'body.tv-on .selectbox-item,body.tv-on .settings-folder,body.tv-on .settings-param{margin:14px 40px;padding:24px 30px;border-radius:20px;background:rgba(255,255,255,.1)!important;color:#fff!important}body.tv-on .selectbox-item.focus,body.tv-on .settings-folder.focus,body.tv-on .settings-param.focus{box-shadow:0 0 0 4px #0b0c10,0 0 0 9px #fff}body.tv-on .selectbox-item.selected:not(.nomark){padding-right:90px}',
        'body.tv-on .selectbox-item__title,body.tv-on .settings-folder__name,body.tv-on .settings-param__name{font-size:34px;line-height:1.25;font-weight:600}body.tv-on .selectbox-item__subtitle,body.tv-on .settings-param__value,body.tv-on .settings-param__descr{font-size:30px;line-height:1.3}body.tv-on .settings-param__descr,body.tv-on .selectbox-item__subtitle{opacity:.75}',
        // voices
        '.tv-panel{position:absolute;z-index:8;top:0;right:0;bottom:0;width:860px;padding:44px 0 0;background:#171922}.tv-panel__title{padding:0 48px 20px;font-size:44px;font-weight:800}.tv-panel__title span{display:block;margin-top:6px;font-size:30px;font-weight:500;opacity:.75}.tv-panel__view{position:absolute;top:165px;left:0;right:0;bottom:0;overflow:hidden}.tv-panel__body{position:relative;padding:8px 48px 60px;transition:transform .2s}.tv-panel__lang{display:flex;align-items:center;margin:22px 0 16px;font-size:36px;font-weight:700}.tv-panel__wait{padding:24px 0;font-size:32px}',
        '.tv-voice{display:flex;align-items:center;justify-content:space-between;min-height:88px;margin-bottom:14px;padding:12px 30px;border-radius:20px;font-size:34px;line-height:1.15;font-weight:600;background:rgba(255,255,255,.12)}.tv .tv-voice.focus{transform:none}.tv-voice__from{flex:none;margin-left:24px;font-size:30px;font-weight:500}.tv-voice.active{background:#fff;color:#0b0c10}'
    ].join('\n');

    function look() {
        var css = CSS.replace(/(-?\d*\.?\d+)px/g, function (all, n) { return (+n / 19.2).toFixed(4) + 'vw'; });
        $('head').append('<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700;800&display=swap">').append($('<style id="tv-style"></style>').text(css));
    }

    // ── start ──
    function setting() {
        Lampa.SettingsApi.addParam({
            component: 'interface',
            param: { name: 'tv_interface', type: 'trigger', 'default': true },
            field: { name: 'Інтерфейс у стилі ТВ', description: 'Головна з рядами без бокового меню. Зміна діє після перезапуску Лампи' }
        });
    }

    function keys() {
        // "Play" on the remote starts the focused card without opening it
        Lampa.Keypad.listener.follow('keydown', function (e) {
            if (e.code != 415 && e.code != 179) return;
            if (Lampa.Player.opened() || Lampa.Controller.enabled().name != 'content') return;
            var elem = document.querySelector('.activity--active .tv .selector.focus');
            if (elem && elem.tv_play) elem.tv_play();
        });
        // Lampa's own home may finish loading after it was replaced and take the remote for its invisible rows; the same goes
        // for the hidden header and side menu. Whatever is on screen gets the remote back
        Lampa.Controller.listener.follow('toggle', function (e) {
            if (['content', 'head', 'menu', 'items_line'].indexOf(e.name) < 0) return;
            setTimeout(function () {
                var now = Lampa.Activity.active(), screen = now && now.activity && now.activity.component, on = Lampa.Controller.enabled();
                if (!screen || !screen.controls || on.controller === screen.controls || document.body.classList.contains('search--open')) return;
                if (['content', 'head', 'menu', 'items_line'].indexOf(on.name) >= 0) screen.control();
            }, 0);
        });
        // standard screens (settings pages, bookmarks) keep Lampa's own header
        Lampa.Listener.follow('activity', function (e) {
            if (e.type == 'start') $('body').toggleClass('tv-on', e.component == 'main' || e.component.indexOf('tv_') === 0);
        });
    }

    function start() {
        look();
        loadGenres();
        followPlayer();
        keys();
        Lampa.Component.add('main', Home);
        Lampa.Component.add('tv_title', Title);
        Lampa.Component.add('tv_section', Section);
        Lampa.Component.add('tv_person', Person);
        Lampa.Component.add('tv_search', Search);
        Lampa.Component.add('tv_calendar', Calendar);
        Lampa.Component.add('tv_notices', Notices);
        Lampa.Component.add('tv_list', List);
        Lampa.Component.add('tv_saga', Saga);
        Lampa.Component.add('tv_sagas', Sagas);
        Lampa.Component.add('tv_tonight', Tonight);
        loadAiring();
        Lampa.Component.add('tv_owner', Owner);
        var now = Lampa.Activity.active();
        if (!now) return;
        // a TV belongs to one person: asked once, changed later from the picture in the corner
        if (profile() && !Lampa.Storage.get('tv_owner', '')) Lampa.Activity.replace({ component: 'tv_owner', url: '', title: 'Профіль', page: 1 }, true);
        else restart();
    }

    function ready() {
        setting();
        if (Lampa.Storage.field('tv_interface') === false || Lampa.Storage.get('tv_interface', 'true') + '' == 'false') return;
        if (window.TVSources) start();
        else Lampa.Utils.putScriptAsync([BASE + 'tv-sources.js'], start);
    }

    if (window.appready) ready();
    else Lampa.Listener.follow('app', function (e) { if (e.type == 'ready') ready(); });
})();
