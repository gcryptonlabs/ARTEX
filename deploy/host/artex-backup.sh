#!/bin/bash
# Ночной бэкап PostgreSQL панели ARTEX + ротация (7 дней).
set -euo pipefail
BACKUP_DIR=/opt/artex/backups
KEEP=7
TS=$(date -u +%Y%m%d-%H%M%S)
mkdir -p "$BACKUP_DIR"
docker exec -i artex-postgres-1 pg_dump -U artex artex > "$BACKUP_DIR/artex-$TS.sql"
ls -1t "$BACKUP_DIR"/artex-*.sql | tail -n +$((KEEP+1)) | xargs -r rm -f
# место на диске: если бэкапы > 20G — срезать старейшие
du -sb "$BACKUP_DIR" | awk -v d=21474836480 '$1 > d { exit 1 }' || ls -1t "$BACKUP_DIR"/artex-*.sql | tail -n +4 | xargs -r rm -f
