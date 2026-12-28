const duckyMotion = (() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let reduceMotion = reduced.matches;
  reduced.addEventListener("change", event => { reduceMotion = event.matches; });
  const clamp = x => Math.min(1, Math.max(0, x));
  const ease = x => x * x * (3 - 2 * x);

  // Interpolate absolute poses using the artwork's timing curve on each interval.
  function mix(a, b, t) {
    if (typeof a === "number") return a + (b - a) * t;
    if (Array.isArray(a)) return a.map((v, i) => mix(v, b[i], t));
    return Object.fromEntries(Object.keys(a).map(k => [k, mix(a[k], b[k], t)]));
  }

  function pose(keys, ms) {
    if (ms >= keys.at(-1).ms) return keys.at(-1);
    const i = keys.findIndex(k => k.ms > ms);
    const a = keys[i - 1], b = keys[i];
    return mix(a, b, ease((ms - a.ms) / (b.ms - a.ms)));
  }

  function opening(data) {
    const svg = document.querySelector("#ducky");
    const [hello] = data.sequences;
    const part = id => svg.querySelector("#" + id);
    function move(id, x = 0, y = 0, angle = 0, sx = 1, sy = sx) {
      const [a,b] = data.anchors[id];
      part(id).setAttribute("transform",
        `translate(${a+x} ${b+y}) rotate(${angle}) scale(${sx} ${sy}) translate(${-a} ${-b})`);
    }
    function draw(p) {
      move("paddle", p.x, p.y, p.roll, 1, p.sy);
      move("wing", 0, 0, p.wing);
      move("jaw", 0, 0, -p.open);
      move("pupil", 0, 0, 0, 1, p.eye);
      move("hat", 0, p.lift, p.hat);
      part("cast").setAttribute("opacity", .65 + p.lift / 180);
      part("glint").setAttribute("transform", `translate(353 159) scale(${.3 + .7 * p.shine})`);
      part("glint").setAttribute("opacity", p.shine);
    }

    return ms => draw(pose(hello.keys, ms));
  }

  const buttons = document.querySelectorAll(".states button");
  const status = document.querySelector(".display [role=status]");
  let selected = 0;
  const lines = [
    status.textContent, "Listening. Go ahead.", "Thinking it over.", "Working on it.",
    "Needs you. A quick question.", "Done. A tip of the hat.", "That didn’t work."
  ];


  function path(ops, coordinates) {
    const lengths = { M:2, L:2, Q:4, C:6, Z:0 };
    let i = 0;
    return Array.from(ops, op => op + coordinates.slice(i, i += lengths[op]).join(" ")).join("");
  }

  function gestures(container) {
    const still = container.querySelector("img");
    const mark = container.querySelector("svg");
    let current, from, lastIndex, finished;

    function render(p, cues) {
      current = { p, cues };
      const d = name => path(notchArt.commands[name], p[name]);
      const paths = [d("hat"), d("body") + d("eye") + d("wing"), ...cues.map(c => c.d)];
      while (mark.childElementCount > paths.length) mark.lastChild.remove();
      paths.forEach((outline, i) => {
        if (!mark.children[i]) mark.append(document.createElementNS(mark.namespaceURI, "path"));
        const layer = mark.children[i];
        layer.setAttribute("fill-rule", i === 1 ? "evenodd" : "nonzero");
        layer.setAttribute("d", outline);
        layer.setAttribute("opacity", i < 2 ? 1 : cues[i - 2].opacity);
      });
      mark.removeAttribute("hidden");
      still.hidden = true;
    }

    return (index, elapsed, replay = false) => {
      if (replay || index !== lastIndex) {
        from = current;
        lastIndex = index;
        finished = false;
      }
      if (reduceMotion) {
        still.src = buttons[index].querySelector("img").src;
        mark.setAttribute("hidden", "");
        still.hidden = false;
        current = from = null;
        lastIndex = null;
        return true;
      }
      if (finished) return true;
      if (from && elapsed < 100) {
        const t = ease(elapsed / 100);
        render(mix(from.p, notchArt.states[index].keys[0], t), from.cues.map(c => ({d:c.d, opacity:c.opacity * (1 - t)})));
        return false;
      }
      const state = notchArt.states[index];
      const ms = elapsed - (from ? 100 : 0);
      const p = pose(state.keys, ms);
      const phase = clamp((p.signal - state.signalStart) / (1 - state.signalStart));
      render(p, state.cuePaths.map((cue, i) => ({
        d:path(cue.ops, cue.values),
        opacity:index === 2 ? clamp(2 * phase - i) : phase
      })));
      finished = ms >= state.durationMs;
      return finished;
    };
  }

  const drawGesture = gestures(document.querySelector(".big-notch"));
  let frame;
  function show(index) {
    cancelAnimationFrame(frame);
    const start = performance.now();
    function tick(now) {
      if (!drawGesture(index, Math.max(0, now - start), now === start)) frame = requestAnimationFrame(tick);
    }
    tick(start);
  }

  buttons.forEach((button, i) => button.addEventListener("click", () => {
    buttons[selected].setAttribute("aria-pressed", "false");
    selected = i;
    button.setAttribute("aria-pressed", "true");
    status.textContent = lines[i];
    show(i);
  }));
  reduced.addEventListener("change", () => { if (reduceMotion) show(selected); });
  function notch(element) {
    const gesture = gestures(element.querySelector(".badge"));
    const bars = element.querySelectorAll(".level path");
    return (phase, ms, replay) => {
      if (element.dataset.phase !== phase) element.dataset.phase = phase;
      gesture({listening:1, working:3, done:5}[phase], ms, replay);
      if (phase !== "done") bars.forEach((bar, i) => {
        const scale = reduceMotion ? 1 : .72 + .28 * Math.sin(ms / (phase === "working" ? 220 : 105) + i * 2);
        bar.style.transform = `scaleY(${scale})`;
      });
    };
  }

  function scene(element, paint) {
    const draw = notch(element);
    const film = document.querySelector("#film-player");
    let visible = false, paused = false, previous, raf;
    function tick(now) {
      const delta = now - previous;
      previous = now;
      const [phase, ms] = paint(delta, reduceMotion);
      draw(phase, ms);
    }
    function loop(now) {
      tick(Math.max(now, previous));
      raf = requestAnimationFrame(loop);
    }
    function sync() {
      cancelAnimationFrame(raf);
      previous = performance.now();
      tick(previous);
      if (visible && !paused && !document.hidden && !film.open && !reduceMotion) raf = requestAnimationFrame(loop);
    }
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .25;
      sync();
    }, {threshold:.25}).observe(element);
    document.addEventListener("visibilitychange", sync);
    new MutationObserver(sync).observe(film, {attributes:true, attributeFilter:["open"]});
    reduced.addEventListener("change", sync);
    sync();
    return stop => { paused = stop; sync(); };
  }

  const laptop = document.querySelector(".laptop");
  const label = laptop.querySelector(".live-notch span");
  const hello = opening(delightsArt);
  let elapsed = 0;
  const pauseLaptop = scene(laptop, delta => {
    if (elapsed <= delightsArt.sequences[0].durationMs || reduceMotion) hello(reduceMotion ? Infinity : elapsed + delta);
    elapsed += delta;
    const time = reduceMotion ? 0 : elapsed % 8500;
    const phase = time < 3400 ? "listening" : time < 6200 ? "working" : "done";
    const text = {listening:"Listening", working:"Working", done:"Done"}[phase];
    if (label.textContent !== text) label.textContent = text;
    return [phase, time - {listening:0, working:3400, done:6200}[phase]];
  });
  const toggle = laptop.querySelector(".toggle");
  toggle.hidden = reduceMotion;
  reduced.addEventListener("change", () => { toggle.hidden = reduceMotion; });
  toggle.addEventListener("click", () => {
    const paused = toggle.classList.toggle("paused");
    toggle.setAttribute("aria-label", (paused ? "Play" : "Pause") + " notch animation");
    pauseLaptop(paused);
  });

  return {notch, reduced, clamp, ease};
})();
