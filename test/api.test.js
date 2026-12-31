import { beforeEach, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

let dir;
let savedPath;
let server;
let base;

async function start() {
  server = createApp({ savedPath }).listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${server.address().port}`;
}

async function stop() {
  server.close();
  server.closeAllConnections();
  await once(server, "close");
}

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "saved-api-"));
  savedPath = join(dir, "saved.json");
  await start();
});

afterEach(async () => {
  await stop();
  await rm(dir, { recursive: true });
});

const post = (body) => fetch(`${base}/api/saved`, { method: "POST", body });
const save = (jobId) => post(JSON.stringify({ jobId }));
const remove = (jobId) => fetch(`${base}/api/saved/${jobId}`, { method: "DELETE" });
const savedJobs = async () => (await fetch(`${base}/api/saved`)).json();
const savedIds = async () => (await savedJobs()).map((job) => job.id);

async function assertError(res, status, pattern) {
  assert.equal(res.status, status);
  assert.match((await res.json()).error, pattern);
}

test("a saved job is listed with its details", async () => {
  assert.deepEqual(await savedJobs(), []);
  const res = await save("j2");
  assert.equal(res.status, 201);
  const job = await res.json();
  assert.equal(job.company, "Kite Learning");
  assert.deepEqual(await savedJobs(), [job]);
});

test("saving the same job twice keeps one copy", async () => {
  await save("j1");
  assert.equal((await save("j1")).status, 200);
  assert.deepEqual(await savedIds(), ["j1"]);
});

test("a removed job leaves the list", async () => {
  await save("j1");
  await save("j2");
  assert.equal((await remove("j1")).status, 204);
  assert.deepEqual(await savedIds(), ["j2"]);
});

test("saved jobs are still there after a restart", async () => {
  await save("j3");
  await stop();
  await start();
  assert.deepEqual(await savedIds(), ["j3"]);
});

test("an unknown job id gets a 404 and is not saved", async () => {
  await assertError(await save("nope"), 404, /No job with id "nope"/);
  assert.deepEqual(await savedIds(), []);
});

test("a bad request body gets a 400", async () => {
  await assertError(await post("{broken"), 400, /valid JSON/);
  for (const body of ["{}", "null", '{"jobId":5}', '{"jobId":""}']) {
    await assertError(await post(body), 400, /jobId/);
  }
});

test("a very large request body gets a 413", async () => {
  await assertError(await save("x".repeat(20_000)), 413, /too large/);
});

test("removing a job that is not saved gets a 404", async () => {
  await assertError(await remove("j1"), 404, /not saved/);
});

test("a malformed id in the URL gets a 400", async () => {
  await assertError(await remove("%E0%A4%A"), 400, /not valid/);
});

test("a saved job that is no longer on the board is skipped", async () => {
  await writeFile(savedPath, '["gone", "j1"]');
  assert.deepEqual(await savedIds(), ["j1"]);
});
