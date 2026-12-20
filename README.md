# Optic

Optic is a mobile-first object detection web app built with React, Vite, Tailwind CSS v4, Express, and the server-side Gemini API. Capture a photo from your camera, upload an image, or scan the built-in cafe scene to inspect interactive bounding boxes, categories, visual descriptions, and confidence scores—all with local scan history and customizable display settings.

---

## Features

- **Camera Viewfinder**
  - Preview the built-in sample cafe scene or toggle your live device camera (`getUserMedia`).
  - Upload photos from disk; images are automatically resized and compressed to JPEG (max 1280px) before upload for fast, reliable detection.
  - Quick access to **Settings** (top-left), **Upload photo** (top-right), **Scan History** (bottom-left inside frame), and **Live camera** toggle (bottom-right inside frame).
- **Detection Results**
  - Interactive colored bounding boxes (`blue`, `amber`, `emerald`, `violet`) overlaid on the analyzed image.
  - Tap any bounding box or object row to isolate and highlight it.
  - Displays each object's **label**, **category**, **brief visual description**, and **confidence percentage** (tabular numerals).
  - Real-time filtering via the **Minimum Confidence** threshold and display toggles from Settings.
  - Share results using the Web Share API with automatic clipboard fallback and confirmation toast.
  - Actionable error states with one-tap **Retry** for failed API requests.
- **Scan History (Local Browser Storage)**
  - Completed live and uploaded scans are saved automatically to `localStorage` (`optic-history`) with compressed JPEG thumbnails (up to 20 scans, oldest evicted automatically on storage quota limits).
  - Manually save the sample cafe scan from the Results screen if desired.
  - Reopen any saved scan with its full bounding boxes, categories, and descriptions, delete individual items, or clear all history with inline confirmation.
- **Settings**
  - **Appearance**: Light / Dark mode toggle persisted under `optic-theme` with flash-prevention on page load.
  - **Recognition**: Toggle **Bounding Box Labels**, toggle **Confidence Percentages**, and adjust the **Minimum Confidence** threshold (`0%–99%`) via an expandable slider (persisted under `optic-settings`).
  - **Storage**: View total saved scan count, jump straight to History, or clear locally stored scans.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4 (`@custom-variant dark`)
- **Backend**: Express 4 running in `server.ts` (serves Vite middleware in dev and `dist/` in production)
- **AI Detection**: `@google/genai` SDK via the Interactions API (`ai.interactions.create`, model `gemini-3.5-flash-lite`, structured JSON output)
- **Typography & Icons**: Red Hat Text, Instrument Sans, Source Code Pro, Material Symbols Outlined
- **Persistence**: Browser `localStorage` only (`optic-theme`, `optic-settings`, `optic-history`)

---

## Prerequisites

- **Node.js**: `v22+` (required for running `server.ts` directly in production via `node server.ts`)
- **Gemini API Key**: Required for live camera and uploaded photo detection via `POST /api/detect`. The built-in sample cafe scene works without an API key.

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env` (or configure secrets via **Settings > Secrets** in AI Studio):

```env
GEMINI_API_KEY="your_gemini_api_key_here"
APP_URL="http://localhost:3000"
```

The server loads `.env` and `.env.local` automatically via `dotenv`. The API key is used strictly server-side and is never sent to the browser.

### 3. Run in development

```bash
npm run dev
```

This runs `tsx server.ts` on port `3000` (or `process.env.PORT`) with Vite middleware mounted for client rendering.

### 4. Build and run for production

```bash
npm run build
NODE_ENV=production npm run start
```

### 5. Type-check / lint

```bash
npm run lint
```

---

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Express + Vite dev server via `tsx server.ts` on port 3000 |
| `npm run build` | Builds the production frontend bundle into `dist/` |
| `npm run start` | Runs the production Express server via `node server.ts` |
| `npm run lint` | Runs TypeScript type-checking (`tsc --noEmit`) |
| `npm run clean` | Removes `dist/` and `server.js` |

---

## API Reference

### `POST /api/detect`

Analyzes a base64-encoded image using Gemini server-side and returns up to 8 detected objects with normalized bounding boxes, confidence percentages, categories, and brief visual descriptions.

#### Request Body

`Content-Type: application/json` (max body size: `16mb`)

```json
{
  "imageBase64": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ...",
  "mimeType": "image/jpeg"
}
```

- `imageBase64` (`string`, required): Full data URL or raw base64 string for the image.
- `mimeType` (`string`, optional): Image MIME type (`image/jpeg`, `image/png`, `image/webp`, `image/gif`, `image/heic`, `image/heif`, `image/bmp`, `image/tiff`). Defaults to the data URL MIME type or `image/jpeg`.

#### Success Response (`200 OK`)

```json
{
  "objects": [
    {
      "id": "obj-0-laptop",
      "label": "Laptop",
      "confidence": 99.1,
      "category": "Electronics",
      "description": "Open silver laptop resting at the center of the cafe table.",
      "color": "blue",
      "box": {
        "left": 17,
        "top": 13,
        "width": 65,
        "height": 44
      }
    }
  ]
}
```

- `color` rotates across `blue`, `amber`, `emerald`, and `violet`.
- `box` values (`left`, `top`, `width`, `height`) are percentages from `0` to `100` clamped safely within the frame.
- `objects` are sorted by `confidence` descending and capped at 8 items.

#### Error Responses

All errors return JSON in the shape `{ "error": "Human-readable message" }`:

| Status | Cause |
| --- | --- |
| `400` | Missing/invalid image data, malformed JSON, or invalid API key (`API_KEY_INVALID`) |
| `403` | Permission denied by the Gemini API (`PERMISSION_DENIED`) |
| `413` | Uploaded payload exceeds `16mb` limit |
| `429` | Rate limit or quota exceeded (`RESOURCE_EXHAUSTED`) |
| `500` | Upstream detection failure or unreadable model response |
| `503` | `GEMINI_API_KEY` is not configured in the server environment |

The server caches successful results in memory by image SHA-256 hash (up to 32 entries) to save API quota on repeated scans, and performs a single retry (600ms delay) only on transient `5xx` errors (never auto-retrying `429` quota errors).

---

## Usage Guide

1. **Quick Preview (No API Key Needed)**: On the **Camera Viewfinder**, tap **Capture** while viewing the default cafe table scene to inspect the four sample detections (`Laptop`, `Espresso Cup`, `Succulent`, `Eyeglasses`).
2. **Upload a Photo**: Tap the **Upload** icon in the top-right header to choose an image file. Optic automatically resizes it, runs `POST /api/detect`, displays the bounding boxes and object details, and saves the result to **History**.
3. **Live Camera Capture**: Tap the **Video Camera** button in the bottom-right corner of the viewfinder to enable your camera, then tap **Capture** to snap a frame and analyze it.
4. **Inspect Objects**: On **Results**, tap any bounding box or row in **Detected Objects** to highlight it and dim the others. Tap again to restore all boxes.
5. **Customize Display**: Open **Settings** to toggle **Dark Mode**, hide/show **Bounding Box Labels** or **Confidence Percentages**, or tap **Minimum Confidence** to adjust the filtering slider (`0%–99%`).
6. **Revisit or Manage Scans**: Tap the **History** button in the bottom-left corner of the viewfinder (or **Saved Scans** in Settings) to reopen past detections, remove individual entries, or clear all locally stored scans.
7. **Share Results**: Tap **Share Result** on the Results screen to share or copy a formatted summary including object names, categories, confidence scores, and descriptions.

---

## Browser Storage Keys

| Key | Purpose |
| --- | --- |
| `optic-theme` | Stores `'dark'` or `'light'` theme preference |
| `optic-settings` | JSON object with `showBoxLabels`, `showConfidence`, and `minConfidence` |
| `optic-history` | Array of up to 20 saved `SavedScan` entries with compressed JPEG thumbnails |

---

## Project Structure

```text
├── .env.example                 # Environment variable template
├── index.html                   # HTML entry point, fonts, and theme bootstrap script
├── metadata.json                # App name, description, and camera permission metadata
├── package.json                 # Scripts and dependencies
├── server.ts                    # Express server + POST /api/detect Gemini endpoint
├── tsconfig.json                # TypeScript configuration
├── vite.config.ts               # Vite configuration
└── src/
    ├── App.tsx                  # Screen navigation, persisted state, and scan workflows
    ├── index.css                # Tailwind v4 setup and Optic design tokens
    ├── main.tsx                 # React root mount
    ├── types.ts                 # Shared TypeScript interfaces, defaults, and sample data
    ├── utils/
    │   └── historyStorage.ts    # localStorage scan history and thumbnail compression
    └── components/
        ├── CameraViewfinder.tsx # Viewfinder, live camera, upload resize, quick nav
        ├── DetectionResults.tsx # Bounding boxes, category/description list, save, share
        ├── HistoryScreen.tsx    # Saved scans list, reopen, delete, clear all
        └── SettingsScreen.tsx   # Theme, recognition toggles, threshold slider, storage
```
