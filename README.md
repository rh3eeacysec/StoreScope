# StoreScope

AI decisions for small businesses. Upload a sales CSV and StoreScope checks the data, **calculates every figure in code**, and turns the results into a to-do board. AI only explains verified numbers.

All sample data in `data/` is made up.

**Live site:** https://sstorescope.netlify.app

## Architecture

![StoreScope architecture](StoreScope%20Architecture.png)

Sales files and khata stay on the owner's device. Netlify hosts the site and two small functions (`chat.js` for AI, `market.js` for weather and news). Supabase holds only sign-in, shop profile and team. Gemini and Groq (both free) explain the numbers; code calculates every figure.

## How StoreScope meets the judging criteria

| Criterion (weight) | How the project delivers it |
|---|---|
| AI Utilization (20%) | AI is used where it helps and kept away from where it can fail. Code calculates every number; Gemini and Groq turn verified figures into plain English or Hindi answers, rewrite WhatsApp messages, and propose a "Today's plan" the owner approves. The server builds the prompts, accepts only fixed action types, throws away anything not in the real candidate list, and switches provider if one fails. |
| Problem Understanding and Solution Fit (15%) | Built for small shops that cannot afford an analyst: weekly to-do list, restock and slow-stock alerts, khata (udhaar) tracker, UPI QR, WhatsApp drafts, festival ideas, simple Hindi, voice and read-aloud, offline mode. Nine business types. |
| Functionality and Prototype Execution (10%) | Working site with upload (CSV and Excel), data check and cleaning preview, dashboard, forecast, khata, feedback analysis, market tab, sign-in and team. 75 automated browser checks and server tests pass. Not yet verified: live AI answers, live market data and real sign-in on the deployed site. |
| Innovation and Creativity (10%) | Code-calculates / AI-explains split, approve-first AI assistant, next-7-days estimate with a range, khata with optional passphrase encryption, data stays on the device, Hindi voice. |
| UX/UI (10%) | One clear first page ("Try the sample shop" next to "Sign in"), simple Hindi and English, dark mode with checked contrast, mobile layout, big readable cards. Still needs feedback from real shop owners. |
| Presentation and Communication (20%) | Docs in this repo (README, DEPLOY, SECURITY), an architecture diagram, a plain-language Q&A and a security report. The presentation itself is delivered by the team. |
| Team Collaboration and Role Ownership (15%) | Systems Hacker role: architecture, build, security, deployment and testing, with features requested by the team (login and team members, GST profile, voice, cleaning preview, feedback question, market alerts, khata). |

## About the developer

**Rhea Prajapati**: Systems Hacker on a 7-person HBSU team in the Campus2Nation AI Business Symposium. Responsible for the system: architecture, build, security, deployment and testing of StoreScope.

Built with an AI coding assistant (Claude) for drafting and testing code, with every decision, feature request and review made by the developer. Contact: add your email or LinkedIn here.

## Folder layout
```
storescope/
├── index.html                 page structure
├── styles.css                 look and feel
├── app.js                     all logic: upload, cleaning, numbers, board, khata, chat
├── auth.js                    sign-in, shop profile, team (Supabase)
├── config.js                  public Supabase URL and anon key, REQUIRE_LOGIN
├── i18n.js                    English / Hindi text
├── fx.js, theme.js            small visual helpers and theme switch
├── sw.js                      offline mode (service worker)
├── netlify.toml               hosting settings and security headers
├── StoreScope Architecture.png  architecture diagram (shown in this README)
├── README.md, SECURITY.md, DEPLOY.md
├── .gitignore, .env.example   keeps secrets out of Git; names of the secrets
├── favicon.svg / .ico / -32.png, apple-touch-icon.png, icon-512.png
├── fonts/                     Hindi font saved locally (Noto Sans Devanagari, OFL licence)
├── lib/                       third-party code saved locally (papaparse, chart, read-excel-file, qrcode, supabase)
├── data/                      sample_retail (csv, js, xlsx) and sample_feedback.csv
├── supabase/schema.sql        database tables and security rules
└── netlify/functions/
    ├── chat.js                AI helper (holds the secret keys)
    └── market.js              weather, news and price headlines
```

Keep these names exactly. `index.html` and `netlify.toml` point to them, and Netlify is case-sensitive.

## Run it on your computer (VS Code)

1. In VS Code choose **File → Open Folder** and pick the `storescope` folder.
2. Open the terminal (**Terminal → New Terminal**) and run:
   ```
   python -m http.server 8000
   ```
   (or `npx serve .` if you have Node)
3. Open http://localhost:8000 and click **Try the sample shop**.

The built-in questions in the chat work offline. To test the AI helper too:

1. Copy `.env.example` to `.env` and paste your key (this file is ignored by Git).
2. Run `npx netlify dev` and open the address it prints.

## Put it online with Netlify (free)

1. Push the folder to GitHub. Check `.env` is **not** included.
2. In Netlify choose **Add new site → Import from Git** and pick the repo. No build command is needed.
3. Get free keys from Google AI Studio (Gemini) and Groq. In Netlify go to **Site configuration → Environment variables** and add `GEMINI_API_KEY` and `GROQ_API_KEY`.
4. Redeploy. The chat box now uses them for questions the built-in answers cannot handle. For login, see `DEPLOY.md`.

Use made-up or anonymised data only. Free-tier data may be used by the AI providers to improve their products. Free limits change, so check them in your account.

## CSV format

Required columns: `date`, `product`, `quantity`, `unit_price`.
Optional: `unit_cost`, `stock_left`, `invoice_no`, `category`.
Limits: CSV only, 5 MB and 10,000 rows per file. Several files can be merged or kept separate.

## What is built (v0.5)

- Upload CSV or Excel (.xlsx) with limits, merge-or-separate prompt for several files
- Data check: standardises dates, merges product-name variants, removes duplicates, leaves out missing or invalid rows (never guesses), shows a score. Download the cleaned CSV or the list of left-out rows
- Business types (retail, grocery, restaurant, pharmacy) change the stock rules and festival ideas
- Numbers, charts, insights with "Show your work" (steps, source file, columns and dates), to-do board, owner notes box
- Festival ideas with shelf advice from your own stock (dates are approximate)
- Orders: supplier order list you can edit, copy, send on WhatsApp or download
- Khata: who owes what, overdue, partial payments, UPI QR and reminder messages (saved on the device only)
- Messages: WhatsApp drafts, with an AI suggestion you approve before it is used
- Feedback: upload reviews, counted into themes and mood by code
- Market: live weather, news headlines and (optional) mandi prices through `netlify/functions/market.js`
- Print / PDF weekly report, dark mode, English / simple Hindi, offline mode (service worker)
- Chat helper limited to the uploaded data; robot helper and cursor glow (switch off with reduced-motion)
- Security headers, hardened server functions, safe display of file contents (see `SECURITY.md`)

## Samples to upload

`data/sample_retail.csv`, `data/sample_retail.xlsx` and `data/sample_feedback.csv` are made-up files you can download from the site and upload yourself.

## Optional keys (Netlify environment variables)

- `GEMINI_API_KEY` (chat, message suggestions), `GEMINI_MODEL` (optional)
- `GROQ_API_KEY` (free). With several free keys the questions are spread across them and it switches to the next if one is busy or slow.
- `OPENAI_API_KEY` (optional and paid; not needed, leave it empty).
- `REQUIRE_LOGIN=true`, `SUPABASE_URL`, `SUPABASE_ANON_KEY` so only signed-in people can use the AI helper. In `config.js` also fill your public Supabase URL and anon key (never the secret key).
- `DATA_GOV_API_KEY` (optional, mandi prices for grocery and restaurant)

## What is new in v0.6
- **Login and team (Supabase, optional).** Create an account, save the shop profile online, add team members by email. Sales files and khata never leave the device. Switch it on by filling in `config.js` (see `DEPLOY.md`, step 4). The database rules are in `supabase/schema.sql`.
- **My shop page** with a GST number field. The GSTIN is checked for the right pattern, state code and check letter (it cannot confirm registration). It prints on the weekly report.
- **Approve-the-fixes screen.** Before an uploaded file is used, the owner sees the safe fixes, the rows that will be left out and why, and approves or cancels.
- **Next 7 days estimate** on the Numbers tab, clearly labelled as an estimate with a range and the working shown.
- **"What do you want to learn?"** on the Feedback tab: ask a question and get matching counts and quotes.
- **Ask by voice** (Chrome and Edge): a microphone button in the chat, in English or Hindi.
- **Approve-first assistant** ("Today's plan" on the first tab): AI or simple rules pick from a fixed list of actions (supplier order list, khata reminder, start a to-do). Nothing is sent or changed until the owner taps Approve.

## Not built yet

A real payment gateway (needs a merchant account), syncing sales data or khata to the cloud, and live-tested AI and market results (test these on your deployed site).

## What is new in v0.7
- Guests can try the sample shop; analysing your own file needs sign-in (`REQUIRE_LOGIN` in `config.js`).
- Optional passphrase lock for khata (AES-GCM encryption on the device).
- Market tab shows price headlines for grocery and restaurants with no key; exact mandi prices still need an optional `DATA_GOV_API_KEY`.
- "Improve with AI" now rewrites messages visibly and says so when the message is already good.
