# Recomp tracker

A personal calorie, nutrition and health tracker. It's plain HTML, CSS and JavaScript, so there's nothing to install.

## Open it in VS Code

1. Open this folder in VS Code (**File → Open Folder…**, or run `code .` in this folder).
2. When VS Code suggests the **Live Server** extension, click **Install**. You can also find it in the Extensions panel (Ctrl+Shift+X) by searching for "Live Server".
3. Right-click `index.html` and choose **Open with Live Server**, or click **Go Live** in the bottom-right status bar.
4. The app opens at `http://127.0.0.1:5500`. Each time you save a file, the page reloads by itself.

**Without Live Server:** use **Terminal → Run Task… → Run Recomp tracker (Python server)**, then open `http://localhost:5500`.

**Quickest option:** double-click `index.html` to open it straight in your browser.

## Use it on your phone

When your phone and computer are on the same Wi-Fi network, start Live Server, find your computer's IP address (run `ipconfig` and look for the IPv4 address), then open `http://YOUR-IP:5500` on your phone.

Data is saved separately in each browser. Use **Settings → Export backup / Import backup** to move your data between devices.

## Accounts

Each person creates an account (name, username, password) on the login page and only sees their own data. Accounts are saved on the device where they were made, so a phone account and a computer account are separate. Use **Settings → Export / Import backup** to copy data between them.

## Scanner

- Tap **Scan** in the bottom bar, **📷 Scan** on Today, or 📷 on any meal.
- On the computer (`http://127.0.0.1:5500`) a live camera opens inside the app, and in Chrome barcodes and QR codes are detected automatically.
- On a phone over Wi-Fi (`http://192.168…` or `http://10…`), browsers don't allow a live camera inside a page without HTTPS, so your phone's camera app opens automatically instead. Take the photo and the app analyzes it.
- Photos of meals, nutrition labels and supplement labels need a free Gemini key (Settings). Barcodes are looked up in the free Open Food Facts database and don't need a key.

## Files

| File | What it does |
|---|---|
| `index.html` | Page shell and bottom tabs |
| `css/styles.css` | All styling, with the dark (neon green) and light themes |
| `js/foods.js` | Built-in food list (no pork). Add your own rows here. |
| `js/store.js` | Saves and loads data in browser storage |
| `js/calc.js` | Targets, daily score and streak calculations |
| `js/ui.js` | Shared helpers: dates, pop-up sheets, rings and charts |
| `js/views/*.js` | One file per tab: Today, Food, Workouts, Progress, Settings |
| `js/app.js` | Starts the app, handles tabs and reminders |
