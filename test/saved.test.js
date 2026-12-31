import { beforeEach, afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createSavedStore } from "../lib/saved.js";

let dir;
let path;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "saved-store-"));
  path = join(dir, "saved.json");
});

afterEach(() => rm(dir, { recursive: true }));

test("the list is empty before anything is saved", async () => {
  assert.deepEqual(await createSavedStore(path).list(), []);
});

test("saved ids keep their order and are there for a new store", async () => {
  const store = createSavedStore(path);
  assert.equal(await store.add("j2"), true);
  assert.equal(await store.add("j1"), true);
  assert.deepEqual(await createSavedStore(path).list(), ["j2", "j1"]);
});

test("adding the same id twice keeps one copy", async () => {
  const store = createSavedStore(path);
  await store.add("j1");
  assert.equal(await store.add("j1"), false);
  assert.deepEqual(await store.list(), ["j1"]);
});

test("remove takes out only the given id", async () => {
  const store = createSavedStore(path);
  await store.add("j1");
  await store.add("j2");
  assert.equal(await store.remove("j1"), true);
  assert.equal(await store.remove("j1"), false);
  assert.deepEqual(await store.list(), ["j2"]);
});

test("changes made at the same time are all kept", async () => {
  const store = createSavedStore(path);
  const ids = ["j1", "j2", "j3", "j4", "j5"];
  await Promise.all(ids.map((id) => store.add(id)));
  assert.deepEqual(await store.list(), ids);
});

test("a damaged file is reported, not overwritten", async () => {
  await writeFile(path, "[broken");
  const store = createSavedStore(path);
  await assert.rejects(store.add("j1"), SyntaxError);
  assert.equal(await readFile(path, "utf8"), "[broken");

  // The store still works once the file is repaired.
  await writeFile(path, "[]");
  assert.equal(await store.add("j1"), true);
});
