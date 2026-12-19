/* Lampa plugin: "Watch" opens the online sources at once, without the "Torrents / Trailers / Online" menu.
 * Lampa skips that menu when the hidden .buttons--container holds one button, so only "Online" stays in it;
 * trailers get a visible button of their own. Lampac then picks the source by itself. ES5 for old TVs. */
(function () {
    'use strict';

    if (window.plugin_watch_direct) return;
    window.plugin_watch_direct = true;

    function tidy(html) {
        var box = html.find('.buttons--container');
        // no online button (Lampac is down): leave Lampa's own menu alone
        if (!box.find('.lampac--button').length) return;

        box.find('.view--torrent').addClass('hide');
        box.find('.view--trailer').insertAfter(html.find('.full-start-new__buttons .button--play').eq(0));
    }

    function start() {
        // a remembered priority button is left out of the list, and "Watch" would open an empty menu
        Lampa.Storage.set('full_btn_priority', '');

        Lampa.Listener.follow('full', function (e) {
            if (e.type != 'complite') return;
            // after online.js has put its button next to the torrent one
            setTimeout(function () { tidy(e.object.activity.render()); }, 0);
        });
    }

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) { if (e.type == 'ready') start(); });
})();
