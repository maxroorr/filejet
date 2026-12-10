<a href="https://filejet.nexorallc.co"><img src="docs/readme/hero.png" width="100%" alt="FILEJET: send any file, anywhere. Phone to PC at full Wi-Fi speed, send to any city, see and control your PC from your phone."></a>

<p align="center">
  <a href="https://github.com/maxroorr/filejet/releases/latest/download/FILEJET-Setup.exe"><img src="docs/readme/bwin.png" width="49%" alt="Download FILEJET for Windows 10 and 11"></a>
  <a href="https://github.com/maxroorr/filejet/releases/latest/download/FILEJET-Android.apk"><img src="docs/readme/band.png" width="49%" alt="Download FILEJET for Android 7 and newer"></a>
</p>

<p align="center">
  <a href="https://github.com/maxroorr/filejet/releases/latest"><img src="https://img.shields.io/github/v/release/maxroorr/filejet?style=for-the-badge&label=Version&color=1F6FFF&labelColor=0B1530" alt="Latest version"></a>
  <a href="https://filejet.nexorallc.co"><img src="https://img.shields.io/badge/Website-filejet.nexorallc.co-1F6FFF?style=for-the-badge&labelColor=0B1530" alt="FILEJET website"></a>
  <img src="https://img.shields.io/badge/Price-Free-4FB8FF?style=for-the-badge&labelColor=0B1530" alt="Free">
</p>

<br>

<a href="https://filejet.nexorallc.co/assets/filejet-whats-new.mp4"><img src="docs/readme/film.png" width="100%" alt="Watch the FILEJET 1.1 film: Screen Share, Remote Control and Right-Click Send"></a>

<br>

## Everything In One App

<table>
<tr>
<td width="50%"><img src="docs/readme/f1.png" width="100%" alt="Full Wi-Fi Speed: parallel streams, whole folders, any size, no cloud"></td>
<td width="50%"><img src="docs/readme/f2.png" width="100%" alt="Phone To Phone: tap Receive to show a QR, tap Send on the other phone and scan it"></td>
</tr>
<tr>
<td width="50%"><img src="docs/readme/f3.png" width="100%" alt="Global Send: share a six-letter code and send to any city or country"></td>
<td width="50%"><img src="docs/readme/f4.png" width="100%" alt="Screen Share: your PC screen, live on your phone"></td>
</tr>
<tr>
<td width="50%"><img src="docs/readme/f5.png" width="100%" alt="Remote Control: tap, hold, drag, scroll and type on your PC from your phone"></td>
<td width="50%"><img src="docs/readme/f6.png" width="100%" alt="Right-Click To Send: send any file or folder from File Explorer"></td>
</tr>
</table>

Also included: **Offline Mode** with no internet · **Cloud Relay** when networks block direct links · **Phone To Phone** with a QR code · **Clipboard & Chat** for links, OTPs and notes · **Radar** to find PCs on your Wi-Fi · **Connect By IP** for a PC in another city · **No App Needed**, any phone can send from its browser after scanning the QR · **You Approve Every Device** with a PIN or a tap.

## Start In Three Steps

<img src="docs/readme/steps.png" width="100%" alt="1. Install on your PC. 2. Scan the QR. 3. Send anything.">

## What's New In 1.5.1

| | |
|---|---|
| **Much Faster Phone To PC** | Android now sends through a native engine: the file is read once and 4 connections upload in parallel, so the speed is limited only by your Wi-Fi. |
| **Keeps Going With The Screen Off** | Transfers run in the background with a progress notification, so locking the phone no longer stops them. |

## What's New In 1.5

| | |
|---|---|
| **Works Across Any Two Networks** | Global Send now tries a direct link first and, if a strict mobile network or router blocks it, connects automatically through **FILEJET Cloud Relay**. Your files pass straight through and are never stored. |
| **Offline Mode** | No internet and no router? Tap **Offline Mode** on the phone to start a private hotspot, join it from the PC (Devices → Offline Mode), scan the QR and send at full Wi-Fi speed. |
| **Help & Privacy** | Send feedback from Settings and get replies inside the app. Choose whether to share anonymous usage counts, or delete this device's cloud data any time. |
| **News From The Team** | Announcements, update notices and messages from the FILEJET team appear right in the app. |

## In 1.4

▶ **[Watch the full tutorial](https://filejet.nexorallc.co/assets/filejet-tutorial.mp4)** (67 seconds): Phone To PC, PC To Phone, PC To PC and Phone To Phone.

| | |
|---|---|
| **A Full Redesign** | A calmer, cleaner look on Windows and Android. Pairing, transfers and Phone To Phone now use a boarding-pass style, with clear sections on the phone home screen. |
| **Better On Small Phones** | Layouts fit 360 px screens, and notifications now appear above the tab bar instead of covering the top of the screen. |

## In 1.3

| | |
|---|---|
| **Automatic Updates** | Windows downloads new versions in the background and installs them when you restart. Android downloads the update and asks you to tap Install. Turn it off in Settings any time. |

## In 1.2

▶ **[Watch the Phone To Phone film](https://filejet.nexorallc.co/assets/filejet-phone-to-phone.mp4)** (25 seconds)

| | |
|---|---|
| **Phone To Phone** | On one phone tap **Receive** to show a QR code. On the other tap **Send**, scan it and choose files. Works on the same Wi-Fi and across the internet. No camera? Type the 6-letter code. |

## In 1.1

| | |
|---|---|
| **Screen Share** | Watch your PC screen live on your phone over your own Wi-Fi. |
| **Remote Control** | Tap to click, hold to right-click, drag, two-finger scroll and type, plus a key bar for Esc, Tab, Alt+Tab, arrows, copy, paste and volume. Your PC asks first, every time, and shows a bar while it is shared. |
| **Right-Click Send** | Right-click any file or folder in File Explorer and choose **Send With FILEJET**. |
| **Fixes** | Android saves reliably to Documents, Download or app storage. Reopening the app during a screen share no longer gets stuck on "Connecting". |

## Downloads

| File | For |
|---|---|
| [`FILEJET-Setup.exe`](https://github.com/maxroorr/filejet/releases/latest/download/FILEJET-Setup.exe) | Windows 10 and 11 installer. Adds the firewall rule and the right-click menu. |
| [`FILEJET-Windows-Portable.zip`](https://github.com/maxroorr/filejet/releases/latest/download/FILEJET-Windows-Portable.zip) | Run on Windows without installing. |
| [`FILEJET-Android.apk`](https://github.com/maxroorr/filejet/releases/latest/download/FILEJET-Android.apk) | Android 7 and newer. |

Need help? Read the [guide](https://filejet.nexorallc.co/guide.html) or email **support@nexorallc.co**.

<details>
<summary><b>For Developers</b></summary>

```
desktop/       Electron app for Windows: transfer engine (app/) + shared UI (ui/)
android-app/   Capacitor Android app, uses desktop/ui as its web layer
site/          filejet.nexorallc.co product website
.github/       Builds the installer and APK and publishes a release when the version changes
```

```bash
cd desktop && npm ci && npm start            # run the desktop app
cd desktop && npx electron-builder --win     # Windows installer
cd android-app && npm ci && rm -rf www && cp -r ../desktop/ui www && npx cap sync android
```
</details>

<br>

<a href="https://www.linkedin.com/company/nexorallc-official"><img src="docs/readme/foot.png" width="100%" alt="FILEJET, free for Windows and Android. Made by NEXORA LLC."></a>
