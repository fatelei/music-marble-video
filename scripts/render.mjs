#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { synthesizeSongWav } from './synth.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const args = {
    song: path.join(__dirname, 'songs', 'daoxiang.json'),
    audio: null,
    out: 'daoxiang_marble.mp4',
    fps: 30,
    width: 1080,
    height: 1920,
    offset: null,
    duration: null,
    chrome: null,
  };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === '--song' && v) { args.song = v; i++; }
    else if (k === '--audio' && v) { args.audio = v; i++; }
    else if (k === '--out' && v) { args.out = v; i++; }
    else if (k === '--fps' && v) { args.fps = Number(v); i++; }
    else if (k === '--width' && v) { args.width = Number(v); i++; }
    else if (k === '--height' && v) { args.height = Number(v); i++; }
    else if (k === '--offset' && v) { args.offset = Number(v); i++; }
    else if (k === '--duration' && v) { args.duration = Number(v); i++; }
    else if (k === '--chrome' && v) { args.chrome = v; i++; }
  }
  return args;
}

function findChrome(customPath) {
  if (customPath && fs.existsSync(customPath)) return customPath;
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Could not find Chrome/Chromium. Pass --chrome <path>.');
}

function getAudioDurationSec(audioPath) {
  return new Promise((resolve) => {
    const proc = spawn('ffprobe', [
      '-v', 'error',
      '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1',
      audioPath
    ]);
    let out = '';
    proc.stdout.on('data', (d) => (out += d.toString()));
    proc.on('close', () => {
      const val = parseFloat(out.trim());
      resolve(Number.isFinite(val) ? val : null);
    });
  });
}

function launchChrome(chromePath, width, height) {
  return new Promise((resolve, reject) => {
    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'marble-chrome-'));
    const proc = spawn(chromePath, [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      `--window-size=${width},${height}`,
      'about:blank'
    ], { stdio: ['ignore', 'pipe', 'pipe'] });

    let stderr = '';
    const onData = (chunk) => {
      stderr += chunk.toString();
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        proc.stderr.off('data', onData);
        resolve({ proc, wsUrl: m[1], userDataDir });
      }
    };
    proc.stderr.on('data', onData);
    proc.on('error', reject);
    proc.on('exit', (code) => {
      if (!stderr.includes('DevTools listening on')) {
        reject(new Error(`Chrome exited early (${code}): ${stderr}`));
      }
    });
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve);
      this.ws.addEventListener('error', reject);
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }

  async send(method, params = {}, sessionId = undefined) {
    await this.ready;
    const id = ++this.id;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }

  close() {
    try { this.ws.close(); } catch {}
  }
}

async function main() {
  const args = parseArgs(process.argv);
  const song = JSON.parse(fs.readFileSync(args.song, 'utf8'));
  if (args.offset !== null) song.audioOffsetSec = args.offset;

  const secPerBeat = 60 / (song.bpm || 82);
  const lastNote = song.notes[song.notes.length - 1];
  const scoreDur = lastNote ? (song.audioOffsetSec || 0) + (lastNote[0] + (lastNote[2] || 1)) * secPerBeat + 2.0 : 15;

  let audioPath = args.audio ? path.resolve(args.audio) : null;
  let tempWav = null;
  let totalSec = args.duration ?? scoreDur;

  if (audioPath) {
    if (!fs.existsSync(audioPath)) throw new Error(`Audio file not found: ${audioPath}`);
    const mp3Dur = await getAudioDurationSec(audioPath);
    if (args.duration === null && mp3Dur) {
      totalSec = Math.min(scoreDur, mp3Dur);
    }
  } else {
    tempWav = path.join(os.tmpdir(), `marble-synth-${Date.now()}.wav`);
    console.log(`No --audio provided; synthesizing preview audio from 简谱 (${totalSec.toFixed(1)}s)...`);
    synthesizeSongWav(song, tempWav, totalSec);
    audioPath = tempWav;
  }

  const totalFrames = Math.ceil(totalSec * args.fps);
  console.log(`Rendering "${song.title}" (${args.width}x${args.height} @ ${args.fps}fps, ${totalFrames} frames / ${totalSec.toFixed(2)}s)...`);

  const chromePath = findChrome(args.chrome);
  const { proc: chromeProc, wsUrl, userDataDir } = await launchChrome(chromePath, args.width, args.height);
  const cdp = new CDPClient(wsUrl);

  const outPath = path.resolve(args.out);
  const ffmpeg = spawn('ffmpeg', [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-r', String(args.fps),
    '-i', 'pipe:0',
    '-i', audioPath,
    '-t', String(totalSec),
    '-c:v', 'libx264',
    '-preset', 'fast',
    '-crf', '20',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-shortest',
    '-movflags', '+faststart',
    outPath
  ], { stdio: ['pipe', 'ignore', 'pipe'] });

  let ffmpegErr = '';
  ffmpeg.stderr.on('data', (d) => (ffmpegErr += d.toString()));

  try {
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    await cdp.send('Page.enable', {}, sessionId);
    await cdp.send('Runtime.enable', {}, sessionId);

    const templateUrl = 'file://' + path.join(__dirname, 'template.html');
    await cdp.send('Page.navigate', { url: templateUrl }, sessionId);
    await new Promise((r) => setTimeout(r, 400));

    // Initialize song
    await cdp.send('Runtime.evaluate', {
      expression: `window.initSong(${JSON.stringify(song)}, ${args.width}, ${args.height}); true;`
    }, sessionId);

    const startTime = Date.now();
    for (let f = 0; f < totalFrames; f++) {
      const t = f / args.fps;
      const res = await cdp.send('Runtime.evaluate', {
        expression: `window.renderFrame(${t}); document.getElementById('c').toDataURL('image/jpeg', 0.92);`,
        returnByValue: true
      }, sessionId);

      const dataUrl = res?.result?.value;
      if (!dataUrl) throw new Error(`Frame ${f} returned empty dataUrl`);
      const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
      const buf = Buffer.from(b64, 'base64');

      if (!ffmpeg.stdin.write(buf)) {
        await new Promise((r) => ffmpeg.stdin.once('drain', r));
      }

      if ((f + 1) % (args.fps * 5) === 0 || f === totalFrames - 1) {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
        const pct = (((f + 1) / totalFrames) * 100).toFixed(0);
        process.stdout.write(`\rProgress: ${pct}% (${f + 1}/${totalFrames} frames, ${elapsed}s)`);
      }
    }
    process.stdout.write('\n');
    ffmpeg.stdin.end();

    await new Promise((resolve, reject) => {
      ffmpeg.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`ffmpeg exited with code ${code}:\n${ffmpegErr.slice(-800)}`));
      });
    });

    console.log(`Done! Saved video to: ${outPath}`);
  } finally {
    cdp.close();
    chromeProc.kill('SIGKILL');
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
    if (tempWav && fs.existsSync(tempWav)) fs.unlinkSync(tempWav);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
