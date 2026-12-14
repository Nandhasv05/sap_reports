#!/usr/bin/env bash
# ============================================================
# Daily 23:00 IST jobs (Linux / production):
#   1) Released PO Daily Report  -> Valid / Need to Review / Mapping Required
#   2) Mapping Required brand mail
#
# Prefer LOCAL PHP CLI so we never hit a stale remote host.
# ============================================================
set -u

ROOT="/var/www/html/sap_reports"
if [[ ! -d "$ROOT" ]]; then
  ROOT="$(cd "$(dirname "$0")/.." && pwd)"
fi
cd "$ROOT" || exit 1

mkdir -p "$ROOT/storage/logs"
LOG="$ROOT/storage/logs/daily_esign_report.log"
KEY="${EVOLV_DAILY_REPORT_KEY:-evolv-daily-esign-2300}"

# CLI has no HTTP_HOST, so config/database.php + config/app.php would fall back to the
# DEV database / localhost URL. Force LIVE unless the caller overrides (e.g. EVOLV_ENV=development).
export EVOLV_ENV="${EVOLV_ENV:-production}"
export EVOLV_HTTP_HOST="${EVOLV_HTTP_HOST:-apps.evolvclothing.com}"
export EVOLV_PUBLIC_URL="${EVOLV_PUBLIC_URL:-https://apps.evolvclothing.com/sap_reports}"

{
  echo "===== $(date '+%Y-%m-%d %H:%M:%S %Z') ====="
  echo "ROOT=$ROOT"
  echo "EVOLV_ENV=$EVOLV_ENV EVOLV_HTTP_HOST=$EVOLV_HTTP_HOST"
} >> "$LOG"

PHP_BIN=""
for cand in /usr/bin/php /usr/local/bin/php php; do
  if command -v "$cand" >/dev/null 2>&1 || [[ -x "$cand" ]]; then
    PHP_BIN="$cand"
    break
  fi
done

if [[ -z "$PHP_BIN" ]]; then
  echo "ERROR: php CLI not found" >> "$LOG"
  echo >> "$LOG"
  exit 4
fi

echo "PHP=$PHP_BIN ($("$PHP_BIN" -v 2>&1 | head -n1))" >> "$LOG"
echo "Running CLI daily report (Valid / Need to Review / Mapping Required)..." >> "$LOG"
"$PHP_BIN" "$ROOT/cli/send_daily_esign_report.php" >> "$LOG" 2>&1
DAILY_RC=$?
"$PHP_BIN" "$ROOT/cli/send_mapping_required_report.php" >> "$LOG" 2>&1
MAP_RC=$?

echo "CLI daily_rc=$DAILY_RC mapping_rc=$MAP_RC" >> "$LOG"
echo >> "$LOG"

if [[ "$DAILY_RC" -ne 0 || "$MAP_RC" -ne 0 ]]; then
  exit 3
fi
exit 0