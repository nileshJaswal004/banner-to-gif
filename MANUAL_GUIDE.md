# 📖 Manual Command Line (CLI) Usage Guide

This guide provides instructions on how to manually run the **HTML5 Banner to Animated GIF Converter** using the terminal, Command Prompt, or PowerShell.

---

## 📋 Table of Contents
1. [Prerequisites & Installation](#1-prerequisites--installation)
2. [Basic Command Syntax](#2-basic-command-syntax)
3. [Command Line Parameters](#3-command-line-parameters)
4. [Usage Examples](#4-usage-examples)
5. [Adding New Banner Sizes](#5-adding-new-banner-sizes)
6. [Output File Locations](#6-output-file-locations)
7. [Troubleshooting](#7-troubleshooting)

---

## 1. Prerequisites & Installation

Before running the CLI tool for the first time, ensure your system has Node.js and a supported browser installed.

### Prerequisites:
- **Node.js**: Version 18 or higher (Download from [nodejs.org](https://nodejs.org/)).
- **Browser**: Google Chrome or Microsoft Edge installed on Windows.

### Installation Steps:
1. Open **Command Prompt**, **PowerShell**, or **Terminal**.
2. Navigate to the project root directory:
   ```powershell
   cd "d:\Banner Projects\Banner To GIF"
   ```
3. Install project dependencies:
   ```powershell
   npm install
   ```

---

## 2. Basic Command Syntax

To run the converter script manually, use `node gif_converter.js` followed by your desired options:

```bash
node gif_converter.js [target] [fps] [colors] [lossy] [singleCycle] [maxDuration] [repeatDelay]
```

---

## 3. Command Line Parameters

All parameters are optional and have built-in defaults:

| Parameter Index | Parameter Name | Default Value | Description / Allowed Values |
| :---: | :--- | :---: | :--- |
| `1` | `target` | `all` | Folder name of the banner (e.g. `300x250`, `970x250`, `300x50`) or `all` to convert all folders. |
| `2` | `fps` | `4` | Frame rate in frames per second (e.g., `4`, `12`, `24`, `30`, `45`, `50`). Spec recommends `< 5 FPS` for display ads (&lt;80KB). For fluid motion, `30` to `50` FPS is supported (50 FPS is the GIF format's maximum browser speed limit to prevent slow-down). |
| `3` | `colors` | `128` | Maximum color palette count (`32`, `64`, `128`, `256`). Lower values yield smaller file sizes. |
| `4` | `lossy` | `80` | Gifsicle lossy compression factor (`0` to `120`). Higher values increase compression and shrink file size. |
| `5` | `singleCycle` | `true` | Set to `true` to record a single GSAP cycle, or `false` for multi-loop capture. |
| `6` | `maxDuration` | *auto* | Force maximum recording duration in seconds (e.g. `15`). If omitted, automatically detects GSAP timeline length. |
| `7` | `repeatDelay` | *auto* | Hold/pause on final CTA frame in seconds before looping (e.g. `2`, `3.5`). Auto-detects GSAP repeat delay if omitted. |

---

## 4. Usage Examples

### 🔹 1. Convert a Single Banner (Default Settings)
Converts only the `300x250` banner folder using default settings (4 FPS, 128 colors, 80 lossy):
```powershell
node gif_converter.js 300x250
```

---

### 🔹 2. Convert ALL Banners (Batch Mode)
Automatically scans all subdirectories containing an `index.html` file and converts them sequentially:
```powershell
node gif_converter.js all
```
*or simply:*
```powershell
node gif_converter.js
```

---

### 🔹 3. Change Frame Rate (FPS)
Increase FPS for smoother animation (e.g., 8 FPS):
```powershell
node gif_converter.js 300x250 8
```

---

### 🔹 4. High Quality Mode (256 Colors, 8 FPS, Low Lossy)
Produces higher visual fidelity at the expense of a slightly larger file size:
```powershell
# node gif_converter.js <target> <fps> <colors> <lossy>
node gif_converter.js 300x250 8 256 30
```

---

### 🔹 5. Strict File-Size Budget Mode (64 Colors, 4 FPS, High Lossy)
Keeps file sizes extremely low (under 80KB spec):
```powershell
# node gif_converter.js <target> <fps> <colors> <lossy>
node gif_converter.js 300x250 4 64 100
```

---

### 🔹 6. Explicit Duration Override (Record 15 Seconds)
Forces recording for exactly 15 seconds regardless of GSAP timeline detection:
```powershell
# node gif_converter.js <target> <fps> <colors> <lossy> <singleCycle> <maxDuration>
node gif_converter.js 300x250 4 128 80 true 15
```

---

### 🔹 7. Ultra Smooth Mode (30 FPS or 50 FPS)
Produces fluid video-like motion in 100% true real-time without browser slow-motion:
```powershell
# 30 FPS Smooth Mode
node gif_converter.js 300x250 30 128 50

# 50 FPS Maximum Smoothness
node gif_converter.js 300x250 50 128 50
```

---

## 5. Adding New Banner Sizes

The tool automatically detects any new banner folder placed in the project directory!

1. Create a new directory named after its dimensions (e.g. `970x250`).
2. Add your HTML5 banner files inside (must include `index.html`).
3. Convert it directly via CLI:
   ```powershell
   node gif_converter.js 970x250
   ```

---

## 6. Output File Locations

Once conversion finishes, the generated `.gif` files are saved into two places:

1. **Centralized Output Folder**: `GIFs_Optimized/<folder_name>.gif`
2. **Local Banner Subfolder**: `<folder_name>/<folder_name>.gif` (e.g. `300x250/300x250.gif`)

---

## 7. Troubleshooting

- **Error: `Cannot find module 'puppeteer-core'`**
  - Run `npm install` in the project root directory.
- **Error: Chrome path not found**
  - Ensure Google Chrome or Microsoft Edge is installed in default installation paths on Windows.
- **GIF file size is too large (> 80KB)**
  - Lower the FPS (e.g., `4`) or reduce color palette (e.g., `64` or `96` colors):
    ```powershell
    node gif_converter.js 300x250 4 64 90
    ```
