# GoStudio Creative AI — 3–5 Minute Demo Script

**Total Runtime Target:** ~4 minutes (`0:00 – 4:10`)
**Prerequisite:** Local server running (`npm run dev`), Ollama running locally for zero-cost demo (`qwen2.5:3b` / `qwen3:4b`).

---

## Minute-by-Minute Walkthrough

### 0:00 – 0:40 | Problem & Creative Home Tour
- Open `http://localhost:3000` (Dark theme).
- Point out the minimal studio shell: 64px left icon rail, Project Switcher in top bar, clean Home canvas (*"Direct your next frame."*), and 3 studio entry cards.
- Briefly cycle through the 4 themes (`Midnight Dark`, `Premium Light`, `Aurora`, `Cyber Neon`) and open the Command Palette (`Ctrl+K`).

### 0:40 – 1:45 | Conversational AI Agent (Local / Free Mode + Provider-Specific Model Selection)
- Show the Provider Mode toggle (`Local / Free` vs `fal Agent`) and how the model selector dynamically adapts between local Ollama models (`qwen2.5:3b`, `qwen3:4b`) and cloud fal models (`fal-agent/auto`, `FLUX`, `Kling`, `Veo`).
- Submit a real creative brief on Home or in Chat (e.g., *"Plan a 3-shot minimalist editorial shoot for ceramic coffee vessels"*).
- Show streaming borderless Markdown output, expandable `Steps (1)` trace, and automatic conversation title generation in the History drawer.
- Demonstrate attaching an image or pasting an `https://` reference URL (and show SSRF blocking on `http://127.0.0.1:...`).

### 1:45 – 2:55 | Image Studio & Video Studio
- Open **Image Studio**: drop a sample PNG/JPEG onto the checkerboard canvas, use Zoom/Pan/Fit, adjust `Brightness` / `Contrast` / `Warm Sepia` / `Grayscale` sliders live at INR 0, and export the processed PNG. Show the split Before/After comparison tool.
- Open **Video Studio**: load a local MP4/WebM clip, adjust playback speed (`0.5x – 2x`), capture a frame directly to PNG, and show the collapsible AI video workflow config.

### 2:55 – 3:45 | Saved Skills, Media Library, Guardrails & fal Auth Status
- Show **Media Library** (Grid/List toggle, project filter, favorites) and **Saved Skills** (1-click reusable creative recipes).
- Open **Settings**: demonstrate the **6-state Authentication & Provider Status** panel (`Local Ready` + `FAL_KEY` verification via `Verify FAL_KEY (INR 0)`), explain the `AGENT` preset finding honestly, and show the **Cost Safeguards** (`maxSessionSpendUsd`, `approvalThresholdUsd`, `GOSTUDIO_DISABLE_PAID_GENERATION`).

### 3:45 – 4:10 | Wrap-Up & Version 2 Vision
- Summarize Version 1 (shipped end-to-end) vs Version 2 (user login & cloud sync, server-side multi-track FFmpeg export, team quotas, custom brand LoRAs).
