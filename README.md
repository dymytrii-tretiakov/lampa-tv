# Lampa TV

**English** · [Українська](README.uk.md)

An Apple TV-like interface for [Lampa](https://github.com/yumata/lampa), made for a TV remote and Ukrainian dubs.
It replaces the home screen, title pages, search and calendar, and gets its video sources from your own
[Lampac NextGen](https://github.com/lampac-nextgen/lampac) server at home. The interface itself is in Ukrainian only.

This is a personal setup, shared as it is. It is used on an LG TV (webOS 25) and tested in the web version of Lampa.

## Contents

- [Before and after](#before-and-after)
- [How it works](#how-it-works)
- [Features](#features)
- [Step 1. Start the server](#step-1-start-the-server)
- [Step 2. Install Lampa on the TV](#step-2-install-lampa-on-the-tv)
  - [LG (webOS)](#lg-webos)
  - [Android TV and Google TV](#android-tv-and-google-tv)
  - [Samsung (Tizen)](#samsung-tizen)
  - [Computer or phone](#computer-or-phone)
- [Step 3. Add the plugins](#step-3-add-the-plugins)
  - [Fast way: cub.best](#fast-way-cubbest)
  - [Without an account: in Lampa itself](#without-an-account-in-lampa-itself)
- [The same setup as mine](#the-same-setup-as-mine)
- [Using it](#using-it)
- [Configuration](#configuration)
- [Update, stop, remove](#update-stop-remove)
- [Troubleshooting](#troubleshooting)
- [Security and privacy](#security-and-privacy)
- [Files and development](#files-and-development)
- [Notes](#notes)
- [License](#license)

## Before and after

| Before: standard Lampa | After: this interface |
|---|---|
| <img src="docs/img/before-home.jpg" alt="Before: standard Lampa"> | <img src="docs/img/after-home.jpg" alt="After: this interface"> |
| <img src="docs/img/before-title.jpg" alt="Before: standard Lampa"> | <img src="docs/img/after-title.jpg" alt="After: this interface"> |

New screens that standard Lampa does not have:

| Franchises on the home screen | The list of franchises |
|---|---|
| <img src="docs/img/after-rows.jpg" alt="Franchises on the home screen"> | <img src="docs/img/after-franchises.jpg" alt="The list of franchises"> |
| **Inside a franchise** | **Dubs from all sources** |
| <img src="docs/img/after-saga.jpg" alt="Inside a franchise"> | <img src="docs/img/after-dubs.jpg" alt="Dubs from all sources"> |

## How it works

```
TV: Lampa app ── loads ──► plugin/tv.js        (the interface)
      │
      ├─► your server :9118  Lampac            video sources, plugin files, TMDB mirror
      │        └─► animap                      matches anime between databases (internal)
      ├─► your server :9119  dubs              new Ukrainian dubs, anime intro marks
      └─► TMDB and a few public services       descriptions, pictures, ratings
```

1. **Lampa** is an app on the TV. By itself it is a catalog without video.
2. **Lampac** runs in Docker on a computer in your home and finds the video.
3. **This project** is a plugin that Lampa loads from that computer, plus a ready configuration of Lampac.

The server must be on whenever you watch.

## Features

**Playing**
- "Watch" starts at once, without a menu of sources: the dubs of a title are collected from all sources and merged.
- If a source fails, the next one is tried.
- The last dub is remembered for each title. A studio can be made a favourite for new titles.
- Intros and credits can be skipped where the marks are known: TheIntroDB, and AniSkip for anime.
- A card offers the next episode, the next season or the next film of a franchise.

**Home**
- Continue watching and "You missed" for series you follow.
- "What to watch tonight": one film, series or anime picked by your taste.
- "Because you watched…", popular now, top of the week.
- Streaming services, studios, collections, new films and series, anime in Ukrainian, cartoons, documentaries.
- The last card of a row opens the whole section.

**Franchises**
- More than 800, by genre. The list sorts by popularity, rating, newest, oldest, number of films and name.
- Inside a franchise films sort by release or rating, and "Next" always offers the next unwatched part.

**The rest**
- My list, search, people, sections with filters, a calendar of episodes.
- Notices about new Ukrainian dubs of the series you follow.
- IMDb rating and copy quality where they are known.
- Separate history, dubs and favourite studios for each profile of a Lampa account.

## Step 1. Start the server

You need a computer that stays on: a home server, a mini PC, a NAS with Docker, or a laptop for a trial.

- Docker with Docker Compose, git, openssl
- about 2 GB of free memory and a few GB of disk
- the same home network as the TV

```bash
git clone https://github.com/dymytrii-tretiakov/lampa-tv.git
```

```bash
cd lampa-tv
```

```bash
./setup.sh
```

`setup.sh` downloads the pinned [lampac-extra](https://github.com/TrueNihilisme/lampac-extra) modules, creates the data
folders, generates a random root password for Lampac in `passwd` and starts three containers. On Linux it may ask for
`sudo` to give the data folders to the user of the containers.

The first start takes a few minutes, because Lampac compiles its modules. Wait until `lampac` is `healthy`:

```bash
docker compose ps
```

Now find the address of the computer in your network, for example `192.168.1.50`, and reserve it in your router so it
does not change. Below it is written as **`SERVER`**. Open `http://SERVER:9118` in a browser: you should see Lampa.

On Windows run everything inside WSL 2. This was not tested.

## Step 2. Install Lampa on the TV

| TV | Way | Tested here |
|---|---|---|
| [LG, webOS](#lg-webos) | Developer Mode and the official `.ipk` | yes, webOS 25 |
| [Android TV, Google TV](#android-tv-and-google-tv) | the official `.apk` | no, written from the app's documentation and code |
| [Samsung, Tizen](#samsung-tizen) | Developer Mode and the official `.wgt` | no, written from the documentation of Samsung and the installer |

### LG (webOS)

Lampa is installed through LG's own Developer Mode. The TV is not hacked, and no root is needed.

**What you need:** a computer in the same network as the TV, [Node.js](https://nodejs.org) and a free LG account.

**1. Make a developer account.** Sign up at [webostv.developer.lge.com](https://webostv.developer.lge.com).

**2. Turn on Developer Mode on the TV**

1. Open LG Apps on the TV, find **Developer Mode** and install it.
2. Open it and sign in with the account from step 1.
3. Turn on **Dev Mode Status**. The TV restarts.
4. Open Developer Mode again and turn on **Key Server**. Leave this screen open: it shows the **Passphrase**, 6 characters.
5. Find the IP address of the TV in its network settings. Below it is **`TV_IP`**.

**3. Install LG's command line tools on the computer**

```bash
npm install -g @webos-tools/cli
```

**4. Add the TV**

```bash
ares-setup-device
```

Choose `add` and answer:

| Question | Answer |
|---|---|
| Device Name | `tv` |
| Device IP address | `TV_IP` |
| Device Port | `9922` |
| ssh user | `prisoner` |
| description | anything |
| Set default? / Save? | `Yes` |

If it also asks about a password or a key, leave it empty. Then get the key. Enter the Passphrase exactly as the TV
shows it, capital letters matter:

```bash
ares-novacom --device tv --getkey
```

Check the connection. It should print the model of the TV:

```bash
ares-device --system-info --device tv
```

**5. Install Lampa.** Download the newest `lampa_v….ipk` from the
[official release page](https://github.com/yumata/lampa/releases/tag/v1.4.1). The release is called v1.4.1, but newer
files are added to the same page; in December 2026 the newest one is `lampa_v3.1.7.ipk`.

```bash
ares-install --device tv lampa_v3.1.7.ipk
```

```bash
ares-launch --device tv lampa.tv
```

Lampa is now among the apps of the TV. Go on to [Step 3](#step-3-add-the-plugins).

**6. Keep Developer Mode alive. Do not skip this.** A session is limited, 999 hours on our TV (about 41 days). When it
ends, webOS **removes Lampa**. To extend it, do one of these:

- Open Developer Mode on the TV once a month and press **EXTEND**.
- Let a computer do it every week with [`tools/lg-devmode-renew.sh`](tools/lg-devmode-renew.sh). The TV may be off.

For the script, save the session token of the TV once:

```bash
mkdir -p ~/.config/lg-devmode && chmod 700 ~/.config/lg-devmode
```

```bash
ares-novacom --device tv --run "cat /var/luna/preferences/devmode_enabled" 2>/dev/null | grep -v '^\[Info\]' | tr -d '\r\n' > ~/.config/lg-devmode/token
```

On older webOS the file is `/var/luna/preferences/devsecret`. Check that the token works, this only shows the time left:

```bash
DRY_RUN=1 tools/lg-devmode-renew.sh
```

Then add a line to `crontab -e`, with your own path, to run it every Monday at 11:20:

```
20 11 * * 1 /home/you/lampa-tv/tools/lg-devmode-renew.sh >> /home/you/lg-devmode.log 2>&1
```

Good to know:
- Turning Developer Mode off and on makes a new token: save it again.
- One LG account keeps Developer Mode on one TV. Signing in on another TV turns it off on the first one.
- Developer Mode also ends after ten restarts without a network.

To remove Lampa: `ares-install --device tv --remove lampa.tv`.

### Android TV and Google TV

This is the easiest one: boxes such as Chromecast or Xiaomi, and TVs with Android or Google TV. The app is
[lampa-app/LAMPA](https://github.com/lampa-app/LAMPA), for Android 4.1 and newer. The file is always here:

`https://github.com/lampa-app/LAMPA/releases/latest/download/app-lite-release.apk`

**Way A, without a computer**

1. On the TV install **Downloader by AFTVnews** from Google Play.
2. Allow it to install apps: Settings → Apps → Security & restrictions → Unknown sources → Downloader. On some TVs this is
   under Privacy, and the names differ by brand.
3. Open Downloader, enter the address above and choose Install.

**Way B, with a computer**

1. On the TV open Settings → About and press OK on the build number seven times. Developer options appear.
2. In Developer options turn on USB debugging or network debugging.
3. Install [adb](https://developer.android.com/tools/releases/platform-tools) on the computer, download the `.apk` and run:

```bash
adb connect TV_IP:5555
```

Accept the question on the TV, then:

```bash
adb install app-lite-release.apk
```

Some TVs show another port, or ask for a pairing code (`adb pair`). Turn debugging off when you are done.

**First start**

1. The app asks for the address of Lampa. Keep the suggested `http://lampa.mx`, or enter `http://SERVER:9118` to load
   Lampa from your own server.
2. To change it later, hold **Back** or press **Menu** on the remote.
3. If the app offers a choice of player, choose the built-in one of Lampa: the next card, skipping and
   the dub panel of this interface work only there.

### Samsung (Tizen)

Samsung needs Developer Mode too, and every app must be signed with a certificate made for **your** TV. TVs from before
2015 have no Tizen and will not work.

**1. Turn on Developer Mode on the TV**

1. Find the IP address of the computer or phone you will install from.
2. On the TV open **Apps**, then **App Settings**.
3. Type **12345** with the number buttons, or with the on-screen keypad. A Developer mode window opens.
4. Switch it **On**, enter the IP address from step 1 and press OK.
5. Restart the TV: hold the power button until it turns off and on. "Develop Mode" is now shown at the top of Apps.

**2. Download Lampa.** Take the newest `lampa_v….wgt` from the
[official release page](https://github.com/yumata/lampa/releases/tag/v1.4.1). In December 2026 it is `lampa_v1.9.1.wgt`.

**3. Install it, the easy way.** [Apps2Samsung](https://github.com/Apps2Samsung/Apps2Samsung) is an open source installer for
Windows, macOS, Linux, Android and iPhone. It finds the TV, makes the certificate and signs the app.

1. Install Apps2Samsung and open it in the same network as the TV.
2. Choose your TV.
3. Choose your own `.wgt` file, the one from step 2, and press Install.
4. Sign in to your Samsung account in the window that opens. It is needed once, for the certificate.

This is a third-party program, so decide for yourself whether you trust it with the sign-in. The official way is below.

**3. Install it, the official way, with Tizen Studio**

1. Install [Tizen Studio](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/installing-tv-sdk.html)
   with the TV extension and the Samsung Certificate Extension.
2. Open Tools → Device Manager → Remote Device Manager, press **+**, enter the IP address of the TV and switch Connection on.
3. Open Tools → Certificate Manager, press **+** and choose **Samsung**, then **TV**. Create an author certificate (it asks
   for a Samsung account) and a distributor certificate with the DUID of your TV: press **+** next to the connected TV.
4. Sign the app with your certificate, `PROFILE` is the name you gave it:

```bash
tizen package -t wgt -s PROFILE -- lampa_v1.9.1.wgt
```

5. Find the name of the TV, then install:

```bash
sdb devices
```

```bash
tizen install -t TV_NAME --name lampa_v1.9.1.wgt -- .
```

`tizen` is in `tizen-studio/tools/ide/bin`, `sdb` is in `tizen-studio/tools`. Error 1010 almost always means a problem
with the certificate, for example a wrong DUID.

**Without installing: Media Station X.** Install **Media Station X** from the Samsung store, open Settings → Start Parameter →
Setup and enter `lampa.mx`. It opens Lampa inside another app, so some buttons of the remote or some videos may not work.

### Computer or phone

Open `http://SERVER:9118` in a browser. It is good for a first look; the interface is made for a remote, so use the arrow
keys, Enter and Backspace.

## Step 3. Add the plugins

Two plugins are required. Put the address of your computer instead of `SERVER`:

1. `http://SERVER:9118/online.js`: the video sources of Lampac
2. `http://SERVER:9118/custom/tv.js`: this interface

The address must start with `http://`, not `https://`. There are two ways to add them. The first is much faster, because you
paste the addresses on a computer or phone instead of typing them with a remote.

### Fast way: cub.best

[cub.best](https://cub.best) is the account service of Lampa. Plugins added there appear on every TV signed in to the account.
The site is in Russian, so its labels are given as they are.

1. Create an account on [cub.best](https://cub.best), a free one is enough.
2. Connect the TV. In Lampa open **Settings → Sync** («Налаштування → Синхронізація») and press «Увійти» (2 in the picture):

   <img src="docs/img/cub-1-signin.jpg" alt="Sync settings in Lampa" width="720">

3. The TV shows a code. Open [cub.best/activate](https://cub.best/activate) on the phone or computer, sign in and enter it:

   <img src="docs/img/cub-2-code.jpg" alt="The code to connect a device" width="720">

4. In the same settings turn **Sync** («Синхронізація», 1 in the picture) on.
5. On the computer open [cub.best/plugins](https://cub.best/plugins) and press the block that adds a plugin.
6. In the window «Укажите адрес нового плагина» paste the address and press «Добавить». Repeat for every plugin.
7. The menu of a plugin lets you rename it, limit it to some profiles («Редактировать»), or turn it off («Отключить»).
8. Close Lampa on the TV completely and open it again. The plugins are under «Встановлені з CUB» in the extensions.

### Without an account: in Lampa itself

1. Press the gear at the top:

   <img src="docs/img/step-1-gear.jpg" alt="The gear at the top of Lampa" width="720">

2. Choose **Extensions** («Розширення»):

   <img src="docs/img/step-2-settings.jpg" alt="Extensions in the settings" width="720">

3. Press **Add plugin** («Додати плагін»):

   <img src="docs/img/step-3-add.jpg" alt="The button that adds a plugin" width="720">

4. Read the warning and press «Встановити плагін»:

   <img src="docs/img/step-4-confirm.jpg" alt="The warning about third-party plugins" width="720">

5. Enter the address and press «Готово»:

   <img src="docs/img/step-5-url.jpg" alt="The address of the plugin" width="720">

6. Do the same with the second address, then close Lampa completely and open it again.

### Going back

Turn off **Settings → Interface → «Інтерфейс у стилі ТВ»** and restart Lampa:

<img src="docs/img/switch.jpg" alt="The switch of the TV interface" width="720">

Two small plugins are for those who keep the standard interface: `http://SERVER:9118/custom/watch.js` ("Watch" opens the
sources without the extra menu) and `http://SERVER:9118/custom/mikai.js` (the Mikai anime catalog in the side menu).

## The same setup as mine

This is everything installed and set on my TV in December 2026, Lampa 3.5.3.

### Plugins

**Only the two required ones are needed for this interface.** It takes video from Lampac alone, and it replaces the home
screen and title pages where most of the others add their rows and buttons. The rest are useful when you switch to the
standard interface, so start with two and add others if you miss something.

Every plugin is third-party code that runs inside Lampa and can read its data, including the sign-in to your account. Their code was
not checked here. Add only those you trust; some need an account of their own.

**Required**

| Plugin | Address | On | What it does |
|---|---|---|---|
| Lampac | `http://SERVER:9118/online.js` | yes | video sources of your server |
| TV interface | `http://SERVER:9118/custom/tv.js` | yes | this interface |

**Video sources for the standard interface**

| Plugin | Address | On | What it does |
|---|---|---|---|
| UAKino | `https://uakino.ofreshofresh.workers.dev/uakino.js` | yes | video source |
| UAFilms | `https://films.aartzz.pp.ua/l` | yes | Ukrainian online cinemas |
| Бандера онлайн | `https://lampame.github.io/main/bo.js` | yes | video sources |
| PlayUa | `https://cdn.jsdelivr.net/gh/nazarsis/playua@main/playua.js` | yes | films and series |
| Online mode | `https://nb557.github.io/plugins/online_mod.js` | yes | video sources |
| Filmix | `https://lampaplugins.github.io/store/fx.js` | yes | video source |
| BWA | `http://bwa.ad/rc` | yes | video sources |
| Showy | `http://showwwy.com/m.js` | yes | video sources |
| Online stream | `http://arkmv.ru/vod` | no | video sources; the address did not answer in December 2026 |

**Extras**

| Plugin | Address | On | What it does |
|---|---|---|---|
| Store | `https://lampaplugins.github.io/store/store.js` | yes | a catalog of plugins |
| CommunityWatches | `https://lampame.github.io/main/cw.js` | yes | rows of what the community watches |
| Movie Enhancer | `https://lampame.github.io/main/lme.js` | yes | English title, missing descriptions, quality labels |
| IMDb Trailers | `https://lampame.github.io/main/timdb.js` | yes | popular trailers from IMDb |
| Kinobaza | `https://lampame.github.io/main/kb.js` | yes | KinoBaza: digital releases, collections, sync |
| TryzubTV | `https://lampame.github.io/main/ttv.js` | yes | Ukrainian TV channels |
| Hikka Anime | `https://lampame.github.io/main/hikka.js` | yes | anime from Hikka |
| Shikimori | `https://lampame.github.io/main/Shikimori/Shikimori.js` | yes | the Shikimori anime catalog |
| Nightingale | `https://cdn.jsdelivr.net/gh/lampame/main@main/Nightingale/Nightingale.js` | yes | a flag on titles available in Ukrainian |
| Tracks Probe | `https://lampame.github.io/main/tracks.js` | yes | lists audio and subtitle tracks |
| TS Tracks Probe | `https://lampame.github.io/main/tstracks.js` | yes | the same through TorrServer |
| Skip Intro/Outro | `https://vahagn-99.github.io/lampa-auto-skip/init.js` | yes | a button to skip intros and credits |
| GetShows | `https://getshows.io/lampa.js` | yes | notes what you finished on getshows.io |
| In quality | `https://bylampa.github.io/in_quality.js` | yes | a section of films in good quality |
| Cub off | `https://bylampa.github.io/cub_off.js` | yes | by its name, hides parts of CUB; the code is obfuscated |
| New Category | `https://lampame.github.io/main/newcategory.js` | no | more categories and streaming services |
| Аніме | `https://bylampa.github.io/anime.js` | no | an anime section |
| Seasons and episodes | `https://bylampa.github.io/seas_and_eps.js` | no | season and episode labels on cards |
| TMDB proxy | `https://plugin.rootu.top/tmdb.js` | no | a proxy for TMDB posters and data |
| Ліхтар | `https://cdn.jsdelivr.net/gh/Syvyj/studios_4lampa@main/likhtar.js` | no | another home screen |

### Lampa settings

Open the settings with the gear. In this interface it is the last button at the top right.

| Section | Setting | In Ukrainian | Value |
|---|---|---|---|
| **Interface** | Interface language | Мова інтерфейсу | Ukrainian |
|  | Light version | Полегшена версія | Yes |
|  | Interface size | Розмір інтерфейсу | Normal |
|  | Show background | Показувати фон | Yes |
|  | Background type | Тип фону | Simple |
|  | Black style | Чорний стиль | No |
|  | Glass | Скло | No |
|  | Animation | Анімація | Yes |
|  | Advanced animation | Просунута анімація | No |
|  | Scroll type | Тип скролінгу | CSS |
|  | TV interface | Інтерфейс у стилі ТВ | Yes |
| **Player** | Player type | Тип плеєра | Built-in |
|  | Default quality | Якість відео за замовчуванням | 1080p |
|  | Timecode | Тайм-код | Continue |
|  | Next episode | Наступна серія | Yes |
|  | Rewind step | Перемотування | 20 s |
|  | Sound normalization | Нормалізація звуку | No |
|  | .m3u8 processing | Обробка потоку .m3u8 | System |
|  | Scaling method | Метод масштабування | Transform |
|  | Subtitles → Turn on | Субтитри → Увімкнути | No |
| **TMDB** | TMDB language | Мова TMDB | Ukrainian |
|  | TMDB resolution | Роздільна здатність TMDB | Medium |
|  | Proxy TMDB | Проксирувати TMDB | Yes |
|  | Turn the proxy on automatically | Увімкнути проксі автоматично | Yes |
| **Other** | Main source | Основне джерело | CUB |
|  | Secure connection | Безпечне з’єднання | Yes |
|  | Navigation type | Тип навігації | Remote |
|  | Keyboard type | Тип клавіатури | Built-in |
|  | Screensaver | Показувати заставку за бездіяльності | Yes |
|  | Screensaver type | Тип заставки | Aerial |
|  | Pages kept in memory | Скільки сторінок зберігати у пам’яті | 5 |
|  | Quality labels | Відмітки якості | Yes |
|  | Episode labels | Відмітки епізодів | Yes |
| **Sync** | Sync | Синхронізація | Yes |

## Using it

| Do this | To get |
|---|---|
| OK on a card | the page of the title |
| Play on the remote, on a card | play without opening the page |
| Hold OK on a card in "Continue watching" | remove it from the row and more |
| Hold OK on an episode | mark everything up to it as watched |
| Hold OK on a dub | make its studio a favourite |
| «Переглянуто…» on the page of a title | mark as watched, or reset |

Profiles come from a Lampa account. If you are signed in, the interface asks once on each TV whose it is. Without an
account everything works, with one history for all.

## Configuration

Everything is in `init.conf`, the Lampac settings. After a change run `docker compose restart lampac`.

- **Order of sources.** A smaller `displayindex` is tried earlier. Ukrainian sources come first.
- **Switched-off modules** are in `SkipModules`: torrents, DLNA, sync, adult content and others. Remove a name to get it back.
- **Ports** are in `compose.yaml`. Lampac can move to another port. `dubs` must stay on 9119 of the same computer: the plugin
  looks for it there.

To add new franchises and refresh their ratings and dates, with your own free
[TMDB key](https://www.themoviedb.org/settings/api) and Node.js 22:

```bash
TMDB_KEY=your_key node sagas.js
```

## Update, stop, remove

Update, then restart Lampa on the TV:

```bash
git pull && ./setup.sh && docker compose restart
```

The versions of Lampac and lampac-extra are pinned on purpose. They change only with this repository, or when you change
the image in `compose.yaml` or `EXTRA_REV` in `setup.sh` yourself.

Stop:

```bash
docker compose down
```

To remove everything, stop it, delete the folder and delete the plugins in Lampa. Your history is in Lampa, not on the server.

## Troubleshooting

| Problem | What to check |
|---|---|
| `http://SERVER:9118` does not open | `docker compose ps`, then `docker compose logs lampac`. Check the firewall of the computer |
| It opens on the computer but not on the TV | Both must be in the same network, not a guest one. Use the IP address, not `localhost` |
| The standard interface is shown | Restart Lampa completely. Check the address of `tv.js` and the switch in Settings → Interface |
| No video is found | `online.js` is added? Does the title have a source at all? Some sites do not answer from some countries |
| No notices about dubs, no skipping in anime | Open `http://SERVER:9119/health`. The port 9119 must be reachable from the TV |
| Lampa disappeared from an LG TV | Developer Mode expired. Install it again and set up the renewal |
| `ares-novacom --getkey` fails | Key Server is on? The Passphrase is typed exactly? The TV did not go to sleep? |
| The address of the server changed | Reserve it in the router, then add the plugins again with the new one |

## Security and privacy

- **Never forward ports 9118 and 9119 to the internet.** They have no login and are for the home network only.
- Lampac compiles third-party C# modules and runs them with its own rights. Their commit is pinned and they are mounted
  read-only, but do not run them next to anything sensitive. A separate virtual machine is better.
- There are no keys here. The TMDB key comes from Lampa, the root password is generated on your computer, and `passwd` and the
  LG token are outside git.
- The TV and the server ask these services about titles: CUB, TMDB, TheIntroDB, AniSkip, Mikai, Hikka, AnimeON,
  `wh.lme.isroot.in` (top of the week), Google Fonts and the sites of the sources. They see your IP address and the title.

## Files and development

| Path | What it is |
|---|---|
| `setup.sh` | first start and update |
| `compose.yaml` | the containers: Lampac, animap, dubs |
| `init.conf` | Lampac settings |
| `plugin/tv.js` | the interface |
| `plugin/tv-sources.js` | finds dubs and streams; has no interface and also runs in Node.js |
| `plugin/tv-sagas.js` | the list of franchises, built by `sagas.js` |
| `plugin/watch.js`, `plugin/mikai.js` | small plugins for the standard interface |
| `dubs/dubs.js` | a service without dependencies: new Ukrainian dubs and AniSkip marks |
| `catalog/mikai.yaml` | the Mikai catalog for Lampac |
| `tools/lg-devmode-renew.sh` | extends Developer Mode of an LG TV |

The plugins are plain ES5 without a build step, because TVs have old browsers: no arrow functions, `let` or template strings.
Files in `plugin/` are served at once, so after an edit it is enough to reload Lampa.

## Notes

No video is stored or hosted here. The sources belong to third parties, and what you may watch depends on the law where you
live.

This product uses the TMDB API but is not endorsed or certified by TMDB. Not affiliated with Lampa, Lampac, LG, Samsung,
Google or Apple.

Built on [Lampa](https://github.com/yumata/lampa), [Lampac NextGen](https://github.com/lampac-nextgen/lampac) and
[lampac-extra](https://github.com/TrueNihilisme/lampac-extra). Thanks to their authors.

## License

[MIT](LICENSE) for the code in this repository. Lampa, Lampac and lampac-extra are separate projects with their own licenses,
and the film posters and frames in the screenshots belong to their owners.
