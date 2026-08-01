# 🚀 راه‌اندازی بیلد خودکار APK در گیت‌هاب

فایل زیر را در مسیر `.github/workflows/build.yml` داخل ریپو قرار بده. بعد از آن روی هر `push` به `main` یا هر `tag` با پیشوند `v` (مثل `v1.0.0`) GitHub Actions به‌طور خودکار:
1. پروژه اندروید را روی اوبونتو می‌سازد.
2. APK دیباگ و ریلیز را تولید می‌کند.
3. روی tag ها، یک Release جدید می‌سازد و APKها را به‌عنوان Assets آپلود می‌کند.

```yaml
name: Build & Release APK

on:
  push:
    branches: [main]
    tags:
      - 'v*'
  pull_request:
    branches: [main]
  workflow_dispatch:

jobs:
  build:
    name: Build Android APK
    runs-on: ubuntu-latest

    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Set up JDK 17
        uses: actions/setup-java@v4
        with:
          java-version: '17'
          distribution: 'temurin'

      - name: Setup Gradle
        uses: gradle/actions/setup-gradle@v3
        with:
          gradle-version: '8.7'

      - name: Setup Android SDK
        uses: android-actions/setup-android@v3
        with:
          api-level: 34
          build-tools: '34.0.0'

      - name: Accept licenses
        run: |
          yes | "$ANDROID_SDK_ROOT/cmdline-tools/latest/bin/sdkmanager" --licenses > /dev/null 2>&1 || true

      - name: Build Debug APK
        run: gradle assembleDebug

      - name: Build Release APK
        run: gradle assembleRelease

      - name: Upload Debug APK
        uses: actions/upload-artifact@v4
        with:
          name: app-debug
          path: app/build/outputs/apk/debug/*.apk

      - name: Upload Release APK
        uses: actions/upload-artifact@v4
        with:
          name: app-release
          path: app/build/outputs/apk/release/*.apk

      - name: Create Release (on version tag)
        if: startsWith(github.ref, 'refs/tags/v')
        uses: softprops/action-gh-release@v2
        with:
          name: Mafia Royale ${{ github.ref_name }}
          body: |
            Mafia Royale ${{ github.ref_name }}
            APK دیباگ و ریلیز آماده دانلود از قسمت Assets.
          files: |
            app/build/outputs/apk/debug/*.apk
            app/build/outputs/apk/release/*.apk
```

## 📦 ساخت APK به‌صورت محلی
اگر Android Studio داری، پروژه را باز کن و از منوی `Build > Build APK(s)` استفاده کن.
روی خط فرمان:
```bash
# نصب اندروید SDK (اگر نیست) و سپس:
gradle wrapper --gradle-version 8.7
./gradlew assembleDebug
# خروجی: app/build/outputs/apk/debug/app-debug.apk
```

## 🔖 انتشار نسخه جدید در گیتهاب
```bash
git tag v1.0.0
git push origin v1.0.0
```
چند دقیقه صبر کن، بعد در تب **Releases** ریپو APK آماده دانلود است.
