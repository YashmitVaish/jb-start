// A small job board: a JSON API and one page. Run with `npm start`.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { findJob, loadJobs, searchJobs } from "./lib/jobs.js";
import { createSavedStore } from "./lib/saved.js";

const PORT = Number(process.env.PORT ?? 3000);
const SAVED_PATH = fileURLToPath(new URL("./saved.json", import.meta.url));
const SAVED_PREFIX = "/api/saved/";
const MAX_BODY_BYTES = 10_000;

/** A problem with the request, with a message that is safe to show the user. */
class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    // Keep reading past the limit, without storing it, so the client gets our reply.
    if (size <= MAX_BODY_BYTES) chunks.push(chunk);
  }
  if (size > MAX_BODY_BYTES) throw new RequestError(413, "Request body is too large");
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new RequestError(400, "Request body must be valid JSON");
  }
}

function readSavedId(pathname) {
  try {
    return decodeURIComponent(pathname.slice(SAVED_PREFIX.length));
  } catch {
    throw new RequestError(400, "Job id in the URL is not valid");
  }
}

async function listSaved(res, saved) {
  const [jobs, ids] = await Promise.all([loadJobs(), saved.list()]);
  // Skip any saved job that has since been taken off the board.
  sendJson(res, 200, ids.map((id) => findJob(jobs, id)).filter(Boolean));
}

async function saveJob(req, res, saved) {
  const jobId = (await readJson(req))?.jobId;
  if (typeof jobId !== "string" || !jobId) throw new RequestError(400, "jobId must be a non-empty string");
  const job = findJob(await loadJobs(), jobId);
  if (!job) throw new RequestError(404, `No job with id "${jobId}"`);
  const isNew = await saved.add(jobId);
  sendJson(res, isNew ? 201 : 200, job);
}

async function removeSaved(res, saved, jobId) {
  if (!(await saved.remove(jobId))) throw new RequestError(404, `Job "${jobId}" is not saved`);
  res.writeHead(204);
  res.end();
}

export function createApp({ savedPath = SAVED_PATH } = {}) {
  const saved = createSavedStore(savedPath);
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      if (req.method === "GET" && url.pathname === "/api/jobs") {
        const jobs = await loadJobs();
        return sendJson(res, 200, searchJobs(jobs, url.searchParams.get("q")));
      }
      if (url.pathname === "/api/saved") {
        if (req.method === "GET") return await listSaved(res, saved);
        if (req.method === "POST") return await saveJob(req, res, saved);
      }
      if (req.method === "DELETE" && url.pathname.startsWith(SAVED_PREFIX)) {
        return await removeSaved(res, saved, readSavedId(url.pathname));
      }
      if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/app.js")) {
        const file = url.pathname === "/" ? "index.html" : "app.js";
        const type = file.endsWith(".html") ? "text/html" : "text/javascript";
        const body = await readFile(new URL(`./public/${file}`, import.meta.url));
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        return res.end(body);
      }
      sendJson(res, 404, { error: "Not found" });
    } catch (err) {
      if (err instanceof RequestError) return sendJson(res, err.status, { error: err.message });
      console.error(err);
      sendJson(res, 500, { error: "Something went wrong" });
    }
  });
}

// Started directly (npm start), not imported by a test.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createApp().listen(PORT, () => console.log(`Job board on http://localhost:${PORT}`));
}
