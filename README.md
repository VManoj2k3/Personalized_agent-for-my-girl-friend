# Varsha's Studio

A personal AI app (installable on iPhone as a home-screen app) built for Varsha: Instagram stories and posts in her inspiration's style, a flirty assistant, timetable, expenses with budgets, wardrobe with try-on, gym and skincare log, memory jar, and reminders.

Code: [`app/`](app/) (Next.js + SQLite + Claude API, optional Gemini for image generation) and [`android-app/`](android-app/) (native Android shell that can scan her gallery directly; see its README to build the APK).

## Features

| Area | What it does | Needs |
|---|---|---|
| Style reference | Upload 10–20 screenshots of @bhavanachowdaryy's posts/stories → AI writes a style guide + creates ★ colour filters that copy her grading | Anthropic key |
| Photo dump → posts | Select up to 30 photos, share them from Android Gallery, or (Android app) scan the last N days automatically → curated posts, carousels, stories with captions | Anthropic key |
| Story & Post Studio | Raw photo → 9:16 story or 4:5 post, AI picks look/text/caption/hashtags/music; save, share, or post to IG after she confirms | Anthropic key (IG optional) |
| Chat | Send photos, ask for edits, ask anything; saves events, expenses, budgets, workouts, skincare, memories, next date | Anthropic key; Gemini for real photo edits |
| Ideas | Stories today, posts this week, reels, using a live web search for what's trending | Anthropic key |
| Grid preview + best time to post | Plan how new posts sit on her profile; engagement by day/hour from her own posts | IG connection for live grid/insights |
| Timetable | Classes, exams, deadlines, gym, dates; edit by hand or via chat | – |
| Expenses + budgets | "spent €12 on lunch" in chat; monthly budgets with 80% alerts | – |
| Wardrobe | Upload clothes (auto-tagged), outfit ideas from calendar + mood, **Preview on me** try-on | Gemini key for try-on |
| Gym & Glow | McFit tracker (goal 3/week), Dr. Pen log with next-session reminder | – |
| Memory jar | Your photos together; one shows on her home screen each day | – |
| Next date countdown, birthday mode | Home screen | – |
| Reminders (push) | 19:00 story nudge; 08:30 deadlines, skincare due, budget alerts, date tomorrow | VAPID keys + free cron |

## Keys

- **Anthropic (`ANTHROPIC_API_KEY`)**: all the thinking, text and vision. It **cannot create images**.
- **Google Gemini (`GEMINI_API_KEY`)**: only for try-on and real photo edits (remove people, change background). Get one at https://aistudio.google.com/apikey. Google's free-tier limits for image models change often; expect small per-image costs.
- Put keys only in `app/.env.local` on the server. Never commit them or paste them in chats.

## Run locally

```bash
cd app
cp .env.example .env.local   # fill ANTHROPIC_API_KEY and APP_PASSWORD at minimum
npm install
npm run dev
```

## Free hosting: Oracle Cloud Always Free

The app needs an always-on server with a disk (photos + database), so free "serverless" hosts (Vercel, Render free) don't fit. Oracle's Always Free ARM VM costs €0 (needs a card for sign-up; pick Frankfurt region).

1. Create an Oracle Cloud account → Compute → Create instance → Ampere (ARM) shape, Ubuntu, "Always Free eligible". Open ports 80 and 443 in the VCN security list.
2. Get a free domain at https://www.duckdns.org (e.g. `varsha.duckdns.org`) pointing to the VM's public IP.
3. On the VM:
   ```bash
   sudo apt update && sudo apt install -y docker.io docker-compose-v2 git
   git clone <this repo> && cd <repo>/app
   cp .env.example .env.local && nano .env.local
   sudo DOMAIN=varsha.duckdns.org docker compose up -d --build
   ```
   Caddy gets the HTTPS certificate automatically.
4. Reminders: at https://cron-job.org (free) add two jobs (Europe/Berlin):
   - 08:30 `https://varsha.duckdns.org/api/cron/reminder?key=CRON_SECRET&job=morning`
   - 19:00 `https://varsha.duckdns.org/api/cron/reminder?key=CRON_SECRET&job=evening`
5. Push keys: `npx web-push generate-vapid-keys` → put in `.env.local`, restart.
6. On her Android phone: Chrome → the URL → ⋮ → **Install app** → open it → Settings → Turn on notifications. Then install the Android app (android-app/README.md) for gallery scanning.
7. Backups: copy `app/data/` somewhere now and then (it holds every photo and record).

Oracle may reclaim Always Free VMs that sit idle for long; daily use plus the cron jobs keeps it active.

## Instagram setup (auto-posting stories + stats + grid)

1. Switch her account to **Professional → Creator** (free).
2. Meta developer app → add **Instagram** → "API setup with Instagram login"; add her as tester; generate a long-lived token with `instagram_business_basic` and `instagram_business_content_publish`.
3. Set `IG_USER_ID`, `IG_ACCESS_TOKEN`. Tokens expire after 60 days; refresh them.

Limits: API-posted stories are plain images (no music, stickers or links). It cannot read other creators' accounts with this login type.
