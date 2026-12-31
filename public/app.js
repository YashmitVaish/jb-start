const jobList = document.getElementById("jobs");
const savedList = document.getElementById("saved");
const noSaved = document.getElementById("no-saved");
const message = document.getElementById("message");
const search = document.getElementById("search");

let savedIds = new Set();
// Count requests, so a slow, older reply never replaces a newer one.
let latestSearch = 0;
let latestSaved = 0;

async function request(url, options) {
  const res = await fetch(url, options);
  const body = res.status === 204 ? null : await res.json();
  if (!res.ok) throw new Error(body.error);
  return body;
}

/** Runs an action, showing a message on the page if it fails. */
async function attempt(action) {
  message.textContent = "";
  try {
    await action();
  } catch (err) {
    message.textContent = `That did not work: ${err.message}`;
  }
}

function jobItem(job, button) {
  const li = document.createElement("li");
  const text = document.createElement("span");
  text.textContent = `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;
  li.append(text, button);
  return li;
}

function saveButton(job) {
  const button = document.createElement("button");
  button.dataset.jobId = job.id;
  button.dataset.jobName = `${job.title} at ${job.company}`;
  button.addEventListener("click", () => attempt(() => saveJob(job.id)));
  return button;
}

function removeButton(job) {
  const button = document.createElement("button");
  button.textContent = "Remove";
  button.setAttribute("aria-label", `Remove ${job.title} at ${job.company}`);
  button.addEventListener("click", () => attempt(() => removeJob(job.id)));
  return button;
}

function updateSaveButtons() {
  for (const button of jobList.querySelectorAll("button")) {
    const isSaved = savedIds.has(button.dataset.jobId);
    button.disabled = isSaved;
    button.textContent = isSaved ? "Saved" : "Save";
    button.setAttribute("aria-label", `${button.textContent} ${button.dataset.jobName}`);
  }
}

async function showJobs() {
  const current = ++latestSearch;
  const jobs = await request(`/api/jobs?q=${encodeURIComponent(search.value)}`);
  if (current !== latestSearch) return;
  jobList.replaceChildren(...jobs.map((job) => jobItem(job, saveButton(job))));
  updateSaveButtons();
}

async function showSaved() {
  const current = ++latestSaved;
  const jobs = await request("/api/saved");
  if (current !== latestSaved) return;
  savedIds = new Set(jobs.map((job) => job.id));
  savedList.replaceChildren(...jobs.map((job) => jobItem(job, removeButton(job))));
  noSaved.hidden = jobs.length > 0;
  updateSaveButtons();
}

async function saveJob(jobId) {
  await request("/api/saved", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jobId }),
  });
  await showSaved();
}

async function removeJob(jobId) {
  await request(`/api/saved/${encodeURIComponent(jobId)}`, { method: "DELETE" });
  await showSaved();
}

search.addEventListener("input", () => attempt(showJobs));
attempt(() => Promise.all([showJobs(), showSaved()]));
