# ECM web

The web app of **Connect English Method**: teachers manage students, the category tree and exercises, assign work and
review open answers; students do their exercises, see what they got wrong and why, and follow their progress. It is a
thin client of the [ECM API](https://github.com/mwalczak/ecm) (`https://api.connectenglishmethod.com/docs`).

React 19 · Vite · TanStack Query · `openapi-fetch` with types generated from the API's OpenAPI document. Same setup as
dobre-mleko-web.

## Pages

| | Teacher | Student |
|---|---|---|
| `/` | Today: answers to review, latest results, open assignments | My lessons: to do (soonest due first), progress, recently done |
| `/students`, `/students/:id` | Students; one student's progress, mistakes, assignments, profile (level, notes) and API keys | |
| `/categories` | The category tree, with what each covers per CEFR level | |
| `/exercises` | The library, filters, **import of quiz files** (`quizzes.json`), new exercise | Their exercises |
| `/exercises/:id` | Questions with answers, assigning to students | Answering (hints on request); earlier attempts |
| `/exercises/:id/edit`, `/exercises/new` | Exercise editor: multiple choice, gap fill, open answers, with skill, hint, explanation and L1 note | |
| `/attempts/:id` | Grading open answers, overriding automatic grades, comments | The result: what was right, the right answers, why, notes for their language |
| `/review` | Attempts waiting for review | |
| `/progress` | | Progress per category and skill, and all mistakes |
| `/flashcards` | The same trainings, plus adding cards (pasted as a list) and removing them | Trainings put together from topics, levels, new/due/difficult cards, a way to answer and a side to start with; saved to start again |
| `/profile` | API keys for AI agents | Name, native language, goals; API keys for their own agent |

People sign in with Google when the API has `GOOGLE_CLIENT_ID` set (the page asks `/api/v1/auth/config`); someone new
joins as a student unless the API has `OPEN_REGISTRATION=false`. The API returns a key that lasts 30 days, kept in the
browser's local storage and revoked on sign-out. Pasting the personal key from the welcome e-mail still works. The
Google OAuth client must list this app's origin (and `http://localhost:5173` for development) under Authorized
JavaScript origins; see the API's README.

## Development

```sh
npm install
npm run dev            # http://localhost:5173, /api → the API at API_URL (default http://localhost:8080)
API_URL=https://api.connectenglishmethod.com npm run dev   # against the live API
```

Run the API locally as its README describes (`cargo run`), and get a teacher key with
`cargo run -- create-key you@example.com --teacher`.

| Script | |
|---|---|
| `npm run api:types` | Regenerates `src/api/schema.d.ts` from the API's OpenAPI document (`API_SPEC`, default `http://localhost:8080/openapi.json`). Run it after API changes. |
| `npm run typecheck` · `npm test` · `npm run format:check` · `npm run build` | What CI runs |
| `npm run test:e2e` | End-to-end smoke tests (below) |

### End-to-end tests

Playwright drives the real flow, on a desktop and a phone screen: a teacher's setup through the API, then a student
signs in, answers an exercise and sees the result, and the teacher reviews the open answer. They need a running API
and a teacher key:

```sh
TEACHER_KEY=ecm_u_… npm run test:e2e                 # starts `npm run dev`
WEB_URL=http://localhost:8088 TEACHER_KEY=… npm run test:e2e   # against a running build (e.g. the Docker image)
```

Each run creates its own category, student and exercise. Set `CHROMIUM_PATH` to use a Chromium already on the
machine instead of `npx playwright install`.

## Deployment

Pushes to `main` run CI; when it passes, **Build and deploy** builds the nginx image, pushes it to GHCR and applies
`k8s.yaml` to k3s over SSH, into the API's namespace `ecm`. nginx serves the app and proxies `/api/*` to the API's
in-cluster service, so the browser talks to one origin and the API needs no CORS. It also sets a strict
Content-Security-Policy. The workflow also rebuilds every Monday at 03:37 UTC to pick up base image fixes.

Repository settings → Secrets and variables → Actions:

| | |
|---|---|
| Secrets `VPS_HOST`, `VPS_SSH_KEY` | As for the API |
| Variable `WEB_HOST` | The app's domain, e.g. `connectenglishmethod.com`, with DNS pointing at the VPS. The deploy stops with an error until it is set. |

If the pod cannot pull the image, make the `ecm-web` package public under GitHub → Packages → ecm-web → Package
settings.
