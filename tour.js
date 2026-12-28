(() => {
  const {notch, reduced, clamp, ease} = duckyMotion;
  const between = (p, a, b) => ease(clamp((p - a) / (b - a)));
  const stage = document.querySelector(".stage");
  const web = stage.querySelector(".web");
  const records = stage.querySelector(".register");
  const expenses = stage.querySelector(".expenses");
  const stacked = matchMedia("(max-width:760px), (max-width:1000px) and (min-height:950px)");
  function write(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }

  // Each PDF in the stack has a corresponding invoice row.
  const invoices = [
    ["Pine", "$15", "$300"], ["Ink", "$12.50", "$250"], ["Fold", "$7.50", "$150"]
  ];
  const pile = expenses.querySelector(".pile");
  const stream = expenses.querySelector(".stream");
  const sheets = [];
  const invoiceTotal = expenses.querySelector(".tally");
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
  const browser = web.querySelector(".browser");
  const tabStrip = browser.querySelector(".tabs");
  const icons = models.map(([model], i) => {
    const tab = document.createElement("span");
    tab.textContent = model[0];
    tab.style.setProperty("--hue", (i * 137 + 211) % 360);
    tabStrip.append(tab);
    return tab;
  });
  let lastTab, lastCount;
  function compare(p) {
    const count = Math.min(20, 1 + Math.floor(clamp((p - .18) / .53) * 20));
    const index = p >= .73 ? 0 : count - 1;
    if (index === lastTab && count === lastCount) return;
    lastCount = count;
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
  const ledger = records.querySelector(".ledger");
  const register = records.querySelector(".index-grid");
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

  let lastRow = -1, lastInvoice = -1;
  function fillSheet(job, p) {
    const direct = job === expenses;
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
        const x = (stacked.matches ? -(1 + vendor) * 84 : 425 - vendor * 75) * t;
        const y = stacked.matches ? t * 160 : 36 * t - 65 * Math.sin(t * Math.PI);
        copy.style.transform = `translate(${x}%,${y}%) rotate(${-15 + t*30}deg) scale(${1 - t*.84})`;
        copy.style.opacity = clamp((1 - t) * 3);
      }
    }
    if (rows === (direct ? lastInvoice : lastRow)) return;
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
      for (let i = Math.max(0, Math.min(lastRow, rows)); i < Math.max(lastRow, rows); i++) {
        register.children[i].classList.toggle("copied", i < rows);
      }
    }
    if (direct) lastInvoice = rows;
    else lastRow = rows;
  }

  // [progress, highlighted element, work shown in the notch]
  const cues = {
    expenses: [
      [.18, ".format-0:nth-last-child(3)", "Reading the PDFs directly…"],
      [.34, ".format-1:nth-last-child(2)", "Matching dates, suppliers and tax…"],
      [.5, ".format-2:last-child", "Writing the spreadsheet…"],
      [.69, ".result th:last-child", "Adding up all 40 invoices…"],
      [.76, ".spend", "Checking totals by supplier…"]
    ],
    web: [
      [.18, ".journey small", "Checking memory on each tab…"],
      [.37, ".route strong:first-child", "Filtering out prices over $1,000…"],
      [.54, ".route strong:last-child", "Comparing laptop weights…"],
      [.72, ".list div:nth-child(2)", "Sorting matches by weight…"]
    ],
    register: [
      [.18, ".fields", "Reading the customer record…"],
      [.34, ".ledger tr:last-child", "Typing rows into the sheet…"],
      [.42, ".controls span:last-child", "Clicking Next for each record…"],
      [.66, ".fields", "Copying names, cities and terms…"],
      [.79, ".ledger tr:last-child", "Checking the row count…"]
    ],
    peak: [
      [.18, ".threads div", "Finding mail that needs a reply…"],
      [.36, ".threads div:nth-child(2)", "Drafting the estimate reply…"],
      [.52, ".calendar", "Checking Calendar for Thursday…"],
      [.7, ".letter strong", "Saving replies in Drafts…"]
    ],
    mail: [
      [.18, ".messages>div:first-child", "Reading Jules’ invitation…"],
      [.32, ".messages>div:last-child", "Matching Ari’s reply…"],
      [.51, ".messages>div:nth-child(2)", "Checking the movie tickets…"],
      [.72, null, "Putting the updates together…"]
    ],
    news: [
      [.18, null, "Checking the front page…"],
      [.37, ".stories div", "Opening the top story…"],
      [.57, null, "Reading about Lea’s camera…"]
    ],
    files: [
      [.18, null, "Moving photos…"],
      [.39, null, "Filing PDFs…"],
      [.58, null, "Grouping videos…"]
    ],
    camping: [
      [.18, null, "Reading your notes…"],
      [.4, null, "Creating a Camping list…"],
      [.62, null, "Adding the reminders…"]
    ]
  };

  // Measure in untransformed workspace coordinates. Reuse the paths throughout playback.
  function point(el, parent, x = .5, y = .5) {
    let left = el.offsetWidth * x, top = el.offsetHeight * y;
    for (; el !== parent; el = el.offsetParent) {
      left += el.offsetLeft;
      top += el.offsetTop;
    }
    return [left, top];
  }
  function flight(from, to, t, arc) {
    const x = from[0] + (to[0] - from[0]) * t;
    const y = from[1] + (to[1] - from[1]) * t - arc * Math.sin(Math.PI * t);
    return `translate3d(${x}px,${y}px,0)`;
  }

  // Per-scene drawing functions capture their own source and destination geometry.
  const draw = {
    mail(job, space) {
      const messages = job.querySelectorAll(".messages>div");
      const lines = job.querySelectorAll(".plans>div");
      const envelopes = Array.from(job.querySelectorAll(".post i"), (el, i) => ({
        el, from:point(messages[i], space, .77), to:point(lines[+(i === 1)], space, .25),
        start:[.18,.47,.31][i]
      }));
      const digest = job.querySelector(".digest");
      return p => {
        digest.style.opacity = between(p, .22, .42);
        for (const {el, from, to, start} of envelopes) {
          const t = between(p, start, start + .31);
          const fold = between(t, .62, 1);
          el.style.opacity = Math.min(1, t * 8, (1 - t) * 6);
          el.style.transform = flight(from, to, t, stacked.matches ? 24 : 72) +
            ` translate(-50%,-50%) rotate(${-18 + t * 30}deg) scale(${1 - fold * .5},${1 - fold * .96})`;
          el.style.setProperty("--fold", 160 * (1 - between(t, .1, .62)) + "deg");
        }
      };
    },
    news(job, space) {
      const page = job.querySelector(".stories");
      const story = job.querySelector(".story");
      const bird = job.querySelector(".finch");
      const start = point(page.firstElementChild, space), end = point(story, space);
      const offset = [start[0] - end[0], start[1] - end[1]];
      return p => {
        page.style.transform = `translateY(${-40 * (1 - between(p,.18,.38))}%)`;
        const lift = between(p,.41,.68);
        story.style.opacity = between(p,.4,.52);
        story.style.transform = flight(offset, [0,0], lift, stacked.matches ? 0 : 75) +
          ` rotate(${-5 * Math.sin(lift * Math.PI)}deg) scale(${.35 + lift * .65})`;
        const land = 1 - between(p,.55,.79);
        bird.style.transform = `translate(${-165 * land}px,${-94 * land}px) rotate(${land * 28}deg)`;
      };
    },
    files(job) {
      const files = Array.from(job.querySelectorAll(".shelf>div"), col => {
        const icon = col.querySelector("svg"), folder = col.querySelector(".folder");
        const drop = folder.offsetTop + (folder.offsetHeight - icon.clientHeight) / 2;
        return {col, icon, folder, drop};
      });
      return p => files.forEach(({col, icon, folder, drop}, i) => {
        const time = p - i * .17;
        const t = between(time,.2,.45);
        const open = between(time,.18,.28) - between(time,.39,.49);
        folder.style.setProperty("--open", -40 * open + "deg");
        folder.style.setProperty("--bump", 1 + .08 * Math.sin(t * Math.PI));
        icon.style.transform = `translateY(${drop * t - 22 * Math.sin(Math.PI * t)}px) rotate(${13 * Math.sin(t * Math.PI)}deg) scale(${1 - .58 * t})`;
        icon.style.opacity = 1 - between(t,.88,1);
        col.style.transform = `translateY(${-18 * between(time,.44,.52)}%)`;
      });
    },
    camping(job, space) {
      const counter = job.querySelector(".checklist span");
      const items = job.querySelectorAll(".checklist div");
      space.querySelectorAll(".stroke").forEach(el => el.remove());
      const lines = Array.from(job.querySelectorAll(".lines span"), (line, i) => {
        const from = point(line, space), to = point(items[i], space, .05);
        const stroke = document.createElement("i");
        stroke.className = "stroke";
        space.append(stroke);
        return {line, item:items[i], stroke, from, to};
      });
      return p => {
        let n = 0;
        lines.forEach(({line, item, stroke, from, to}, i) => {
          const time = p - i * .18;
          const t = between(time,.21,.4);
          const tick = between(time,.38,.46);
          if (tick > .5) n++;
          line.style.setProperty("--mark", between(time,.18,.28) * 100 + "%");
          stroke.style.opacity = Math.min(1,t*6,(1-t)*5);
          stroke.style.transform = flight(from,to,t,stacked.matches ? 0 : 60) +
            ` translate(-50%,-50%) scaleX(${1 - .9*t}) rotate(${t*8-3}deg)`;
          item.style.opacity = between(t,.6,1);
          item.style.transform = `translateX(${(t-1)*15}%)`;
          item.style.setProperty("--tick", tick + .24 * Math.sin(tick * Math.PI));
        });
        write(counter, String(n));
      };
    },
    web: () => compare,
    expenses(job) {
      const duck = job.querySelector(".mascot");
      return p => {
        fillSheet(job,p);
        const bob = Math.sin(clamp((p-.18)/.52) * Math.PI * 6);
        duck.style.transform = `translateY(${bob * 4}%) rotate(${bob * 6}deg)`;
      };
    },
    register(job, space, sequence) {
      const cursor = job.querySelector(".pointer");
      const points = sequence.map(cue => point(cue.el, space, .68, .64));
      return (p,index) => {
        fillSheet(job,p);
        cursor.style.opacity = index < 0 ? 0 : 1;
        if (index < 0) return;
        const t = between(p,sequence[index].at,sequence[index].at + .06);
        cursor.style.transform = flight(points[Math.max(0,index-1)],points[index],t,0);
      };
    },
    peak(job) {
      const letter = job.querySelector(".letter");
      const typing = job.querySelector("[data-type]");
      return p => {
        const draft = p < .36 ? 0 : p < .52 ? 1 : 2;
        write(letter.querySelector("strong"), "Re: " + ["Proof approval","Revised estimate","Press check"][draft]);
        write(letter.querySelector("p"), [
          "Please send a new proof with the wider margin on page four.",
          "Could you include delivery in the revised estimate for 500 copies?",
          "Thursday at two works for the press check. Please bring the cover proof."
        ][draft]);
        const t = typing.dataset.type;
        write(typing,t.slice(0, Math.round(t.length * clamp((p - .18) / .62))));
      };
    }
  };

  function background(job, request) {
    const peek = job.querySelector(".peek");
    const panel = job.querySelector(".tasks");
    const rows = Array.from(panel.querySelectorAll(".task"));
    const running = job.querySelector(".running");
    const answer = job.querySelector(".answer");
    rows[0].querySelector("strong").textContent = request;
    function open(show) {
      panel.hidden = !show;
      peek.setAttribute("aria-expanded", String(show));
      peek.setAttribute("aria-label", (show ? "Hide" : "Show") + " simulated background jobs");
    }
    function setTask(index, state, line) {
      const row = rows[index];
      const detail = row.querySelector("small");
      if (row.dataset.state === state && detail.textContent === line) return;
      row.dataset.state = state;
      write(detail,line);
      write(row.querySelector("i"), {stopped:"–", done:"✓", waiting:"✋︎"}[state] || "");
      const stop = row.querySelector("button");
      stop.hidden = state === "stopped" || state === "done";
      stop.setAttribute("aria-label", "Stop " + row.querySelector("strong").textContent);
      const n = rows.filter(item => item.dataset.state === "running").length;
      running.textContent = n || "";
    }
    const head = job.querySelector(".live-notch");
    head.addEventListener("click", event => {
      if (!panel.contains(event.target)) open(panel.hidden);
    });
    job.addEventListener("keydown", event => {
      if (event.key === "Escape" && !panel.hidden) {
        peek.focus({preventScroll:true});
        open(false);
      }
    });
    head.addEventListener("focusout", event => {
      if (!head.contains(event.relatedTarget)) open(false);
    });
    document.addEventListener("pointerdown", event => {
      if (!panel.hidden && !head.contains(event.target)) open(false);
    });
    rows.forEach((row,i) => row.querySelector("button").addEventListener("click", () => {
      peek.focus({preventScroll:true});
      setTask(i,"stopped","Stopped");
      if (!i) write(answer,"Stopped. Return to this scene to try again.");
    }));
    function reset() {
      open(false);
      setTask(0,"running","Listening…");
      setTask(1,"running","Reading invoice dates…");
      setTask(2,"waiting","Send to the project team?");
    }
    return {
      reset,
      close: () => open(false),
      stopped: () => rows[0].dataset.state === "stopped",
      update(p) {
        setTask(0,p >= .83 ? "done" : "running",answer.textContent);
        if (rows[1].dataset.state !== "stopped") {
          const steps = ["Reading invoice dates…","Grouping 40 PDFs…","Moving files into folders…","40 PDFs sorted"];
          setTask(1,p >= .95 ? "done" : "running",steps[p < .3 ? 0 : p < .58 ? 1 : p < .95 ? 2 : 3]);
        }
      }
    };
  }

  const jobs = Array.from(stage.querySelectorAll(".job"));
  const summary = document.querySelector(".summary");
  const scenes = jobs.map((job,i) => {
    const name = job.classList[1];
    const space = job.querySelector(".workspace");
    job.prepend(document.querySelector("#notch-template").content.cloneNode(true));
    job.querySelector(".tasks").id = "tasks-" + i;
    job.querySelector(".peek").setAttribute("aria-controls","tasks-" + i);
    const request = job.getAttribute("aria-label");
    job.querySelector(".heard span").textContent = "“" + request + "”";
    job.append(document.querySelector("#rail-template").content.cloneNode(true));
    job.querySelector(".count").textContent = (i + 1) + " of " + jobs.length;
    job.querySelector(".progress i").style.transform = "scaleX(" + (i + 1) / jobs.length + ")";
    job.querySelector(".replay").addEventListener("click", () => {
      if (atStop(job) && !scrolling) play(i);
      else go(i, ".replay");
    });
    job.querySelector(".prev").addEventListener("click", () => go(i - 1, ".prev"));
    job.querySelector(".next").addEventListener("click", () => go(i + 1, ".next"));
    job.setAttribute("aria-description", job.dataset.result);
    const answer = job.querySelector(".answer");
    const tasks = background(job,request);
    const gesture = notch(job);
    const sequence = cues[name].map(([at,selector,line]) => ({at,el:selector && job.querySelector(selector),line}));
    const reveals = Array.from(job.querySelectorAll("[data-show]"), el => ({el,at:Number(el.dataset.show)}));
    let animate, current;
    // Keep the complete request still before starting the work. The final
    // part of the timeline gives the duck time to finish tipping its hat.
    const listening = job === web ? 2200 : 1800;
    const action = 3800;
    const duration = listening + action;
    const resultAt = listening + action * (.83 - .18) / (1 - .18);
    function paint(ms) {
      const work = ms - listening;
      const p = work < 0 ? 0 : .18 + .82 * clamp(work / action);
      const index = p >= .83 ? -1 : sequence.findLastIndex(cue => p >= cue.at);
      const cue = sequence[index];
      if (current !== cue) {
        current?.el?.classList.remove("reading","read");
        if (cue?.el) cue.el.classList.add(cue.el.matches(".invoice") ? "read" : "reading");
        current = cue;
      }
      const done = p >= .83;
      const phase = done ? "done" : cue ? "working" : "listening";
      gesture(phase, done ? ms - resultAt : cue ? work : ms, ms === 0);
      write(answer,done ? job.dataset.result : cue?.line || "Listening…");
      tasks.update(p);
      for (const {el,at} of reveals) {
        const t = between(p,at-.035,at+.025);
        el.style.opacity = t;
        if (el.matches(".window")) el.style.transform = `translateY(${28*(1-t)}px) scale(${.96 + .04*t})`;
      }
      animate(p,index);
    }
    function prepare() {
      tasks.reset();
      paint(reduced.matches ? duration : 0);
    }
    return {tasks, paint, prepare, duration, measure() { animate = draw[name](job,space,sequence); }};
  });

  // Only a settled scene owns a clock. Keep its last frame while it leaves
  // the viewport, then reset it offscreen for the return journey.
  let frame, active = -1;
  function stop() {
    cancelAnimationFrame(frame);
    if (active >= 0) scenes[active].tasks.close();
    summary.textContent = "";
  }
  function play(index) {
    stop();
    if (active >= 0 && active !== index) {
      const rect = jobs[active].getBoundingClientRect();
      if (rect.bottom <= 1 || rect.top >= innerHeight - 1) scenes[active].prepare();
    }
    active = index;
    if (index < 0) return;
    const scene = scenes[index], job = jobs[index];
    scene.prepare();
    const request = job.querySelector(".heard span").textContent;
    const result = job.dataset.result;
    summary.textContent = request + (reduced.matches ? " " + result : "");
    if (reduced.matches) return;
    const start = performance.now();
    function tick(now) {
      if (scene.tasks.stopped()) return;
      const elapsed = Math.max(0, now - start);
      scene.paint(elapsed);
      if (elapsed < scene.duration) frame = requestAnimationFrame(tick);
      else summary.textContent = result;
    }
    frame = requestAnimationFrame(tick);
  }

  const last = jobs.length - 1;
  function position() {
    const rect = jobs[0].getBoundingClientRect();
    return -rect.top / rect.height;
  }
  const film = document.querySelector("#film-player");
  let timer, scrolling = false;
  function atStop(job) {
    return Math.abs(job.getBoundingClientRect().top) < 2;
  }
  function settled() {
    clearTimeout(timer);
    scrolling = false;
    if (document.hidden || film.open) return;
    play(jobs.findIndex(atStop));
  }
  function moving(event) {
    if (!scrolling) stop();
    scrolling = true;
    clearTimeout(timer);
    // A drag can pause on a stop while the finger is still down.
    if (!event || !("onscrollend" in document)) timer = setTimeout(settled, 150);
  }
  function layout() {
    scenes.forEach(scene => scene.measure());
    scenes.forEach(scene => scene.prepare());
    moving();
  }
  addEventListener("scroll", moving, {passive:true});
  document.addEventListener("scrollend", settled);
  document.addEventListener("visibilitychange", () => document.hidden ? stop() : settled());
  film.addEventListener("close", settled);
  addEventListener("resize", layout);
  reduced.addEventListener("change", layout);
  layout();

  function go(index, focus) {
    const destination = index < 0 ? document.querySelector("#next") :
      index > last ? document.querySelector("#how") : jobs[index];
    if (focus) (destination.querySelector(focus) || destination).focus({preventScroll:true});
    if (!help.hidden) closeSteps();
    const top = index < 0 ? 0 : scrollY + destination.getBoundingClientRect().top;
    window.scrollTo({top, behavior:reduced.matches ? "instant" : "smooth"});
  }

  // A wheel event has no gesture ID. Group the decaying tail, even after
  // smooth scrolling finishes. A reversal or a fresh push starts a new step.
  let wheelTime = -Infinity, direction, previous, peak, began;
  document.addEventListener("wheel", event => {
    if (event.defaultPrevented || !event.cancelable || film.open || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.target.closest(".install-help") || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    const sign = Math.sign(event.deltaY);
    const amount = Math.abs(event.deltaY);
    const now = event.timeStamp;
    const gap = now - wheelTime;
    const renewed = previous < peak / 2 && amount > Math.max(5, peak * .15, previous * 1.8);
    const steady = amount === peak && amount === previous && (amount >= 20 || event.deltaMode !== 0);
    if (direction === sign && gap < (amount < previous ? 360 : 220) &&
        !(now - began > 520 && (renewed || steady))) {
      event.preventDefault();
      wheelTime = now;
      previous = amount;
      peak = Math.max(peak, amount);
      return;
    }

    const here = position();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    const entering = here > last + .002;
    if (entering && event.deltaY * unit > jobs[last].getBoundingClientRect().top) return;
    if ((sign > 0 && here >= last - .002) || (sign < 0 && here <= -1 + .002)) return;
    event.preventDefault();
    wheelTime = began = now;
    direction = sign;
    peak = previous = amount;
    const origin = sign > 0 ? Math.floor(here + .002) : Math.ceil(here - .002);
    go(entering ? last : Math.max(-1, origin) + sign);
  }, {passive:false});

  document.addEventListener("keydown", event => {
    if (event.defaultPrevented || film.open || event.metaKey || event.ctrlKey || event.altKey ||
        event.target.closest(".install-help, input, textarea, select") ||
        event.key === " " && event.target.closest("button")) return;
    const step = {ArrowDown:1, PageDown:1, ArrowUp:-1, PageUp:-1, " ":event.shiftKey ? -1 : 1}[event.key];
    if (!step) return;
    const where = position();
    const here = Math.max(-1, Math.round(where));
    if (here + step < -1 || here + step > last || where > last + .002) return;
    event.preventDefault();
    if (!event.repeat) go(here + step, ".peek");
  });

  // Native snap-stop limits a fling. Help a shorter drag that would
  // otherwise settle back on its starting page.
  let finger;
  document.addEventListener("touchstart", event => {
    finger = event.touches.length === 1 && !film.open && !event.target.closest(".install-help, #install-line") ?
      {from:position(), y:event.touches[0].clientY} : null;
  }, {passive:true});
  document.addEventListener("touchend", event => {
    if (!finger || finger.from > last + .002) return;
    const dy = finger.y - event.changedTouches[0].clientY;
    const goal = Math.round(finger.from) + Math.sign(dy);
    if (Math.abs(dy) >= 32 && goal >= -1 && goal <= last && Math.abs(position() - finger.from) < .5)
      requestAnimationFrame(() => go(goal));
    finger = null;
  }, {passive:true});
})();
