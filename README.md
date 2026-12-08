# Music Marble Video (`music-marble-video`)

Generate vertical 9:16 (1080×1920) rhythm-synced bouncing-marble ("音乐解压弹珠") videos from an MP3 audio file and a numbered musical notation (简谱) score JSON — with **zero external npm dependencies** (powered by Node.js, HTML5 Canvas 2D, headless Chrome/Chromium, and FFmpeg).

Packaged as a reusable Antigravity Skill.

## How to Trigger & Use with an AI Agent

Install or place this folder under `.agents/skills/music-marble-video/` (or `~/.gemini/config/skills/music-marble-video/`), then trigger it in chat by mentioning **`music-marble-video`** or asking for a musical bouncing-marble ("音乐解压弹珠") video.

### What to Provide

| Input | Required? | Purpose |
| :--- | :--- | :--- |
| **Numbered notation (简谱) & Lyrics** (image or text) | **Required for new songs** | Used to generate the beat-synced note path and top-centered synced lyrics (`songs/<name>.json`). *(Already included for Jay Chou's 稻香.)* |
| **MP3 Audio** (`.mp3` / `.wav` / `.m4a`) | **Optional** | Muxed as the video's soundtrack. If omitted, the skill automatically synthesizes a warm plucked-guitar track from the 简谱. |

> **Note:** Lyrics are **not** automatically transcribed from an MP3 file alone — provide the 简谱/lyrics (or ask the agent to look them up) when creating a video for a new song.

### Example Prompts

- *"Use `music-marble-video` to render 稻香 with `/path/to/daoxiang.mp3`."*
- *"Use `music-marble-video` to make a bouncing-marble video for this new song — here is the 简谱 image, lyrics, and `/path/to/song.mp3`."*
- *"用 `music-marble-video` 根据我发的简谱图片生成一个 1080p 音乐弹珠视频（没有 MP3，直接用简谱合成音频）。"*

## Features

- **Beat-Synced Parabolic Physics**: Exact parabolic bounce trajectories between consecutive notes, plus smooth cubic-Bezier **rainbow slides** and **roller-coaster tracks** for sustained notes and transitions.
- **Section-Themed Visuals**: Smooth background color crossfades and themed bouncy pads (`drum`, `leaf`, `sunflower`, `firefly`, `plane`) with squash-and-stretch animations, impact ripples, and sparkle bursts.
- **Die-Cut Edge Stickers & Synced Lyrics**: Floating cartoon stickers along the margins with white die-cut borders and soft drop shadows, plus top-centered Chinese lyrics with smooth fade transitions.
- **MP3 Input or Auto-Synthesized Audio**: Pass any `.mp3` / `.wav` / `.m4a` via `--audio` (with optional `--offset` to align beat 0), or omit `--audio` to automatically synthesize a warm plucked-guitar preview track directly from the 简谱 score.
- **Included Song**: Jay Chou — *稻香 (Rice Field)* (`scripts/songs/daoxiang.json`).

## Prerequisites

- **Node.js** (v22+ with built-in `WebSocket`)
- **Google Chrome** or **Chromium**
- **FFmpeg** (with `ffprobe`)

## Quick Start

### Render with an MP3 file

```bash
node scripts/render.mjs \
  --song scripts/songs/daoxiang.json \
  --audio /path/to/daoxiang.mp3 \
  --out daoxiang_1080p.mp4 \
  --fps 30
```

> If your MP3 has intro silence or ambient sound before beat 0, pass `--offset <seconds>` (e.g. `--offset 2.5`) to align the marble bounces with the music.

### Render directly from 简谱 (auto-synthesized audio)

```bash
node scripts/render.mjs \
  --song scripts/songs/daoxiang.json \
  --out daoxiang_full.mp4 \
  --fps 30
```

## CLI Options

| Flag | Default | Description |
| :--- | :--- | :--- |
| `--song <path>` | `scripts/songs/daoxiang.json` | Path to the song JSON config |
| `--audio <path>` | *(auto-synthesized)* | Input `.mp3`, `.wav`, or `.m4a` file |
| `--out <path>` | `daoxiang_marble.mp4` | Output `.mp4` video path |
| `--fps <num>` | `30` | Frame rate (`30` or `60`) |
| `--width <num>` | `1080` | Video width in pixels |
| `--height <num>` | `1920` | Video height in pixels |
| `--offset <sec>` | `song.audioOffsetSec` | Shift beat 0 in seconds to align with MP3 |
| `--duration <sec>` | *(full song)* | Optional max duration in seconds for quick previews |
| `--chrome <path>` | *(auto-detected)* | Custom Chrome/Chromium binary path |

## Project Structure

```text
.
├── README.md
├── SKILL.md                 # Antigravity skill definition
└── scripts/
    ├── render.mjs           # Headless Chrome + FFmpeg CLI renderer
    ├── template.html        # HTML5 Canvas 2D marble-run engine
    ├── synth.mjs            # Zero-dependency 简谱 WAV synthesizer
    └── songs/
        └── daoxiang.json    # Jay Chou - 稻香 (BPM 82, Key A)
```

## License

MIT
