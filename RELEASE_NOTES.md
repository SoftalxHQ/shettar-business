# Shettar Business release notes

## 0.1.81

### Highlights

- Android/iOS **Download update** and **View changelog** open in the system browser (plugin-opener)
- Auth pages use a separate background image from the in-app theme background

## 0.1.80

### Highlights

- Business theme: primary, secondary, background, and background image
- Subscription period cards, notices, date pickers, and form controls follow the theme
- Auth cover uses the theme image with a lighter primary wash
- Hosted Paystack checkout for ads, AI points, and subscriptions
- More reliable notification sound and category permissions

## 0.1.79

### Highlights

- Room switch confirm card shows the upgrade balance in bold naira
- Partner agreement default platform commission is 10%

## 0.1.78

### Highlights

- Desktop release is one matrix again: ARM Mac, Intel Mac (`macos-15-intel`), Windows, and Linux must all succeed before Rails registration

## 0.1.77

### Highlights

- Intel Mac builds run on `macos-15-intel` (not `macos-latest`) and no longer block Android/ARM/Rails registration

## 0.1.76

### Highlights

- Android APK/AAB is release-signed with the Play keystore (debug fallback only if signing secrets are missing)
- Rails registration still runs if the iOS job is cancelled

## 0.1.75

### Highlights

- Dependency audit: `dompurify` 3.5.2, `parse5` 8.1.1, `semver` 7.8.6

## 0.1.74

### Highlights

- Walk-in check-out cannot be the same day as check-in
- Smaller room tiles on the new-booking form
- Android APK **Download update** opens the installer instead of doing nothing (https open permission, install-packages, errors shown on the update card)

## 0.1.73

### Highlights

- Front desk room availability opens a per-room grid for the selected dates, with Available / Booked / Occupied switch tiles
- Staff can switch an online guest to the same or a higher-priced room after an emailed code; upgrades are collected at the desk
- Dependency audit: `tar` 8.0.2

## 0.1.72

### Highlights

- Per-room visibility toggle next to Available/Unavailable — hide a room from guest web/mobile while staff can still book it as a walk-in
- Desktop download promo on login and signup for browser users

## 0.1.71

### Highlights

- Business subscription keeps staff reservations and restaurant orders open on a quarterly, bi-annual, or annual plan, after a one-month trial
- Those screens lock when the trial and paid period end, and a longer plan adds unused time to the new end date
- Automatic renewal asks for confirmation before the saved card is charged
- The partner agreement is version 1.1 and includes the subscription terms

## 0.1.70

### Highlights

- Ads and AI points funding through Paystack now offers card, bank, USSD, and transfer, not card alone

## 0.1.69

### Highlights

- Business settings can collect commission on withdrawal or on booking
- Compliance and the partner agreement, including the PDF, show which commission method is in use
- Guest notices and policy bullets are cleaned before they are saved
- Dashboard navigation includes Front desk and Scan, and cancelled bookings show the right booking code

## 0.1.68

### Highlights

- New bookings, check-ins, and cancellations update the dashboard and bookings list without a reload
- Staff stay signed in when a live refresh hits a non-session error (only an expired login sends you back to sign-in)
- Mac and Windows can list and use receipt printers (Tauri printer commands are allowlisted)

## 0.1.67

### Highlights

- Android CI no longer installs the removed SDK `tools` package (fixes APK/AAB builds on current GitHub runners)

## 0.1.66

### Highlights

- Business Settings can fill coordinates from the computer’s OS location (macOS Core Location, Windows, Linux) instead of relying on WebView geolocation

## 0.1.65

### Highlights

- Production Android builds again when Play keystore secrets are missing (debug-signed APK/AAB; still uses production API/Paystack)

## 0.1.64

### Highlights

- Favicon matches Shettar Web (App Router icon + public assets; service worker no longer caches tab icons)
- Kamal deploy config for `busn.shettar.com` / `stg-busn.shettar.com` on the shared web VPS
- Mobile layout polish across analytics and other dashboard pages

## 0.1.63

### Highlights

- Withdrawals show bank-style totals: you receive the amount you type, and the wallet is charged that plus fees (`total_debit`)
- Finance history lists Received / Debited / Fee on withdrawal rows
- Production desktop-release registration can get past Cloudflare when Super records the build

## 0.1.62

### Highlights

- Production Android builds a debug-signed APK/AAB when Play keystore secrets are missing, so the bundle can be uploaded to Play by hand (same path as staging, with production API and Paystack)

## 0.1.61

### Highlights

- Production builds use the live Paystack public key

## 0.1.60

### Highlights

- Android CI builds a Play Store `.aab` alongside the public APK
- Registers the AAB for Super admins; the website download page still serves the APK
- Keeps Android `targetSdk` 36 so Play accepts the bundle

## 0.1.59

### Highlights

- Checkout notes are required on check-in and scan before a stay can be closed
- Deactivated properties show a clear sales-paused banner; bookings and restaurant payments toast a short “contact Shettar support” message
- New booking errors use real toasts instead of a console-only error

## 0.1.58

### Highlights

- Booking and restaurant receipts include a QR code to the Shettar site
- AI analyzer history: open past sessions, continue follow-ups, and delete a session from history
- AI points chip updates live after follow-ups; session-expired toasts no longer stack
- Analytics “All time” uses the full booking range, with monthly vs daily revenue on the chart

## 0.1.57

### Highlights

- Fix Windows desktop build: use `PRINTER_HANDLE` for the Win32 spooler APIs (windows-rs 0.61)

## 0.1.56

### Highlights

- Fix Windows desktop build: declare the `windows` crate so USB/system printer printing can compile

## 0.1.55

### Highlights

- Thermal receipts print the Shettar ticket design in black and white (logo, header, perforation), including USB and saved network printers
- Reception, kitchen, and restaurant can set up a printer from the sound/bell toolbar icon
- macOS title bar uses the light theme so “Shettar Business” stays readable

## 0.1.54

### Highlights

- Android CI: free disk space before NDK setup (no longer wipes hostedtoolcache / NDK)
- Gradle Rust plugin defaults to arm64-only so multi-ABI compile cannot refill the runner

## 0.1.53

### Highlights

- Android CI builds arm64 only (fixes runner disk-full failures from building i686/x86 ABIs)

## 0.1.52

### Highlights

- Staging Android builds can use a debug-signed APK when release keystore secrets are missing (still installable). Production still requires ANDROID_KEYSTORE_* secrets.

## 0.1.51

### Highlights

- Fix Android download APK: require release signing and publish the universal/arm64 release build (unsigned/wrong-ABI APKs installed as "package appears to be invalid")

## 0.1.50

### Highlights

- Desktop no longer gets Android safe-area padding (native-edge only on mobile)
- Update checks are skipped in local `tauri dev` / Next dev so failed production updater calls don’t cover the UI
- Update banner only appears when an update is actually available

## 0.1.49

### Highlights

- Android/iOS in-app update card: checks `/desktop_releases/latest` and opens Google Play (when configured) or the APK download — desktop still uses the Tauri updater
- Edge-to-edge safe areas on Android (transparent system bars + WindowInsets CSS injection) so content no longer sits under the nav/status bars
- Update banner moved to the top-right

## 0.1.48

### Highlights

- Receipt printing on desktop works again — the system print dialog opens from Bookings, the dashboard no longer shrinks after print, and the preview shows only the receipt (not the bookings table or reservation window)
- “View changelog” from the update banner opens the correct Shettar changelog page for your environment

## 0.1.47

### Highlights

- Android CI installs NDK (r27) and sets `NDK_HOME` / `ANDROID_NDK_HOME` for Tauri APK builds
- Android APK is **tablet-only** (landscape + `requiresSmallestWidthDp="600"`); re-apply if regenerating `gen/android`

## 0.1.46

### Highlights

- Fix thermal receipt printing that squashed the main UI (print runs in an isolated iframe)
- Android APK builds in the release pipeline, with optional keystore signing
- Android CI installs NDK (r27) and sets `NDK_HOME` / `ANDROID_NDK_HOME` for Tauri
- Android APK is **tablet-only** (landscape + `requiresSmallestWidthDp="600"`); re-apply if regenerating `gen/android`
- iOS IPA job soft-skips when Apple signing secrets are missing so desktop/Android registration still succeeds
- Mobile download links for Business Android APK and iOS store URL on the public download page
- Desktop release registration now includes `android_apk_url` and `ios_store_url`
