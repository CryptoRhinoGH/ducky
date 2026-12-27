(() => {
  const tour = document.querySelector(".tour");
  const stage = tour.querySelector(".stage");
  const jobs = Array.from(tour.querySelectorAll(".job"));
  const tabs = Array.from(tour.querySelectorAll(".dock button:not(.replay)"));
  const speech = tour.querySelector(".heard span");
  const hear = tour.querySelector(".hear");
  const film = document.querySelector("#film-player");
  const answer = tour.querySelector(".answer");
  const summary = tour.querySelector(".summary");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = n => Math.max(0, Math.min(1, n));
  const cursor = stage.querySelector(".pointer");
  const workspace = stage.querySelector(".workspace");
  // Each cue pairs a notch update with the source or result on the desktop.
  // Only a job using the screen moves the Mac pointer.
  const cues = [
    [
      [.18, ".format-0:nth-last-child(3)", "Reading the PDFs directly…"],
      [.34, ".format-1:nth-last-child(2)", "Matching dates, suppliers and tax…"],
      [.5, ".format-2:last-child", "Writing the spreadsheet…"],
      [.69, ".result th:last-child", "Adding up all 40 invoices…"],
      [.76, ".spend"]
    ],
    [
      [.18, ".journey small", "Checking memory on each tab…"],
      [.37, ".route strong:first-child", "Filtering out prices over $1,000…"],
      [.54, ".route strong:last-child", "Comparing laptop weights…"],
      [.72, ".list div:nth-child(2)", "Sorting matches by weight…"]
    ],
    [
      [.18, ".fields", "Reading the customer record…"],
      [.34, ".ledger tr:last-child", "Typing rows into the sheet…"],
      [.42, ".controls span:last-child", "Clicking Next for each record…"],
      [.66, ".fields", "Copying names, cities and terms…"],
      [.79, ".ledger tr:last-child", "Checking the row count…"]
    ],
    [
      [.18, ".threads div", "Finding mail that needs a reply…"],
      [.36, ".threads div:nth-child(2)", "Drafting the estimate reply…"],
      [.52, ".threads div:last-child", "Checking Calendar for Thursday…"],
      [.7, ".letter strong", "Saving replies in Drafts…"]
    ]
  ];
  let selected = -1, sequence, current;
  let start, frame, reveal, typing, phase, recording;
  const count = stage.querySelector(".count");
  const pinned = () => tour.offsetHeight > stage.offsetHeight;
  const step = () => (tour.offsetHeight - stage.offsetHeight) / (jobs.length - 1);

  // Word onsets in seconds and compressed RMS levels every 40 ms from invoices.m4a.
  // Use the media clock so a pause or slow load never advances the demonstration.
  const wordStarts = [.08, .36, .52, 1.30, 1.50, 1.56];
  const levels = [
    0,0,4,4,9,10,10,9,9,9,9,8,4,9,9,9,5,8,8,6,5,3,3,6,6,5,5,4,3,2,
    0,0,5,9,8,4,6,7,7,5,5,1,6,8,9,5,3,5,4,5,4,4,3,1,2,1,0,0,0,0
  ];
  const bars = tour.querySelectorAll(".heard .level path");
  const silentLead = 1800;
  let voice;

  function releaseKeys() {
    if (!voice) return;
    voice.pause();
    voice = null;
    stage.removeAttribute("data-speaking");
    hear.textContent = "Hear it";
    for (const bar of bars) bar.style.removeProperty("scale");
  }

  function stopVoice(message) {
    releaseKeys();
    cancelAnimationFrame(frame);
    stage.dataset.phase = "stopped";
    stage.dispatchEvent(new CustomEvent("gesture", {detail:0}));
    for (const word of speech.children) word.style.opacity = 1;
    summary.textContent = answer.textContent = message;
  }

  hear.hidden = false;
  film.addEventListener("beforetoggle", event => {
    if (event.newState === "open" && voice) stopVoice("Stopped.");
  });
  hear.addEventListener("click", () => {
    if (voice) return stopVoice("Stopped.");
    const clip = new Audio("media/invoices.m4a");
    change(0, clip);
    clip.onended = () => {
      if (voice !== clip) return;
      releaseKeys();
      start = performance.now() - silentLead;
    };
    clip.onerror = () => {
      if (voice === clip) stopVoice("Couldn’t play the request. Try again.");
    };
    clip.play().catch(clip.onerror);
  });

  // The page's notch illustrates the background list. It never accepts
  // real commands. Stopping a row affects only this run of the demo.
  const notch = stage.querySelector(".live-notch");
  const peek = notch.querySelector(".peek");
  const panel = notch.querySelector("#tasks");
  const rows = Array.from(panel.querySelectorAll(".task"));
  const running = notch.querySelector(".running");
  const hint = notch.querySelector(".hint");
  const pointer = stage.querySelector(".hover-pointer");
  let hoverDelay, sequenceTimer, automatic = [], stopped, manual, pointerDown;

  function openTasks(open) {
    panel.hidden = !open;
    peek.setAttribute("aria-expanded", String(open));
    peek.setAttribute("aria-label", (open ? "Hide" : "Show") + " simulated background jobs");
    if (!open || rows[1].dataset.state !== "ready") return;
    // Someone arriving after the main job finished can still see another
    // job progressing without restarting the foreground example.
    let step = 0;
    const steps = ["Reading invoice dates…", "Grouping 40 PDFs…", "Moving files into folders…", "40 PDFs sorted"];
    function advance() {
      if (reduce.matches) step = steps.length - 1;
      const done = step === steps.length - 1;
      setTask(1, done ? "done" : "running", steps[step++]);
      if (!done) sequenceTimer = setTimeout(advance, 1150);
    }
    advance();
  }
  function setTask(index, state, line) {
    const row = rows[index];
    row.dataset.state = state;
    row.querySelector("small").textContent = line;
    row.querySelector("i").textContent = {stopped:"–", done:"✓", waiting:"✋︎"}[state] || "";
    row.querySelector("i").setAttribute("aria-label", state === "ready" ? "running" : state);
    const stop = row.querySelector("button");
    stop.hidden = state === "stopped" || state === "done";
    stop.setAttribute("aria-label", "Stop " + row.querySelector("strong").textContent);
    const n = rows.filter(item => ["ready","running"].includes(item.dataset.state)).length;
    running.textContent = n || "";
    running.hidden = !n;
  }
  function cancelPreview() {
    clearTimeout(hoverDelay);
    automatic.forEach(clearTimeout);
    automatic = [];
    pointer.setAttribute("hidden", "");
  }
  function prepareTasks() {
    cancelPreview();
    clearTimeout(sequenceTimer);
    openTasks(false);
    stopped = manual = false;
    const show = selected === 1 || selected === 3;
    peek.hidden = hint.hidden = running.hidden = !show;
    if (!show) return;
    rows[0].querySelector("strong").textContent = selected === 1 ? "Compare 20 laptop tabs" : "Draft replies to morning mail";
    setTask(0, "running", "Starting…");
    setTask(1, "ready", "Reading invoice dates…");
    setTask(2, "waiting", "Send to the project team?");
    if (selected === 3 && !reduce.matches) {
      automatic = [
        setTimeout(() => pointer.removeAttribute("hidden"), 1030),
        setTimeout(() => openTasks(true), 1680),
        setTimeout(() => openTasks(false), 3170),
        setTimeout(() => pointer.setAttribute("hidden", ""), 3380)
      ];
    }
  }
  function interact(open) {
    cancelPreview();
    manual = open;
    openTasks(open);
  }
  notch.addEventListener("pointerenter", event => {
    if (peek.hidden || event.pointerType === "touch") return;
    cancelPreview();
    hoverDelay = setTimeout(() => interact(true), 250);
  });
  notch.addEventListener("pointerleave", event => {
    if (event.pointerType === "touch") return;
    clearTimeout(hoverDelay);
    if (manual && !panel.contains(document.activeElement)) interact(false);
  });
  peek.addEventListener("pointerdown", () => pointerDown = true);
  peek.addEventListener("pointercancel", () => pointerDown = false);
  peek.addEventListener("focus", () => { if (!pointerDown) interact(true); });
  peek.addEventListener("click", () => {
    pointerDown = false;
    interact(!manual);
  });
  document.addEventListener("pointerdown", event => {
    if (!notch.contains(event.target) && !panel.hidden) interact(false);
  });
  notch.addEventListener("focusout", event => {
    if (!notch.contains(event.relatedTarget) && manual) interact(false);
  });
  notch.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    peek.focus({preventScroll:true});
    interact(false);
  });
  rows.forEach((row, index) => row.querySelector("button").addEventListener("click", () => {
    interact(true);
    peek.focus({preventScroll:true});
    if (index === 0) {
      stopped = true;
      recording?.pause();
      answer.textContent = "Stopped. Replay to start again.";
      stage.dataset.phase = "done";
      stage.dispatchEvent(new CustomEvent("gesture", {detail:0}));
      current?.el.classList.remove("reading");
    }
    if (index === 1) clearTimeout(sequenceTimer);
    setTask(index, "stopped", "Stopped");
  }));

  function change(index, clip) {
    if (!help.hidden) closeSteps();
    cancelAnimationFrame(frame);
    recording?.pause();
    releaseKeys();
    if (clip) {
      voice = clip;
      stage.setAttribute("data-speaking", "");
      hear.textContent = "Stop";
    }
    selected = index;
    count.textContent = (index + 1) + " of " + jobs.length;
    summary.textContent = "";
    const job = jobs[index];
    stage.dataset.job = index;
    prepareTasks();
    jobs.forEach((item, i) => {
      item.hidden = i !== index;
      tabs[i].setAttribute("aria-pressed", i === index);
    });
    current?.el.classList.remove("reading", "read");
    current = undefined;
    sequence = cues[index].map(([at, selector, line]) => ({at, el:job.querySelector(selector), line}));
    speech.textContent = "“" + job.getAttribute("aria-label") + "”";
    if (index === 0) {
      // Replay can be pressed while the first request is still being spoken.
      for (const key of job.querySelectorAll("kbd")) {
        for (const animation of key.getAnimations()) animation.currentTime = 0;
      }
      // Keep the full sentence in the layout while the words appear.
      const words = speech.textContent.split(" ");
      speech.replaceChildren();
      for (const word of words) {
        const part = document.createElement("span");
        part.textContent = word;
        if (speech.childElementCount) speech.append(" ");
        speech.append(part);
      }
    }
    reveal = Array.from(job.querySelectorAll("[data-show]"));
    typing = job.querySelector("[data-type]");
    // Recordings are optional, muted and local. Keep the HTML result for reduced motion.
    recording = job.querySelector("video");
    if (job.dataset.video && !reduce.matches) {
      if (!recording) {
        recording = document.createElement("video");
        recording.muted = true;
        recording.playsInline = true;
        recording.src = job.dataset.video;
        recording.addEventListener("error", event => event.target.hidden = true);
        (job.querySelector(".expenses") || job).append(recording);
      }
      recording.currentTime = 0;
      recording.hidden = false;
      const player = recording;
      player.play().catch(() => player.hidden = true);
    } else if (recording) recording.hidden = true;
    lastRow = -1;
    lastTab = -1;
    if (index === 2) for (const cell of register.children) cell.classList.remove("copied");
    phase = "";
    start = performance.now();
    paint(start);
  }

  function guide(p) {
    const index = sequence.findLastIndex(cue => p >= cue.at);
    const cue = sequence[index];
    const active = p < .83 ? cue : null;
    const changed = current !== active;
    if (changed) {
      current?.el.classList.remove("reading", "read");
      current = active;
      if (active) {
        if (cue.line) answer.textContent = cue.line;
        if (active.el.matches(".invoice")) active.el.classList.add("read");
        else if (!active.el.hasAttribute("data-type")) active.el.classList.add("reading");
      }
    }
    if (selected === 1) compare(p);
    if (selected === 3 && (p === 0 || changed || reduce.matches)) {
      const letter = jobs[3].querySelector(".letter");
      const draft = Math.max(0, Math.min(index, 2));
      letter.querySelector("strong").textContent = "Re: " + ["Proof approval","Revised estimate","Press check"][draft];
      letter.querySelector("p").textContent = [
        "Please send a new proof with the wider margin on page four.",
        "Could you include delivery in the revised estimate for 500 copies?",
        "Thursday at two works for the press check. Please bring the cover proof."
      ][draft];
    }
    if (!active || recording || selected !== 2) {
      cursor.style.opacity = 0;
      return;
    }
    // Read actual positions during the entrance, including its scale.
    const box = workspace.getBoundingClientRect();
    const scale = workspace.offsetWidth / box.width;
    const point = el => {
      const r = el.getBoundingClientRect();
      return [(r.x - box.x + r.width * .68) * scale, (r.y - box.y + r.height * .64) * scale];
    };
    const from = point(sequence[Math.max(0, index - 1)].el);
    const t = clamp((p - cue.at) / .06), k = t * t * (3 - 2 * t);
    const [x,y] = point(active.el).map((v, axis) => from[axis] + (v - from[axis]) * k);
    cursor.style.transform = `translate3d(${x}px,${y}px,0)`;
    cursor.style.opacity = 1;
  }

  // Each PDF in the stack has a corresponding invoice row.
  const invoices = [
    ["Pine", "$15", "$300"], ["Ink", "$12.50", "$250"], ["Fold", "$7.50", "$150"]
  ];
  const pile = jobs[0].querySelector(".pile");
  const stream = jobs[0].querySelector(".stream");
  const sheets = [];
  const invoiceTotal = jobs[0].querySelector(".tally");
  for (let i = 0; i < 40; i++) {
    const slip = document.createElement("div");
    const vendor = i < 4 ? 0 : (i - 4) % 3;
    const [company, tax, net] = invoices[vendor];
    const level = Math.floor(i / 3);
    slip.className = "invoice format-" + vendor;
    slip.style.setProperty("--x", (i * 11 % 9 - 4) * 1.4 + "%");
    slip.style.setProperty("--y", (level - 12) * 1.5 + "%");
    slip.style.setProperty("--tilt", (i * 7 % 15 - 7) + "deg");
    slip.innerHTML = `<b>${company}</b><small>INV ${101 + i}</small><strong>${net}</strong><i>Tax ${tax}</i>`;
    pile.append(slip);
    // The flying copies share their source's layout and converge on the sheet.
    const copy = slip.cloneNode(true);
    stream.append(copy);
    sheets.push({copy, vendor});
  }

  const models = [
    ["Finch 13",949,2.2], ["Reed 15",1199,3.7], ["Flint 14",849,3.6],
    ["Pebble 13",1049,2.1], ["Lynx 15",999,4.2], ["Hush 14",799,3.6],
    ["Bay 16",1199,4.1], ["Brook 14",899,2.6], ["Field 15",999,3.4],
    ["Kite 13",1299,2.1], ["Elm 14",799,3.5], ["Page 14",1099,3.2],
    ["Orbit 16",999,4.4], ["West 14",899,3.6], ["Ash 13",1249,2.3],
    ["Loft 14",799,3.1], ["Bramble 15",999,3.9], ["Day 14",869,3.4],
    ["Mode 16",899,4.2], ["Vale 14",939,3.3]
  ];
  const browser = jobs[1].querySelector(".browser");
  const tabStrip = browser.querySelector(".tabs");
  const icons = models.map(([model], i) => {
    const tab = document.createElement("span");
    tab.textContent = model[0];
    tab.style.setProperty("--hue", (i * 137 + 211) % 360);
    tabStrip.append(tab);
    return tab;
  });
  let lastTab;
  function compare(p) {
    const count = Math.min(20, 1 + Math.floor(clamp((p - .18) / .53) * 20));
    const index = p >= .73 ? 0 : count - 1;
    if (index === lastTab) return;
    lastTab = index;
    const [model, price, weight] = models[index];
    browser.querySelector(".tally").textContent = count + " of 20 tabs";
    icons.forEach((icon, i) => {
      icon.classList.toggle("current", i === index);
      icon.classList.toggle("checked", i < count);
    });
    browser.querySelector(".journey h2").textContent = model;
    browser.querySelector(".ticket strong").textContent = model.split(" ")[0].toLowerCase() + ".example";
    browser.querySelector(".route strong:first-child").textContent = "$" + price.toLocaleString("en-US");
    browser.querySelector(".route strong:last-child").textContent = weight.toFixed(1) + " lb";
  }

  // The small index mirrors the records as they transfer into the sheet.
  const ledger = jobs[2].querySelector(".ledger");
  const register = jobs[2].querySelector(".index-grid");
  const entries = Array.from({length:240}, (_, i) => {
    register.append(document.createElement("i"));
    const name = ["Blue","West","North","Bay","High","East","Elm","Red"][i % 8];
    const trade = ["Press","Studio","Design","Paper","Books","Co","Labs","Art","Mill","Tech"][Math.floor(i / 8) % 10];
    const city = ["Denver","Boston","Austin","Salem","Miami","Seattle","Portland"][i % 7];
    return [name + " " + trade, city, "Net " + [15,60,30][i % 3]];
  });
  entries.splice(-3,3,["Alto","Boston","Net 15"],["Paper Mill","Austin","Net 60"],["Studio Ash","Portland","Net 30"]);
  for (let i = 0; i < 6; i++) {
    const row = ledger.insertRow();
    for (let c = 0; c < 4; c++) row.insertCell();
  }

  let lastRow;
  function fillSheet(job, p) {
    const direct = selected === 0;
    const total = direct ? 40 : entries.length;
    const done = direct ? clamp((p - .25) / .43) : clamp((p - .34) / .44);
    const rows = p < (direct ? .25 : .34) ? 0 : Math.min(total, 1 + Math.floor(done * total));
    if (direct) {
      for (let i = 0; i < sheets.length; i++) {
        const {copy, vendor} = sheets[i];
        const t = (p - .18 - .43 * i / total) / .075;
        if (t < 0 || t >= 1) {
          if (!copy.hidden) copy.hidden = true;
          continue;
        }
        copy.hidden = false;
        const x = -(1 + vendor) * 84 * t;
        copy.style.transform = `translate(${x}%,${t * 160}%) rotate(${-15 + t*30}deg) scale(${1 - t*.84})`;
        copy.style.opacity = clamp((1 - t) * 3);
      }
    }
    if (rows === lastRow) return;
    const lines = direct ? job.querySelector("tbody").rows : ledger.rows;
    const capacity = direct ? 3 : lines.length;
    for (let i = 0; i < capacity; i++) {
      const n = Math.max(0, rows - capacity) + i + 1;
      const line = lines[i + (direct ? 1 : 0)];
      if (!direct) line.style.visibility = n <= rows && p >= .34 ? "visible" : "hidden";
      const date = n <= 25 ? "May " + n : "Jun " + (n - 25) * 2;
      const values = direct ? [date, ...invoices[n <= 4 ? 0 : (n - 5) % 3]] : entries[n - 1];
      [n + 1, ...values].forEach((value, col) => line.cells[col].textContent = value);
    }
    if (direct) {
      invoiceTotal.textContent = (rows < total ? rows + " of " : "") + "40 PDFs";
    } else {
      job.querySelector(".controls strong").textContent = Math.max(1, rows) + " of 240";
      job.querySelectorAll(".fields strong").forEach((el, i) => el.textContent = entries[Math.max(0, rows - 1)][i]);
      job.querySelector(".tally").textContent = rows + " of 240 records";
      for (let i = Math.max(0, lastRow); i < rows; i++) register.children[i].classList.add("copied");
    }
    lastRow = rows;
  }

  function paint(now) {
    if (stopped) return;
    const job = jobs[selected];
    const elapsed = now - start;
    // The first job gives the two keystrokes and spoken sentence a longer lead-in.
    const time = selected === 0
      ? .18 * clamp(elapsed / silentLead) + Math.max(0, elapsed - silentLead) / 3700
      : elapsed / (selected === 3 ? 4600 : 3700);
    const progress = voice ? 0 : reduce.matches ? 1 : clamp(time);
    if (selected === 0) {
      speech.style.removeProperty("--unsaid");
      const spoken = reduce.matches ? 1 : clamp((elapsed - 270) / (silentLead - 270));
      const seconds = voice?.currentTime;
      for (let i = 0; i < speech.children.length; i++) {
        const heard = voice ? seconds >= wordStarts[i] : spoken > i / speech.children.length;
        speech.children[i].style.opacity = heard ? 1 : 0;
      }
      if (voice && !reduce.matches) {
        const sample = Math.floor(seconds / .04);
        bars.forEach((bar, i) => {
          const level = levels[sample + i - 2] || 0;
          bar.style.scale = "1 " + (.12 + .1 * level);
        });
      }
    } else speech.style.setProperty("--unsaid", 100 * (1 - clamp(progress * 5.5)) + "%");
    const next = progress < .18 ? "listening" : progress < .83 ? "working" : "done";
    if (phase !== next) {
      phase = next;
      stage.dataset.phase = phase;
      stage.dispatchEvent(new CustomEvent("gesture", {detail: {listening:1, working:3, done:5}[phase]}));
      if (phase === "listening") answer.textContent = "Listening…";
      if (phase === "done") {
        answer.textContent = job.dataset.result;
        summary.textContent = speech.textContent + " " + answer.textContent;
      }
    }
    for (const el of reveal) el.classList.toggle("pending", progress < Number(el.dataset.show));
    if (typing) {
      const t = typing.dataset.type;
      const fraction = (progress - .16) / .64;
      typing.textContent = t.slice(0, Math.round(t.length * clamp(fraction)));
    }
    if (selected === 0 || selected === 2) fillSheet(job, progress);
    guide(progress);
    if (!peek.hidden && rows[0].querySelector("small").textContent !== answer.textContent) {
      setTask(0, phase === "done" ? "done" : "running", answer.textContent);
    }
    if (progress < 1) frame = requestAnimationFrame(paint);
  }

  function sync() {
    const fixed = pinned();
    const position = fixed ? Math.max(0, -tour.getBoundingClientRect().top / step()) : 0;
    stage.style.setProperty("--distance", -Math.min(4, position) * 1.45 + "%");
    const index = fixed ? Math.min(jobs.length - 1, Math.round(position)) : Math.max(0, selected);
    const distance = Math.abs(Math.min(position, jobs.length - 1) - index);
    const exit = fixed && distance * step() >= 1 ? Math.sqrt(clamp(distance * 2)) : 0;
    stage.style.setProperty("--exit", exit);
    if (index !== selected) change(index);
    if (stage.getBoundingClientRect().top < -4 && !panel.hidden) interact(false);
  }
  function jump(index) {
    const y = tour.offsetTop + index * step();
    window.scrollTo({top:y, behavior:"instant"});
    stage.style.setProperty("--exit", 0);
    change(index);
  }

  // CSS handles the stops, keyboard and scrollbar. A trackpad can send a
  // long tail of wheel events, each treated as a fresh snap by the browser.
  const last = jobs.length - 1;
  const offset = () => (scrollY - tour.offsetTop) / step();
  const settle = index => scrollTo({top:tour.offsetTop + index * step(), behavior:"smooth"});
  let wheelTime = -Infinity, direction = 0, began = 0, previous = 0, peak = 0;
  document.addEventListener("wheel", event => {
    if (event.target.closest(".install-help") || film.open || !pinned() || !event.cancelable || event.ctrlKey || event.metaKey || event.shiftKey ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const now = performance.now();
    const sign = Math.sign(event.deltaY);
    const current = offset();
    if (current < 0 || event.defaultPrevented) return;
    // Leave ordinary page scrolling alone until an upward delta would
    // actually cross the last job. Catch that boundary in either direction.
    const entering = current > last + .002;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    if (entering && (current - last) * step() + event.deltaY * unit > 0) return;
    // A new push after the stop, or a continuously turned wheel, must
    // still advance. Ignore just the decaying part of a single flick.
    const amount = Math.abs(event.deltaY);
    const renewed = previous < peak / 2 && amount > Math.max(4, previous * 1.5);
    const steady = amount === previous && amount === peak;
    const push = now - began > 550 && (renewed || steady);
    const gap = amount < previous ? 350 : 190;
    const tail = now - wheelTime < gap && direction === sign && !push;
    previous = amount;
    peak = tail ? Math.max(peak, amount) : amount;
    if (!tail && ((sign > 0 && current >= last - .002) || (sign < 0 && current <= .002))) return;
    event.preventDefault();
    wheelTime = now;
    if (tail) return;
    direction = sign;
    began = now;
    const goal = entering ? last : sign > 0 ? Math.floor(current + .002) + 1 : Math.ceil(current - .002) - 1;
    settle(goal);
  }, {passive:false});

  // Keep native dragging. A deliberate short swipe can end on the near
  // side of the midpoint, where mandatory snapping would return to start.
  let finger;
  tour.addEventListener("touchstart", event => {
    finger = !event.target.closest(".install-help, #install-line") && pinned() && event.touches.length === 1 && offset() <= last + .002 ? offset() : null;
  }, {passive:true});
  tour.addEventListener("touchend", () => {
    if (finger == null || !pinned()) return;
    const origin = Math.round(finger);
    const delta = offset() - finger;
    finger = null;
    if (Math.abs(delta) * step() < 32 || Math.abs(delta) >= .5) return;
    const target = origin + Math.sign(delta);
    if (target >= 0 && target <= last) requestAnimationFrame(() => settle(target));
  }, {passive:true});

  tabs.forEach((tab, i) => tab.addEventListener("click", () => jump(i)));
  tour.querySelector(".replay").addEventListener("click", () => jump(selected));
  document.querySelector('nav a[href="#get"]').addEventListener("click", event => {
    event.preventDefault();
    jump(0);
    (copy.disabled ? hear : copy).focus({preventScroll:true});
  });
  document.querySelector("#next").addEventListener("click", event => {
    event.preventDefault();
    jump(1);
    tabs[1].focus({preventScroll:true});
  });
  addEventListener("scroll", sync, {passive:true});
  addEventListener("resize", sync);
  reduce.addEventListener("change", () => { sync(); change(selected); });
  sync();
})();
