# 🖱️ Drag & Drop Web UI Guide — HTML5 Banner to GIF Converter

This guide walks through using the **Web App (Drag & Drop / Browse Files mode)** to convert HTML5 GSAP ad banners into optimized animated GIFs without touching CLI commands.

---

## 1. Launch the Web App

1. Make sure dependencies are installed (first time only):
   ```bash
   npm install
   ```
2. Start the local server:
   ```bash
   npm start
   ```
3. Open your browser and go to:
   ```
   http://localhost:3000
   ```

> **Requirement:** Google Chrome or Microsoft Edge must be installed on your machine (used in headless mode to capture frames).

---

## 2. Step 1 — Upload Banner ZIP(s)

In the **Upload Banner ZIP(s)** card:
- **Drag and drop** your `.zip` file(s) directly onto the upload box, **or**
- Click **Browse Files** to pick one or multiple `.zip` files.

### Supported ZIP Structures
- **Single Flat Banner ZIP** (e.g. `300x250.zip` with `index.html` at the root)
- **Multiple Banner ZIPs at once** (e.g. selecting `300x250.zip`, `728x90.zip`, and `160x600.zip` together)
- **Combined Nested ZIP** (one `.zip` containing multiple size folders like `300x250/index.html`, `728x90/index.html`, etc.)

Once uploaded, the app automatically detects each banner's folder name and dimensions (from the folder name like `300x250` or `<meta name="ad.size" content="width=...,height=...">`).

---

## 3. Step 2 — Conversion Settings

### Target
- **Convert ALL detected banners** (default) — converts every uploaded banner in one batch.
- Or select a single banner size from the dropdown to convert just that one.

### Quick Presets
| Preset | FPS | Colors | Lossy | Best For |
| :--- | :--- | :--- | :--- | :--- |
| 🪶 **Ultra Small** | 4 FPS | 64 | 100 | Strict `< 80 KB` IAB display ad specs |
| ⚖️ **Balanced** *(default)* | 4 FPS | 128 | 80 | Standard ad banners with clean gradients |
| 💎 **High Quality** | 12 FPS | 256 | 30 | Crisp motion & rich color accuracy |
| ⚡ **Ultra Smooth** | 30 FPS | 128 | 50 | Buttery-smooth fluid animations |

### Fine-Tuning Controls
- **Frame Rate (`1–50 FPS`)**: Use the slider, clickable tick marks, or quick-select pills (`4`, `12`, `24`, `30`, `45`, `50 (Max)`).
  - *Note:* `50 FPS` is the true maximum safe speed for GIFs across browsers—anything higher triggers the browser `100ms` frame-delay clamp (slow-motion bug).
- **Color Palette (`32–256`)**: Lower values shrink file size; higher values reduce banding in gradients/photos.
- **Lossy Compression (`0–120`)**: Higher values reduce file size further with minor compression artifacts.
- **Max Duration (sec)**: Leave blank for `Auto` (automatically detects your GSAP timeline length), or enter a custom duration in seconds.
- **Hold End Frame (sec)**: Leave blank for `Auto`, or specify how many seconds to pause on the final CTA frame before looping.

---

## 4. Step 3 — Convert & Download

1. Click **Start Conversion**.
2. Watch real-time progress in the **Live Conversion Log** panel on the right (you can click **Cancel** anytime if needed).
3. When finished, preview each GIF in the **Output GIFs** panel:
   - Check the final file size badge (a warning indicator appears if a GIF exceeds the `80 KB` ad spec limit).
   - Click **Download GIF** on an individual banner, or click **Download All (.zip)** at the top right of the Output GIFs card to grab all converted GIFs in one archive.
