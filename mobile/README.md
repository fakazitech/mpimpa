# Spottaz mobile (Android + iOS)

A Capacitor shell that loads the live app (https://siza-app.pages.dev/map). Web changes go live to the apps on the next push, with no store update. Store updates are only needed when native files here change.

App id: `za.co.spotta.app`. Name: Spottaz.

## Build Android (any computer with Android Studio)
    cd mobile && npm install && npx cap sync android && npx cap open android
In Android Studio: Build > Generate Signed Bundle (AAB) > upload to Google Play Console ($25 once).

## Build iOS (your MacBook, Xcode + CocoaPods)
    cd mobile && npm install && npx cap sync ios && npx cap open ios
In Xcode: set your Team under Signing & Capabilities, Product > Archive > Distribute to App Store Connect ($99/year Apple Developer account).

## Before submitting
1. Push alerts: the website's Web Push does not work inside Android's WebView, and is limited inside iOS app shells. For alerts inside the store apps, add native push: Firebase Cloud Messaging (Android) and APNs (iOS) via `@capacitor/push-notifications` (installed), then send from `functions/_lib/push.js` to FCM/APNs tokens as well. Not done yet.
2. Apple reviewers can reject a pure website wrapper (guideline 4.2). Spottaz's native-feeling parts (SOS dialling, location, push once added) help; mention them in the review notes.
3. Privacy: both stores need a public privacy policy URL (use the app's legal page after the lawyer review) and a data-safety/privacy-label form (location, anonymous account, no ads, no tracking).
4. Icons and splash come from `assets/` (regenerate with `npx capacitor-assets generate`). Replace `assets/icon-only.png` with a 1024 px original of the logo for sharper icons.
5. Android Play requires a target API level that moves yearly; keep `@capacitor/android` current.
