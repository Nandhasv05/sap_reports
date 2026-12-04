#!/usr/bin/env bash
# Install user crontab for Released PO Daily Report + Mapping Required at 23:00 IST.
# No sudo required.
#   bash /var/www/html/sap_reports/cli/install_daily_esign_cron.sh
set -eu

ROOT="/var/www/html/sap_reports"
SCRIPT="$ROOT/cli/schedule_daily_esign_report.sh"
MARKER="sap_reports daily esign / mapping required"

if [[ ! -f "$SCRIPT" ]]; then
  echo "Missing $SCRIPT"
  exit 1
fi

# Strip Windows CRLF if present
sed -i 's/\r$//' "$SCRIPT" "$0" 2>/dev/null || true
chmod +x "$SCRIPT" "$ROOT/cli/"*.sh 2>/dev/null || true
mkdir -p "$ROOT/storage/logs"

CRON_LINE="CRON_TZ=Asia/Kolkata"
JOB_LINE="0 23 * * * $SCRIPT >> $ROOT/storage/logs/daily_esign_cron.out 2>&1"

TMP="$(mktemp)"
crontab -l 2>/dev/null | grep -v "$SCRIPT" | grep -v "$MARKER" | grep -v '^CRON_TZ=Asia/Kolkata$' > "$TMP" || true
{
  echo "# $MARKER"
  echo "$CRON_LINE"
  echo "$JOB_LINE"
} >> "$TMP"

crontab "$TMP"
rm -f "$TMP"

echo "Installed user crontab entry:"
crontab -l | sed -n "/$MARKER/,+2p"
echo
echo "Test now:"
echo "  bash $SCRIPT"
echo "  curl -sS 'http://127.0.0.1/sap_reports/cron_daily_esign_report.php?key=evolv-daily-esign-2300'"
echo "Log:"
echo "  tail -f $ROOT/storage/logs/daily_esign_report.log"