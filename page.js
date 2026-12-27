const filmReady = false; // Set when media/ducky.mp4 and media/poster.jpg are here.

// A missing or incomplete release leaves the original Coming soon label.
async function showRelease() {
  if (location.protocol === "file:") return;
  try {
    const response = await fetch("./release.json", {redirect:"error", credentials:"omit"});
    if (!response.ok) return;
    const {url, version, size} = await response.json();
    if (typeof version !== "string" || !version.trim() || !Number.isSafeInteger(size) ||
        size <= 0 || new URL(url).protocol !== "https:") return;
    const link = document.querySelector("#download");
    const mb = (size / 1_000_000).toLocaleString("en-US", {maximumFractionDigits:1});
    link.querySelector("span").textContent = version.trim() + " · " + mb + " MB";
    link.href = url;
    link.removeAttribute("aria-disabled");
  } catch {
    // The rest of the page works offline too.
  }
}
showRelease();

if (filmReady) {
  const watch = document.querySelector("#watch");
  const dialog = document.querySelector("dialog");
  const video = dialog.querySelector("video");
  video.poster = "media/poster.jpg";
  video.src = "media/ducky.mp4";
  watch.href = video.src;
  watch.setAttribute("aria-haspopup", "dialog");
  watch.innerHTML = '<svg width="15" height="18" viewBox="0 0 15 18" aria-hidden="true"><path fill="currentColor" d="M1 1L14 9 1 17Z"/></svg> Watch the film';
  watch.addEventListener("click", event => {
    event.preventDefault();
    dialog.showModal();
    video.play().catch(() => {
      if (video.error) dialog.querySelector("p").hidden = false;
    });
  });
  dialog.addEventListener("cancel", () => video.pause());
  dialog.addEventListener("click", event => {
    if (event.target === dialog || event.target.closest("button,a")) {
      video.pause();
      dialog.close();
    }
  });
  dialog.addEventListener("close", () => {
    if (dialog.open) return; // A second press can reopen it before close is dispatched.
    video.pause();
    if (location.hash === "#film") history.replaceState(null, "", location.pathname + location.search);
  });
  // Visitors arriving from the README get the poster. Playback needs a press.
  function showPoster() {
    if (location.hash === "#film" && !dialog.open) dialog.showModal();
  }
  showPoster();
  window.addEventListener("hashchange", showPoster);
}

function openAnswer() {
  if (location.hash === "#first-start") document.querySelector("#first-start").open = true;
}
openAnswer();
window.addEventListener("hashchange", openAnswer);
document.querySelector('a[href="#first-start"]').addEventListener("click", () => {
  document.querySelector("#first-start").open = true;
});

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
