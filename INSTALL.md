# 🚀 دریافت APK آماده مافیا رویال

متاسفانه توکنی که با اون روی ریپوی تو پوش می‌کنم اجازه‌ی ساخت یا تغییر فایل‌های GitHub Actions (پوشه `.github/workflows/`) رو نداره، و همزمان روی این ماشین هم به اینترنت دسترسی ندارم که خودم اندروید SDK رو دانلود و APK بیلد کنم. پس **خودت با ۳ کلیک ساده توی وب‌گیتهاب APK رو بساز** — کمتر از ۵ دقیقه طول می‌کشه:

## روش ۱ (پیشنهادی، ۳ کلیک) — از طریق وب گیتهاب
1. برو به ریپو: https://github.com/BARCOOd/Mafiaroyal-/
2. از برنچ `arena/019fbab4-mafiaroyal` یک **Pull Request** به `main` بساز (لینک آماده: https://github.com/BARCOOd/Mafiaroyal-/pull/new/arena/019fbab4-mafiaroyal) و مرج کن.
3. توی مرورگر فایل `ci/build.yml` رو باز کن → روی آیکون **مداد (Edit)** بزن → محتواش رو **همین‌طور که هست** کپی کن.
4. به مسیر `.github/workflows/` برو و یک فایل جدید به اسم `build.yml` بساز و محتوا رو اونجا **Paste** کن و **Commit** کن.
5. برو به تب **Actions** → از ستون چپ **Build & Release APK** رو انتخاب کن → **Run workflow** رو بزن و روی برنچ `main` اجرا کن.
6. چند دقیقه صبر کن. بعد از اتمام کار، اون اجرا باز می‌شه و از پایین صفحه (قسمت **Artifacts**) می‌تونی `app-debug.zip` و `app-release.zip` رو دانلود کنی. از داخلش APK رو در بیار و روی موبایل نصب کن.
7. اگه بخوای APK توی صفحه **Releases** هم بمونه، یه Tag بزن: `git tag v1.0.0 && git push origin v1.0.0` یا از همین وب روی **Create a new release** بزن و تگ `v1.0.0` بساز. workflow خودش release رو ساخته و APK رو بهش وصل می‌کنه.

## روش ۲ — با اندروید استودیو روی کامپیوتر خودت
1. Android Studio رو باز کن → `File > New > Project from Version Control` → آدرس `https://github.com/BARCOOd/Mafiaroyal-.git` بده.
2. صبر کن Gradle sync بشه.
3. از منو: `Build > Build Bundle(s) / APK(s) > Build APK(s)`
4. بعد از بیلد، روی اعلان گوشه‌ی پایین‌راست `locate` بزن، فایل `app-debug.apk` اونجاست. روی موبایل بریز و نصب کن.

## روش ۳ — خط فرمان (بدون اندروید استودیو)
پیش‌نیاز: JDK 17 + Android SDK (command-line tools) نصب باشه.
```bash
git clone https://github.com/BARCOOd/Mafiaroyal-.git
cd Mafiaroyal-
export ANDROID_SDK_ROOT=$HOME/Android/Sdk
gradle wrapper --gradle-version 8.7
./gradlew assembleDebug
# خروجی: app/build/outputs/apk/debug/app-debug.apk
```

## ⚙️ فعال‌سازی دائمی CI
محتوای `ci/build.yml` رو به `.github/workflows/build.yml` منتقل کن. از اون به بعد هر بار که تگ بزنی یا روی main پوش کنی، گیتهاب خودش APK می‌سازه و تو Artifacts و Release در دسترس می‌ذاره.

## 📱 نصب روی موبایل
- فایل `app-debug.apk` (یا `app-release.apk`) رو روی گوشی کپی کن.
- روی گوشی اجازه نصب از منابع ناشناس رو فعال کن (Setting → Security → Install unknown apps).
- روی فایل بزن و نصب کن.
- لذت ببر! 🎉
