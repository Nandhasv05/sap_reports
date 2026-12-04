#!/usr/bin/env bash
# ============================================================
# Daily 23:00 IST jobs (Linux / production):
#   1) Released PO Daily Report  → Daily Report Assignment
#   2) Mapping Required brand mail → Mapping Required Assignment
#
# Crontab (Asia/Kolkata):
#   0 23 * * * /var/www/html/sap_reports/cli/schedule_daily_esign_report.sh
#
# Or install with:
#   sudo bash /var/www/html/sap_reports/cli/install_daily_esign_cron.sh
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

# Prefer local HTTP (same machine Apache has ODBC/SQLSRV). Override with EVOLV_CRON_BASE.
BASE="${EVOLV_CRON_BASE:-http://127.0.0.1/sap_reports}"
# Fallbacks if vhost needs host header / alternate base
ALT_BASES=(
  "http://10.103.10.32/sap_reports"
  "https://apps.evolvclothing.com/sap_reports"
)

{
  echo "===== $(date '+%Y-%m-%d %H:%M:%S %Z') ====="
  echo "ROOT=$ROOT"
  echo "BASE=$BASE"
} >> "$LOG"

run_http() {
  local url="$1"
  echo "HTTP: $url" >> "$LOG"
  if command -v curl >/dev/null 2>&1; then
    curl -sS -m 300 -L "$url" >> "$LOG" 2>&1
    return $?
  fi
  if command -v wget >/dev/null 2>&1; then
    wget -q -O - -T 300 "$url" >> "$LOG" 2>&1
    return $?
  fi
  return 127
}

HTTP_OK=0
if run_http "${BASE}/cron_daily_esign_report.php?key=${KEY}"; then
  HTTP_OK=1
else
  for b in "${ALT_BASES[@]}"; do
    if [[ "$b" == "$BASE" ]]; then
      continue
    fi
    if run_http "${b}/cron_daily_esign_report.php?key=${KEY}"; then
      HTTP_OK=1
      break
    fi
  done
fi

if [[ "$HTTP_OK" -eq 1 ]]; then
  echo "HTTP cron OK" >> "$LOG"
  echo >> "$LOG"
  exit 0
fi

echo "HTTP failed — CLI fallback" >> "$LOG"

# Find PHP CLI (prefer php with odbc/sqlsrv)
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
