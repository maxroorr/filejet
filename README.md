<p align="center"><img src="site/assets/wordmark.svg" alt="FILEJET" height="56"></p>
<p align="center"><b>Send Any File, Anywhere.</b><br>Phone to PC, PC to PC, city to city — free, private and fast.</p>
<p align="center">
  <a href="https://github.com/maxroorr/filejet/releases/latest/download/FILEJET-Setup.exe"><b>Download For Windows</b></a> ·
  <a href="https://github.com/maxroorr/filejet/releases/latest/download/FILEJET-Android.apk"><b>Download For Android</b></a> ·
  <a href="https://filejet.nexorallc.co"><b>Website</b></a>
</p>

---

## What It Does

| | |
|---|---|
| **Same Wi-Fi** | Scan the QR on your PC (or use Radar) and send at full network speed. |
| **Any City** | Connect to another PC by its IP address and PIN — direct, no middleman. |
| **Global Send** | Share a six-letter code. Peer-to-peer, works behind any router. |
| **No App Needed** | Any phone can scan the QR with its camera and send from the browser. |
| **Clipboard & Chat** | Beam links, OTPs and notes between devices. |
| **Whole Folders** | Any size, no compression, folder structure kept. |
| **Screen Share** | Watch your PC screen live on your phone over Wi-Fi. |
| **Remote Control** | Tap, right-click, drag, scroll and type on your PC from your phone. The PC asks first. |
| **Right-Click Send** | Right-click any file or folder in Explorer and choose Send With FILEJET. |

## Downloads

Every release includes:

- `FILEJET-Setup.exe` — Windows 10/11 installer (adds the firewall rule automatically)
- `FILEJET-Windows-Portable.zip` — run without installing
- `FILEJET-Android.apk` — Android app

## Project Layout

```
desktop/       Electron app for Windows: transfer engine (app/) + shared UI (ui/)
android-app/   Capacitor Android app — uses desktop/ui as its web layer
site/          filejet.nexorallc.co — product website
.github/       Builds the installer and APK and publishes a release on every v* tag
```

## Build Locally

```bash
cd desktop && npm ci && npm start            # run the desktop app
cd desktop && npx electron-builder --win     # Windows installer
cd android-app && npm ci && rm -rf www && cp -r ../desktop/ui www && npx cap sync android
```

---

<p align="center">Made by <a href="https://www.linkedin.com/company/nexorallc-official"><b>NEXORA LLC</b></a> · <a href="https://www.nexorallc.co">nexorallc.co</a> · support@nexorallc.co</p>
