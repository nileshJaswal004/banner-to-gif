const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const ffmpegPath = require('ffmpeg-static');
const gifsicle = require('gifsicle');

// When spawned from the web server for a ZIP upload, BASE_DIR is the
// extracted temp folder. Falls back to __dirname for normal CLI use.
const BASE_DIR = process.env.BANNER_BASE_DIR || __dirname;

const gifsicleBin = typeof gifsicle === 'string' ? gifsicle : (gifsicle.default || gifsicle);

function getChromePath() {
  if (process.env.PUPPETEER_EXECUTABLE_PATH && fs.existsSync(process.env.PUPPETEER_EXECUTABLE_PATH)) {
    return process.env.PUPPETEER_EXECUTABLE_PATH;
  }
  const possiblePaths = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe') : null,
    process.env['PROGRAMFILES(X86)'] ? path.join(process.env['PROGRAMFILES(X86)'], 'Google\\Chrome\\Application\\chrome.exe') : null,
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Microsoft\\Edge\\Application\\msedge.exe') : null,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium-browser',
    '/usr/bin/chromium'
  ];
  return possiblePaths.find(p => p && fs.existsSync(p)) || 'google-chrome';
}

function getAvailableBanners(baseDir) {
  // Known dimensions for common banner names — used as a lookup only,
  // NOT added to results unless the folder physically exists on disk.
  const knownDims = {
    '300x250': { width: 300, height: 250 },
    '160x600': { width: 160, height: 600 },
    '300x600': { width: 300, height: 600 },
    '300x280': { width: 300, height: 280 },
    '300x50':  { width: 300, height: 50  },
    '320x50':  { width: 320, height: 50  },
    '728x90':  { width: 728, height: 90  },
    '970x90':  { width: 970, height: 90  },
    '970x250': { width: 970, height: 250 },
    '640x480': { width: 640, height: 480 }
  };

  const found = new Map();

  try {
    const entries = fs.readdirSync(baseDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const name = entry.name;
      if (name.startsWith('_') || name.startsWith('.')) continue;
      if (['GIFs_Optimized', 'GIFs', 'node_modules', '_uploads', '_extracted'].includes(name)) continue;

      // Only include folders that actually have an index.html
      const htmlPath = path.join(baseDir, name, 'index.html');
      if (!fs.existsSync(htmlPath)) continue;

      let width, height;

      // 1. Check known dimensions map
      if (knownDims[name]) {
        width  = knownDims[name].width;
        height = knownDims[name].height;
      }

      // 2. Parse from folder name pattern WxH
      if (!width) {
        const match = name.match(/^(\d+)x(\d+)$/i);
        if (match) {
          width  = parseInt(match[1], 10);
          height = parseInt(match[2], 10);
        }
      }

      // 3. Read meta tag from HTML
      if (!width) {
        const content   = fs.readFileSync(htmlPath, 'utf8');
        const metaMatch = content.match(/<meta\s+name=["']ad\.size["']\s+content=["']width=(\d+),\s*height=(\d+)["']/i);
        if (metaMatch) {
          width  = parseInt(metaMatch[1], 10);
          height = parseInt(metaMatch[2], 10);
        }
      }

      if (width && height) {
        found.set(name, { dir: name, width, height });
      }
    }
  } catch (e) {
    // If scan fails, return empty — do NOT fall back to a static list
    console.error('Banner scan error:', e.message);
  }

  return Array.from(found.values());
}

function launchBrowser() {
  return puppeteer.launch({
    executablePath: getChromePath(),
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--force-device-scale-factor=1'
    ]
  });
}

async function convertBannerToGif(bannerDir, outputGifPath, options = {}) {
  let fps = options.fps || 4; // Default to 4 FPS as per spec requirement (< 5 FPS)

  // Browser safety protection:
  // GIF89a stores frame delays in centiseconds (1/100s). At > 50 FPS (e.g. 60 FPS), frame delays
  // drop to 0.01s (10ms). Web browsers (Chrome/Edge/Firefox/Safari) have a legacy safeguard that
  // forcibly clamps any GIF delay <= 0.01s to 0.10s (100ms = 10 FPS), causing severe slow motion!
  // Clamping effective GIF FPS to 50 ensures frame delay stays at >= 0.02s (2 centiseconds),
  // delivering 100% normal real-time speed and the smoothest motion the GIF format can achieve.
  if (fps > 50) {
    console.log(`[FPS Note] Requested ${fps} FPS exceeds GIF browser playback limit. Optimizing to 50 FPS for smooth, real-time playback without browser slow-motion.`);
    fps = 50;
  }

  const step = 1 / fps;
  const width = options.width;
  const height = options.height;
  const maxColors = options.colors || 128;
  const lossy = options.lossy || 80;

  console.log(`\nStarting GIF conversion for ${path.basename(bannerDir)} (${width}x${height} @ ${fps} FPS, Max Colors: ${maxColors}, Lossy: ${lossy})...`);

  const ownsBrowser = !options.browser;
  const browser = options.browser || await launchBrowser();
  let page = null;

  try {
    page = await browser.newPage();
    await page.setViewport({ width: width, height: height, deviceScaleFactor: 1 });

    const htmlPath = path.resolve(bannerDir, 'index.html');
    const fileUrl = `file:///${htmlPath.replace(/\\/g, '/')}`;
    
    await page.goto(fileUrl, { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 500));

    // Freeze GSAP ticker and CSS/WAAPI animations so real-time playback stops and seeking is 100% deterministic
    const info = await page.evaluate(() => {
      const cssAnims = document.getAnimations ? document.getAnimations({ subtree: true }) : [];
      let cssDuration = 0;
      for (const anim of cssAnims) {
        try {
          anim.pause();
          const timing = anim.effect && anim.effect.getComputedTiming ? anim.effect.getComputedTiming() : null;
          if (timing && Number.isFinite(timing.endTime)) {
            cssDuration = Math.max(cssDuration, timing.endTime / 1000);
          }
        } catch (_) {}
      }

      if (window.gsap) {
        window.gsap.ticker.sleep();

        let mainTl = window.gsap.globalTimeline;
        let childTimelines = mainTl ? mainTl.getChildren(false, true, true) : [];

        let singleCycleDuration = 0;
        let repeatDelay = 0;
        if (childTimelines.length > 0) {
          for (const tl of childTimelines) {
            const start = tl.startTime ? tl.startTime() : 0;
            const d = tl.duration ? tl.duration() : 0;
            const fullCycleEnd = start + d;
            if (fullCycleEnd > singleCycleDuration) {
              singleCycleDuration = fullCycleEnd;
            }
            const rd = tl.repeatDelay ? tl.repeatDelay() : 0;
            if (rd > repeatDelay) {
              repeatDelay = rd;
            }
          }
        }

        if (singleCycleDuration === 0 && window.masterTl) {
          const start = window.masterTl.startTime ? window.masterTl.startTime() : 0;
          const d = window.masterTl.duration ? window.masterTl.duration() : 0;
          if (start + d > 0) singleCycleDuration = start + d;
          const rd = window.masterTl.repeatDelay ? window.masterTl.repeatDelay() : 0;
          if (rd > repeatDelay) repeatDelay = rd;
        }

        const totalDuration = mainTl ? mainTl.totalDuration() : 15;

        if (singleCycleDuration === 0 && mainTl && mainTl.duration) {
          singleCycleDuration = mainTl.duration();
        }

        let targetDuration = totalDuration;
        if (targetDuration > 60 || targetDuration <= 0) targetDuration = 15;

        return { duration: targetDuration, singleCycleDuration: singleCycleDuration, repeatDelay: repeatDelay };
      }

      if (cssDuration > 0 && cssDuration <= 60) {
        return { duration: cssDuration, singleCycleDuration: cssDuration, repeatDelay: 0 };
      }
      return { duration: 15, singleCycleDuration: 15, repeatDelay: 0 };
    });

    let totalDuration = options.maxDuration;
    if (!totalDuration) {
      if (options.singleCycle !== false && info.singleCycleDuration > 0) {
        totalDuration = info.singleCycleDuration + 0.1;
      } else if (info.duration > 0) {
        totalDuration = Math.min(info.duration, 30.0);
      } else if (info.singleCycleDuration > 0) {
        totalDuration = info.singleCycleDuration + 0.1;
      } else {
        totalDuration = 15.0;
      }
    }
    
    const totalFrames = Math.round(totalDuration * fps);
    const step = totalDuration / totalFrames;

    console.log(`GSAP Timeline Duration: ${totalDuration.toFixed(1)}s (${totalFrames} frames @ ${fps} FPS) for ${path.basename(bannerDir)}`);

    // Flexible container selector with viewport fallback
    const candidateSelectors = ['.banner-box', '#banner', '#banner-box', '#container', '.container', '#ad', '#banner-wrap', '#clickTagLayer', '.banner'];
    let bannerEl = null;
    let selectedSelector = null;
    for (const sel of candidateSelectors) {
      bannerEl = await page.$(sel);
      if (bannerEl) {
        selectedSelector = sel;
        break;
      }
    }
    if (selectedSelector) {
      console.log(`Using ad container selector: "${selectedSelector}"`);
    } else {
      console.log(`No standard container selector found; will capture full page viewport clip (${width}x${height})`);
    }

    // Create temporary directory for PNG frames
    var framesDir = path.resolve(bannerDir, `_temp_frames_${width}x${height}`);
    if (fs.existsSync(framesDir)) {
      fs.rmSync(framesDir, { recursive: true, force: true });
    }
    fs.mkdirSync(framesDir, { recursive: true });

    let captureClip = { x: 0, y: 0, width, height };
    if (bannerEl) {
      const box = await bannerEl.boundingBox();
      if (box && box.width > 0 && box.height > 0) {
        captureClip = {
          x: Math.round(box.x),
          y: Math.round(box.y),
          width: Math.round(box.width),
          height: Math.round(box.height)
        };
      }
    }

    console.log(`Capturing ${totalFrames} frames...`);
    for (let i = 0; i < totalFrames; i++) {
      const time = i * step;

      await page.evaluate(async (t) => {
        if (window.gsap) {
          if (window.gsap.globalTimeline) {
            window.gsap.globalTimeline.seek(t, false);
          } else if (window.masterTl) {
            window.masterTl.seek(t, false);
          }
        }
        if (document.getAnimations) {
          const anims = document.getAnimations({ subtree: true });
          for (const anim of anims) {
            try {
              anim.pause();
              anim.currentTime = t * 1000;
            } catch (_) {}
          }
        }
        // Flush layout and wait for Chromium compositor commit (fixes jitter on slow/software-rendered containers)
        void document.body.offsetHeight;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }, time);

      const frameFileName = `frame_${String(i).padStart(4, '0')}.png`;
      const frameFilePath = path.join(framesDir, frameFileName);
      await page.screenshot({
        path: frameFilePath,
        type: 'png',
        clip: captureClip,
        omitBackground: false,
        optimizeForSpeed: true
      });

      if (i % 20 === 0 || i === totalFrames - 1) {
        console.log(`[${path.basename(bannerDir)}] Captured Frame ${i}/${totalFrames} (${Math.round((i/totalFrames)*100)}%)`);
      }
    }

    const cleanFramesDir = framesDir.replace(/\\/g, '/');
    const palettePath = `${cleanFramesDir}/palette.png`;
    const rawGifPath = outputGifPath.replace(/\.gif$/i, '_raw.gif');

    console.log(`Generating palette with FFmpeg (${maxColors} colors)...`);
    execSync(`"${ffmpegPath}" -hide_banner -loglevel error -framerate ${fps} -i "${cleanFramesDir}/frame_%04d.png" -vf "palettegen=max_colors=${maxColors}:stats_mode=full" -frames:v 1 -update 1 -y "${palettePath}"`);

    const ditherAlgo = (lossy >= 100) ? 'none' : 'sierra2_4a';
    console.log(`Encoding GIF with FFmpeg (${fps} FPS, Dither: ${ditherAlgo})...`);
    execSync(`"${ffmpegPath}" -hide_banner -loglevel error -framerate ${fps} -i "${cleanFramesDir}/frame_%04d.png" -i "${palettePath}" -filter_complex "[0:v]fps=${fps}[v];[v][1:v] paletteuse=dither=${ditherAlgo}:diff_mode=rectangle" -r ${fps} -y "${rawGifPath}"`);

    console.log(`Applying Gifsicle optimization (-O3 --lossy=${lossy} --colors ${maxColors})...`);
    // Resolve effective repeat delay:
    //  1. User-provided override (options.repeatDelay)  → always respected
    //  2. Auto-detected from GSAP (info.repeatDelay)   → only when maxDuration is NOT set
    //  3. No delay                                       → all other cases
    let effectiveRepeatDelay = 0;
    if (options.repeatDelay !== null && options.repeatDelay !== undefined) {
      effectiveRepeatDelay = options.repeatDelay;
      console.log(`Repeat Delay: using user-provided value of ${effectiveRepeatDelay}s`);
    } else if (!options.maxDuration && info.repeatDelay > 0) {
      effectiveRepeatDelay = info.repeatDelay;
      console.log(`Repeat Delay: auto-detected ${effectiveRepeatDelay}s from GSAP timeline`);
    }

    try {
      if (effectiveRepeatDelay > 0) {
        const delayHundredths = Math.round(effectiveRepeatDelay * 100) + Math.round(100 / fps);
        console.log(`Applying ${effectiveRepeatDelay}s hold (${delayHundredths} centiseconds) to the final frame...`);
        if (totalFrames > 1) {
          execSync(`"${gifsicleBin}" -O3 --lossy=${lossy} --colors ${maxColors} "${rawGifPath}" "#0-${totalFrames - 2}" -d ${delayHundredths} "#${totalFrames - 1}" -o "${outputGifPath}"`);
        } else {
          execSync(`"${gifsicleBin}" -O3 --lossy=${lossy} --colors ${maxColors} "${rawGifPath}" -d ${delayHundredths} "#0" -o "${outputGifPath}"`);
        }
      } else {
        execSync(`"${gifsicleBin}" -O3 --lossy=${lossy} --colors ${maxColors} "${rawGifPath}" -o "${outputGifPath}"`);
      }
      
      if (fs.existsSync(rawGifPath)) {
        fs.unlinkSync(rawGifPath);
      }
    } catch (optErr) {
      console.warn('Gifsicle optimization warning, keeping raw GIF:', optErr.message);
      if (fs.existsSync(rawGifPath)) {
        fs.renameSync(rawGifPath, outputGifPath);
      }
    }

    const finalStats = fs.statSync(outputGifPath);
    const sizeKB = (finalStats.size / 1024).toFixed(1);
    const isUnder80KB = finalStats.size <= 80 * 1024;
    console.log(`Generated GIF: ${outputGifPath}`);
    console.log(`Final File Size: ${sizeKB} KB ${isUnder80KB ? '✅ (PASSED < 80KB spec)' : '⚠️ (EXCEEDS 80KB spec limit)'}`);
  } finally {
    if (framesDir && fs.existsSync(framesDir)) {
      try { fs.rmSync(framesDir, { recursive: true, force: true }); } catch (_) {}
    }
    if (page) {
      try { await page.close(); } catch (_) {}
    }
    if (ownsBrowser) {
      await browser.close();
    }
  }
}

async function main() {
  const banners = getAvailableBanners(BASE_DIR);
  const target = process.argv[2] || 'all';
  const fpsArg = parseInt(process.argv[3], 10) || 4; // default 4 FPS per spec
  const colorsArg = parseInt(process.argv[4], 10) || 128;
  const lossyArg = parseInt(process.argv[5], 10) || 80;
  const singleCycleArg   = process.argv[6] !== 'false';
  const maxDurationArg   = parseFloat(process.argv[7])  || null;
  // argv[8]: repeat delay in seconds (empty string or NaN = null → auto-detect from GSAP)
  const repeatDelayArg   = process.argv[8] !== undefined && process.argv[8] !== ''
                           ? parseFloat(process.argv[8])
                           : null;

  const gifsFolder = path.resolve(BASE_DIR, 'GIFs_Optimized');
  if (!fs.existsSync(gifsFolder)) fs.mkdirSync(gifsFolder, { recursive: true });

  const targets = banners.filter(b => target === 'all' || b.dir === target);
  if (targets.length === 0) return;

  const sharedBrowser = await launchBrowser();
  try {
    for (const b of targets) {
      const outName = `${b.dir}.gif`;
      const gifFolderOutPath = path.resolve(gifsFolder, outName);
      const localBannerDir = path.resolve(BASE_DIR, b.dir);
      const localBannerOutPath = path.resolve(localBannerDir, outName);

      try {
        console.log(`\n==================================================`);
        console.log(`Processing Banner: ${b.dir} (${b.width}x${b.height})`);
        console.log(`==================================================`);

        await convertBannerToGif(path.resolve(BASE_DIR, b.dir), gifFolderOutPath, {
          browser: sharedBrowser,
          width: b.width,
          height: b.height,
          fps: fpsArg,
          colors: colorsArg,
          lossy: lossyArg,
          singleCycle: singleCycleArg,
          maxDuration: maxDurationArg,
          repeatDelay: repeatDelayArg
        });

        // Save copy into local banner folder if it exists (skip if same path)
        if (fs.existsSync(localBannerDir) && gifFolderOutPath !== localBannerOutPath) {
          fs.copyFileSync(gifFolderOutPath, localBannerOutPath);
        }
      } catch (err) {
        console.error(`Error converting ${b.dir}:`, err);
      }
    }
  } finally {
    await sharedBrowser.close();
  }
}

main();


