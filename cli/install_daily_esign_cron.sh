#!/usr/bin/env bash
# Install Linux crontab for Released PO Daily Report + Mapping Required at 23:00 IST.
# Run on production:
#   sudo bash /var/www/html/sap_reports/cli/install_daily_esign_cron.sh
set -euo pipefail

ROOT="/var/www/html/sap_reports"
SCRIPT="$ROOT/cli/schedule_daily_esign_report.sh"
MARKER="sap_reports daily esign / mapping required"

if [[ ! -f "$SCRIPT" ]]; then
  echo "Missing $SCRIPT"
  exit 1
fi

chmod +x "$SCRIPT" "$ROOT/cli/send_daily_esign_report.php" "$ROOT/cli/send_mapping_required_report.php" 2>/dev/null || true
chmod +x "$ROOT/cli/"*.sh 2>/dev/null || true
mkdir -p "$ROOT/storage/logs"
chown -R www-data:www-data "$ROOT/storage/logs" 2>/dev/null || true

# Ensure timezone-aware cron line (IST = Asia/Kolkata)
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

echo "Installed crontab entry:"
crontab -l | sed -n "/$MARKER/,+2p"
echo
echo "Test now:"
echo "  $SCRIPT"
echo "  curl -sS 'http://127.0.0.1/sap_reports/cron_daily_esign_report.php?key=evolv-daily-esign-2300'"
echo "  php $ROOT/cli/check_mail_config.php --send you@evolvclothing.com"
echo "Log:"
echo "  tail -f $ROOT/storage/logs/daily_esign_report.log"
