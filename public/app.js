/* ── app.js — Standalone Banner ZIP → GIF Converter ───────────────────────── */

// ── State ─────────────────────────────────────────────────────────────────────
let currentJobId  = null;
let currentStream = null;
let logLines      = 0;
let gifList       = [];

// ── DOM ───────────────────────────────────────────────────────────────────────
const dropZone       = document.getElementById('dropZone');
const fileInput      = document.getElementById('fileInput');
const uploadProgress = document.getElementById('uploadProgress');
const uploadResult   = document.getElementById('uploadResult');
const uploadFileName = document.getElementById('uploadFileName');
const progressBar    = document.getElementById('progressBar');
const uploadPct      = document.getElementById('uploadPct');
const resultFilename = document.getElementById('resultFilename');
const resultSub      = document.getElementById('resultSub');
const detectedBanners= document.getElementById('detectedBanners');
const resetBtn       = document.getElementById('resetBtn');

const targetSelect   = document.getElementById('targetSelect');
const fpsRange       = document.getElementById('fpsRange');
const fpsVal         = document.getElementById('fpsVal');
const colorsRange    = document.getElementById('colorsRange');
const colorsVal      = document.getElementById('colorsVal');
const lossyRange     = document.getElementById('lossyRange');
const lossyVal       = document.getElementById('lossyVal');
const durationInput  = document.getElementById('durationInput');
const durVal         = document.getElementById('durVal');
const delayInput     = document.getElementById('delayInput');
const delayVal       = document.getElementById('delayVal');
const downloadAllBtn = document.getElementById('downloadAllBtn');
const convertBtn     = document.getElementById('convertBtn');
const cancelBtn      = document.getElementById('cancelBtn');
const presetBtns     = document.querySelectorAll('.preset');
const fpsPills       = document.querySelectorAll('.fps-pill');
const fpsMarks       = document.querySelectorAll('#fpsMarks span');

const logWin         = document.getElementById('logWin');
const logCount       = document.getElementById('logCount');
const clearLogBtn    = document.getElementById('clearLogBtn');

const resultGrid     = document.getElementById('resultGrid');

const statusDot      = document.getElementById('statusDot');
const statusLabel    = document.getElementById('statusLabel');

const lightbox       = document.getElementById('lightbox');
const lbImg          = document.getElementById('lbImg');
const lbName         = document.getElementById('lbName');
const lbSize         = document.getElementById('lbSize');
const lbDims         = document.getElementById('lbDims');
const lbDownload     = document.getElementById('lbDownload');
const lbClose        = document.getElementById('lbClose');
const lbBackdrop     = document.getElementById('lbBackdrop');

// ── Status helper ─────────────────────────────────────────────────────────────
function setStatus(state, label) {
  statusDot.className   = `status-dot ${state}`;
  statusLabel.textContent = label;
}

// ── FPS Helpers ───────────────────────────────────────────────────────────────
function updateFpsUI(val) {
  fpsRange.value = val;
  fpsVal.textContent = `${val} FPS`;
  fpsPills.forEach(p => {
    p.classList.toggle('active', parseInt(p.dataset.fps, 10) === val);
  });
  checkPresetMatch();
}

function checkPresetMatch() {
  presetBtns.forEach(b => {
    const match = parseInt(b.dataset.fps, 10) === parseInt(fpsRange.value, 10) &&
                  parseInt(b.dataset.colors, 10) === parseInt(colorsRange.value, 10) &&
                  parseInt(b.dataset.lossy, 10) === parseInt(lossyRange.value, 10);
    b.classList.toggle('active', match);
  });
}

// ── Slider live values ─────────────────────────────────────────────────────────
fpsRange.addEventListener('input', () => {
  const val = parseInt(fpsRange.value, 10);
  fpsVal.textContent = `${val} FPS`;
  fpsPills.forEach(p => {
    p.classList.toggle('active', parseInt(p.dataset.fps, 10) === val);
  });
  checkPresetMatch();
});

fpsPills.forEach(pill => {
  pill.addEventListener('click', () => {
    if (pill.disabled) return;
    const val = parseInt(pill.dataset.fps, 10);
    updateFpsUI(val);
  });
});

fpsMarks.forEach(mark => {
  mark.addEventListener('click', () => {
    if (fpsRange.disabled) return;
    const val = parseInt(mark.dataset.fps, 10);
    if (!isNaN(val)) updateFpsUI(val);
  });
});

colorsRange.addEventListener('input', () => {
  colorsVal.textContent = colorsRange.value;
  checkPresetMatch();
});

lossyRange.addEventListener('input', () => {
  lossyVal.textContent = lossyRange.value;
  checkPresetMatch();
});

durationInput.addEventListener('input', () => {
  durVal.textContent = durationInput.value ? `${durationInput.value}s` : 'Auto';
});
delayInput.addEventListener('input', () => {
  delayVal.textContent = delayInput.value ? `${delayInput.value}s` : 'Auto';
});

// ── Presets ───────────────────────────────────────────────────────────────────
presetBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    if (btn.disabled) return;
    presetBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const fps = parseInt(btn.dataset.fps, 10);
    fpsRange.value = fps;
    fpsVal.textContent = `${fps} FPS`;
    fpsPills.forEach(p => {
      p.classList.toggle('active', parseInt(p.dataset.fps, 10) === fps);
    });
    colorsRange.value = btn.dataset.colors;
    colorsVal.textContent = btn.dataset.colors;
    lossyRange.value  = btn.dataset.lossy;
    lossyVal.textContent  = btn.dataset.lossy;
  });
});

// ── Enable / Disable settings ─────────────────────────────────────────────────
function enableSettings(enable) {
  const controls = [targetSelect, fpsRange, colorsRange, lossyRange, durationInput, delayInput];
  controls.forEach(el => { el.disabled = !enable; });
  presetBtns.forEach(b => { b.disabled = !enable; });
  fpsPills.forEach(p => { p.disabled = !enable; });
  convertBtn.disabled = !enable;
}

// ── Drag & Drop ───────────────────────────────────────────────────────────────
dropZone.addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  if (fileInput.files.length) handleFiles(Array.from(fileInput.files));
});

dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('over'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('over'));
dropZone.addEventListener('drop', e => {
  e.preventDefault();
  dropZone.classList.remove('over');
  const files = Array.from(e.dataTransfer.files).filter(f => f.name.toLowerCase().endsWith('.zip'));
  if (files.length === 0) {
    alert('Please drop .zip file(s).');
    return;
  }
  handleFiles(files);
});

// ── File Upload ───────────────────────────────────────────────────────────────
function handleFiles(files) {
  // Switch to progress UI
  dropZone.classList.add('hidden');
  uploadProgress.classList.remove('hidden');
  uploadResult.classList.add('hidden');

  const displayName = files.length === 1
    ? files[0].name
    : `${files.length} ZIP files (${files.map(f => f.name).slice(0, 2).join(', ')}${files.length > 2 ? `, +${files.length - 2} more` : ''})`;

  uploadFileName.textContent = displayName;
  progressBar.style.width = '0%';
  uploadPct.textContent = '0%';

  const formData = new FormData();
  files.forEach(file => formData.append('banners', file));

  const xhr = new XMLHttpRequest();

  xhr.upload.addEventListener('progress', e => {
    if (e.lengthComputable) {
      const pct = Math.round((e.loaded / e.total) * 100);
      progressBar.style.width = pct + '%';
      uploadPct.textContent   = pct + '%';
    }
  });

  xhr.addEventListener('load', () => {
    if (xhr.status === 200) {
      const data = JSON.parse(xhr.responseText);
      onUploadSuccess(displayName, data);
    } else {
      let msg = 'Upload failed.';
      try { msg = JSON.parse(xhr.responseText).error || msg; } catch(_) {}
      onUploadError(msg);
    }
  });

  xhr.addEventListener('error', () => onUploadError('Network error during upload.'));
  xhr.open('POST', '/api/upload');
  xhr.send(formData);
}

function onUploadSuccess(filename, data) {
  currentJobId = data.jobId;

  // Show result UI
  uploadProgress.classList.add('hidden');
  uploadResult.classList.remove('hidden');
  resetBtn.classList.remove('hidden');

  resultFilename.textContent = filename;
  resultSub.textContent = `${data.banners.length} banner${data.banners.length !== 1 ? 's' : ''} detected`;

  // Render detected banners
  renderDetectedBanners(data.banners);

  // Populate target select
  while (targetSelect.options.length > 1) targetSelect.remove(1);
  targetSelect.options[0].textContent = '🎯 Convert ALL detected banners';
  data.banners.forEach(b => {
    const opt = document.createElement('option');
    opt.value = b.dir;
    opt.textContent = `${b.dir}${b.width ? ` (${b.width}×${b.height})` : ''}`;
    targetSelect.appendChild(opt);
  });

  // Enable settings
  enableSettings(true);
  setStatus('', 'Ready — click Convert');
}

function onUploadError(msg) {
  uploadProgress.classList.add('hidden');
  dropZone.classList.remove('hidden');
  alert(`❌ ${msg}`);
  setStatus('error', 'Upload failed');
  setTimeout(() => setStatus('', 'Ready'), 3000);
}

function renderDetectedBanners(banners) {
  detectedBanners.innerHTML = banners.map(b => `
    <div class="banner-chip" data-dir="${b.dir}" onclick="selectBannerChip(this, '${b.dir}')">
      <div class="chip-icon">${b.dir}</div>
      <span class="chip-name">${b.dir}</span>
      <span class="chip-dims">${b.width && b.height ? `${b.width}×${b.height}` : '?'}</span>
    </div>
  `).join('');
}

function selectBannerChip(el, dir) {
  document.querySelectorAll('.banner-chip').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
  targetSelect.value = dir;
}

// ── Reset ─────────────────────────────────────────────────────────────────────
resetBtn.addEventListener('click', async () => {
  if (currentJobId) {
    try { await fetch(`/api/job/${currentJobId}`, { method: 'DELETE' }); } catch(_) {}
  }
  currentJobId = null;
  currentStream && currentStream.close();
  currentStream = null;

  // Reset UI
  dropZone.classList.remove('hidden');
  uploadProgress.classList.add('hidden');
  uploadResult.classList.add('hidden');
  resetBtn.classList.add('hidden');
  downloadAllBtn.classList.add('hidden');
  downloadAllBtn.href = '#';
  fileInput.value = '';
  delayInput.value = '';
  delayVal.textContent = 'Auto';
  updateFpsUI(4);
  presetBtns.forEach(b => b.classList.toggle('active', b.dataset.fps === '4' && b.dataset.lossy === '80'));

  enableSettings(false);
  convertBtn.disabled = true;
  cancelBtn.classList.add('hidden');

  // Reset select
  while (targetSelect.options.length > 1) targetSelect.remove(1);
  targetSelect.options[0].textContent = '🎯 Convert ALL detected banners';

  // Clear results
  resultGrid.innerHTML = `<div class="result-empty">
    <div class="re-icon">🎬</div>
    <p>Generated GIFs will appear here</p>
    <p class="sub">Run a conversion to see your animated GIFs</p>
  </div>`;

  setStatus('', 'Ready');
});

// ── Logging ───────────────────────────────────────────────────────────────────
function now() {
  return new Date().toLocaleTimeString('en-GB', { hour12: false });
}

function appendLog(text, cls = '') {
  const placeholder = logWin.querySelector('.log-empty');
  if (placeholder) placeholder.remove();

  text.split('\n').filter(l => l.trim()).forEach(line => {
    const row = document.createElement('div');
    row.className = 'log-row';

    const ts = document.createElement('span');
    ts.className = 'log-ts'; ts.textContent = now();

    const txt = document.createElement('span');
    txt.className = `log-txt ${cls}`;
    txt.textContent = line;

    row.append(ts, txt);
    logWin.appendChild(row);
    logLines++;
  });

  logCount.textContent = `${logLines} line${logLines !== 1 ? 's' : ''}`;
  logWin.scrollTop = logWin.scrollHeight;
}

function classifyLine(text) {
  const t = text.toLowerCase();
  if (t.includes('error') || t.includes('failed') || t.includes('throw')) return 'err';
  if (t.includes('✅') || t.includes('generated gif') || t.includes('success') || t.includes('done')) return 'ok';
  if (t.includes('⚠') || t.includes('warn') || t.includes('exceeds')) return 'wrn';
  if (t.includes('===') || t.includes('---') || t.startsWith('[') === false && t.includes('...')) return 'dim';
  return '';
}

clearLogBtn.addEventListener('click', () => {
  logWin.innerHTML = `<div class="log-empty">
    <div class="log-empty-icon">⚡</div>
    <p>Real-time logs appear here during conversion</p>
    <p class="sub">Upload a banner ZIP to get started</p>
  </div>`;
  logLines = 0;
  logCount.textContent = '0 lines';
});

// ── Conversion ────────────────────────────────────────────────────────────────
convertBtn.addEventListener('click', async () => {
  if (!currentJobId) return;

  const payload = {
    jobId:       currentJobId,
    target:      targetSelect.value,
    fps:         parseInt(fpsRange.value),
    colors:      parseInt(colorsRange.value),
    lossy:       parseInt(lossyRange.value),
    maxDuration: durationInput.value ? parseFloat(durationInput.value) : null,
    repeatDelay: delayInput.value ? parseFloat(delayInput.value) : null
  };

  // Clear log
  clearLogBtn.click();
  appendLog(`🚀 Starting conversion — target: ${payload.target}`, 'ok');
  appendLog(`   FPS: ${payload.fps}  ·  Colors: ${payload.colors}  ·  Lossy: ${payload.lossy}${payload.maxDuration ? `  ·  Duration: ${payload.maxDuration}s` : ''}${payload.repeatDelay != null ? `  ·  Hold: ${payload.repeatDelay}s` : ''}`, 'dim');
  appendLog('─'.repeat(58), 'dim');

  // Update UI
  setStatus('running', 'Converting…');
  enableSettings(false);
  convertBtn.classList.add('hidden');
  cancelBtn.classList.remove('hidden');
  resetBtn.classList.add('hidden');
  downloadAllBtn.classList.add('hidden');

  // Clear old results
  resultGrid.innerHTML = `<div class="result-empty"><div class="re-icon" style="animation:blink 1s ease-in-out infinite;font-size:1.5rem">⚙️</div><p>Conversion in progress…</p></div>`;

  try {
    const res  = await fetch('/api/convert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Unknown error');

    // Open SSE stream
    currentStream = new EventSource(`/api/stream/${currentJobId}`);

    currentStream.onmessage = e => {
      const msg = JSON.parse(e.data);

      if (msg.type === 'log') {
        appendLog(msg.text, classifyLine(msg.text));
      } else if (msg.type === 'error') {
        appendLog(msg.text, classifyLine(msg.text) || 'err');
      } else if (msg.type === 'done') {
        currentStream.close(); currentStream = null;

        appendLog('─'.repeat(58), 'dim');
        if (msg.code === 0) {
          appendLog('✅ Conversion completed successfully!', 'ok');
          setStatus('', 'Done ✅');
        } else {
          appendLog(`⚠️ Process exited with code ${msg.code}`, 'wrn');
          setStatus('error', 'Error');
        }

        enableSettings(true);
        convertBtn.classList.remove('hidden');
        cancelBtn.classList.add('hidden');
        resetBtn.classList.remove('hidden');

        renderResults(msg.gifs || []);
        setTimeout(() => setStatus('', 'Ready'), 4000);

      } else if (msg.type === 'cancelled') {
        currentStream && currentStream.close(); currentStream = null;
        appendLog('⛔ Conversion cancelled.', 'wrn');
        setStatus('', 'Cancelled');
        enableSettings(true);
        convertBtn.classList.remove('hidden');
        cancelBtn.classList.add('hidden');
        resetBtn.classList.remove('hidden');
        setTimeout(() => setStatus('', 'Ready'), 3000);
        resultGrid.innerHTML = `<div class="result-empty"><div class="re-icon">🎬</div><p>Conversion was cancelled</p></div>`;
      }
    };

    currentStream.onerror = () => {
      appendLog('Connection to server lost.', 'err');
      setStatus('error', 'Disconnected');
      currentStream && currentStream.close(); currentStream = null;
      enableSettings(true);
      convertBtn.classList.remove('hidden');
      cancelBtn.classList.add('hidden');
      resetBtn.classList.remove('hidden');
    };

  } catch (err) {
    appendLog(`Failed to start: ${err.message}`, 'err');
    setStatus('error', 'Error');
    enableSettings(true);
    convertBtn.classList.remove('hidden');
    cancelBtn.classList.add('hidden');
    resetBtn.classList.remove('hidden');
    setTimeout(() => setStatus('', 'Ready'), 3000);
  }
});

cancelBtn.addEventListener('click', async () => {
  if (!currentJobId) return;
  try { await fetch(`/api/cancel/${currentJobId}`, { method: 'POST' }); } catch(_) {}
});

// ── Render Results ─────────────────────────────────────────────────────────────
function renderResults(gifs) {
  gifList = gifs;
  if (!gifs.length) {
    downloadAllBtn.classList.add('hidden');
    resultGrid.innerHTML = `<div class="result-empty">
      <div class="re-icon">⚠️</div>
      <p>No GIFs were generated</p>
      <p class="sub">Check the log for errors</p>
    </div>`;
    return;
  }

  downloadAllBtn.href = `/api/download-all/${currentJobId}`;
  downloadAllBtn.download = `GIFs_${currentJobId}.zip`;
  downloadAllBtn.classList.remove('hidden');

  resultGrid.innerHTML = gifs.map((g, i) => {
    const n     = parseFloat(g.sizeKB);
    const cls   = n <= 80 ? 's-ok' : n <= 120 ? 's-wrn' : 's-over';
    const icon  = n <= 80 ? '✅' : n <= 120 ? '⚠️' : '🔴';
    return `
      <div class="gif-card" onclick="openLightbox(${i})">
        <img src="${g.url}?t=${Date.now()}" alt="${g.name}" loading="lazy" />
        <div class="gif-overlay"><span>🔍 Preview</span></div>
        <div class="gif-card-body">
          <div class="gif-card-name">${g.name.replace('.gif','')}</div>
          <div class="gif-size ${cls}">${icon} ${g.sizeKB} KB</div>
        </div>
      </div>`;
  }).join('');
}

// ── Lightbox ──────────────────────────────────────────────────────────────────
function openLightbox(i) {
  const g = gifList[i];
  if (!g) return;
  lbImg.src           = g.url + '?t=' + Date.now();
  lbImg.alt           = g.name;
  lbName.textContent  = g.name.replace('.gif', '');
  lbSize.textContent  = `${g.sizeKB} KB ${parseFloat(g.sizeKB) <= 80 ? '✅' : '⚠️'}`;
  lbDownload.href     = g.url;
  lbDownload.download = g.name;
  const m = g.name.match(/(\d+)x(\d+)/i);
  lbDims.textContent  = m ? `${m[1]} × ${m[2]} px` : 'Animated GIF';
  lightbox.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeLightbox() {
  lightbox.classList.add('hidden');
  document.body.style.overflow = '';
  lbImg.src = '';
}

lbClose.addEventListener('click', closeLightbox);
lbBackdrop.addEventListener('click', closeLightbox);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeLightbox(); });

// ── Init ──────────────────────────────────────────────────────────────────────
enableSettings(false);
setStatus('', 'Ready — upload a ZIP to begin');
