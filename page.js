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
