(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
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

    let animation;
    function helloOnce() {
      cancelAnimationFrame(animation);
      const start = performance.now();
      function tick(now) {
        const ms = reduced.matches ? hello.durationMs : Math.max(0, now - start);
        draw(pose(hello.keys, ms));
        if (ms < hello.durationMs) animation = requestAnimationFrame(tick);
      }
      animation = requestAnimationFrame(tick);
    }
    helloOnce();
    reduced.addEventListener("change", () => { if (reduced.matches) helloOnce(); });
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
    let current, animation;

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

    function show(index) {
      cancelAnimationFrame(animation);
      still.src = buttons[index].querySelector("img").src;
      const state = notchArt.states[index];
      if (reduced.matches) {
        mark.setAttribute("hidden", "");
        still.hidden = false;
        current = null;
        return;
      }
      const from = current;
      const start = performance.now();
      function tick(now) {
        const elapsed = Math.max(0, now - start);
        if (from && elapsed < 100) {
          const t = ease(elapsed / 100);
          render(mix(from.p, state.keys[0], t), from.cues.map(c => ({d:c.d, opacity:c.opacity * (1 - t)})));
        } else {
          const ms = elapsed - (from ? 100 : 0);
          const p = pose(state.keys, ms);
          const phase = clamp((p.signal - state.signalStart) / (1 - state.signalStart));
          render(p, state.cuePaths.map((cue, i) => ({
            d:path(cue.ops, cue.values),
            opacity:index === 2 ? clamp(2 * phase - i) : phase
          })));
          if (ms >= state.durationMs) return;
        }
        animation = requestAnimationFrame(tick);
      }
      animation = requestAnimationFrame(tick);
    }

    return show;
  }

  const show = gestures(document.querySelector(".big-notch"));
  const react = gestures(document.querySelector(".badge"));
  document.querySelector(".stage").addEventListener("gesture", event => react(event.detail));

  buttons.forEach((button, i) => button.addEventListener("click", () => {
    buttons[selected].setAttribute("aria-pressed", "false");
    selected = i;
    button.setAttribute("aria-pressed", "true");
    status.textContent = lines[i];
    show(i);
  }));
  reduced.addEventListener("change", () => { if (reduced.matches) show(selected); });
  opening(delightsArt);
})();
