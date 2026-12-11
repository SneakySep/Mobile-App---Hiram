# Mobile-App---Hiram
Hiram is a simple everyday term focusing on managing money owed to you.

The app is an Expo SDK 58 / React Native 0.88 client backed by a small PHP 8.2
API and a MySQL 8 database. Docker runs the whole stack with one command;
XAMPP remains supported for local PHP development.

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/login.png" width="200" alt="Sign in screen"><br><sub>Sign in</sub></td>
    <td align="center"><img src="docs/screenshots/home.png" width="200" alt="Home dashboard"><br><sub>Home</sub></td>
    <td align="center"><img src="docs/screenshots/debts.png" width="200" alt="Debts list"><br><sub>Debts</sub></td>
    <td align="center"><img src="docs/screenshots/people.png" width="200" alt="People list"><br><sub>People</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/debt-detail.png" width="200" alt="Debt detail"><br><sub>Debt detail</sub></td>
    <td align="center"><img src="docs/screenshots/person-detail.png" width="200" alt="Person detail"><br><sub>Person detail</sub></td>
    <td align="center"><img src="docs/screenshots/new-debt.png" width="200" alt="Record a debt"><br><sub>Record a debt</sub></td>
    <td align="center"><img src="docs/screenshots/profile.png" width="200" alt="Profile"><br><sub>Profile</sub></td>
  </tr>
</table>

### Loading and error states

Every screen loads through a shape-matched skeleton, and any query that fails
shows a retry that stays scoped to the part of the page it broke.

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/loading-home.png" width="176" alt="Home loading skeleton"><br><sub>Loading</sub></td>
    <td align="center"><img src="docs/screenshots/error-full.png" width="176" alt="Full-screen error with retry"><br><sub>Full-screen error</sub></td>
    <td align="center"><img src="docs/screenshots/error-section.png" width="176" alt="Section-level error"><br><sub>Section error</sub></td>
    <td align="center"><img src="docs/screenshots/error-banner.png" width="176" alt="Save failure banner"><br><sub>Save failure</sub></td>
    <td align="center"><img src="docs/screenshots/not-found.png" width="176" alt="Not found"><br><sub>Not found</sub></td>
  </tr>
</table>

## Reminders and exports

Both features live on the Profile tab and work from the ledger already loaded on
the device; no extra API endpoints or background service are required.

- **Due-date reminders** - turn on the device-local switch once and allow
  notifications. On Android and iPhone the app schedules one local notification
  at 9:00 AM on each open debt's due date. On the web it shows one grouped
  browser notification per day when a due date has arrived, but only while Hiram
  is open; browsers cannot run a scheduler after the tab is closed.
- Reminder preferences stay on the device (`SecureStore` on native,
  `localStorage` on web). Scheduling is refreshed from the ledger, signing out
  clears native schedules (notifications can contain debtor names), and tapping
  a native reminder opens that debt. Hiram does not send push notifications or
  upload notification data.
- **Ledger spreadsheet** - downloads a CSV of every active debt and payment,
  with a running outstanding balance. The file opens directly in Excel, Numbers,
  or Google Sheets.
- **Print statement** - builds an ink-friendly per-person statement with totals
  and balances, then opens the system print dialog. Choose **Save as PDF** there
  to keep a copy. On Android and iPhone the CSV goes through the share sheet and
  the statement through the native print sheet.

Soft-deleted debts are excluded from both exports because they come from the
same active-ledger snapshot the app uses everywhere else. If notification
permission was denied, enable it for Hiram (or the site, on web) in the system
settings before toggling reminders on again.

## Account recovery and deletion

Hiram does not send reset emails. Each account can save a one-time recovery code
from **Profile → Account → Recovery code**. The server stores only a bcrypt hash
of the code, shows it once, and consumes it when used. Recovery sets a new
password and signs out every device.

If both the password and the recovery code are lost, the person running the
server can reset it from the backend. This also revokes every session:

```powershell
docker compose exec backend php database/reset-password.php user@example.com 'new-password'
```

The password is passed on the command line; clear your shell history on a shared
host. **Profile → Danger zone → Delete account** permanently removes the account
and cascades through its people, debts, payments, and sessions. It cannot be
undone.

Existing databases gain the `users.recovery_hash` column the next time the
installer runs. Docker does this on `docker compose up`; for XAMPP, re-run
`php database\install.php` once after updating.

## Backup and restore

The MySQL Docker volume is not a backup. Dump it regularly from the repository
root:

```powershell
.\scripts\backup-db.ps1
# or: .\scripts\backup-db.ps1 -OutputDir D:\HiramBackups
```

Dumps land in `backups/` (ignored by git) as UTF-8 SQL. To restore, take a fresh
backup first and confirm the overwrite:

```powershell
.\scripts\restore-db.ps1 -File .\backups\hiram-20261211-120000.sql
```

Rehearse a restore against a scratch database before trusting a backup:

```powershell
docker compose exec -T db mysql -uroot -phiramroot -e "CREATE DATABASE hiram_restore_test"
.\scripts\restore-db.ps1 -File .\backups\hiram-20261211-120000.sql -DbName hiram_restore_test -Force
docker compose exec -T db mysql -uroot -phiramroot -e "SHOW TABLES FROM hiram_restore_test"
docker compose exec -T db mysql -uroot -phiramroot -e "DROP DATABASE hiram_restore_test"
```

For XAMPP, use the bundled tools through `cmd` so PowerShell does not rewrite
the dump as UTF-16:

```powershell
cmd /c '"E:\Xampp\Files\mysql\bin\mysqldump.exe" -u root hiram_db > hiram-backup.sql'
cmd /c '"E:\Xampp\Files\mysql\bin\mysql.exe" -u root hiram_db < hiram-backup.sql'
```

## Before exposing Hiram

The Compose stack is a local-development setup. Before putting Hiram on a
shared or public network:

- Keep `APP_DEBUG=false`; it is already the default and exposes exception
  details when enabled.
- Set `CORS_ORIGIN` to the exact web origin, e.g. `https://ledger.example.com`.
  Leave it empty for a same-origin nginx deployment; the API sends no CORS
  headers when unset. `*` is only for local development.
- Terminate TLS at a reverse proxy and expose only the proxy. Do not publish
  MySQL or the backend container.
- Replace the MySQL root credentials and use a least-privilege database user.
  Never commit `Backend/.env`.
- Schedule `scripts/backup-db.ps1`, copy dumps off the host, and rehearse a
  restore.
- Create a recovery code for every account and keep the admin reset command
  available.
- The rate limiter is file-backed inside the backend container. It fits a
  single-host deployment; use a shared store if you run multiple API replicas.

## Stack

- **Frontend:** Expo, React Native, Expo Router
- **Backend:** PHP 8.2, PDO MySQL
- **Database:** MySQL 8 (Docker) or XAMPP MySQL
- **Web server:** nginx serves the Expo web build and proxies `/api`

## Run with Docker (recommended)

### Requirements

- Docker Desktop with the WSL 2 backend enabled
- Node.js 22.13 or newer, only for Expo Go or host-side Expo web development

### First run

```powershell
docker compose up -d --build
```

The stack starts MySQL, waits for it to become healthy, runs the schema
installer, starts the PHP API, and serves the web build on:

```text
http://localhost:3000
```

The installer container exits with code 0 after setup; that is expected.

Demo account:

```text
demo@hiram.app
password123
```

Health check (through the nginx API proxy):

```text
http://localhost:3000/api/health
```

### What runs

- `db` - MySQL 8, internal only, data stored in the `hiram_db` volume
- `installer` - applies the schema and demo seed once, then exits
- `backend` - PHP 8.2 + Apache, internal only, DocumentRoot is `public/`
- `frontend` - nginx serving the Expo web build and proxying `/api` to backend

Only port **3000** is published to the host. MySQL and PHP are not exposed
directly. The browser talks to the API through the same origin (`/api`), so the
web app also works over the LAN at `http://<your-lan-ip>:3000`.

This stack is for local development. Port 3000 is published on all interfaces
so phones can reach it; do not expose it to the public internet or reuse these
database credentials in production.

The Docker image intentionally excludes `Backend/.env`; the container reads its
database settings from `docker-compose.yml`. The `Backend/.env` file is used
only by the non-Docker workflow.

### Everyday commands

```powershell
docker compose ps -a                # show services and installer exit code
docker compose logs -f installer    # first-run schema output and credentials
docker compose logs -f backend
docker compose logs -f frontend

docker compose up -d --build        # rebuild after code changes

# Re-run the idempotent installer (safe on an existing database)
docker compose run --rm installer php database/install.php

docker compose down                 # stop, keep the database volume
docker compose down -v              # stop and delete the database
docker compose up -d --build        # fresh database + demo seed
```

Database data persists in the Compose volume (`mahiram_hiram_db` for this
folder). `docker compose down -v` is destructive: it deletes that volume and
the next start reseeds the demo data.

### Expo web with hot reload

Keep the Docker stack running and start Expo on the host:

```powershell
cd Frontend
npm install
npm run web
```

The web app opens at `http://localhost:8081` and calls the Docker API proxy on
port 3000 of the same host. The Docker frontend on port 3000 serves the
production-style static build; both can run at the same time.

Do not run the XAMPP PHP server on port 3000 while the Docker stack is up.

## Run on Android and iPhone with Expo Go

The native app runs inside Expo Go while Docker (or the XAMPP PHP server)
provides the API. The phone and PC must be on the same Wi-Fi network.

Requirements:

- Docker Desktop with the stack running, or the XAMPP PHP API
- Node.js 22.13 or newer
- Expo Go with SDK 58 support on Android and iPhone
- Windows Firewall allowing inbound TCP **3000** (Docker web/API) and **8081**
  (Expo Metro)

Start Expo in LAN mode from `Frontend`:

```powershell
npx expo start --lan
```

Then:

- Android: open Expo Go and scan the QR code.
- iPhone: scan the QR code with the Camera app and allow Local Network access.

The app derives the API host from the Expo dev server, so the phone calls:

```text
http://<your-pc-lan-ip>:3000/api
```

The Profile tab shows the resolved API base URL, which is the quickest way to
confirm the phone picked the right address.

This project targets Expo SDK 58. Store versions of Expo Go can lag a new SDK
by a few weeks. If Expo Go reports an SDK mismatch, update it. Android SDK 58
Expo Go builds are also available from <https://expo.dev/go>. On iPhone, use
the App Store Expo Go once it supports SDK 58, or a TestFlight/EAS Go build with
an Apple Developer account.

### API URL override

No `.env` edit is needed when your PC's IP changes. If you need a fixed
override, uncomment and set `EXPO_PUBLIC_API_URL` in `Frontend/.env`:

```text
EXPO_PUBLIC_API_URL=http://192.168.0.102:3000/api
```

For host-side web development against the Docker proxy, this also works:

```text
EXPO_PUBLIC_API_URL=http://localhost:3000/api
```

## Windows Firewall and network

Allow inbound TCP **3000** for the API and **8081** for Expo Metro:

```powershell
New-NetFirewallRule -DisplayName "Hiram API 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
New-NetFirewallRule -DisplayName "Expo Metro 8081" -Direction Inbound -Protocol TCP -LocalPort 8081 -Action Allow -Profile Private
```

On a trusted home network, set the Ethernet adapter to the Private profile if it
is currently Public:

```powershell
Set-NetConnectionProfile -InterfaceAlias "Ethernet" -NetworkCategory Private
```

If Expo picks the WSL virtual adapter instead of the Wi-Fi/Ethernet address,
force the LAN address before starting:

```powershell
$env:REACT_NATIVE_PACKAGER_HOSTNAME = "192.168.0.102"
npx expo start --lan
```

Verify the phone can reach the API by opening this in its browser:

```text
http://<your-pc-lan-ip>:3000/api/health
```

## Run without Docker (XAMPP)

Use this when Docker is unavailable or when you want to work on the PHP code
with the built-in server.

1. Start MySQL from the XAMPP Control Panel.
2. Make sure `Backend\.env` exists and matches your database settings.
3. Run the database installer once.
4. Start the PHP API on port 3000.
5. Start the Expo app.

```powershell
cd Backend

# Create Backend\.env from the template if it does not exist yet.
Copy-Item .env.example .env

# Create the database, tables, and demo data.
php database\install.php

# Start the API on all interfaces so phones can reach it.
php -S 0.0.0.0:3000 -t public public/index.php
```

If `php` is not on your PATH, use the XAMPP binary. For this machine:

```powershell
& "E:\Xampp\Files\php\php.exe" database\install.php
& "E:\Xampp\Files\php\php.exe" -S 0.0.0.0:3000 -t public public/index.php
```

The installer is safe to run again: existing data is left alone unless you pass
`--fresh`, which drops the database first.

```powershell
# Destructive: drop the database and reseed the demo data.
php database\install.php --fresh
```

Then start the web app from `Frontend`:

```powershell
npm install
npm run web
```

The web app opens at `http://localhost:8081` and calls the API on port 3000 of
the same host.

The XAMPP defaults are `127.0.0.1:3306`, database `hiram_db`, user `root`, and a
blank password. If your installation differs, edit the `DB_*` values in
`Backend\.env`.

If you serve `Backend\public` through XAMPP Apache instead of the PHP built-in
server, set `EXPO_PUBLIC_API_URL` to that Apache URL and keep `APP_URL` in
`Backend\.env` in sync.

## Tests and CI

### API regression suite

`Backend\tests\api-tests.php` is a dependency-free PHP suite that exercises the
live API: auth and rate limiting, recovery codes, account deletion, money math,
soft delete/restore, password changes with session revocation, and tenant
isolation. It creates throwaway accounts per run, so it never reads or changes
the demo data. Any failed check exits non-zero.

With the Docker stack or the PHP server running:

```powershell
php Backend\tests\api-tests.php
```

The suite defaults to `http://localhost:3000/api`. Point it somewhere else with
`TEST_API_URL`:

```powershell
$env:TEST_API_URL = 'http://localhost/MA%20Hiram/Backend/public/api'
php Backend\tests\api-tests.php
```

If you run it many times in an hour, the registration throttle (10 new accounts
per IP) can start rejecting test users. Clear the file-backed counters inside
the Docker backend:

```powershell
docker compose exec backend sh -c "rm -f /tmp/hiram-throttle-*.json"
```

`Backend\tests\api-smoke.ps1` remains available as a verbose, print-only probe
when you want to see every status code while debugging.

### Frontend unit tests

The app uses Jest 30 with `jest-expo` and React Native Testing Library. Tests
live beside the code in `src/**/__tests__` and cover the money/date helpers,
form validation, API error wording, the CSV/statement builders, web reminders,
file and print helpers, and the reminder toggle. No database or API is needed.

From `Frontend`:

```powershell
npm test                 # run once
npm run test:coverage    # run with coverage (text + lcov)
npm run test:ci          # CI mode
```

Coverage is collected from `src/**` and written to `Frontend/coverage`. The core
modules have per-file thresholds, so a regression in the tested helpers fails
CI; screens are reported but not gated yet. Jest pins the web implementations of
`reminders.ts` and `fileExport.ts`; the `.native.ts` variants run on-device.

### GitHub Actions

`.github/workflows/ci.yml` runs on every push to `main`, every pull request, and
manual dispatch:

- **Backend:** PHP lint for every file, a MySQL 8 service, the installer against
  a fresh database, then the full API regression suite.
- **Frontend:** `npm ci`, `npm run typecheck`, `npm run lint`, and
  `npm run test:ci` (Jest with coverage).

## Troubleshooting

- **Docker Desktop is unable to start:** enable the Windows Virtual Machine
  Platform and WSL 2, then reboot. In an elevated PowerShell:
  `wsl --install --no-distribution`. Confirm with `wsl -l -v` and
  `docker info --format '{{.ServerVersion}}'`.
- **Port 3000 is already in use:** stop the XAMPP PHP server or any other
  process on that port before `docker compose up`. Check with
  `Get-NetTCPConnection -State Listen -LocalPort 3000`.
- **Docker changes are not showing:** images copy the source at build time.
  Re-run `docker compose up -d --build backend frontend`.
- **Need exception details while debugging:** set `APP_DEBUG: "true"` in
  `docker-compose.yml` (or `APP_DEBUG=true` in `Backend\.env`) and restart the
  API. Turn it off again before exposing the host.
- **Installer failed:** inspect `docker compose logs installer`, fix the database
  settings in `docker-compose.yml`, then run
  `docker compose run --rm installer php database/install.php`.
- **Need a clean database:** `docker compose down -v` then
  `docker compose up -d --build`. This deletes the Docker database volume.
- **Cannot reach the server (non-Docker):** confirm MySQL and the PHP API are
  running, then open `http://localhost:3000/api/health` on the PC.
- **"Too many attempts" after repeated sign-in tests:** the API allows 20 login
  attempts per IP and 5 per account in 15 minutes, and 10 new registrations per
  IP per hour. Wait for the window to pass, delete the
  `hiram-throttle-*.json` files from the system temp directory, or clear them
  inside Docker with `docker compose exec backend sh -c "rm -f /tmp/hiram-throttle-*.json"`.
- **No due-date reminder appears:** allow notifications for Hiram (or for the
  site, on web). Native reminders fire at 9:00 AM on a debt's due date and skip
  debts that are already settled or have no future due date. Web reminders are
  checked only while Hiram is open and show at most once per day.
- **Phone cannot connect:** check that both devices are on the same Wi-Fi, the
  firewall rules exist, and the network profile is Private. Guest Wi-Fi with
  client isolation will block phone-to-PC traffic.
- **The app shows the wrong API host:** open the Profile tab and check the API
  connection row. Set `EXPO_PUBLIC_API_URL` if the detected address is wrong.
- **Expo Go reports an SDK mismatch:** update Expo Go; this project targets
  SDK 58.
- **Phone shows a network error after the PC sleeps:** wake the PC and restart
  Docker Desktop or the PHP API if needed.
- **Using an Expo tunnel:** `npx expo start --tunnel` only tunnels Metro, not
  the API. Use LAN mode, or point `EXPO_PUBLIC_API_URL` at a separately
  tunneled HTTPS API.
- **Expo Go icon:** Expo Go shows its own icon on the home screen. The custom
  Hiram icon and splash screen in `Frontend\assets` are used by standalone
  Android/iOS builds.
