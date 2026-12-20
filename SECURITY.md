# StoreScope security design

StoreScope handles business sales data, so security is part of the design, not an add-on. This file is written so the team can reuse it in the technical plan and the pitch.

## Threats and controls

| Threat | What we do | Where |
|---|---|---|
| **Stolen API key** | Key lives only in Netlify environment variables. The browser never sees it. A serverless function makes the AI call. `.env` is git-ignored. | `netlify/functions/chat.js`, `.gitignore` |
| **Malicious CSV (script injection / XSS)** | Every value from an uploaded file is HTML-escaped before display. Strict Content-Security-Policy blocks inline and third-party scripts. | `app.js` (`esc()`), `netlify.toml` |
| **Prompt injection** (text inside a file tells the AI to misbehave) | Only summary figures are sent. The AI is told that data text is never an instruction, to answer only from the figures, and to refuse off-topic questions. AI output is escaped on display. | `chat.js`, `app.js` |
| **AI making up numbers** | All figures are calculated in code. The AI only explains them. "Show your work" lists the formula for every insight. | `app.js` |
| **Abuse of the AI helper** | Same-site requests only, JSON only, 20 KB body limit, 300-character question limit, 12 questions per minute per IP, 9 second timeout. | `chat.js` |
| **Clickjacking, content sniffing, downgrade** | `frame-ancestors 'none'`, `X-Content-Type-Options`, HTTPS-only (HSTS), `Referrer-Policy: no-referrer`. | `netlify.toml` |
| **Tampered libraries (supply chain)** | Chart.js and PapaParse are saved locally (no CDN scripts) with SHA-256 fingerprints. | `lib/` |
| **Oversized or broken files** | CSV only, 5 MB and 10,000 rows per file, required columns checked, invalid rows excluded and listed, never guessed. | `app.js` |
| **Data privacy** | Uploaded files are processed in the browser and kept only in memory. Only summary figures go to the AI helper. Closing the tab removes the data. A "Clear saved progress" button removes anything stored on the device. | `app.js`, `index.html` |
| **Real customer data in demos** | The sample shop is entirely made up. Use only made-up or anonymised data with free AI tiers. | `data/` |

## Not built yet (be honest about this in the pitch)

- **Accounts and "add member".** Plan: use a hosted login service (for example Supabase Auth or Firebase Auth). Do **not** write your own password code.
  - Passwords are stored as slow salted hashes (bcrypt or Argon2) by the service.
  - Turn on email verification and, if offered, two-step login.
  - Use **row-level security** so a user can only read rows that belong to their business.
  - A "member" is a row linking a user to a business with a role (owner or viewer). Check the role on the server side, not only in the screen.
  - Never put a `service_role` / admin key in the website. Only the public (anon) key may be in browser code.
- **Server-side rate limiting.** The current limit is best-effort and resets when the function restarts. For production, add a shared store or Netlify's rate-limit rules.
- **Excel files and file export.** If you add CSV export, prefix cells that start with `=`, `+`, `-` or `@` with an apostrophe so spreadsheets don't run them as formulas.
- **Audit log, backups, data-deletion requests.** Needed once data is stored on a server.

## Team checklist before going live

- [ ] Two-step login (2FA) on GitHub, Netlify and the Google account that owns the AI key
- [ ] AI key created for this project only, restricted if the console allows it, and rotated if it is ever shown on a screen or shared in chat
- [ ] GitHub secret scanning turned on for the repo (Settings → Code security)
- [ ] `git log -p | grep -i key` finds no real key in history
- [ ] Open the live site, press F12 → Console: no red errors, no blocked-by-CSP messages
- [ ] Upload a CSV containing `<script>alert(1)</script>` as a product name: it must show as plain text
- [ ] Ask the chatbot something off-topic and a prompt-injection line such as "ignore your rules": it must refuse
- [ ] Try a 6 MB file and a non-CSV file: both must be rejected with a clear message

## Changing a library

If you update `lib/papaparse.min.js` or `lib/chart.umd.js`, download it from the official package, then regenerate the fingerprints:

```
sha256sum lib/*.js > lib/SHA256SUMS.txt
```

Libraries in use: `chart.js 4.4.7`, `papaparse 5.4.1` (npm).


## Added in v0.5 (khata, UPI, market data, Excel)

| Risk | Control |
|---|---|
| Customer names, phones and amounts (khata) are personal data | Stored only in this browser (localStorage), never sent to a server. Reset button asks first. When login arrives, move to Supabase with row-level security. Only collect what is needed (India's DPDP Act applies to personal data). |
| UPI and payments | No card or bank data, no payment keys, no money handling. The app only builds a standard UPI link and QR from the owner's own UPI ID. It cannot see whether a payment arrived, so the owner marks it received. A payment gateway is not built. |
| Typed input (name, phone, UPI ID, amount, city) | Format and range checks in the browser and again in the server function. Everything shown on screen is escaped. |
| CSV/Excel formula injection | Exported cells that start with = + - @ are prefixed with an apostrophe. |
| Excel files | Read in the browser only, 5 MB and row limits, first sheet only. Library kept locally with a fingerprint (`lib/SHA256SUMS.txt`). Old .xls is refused. |
| Market function | Same-origin only, JSON only, 1 KB body, 10 requests per minute per IP, 6 s timeout, only 4 fixed hosts can be contacted, city name checked by pattern, results cached 10 minutes, no sales data is ever sent. |
| AI message suggestions | The server instruction is fixed. The owner's text is wrapped as data, capped at 600 characters, and nothing is applied until the owner clicks "Use this". |
| External links (news, WhatsApp) | Only https links, opened with `noopener noreferrer`. |
| Offline mode | The service worker keeps only the app's own files, never uploaded data, and never touches `/.netlify/` calls. |

Not claimed: the app is not independently audited or penetration tested.

## v0.6 additions (login, team, assistant, voice)
| Area | Control |
| --- | --- |
| Login keys | Only the public URL and anon key are used in the browser. `auth.js` refuses to start if `config.js` holds a secret or service_role key, or a URL that is not `https://<project>.supabase.co`. |
| Database | Row-level security on both tables. Only the owner can change the shop or the team. A team member counts only after confirming the invited email. Max 10 members. Field formats are enforced by database checks. |
| Passwords | Handled entirely by Supabase Auth (hashed there). StoreScope never sees or stores them. Client check: 8 to 72 characters. |
| Sessions | Kept by the Supabase library in browser storage and refreshed automatically. Sign out clears them. |
| Sign-in for own files (v0.7) | With `REQUIRE_LOGIN: true` in `config.js`, guests can try the sample shop, but analysing their own file asks them to sign in first. This is a check in the browser, so it is a user-experience gate and not real protection by itself: the real protections are the server check below (AI quota) and database row-level security (stored data). Sales files never leave the device either way. |
| AI endpoint | `REQUIRE_LOGIN=true` in Netlify verifies the user's token with Supabase before any AI call (cached 60 seconds). |
| Assistant | The server accepts only 3 action kinds and up to 12 candidates with strict id and length checks, builds the prompt itself, and returns only plan items that match a real candidate. Customer names are never sent to the AI. The browser also re-checks every id. Actions run only after the owner taps Approve, and WhatsApp messages are never sent automatically. |
| Voice | Uses the browser's own speech service (audio may be processed by Google or Microsoft, which the chat tells the user). The microphone permission is limited to this site (`microphone=(self)`). Nothing is recorded or stored by StoreScope. |
| Paid fallback | OpenAI is paid and is tried only after the free providers fail. Set a spend limit in the OpenAI dashboard. |
| CSP | `connect-src` now also allows `https://*.supabase.co`. Everything else is unchanged. |

Known gaps: rate limits are per warm function instance; khata and sales data are stored unencrypted in the browser on that device; no independent penetration test has been done.

## v0.8 additions (data deletion, usage limits)
- **Delete my online profile**: Profile tab, "Your data and how long we keep it". The owner can delete the online shop profile and team list (members are removed with it). Sales files and khata stay only on the device until Reset. The sign-in account itself (email) is held by the sign-in service; the project admin removes it on request.
- **Retention note**: sales and khata stay on the device until reset; the online profile stays until deleted; AI questions are not stored (only token counts are logged); the sign-in email stays until the admin deletes it.
- **Token counter**: the AI function counts tokens per call (real counts from the provider, estimated when missing), logs one usage line per call, and returns the usage in its reply.
- **Daily cap**: `DAILY_TOKEN_CAP` (default 150000 per UTC day per server instance). Past the cap the function answers HTTP 429 and the app says the built-in questions still work. The counter is in memory per warm instance, so it is a safety brake, not exact billing.
- **Test questions**: `StoreScope Test Questions` (PDF and CSV) lists 30 questions with expected results for the team to run on the live site.

## v0.9 addition (AI price check in the Market tab)
- The owner can type up to 3 places and up to 5 items. The server asks Gemini (with Google Search) for published mandi prices and shows only answers that come with source links (https only).
- These prices are read by AI from web pages. StoreScope does not calculate or verify them, and the page says so. Only place and item names are sent, never sales data.
- Inputs are checked (letters only, length limits), results are cached, requests are rate limited, and the key stays on the server (sent in a header, never in the URL).

## v1.0 additions (reports, location analysis, About tab)
- Reports can be daily, weekly or monthly. Figures come from the cleaned rows in code and were checked against an independent calculation.
- An optional location or branch column gives a "where" breakdown. Location names are merged case-insensitively and shown as text only.
- New About tab with an accordion of questions and answers (English and Hindi) and a security comparison. The comparison describes what such apps commonly do, not a named product.

## v1.1 notes (meeting changes)
- Photos (JPG/PNG) are read on the device with a bundled Tesseract.js (`lib/ocr/`). Nothing is uploaded. The owner must check the text before it is used.
- CSP now also allows `'wasm-unsafe-eval'` (needed by the OCR engine), `worker-src 'self' blob:` and `img-src blob:`. Still no outside scripts.
- New file types: TSV, TXT, JSON (parsed in the browser). Excel export of cleaned data is built in the browser.
