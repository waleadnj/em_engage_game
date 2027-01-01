#!/usr/bin/env bash
# Manages the sites on this server. See docs/server-guide.md in the Osprey Quest repository.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
umask 022

say() { printf '%s\n' "$*"; }
fail() { printf '%s\n' "$*" >&2; exit 1; }
dc() { docker compose -f compose.yaml "$@"; }

usage() {
  cat <<'TEXT'
Use: ./sites.sh <command>

  list                               Show every site on this server
  add-files <address>                Add a site made of plain files, such as HTML pages
  add-app <address> <name>:<port>    Add a site that runs as its own Docker container
  remove <address>                   Stop answering for a site. Its files and data are kept
  update                             Get the newest version of the front door
  logs                               Show recent messages, such as certificate problems
TEXT
}

clean_address() {
  local address=${1:-}
  address=${address#*://}; address=${address%%/*}; address=${address,,}
  [[ $address == localhost || $address =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] || fail "Give a web address, such as news.example.org."
  printf '%s' "$address"
}

reload() { dc exec -T caddy caddy reload --config /etc/caddy/Caddyfile 2>&1; }

start() {
  docker network inspect web > /dev/null 2>&1 || docker network create web > /dev/null
  mkdir -p caddy/sites files
  dc up -d --wait --quiet-pull 2> /dev/null || fail "The front door didn't start. Another program may be using ports 80 and 443. To check, run: sudo ss -ltnp"
  # Just after starting, it can take a moment to accept changes.
  local try
  for try in 1 2 3 4 5; do reload > /dev/null && return; sleep 1; done
  reload >&2 || fail "A site's settings have a mistake. The message above says where."
}

# Saves a site's settings from standard input, and puts things back if they don't work.
add() {
  local address=$1 file="caddy/sites/$1.caddy" new problem
  new=$(cat)
  [[ ! -e $file ]] || fail "$address is already set up. To change it, remove it first."
  ! grep -qsE "^$address \{" caddy/sites/*.caddy || fail "$address already belongs to another site here."
  if [[ $address != localhost ]] && ! getent hosts "$address" > /dev/null; then
    say "Note: $address doesn't lead anywhere yet. HTTPS will work once you point it at this server."
  fi
  printf '%s\n' "$new" > "$file"
  if ! problem=$(reload); then
    rm -f "$file"
    say "$problem" >&2
    fail "Nothing was changed."
  fi
  say "Added https://$address"
}

command=${1:-help}
shift || true
case $command in
  start) start ;;
  list)
    shopt -s nullglob
    for file in caddy/sites/*.caddy; do
      address=$(sed -n 's/^\([^ #]*\) {$/\1/p;T;q' "$file")
      target=$(sed -nE 's/^\s*reverse_proxy (\S+).*/app \1/p; s#^\s*root \* /srv/(\S+).*#files in '"$PWD"'/\1#p' "$file" | head -1)
      say "https://$address  ($target)"
    done ;;
  add-files)
    address=$(clean_address "${1:-}")
    add "$address" <<SITE
$address {
	encode zstd gzip
	header Strict-Transport-Security "max-age=31536000"
	header X-Content-Type-Options nosniff
	root * /srv/files/$address
	# Never hands out hidden files, such as .env or .git.
	@hidden path */.*
	respond @hidden 404
	file_server
}
SITE
    mkdir -p "files/$address"
    [[ -n $(ls -A "files/$address") ]] || printf '<!doctype html>\n<html lang="en">\n<title>%s</title>\n<h1>%s</h1>\n<p>This site is ready for its files.</p>\n</html>\n' "$address" "$address" > "files/$address/index.html"
    say "Put its files in $PWD/files/$address" ;;
  add-app)
    address=$(clean_address "${1:-}")
    target=${2:-}
    [[ $target =~ ^[a-zA-Z0-9][a-zA-Z0-9_.-]*:[0-9]+$ ]] || fail "Say which container and port, such as: ./sites.sh add-app news.example.org news:3000"
    docker run --rm --network web --entrypoint nc caddy:2 -z -w 3 "${target%:*}" "${target##*:}" 2> /dev/null ||
      fail "Nothing answers at $target. Check that the container is running, has joined the network named web, and uses that port."
    add "$address" <<SITE
$address {
	encode zstd gzip
	reverse_proxy $target {
		header_up X-Real-IP {remote_host}
	}
}
SITE
    ;;
  remove)
    address=$(clean_address "${1:-}")
    [[ -e caddy/sites/$address.caddy ]] || fail "There's no site at $address that was added here. Run ./sites.sh list to see them."
    rm "caddy/sites/$address.caddy"
    reload > /dev/null || fail "Removed, but the front door didn't take the change. Run ./sites.sh logs to see why."
    say "Removed $address. Its files and data are still on the server." ;;
  update) dc pull -q; start; say "Done." ;;
  logs) dc logs --tail 100 ;;
  help | --help | -h) usage ;;
  *) usage; exit 1 ;;
esac
