# 🎬 HTML5 Banner to GIF Converter (Standalone Tool)

A portable, zero-config Node.js CLI tool to convert HTML5 GSAP ad banners into high-quality, noise-free, flicker-free animated GIFs.

---

## 🚀 How to Use This Tool in Any Project Folder

1. **Move / Copy Folder**: Copy the contents of this `GIF_Converter_Tool` folder (or copy `gif_converter.js`, `package.json`, and `MANUAL_GUIDE.md`) directly into your HTML5 Banners project directory (where your banner folders like `300x250`, `728x90`, etc. live).

2. **First-Time Setup**: Open terminal/Command Prompt in that folder and run:
   ```bash
   npm install
   ```

3. **Convert Banners**:
   - **Convert ALL banners at once**:
     ```bash
     node gif_converter.js all
     ```
   - **Convert a single banner folder**:
     ```bash
     node gif_converter.js 300x250
     ```
   - **Custom FPS & Palette (e.g. 8 FPS, 256 colors)**:
     ```bash
     node gif_converter.js 300x250 8 256 40
     ```

---

## 📁 Output Location
Converted `.gif` files will automatically be created in:
- `GIFs_Optimized/<banner_name>.gif`
- `<banner_folder>/<banner_name>.gif`

For detailed CLI flags and guide, see `MANUAL_GUIDE.md`.
