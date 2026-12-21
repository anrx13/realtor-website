#!/usr/bin/env bash
# Scraping report (CREA DDF® Rule 5(k): monitor regularly for scraping and block it).
#
# Run on the server:   bash scrape-report.sh [access-log] [top-n]
# Or from your laptop: ssh -i key.pem ubuntu@HOST 'bash -s' < deploy/scrape-report.sh
#
# It lists the IPs that requested the most listing/search pages, how many of their
# requests were rate-limited (429) or blocked (403), and their user agents.
# To block an IP: add "deny <ip>;" to /etc/nginx/realestate-blocklist.conf,
# then: sudo nginx -t && sudo systemctl reload nginx
# If you suspect scraping, CREA's rules (5(l)) say to tell REALTOR.ca / your Board right away.
set -euo pipefail

LOG="${1:-/var/log/nginx/access.log}"
TOP="${2:-15}"

if [[ ! -r "$LOG" ]]; then
  echo "Can't read $LOG (try sudo)." >&2
  exit 1
fi

# Include the previous rotated log, so a report right after rotation isn't empty.
files=("$LOG")
[[ -r "$LOG.1" ]] && files=("$LOG.1" "$LOG")

echo "Listing traffic by IP in: ${files[*]}"
echo
# Default "combined" log format: $1=ip, $7=path, $9=status, user agent is the 6th quoted field.
cat "${files[@]}" | awk -F'"' '
  {
    split($1, a, " "); ip = a[1];
    split($2, r, " "); path = r[2];
    split($3, s, " "); status = s[1];
    if (path !~ /^\/(listings\/|search|_server-islands\/|sitemap-listings)/) next;
    total[ip]++;
    if (status == 429) limited[ip]++;
    if (status == 403) blocked[ip]++;
    if (path ~ /^\/listings\//) detail[ip]++;
    ua[ip] = $6;
  }
  END {
    for (ip in total)
      printf "%d\t%s\t%d\t%d\t%d\t%s\n", total[ip], ip, detail[ip]+0, limited[ip]+0, blocked[ip]+0, substr(ua[ip], 1, 70);
  }' | sort -rn | head -n "$TOP" | awk -F'\t' '
  BEGIN { printf "%8s  %-39s %8s %6s %6s  %s\n", "requests", "ip", "listings", "429s", "403s", "user agent"; }
  { printf "%8s  %-39s %8s %6s %6s  %s\n", $1, $2, $3, $4, $5, $6; }'

echo
echo "Already blocked (/etc/nginx/realestate-blocklist.conf):"
grep -E '^\s*deny' /etc/nginx/realestate-blocklist.conf 2>/dev/null || echo "  (none)"
echo
echo "Watch for: one IP with hundreds of /listings/ requests, many 429s, or a tool user agent."
echo "Check a suspicious IP before blocking it (e.g. a real crawler: host <ip> should end in googlebot.com / search.msn.com)."
