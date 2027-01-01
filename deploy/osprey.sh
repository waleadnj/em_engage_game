#!/usr/bin/env bash
# Runs Osprey Quest on a server. See docs/server-guide.md.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
# The game runs as a limited user that must be able to read its files. Secrets are made with umask 077 below.
umask 022

# The service that answers visitors for every site on this server.
FRONT=${FRONT_DOOR:-/opt/front-door}

say() { printf '%s\n' "$*"; }
fail() { printf '%s\n' "$*" >&2; exit 1; }
yes_no() { local answer; read -rp "$1 (y/n) " answer; [[ $answer == [yY]* ]]; }
dc() { docker compose "$@"; }

usage() {
  cat <<'TEXT'
Use: ./osprey.sh <command>

  setup                  Install the game, with sample trails and sample accounts
  setup --empty          Install it without them, for a site with real people
  admin <email>          Make an account an administrator
  update                 Get the newest version and start it
  sample-content         Add any sample trails, places and badges that are missing
  sample-accounts on     Give the sample accounts a new password, and undo changes to them
  sample-accounts off    Close the sample accounts
  status                 Show whether everything is running
  logs                   Show recent messages from the game
  backup                 Save a copy of the database now
  restore <file>         Go back to a saved copy
  site-password on|off   Ask visitors for one shared password, or stop asking
  apply                  Restart with changed settings from the .env file
  test-email <email>     Send a test email, once email is set up
TEXT
}

need_setup() { [[ -f .env ]] || fail "Run ./osprey.sh setup first."; }

# Updates the front door's own files. Other sites' settings and files are never touched.
install_front_door() {
  mkdir -p "$FRONT/caddy/sites" "$FRONT/files"
  install -m 644 front-door/compose.yaml "$FRONT/compose.yaml"
  install -m 644 front-door/caddy/Caddyfile "$FRONT/caddy/Caddyfile"
  install -m 755 front-door/sites.sh "$FRONT/sites.sh"
  docker network inspect web > /dev/null 2>&1 || docker network create web > /dev/null
}

# Tells the front door about the game, with the shared password if that's on.
write_site() {
  local address password=""
  address=$(sed -n "s/^SITE_ADDRESS='\(.*\)'$/\1/p" .env)
  if [[ -f private/web/site-password.caddy ]]; then password=$(cat private/web/site-password.caddy); fi
  (
    umask 077
    cat > "$FRONT/caddy/sites/osprey-quest.caddy" <<SITE
# Written by osprey.sh. Changes here are lost.
$address {
	encode zstd gzip
	$password
	reverse_proxy osprey-quest:3000 {
		header_up X-Real-IP {remote_host}
		header_up -Authorization
	}
}
SITE
  )
}

start() {
  say "Starting. This can take a few minutes."
  install_front_door
  # Also removes the web service that earlier versions ran for the game alone.
  if ! dc up -d --wait --wait-timeout 300 --remove-orphans; then
    dc logs --tail 30 app >&2
    return 1
  fi
  write_site
  "$FRONT/sites.sh" start
}

# Asks twice, without showing it, and leaves the answer in $chosen.
choose_password() {
  local second
  while true; do
    read -rsp "$1 (at least 10 characters): " chosen; echo
    (( ${#chosen} >= 10 )) || { say "That's too short."; continue; }
    [[ $chosen != quest-local-only ]] || { say "That one is public. Choose another."; continue; }
    read -rsp "Type it again: " second; echo
    [[ $chosen == "$second" ]] && return
    say "Those didn't match."
  done
}

open_sample_accounts() { printf '%s\n' "$chosen" | dc exec -T app npm run -s sample:accounts -- on; }

# Writes the shared password, scrambled, where the web service reads it.
set_site_password() {
  local hash
  umask 077
  choose_password "Choose a shared password"
  hash=$(printf '%s\n' "$chosen" | docker run --rm -i caddy:2 caddy hash-password)
  [[ $hash == '$2'* ]] || fail "The password couldn't be saved. Nothing was changed."
  printf 'basic_auth {\n\tosprey %s\n}\n' "$hash" > private/web/site-password.caddy
}

setup() {
  local empty=""
  case ${1:-} in
    "") ;;
    --empty) empty=yes ;;
    *) usage; exit 1 ;;
  esac
  [[ ! -f .env ]] || fail "This server is already set up. To change settings, edit deploy/.env, then run ./osprey.sh apply."
  docker compose version > /dev/null 2>&1 || fail "Docker isn't ready. Follow step 3 of docs/server-guide.md first."
  # A new password can't open a database left from an earlier setup.
  ! docker volume inspect osprey-quest_database > /dev/null 2>&1 || fail "There's already a game database on this server, but no deploy/.env file to go with it. Put that file back, or ask for help before going on."
  local address
  read -rp "Web address, such as quest.example.org: " address
  address=${address#*://}; address=${address%%/*}; address=${address,,}
  [[ $address == localhost || $address =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] || fail "That doesn't look like a web address."
  ! grep -qsE "^$address \{" "$FRONT"/caddy/sites/*.caddy || fail "Another site on this server already uses that address."
  if [[ $address != localhost ]] && ! getent hosts "$address" > /dev/null; then
    say "That address doesn't lead anywhere yet. Point it at this server first, or HTTPS won't work."
    yes_no "Go on anyway?" || exit 1
  fi
  umask 077
  mkdir -p private/web backups
  if [[ -z $empty ]]; then
    say "Visitors will sign in with sample accounts, such as student@example.test. You'll send them this password."
    choose_password "Choose a password for the sample accounts"
  fi

  cat > .env <<SETTINGS
# Settings for this server. Keep this file private. After a change, run ./osprey.sh apply.
SITE_ADDRESS='$address'

# Made by setup. Don't change these two: the database and everyone's sign-in depend on them.
POSTGRES_PASSWORD='$(openssl rand -hex 24)'
BETTER_AUTH_SECRET='$(openssl rand -hex 32)'

# Email: off or smtp. For smtp, fill in the rest. Keep the single quotes.
EMAIL_ADAPTER='off'
SMTP_HOST=''
SMTP_PORT='587'
SMTP_USER=''
SMTP_PASSWORD=''
EMAIL_FROM=''
SETTINGS
  umask 022
  local trouble="The game is running, but its starting content wasn't all added."
  local after=""
  if [[ -z $empty ]]; then after="Then run ./osprey.sh sample-content and ./osprey.sh sample-accounts on."; fi
  say "Building the game. This takes several minutes the first time."
  dc build app || fail "The game couldn't be built. Once that's fixed, run ./osprey.sh rebuild. $after"
  start || fail "The game didn't start. The messages above say why. Once that's fixed, run ./osprey.sh apply. $after"
  if [[ -n $empty ]]; then
    dc exec -T app npm run -s content:starter || fail "$trouble Run ./osprey.sh logs to see why."
  else
    dc exec -T app npm run -s content:starter -- --samples || fail "$trouble $after"
    open_sample_accounts || fail "$trouble $after"
  fi
  say ""
  say "Osprey Quest is running at https://$address"
  if [[ -n $empty ]]; then say "Next: create your own account there, then run ./osprey.sh admin your@email"; fi
}

update() {
  need_setup
  [[ -z $(git status --porcelain --untracked-files=no) ]] || fail "Files of the game were changed on this server, so it can't update safely. Ask for help with: git status"
  local before; before=$(git rev-parse HEAD)
  dc exec -T backup sh /backup.sh once || fail "Nothing was changed, because the backup failed."
  # After going back to an older version, this returns to the main line.
  git symbolic-ref -q HEAD > /dev/null || git checkout -q main
  git pull --ff-only
  # Runs the rest from the new version of this file.
  exec ./osprey.sh finish-update "$before"
}

finish_update() {
  local undo="To go back, run: git checkout $1 && ./osprey.sh rebuild"
  dc build app || fail "The new version couldn't be built. The old one is still running. $undo"
  start || fail "The new version didn't start. $undo
If it still doesn't work after that, restore the backup that was just saved."
  docker image prune -f > /dev/null
  say "Updated. If something looks wrong: $undo"
}

restore() {
  need_setup
  local file; file=$(basename "${1:-}")
  if [[ -z $file || ! -f backups/$file ]]; then
    say "Choose one of these, then run ./osprey.sh restore <file>:"
    ls -1 backups
    exit 1
  fi
  dc exec -T backup pg_restore --list "/backups/$file" > /dev/null || fail "That file isn't a complete backup."
  say "This replaces everything on the site now with the copy in $file."
  yes_no "Go on?" || exit 1
  dc exec -T backup sh /backup.sh once || fail "Nothing was changed, because the current data couldn't be saved first."
  # Loads the copy beside the live database, and swaps them only if all of it loads.
  dc exec -T db psql -q -v ON_ERROR_STOP=1 -U quest -d postgres -c 'drop database if exists restoring' -c 'create database restoring'
  dc exec -T backup pg_restore --exit-on-error --no-owner -d restoring "/backups/$file" || fail "The copy couldn't be loaded. The site wasn't changed."
  dc stop app
  dc exec -T db psql -q -v ON_ERROR_STOP=1 -U quest -d postgres -c 'drop database osprey_quest with (force)' -c 'alter database restoring rename to osprey_quest'
  start || fail "The data was restored, but the game didn't start."
  say "Restored. The data from just before this was saved too, as the newest file in deploy/backups."
}

command=${1:-help}
shift || true
case $command in
  setup) setup "$@" ;;
  update) update ;;
  finish-update) finish_update "$@" ;;
  rebuild) need_setup; dc build app; start; say "Done." ;;
  apply) need_setup; start; say "Done." ;;
  status) need_setup; dc ps; "$FRONT/sites.sh" list; ls -1t backups | sed -n '1s/^/Newest backup: /p' ;;
  logs) need_setup; dc logs --tail 100 app; "$FRONT/sites.sh" logs ;;
  backup) need_setup; dc exec -T backup sh /backup.sh once; say "It's in $(pwd)/backups. Keep a copy somewhere else too." ;;
  restore) restore "$@" ;;
  admin)
    need_setup
    [[ -n ${1:-} ]] || fail "Use: ./osprey.sh admin your@email"
    dc exec -T app npm run -s admin:grant -- "$1" SYSTEM_ADMIN ;;
  test-email)
    need_setup
    [[ -n ${1:-} ]] || fail "Use: ./osprey.sh test-email your@email"
    dc exec -T app npm run -s email:test -- "$1" ;;
  sample-content) need_setup; dc exec -T app npm run -s content:starter -- --samples ;;
  sample-accounts)
    need_setup
    case ${1:-} in
      on) choose_password "Choose a password for the sample accounts"; open_sample_accounts ;;
      off) dc exec -T app npm run -s sample:accounts -- off ;;
      *) fail "Use: ./osprey.sh sample-accounts on, or off" ;;
    esac ;;
  site-password)
    need_setup
    case ${1:-} in
      on) set_site_password; say "On. The user name is osprey." ;;
      off) rm -f private/web/site-password.caddy; say "Off. Anyone with the address can open the site now." ;;
      *) fail "Use: ./osprey.sh site-password on, or off" ;;
    esac
    write_site
    "$FRONT/sites.sh" start ;;
  help | --help | -h) usage ;;
  *) usage; exit 1 ;;
esac
