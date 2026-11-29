# Varsha - Android app

A small native Android shell around the web app (`../app`). It shows the full web app and adds what a website can't do:

- **Scan my gallery**: reads her photos directly from the phone by date range (last 3/7/14/30 days), skips screenshots and tiny images, takes the newest 30, and hands them to the Photo dump post maker. Only resized copies (1440px) go to the page; originals stay on the phone.
- **Save to gallery**: finished posts/stories are saved straight into her Gallery, ready to pick in Instagram.

## Build the APK (free, no Android Studio needed)

1. Set the web app URL in `config.ts` (`APP_URL`).
2. Create a free account at https://expo.dev.
3. In this folder:
   ```bash
   npm install
   npx eas-cli@latest login
   npx eas-cli@latest build -p android --profile preview
   ```
   EAS builds it in the cloud and gives a link to download `Varsha.apk`.
4. On her phone: open the link → download → allow "Install unknown apps" for the browser → install.
5. First scan asks for photo permission → **Allow**.

No Google Play account needed (that would be $25 once, only if you want it in the Play Store).

## Native notifications (one-time setup, free)

The app gets the same reminders as the website (08:30 good morning, deadlines, skincare, budget, dates, 19:00 story nudge) as **native Android notifications**, via Expo's free push service and Google's Firebase. Tapping one opens the right screen.

1. **Link the app to EAS** (adds a project id to `app.json`):
   ```bash
   npx eas-cli@latest init
   ```
2. **Firebase project:** at https://console.firebase.google.com create a project (free) → *Add app → Android* → package name `com.varsha.studio` → download **google-services.json** into this folder.
3. In `app.json`, under `"android"`, add: `"googleServicesFile": "./google-services.json"`
4. **Give Expo permission to send:** Firebase → Project settings → *Service accounts* → *Generate new private key* (keep this JSON private, never commit it). Then:
   ```bash
   npx eas-cli@latest credentials
   ```
   Android → production → Google Service Account → *Manage your Google Service Account Key for Push Notifications (FCM V1)* → upload that JSON.
5. Build the APK again (see above) and install it. On first open she taps **Allow** for notifications; the app registers itself. In Settings, **Send a test** checks it works.

Notes:
- Push does not work in Expo Go; it needs the built APK.
- She doesn't need the Chrome-installed web app anymore for notifications.
- Untested on a real device so far: the code typechecks, passes lint and `expo-doctor`, and the web side of the bridge was tested with a simulated shell.
