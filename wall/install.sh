#!/bin/bash
# Turns a fresh Debian 13 or Armbian (without a desktop) into a Skylite wall display:
#   curl -fsSL https://github.com/imed-r/Skylite-UX/releases/latest/download/install.sh | sudo bash
# Running it again repairs an installation and keeps its data, version and settings.
set -euo pipefail

RELEASE=${SKYLITE_RELEASE:-https://github.com/imed-r/Skylite-UX/releases/latest/download}
DIR=/opt/skylite
BACKUPS=/var/backups/skylite

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
stop() { printf '\n%s\n' "$*" >&2; exit 1; }

prepare_network() {
  # skylite-wifi owns one file; a network set up earlier, usually by Armbian, moves into it
  if ! command -v netplan > /dev/null || systemctl is-active -q NetworkManager; then
    echo "WiFi can't be changed from the screen here: that needs netplan with systemd-networkd."
    return
  fi
  python3 - <<'PY'
import glob, os, yaml
target = "/etc/netplan/20-wifi.yaml"
interface = next((name for name in sorted(os.listdir("/sys/class/net"))
                  if os.path.isdir(f"/sys/class/net/{name}/wireless")), None)
if not interface:
    print("No WiFi adapter found; using the cable.")
elif not os.path.exists(target):
    found = {}
    for path in sorted(glob.glob("/etc/netplan/*.yaml")):
        with open(path) as file:
            data = yaml.safe_load(file) or {}
        wifis = (data.get("network") or {}).pop("wifis", None)
        if not wifis:
            continue
        found.update(wifis)
        with open(path, "w") as file:
            yaml.safe_dump(data, file)
    if not found:
        # WiFi can only look for networks while one is configured, so this names one that does not exist
        found = {interface: {"dhcp4": True, "dhcp6": True, "access-points": {
            "skylite-not-set-up": {"password": os.urandom(16).hex()}}}}
    with open(os.open(target, os.O_WRONLY | os.O_CREAT, 0o600), "w") as file:
        yaml.safe_dump({"network": {"version": 2, "renderer": "networkd", "wifis": found}}, file)
if interface and interface != "wlan0":
    folder = "/etc/systemd/system/skylite-wifi.service.d"
    os.makedirs(folder, exist_ok=True)
    with open(folder + "/interface.conf", "w") as file:
        file.write(f"[Service]\nEnvironment=WIFI_INTERFACE={interface}\n")
PY
  # Without this, a display that can't find its WiFi shows a black screen for two minutes
  mkdir -p /etc/systemd/system/systemd-networkd-wait-online.service.d
  cat > /etc/systemd/system/systemd-networkd-wait-online.service.d/skylite.conf <<'CONF'
[Service]
ExecStart=
ExecStart=/lib/systemd/systemd-networkd-wait-online --any --timeout=20
CONF
  netplan generate # takes effect at the restart, so this connection stays up until then
}

ask_google() {
  # Without these the family can still connect a calendar by its private link
  grep -q '^GOOGLE_CLIENT_ID=.' "$DIR/.env" && return
  local id=${GOOGLE_CLIENT_ID:-} secret=${GOOGLE_CLIENT_SECRET:-}
  if [ -z "$id" ] && { : < /dev/tty; } 2> /dev/null; then
    say "Google sign-in"
    echo "Paste the client ID and secret of your Google app, or press Enter to skip."
    read -rp "Client ID: " id < /dev/tty
    if [ -n "$id" ]; then
      read -rsp "Client secret (not shown): " secret < /dev/tty
      echo
    fi
  fi
  [[ "$id$secret" =~ ^[A-Za-z0-9._-]*$ ]] || stop "The Google client ID or secret has characters that don't belong there."
  sed -i '/^GOOGLE_CLIENT_/d' "$DIR/.env"
  printf 'GOOGLE_CLIENT_ID=%s\nGOOGLE_CLIENT_SECRET=%s\n' "$id" "$secret" >> "$DIR/.env"
}

write_files() {
  cat > "$DIR/backup.sh" <<'SH'
#!/bin/sh
# Nightly Skylite database dump; keeps 14 days.
set -e
DEST=/var/backups/skylite
F="$DEST/skylite-$(date +%F).sql.gz"
cd /opt/skylite
docker compose exec -T skylite-ux-db pg_dump -U skylite skylite > "$DEST/.dump"
gzip < "$DEST/.dump" > "$F.tmp" && mv "$F.tmp" "$F"
rm -f "$DEST/.dump"
find "$DEST" -name "skylite-*.sql.gz" -mtime +14 -delete
SH
  chmod 755 "$DIR/backup.sh"
  echo '30 3 * * * root /opt/skylite/backup.sh' > /etc/cron.d/skylite-backup

  [ -e /etc/default/skylite-kiosk ] || cat > /etc/default/skylite-kiosk <<'SH'
# Screen rotation: normal, 90, 180 or 270
KIOSK_ROTATION=normal
SH
  cat > /usr/local/bin/skylite-kiosk-session <<'SH'
#!/bin/sh
# Runs inside cage: rotate the screen, then start the browser
if [ "${KIOSK_ROTATION:-normal}" != normal ]; then
  output=$(wlr-randr | awk 'NR == 1 { print $1 }')
  wlr-randr --output "$output" --transform "$KIOSK_ROTATION" || echo "screen rotation failed" >&2
fi
exec "$@"
SH
  chmod 755 /usr/local/bin/skylite-kiosk-session
  cat > /etc/systemd/system/skylite-kiosk.service <<'SH'
[Unit]
Description=Skylite UX kiosk (cage + Chromium)
After=systemd-user-sessions.service getty@tty1.service docker.service
Conflicts=getty@tty1.service
StartLimitIntervalSec=0

[Service]
User=kiosk
PAMName=login
TTYPath=/dev/tty1
StandardInput=tty
StandardOutput=journal
StandardError=journal
UtmpIdentifier=tty1
UtmpMode=user
Environment=XDG_SESSION_TYPE=wayland
EnvironmentFile=-/etc/default/skylite-kiosk
TimeoutStartSec=infinity
# Wait until Skylite UX answers before opening the browser
ExecStartPre=/bin/sh -c "until curl -sf -o /dev/null http://localhost:3000; do sleep 2; done"
# Browser cache goes to RAM to spare the eMMC
ExecStart=/usr/bin/cage -d -- /usr/local/bin/skylite-kiosk-session /usr/bin/chromium --kiosk --ozone-platform=wayland \
  --noerrdialogs --disable-infobars --no-first-run --disable-session-crashed-bubble \
  --password-store=basic --check-for-update-interval=31536000 \
  --disk-cache-dir=/dev/shm/kiosk-cache --touch-events=enabled \
  http://localhost:3000/home
Restart=always
RestartSec=10

[Install]
WantedBy=graphical.target
SH
}

write_compose() {
  # An installed display keeps its version; Settings, Updates is the way to a newer one
  [ -e "$DIR/docker-compose.yml" ] && return
  cat > "$DIR/docker-compose.yml.new" <<YAML
services:
  skylite-ux:
    image: $1
    restart: unless-stopped
    environment:
      - DATABASE_URL=postgresql://skylite:\${POSTGRES_PASSWORD}@skylite-ux-db:5432/skylite
      - NUXT_PUBLIC_TZ=\${TZ}
      - TZ=\${TZ}
      - NUXT_PUBLIC_LOG_LEVEL=warn
      - NUXT_GOOGLE_CLIENT_ID=\${GOOGLE_CLIENT_ID}
      - NUXT_GOOGLE_CLIENT_SECRET=\${GOOGLE_CLIENT_SECRET}
    depends_on:
      skylite-ux-db:
        condition: service_healthy
    ports:
      - 3000:3000

  skylite-ux-db:
    image: postgres:16
    restart: unless-stopped
    environment:
      - POSTGRES_USER=skylite
      - POSTGRES_PASSWORD=\${POSTGRES_PASSWORD}
      - POSTGRES_DB=skylite
      - TZ=\${TZ}
    volumes:
      - postgres-data:/var/lib/postgresql/data
    healthcheck:
      test: [CMD-SHELL, pg_isready -U skylite]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  postgres-data:
YAML
  mkdir -p /var/lib/skylite
  printf '{"version": "%s"}' "$2" > /var/lib/skylite/installed.json
  mv "$DIR/docker-compose.yml.new" "$DIR/docker-compose.yml"
}

# Bash reads all of this before it starts, so a download cut short does nothing
main() {
  [ "$(id -u)" = 0 ] || stop "Please run this with sudo."
  . /etc/os-release
  [ "${VERSION_ID:-0}" -ge 13 ] 2> /dev/null && [ "$ID" = debian ] || stop "This needs Debian 13 or Armbian based on it."
  case $(dpkg --print-architecture) in arm64 | amd64) ;; *) stop "This needs a 64-bit system." ;; esac
  ! systemctl is-active -q display-manager || stop "This system has a desktop. Please start from an image without one (minimal or server)."
  [ "$(df --output=avail -k / | tail -1)" -gt 5000000 ] || stop "This needs 5 GB of free space."

  say "1/4  Installing programs (a few minutes)"
  export DEBIAN_FRONTEND=noninteractive
  # A new system often updates itself in its first minutes; wait for that to finish
  for try in $(seq 30); do
    apt-get update -q && break
    [ "$try" -lt 30 ] || stop "The package lists can't be loaded. Is there an internet connection?"
    sleep 10
  done
  apt-get -o DPkg::Lock::Timeout=600 install -qy --no-install-recommends ca-certificates cage chromium cron curl dbus-user-session \
    fonts-noto-color-emoji fonts-noto-core jq libgl1-mesa-dri libpam-systemd python3 python3-yaml wlr-randr wpasupplicant
  command -v docker > /dev/null || apt-get -o DPkg::Lock::Timeout=600 install -qy --no-install-recommends docker.io docker-cli docker-compose
  docker compose version > /dev/null || stop "Docker is here without Compose. Please install the docker-compose package."
  if [ ! -e /etc/docker/daemon.json ]; then
    mkdir -p /etc/docker
    echo '{ "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "3" } }' > /etc/docker/daemon.json
    systemctl restart docker
  fi

  say "2/4  Preparing the display"
  id kiosk > /dev/null 2>&1 || useradd -m -s /bin/bash kiosk
  usermod -aG video,render,input kiosk
  mkdir -p "$DIR" "$BACKUPS"
  chmod 700 "$BACKUPS"
  if [ ! -e "$DIR/.env" ]; then
    (umask 077; printf 'POSTGRES_PASSWORD=%s\nTZ=%s\n' "$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')" \
      "$(timedatectl show -p Timezone --value)" > "$DIR/.env")
  fi
  ask_google
  write_files
  prepare_network

  say "3/4  Downloading Skylite"
  local work release version image
  work=$(mktemp -d)
  release=$(curl -fsSL --retry 3 "$RELEASE/update.json")
  version=$(jq -er .version <<< "$release")
  image=$(jq -er .image <<< "$release")
  if [ ! -x /usr/local/bin/skylite-wifi ]; then
    curl -fsSL --retry 3 -o "$work/helpers.tar.gz" "$RELEASE/helpers.tar.gz"
    echo "$(jq -er .helpers <<< "$release")  $work/helpers.tar.gz" | sha256sum -c --quiet
    tar -xzf "$work/helpers.tar.gz" -C "$work" --no-same-owner
    install -m 644 "$work/skylite-wifi.service" /etc/systemd/system/
    install -m 755 "$work/skylite-reset" "$work/skylite-update" "$work/skylite-wifi" /usr/local/bin/
  fi
  rm -rf "$work"
  write_compose "$image" "$version"
  (cd "$DIR" && docker compose pull -q && docker compose up -d)

  say "4/4  Starting"
  local ready=
  for _ in $(seq 90); do
    curl -sf -o /dev/null http://localhost:3000/home && ready=1 && break
    sleep 2
  done
  [ -n "$ready" ] || stop "Skylite did not start. This shows why: cd $DIR && docker compose logs"
  systemctl daemon-reload
  systemctl set-default graphical.target > /dev/null 2>&1
  systemctl enable -q cron docker skylite-wifi skylite-kiosk
  say "Done. Restart now with: sudo reboot"
  echo "The screen then opens the welcome. Leave a network cable plugged in, or choose the WiFi there."
}

main "$@"
