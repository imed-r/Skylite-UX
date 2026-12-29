# Wall display helpers

Files that run on the wall display itself, outside the Skylite container.

## A new display

1. Put Armbian (Debian 13, _minimal_, without a desktop) or plain Debian 13 on the board or PC and connect it to the internet, best by cable.
2. Run this on it, and paste the client ID and secret of the Google app when asked:

   ```sh
   curl -fsSL https://github.com/imed-r/Skylite-UX/releases/latest/download/install.sh | sudo bash
   ```

3. Restart it with `sudo reboot`. The screen opens the welcome, which asks for the WiFi, the ZIP code, the family, the calendar and the lists.

The secret is kept in `/opt/skylite/.env` on the display and never in this repository. For a screen mounted on its side, set the rotation in `/etc/default/skylite-kiosk`. Running the installer again repairs an installation and keeps its data.

## WiFi, power and clock

`skylite-wifi` lets **Settings → WiFi** change the network. It needs netplan with networkd and wpa_supplicant (as on Armbian), and the kiosk browser must open Skylite at `http://localhost:3000`. It listens on `127.0.0.1:3010` only, so phones and other devices cannot change the WiFi. It also restarts or turns off the display and sets its clock to the time zone of the weather location. If a new network does not work, the previous one is put back.

The installer sets it up. By hand:

```sh
install -m 755 skylite-wifi skylite-reset skylite-update /usr/local/bin/
install -m 644 skylite-wifi.service /etc/systemd/system/
systemctl enable --now skylite-wifi
```

It replaces `/etc/netplan/20-wifi.yaml`; set `WIFI_CONFIG` or `WIFI_INTERFACE` in the service to use another file or adapter. Remove the network from any other netplan file first.

`skylite-reset` does the work behind **Settings → Factory reset**, and only the wall display can start it. It erases the database, the backups in `/var/backups/skylite`, the kiosk browser's profile and, if asked, the WiFi. It keeps the client ID and secret of the Google app, so the next family can sign in without making one. It expects the Compose project in `/opt/skylite`; the variables at the top of the script change that.

## Updates

`skylite-update` does the work behind **Settings → Updates**. It installs the newest GitHub release: the app as a container image, and these helpers. The app is stopped and its database copied first. If the new version does not answer, or the power goes out halfway, the earlier version comes back with that copy.

To make a release, publish one on GitHub with a new tag such as `v1.2.0` on the `dev` branch and describe what is new; the family reads that text in Settings. GitHub then runs all checks and builds the image, and displays offer the update once that is finished. Pushing to `dev` alone never reaches a display. The image `ghcr.io/imed-r/skylite-ux` must be public. It runs on 64-bit ARM boards and on ordinary PCs.

## Connecting from a phone

Google and Todoist only send people back to a public HTTPS address. `docs/connect/index.html` is that address. The `gh-pages` branch holds a copy as `connect/index.html`, which GitHub Pages serves (update both together). It passes the sign-in on to the display on the home network. Set `NUXT_SIGN_IN_RELAY_URL` if it is published somewhere else, and add the same address to the Google app's authorized redirect URIs. Until it is online, the phone pages offer a Todoist API token and a private calendar link instead.
