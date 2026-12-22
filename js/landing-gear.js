// Landing gear figure: the linkage, redrawn from my SolidWorks motion study.
// Pin positions were measured from the study at 1620 x 776 and scaled. The strut
// turns about P; the knee K follows from the two fixed brace lengths.
(() => {
  const svg = document.getElementById('gear');
  if (!svg) return;
  const slider = document.getElementById('retract'), out = document.getElementById('angle');
  const P = [599, 207], A = [404, 166], C0 = [572, 332], W0 = [584, 430]; // strut pivot, brace pin, collar pin, axle
  const L1 = 163.4, L2 = 73, START = 3.8;                                  // brace links, deployed strut angle
  const turn = ([x, y], a) => {
    const c = Math.cos(a), s = Math.sin(a), dx = x - P[0], dy = y - P[1];
    return [P[0] + dx * c - dy * s, P[1] + dx * s + dy * c];
  };
  const knee = C => {
    const dx = C[0] - A[0], dy = C[1] - A[1], d = Math.hypot(dx, dy);
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    return [A[0] + (a * dx - h * dy) / d, A[1] + (a * dy + h * dx) / d];
  };
  const set = (id, o) => { const e = svg.getElementById(id); for (const k in o) e.setAttribute(k, o[k]); };
  const bar = (id, a, b) => set(id, { x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
  const dot = (id, p) => set(id, { cx: p[0], cy: p[1] });

  function draw(deg) {
    const a = (deg - START) * Math.PI / 180, C = turn(C0, a), W = turn(W0, a), K = knee(C);
    set('strut', { transform: `rotate(${deg} ${P[0]} ${P[1]})` });
    for (const s of ['', '-in']) { bar('up' + s, A, K); bar('low' + s, K, C); }
    dot('knee', K); dot('collar', C);
    set('wheel', { transform: `translate(${W[0]} ${W[1]})` });
    out.textContent = Math.round(deg) + '°';
  }

  let playing = !matchMedia('(prefers-reduced-motion:reduce)').matches;
  const lo = +slider.min, hi = +slider.max;
  slider.addEventListener('input', () => { playing = false; draw(+slider.value); });
  slider.addEventListener('pointerdown', () => { playing = false; });
  draw(lo);
  if (playing) { // one retract-and-extend cycle, then it waits for the visitor
    let t0;
    const step = t => {
      if (!playing) return;
      t0 ??= t + 700;
      const p = Math.min(1, Math.max(0, (t - t0) / 6000)), deg = lo + (hi - lo) * (1 - Math.cos(2 * Math.PI * p)) / 2;
      slider.value = deg; draw(deg);
      if (p < 1) requestAnimationFrame(step); else playing = false;
    };
    // start when the figure scrolls into view
    new IntersectionObserver((e, io) => {
      if (e.some(x => x.isIntersecting)) { io.disconnect(); requestAnimationFrame(step); }
    }, { threshold: .5 }).observe(svg);
  }
})();
