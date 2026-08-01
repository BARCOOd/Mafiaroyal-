#!/usr/bin/env bash
# ساخت گواهی خود-امضا برای HTTPS در شبکه خانگی
# اجرا:  npm run cert
set -e
cd "$(dirname "$0")/.."

command -v openssl >/dev/null 2>&1 || {
  echo "❌ openssl نصب نیست. آن را نصب کن یا از نسخه اینترنتی (Render) استفاده کن."
  exit 1
}

mkdir -p data

# جمع‌آوری آدرس‌های IP محلی برای درج در گواهی (SAN)
IPS=$(hostname -I 2>/dev/null | tr ' ' '\n' | grep -E '^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$' | head -5 || true)
SAN="DNS:localhost,IP:127.0.0.1"
for ip in $IPS; do
  SAN="$SAN,IP:$ip"
done

echo "ساخت گواهی برای: $SAN"

openssl req -x509 -newkey rsa:2048 -sha256 -days 825 -nodes \
  -keyout data/key.pem -out data/cert.pem \
  -subj "/CN=family-locator" \
  -addext "subjectAltName=$SAN" 2>/dev/null \
|| openssl req -x509 -newkey rsa:2048 -sha256 -days 825 -nodes \
  -keyout data/key.pem -out data/cert.pem \
  -subj "/CN=family-locator"

echo "✅ گواهی ساخته شد: data/cert.pem"
echo "حالا کافی است «node server.js» را اجرا کنی — سرور خودکار HTTPS می‌شود."
echo "در مرورگر گوشی، بار اول هشدار امنیتی می‌دهد؛ روی «Advanced → Proceed» بزن."
