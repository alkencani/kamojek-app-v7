# Panduan APK Android KamOjek

Aplikasi web **KamOjek** dibungkus menjadi APK Android universal menggunakan **Capacitor 7** (`appId: com.kamojek.app`, `appName: KamOjek`, `versionName: 1.0.7`, `versionCode: 8`).

---

## 1. Spesifikasi APK
- **Jenis:** APK universal tunggal (`assembleDebug` tanpa split ABI/density dan tanpa R8 agresif — langsung terinstal di perangkat `arm64-v8a`, `armeabi-v7a`, `x86`, maupun `x86_64`).
- **Minimum Android:** Android 7.0 (API `24`).
- **Target SDK:** API `34` (Android 14 · kompatibel aman untuk Android 7–15), **Compile SDK:** API `35`.
- **Nama file output CI:** `KamOjek-v1.0.7.apk`.
- **Tanda tangan:** **Debug-signed konsisten** (V1 + V2 signing) untuk uji coba & install langsung (sideload), **bukan** build rilis Google Play Store.
- **Izin minimal:**
  - `INTERNET` & `ACCESS_NETWORK_STATE` — memuat peta OpenStreetMap, pencarian alamat Nominatim, rute OSRM, dan API backend opsional.
  - `ACCESS_COARSE_LOCATION` & `ACCESS_FINE_LOCATION` *(opsional)* — mendeteksi kota/titik jemput GPS secara otomatis (`android.hardware.location.gps` diset `required="false"`, sehingga aplikasi tetap berjalan penuh walau izin ditolak atau HP tanpa GPS).
- **Tautan eksternal:** tombol **WhatsApp**, **Facebook**, **Instagram**, dan **Telepon** otomatis dibuka oleh aplikasi terkait atau browser eksternal Android.

---

## 2. Cara Download APK dari GitHub Release
1. Buka repo GitHub **`alkencani/kamojek-driver`**.
2. Klik menu **Releases** di sisi kanan halaman repo.
3. Pilih rilis terbaru (mis. **KamOjek v1.0.7**).
4. Pada bagian **Assets**, klik **`KamOjek-v1.0.7.apk`** untuk mengunduh langsung ke HP atau komputer.

> Jika rilis belum muncul, jalankan workflow dulu lewat tab **Actions → Build KamOjek Android APK → Run workflow**.

---

## 3. Cara Menjalankan Workflow Build APK di GitHub Actions
1. Push seluruh kode (termasuk folder `android/` dan `.github/workflows/build-apk.yml`) ke GitHub.
2. Buka tab **Actions** di repo GitHub.
3. Pilih workflow **Build KamOjek Android APK**.
4. Klik **Run workflow** (tag default `v1.0.7`) lalu tunggu sampai selesai.
   - Workflow juga otomatis berjalan saat kamu push tag `v*` (contoh: `git tag v1.0.7 && git push origin v1.0.7`) atau saat membuat **Release** baru.
5. Setelah hijau:
   - Workflow memverifikasi APK dengan **`apksigner`** dan **`aapt`** serta melaporkan ukuran sebelum/sesudah.
   - APK tersedia di **Artifacts** dan terunggah ke **GitHub Releases** sebagai `KamOjek-v1.0.7.apk`.

---

## 4. Cara Install di HP Android (Sideload)
1. **Hapus APK KamOjek lama terlebih dahulu** jika sebelumnya pernah terpasang dengan tanda tangan (signature) debug berbeda.
2. Buka file **`KamOjek-v1.0.6.apk`** yang sudah diunduh dari browser atau File Manager.
3. Jika muncul peringatan keamanan *"Demi keamanan, ponsel tidak diizinkan menginstal aplikasi tidak dikenal"*, ketuk **Setelan** lalu aktifkan **Izinkan install dari browser / sumber ini**.
4. Kembali dan ketuk **Install**, lalu tunggu hingga selesai.
5. Buka ikon **KamOjek** dari layar utama HP.
6. Saat aplikasi meminta izin lokasi (GPS), pilih **Izinkan** untuk deteksi kota otomatis, atau **Tolak** untuk memilih kota secara manual.

---

## 5. Cara Build APK Secara Lokal
**Prasyarat:**
- Node.js **20+** (disarankan Node 22)
- **Java 21** (wajib untuk Capacitor 7 / Android Gradle Plugin 8.7.2)
- Android SDK (API 35) terpasang (`ANDROID_HOME` aktif)

**Perintah:**
```bash
npm install
npm run lint
npm run build
npx cap sync android
cd android
chmod +x gradlew
./gradlew assembleDebug
```
Hasil APK universal ada di:
`android/app/build/outputs/apk/debug/app-debug.apk`

---

## 6. Optimasi Ukuran & Catatan Debug-Signed vs Rilis Play Store
- Ukuran APK tetap dibuat sekecil mungkin tanpa R8 agresif lewat penghapusan aset tidak terpakai, kompresi gambar/logo/splash/ikon, filter bahasa (`in`, `id`, `en`), dan pengecualian `.map`, `server/`, `backend/`, maupun `node_modules/`.
- APK dari workflow ini memakai **debug keystore** yang di-cache konsisten (V1+V2 signing) sehingga langsung bisa di-install (sideload) di HP Android mana pun.
- Untuk publikasi ke **Google Play Store** nantinya:
  - Gunakan **release keystore** pribadi (file `.jks` / `.keystore`).
  - **Jangan pernah commit keystore atau password-nya ke GitHub.** Simpan sebagai GitHub Secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`) saat membuat workflow rilis produksi.
  - Gunakan format **AAB** (`./gradlew bundleRelease`) untuk unggahan Play Store.
