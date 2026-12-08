# Command Center

**A local, multi-tab dashboard for students and early-career job seekers: your day, the markets, your deadlines, investment-banking interview prep and your networking pipeline in one Mac app. Your data stays on your machine.**

![Command Center, Today tab, in demo mode](docs/images/today-1440.webp)

![Switching tabs and the ⌘K command bar](docs/images/demo.gif)

**[Try the live demo](https://thiergavin-spec.github.io/command-center/)** (fictional data, runs in your browser, nothing is sent anywhere). Every screenshot and the GIF in this README were taken in demo mode with invented data.

## Features

| Tab | What it does |
|---|---|
| **Today** (`⌘1`) | Your top three priorities, today's timeline, an AI-written morning brief with sources, a markets glance, a daily technical question, and an outreach-goal ring. |
| **Markets** (`⌘2`) | Index, rate, commodity, crypto and FX tiles with 5-day trends, your watchlist, today's economic calendar and the news that matters. |
| **School** (`⌘3`) | Deadlines grouped by Today / Next 7 days / 8 to 14 days with done checkboxes, per-course progress and a 7-day calendar. |
| **IB Prep** (`⌘4`) | A mastery map of 10 topics and 39 subtopics, guides, a question bank, timed drills, flashcards, mock interviews, a Paper LBO mode and trackers (details below). |
| **Network** (`⌘5`) | Follow-ups owed, coffee-chat prep (news on the person's firm plus questions to ask), your own prep notes and the outreach tracker. |

Everywhere: `⌘K` command bar, `⌘1` to `⌘5` to switch tabs, `⌘\` to collapse the sidebar, URL-hash routes you can bookmark, reduced-motion support.

### IB Prep in detail
- **Levels come from evidence only.** Each subtopic is Not started, Foundations, Practiced, Proficient or Mastery. They are derived from your attempt log, never self-rated, and they drop if your recent accuracy drops (for example, Practiced needs 10+ questions with at least 70% over your last 20).
- **Readiness score, radar and "weakest 3"** with one-click drills.
- **Guides** with a worked example, common mistakes and further reading. They stay marked *unreviewed* until you check them.
- **Practice**: a written question bank, generated number drills whose answers are computed by code, 10-question timed drills, flashcards with spaced repetition (SM-2), a mock interview, and a 5-minute **Paper LBO** with a computed IRR/MOIC check. Optional AI grading of written answers.
- **Trackers**: recruiting pipeline, mock log, study heat map and streak, minutes per topic, weekly goals and a pace planner toward your ready-by date.

## Requirements
- macOS (LaunchAgents, the Chrome app window and the optional spoken brief are macOS features)
- Google Chrome
- Python 3.9+ (the server uses only the standard library; `yfinance` is installed for market data)
- A paid Claude plan and the [Claude Code](https://claude.com/claude-code) CLI **for the AI features only** (morning brief, coffee-chat prep, AI grading). Everything else works without it.
- Node 18+ is optional (tests and the weekly IB summary).

## Quick start
```bash
git clone https://github.com/thiergavin-spec/command-center.git
cd command-center
./setup.sh                      # checks requirements, installs deps, creates config.json, installs the LaunchAgents
open -e config.json             # set your name, timezone and calendar feeds
open http://localhost:4747
```
Want to look around first? `CC_DEMO=1 python3 server/app_server.py` runs everything on fictional data with no network calls. Set `"demo_mode": true` in `config.json` to make that permanent.

To get a Dock icon, open the app in Chrome and choose menu, then *Cast, save and share*, then *Install page as app*. From then on, login opens the installed app.

Remove everything `setup.sh` installed with `./uninstall.sh`. It never deletes `config.json` or your data.

## How it stays up to date
Three small LaunchAgents (`com.commandcenter.*`) keep the dashboard on the right day without you doing anything:
- `app` runs the local server on `http://localhost:4747` and restarts it if it stops.
- `fresh` checks at login and every 10 minutes. If today's build has not succeeded it waits for the network, then builds, retrying at most every 30 minutes. It opens the app once per day, after the first good build.
- `build` also runs at 06:30.

A failed brief never blanks the dashboard: the last good one is kept.

## Add calendar feeds
1. In Google Calendar open **Settings**, pick a calendar, and copy **Secret address in iCal format**. Most learning-management systems and event sites offer a similar `.ics` link.
2. Put it in `config.json`:
   ```json
   "calendars": [
     { "name": "My courses", "kind": "ics", "url": "https://calendar.google.com/calendar/ical/.../basic.ics", "enabled": true },
     { "name": "LMS feed", "kind": "ics", "url": "https://.../feed.ics", "deadline_feed": true, "enabled": true }
   ]
   ```
   `deadline_feed: true` keeps only items titled `... - Due` and shows them as School deadlines.
3. Treat these URLs like passwords. `config.json` is gitignored. Never paste one into an issue.

You can also add dated deliverables to `deadlines.md` (table format in `templates/deadlines.md`) and contacts to `outreach-tracker.csv`. Both are gitignored.

## How the AI features use `claude -p`
There is no API key and no cloud service of mine. The app shells out to the Claude Code CLI on your Mac, under your own plan:
- **Morning brief** (`server/build.sh`): `claude -p --model sonnet` with a restricted tool list (web search and fetch, read, edit of `ai.json` only, and the Google Calendar connector if you set it up). Market numbers always come from code, never from the model, and every story must carry a source URL.
- **AI grading** (IB Prep): your written answer, the question and the model answer go to `claude -p --model haiku` with no tools, through the local server.
- If `claude` is missing or fails, the dashboard still renders from the data fetched by code.

Costs count against your Claude plan usage. In demo mode no AI calls are made.

## Slash commands
`setup.sh` copies these to `.claude/commands/`, so they work when you run [Claude Code](https://claude.com/claude-code) in the repo folder:

| Command | What it does |
|---|---|
| `/deadlines` | Rescans the folders you name for syllabi and assignment sheets, updates `deadlines.md`, reports what is due in 7 and 14 days. |
| `/followups` | Lists who you owe a follow-up or thank-you to, from `outreach-tracker.csv`. |
| `/outreach name context` | Drafts a cold email or LinkedIn note and adds the person to the tracker. It never sends. |
| `/weekly` | Deadlines, follow-ups and IB Prep progress on one screen. |
| `/tidy` | Cleans up the folders in `folders.scan` using the layout in `config.json`. See below. |
| `/project name-or-path` | One-page status of any project folder: recent files, open to-dos, related deadlines and outreach. |

**`/tidy`** reads the `folders` section of `config.json` (`config.example.json` documents it): your `root`, the `layout` (default `01 School`, `02 Projects`, `03 Career`, `04 Personal`, `05 Archive`), keyword `routes`, the `scan` folders, the `review_folder`, an `archive_older_than` date and the `never_touch` patterns. It follows fixed safety rules: **plan, then approve, then execute, then log.** It shows a plan and waits for your "go", it never deletes anything (junk and anything ambiguous goes to `_Review`), it logs every move to `logs/moves-YYYY-MM-DD.csv`, and it writes a matching `undo-YYYY-MM-DD.sh`.

**`/project`** takes a folder name (searched under `folders.project_roots`) or any folder path.

## Configuration
Copy `config.example.json` to `config.json` (setup does this). Every field is documented inline. Highlights: `profile`, `timezone`, `weather`, `watchlist`, `calendars`, `ib_prep.ready_by`, `folders`, `tab_groups`. The optional Chrome extension in `scripts/chrome-tab-groups/` groups your tabs by the rules in `tab_groups`; run `python3 scripts/chrome-tab-groups/sync_rules.py` after editing them, then load the folder at `chrome://extensions`.

Your files: `config.json`, `data/` (JSON, with a dated backup on each day's first write), `logs/`, `deadlines.md`, `outreach-tracker.csv`. Set `CC_ROOT` to keep them outside the repo.

## FAQ
**Is any of my data uploaded?** No. The server listens on `127.0.0.1` only and checks the Host and Origin of every request. Outbound requests are limited to: market quotes (the ticker symbols), weather (the coordinates in your config), the calendar feeds you add, and the `claude` CLI if you use the AI features.

**Does it work on Windows or Linux?** Not today. The app is plain web tech, so the server and UI may run elsewhere, but setup and the background agents are macOS-only.

**Can I use it without Claude?** Yes. You lose the AI brief, coffee-chat news and AI grading. Markets, calendars, deadlines, IB Prep practice and the trackers work fully.

**Why is a market number missing?** Quotes come from Yahoo Finance via `yfinance`, with delayed Stooq as a fallback. If both fail, the tile shows n/a and the sync status says so. Nothing is invented.

**The question looks wrong.** It might be. See the disclaimer below, and use *Report an incorrect answer*.

**How do I reset my IB Prep progress?** Move `data/ib-prep/attempts.jsonl` and `guide-state.json` aside. Levels are derived from them, so they return to Not started.

## Disclaimers
- **IB Prep content is AI-generated and unverified.** Every written question is flagged *unverified* and every guide is *unreviewed* until you check it. It is not a substitute for vetted guides or a professional course. Verify against reputable sources before relying on it. Found an error? [Report an incorrect answer](../../issues/new?template=incorrect-answer.yml).
- **Market data** comes from Yahoo Finance (via `yfinance`) and Stooq and is for personal, non-commercial use. This repository does not redistribute market data; the demo uses invented sample numbers.
- Nothing here is investment, financial, legal or career advice.

## Build your own with Claude Code
This project was built with Claude Code. To make your own version, open an empty folder, start `claude`, and paste something like this, then edit the bracketed parts:

```text
Build me a personal "command center" web app that runs locally on my Mac.
Show me a plan first and wait for "go". Never delete anything, and back up
anything you change.

Who I am: [your role and goals].
Tabs: Today (priorities, today's calendar, an AI morning brief), [your tabs, e.g.
Markets, School, Career prep, Network].
Data: all my data as plain JSON files in ./data, written by a tiny local server on
localhost:4747 (Python standard library, loopback only, check Host and Origin).
Vanilla JavaScript, no build step. Ask before installing Node or Homebrew.
Keep fetched facts (numbers, dates) in code, never from the model, and have the
model write only the prose, from sources it cites. Use `claude -p` for AI features.
Auto-update: a LaunchAgent starts the server at login and rebuilds the data when
the day changes, waiting for the network after wake.
Look: dark, frosted-glass panels, one accent hue per tab, a collapsible sidebar,
a command bar on Cmd+K, Cmd+1..5 to switch tabs, respect reduced motion.
Make it open-source safe: no personal values in code, a config.example.json, a
DEMO_MODE with fictional data, and a README.
Then screenshot every tab, critique it against a product you admire, and fix.
```

## Project layout
```
app/            front end (vanilla ES modules, no build step)
server/         local server, build and auto-update scripts
content/        IB Prep guides and question bank (read-only)
demo-data/      fictional sample data for demo mode (make_demo.py regenerates it)
commands/       slash-command templates
launchd/        LaunchAgent templates filled in by setup.sh
tools/          build_static.py builds the GitHub Pages demo
tests/          npm test
```

## Screenshots (demo mode, fictional data)
| | |
|---|---|
| ![Markets](docs/images/markets-1440.webp) | ![School](docs/images/school-1440.webp) |
| ![IB Prep map](docs/images/ib-map-1440.webp) | ![IB Prep guide](docs/images/ib-guide-1440.webp) |
| ![Timed drill](docs/images/ib-drill-1440.webp) | ![Paper LBO](docs/images/ib-lbo-1440.webp) |
| ![Trackers](docs/images/ib-trackers-1440.webp) | ![Network](docs/images/network-1440.webp) |

At 1920 px the layout uses the extra width: [Today](docs/images/today-1920.webp), [Markets](docs/images/markets-1920.webp), [School](docs/images/school-1920.webp), [IB Prep](docs/images/ib-map-1920.webp), [Network](docs/images/network-1920.webp).

## License
MIT. See [LICENSE](LICENSE). Contributions are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).
