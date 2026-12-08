---
name: music-marble-video
description: >-
  Generate vertical 9:16 musical bouncing-marble ("音乐解压弹珠") videos synced to an MP3 audio file
  and a numbered musical notation (简谱) score JSON, featuring parabolic beat-synced bounces, rainbow
  slides, roller-coaster tracks, section-themed pads (drums, sunflowers, leaves, fireflies, blocks),
  die-cut edge stickers, and synced Chinese lyrics.
---

# Music Marble Video Skill

This skill renders vertical 9:16 (1080×1920) rhythm-synced marble-run videos ("音乐解压视频") using **zero external npm dependencies** (only Node.js, Google Chrome/Chromium, and FFmpeg).

## Required & Optional Inputs

- **For an existing song** (e.g. `daoxiang.json`): Only an optional `--audio <file.mp3>` is needed (if omitted, preview audio is synthesized from the 简谱).
- **For a new song**: Ask the user for the **numbered musical notation (简谱) and lyrics** (image or text) to create a new `scripts/songs/<name>.json`, plus an optional **MP3 audio file**. Lyrics are read from the song JSON and are **not** auto-transcribed from an MP3 alone.

## Quick Start

### 1. Render with an MP3 audio file (recommended)

```bash
node .agents/skills/music-marble-video/scripts/render.mjs \
  --song .agents/skills/music-marble-video/scripts/songs/daoxiang.json \
  --audio /path/to/daoxiang.mp3 \
  --out daoxiang.mp4 \
  --fps 30
```

> **Tip (`--offset`)**: If the MP3 has intro silence or ambient sound (e.g., crickets/guitar intro) before beat 0 of the 简谱, pass `--offset <seconds>` (e.g. `--offset 2.4`) to align beat 0 with the exact start of the music in the MP3.

### 2. Render without an MP3 (auto-synthesized preview audio)

If `--audio` is omitted, the renderer automatically synthesizes a warm plucked-guitar WAV from the song's 简谱 notes:

```bash
node .agents/skills/music-marble-video/scripts/render.mjs \
  --song .agents/skills/music-marble-video/scripts/songs/daoxiang.json \
  --out daoxiang_demo.mp4 \
  --duration 30
```

## CLI Options

| Flag | Default | Description |
| :--- | :--- | :--- |
| `--song <path>` | `scripts/songs/daoxiang.json` | Path to the song JSON config |
| `--audio <path>` | *(none — auto-synthesized)* | Input `.mp3`, `.wav`, or `.m4a` audio file |
| `--out <path>` | `daoxiang_marble.mp4` | Output `.mp4` video path |
| `--fps <num>` | `30` | Frame rate (`30` or `60`) |
| `--width <num>` | `1080` | Video width in pixels |
| `--height <num>` | `1920` | Video height in pixels |
| `--offset <sec>` | `song.audioOffsetSec` | Shift beat 0 in seconds to align with MP3 |
| `--duration <sec>` | *(full song)* | Optional max duration in seconds (fast preview) |
| `--chrome <path>` | *(auto-detected)* | Custom Chrome/Chromium binary path |

## Creating a New Song from 简谱

Create a JSON file (e.g. `scripts/songs/<name>.json`) with:

- `title`, `artist`, `bpm`, `key`, `audioOffsetSec`
- `sections`: Array of visual themes per beat range:
  - `startBeat`, `endBeat`, `bgColor` (hex, smoothly crossfades between sections)
  - `padStyle`: `"drum"` | `"leaf"` | `"sunflower"` | `"firefly"` | `"plane"`
  - `stickers`: Array of edge sticker names (`"guitar"`, `"cassette"`, `"headphones"`, `"coffee"`, `"vinyl"`, `"note"`, `"polaroid"`, `"radio"`, `"leaf"`, `"bicycle"`, `"camera"`, `"rice"`, `"sunflower"`, `"house"`, `"kite"`, `"rainbow"`, `"firefly"`, `"star"`, `"plane"`)
- `lyrics`: Array of `{ "startBeat": number, "endBeat": number, "text": string }`
- `notes`: Array of `[beat, degree, durationBeats, special?]`
  - `degree`: 简谱 scale degree (`"1"`..`"7"`, suffix `"+"` for high octave, `"-"` for low octave)
  - `special` (optional): `"rainbow"` (rainbow slide) or `"track"` (roller-coaster track) for held notes or transitions.
