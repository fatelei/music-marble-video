import fs from 'node:fs';

// Major scale semitone offsets for 1..7
const SCALE_SEMITONES = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 };
const KEY_ROOT_MIDI = {
  C: 60, 'C#': 61, Db: 61, D: 62, 'D#': 63, Eb: 63, E: 64,
  F: 65, 'F#': 66, Gb: 66, G: 67, 'G#': 68, Ab: 68, A: 69,
  'A#': 70, Bb: 70, B: 71
};

function degreeToFreq(degStr, keyName = 'A') {
  const s = String(degStr || '1');
  const num = parseInt(s[0], 10);
  if (!num || !SCALE_SEMITONES.hasOwnProperty(num)) return 0;
  let semi = SCALE_SEMITONES[num];
  for (const ch of s.slice(1)) {
    if (ch === '+') semi += 12;
    else if (ch === '-') semi -= 12;
    else if (ch === '#') semi += 1;
    else if (ch === 'b') semi -= 1;
  }
  const rootMidi = (KEY_ROOT_MIDI[keyName] ?? 69) - 12; // A3 = 57 for warm guitar range
  const midi = rootMidi + semi;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function synthesizeSongWav(song, outPath, durationSecOverride = null) {
  const sr = 44100;
  const secPerBeat = 60 / (song.bpm || 82);
  const offset = song.audioOffsetSec || 0;
  const notes = song.notes || [];
  const lastNote = notes[notes.length - 1];
  const autoDur = lastNote ? offset + (lastNote[0] + (lastNote[2] || 1)) * secPerBeat + 2.0 : 10;
  const totalSec = durationSecOverride ?? autoDur;
  const totalSamples = Math.ceil(totalSec * sr);
  const buf = new Float32Array(totalSamples);

  // Warm plucked acoustic-guitar / music-box timbre with harmonics
  for (const [beat, deg, durBeats] of notes) {
    const freq = degreeToFreq(deg, song.key || 'A');
    if (freq <= 0) continue;
    const startSec = offset + beat * secPerBeat;
    const noteDur = Math.max(0.18, (durBeats || 0.5) * secPerBeat + 0.35);
    const startIdx = Math.floor(startSec * sr);
    const len = Math.min(totalSamples - startIdx, Math.floor(noteDur * sr));
    if (startIdx < 0 || len <= 0) continue;

    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const attack = Math.min(1, t / 0.008);
      const decay = Math.exp(-t * 3.8);
      const env = attack * decay * 0.28;
      const w = 2 * Math.PI * freq * t;
      const sample =
        Math.sin(w) * 0.65 +
        Math.sin(w * 2) * 0.25 * Math.exp(-t * 2.5) +
        Math.sin(w * 3) * 0.10 * Math.exp(-t * 5.0);
      buf[startIdx + i] += sample * env;
    }
  }

  // Soft-clip & convert to 16-bit PCM WAV
  const headerSize = 44;
  const dataSize = totalSamples * 2;
  const wav = Buffer.alloc(headerSize + dataSize);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + dataSize, 4);
  wav.write('WAVE', 8);
  wav.write('fmt ', 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20); // PCM
  wav.writeUInt16LE(1, 22); // Mono
  wav.writeUInt32LE(sr, 24);
  wav.writeUInt32LE(sr * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < totalSamples; i++) {
    const clamped = Math.tanh(buf[i]);
    wav.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(clamped * 32767))), headerSize + i * 2);
  }

  fs.writeFileSync(outPath, wav);
  return totalSec;
}
