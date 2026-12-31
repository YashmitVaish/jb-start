// Keeps the ids of saved jobs in a JSON file, in the order they were saved.
import { readFile, rename, writeFile } from "node:fs/promises";

export function createSavedStore(path) {
  let lastChange = Promise.resolve();

  async function list() {
    let raw;
    try {
      raw = await readFile(path, "utf8");
    } catch (err) {
      if (err.code === "ENOENT") return []; // Nothing has been saved yet.
      throw err;
    }
    const ids = JSON.parse(raw);
    if (!Array.isArray(ids)) throw new Error(`Expected a list of job ids in ${path}`);
    return ids;
  }

  // Write to a second file, then swap it in, so a crash never leaves half a file.
  async function write(ids) {
    const temp = `${path}.tmp`;
    await writeFile(temp, JSON.stringify(ids, null, 2));
    await rename(temp, path);
  }

  // Run changes one at a time, so two quick clicks cannot overwrite each other.
  function inTurn(change) {
    const result = lastChange.then(change);
    lastChange = result.catch(() => {}); // A failed change must not block the next.
    return result;
  }

  return {
    list,

    /** Saves an id. Returns false if it was already saved. */
    add: (id) =>
      inTurn(async () => {
        const ids = await list();
        if (ids.includes(id)) return false;
        await write([...ids, id]);
        return true;
      }),

    /** Removes an id. Returns false if it was not saved. */
    remove: (id) =>
      inTurn(async () => {
        const ids = await list();
        if (!ids.includes(id)) return false;
        await write(ids.filter((savedId) => savedId !== id));
        return true;
      }),
  };
}
