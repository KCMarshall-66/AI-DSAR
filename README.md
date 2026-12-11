# Privacy Hub · AI-assisted DSAR prototype

A portfolio prototype of AI-assisted Data Subject Access Request (DSAR) handling: a command center,
a Privacy Agent that drafts DSAR workflows through a guided chat, a workflow list and chat screens.
Built with Angular 21 and a small in-repo UI kit (`src/app/ui/`), Lucide icons and the Inter font.
All company and personal data in it is fictional.

## Run locally

```bash
npm ci
npm start -- --port 4300
```

Then open http://localhost:4300.

## Other commands

- `npm run build` builds to `dist/ai-dsar/browser`.
- `npm test` runs the unit tests with Vitest.

See `CLAUDE.md` for how the screens and the UI kit are organised.
