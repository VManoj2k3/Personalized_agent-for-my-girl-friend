# Varsha's Studio

A personal AI app (installable on iPhone as a web app) built for Varsha: Instagram story/post styling, a flirty assistant in chat, calendar, expenses, wardrobe, health, and content ideas.

The code lives in [`app/`](app/) (Next.js + SQLite + Claude API).

## Features: status

| # | Feature | Status |
|---|---|---|
| 1 | Raw photo → Pinterest-style story (9:16), save/share, post to IG with her confirmation | ✅ Works (AI picks look/text/caption; rendering runs on her phone) |
| 1b | Evening reminder if no story posted today | ✅ Push notification + IG check. Needs VAPID keys + a daily cron hit |
| 1c | Read her IG follower/post counts | ✅ Needs Instagram API setup (below) |
| 2 | Feed posts in her inspiration's style (4:5) + caption, hashtags, music | ✅ Style notes in `app/src/lib/profile.ts` must be filled in from the reference profile |
| 3 | Chat: send photos, ask for edits, ask anything, flirty persona | ✅ Edits = choosing a look from the presets (not generative editing yet) |
| 4 | Timetable: tell the chat or edit by hand | ✅ |
| 5 | Story ideas today, post plan this week, reel ideas | ✅ No live trend data yet (see roadmap) |
| 6 | Expenses: tell the chat "spent €12 on lunch" | ✅ |
| 7 | Wardrobe: upload clothes, AI tags them, outfit suggestions from calendar + mood | ✅ |
| 7b | Virtual try-on preview ("how I'd look") | ❌ Not built: needs an image-generation model (not Claude) |
| 8 | Health: steps from iPhone, suggestions | ✅ Steps come in through an iOS Shortcut (a web app can't read Apple Health) |
| — | Weekend plan from mood | ✅ Through chat |

## Run locally

```bash
cd app
cp .env.example .env.local   # fill in ANTHROPIC_API_KEY and APP_PASSWORD at minimum
npm install
npm run dev
```

Open http://localhost:3000. On iPhone: open the deployed URL in Safari → Share → **Add to Home Screen** (push notifications only work from the home-screen app, iOS 16.4+).

## Deploy

It needs a server with a persistent disk (SQLite + uploaded photos in `app/data/`), so **not** Vercel serverless. Options: a small VPS (Hetzner, about €4/month, in Germany), Railway or Fly.io with a volume. Set the env vars from `.env.example`. Then point a free cron (e.g. cron-job.org) at
`https://YOUR-APP/api/cron/reminder?key=CRON_SECRET` daily at 19:00 Europe/Berlin.

## Instagram setup (needed for auto-posting + stats)

1. Switch her account to **Professional → Creator** (free, in the Instagram app).
2. Create a Meta developer app → add the **Instagram** product → "API setup with Instagram login".
3. Add her account as an Instagram tester, generate a long-lived token with `instagram_business_basic` and `instagram_business_content_publish`.
4. Set `IG_USER_ID`, `IG_ACCESS_TOKEN`, `PUBLIC_BASE_URL`. Long-lived tokens expire after 60 days; refresh them.

Limits: the API can publish image stories but **cannot add stickers, music, or links** to them. It cannot read another creator's stats with this login type.
