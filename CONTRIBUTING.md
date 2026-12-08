# Contributing

Thanks for helping. This is a small, dependency-light project: a stdlib Python server and a vanilla JavaScript front end (no build step).

## Ground rules
- **Never commit personal data.** `config.json`, `data/`, `logs/`, `deadlines.md` and `outreach-tracker.csv` are gitignored for a reason. Use `demo-data/` for anything you need to show.
- Keep it dependency-light. Ask before adding a package.
- Content fixes (IB Prep questions and guides) are welcome. Use the "Report an incorrect answer" issue form, or edit `content/ib-prep/` and cite a source in the pull request.

## Run it
```bash
CC_DEMO=1 python3 server/app_server.py     # http://localhost:4747, fictional data
npm test                                    # unit and content tests (Node 18+)
python3 tools/build_static.py               # builds site/ (the GitHub Pages demo)
```

## Pull requests
1. Fork, branch, make a focused change.
2. Run `npm test`. Run the app in demo mode and check the tabs you touched.
3. Describe what changed and why. Screenshots for visual changes, taken in demo mode.
