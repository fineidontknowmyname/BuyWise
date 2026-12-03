# BuyWise app icon

`buywise-app-icon.png` is the approved original artwork, stored as a 1254 by 1254 PNG. It is used by the website favicon, Apple touch icon and web app manifest.

Android packages an identical copy at `frontend/mobile/android/app/src/main/res/drawable-nodpi/buywise_app_icon.png`. Its adaptive launcher resources apply an inset and let Android supply the launcher mask. The splash screen uses the same foreground resource. The minimum supported Android API is 26, so the adaptive icons cover every supported device.

When replacing the artwork, update both PNG copies together and the manifest dimensions if necessary. Check the launcher and splash screen on a real phone before publishing the APK.
