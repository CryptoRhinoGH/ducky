// Both install choices stay unavailable until the same zip release is ready.
const firstJob = document.querySelector(".first");
const help = firstJob.querySelector(".install-help");
const copy = document.querySelector("#copy");
const line = document.querySelector("#install-line");
const zip = document.querySelector("#download");
const statusLine = firstJob.querySelector(".copy-status");
const platform = navigator.userAgentData?.platform || navigator.platform;
const onMac = /^Mac/i.test(platform) && !navigator.maxTouchPoints && !navigator.userAgentData?.mobile;
const website = "https://cryptorhinogh.github.io/ducky/";
const command = "curl -fsSL https://cryptorhinogh.github.io/ducky/install.sh | bash";
if (onMac) document.querySelector("#compatible").textContent = "One-line install (recommended) · Apple chip · macOS 26";
else line.classList.add("share-link");
const copyLabel = onMac ? "Copy" : "Copy link";
copy.textContent = copyLabel;
copy.setAttribute("aria-controls", onMac ? "line-help" : "link-help");
let feedbackTimer, trigger, copyAttempt = 0;

function closeSteps() {
  copyAttempt++;
  help.hidden = true;
  firstJob.classList.remove("guiding");
  for (const button of [copy, zip]) button.setAttribute("aria-expanded", "false");
  clearTimeout(feedbackTimer);
  copy.textContent = copyLabel;
  statusLine.textContent = "";
}

function showSteps(button) {
  trigger = button;
  for (const action of [copy, zip]) action.setAttribute("aria-expanded", action === button);
  for (const panel of help.querySelectorAll("div")) panel.hidden = panel.id !== button.getAttribute("aria-controls");
  firstJob.classList.add("guiding");
  help.hidden = false;
  help.scrollTop = 0;
}

function returnToDemo() {
  closeSteps();
  trigger?.focus({preventScroll:true});
}
help.querySelector(".back-demo").addEventListener("click", returnToDemo);
firstJob.addEventListener("keydown", event => {
  if (!help.hidden && event.key === "Escape") returnToDemo();
});

copy.addEventListener("click", async () => {
  const attempt = ++copyAttempt;
  const value = line.textContent;
  let copied = false;
  try {
    await navigator.clipboard.writeText(value);
    copied = true;
  } catch {
    // If the browser blocks clipboard access, leave the exact text selected.
    if (attempt !== copyAttempt || firstJob.hidden) return;
    const selection = window.getSelection();
    selection.selectAllChildren(line);
    try { copied = document.execCommand("copy"); } catch { /* Keep the selection. */ }
    if (copied) selection.removeAllRanges();
  }
  if (attempt !== copyAttempt || firstJob.hidden) return;
  clearTimeout(feedbackTimer);
  if (!copied) {
    statusLine.textContent = onMac ? "Press Command-C to copy the selected line." : "Choose Copy for the selected link.";
    return;
  }
  confirmCopy();
});
line.addEventListener("copy", () => {
  if (statusLine.textContent && window.getSelection().toString() === line.textContent) {
    confirmCopy();
  }
});
function confirmCopy() {
  clearTimeout(feedbackTimer);
  copy.textContent = "Copied";
  statusLine.textContent = "";
  showSteps(copy);
  feedbackTimer = setTimeout(() => { copy.textContent = copyLabel; }, 3000);
}
zip.addEventListener("click", () => {
  if (!zip.hasAttribute("href")) return;
  closeSteps();
  showSteps(zip);
});

async function showRelease() {
  if (location.protocol === "file:") return;
  try {
    const response = await fetch("./release.json", {redirect:"error", credentials:"omit"});
    if (!response.ok) return;
    const {url, version, size, file} = await response.json();
    if (typeof version !== "string" || !version.trim() || !Number.isSafeInteger(size) ||
        size <= 0 || typeof file !== "string" || !/^[^/\\]+\.zip$/i.test(file)) return;
    const source = new URL(url);
    if (source.origin !== "https://github.com" || source.username || source.password ||
        !/^\/CryptoRhinoGH\/ducky\/releases\/(download\/[^/]+|latest\/download)\//i.test(source.pathname) ||
        decodeURIComponent(source.pathname.split("/").pop()) !== file) return;
    const mb = (size / 1000000).toLocaleString("en-US", {maximumFractionDigits:1});
    document.querySelector("#release").textContent = file + " · " + mb + " MB · v" + version.trim().replace(/^v/i, "");
    zip.href = url;
    zip.download = file;
    zip.removeAttribute("aria-disabled");
    document.querySelector("#pending").hidden = true;
    line.textContent = onMac ? command : website;
    line.hidden = false;
    copy.disabled = false;
    if (onMac) {
      const script = document.querySelector("#read-script");
      script.href = "install.sh";
      script.hidden = false;
      const settings = document.querySelector("#open-settings");
      settings.href = "x-apple.systempreferences:com.apple.settings.PrivacySecurity.extension?Security";
      settings.hidden = false;
    }
  } catch {
    // Offline and incomplete releases keep the same Coming soon state.
  }
}
showRelease();

const dialog = document.querySelector("#film-player");
const video = dialog.querySelector("video");
const filmError = dialog.querySelector("p");
const poster = dialog.querySelector(".play-film");

function playFilm() {
  poster.hidden = true;
  video.hidden = false;
  if (!video.hasAttribute("src") || video.error) {
    filmError.hidden = true;
    video.poster = "media/poster.jpg";
    video.src = "media/ducky.mp4";
    video.querySelector("track").src = "media/ducky.vtt";
  }
  if (!dialog.open) dialog.showModal();
  else video.focus({preventScroll:true});
  // Keep play in the user's click handler so mobile browsers allow sound.
  video.play().catch(() => {
    if (video.error) filmError.hidden = false;
  });
}
document.querySelector("#watch").addEventListener("click", playFilm);
poster.addEventListener("click", playFilm);
video.addEventListener("error", () => { filmError.hidden = false; });
dialog.addEventListener("cancel", () => video.pause());
dialog.addEventListener("click", event => {
  if (event.target === dialog || event.target.closest(".close-film,a")) {
    video.pause();
    dialog.close();
  }
});
dialog.addEventListener("close", () => {
  if (dialog.open) return;
  video.pause();
  if (location.hash === "#film") history.replaceState(null, "", location.pathname + location.search);
});

// A README link opens the poster. Only a press starts playback.
function showPoster() {
  if (location.hash !== "#film" || dialog.open) return;
  video.hidden = true;
  filmError.hidden = true;
  poster.querySelector("img").src = "media/poster.jpg";
  poster.hidden = false;
  dialog.showModal();
}
showPoster();
window.addEventListener("hashchange", showPoster);

function openAnswer() {
  if (location.hash === "#first-start") document.querySelector("#first-start").open = true;
}
openAnswer();
window.addEventListener("hashchange", openAnswer);
// The examples are local simulations, with no microphone or network access.
const requests = document.querySelectorAll(".requests button");
const sample = document.querySelector(".sample");
function tryRequest(button) {
  if (button.getAttribute("aria-pressed") === "true") return;
  for (const option of requests) option.setAttribute("aria-pressed", option === button);
  sample.querySelector("p").textContent = button.dataset.answer;
  sample.querySelector("img").src = button === requests[requests.length - 1] ?
    "art/05-Needs-you.svg" : "art/06-Done.svg";
}
for (const button of requests) {
  button.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse") tryRequest(button);
  });
  button.addEventListener("focus", () => tryRequest(button));
  button.addEventListener("click", () => tryRequest(button));
}
