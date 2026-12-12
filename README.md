# IMVU Friend Online Notifier

Chrome extension that sends a desktop notification when your IMVU friends come online.

Unofficial project, not affiliated with IMVU.

## Install

1. Download or clone this repo.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select this folder.

## Use

1. Log in to [imvu.com](https://www.imvu.com) in Chrome.
2. Click the extension icon.
3. Enter your **IMVU user ID** (see below).
4. Add the nicknames to watch, one per line (e.g. `@nickname`).
5. Click **Save**.

The icon shows how many watched friends are online. You get a notification when one of them comes online.

## Find your user ID

On imvu.com, open DevTools (`F12`) → **Network** tab → reload the page → look for a request to `api.imvu.com/user/user-123456789`. The number is your ID.

## Notes

- Only your friends can be watched.
- It uses your browser's IMVU login session. No password is stored, and nothing is sent anywhere except to `api.imvu.com`.
- If the icon shows `!`, your session expired: log in to imvu.com again.
- Chrome must be running to get notifications.
