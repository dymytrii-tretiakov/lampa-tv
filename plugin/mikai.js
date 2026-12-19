/* Lampa plugin: "Mikai" in the side menu. Loads Lampac's catalog.js, which knows how to open its cards. ES5 for old TVs. */
(function () {
    'use strict';

    if (window.plugin_mikai_menu) return;
    window.plugin_mikai_menu = true;

    var SOURCE = 'Mikai';
    var script = document.currentScript && document.currentScript.src;
    var host = script ? script.replace(/^(https?:\/\/[^\/]+).*$/, '$1') : location.origin;
    var ICON = '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="4" width="20" height="16" rx="3" stroke="currentColor" stroke-width="2"/><path d="M7 16V9l5 4 5-4v7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    function open(title, url) {
        Lampa.Activity.push({ url: url, title: SOURCE + ' - ' + title, component: 'category_full', source: SOURCE, page: 1 });
    }

    function choose() {
        var network = new Lampa.Reguest();
        network.silent(host + '/catalog', function (json) {
            var rows = (json[SOURCE] && json[SOURCE].main) || {};
            var items = [];
            for (var name in rows) items.push({ title: name, url: rows[name] });
            if (!items.length) return Lampa.Noty.show('Mikai: каталог порожній');

            Lampa.Select.show({
                title: SOURCE,
                items: items,
                onSelect: function (item) { open(item.title, item.url); },
                onBack: function () { Lampa.Controller.toggle('menu'); }
            });
        }, function () {
            Lampa.Noty.show('Mikai: Lampac не відповідає');
        });
    }

    function start() {
        var button = $('<li class="menu__item selector" data-action="mikai"><div class="menu__ico">' + ICON + '</div><div class="menu__text">' + SOURCE + '</div></li>');
        button.on('hover:enter', choose);
        $('.menu .menu__list').eq(0).append(button);
    }

    Lampa.Utils.putScriptAsync([host + '/catalog.js'], function () {});

    if (window.appready) start();
    else Lampa.Listener.follow('app', function (e) { if (e.type == 'ready') start(); });
})();
