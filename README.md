# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

## Run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

## What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page.
  `GET /api/saved`, `POST /api/saved` and `DELETE /api/saved/:jobId` handle saved jobs.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `lib/saved.js`: keeping the saved job ids in a file.
- `jobs.json`: the jobs.
- `saved.json`: the saved job ids. Made on the first save, and not in git.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

## Saved jobs

**What I built.** Each job has a Save button, and a Saved jobs list on the same
page has a Remove button for each one. Saved jobs survive a page reload and a
server restart. Saving a job twice keeps one copy.

| Request | Success | Errors |
| --- | --- | --- |
| `GET /api/saved` | 200, the saved jobs, oldest save first | |
| `POST /api/saved` with `{ "jobId": "j1" }` | 201, or 200 if already saved | 400 bad body, 404 unknown job, 413 body too large |
| `DELETE /api/saved/:jobId` | 204 | 400 malformed id, 404 not saved |

Errors look like `{ "error": "No job with id \"nope\"" }`.

**Run and test it.** `npm start`, then open http://localhost:3000. `npm test` runs
all the tests. They use temporary files, so they never change your saved jobs.

**One decision and why.** I save only job ids, not copies of the jobs. The details
are looked up in `jobs.json` on each request, so a saved job never shows an old
stipend or title. The cost is that a job taken off the board also disappears
from the saved list.

**What I would do next.** Give each student their own list. There are no accounts
yet, so everyone using the same server shares one. After that, I would show
"no longer available" for a saved job that was taken down, instead of hiding it.
use a db instead of a json file if we had to ship it further

**Tools used.** Opencode, Claude. I wrote the entire architecture and verified the API contracts and made the AI write falining tests first then tools wrote the apis for the sanem
