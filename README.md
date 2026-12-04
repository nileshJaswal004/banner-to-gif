# 🎬 HTML5 Banner to GIF Converter

A local Node.js web app and CLI tool that converts HTML5 GSAP ad banners into crisp, noise-free, optimized animated GIFs.

---

## ✨ Features

- **Web UI with Drag & Drop / Browse Files**: Upload one or multiple banner `.zip` files (e.g. `300x250.zip`, `728x90.zip`, or a combined `.zip` containing multiple banner folders).
- **Quick Presets & Custom Controls**:
  - **Ultra Small** (`4 FPS`, `64 colors`, `100 lossy`) for `< 80 KB` display ad specs
  - **Balanced**, **High Quality**, and **⚡ Ultra Smooth** (`30 FPS`)
  - Custom FPS quick-pills (`4`, `12`, `24`, `30`, `45`, `50 Max`) with automatic protection against the browser `100ms` slow-motion clamp
- **Auto Dimension & GSAP Duration Detection**: Reads banner dimensions and GSAP timeline length automatically.
- **Batch Conversion & ZIP Download**: Preview generated GIFs, check file sizes, and download individually or all at once.

---

## 🚀 Quick Start (Web App)

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended)
- Google Chrome or Microsoft Edge installed locally (used by `puppeteer-core` for headless frame capture)

### 1. Install Dependencies
```bash
git clone https://github.com/nileshJaswal004/banner-to-gif.git
cd banner-to-gif
npm install
```

### 2. Start the Local Server
```bash
npm start
```

### 3. Convert Your Banners in the Browser
1. Open **http://localhost:3000** in your browser.
2. Drag & drop your banner `.zip` file(s) or click **Browse Files**.
3. Pick a preset or adjust **Frame Rate**, **Color Palette**, and **Lossy Compression**.
4. Click **Start Conversion** and download your optimized `.gif` file(s).

For a full walkthrough of the Web UI, presets, and supported ZIP formats, see [DRAG_AND_DROP_GUIDE.md](DRAG_AND_DROP_GUIDE.md).

---

## 💻 Optional: CLI Mode

You can also run conversions directly from the command line without the web UI:

```bash
# Convert all banner folders in the current directory
node gif_converter.js all

# Convert a single banner folder
node gif_converter.js 300x250

# Custom FPS, colors, and lossy compression
node gif_converter.js 300x250 30 128 50
```

Output GIFs are saved in `GIFs_Optimized/<banner_name>.gif` (and `<banner_folder>/<banner_name>.gif` in CLI mode).

For all CLI options and advanced flags, see [MANUAL_GUIDE.md](MANUAL_GUIDE.md).
