const express  = require('express');
const multer   = require('multer');
const AdmZip   = require('adm-zip');
const path     = require('path');
const fs       = require('fs');
const { spawn } = require('child_process');

const app  = express();
const PORT = process.env.PORT || 3000;

const TOOL_DIR      = __dirname;
const UPLOADS_DIR   = path.join(TOOL_DIR, '_uploads');
const EXTRACTED_DIR = path.join(TOOL_DIR, '_extracted');

[UPLOADS_DIR, EXTRACTED_DIR].forEach(d => fs.mkdirSync(d, { recursive: true }));

app.use(express.json());
app.use(express.static(path.join(TOOL_DIR, 'public')));

// ── Multer ────────────────────────────────────────────────────────────────────
const storage = multer.diskStorage({
  destination: UPLOADS_DIR,
  filename: (req, file, cb) => cb(null, `${Date.now()}_${file.originalname}`)
});
const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.originalname.match(/\.zip$/i)) return cb(new Error('Only .zip files are allowed'));
    cb(null, true);
  }
});

// ── Jobs Map ──────────────────────────────────────────────────────────────────
// jobId → { proc, clients[], extractPath, status, banners[] }
const jobs = new Map();

// ── Banner Detection in extracted folder ─────────────────────────────────────
function detectBanners(baseDir) {
  const found = [];

  try {
    const entries = fs.readdirSync(baseDir, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const name = entry.name;
      if (name.startsWith('_') || name.startsWith('.')) continue;
      if (['GIFs_Optimized', 'GIFs', 'node_modules'].includes(name)) continue;

      const htmlPath = path.join(baseDir, name, 'index.html');
      if (!fs.existsSync(htmlPath)) continue;

      let width = null, height = null;
      const dimMatch = name.match(/^(\d+)x(\d+)$/i);
      if (dimMatch) {
        width  = parseInt(dimMatch[1], 10);
        height = parseInt(dimMatch[2], 10);
      } else {
        const content  = fs.readFileSync(htmlPath, 'utf8');
        const metaMatch = content.match(/<meta\s+name=["']ad\.size["']\s+content=["']width=(\d+),\s*height=(\d+)["']/i);
        if (metaMatch) {
          width  = parseInt(metaMatch[1], 10);
          height = parseInt(metaMatch[2], 10);
        }
      }
      found.push({ dir: name, width, height });
    }
  } catch (e) {
    console.error('Banner scan error:', e.message);
  }

  // Fallback: index.html at root level — wrap into a subdirectory
  if (found.length === 0) {
    const rootHtml = path.join(baseDir, 'index.html');
    if (fs.existsSync(rootHtml)) {
      const content = fs.readFileSync(rootHtml, 'utf8');
      const metaMatch = content.match(/<meta\s+name=["']ad\.size["']\s+content=["']width=(\d+),\s*height=(\d+)["']/i);
      let width = null, height = null;
      if (metaMatch) {
        width  = parseInt(metaMatch[1], 10);
        height = parseInt(metaMatch[2], 10);
      }
      const folderName = (width && height) ? `${width}x${height}` : 'banner';
      const newDir = path.join(baseDir, folderName);
      fs.mkdirSync(newDir, { recursive: true });

      // Move all loose files and directories into the new subfolder
      const items = fs.readdirSync(baseDir, { withFileTypes: true });
      for (const item of items) {
        if (item.name === folderName) continue;
        fs.renameSync(path.join(baseDir, item.name), path.join(newDir, item.name));
      }
      found.push({ dir: folderName, width, height });
    }
  }

  return found;
}

// ── POST /api/upload ──────────────────────────────────────────────────────────
app.post('/api/upload', upload.any(), (req, res) => {
  const uploadedFiles = req.files || [];
  try {
    if (uploadedFiles.length === 0) return res.status(400).json({ error: 'No files received.' });

    const jobId       = Date.now().toString();
    const extractPath = path.join(EXTRACTED_DIR, jobId);

    fs.mkdirSync(extractPath, { recursive: true });

    for (const file of uploadedFiles) {
      const zipPath = file.path;
      const rawBase = path.basename(file.originalname, path.extname(file.originalname));
      const safeDirName = rawBase.replace(/[^a-zA-Z0-9_\-\.]/g, '_') || 'banner';

      try {
        const zip = new AdmZip(zipPath);
        const entries = zip.getEntries();
        const hasRootHtml = entries.some(e => {
          const norm = e.entryName.replace(/\\/g, '/').replace(/^\.\//, '');
          return norm === 'index.html';
        });

        if (hasRootHtml) {
          // Flat zip (e.g. 300x250.zip containing index.html at root): extract into named subfolder
          const targetDir = path.join(extractPath, safeDirName);
          fs.mkdirSync(targetDir, { recursive: true });
          zip.extractAllTo(targetDir, true);
        } else {
          // Nested zip (already contains subfolders like 300x250/index.html): extract into extractPath
          zip.extractAllTo(extractPath, true);
        }
      } catch (zipErr) {
        console.error(`Error extracting ${file.originalname}:`, zipErr.message);
      }
    }

    // Detect banners across all extracted folders
    const banners = detectBanners(extractPath);

    if (banners.length === 0) {
      fs.rmSync(extractPath, { recursive: true, force: true });
      return res.status(400).json({
        error: 'No valid banner found in uploaded ZIP(s). Make sure folders with index.html exist.'
      });
    }

    jobs.set(jobId, { proc: null, clients: [], extractPath, status: 'ready', banners });

    res.json({ jobId, banners });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: `Extraction failed: ${err.message}` });
  } finally {
    for (const file of uploadedFiles) {
      if (file.path && fs.existsSync(file.path)) {
        try { fs.unlinkSync(file.path); } catch (_) {}
      }
    }
  }
});

// ── POST /api/convert ─────────────────────────────────────────────────────────
app.post('/api/convert', (req, res) => {
  const {
    jobId,
    target      = 'all',
    fps         = 4,
    colors      = 128,
    lossy       = 80,
    maxDuration = null,
    repeatDelay = null
  } = req.body;

  const job = jobs.get(jobId);
  if (!job)                    return res.status(404).json({ error: 'Job not found. Upload a ZIP first.' });
  if (job.status === 'running') return res.status(400).json({ error: 'Conversion already in progress.' });

  const args = [
    path.join(TOOL_DIR, 'gif_converter.js'),
    target,
    String(fps),
    String(colors),
    String(lossy),
    'true',
    maxDuration  != null ? String(maxDuration)  : '',
    repeatDelay != null ? String(repeatDelay) : ''
  ];

  const proc = spawn('node', args, {
    cwd: TOOL_DIR,
    env: { ...process.env, BANNER_BASE_DIR: job.extractPath }
  });

  job.proc    = proc;
  job.status  = 'running';
  job.clients = [];

  res.json({ success: true });

  proc.stdout.on('data', d => broadcast(jobId, { type: 'log',   text: d.toString() }));
  proc.stderr.on('data', d => broadcast(jobId, { type: 'error', text: d.toString() }));

  proc.on('close', code => {
    job.status = code === 0 ? 'done' : 'error';

    // Gather output GIFs
    const gifsDir = path.join(job.extractPath, 'GIFs_Optimized');
    const gifs = [];
    if (fs.existsSync(gifsDir)) {
      fs.readdirSync(gifsDir)
        .filter(f => f.endsWith('.gif'))
        .forEach(f => {
          const stat  = fs.statSync(path.join(gifsDir, f));
          const sizeKB = (stat.size / 1024).toFixed(1);
          gifs.push({ name: f, sizeKB, url: `/api/result/${jobId}/${f}` });
        });
    }

    broadcast(jobId, { type: 'done', code, gifs });
    job.clients.forEach(c => c.end());

    // Auto-cleanup after 20 minutes
    setTimeout(() => cleanup(jobId), 20 * 60 * 1000);
  });

  proc.on('error', err => broadcast(jobId, { type: 'error', text: `Process error: ${err.message}` }));
});

function broadcast(jobId, payload) {
  const job = jobs.get(jobId);
  if (!job) return;
  const frame = `data: ${JSON.stringify(payload)}\n\n`;
  job.clients.forEach(c => { try { c.write(frame); } catch(_) {} });
}

function cleanup(jobId) {
  const job = jobs.get(jobId);
  if (!job) return;
  if (fs.existsSync(job.extractPath)) fs.rmSync(job.extractPath, { recursive: true, force: true });
  jobs.delete(jobId);
}

// ── GET /api/stream/:jobId ────────────────────────────────────────────────────
app.get('/api/stream/:jobId', (req, res) => {
  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection',    'keep-alive');
  res.flushHeaders();

  const job = jobs.get(req.params.jobId);
  if (!job) {
    res.write(`data: ${JSON.stringify({ type: 'error', text: 'Job not found.' })}\n\n`);
    res.end();
    return;
  }

  job.clients.push(res);
  req.on('close', () => { job.clients = (job.clients || []).filter(c => c !== res); });
});

// ── GET /api/result/:jobId/:filename ─────────────────────────────────────────
app.get('/api/result/:jobId/:filename', (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).send('Job not found or expired (20 min limit).');

  const gifPath = path.join(job.extractPath, 'GIFs_Optimized', req.params.filename);
  if (!fs.existsSync(gifPath)) return res.status(404).send('GIF not found.');

  res.sendFile(gifPath);
});

// ── GET /api/download-all/:jobId ─────────────────────────────────────────────
app.get('/api/download-all/:jobId', (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).send('Job not found or expired (20 min limit).');

  const gifsDir = path.join(job.extractPath, 'GIFs_Optimized');
  if (!fs.existsSync(gifsDir)) return res.status(404).send('No GIFs directory found.');

  const gifFiles = fs.readdirSync(gifsDir).filter(f => f.toLowerCase().endsWith('.gif'));
  if (gifFiles.length === 0) return res.status(404).send('No GIFs generated yet.');

  const zip = new AdmZip();
  for (const f of gifFiles) {
    zip.addLocalFile(path.join(gifsDir, f));
  }

  const zipBuffer = zip.toBuffer();
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="GIFs_${req.params.jobId}.zip"`);
  res.send(zipBuffer);
});

// ── POST /api/cancel/:jobId ───────────────────────────────────────────────────
app.post('/api/cancel/:jobId', (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  if (job.proc) { try { job.proc.kill('SIGTERM'); } catch(_) {} }
  broadcast(req.params.jobId, { type: 'cancelled' });
  job.status = 'cancelled';
  res.json({ success: true });
});

// ── DELETE /api/job/:jobId (manual cleanup) ───────────────────────────────────
app.delete('/api/job/:jobId', (req, res) => {
  cleanup(req.params.jobId);
  res.json({ success: true });
});

// ── Start ─────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 GIF Converter Web App running at: http://localhost:${PORT}`);
  console.log(`   Upload ZIPs and convert banners — fully standalone\n`);
});
