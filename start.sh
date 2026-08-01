#!/usr/bin/env bash
# اجرای سریع در لینوکس/مک
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "❌ Node.js نصب نیست: https://nodejs.org"; exit 1; }

if [ ! -f data/cert.pem ]; then
  echo "ساخت گواهی HTTPS برای کارکرد GPS روی گوشی…"
  bash scripts/gen-cert.sh
fi

node server.js &
SRV=$!
sleep 1.5
if command -v xdg-open >/dev/null 2>&1; then xdg-open "http://localhost:$PORT/" >/dev/null 2>&1 || xdg-open "http://localhost:3000/" >/dev/null 2>&1; fi
if command -v open >/dev/null 2>&1; then open "http://localhost:3000/"; fi
wait $SRV
