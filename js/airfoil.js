// Hero figure. The flow is an inviscid Hess-Smith panel solution (a source on
// each panel plus one shared vortex strength) solved in the browser.
// The lift coefficients are my OpenFOAM k-omega SST results at Re = 2e5, taken
// from results/airfoil_results.csv in the naca-airfoil-cfd repository.
(() => {
  const CL = { // alpha = -4 ... 7 degrees
    '0012': [-0.406, -0.307, -0.205, -0.103, 0, 0.103, 0.205, 0.307, 0.406, 0.502, 0.583, 0.658],
    '2412': [-0.142, -0.040, 0.063, 0.166, 0.268, 0.368, 0.467, 0.566, 0.661, 0.746, 0.812, 0.754],
    '4412': [0.118, 0.226, 0.333, 0.440, 0.567, 0.648, 0.750, 0.848, 0.938, 0.744, 0.833, 0.920],
  };
  const N = 80, W = 800, H = 550, S = 430; // panels, view size, pixels per chord
  const stage = document.getElementById('stage');
  if (!stage) return;
  const canvas = stage.querySelector('canvas'), svg = stage.querySelector('svg');
  const slider = document.getElementById('alpha'), out = document.getElementById('cl');
  const deg = document.getElementById('deg'), foils = [...document.querySelectorAll('[data-foil]')];
  let foil = '4412';

  function outline(code) {
    const m = +code[0] / 100, p = +code[1] / 10, t = +code.slice(2) / 100, pts = [];
    for (let i = 0; i <= N; i++) { // clockwise from the trailing edge, lower surface first
      const th = 2 * Math.PI * i / N, x = (1 + Math.cos(th)) / 2;
      const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1036 * x ** 4);
      const fore = x < p;
      const yc = m ? (fore ? m / p ** 2 * (2 * p * x - x * x) : m / (1 - p) ** 2 * (1 - 2 * p + 2 * p * x - x * x)) : 0;
      const a = Math.atan(m ? 2 * m * (p - x) / (fore ? p ** 2 : (1 - p) ** 2) : 0);
      const s = i < N / 2 ? -1 : 1;
      pts.push([x - s * yt * Math.sin(a), yc + s * yt * Math.cos(a)]);
    }
    return pts;
  }

  // Velocity at (x, y) from a unit source sheet on one panel. The matching
  // vortex sheet is the same field turned by 90 degrees.
  function sheet(P, x, y, self) {
    const dx = x - P.x, dy = y - P.y;
    const u = dx * P.c + dy * P.s, v = -dx * P.s + dy * P.c;
    const us = Math.log((u * u + v * v) / ((u - P.l) ** 2 + v * v)) / (4 * Math.PI);
    const vs = self ? 0.5 : (Math.atan2(v, u - P.l) - Math.atan2(v, u)) / (2 * Math.PI);
    return [us * P.c - vs * P.s, us * P.s + vs * P.c];
  }

  function gauss(A) {
    const n = A.length;
    for (let i = 0; i < n; i++) {
      let k = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[k][i])) k = r;
      [A[i], A[k]] = [A[k], A[i]];
      for (let r = i + 1; r < n; r++) {
        const f = A[r][i] / A[i][i];
        for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c];
      }
    }
    const x = Array(n);
    for (let i = n - 1; i >= 0; i--) {
      let s = A[i][n];
      for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
      x[i] = s / A[i][i];
    }
    return x;
  }

  function solve(code, alpha) {
    const pts = outline(code), ca = Math.cos(alpha), sa = Math.sin(alpha);
    const panels = pts.slice(0, N).map(([x, y], i) => {
      const [x2, y2] = pts[i + 1], l = Math.hypot(x2 - x, y2 - y);
      return { x, y, l, c: (x2 - x) / l, s: (y2 - y) / l, mx: (x + x2) / 2, my: (y + y2) / 2 };
    });
    const A = [], kutta = Array(N + 2).fill(0);
    panels.forEach((P, i) => { // no flow through each panel; equal speed at both trailing-edge panels
      const row = Array(N + 2).fill(0), edge = i === 0 || i === N - 1;
      panels.forEach((Q, j) => {
        const [a, b] = sheet(Q, P.mx, P.my, i === j);
        row[j] = -a * P.s + b * P.c;
        row[N] += -b * P.s - a * P.c;
        if (edge) { kutta[j] += a * P.c + b * P.s; kutta[N] += b * P.c - a * P.s; }
      });
      row[N + 1] = ca * P.s - sa * P.c;
      if (edge) kutta[N + 1] -= ca * P.c + sa * P.s;
      A.push(row);
    });
    A.push(kutta);
    const q = gauss(A), g = q[N];
    const vel = (x, y) => {
      let u = ca, v = sa;
      for (let j = 0; j < N; j++) {
        const [a, b] = sheet(panels[j], x, y, false);
        u += q[j] * a + g * b; v += q[j] * b - g * a;
      }
      return [u, v];
    };
    return { pts, vel };
  }

  function draw() {
    const d = +slider.value, alpha = d * Math.PI / 180, ca = Math.cos(alpha), sa = Math.sin(alpha);
    const { pts, vel } = solve(foil, alpha);
    // Wind stays horizontal on screen, so the airfoil turns about its quarter chord.
    const X0 = W * 0.36, Y0 = H * 0.5;
    const toScreen = ([x, y]) => [X0 + S * ((x - .25) * ca + y * sa), Y0 - S * (y * ca - (x - .25) * sa)];
    const at = (px, py) => {
      const a = (px - X0) / S, b = (Y0 - py) / S;
      const [u, v] = vel(a * ca - b * sa + .25, a * sa + b * ca);
      return [u * ca + v * sa, -(v * ca - u * sa)];
    };

    // Pressure coefficient: blue is suction, red is above freestream pressure.
    const gw = canvas.width, gh = canvas.height, ctx = canvas.getContext('2d'), im = ctx.createImageData(gw, gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const [u, v] = at((i + .5) * W / gw, (j + .5) * H / gh);
      const cp = 1 - u * u - v * v, k = 4 * (j * gw + i), rgb = cp < 0 ? [38, 92, 214] : [214, 28, 52];
      im.data.set([...rgb, 255 * Math.min(.85, Math.abs(cp) * (cp < 0 ? .75 : 1))], k);
    }
    ctx.putImageData(im, 0, 0);

    let lines = '';
    for (let y = 14, n = 0; y < H; y += 29, n++) {
      let p = [-4, y], path = `M${p[0]} ${p[1]}`;
      for (let k = 0; k < 220 && p[0] < W + 5; k++) {
        const [u, v] = at(p[0], p[1]), h = 6 / Math.max(.4, Math.hypot(u, v));
        const [u2, v2] = at(p[0] + u * h / 2, p[1] + v * h / 2), m = 6 / Math.max(.4, Math.hypot(u2, v2));
        p = [p[0] + u2 * m, p[1] + v2 * m];
        path += `L${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
      }
      lines += `<path class="ln" d="${path}"/><path class="dash" style="animation-delay:${-(n * 1.7 % 4.5)}s" d="${path}"/>`;
    }
    svg.innerHTML = lines + `<path class="foil" d="M${pts.map(p => toScreen(p).map(n => n.toFixed(1)).join(' ')).join('L')}Z"/>`;
    deg.textContent = (d < 0 ? '−' : '') + Math.abs(d) + '°';
    const cl = CL[foil][d + 4];
    out.innerHTML = 'C<sub>l</sub> ' + (cl < 0 ? '−' : '') + Math.abs(cl).toFixed(2);
    foils.forEach(b => b.setAttribute('aria-pressed', b.dataset.foil === foil));
  }

  let queued = false;
  const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };
  slider.addEventListener('input', redraw);
  foils.forEach(b => b.addEventListener('click', () => { foil = b.dataset.foil; redraw(); }));
  draw();
})();
