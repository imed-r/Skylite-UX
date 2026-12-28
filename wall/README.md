# Wall display helpers

Files that run on the wall display itself, outside the Skylite container.

`skylite-wifi` lets **Settings → WiFi** change the network. It needs netplan with networkd and wpa_supplicant (as on Armbian), and the kiosk browser must open Skylite at `http://localhost:3000`. It listens on `127.0.0.1:3010` only, so phones and other devices cannot change the WiFi. If a new network does not work, the previous one is put back.

```sh
install -m 755 skylite-wifi skylite-reset /usr/local/bin/
install -m 644 skylite-wifi.service /etc/systemd/system/
systemctl enable --now skylite-wifi
```

It replaces `/etc/netplan/20-wifi.yaml`; set `WIFI_CONFIG` or `WIFI_INTERFACE` in the service to use another file or adapter. Remove the network from any other netplan file first.

`skylite-reset` does the work behind **Settings → Factory reset**, and only the wall display can start it. It erases the database, the backups in `/var/backups/skylite`, the kiosk browser's profile and, if asked, the WiFi. It keeps the client ID and secret of the Google app, so the next family can sign in without making one. It expects the Compose project in `/opt/skylite`; the variables at the top of the script change that.

## Connecting from a phone

Google and Todoist only send people back to a public HTTPS address. `docs/connect/index.html` is that address. The `gh-pages` branch holds a copy as `connect/index.html`, which GitHub Pages serves (update both together). It passes the sign-in on to the display on the home network. Set `NUXT_SIGN_IN_RELAY_URL` if it is published somewhere else, and add the same address to the Google app's authorized redirect URIs. Until it is online, the phone pages offer a Todoist API token and a private calendar link instead.
