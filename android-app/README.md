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

## Notes

- Notifications: web push does not work inside an Android WebView. Keep her notifications on by also installing the website from Chrome (⋮ → Install app → Settings → Turn on notifications), or add native notifications later.
- Untested on a real device so far: the code typechecks, passes lint and `expo-doctor`, and the web side of the bridge was tested with a simulated shell.
