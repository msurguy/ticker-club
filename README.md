# Ticker Club

[![Test and publish demo](https://github.com/msurguy/ticker-club/actions/workflows/pages.yml/badge.svg)](https://github.com/msurguy/ticker-club/actions/workflows/pages.yml) [![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

**Practice investing for kids: real companies, virtual money, run from your own home.**

Ticker Club is a paper-trading app for families. Kids explore thousands of US-listed companies, read the price charts, and buy and sell whole shares with pretend cash. A Learning hub with ten hands-on lessons covers what a stock is, why prices move, and when *not* to invest. Parents get a Family dashboard that shows how each child is investing and learning.

It runs on a computer you own, such as a Raspberry Pi, and kids open it in the browser on an iPad, Chromebook or laptop. Accounts, trades and lesson results stay in a SQLite file on that computer. No email is needed for kids, the app has no ads, and nothing is sent to the cloud.

**[▶ Try the demo](https://msurguy.github.io/ticker-club/)**: the whole app runs in your browser on sample prices, with nothing to install.

![Portfolio overview](docs/screenshots/01-overview.png)

---

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [App map](#app-map)
- [Quick start (any computer)](#quick-start-any-computer)
- [Get a market-data API key](#get-a-market-data-api-key)
- [Host it on a Raspberry Pi](#host-it-on-a-raspberry-pi)
- [Kids: using it on an iPad or laptop](#kids-using-it-on-an-ipad-or-laptop)
- [Parents: managing the family](#parents-managing-the-family)
- [The online demo (GitHub Pages)](#the-online-demo-github-pages)
- [Data, backups and recovery](#data-backups-and-recovery)
- [Configuration reference](#configuration-reference)
- [Development](#development)
- [How it's built](#how-its-built)
- [License](#license)

---

## Features

- **Real companies, pretend money.** Browse thousands of US-listed stocks from a bundled Nasdaq screener snapshot, with filters for sector, industry, country, company size, price and daily move. Explore opens on a shelf of companies kids already know: games, food, shoes and stores.
- **Live prices, if you add a key.** With a free [Finnhub](https://finnhub.io) key, quotes are live and stream over a WebSocket. Premarket and after-hours prices come from Yahoo Finance's public chart. Without a key, the app runs on clearly labeled sample prices.
- **Honest order tickets.** Kids buy and sell whole shares at a reviewed price, and each trade has a $1 virtual fee. Selling shows the gain or loss the trade locks in. Activity totals trades, locked-in gains and fees.
- **Ten interactive lessons.** Each lesson has simulators, a three-question quiz with stars, and a "try it in the app" challenge. The last lesson helps kids write their own investing plan.
- **Company research.** Each company page has a plain-language description, company facts, and up to four recent headlines. Headlines that name the company come first, and headlines with violent or adult wording are left out.
- **Family accounts.** Parents create child logins with a username and PIN. From the Family dashboard they add cash, see holdings, trades, watchlists, quiz results and plans, reset PINs, or remove an account.
- **Works like an app on iPad.** Use **Add to Home Screen** to open it full-screen. Light and dark themes are included, and links can be bookmarked (`#/explore?stock=AAPL`, `#/learn/charts/3`).
- **Private by design.** Everything is stored in one SQLite file on your computer. Passwords are hashed with scrypt, sessions use HttpOnly cookies, and sign-in pauses after repeated wrong PINs.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/02-explore.png" alt="Explore shelf of familiar companies"><br><sub><b>Explore</b>: starts on companies kids already know.</sub></td>
    <td width="50%"><img src="docs/screenshots/03-explore-all.png" alt="All companies ranked by market cap"><br><sub><b>All companies</b>: thousands of stocks with sector, size and price filters.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/04-company.png" alt="Company page with chart and order ticket"><br><sub><b>Company page</b>: price chart, about the business, news and the order ticket.</sub></td>
    <td><img src="docs/screenshots/05-sell-review.png" alt="Reviewing a sell order"><br><sub><b>Review before selling</b>: shows the gain or loss the sale locks in.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/06-activity.png" alt="Trading activity"><br><sub><b>Activity</b>: every trade, with totals for locked-in gains and fees.</sub></td>
    <td><img src="docs/screenshots/07-glossary.png" alt="Glossary popover"><br><sub><b>Built-in glossary</b>: tap any ⓘ term for a kid-friendly definition.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/08-learn.png" alt="Learning hub"><br><sub><b>Learning hub</b>: ten lessons, with stars and progress.</sub></td>
    <td><img src="docs/screenshots/09-lesson-activity.png" alt="Lesson activity"><br><sub><b>Hands-on lessons</b>: simulators instead of walls of text.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/10-lesson-quiz.png" alt="Lesson quiz"><br><sub><b>Quizzes</b>: three questions per lesson, and the best score is saved.</sub></td>
    <td><img src="docs/screenshots/11-lesson-plan.png" alt="Investing plan"><br><sub><b>My investing plan</b>: a goal, a timeline and personal rules.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/19-lesson-supply-demand.png" alt="Supply and demand lesson"><br><sub><b>Why prices move</b>: a supply-and-demand simulator.</sub></td>
    <td><img src="docs/screenshots/28-lesson-scenarios.png" alt="When not to invest lesson"><br><sub><b>When NOT to invest</b>: green, yellow or red situations.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/15-family.png" alt="Family dashboard"><br><sub><b>Family dashboard</b>: a card for each child.</sub></td>
    <td><img src="docs/screenshots/16-family-child.png" alt="Child detail for parents"><br><sub><b>Child detail</b>: holdings, trades, lessons and plan; add cash or reset a PIN.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/17-add-child.png" alt="Add a child"><br><sub><b>Add a child</b>: a username, a PIN and starting cash. No email is needed.</sub></td>
    <td><img src="docs/screenshots/12-sign-in.png" alt="Sign in"><br><sub><b>Sign in</b>: kids use their username and PIN.</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/13-overview-dark.png" alt="Overview in dark mode"><br><sub><b>Dark mode</b>: Auto, Light or Dark, from the profile menu.</sub></td>
    <td><img src="docs/screenshots/14-company-dark.png" alt="Company page in dark mode"><br><sub><b>Dark company page</b></sub></td>
  </tr>
</table>

<details>
<summary><b>More lesson screenshots</b></summary>

| | |
|---|---|
| ![What is a stock](docs/screenshots/18-lesson-ownership.png) | ![Chart detective](docs/screenshots/20-lesson-chart-detective.png) |
| ![Zoom out](docs/screenshots/21-lesson-zoom-out.png) | ![Valuation](docs/screenshots/22-lesson-valuation.png) |
| ![Volatility](docs/screenshots/23-lesson-volatility.png) | ![Headlines](docs/screenshots/24-lesson-headlines.png) |
| ![Diversify](docs/screenshots/25-lesson-diversify.png) | ![Compounding](docs/screenshots/26-lesson-compounding.png) |
| ![Timing](docs/screenshots/27-lesson-timing.png) | ![Roller coaster](docs/screenshots/29-lesson-roller-coaster.png) |

</details>

## App map

Every page has its own address, so refresh, the back button and bookmarks all work.

```mermaid
flowchart TD
    Start([Open Ticker Club]) --> Who{Signed in?}
    Who -- "No" --> Jamie["Practice account 'Jamie'<br/>sample portfolio"]
    Who -- "Kid" --> Overview
    Who -- "Parent with kids" --> Family

    Jamie --> Overview
    Jamie -. Create family account .-> Signup[Parent sign-up]
    Jamie -. Sign in .-> Signin["Sign in<br/>email + password or username + PIN"]
    Signup --> Family
    Signin --> Overview

    subgraph Nav["Top navigation"]
        Overview["Overview<br/>#/overview"]
        Explore["Explore<br/>#/explore"]
        Activity["Activity<br/>#/activity"]
        Learn["Learn<br/>#/learn"]
        Family["Family (parents)<br/>#/family"]
    end

    Overview --> Value[Portfolio value chart<br/>1D · 1W · 1M · 3M · ALL]
    Overview --> Holdings[Holdings and buying power]
    Overview --> Watch["Watchlist<br/>#/overview?watch=1"]

    Explore --> Shelf[Familiar companies shelf]
    Explore --> All["All companies<br/>filters: sector, size, price, move"]
    Shelf --> Company
    All --> Company
    Watch --> Company
    Holdings --> Company

    Company["Company dialog<br/>#/explore?stock=AAPL"] --> Chart[Price chart]
    Company --> Research[About · facts · news]
    Company --> Ticket[Buy / Sell ticket]
    Ticket --> Review[Review order] --> Done[Trade recorded<br/>$1 virtual fee]
    Done --> Activity

    Activity --> Totals[Trades · locked-in gains · fees]

    Learn --> Lessons["10 lessons<br/>#/learn/charts/3"]
    Lessons --> Sim[Simulators] --> Quiz[3-question quiz ★] --> Try[Try it in the app]
    Lessons --> Plan[My investing plan]

    Family --> Child["Child detail<br/>#/family/12"]
    Family --> AddChild[Add a child]
    Child --> Manage[Add cash · new PIN · rename · remove]
    Child --> Progress[Holdings · trades · lessons · plan]

    Profile[Profile menu] --> Theme[Theme: Auto / Light / Dark]
    Profile --> Pin[Change PIN or password]
    Profile --> Out[Sign out]
```

How the pieces fit together on a home network:

```mermaid
flowchart LR
    subgraph Home["Your home network"]
        iPad["iPad (Safari)"]
        Laptop["Laptop (Chrome, Edge, Safari, Firefox)"]
        subgraph Pi["Raspberry Pi"]
            Server["Node server<br/>server/start.mjs"] --> DB[("SQLite<br/>data/club.sqlite")]
        end
        iPad -- "http://stocks.local:5173" --> Server
        Laptop --> Server
    end
    Server -- "quotes, company facts, news<br/>(optional API key)" --> Finnhub[(Finnhub)]
    Server -- "premarket and after-hours prices" --> Yahoo[(Yahoo Finance chart)]
```

## Quick start (any computer)

You need **Node.js 22.13 or newer**, which includes built-in SQLite. Check your version with `node -v`.

```sh
git clone https://github.com/msurguy/ticker-club.git
cd ticker-club
npm ci
cp .env.example .env        # then paste your API key (optional, see below)
npm run dev
```

Open <http://127.0.0.1:5173>. You'll land in **Jamie**, a practice account with a few months of sample trades and lessons. Choose **Jamie → Create family account** to make the parent login, then go to **Family → Add a child**.

To serve the production build:

```sh
npm run build
npm start                    # http://127.0.0.1:5173
```

## Get a market-data API key

Ticker Club works without a key: every account uses labeled sample prices. For real prices, company facts and news, get a free key from **Finnhub**:

1. Go to **<https://finnhub.io/register>** and create a free account.
2. Open your **[Dashboard](https://finnhub.io/dashboard)** and copy the **API key**.
3. Paste it into the `.env` file in the project folder:

   ```sh
   FINNHUB_API_KEY=your_key_here
   ```

4. Restart the server (`npm run dev`, `npm start`, or `sudo systemctl restart ticker-club`).

What the key turns on:

| Feature | Without a key | With a Finnhub key |
|---|---|---|
| Practice account (Jamie) | Sample prices and sample history | Live quotes |
| Family accounts (parents and kids) | Need a key, or set `SAMPLE_PRICES=1` | Live quotes and chart history |
| Company facts and news | Hidden | Industry, exchange, IPO date, logo, 4 recent headlines |
| Premarket and after-hours | — | Newer minute prices from Yahoo Finance's public chart (no key needed) |

The free Finnhub plan allows 60 requests a minute, and the app stays under 50. Quotes are cached and recorded once a minute in SQLite, so stock charts grow from your own archive over time. Company facts are cached for a day and news for 15 minutes. `.env` is git-ignored, so keep the key there and never commit it.

> **No key yet?** Add `SAMPLE_PRICES=1` to `.env` to put family accounts on sample prices too, so the whole family can try the app first.

## Host it on a Raspberry Pi

A Raspberry Pi 4 or 5 (or a Pi 3B+ / Zero 2 W) running **Raspberry Pi OS 64-bit (Bookworm or newer)** is plenty. Any always-on Linux, macOS or Windows computer works the same way.

### 1. Prepare the Pi

In **Raspberry Pi Imager**, set a hostname such as `stocks`, a username, Wi-Fi and SSH. Then connect over SSH:

```sh
ssh pi@stocks.local
```

### 2. Install Node.js 22

Raspberry Pi OS's own `nodejs` package is too old. Install Node 22 from NodeSource:

```sh
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs git
node -v    # must print v22.13 or newer
```

### 3. Get the app

```sh
cd ~
git clone https://github.com/msurguy/ticker-club.git
cd ticker-club
npm ci
npm run build
cp .env.example .env
nano .env                  # paste FINNHUB_API_KEY (optional)
npm test                   # optional: checks order accounting, sign-in, etc.
```

### 4. Start it on boot

A ready-made systemd unit is in [`deploy/ticker-club.service`](deploy/ticker-club.service). It listens on the home network (`HOST=0.0.0.0`, port `5173`), reads `.env`, and restarts if it crashes.

```sh
sudo cp deploy/ticker-club.service /etc/systemd/system/
sudo nano /etc/systemd/system/ticker-club.service   # change "pi" and the folder if yours differ
sudo systemctl daemon-reload
sudo systemctl enable --now ticker-club
```

| Task | Command |
|---|---|
| Status | `sudo systemctl status ticker-club` |
| Restart (after editing `.env`) | `sudo systemctl restart ticker-club` |
| Follow the logs | `journalctl -u ticker-club -f` |
| Update to the latest version | `git pull && npm ci && npm run build && sudo systemctl restart ticker-club` |
| Stop starting on boot | `sudo systemctl disable --now ticker-club` |

### 5. Open it from other devices

Raspberry Pi OS advertises its hostname over mDNS (Avahi), so iPads, Macs, Windows 10/11 and most Linux devices can open:

**<http://stocks.local:5173>** (use your own hostname)

If a device can't resolve `.local` names (some Android devices can't), use the Pi's IP address: run `hostname -I` on the Pi, then open `http://192.168.x.y:5173`. Ask your router to give the Pi a fixed address (a DHCP reservation) so the address doesn't change.

If you turned on the `ufw` firewall, allow your home network, adjusting the subnet to match yours:

```sh
sudo ufw allow from 192.168.0.0/16 to any port 5173 proto tcp
```

### Optional: HTTPS on your network

Family passwords travel as plain HTTP on your home Wi-Fi. For HTTPS, put a reverse proxy such as [Caddy](https://caddyserver.com) in front of the app and set `COOKIE_SECURE=1` in `.env`. Keep the app private to your home network: **don't forward the port on your router.**

## Kids: using it on an iPad or laptop

1. **Open the address** a parent gives you, such as `http://stocks.local:5173`, in Safari (iPad) or any browser (laptop or Chromebook).
2. **Sign in** with **Sign in → username and PIN**. A parent creates your username in the Family tab.
3. **Install it like an app** (optional):
   - **iPad / iPhone:** tap **Share → Add to Home Screen**. Ticker Club opens full-screen from its own icon.
   - **Chrome or Edge on a laptop:** use **⋮ → Cast, save and share → Install page as app** (or the install icon in the address bar).
4. **Things to try:**
   - **Learn → What is a stock?** Finish a lesson to earn up to ★★★, then do the "try it in the app" challenge.
   - **Explore** a company you know. Read about the business and the news, then press **Review buy order**.
   - Add companies to your **Watchlist** and check back on how they move.
   - Look at **Activity** to see which sells locked in a gain and how much you paid in fees.
   - Make **My investing plan** in the last lesson: a goal, how long you'll wait, and your own rules.
5. **Change your PIN** from the profile menu (top right) any time.

> Ticker Club uses **virtual money only**. Nothing you do in the app buys real shares.

## Parents: managing the family

- **Create the parent account:** from the practice account, choose **Jamie → Create family account** (email and a password of 8+ characters). Lesson progress and the watchlist carry over; the practice portfolio doesn't.
- **Add a child:** **Family → Add a child**. Choose a name, a username, a PIN of at least 4 characters, and starting cash.
- **Check in:** each child's card shows portfolio value, cash, lessons, stars and last trade. Open a card to see holdings, trades, watchlist, quiz results and their investing plan.
- **Allowance day:** **Add cash** counts as money put in, so it never shows up as a gain. Earlier chart points rise by the same amount, so the chart keeps showing investing results instead of a jump.
- **Forgot a PIN?** Open the child and set a new one. This signs the child out on every device. Sign-in pauses for five minutes after five wrong tries.
- **Parent locked out?** On the host computer run `npm run reset-password -- you@example.com`, sign in with the one-time password it prints, and choose a new one.

## The online demo (GitHub Pages)

The demo at **<https://msurguy.github.io/ticker-club/>** needs no server. `npm run build:demo` bundles the **real server code** (`server/api.mjs`) into the page:

- `node:sqlite` is swapped for [sql.js](https://sql.js.org) (SQLite compiled to WebAssembly) and `node:crypto` for a small browser version (`src/demo/`).
- Requests that would go to `/api/...` go to the in-page server instead.
- Every account runs on sample prices, and the database is saved to the browser's `localStorage`. Visitors can sign up, add kids, trade and take lessons, and it's all still there after a refresh. **Reset demo** in the footer starts over.

Run it locally:

```sh
npm run build:demo
npm run preview:demo        # http://localhost:4173
```

**Publishing:** [`.github/workflows/pages.yml`](.github/workflows/pages.yml) tests every push and deploys the demo to GitHub Pages.

1. In the repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Pushes to `main` deploy automatically once the repository is public. While it's private, run **Actions → Test and publish demo → Run workflow** by hand. (Pages on private repositories needs a paid GitHub plan.)

The build reads the Pages base path automatically, so a renamed fork or a custom domain works without changes.

## Data, backups and recovery

SQLite stores accounts, password hashes, sessions, watchlists, trades, quotes, portfolio snapshots, lesson results and investing plans in `data/club.sqlite`. Set `DATA_DIR` to use another folder.

```sh
npm run backup                     # consistent copy, safe while the app is running
```

Back up every night with `crontab -e`:

```cron
0 3 * * * cd /home/pi/ticker-club && BACKUP_DIR=/home/pi/ticker-club-backups /usr/bin/node server/backup.mjs
```

**To restore:** stop the server, move the current data folder aside, create a fresh data folder, copy the backup you want into it as `club.sqlite`, and start the server again.

## Configuration reference

Set these in `.env` (copy from [`.env.example`](.env.example)) or as environment variables.

| Variable | Default | What it does |
|---|---|---|
| `FINNHUB_API_KEY` | *(empty)* | Live quotes, company facts and news. Empty means sample prices. |
| `HOST` | `127.0.0.1` | Use `0.0.0.0` to accept connections from other devices. |
| `PORT` | `5173` | Port for both `npm run dev` and `npm start`. |
| `DATA_DIR` | `data` | Folder for `club.sqlite`. |
| `BACKUP_DIR` | `backups` | Where `npm run backup` writes copies. |
| `COOKIE_SECURE` | *(unset)* | Set to `1` when serving over HTTPS. |
| `SAMPLE_PRICES` | *(unset)* | Set to `1` to put every account on sample prices (ignored when a key is set). |

## Development

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server with the API, with hot reload |
| `npm test` | Order accounting, duplicate requests, permissions, PIN sign-in, child management, lessons, headline filtering (temporary database) |
| `npm run build` | Production client in `dist/` for `npm start` |
| `npm start` | Production server (`server/start.mjs`) |
| `npm run build:demo` | Static, server-free demo in `dist-demo/` |
| `npm run preview:demo` | Serve the demo build locally |
| `npm run backup` | Snapshot the database |
| `npm run reset-password -- <email>` | One-time password for a locked-out parent |
| `node scripts/update-catalog.mjs` | Refresh the bundled company directory (`server/listings.json`) |
| `node scripts/screenshots.mjs` | Regenerate `docs/screenshots` with headless Chrome and a made-up family |

## How it's built

- **Client** (`src/`): React 19 and Vite, with hash routing and no UI framework. `main.jsx` holds the shell and routing, `Explore.jsx`, `Trade.jsx` (company dialog and order ticket), `Portfolio.jsx`, `Family.jsx`, `Learn.jsx` (all ten lessons), `Research.jsx`, `ui.jsx` and `visuals.jsx` (hand-drawn SVG charts and logos). Every colour is a named light/dark token in `src/tokens.css`. The DM Sans font is bundled, so the app needs no internet connection for fonts.
- **Server** (`server/`): plain `node:http` with built-in `node:sqlite` and no framework. `api.mjs` holds the endpoints and order accounting, `market.mjs` handles Finnhub REST and WebSocket quotes with rate limiting, `extended.mjs` handles extended-hours prices, `research.mjs` handles company facts and news filtering, and `catalog.mjs` holds the company directory and friendly names.
- **Demo** (`src/demo/`): browser versions of `node:sqlite`, `node:crypto` and `node:fs`, so the same server code runs on GitHub Pages.

Only market orders are supported. Limit orders, price alerts, corporate actions (splits and dividends) and historical backfill are on the roadmap.

## License

[MIT](LICENSE) © 2026 Maks Surguy

The bundled company directory (`server/listings.json`) is a snapshot of public Nasdaq screener data. Market data from Finnhub and Yahoo Finance is subject to their own terms.

---

*Ticker Club is an educational simulator. It uses virtual money, it isn't financial advice, and it isn't affiliated with Finnhub, Yahoo or any company shown.*
