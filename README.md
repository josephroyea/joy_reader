# PDF Read Aloud & Study Assistant

A browser-first PDF reading workspace built with Next.js 14, TypeScript, Tailwind CSS, PDF.js and the Web Speech API. Upload a PDF, follow its extracted text while listening, and create study summaries and question sets.

## Features

- Drag-and-drop and file-picker PDF upload with validation and progress feedback.
- PDF.js text extraction, page count, sentence segmentation, page navigation and readable reader view.
- SpeechSynthesis playback: play, pause, resume, stop, restart, previous/next sentence, volume, speed presets and voice selection.
- Sentence-level active highlighting and automatic scroll-follow in Reader view.
- Full-text page search, bookmarks, per-page notes, dark/light theme and keyboard shortcuts.
- AI summary and Q&A through a secure Next.js API route when `OPENAI_API_KEY` is configured.
- Offline heuristic summary and Q&A fallback when AI is not configured or unavailable.
- Markdown downloads and local browser persistence for playback preferences and recent file names.
- Uploaded PDF bytes are processed in the browser and are not sent to the application server. When AI is used, extracted text (not the PDF file) is sent to the API route and onward to the model provider.

## Technology

- Next.js 14 App Router and React 18
- TypeScript and Tailwind CSS
- PDF.js (`pdfjs-dist`)
- Browser Web Speech API (`SpeechSynthesis`)
- Zustand for shared application state
- OpenAI Chat Completions API via `/api/ai`

## Local setup

Requirements: Node.js 18.17+ (Node 20 LTS recommended) and npm.

```bash
unzip pdf-read-aloud-study-assistant.zip
cd pdf-read-aloud-study-assistant
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). AI is optional; without an API key the app uses clearly identified offline heuristic generation. For a production build:

```bash
npm run build
npm start
```

## GitHub upload

1. Create a new empty repository on GitHub (do not initialize it with a README if you already have this project).
2. In the project directory, run:

```bash
git init
git add .
git commit -m "Initial PDF study assistant"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

3. Confirm `.env.local` is not staged. `.gitignore` excludes `.env`, `.env.local`, and related secret files. Never commit API keys or PDFs.

## Deploy to Vercel

1. Sign in to [Vercel](https://vercel.com) and choose **Add New → Project**.
2. Import the GitHub repository.
3. Keep the detected framework as **Next.js**. The default build command (`next build`) and output settings are correct.
4. Open **Project Settings → Environment Variables**.
5. Add `OPENAI_API_KEY` with your secret key and optionally `OPENAI_MODEL` (default: `gpt-4o-mini`). Select the environments where each variable should apply.
6. Deploy. Redeploy after changing environment variables.

No custom server, database, storage bucket, or `vercel.json` is required.

## Environment variables

Copy `.env.example` to `.env.local` for local development:

| Variable | Required | Description |
|---|---|---|
| `OPENAI_API_KEY` | No | Server-only API key used by `/api/ai`. Leave unset to use offline fallback. |
| `OPENAI_MODEL` | No | Chat Completions model name. Defaults to `gpt-4o-mini`. |

The key is read only in the server route. Do not prefix it with `NEXT_PUBLIC_`. Never commit `.env.local`.

## Browser support and troubleshooting

- Current Chrome and Edge generally provide the most consistent SpeechSynthesis voice inventory and boundary events.
- Safari supports speech synthesis, but available voices and word-boundary events vary by OS version.
- Firefox support and voice availability depend on the platform speech engine. If speech is unavailable, the UI displays a warning when playback is requested.
- The app highlights the active sentence and, when the browser emits speech boundary events, the active word in Reader view. Word-level events vary by browser and voice. PDF view renders actual PDF.js pages to canvas; exact word highlighting over arbitrary PDF page layouts is not overlaid on the canvas.
- **Scanned/image-only PDFs:** PDF.js cannot extract text from page images. OCR is not bundled; use an OCR process first. The app displays a clear notice when no selectable text is found.
- **Password-protected or damaged files:** remove the password or re-export the PDF, then upload again.
- **Large files:** browser memory and processing time depend on device capacity. Files over 100 MB are rejected with a helpful message.
- **No voices listed:** wait briefly, reload the page, and check that the operating system has speech voices installed.
- **AI fallback:** if no key is configured, the API route returns a fallback signal and local text-ranking heuristics generate a summary or Q&A. Offline output is not equivalent to an LLM-generated analysis.
- **AI errors:** check the key, account billing, model access, Vercel function logs and rate limits. The route sends at most 90,000 characters per request; very long PDFs are truncated rather than chunked in this starter release.
- **PDF worker:** PDF.js worker is loaded from cdnjs at runtime. If a restrictive network blocks that CDN, allow the CDN or update `lib/pdf.ts` to serve a matching worker from your deployment.

## Privacy and security

PDF bytes are read in the browser and are not uploaded to this app's server or stored permanently. Browser preferences and recent document names are stored locally. The AI feature sends extracted document text to the server API route and then to the configured model provider. Do not use AI on sensitive documents unless your organization permits that processing. Add authentication, quotas and abuse protection before exposing an AI-enabled endpoint to an unrestricted public audience.

## Current implementation scope

This repository is a functional production-oriented starter, not a compliance-certified document platform. It includes sentence-level follow-along and browser-dependent speech word-boundary hooks. It does not include a precisely aligned PDF.js text overlay, OCR, robust PDF text selection mapping, IndexedDB document history, CSV export, or multi-chunk AI orchestration. Those are deliberate extension points; see the troubleshooting and privacy notes above.
