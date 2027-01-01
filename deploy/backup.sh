#!/bin/sh
# Runs inside the backup service. "once" saves one copy and stops; otherwise it saves one every day.
set -eu
umask 077
KEEP_DAYS=14

save() {
  file="/backups/osprey-$(date -u +%Y-%m-%d-%H%M%S).dump"
  # Takes its final name only when complete, so a half-written copy can't be mistaken for a good one.
  if pg_dump -Fc -f "$file.part" && pg_restore --list "$file.part" > /dev/null; then
    mv "$file.part" "$file"
    echo "Saved $(basename "$file")"
  else
    rm -f "$file.part"
    echo "The backup failed." >&2
    return 1
  fi
}

if [ "${1:-}" = once ]; then
  save
  exit
fi
while true; do
  if save; then
    # Old copies go only after a new one is safe.
    find /backups -name 'osprey-*.dump' -mtime +"$KEEP_DAYS" -delete
    sleep 86400
  else
    sleep 600
  fi
done
