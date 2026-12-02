// SpacePlant STEM Trilogy — Pure Client-Side Physics & Chemistry Simulation Engines
// Zero Servers · Zero Accounts · Zero Tracking · COPPA / FERPA Clean
(function (global) {
  "use strict";

  // ===================== PHYSICS ENGINES =====================

  const PLANETS = [
    { id: "earth", name: "Earth", g: 9.81, accent: "#34d399" },
    { id: "moon", name: "Moon", g: 1.62, accent: "#94a3b8" },
    { id: "mars", name: "Mars", g: 3.72, accent: "#fb7185" },
    { id: "jupiter", name: "Jupiter", g: 24.79, accent: "#fbbf24" },
  ];

  function simulateProjectile({ angleDeg = 45, speed = 35, height0 = 0, g = 9.81, dragK = 0 }) {
    const rad = (angleDeg * Math.PI) / 180;
    const vx0 = speed * Math.cos(rad);
    const vy0 = speed * Math.sin(rad);
    const dt = 0.015;

    // Exact vacuum trajectory
    const disc = vy0 * vy0 + 2 * g * Math.max(0, height0);
    const flightVac = (vy0 + Math.sqrt(Math.max(0, disc))) / g;
    const rangeVac = vx0 * flightVac;
    const tPeakVac = Math.max(0, vy0 / g);
    const peakVac = height0 + vy0 * tPeakVac - 0.5 * g * tPeakVac * tPeakVac;
    const vacPoints = [];
    for (let i = 0; i <= 90; i++) {
      const t = (flightVac * i) / 90;
      vacPoints.push({
        t,
        x: vx0 * t,
        y: Math.max(0, height0 + vy0 * t - 0.5 * g * t * t),
        vx: vx0,
        vy: vy0 - g * t,
      });
    }

    // RK2 / Euler numeric integration with quadratic air drag
    const pts = [];
    let x = 0, y = Math.max(0, height0), vx = vx0, vy = vy0, t = 0;
    let maxY = y, apexX = 0;
    pts.push({ t, x, y, vx, vy });
    const k = Math.max(0, Number(dragK) || 0);
    for (let step = 0; step < 3000; step++) {
      const vMag = Math.hypot(vx, vy);
      const ax = -k * vMag * vx;
      const ay = -g - k * vMag * vy;
      const nx = x + vx * dt + 0.5 * ax * dt * dt;
      const ny = y + vy * dt + 0.5 * ay * dt * dt;
      const nvx = vx + ax * dt;
      const nvy = vy + ay * dt;
      t += dt;
      if (ny > maxY) { maxY = ny; apexX = nx; }
      if (ny <= 0 && step > 0) {
        const frac = y / Math.max(1e-9, y - ny);
        const ix = x + (nx - x) * frac;
        const it = t - dt + dt * frac;
        pts.push({ t: it, x: ix, y: 0, vx: nvx, vy: nvy });
        break;
      }
      x = nx; y = ny; vx = nvx; vy = nvy;
      if (step % 2 === 0) pts.push({ t, x, y, vx, vy });
    }
    const last = pts[pts.length - 1];
    return {
      points: pts,
      vacuumPoints: vacPoints,
      range: last.x,
      flightTime: last.t,
      maxHeight: maxY,
      apexX,
      impactSpeed: Math.hypot(last.vx, last.vy),
      vacuumRange: rangeVac,
      vacuumPeak: peakVac,
    };
  }

  function analyzeOrbitState(r, vx, vy, mu) {
    const v2 = vx * vx + vy * vy;
    const energy = 0.5 * v2 - mu / Math.max(1e-6, r);
    const vCirc = Math.sqrt(mu / Math.max(1e-6, r));
    const vEsc = Math.sqrt((2 * mu) / Math.max(1e-6, r));
    const L = r * vy; // when launched from (r, 0)
    const eSq = Math.max(0, 1 + (2 * energy * L * L) / (mu * mu));
    const eccentricity = Math.sqrt(eSq);
    let regime = "Elliptical Orbit";
    if (eccentricity < 0.04) regime = "Circular Orbit";
    else if (eccentricity >= 0.98) regime = "Hyperbolic Escape Trajectory";
    else if (energy < 0 && r * (1 - eccentricity) < 0.16) regime = "Plunging Sub-Orbital Impact";
    return { energy, vCirc, vEsc, eccentricity, regime };
  }

  function stepOrbitVerlet(body, mu, dt) {
    const r2 = body.x * body.x + body.y * body.y;
    const r = Math.max(0.08, Math.sqrt(r2));
    const invR3 = -mu / (r * r * r);
    const ax0 = invR3 * body.x;
    const ay0 = invR3 * body.y;
    const nx = body.x + body.vx * dt + 0.5 * ax0 * dt * dt;
    const ny = body.y + body.vy * dt + 0.5 * ay0 * dt * dt;
    const nr = Math.max(0.08, Math.hypot(nx, ny));
    const nInvR3 = -mu / (nr * nr * nr);
    const ax1 = nInvR3 * nx;
    const ay1 = nInvR3 * ny;
    return {
      x: nx,
      y: ny,
      vx: body.vx + 0.5 * (ax0 + ax1) * dt,
      vy: body.vy + 0.5 * (ay0 + ay1) * dt,
      ax: ax1,
      ay: ay1,
      r: nr,
      speed: Math.hypot(body.vx + 0.5 * (ax0 + ax1) * dt, body.vy + 0.5 * (ay0 + ay1) * dt),
    };
  }

  function doubleSlitIntensity(yPos, slitSep, wavelength, screenDist = 4.0) {
    const d = Math.max(0.1, slitSep);
    const lam = Math.max(0.05, wavelength);
    const r1 = Math.hypot(screenDist, yPos - d / 2);
    const r2 = Math.hypot(screenDist, yPos + d / 2);
    const pathDiff = Math.abs(r1 - r2);
    const phase = (Math.PI * pathDiff) / lam;
    const intensity = Math.cos(phase) ** 2;
    return { pathDiff, order: pathDiff / lam, intensity };
  }

  // ===================== CHEMISTRY ENGINES =====================

  const ATOMIC_MASS = {
    H: 1.008, He: 4.003, Li: 6.94, Be: 9.012, B: 10.81, C: 12.011, N: 14.007, O: 15.999,
    F: 18.998, Ne: 20.18, Na: 22.99, Mg: 24.305, Al: 26.982, Si: 28.085, P: 30.974, S: 32.06,
    Cl: 35.45, Ar: 39.948, K: 39.098, Ca: 40.078, Ti: 47.867, Cr: 51.996, Mn: 54.938, Fe: 55.845,
    Co: 58.933, Ni: 58.693, Cu: 63.546, Zn: 65.38, Br: 79.904, Kr: 83.798, Ag: 107.87, I: 126.90,
    Ba: 137.33, Pt: 195.08, Au: 196.97, Hg: 200.59, Pb: 207.2, U: 238.03,
  };

  function parseFormula(formula) {
    const clean = String(formula || "").trim().replace(/\s+/g, "");
    if (!clean) return null;
    let i = 0;
    function parseGroup() {
      const counts = {};
      while (i < clean.length) {
        if (clean[i] === "(" || clean[i] === "[") {
          i++;
          const inner = parseGroup();
          if (!inner) return null;
          if (clean[i] !== ")" && clean[i] !== "]") return null;
          i++;
          let num = "";
          while (i < clean.length && clean[i] >= "0" && clean[i] <= "9") num += clean[i++];
          const mult = num ? Number(num) : 1;
          for (const [el, cnt] of Object.entries(inner)) {
            counts[el] = (counts[el] || 0) + cnt * mult;
          }
        } else if (clean[i] === ")" || clean[i] === "]") {
          break;
        } else if (clean[i] >= "A" && clean[i] <= "Z") {
          let sym = clean[i++];
          while (i < clean.length && clean[i] >= "a" && clean[i] <= "z") sym += clean[i++];
          let num = "";
          while (i < clean.length && clean[i] >= "0" && clean[i] <= "9") num += clean[i++];
          const mult = num ? Number(num) : 1;
          counts[sym] = (counts[sym] || 0) + mult;
        } else {
          return null;
        }
      }
      return counts;
    }
    const res = parseGroup();
    if (!res || i !== clean.length || Object.keys(res).length === 0) return null;
    return res;
  }

  function gcd(a, b) {
    let x = Math.abs(Math.round(a)), y = Math.abs(Math.round(b));
    while (y) { const t = x % y; x = y; y = t; }
    return x || 1;
  }
  function lcm(a, b) { return Math.abs(a * b) / gcd(a, b); }

  // Exact rational Gaussian elimination for chemical stoichiometry balancing
  function balanceChemicalEquation(rawEq) {
    const normalized = String(rawEq || "").replace(/→|=>|==|=/g, "->");
    const sides = normalized.split("->");
    if (sides.length !== 2) return { ok: false, error: "Separate reactants and products with '->' (e.g. Fe + O2 -> Fe2O3)." };
    const lhsRaw = sides[0].split("+").map((s) => s.trim().replace(/^\d+\s*/, "")).filter(Boolean);
    const rhsRaw = sides[1].split("+").map((s) => s.trim().replace(/^\d+\s*/, "")).filter(Boolean);
    if (!lhsRaw.length || !rhsRaw.length) return { ok: false, error: "Include at least one reactant and one product." };

    const lhsParsed = lhsRaw.map(parseFormula);
    const rhsParsed = rhsRaw.map(parseFormula);
    if (lhsParsed.some((x) => !x) || rhsParsed.some((x) => !x)) {
      return { ok: false, error: "Check element capitalization (e.g. NaCl, Fe2O3, Al2(SO4)3)." };
    }

    const elements = Array.from(new Set([...lhsParsed, ...rhsParsed].flatMap((o) => Object.keys(o)))).sort();
    const nCols = lhsRaw.length + rhsRaw.length;
    const nRows = elements.length;

    // Matrix of BigInt fractions [num, den]
    const mk = (n, d = 1n) => {
      if (d < 0n) { n = -n; d = -d; }
      const g = (function bg(a, b) { a = a < 0n ? -a : a; b = b < 0n ? -b : b; while (b !== 0n) { const t = a % b; a = b; b = t; } return a === 0n ? 1n : a; })(n, d);
      return [n / g, d / g];
    };
    const fAdd = (a, b) => mk(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
    const fSub = (a, b) => mk(a[0] * b[1] - b[0] * a[1], a[1] * b[1]);
    const fMul = (a, b) => mk(a[0] * b[0], a[1] * b[1]);
    const fDiv = (a, b) => mk(a[0] * b[1], a[1] * b[0]);

    const M = elements.map((el) => {
      const row = [];
      for (const f of lhsParsed) row.push(mk(BigInt(f[el] || 0)));
      for (const f of rhsParsed) row.push(mk(-BigInt(f[el] || 0)));
      return row;
    });

    // RREF
    let pivotRow = 0;
    const pivotCols = [];
    for (let col = 0; col < nCols && pivotRow < nRows; col++) {
      let r = pivotRow;
      while (r < nRows && M[r][col][0] === 0n) r++;
      if (r === nRows) continue;
      [M[pivotRow], M[r]] = [M[r], M[pivotRow]];
      const pv = M[pivotRow][col];
      for (let c = col; c < nCols; c++) M[pivotRow][c] = fDiv(M[pivotRow][c], pv);
      for (let rr = 0; rr < nRows; rr++) {
        if (rr === pivotRow || M[rr][col][0] === 0n) continue;
        const factor = M[rr][col];
        for (let c = col; c < nCols; c++) M[rr][c] = fSub(M[rr][c], fMul(factor, M[pivotRow][c]));
      }
      pivotCols.push(col);
      pivotRow++;
    }

    const freeCols = [];
    for (let c = 0; c < nCols; c++) if (!pivotCols.includes(c)) freeCols.push(c);
    if (freeCols.length !== 1) {
      return { ok: false, error: "Could not find a unique positive stoichiometry solution for that equation." };
    }

    const freeC = freeCols[0];
    const sol = Array(nCols).fill(null).map(() => mk(0n));
    sol[freeC] = mk(1n);
    for (let idx = 0; idx < pivotCols.length; idx++) {
      const pCol = pivotCols[idx];
      sol[pCol] = mk(-M[idx][freeC][0], M[idx][freeC][1]);
    }

    let commonDen = 1n;
    for (const [_, d] of sol) {
      const g = (function bg(a, b) { while (b !== 0n) { const t = a % b; a = b; b = t; } return a === 0n ? 1n : a; })(commonDen, d);
      commonDen = (commonDen * d) / g;
    }
    let coeffs = sol.map(([n, d]) => Number((n * commonDen) / d));
    if (coeffs.some((v) => !Number.isFinite(v) || v <= 0)) {
      return { ok: false, error: "Equation requires missing reactant or product species to conserve mass." };
    }
    const gAll = coeffs.reduce((a, b) => gcd(a, b));
    coeffs = coeffs.map((v) => v / gAll);

    const lhsCoeffs = coeffs.slice(0, lhsRaw.length);
    const rhsCoeffs = coeffs.slice(lhsRaw.length);
    const fmtSide = (species, cs) => species.map((sp, idx) => (cs[idx] === 1 ? sp : `${cs[idx]}${sp}`)).join(" + ");
    const atomBalance = {};
    for (const el of elements) {
      let lTot = 0, rTot = 0;
      lhsParsed.forEach((f, idx) => { lTot += (f[el] || 0) * lhsCoeffs[idx]; });
      rhsParsed.forEach((f, idx) => { rTot += (f[el] || 0) * rhsCoeffs[idx]; });
      atomBalance[el] = { reactants: lTot, products: rTot, balanced: lTot === rTot };
    }
    const molarMass = (parsed) => Object.entries(parsed).reduce((acc, [el, c]) => acc + (ATOMIC_MASS[el] || 0) * c, 0);
    return {
      ok: true,
      lhsSpecies: lhsRaw,
      rhsSpecies: rhsRaw,
      lhsCoeffs,
      rhsCoeffs,
      balancedText: `${fmtSide(lhsRaw, lhsCoeffs)} → ${fmtSide(rhsRaw, rhsCoeffs)}`,
      atomBalance,
      lhsMolarMasses: lhsParsed.map(molarMass),
      rhsMolarMasses: rhsParsed.map(molarMass),
    };
  }

  // Interactive Periodic Table dataset (Elements 1-36 + key classic heavy elements)
  const PERIODIC_ELEMENTS = [
    { z: 1, sym: "H", name: "Hydrogen", mass: 1.008, family: "Nonmetal", col: 1, row: 1, en: 2.20, shells: [1], cfg: "1s¹" },
    { z: 2, sym: "He", name: "Helium", mass: 4.003, family: "Noble Gas", col: 18, row: 1, en: null, shells: [2], cfg: "1s²" },
    { z: 3, sym: "Li", name: "Lithium", mass: 6.94, family: "Alkali Metal", col: 1, row: 2, en: 0.98, shells: [2, 1], cfg: "[He] 2s¹" },
    { z: 4, sym: "Be", name: "Beryllium", mass: 9.012, family: "Alkaline Earth", col: 2, row: 2, en: 1.57, shells: [2, 2], cfg: "[He] 2s²" },
    { z: 5, sym: "B", name: "Boron", mass: 10.81, family: "Metalloid", col: 13, row: 2, en: 2.04, shells: [2, 3], cfg: "[He] 2s² 2p¹" },
    { z: 6, sym: "C", name: "Carbon", mass: 12.011, family: "Nonmetal", col: 14, row: 2, en: 2.55, shells: [2, 4], cfg: "[He] 2s² 2p²" },
    { z: 7, sym: "N", name: "Nitrogen", mass: 14.007, family: "Nonmetal", col: 15, row: 2, en: 3.04, shells: [2, 5], cfg: "[He] 2s² 2p³" },
    { z: 8, sym: "O", name: "Oxygen", mass: 15.999, family: "Nonmetal", col: 16, row: 2, en: 3.44, shells: [2, 6], cfg: "[He] 2s² 2p⁴" },
    { z: 9, sym: "F", name: "Fluorine", mass: 18.998, family: "Halogen", col: 17, row: 2, en: 3.98, shells: [2, 7], cfg: "[He] 2s² 2p⁵" },
    { z: 10, sym: "Ne", name: "Neon", mass: 20.18, family: "Noble Gas", col: 18, row: 2, en: null, shells: [2, 8], cfg: "[He] 2s² 2p⁶" },
    { z: 11, sym: "Na", name: "Sodium", mass: 22.99, family: "Alkali Metal", col: 1, row: 3, en: 0.93, shells: [2, 8, 1], cfg: "[Ne] 3s¹" },
    { z: 12, sym: "Mg", name: "Magnesium", mass: 24.305, family: "Alkaline Earth", col: 2, row: 3, en: 1.31, shells: [2, 8, 2], cfg: "[Ne] 3s²" },
    { z: 13, sym: "Al", name: "Aluminum", mass: 26.982, family: "Post-Transition", col: 13, row: 3, en: 1.61, shells: [2, 8, 3], cfg: "[Ne] 3s² 3p¹" },
    { z: 14, sym: "Si", name: "Silicon", mass: 28.085, family: "Metalloid", col: 14, row: 3, en: 1.90, shells: [2, 8, 4], cfg: "[Ne] 3s² 3p²" },
    { z: 15, sym: "P", name: "Phosphorus", mass: 30.974, family: "Nonmetal", col: 15, row: 3, en: 2.19, shells: [2, 8, 5], cfg: "[Ne] 3s² 3p³" },
    { z: 16, sym: "S", name: "Sulfur", mass: 32.06, family: "Nonmetal", col: 16, row: 3, en: 2.58, shells: [2, 8, 6], cfg: "[Ne] 3s² 3p⁴" },
    { z: 17, sym: "Cl", name: "Chlorine", mass: 35.45, family: "Halogen", col: 17, row: 3, en: 3.16, shells: [2, 8, 7], cfg: "[Ne] 3s² 3p⁵" },
    { z: 18, sym: "Ar", name: "Argon", mass: 39.948, family: "Noble Gas", col: 18, row: 3, en: null, shells: [2, 8, 8], cfg: "[Ne] 3s² 3p⁶" },
    { z: 19, sym: "K", name: "Potassium", mass: 39.098, family: "Alkali Metal", col: 1, row: 4, en: 0.82, shells: [2, 8, 8, 1], cfg: "[Ar] 4s¹" },
    { z: 20, sym: "Ca", name: "Calcium", mass: 40.078, family: "Alkaline Earth", col: 2, row: 4, en: 1.00, shells: [2, 8, 8, 2], cfg: "[Ar] 4s²" },
    { z: 21, sym: "Sc", name: "Scandium", mass: 44.956, family: "Transition Metal", col: 3, row: 4, en: 1.36, shells: [2, 8, 9, 2], cfg: "[Ar] 3d¹ 4s²" },
    { z: 22, sym: "Ti", name: "Titanium", mass: 47.867, family: "Transition Metal", col: 4, row: 4, en: 1.54, shells: [2, 8, 10, 2], cfg: "[Ar] 3d² 4s²" },
    { z: 23, sym: "V", name: "Vanadium", mass: 50.942, family: "Transition Metal", col: 5, row: 4, en: 1.63, shells: [2, 8, 11, 2], cfg: "[Ar] 3d³ 4s²" },
    { z: 24, sym: "Cr", name: "Chromium", mass: 51.996, family: "Transition Metal", col: 6, row: 4, en: 1.66, shells: [2, 8, 13, 1], cfg: "[Ar] 3d⁵ 4s¹" },
    { z: 25, sym: "Mn", name: "Manganese", mass: 54.938, family: "Transition Metal", col: 7, row: 4, en: 1.55, shells: [2, 8, 13, 2], cfg: "[Ar] 3d⁵ 4s²" },
    { z: 26, sym: "Fe", name: "Iron", mass: 55.845, family: "Transition Metal", col: 8, row: 4, en: 1.83, shells: [2, 8, 14, 2], cfg: "[Ar] 3d⁶ 4s²" },
    { z: 27, sym: "Co", name: "Cobalt", mass: 58.933, family: "Transition Metal", col: 9, row: 4, en: 1.88, shells: [2, 8, 15, 2], cfg: "[Ar] 3d⁷ 4s²" },
    { z: 28, sym: "Ni", name: "Nickel", mass: 58.693, family: "Transition Metal", col: 10, row: 4, en: 1.91, shells: [2, 8, 16, 2], cfg: "[Ar] 3d⁸ 4s²" },
    { z: 29, sym: "Cu", name: "Copper", mass: 63.546, family: "Transition Metal", col: 11, row: 4, en: 1.90, shells: [2, 8, 18, 1], cfg: "[Ar] 3d¹⁰ 4s¹" },
    { z: 30, sym: "Zn", name: "Zinc", mass: 65.38, family: "Transition Metal", col: 12, row: 4, en: 1.65, shells: [2, 8, 18, 2], cfg: "[Ar] 3d¹⁰ 4s²" },
    { z: 31, sym: "Ga", name: "Gallium", mass: 69.723, family: "Post-Transition", col: 13, row: 4, en: 1.81, shells: [2, 8, 18, 3], cfg: "[Ar] 3d¹⁰ 4s² 4p¹" },
    { z: 32, sym: "Ge", name: "Germanium", mass: 72.63, family: "Metalloid", col: 14, row: 4, en: 2.01, shells: [2, 8, 18, 4], cfg: "[Ar] 3d¹⁰ 4s² 4p²" },
    { z: 33, sym: "As", name: "Arsenic", mass: 74.922, family: "Metalloid", col: 15, row: 4, en: 2.18, shells: [2, 8, 18, 5], cfg: "[Ar] 3d¹⁰ 4s² 4p³" },
    { z: 34, sym: "Se", name: "Selenium", mass: 78.971, family: "Nonmetal", col: 16, row: 4, en: 2.55, shells: [2, 8, 18, 6], cfg: "[Ar] 3d¹⁰ 4s² 4p⁴" },
    { z: 35, sym: "Br", name: "Bromine", mass: 79.904, family: "Halogen", col: 17, row: 4, en: 2.96, shells: [2, 8, 18, 7], cfg: "[Ar] 3d¹⁰ 4s² 4p⁵" },
    { z: 36, sym: "Kr", name: "Krypton", mass: 83.798, family: "Noble Gas", col: 18, row: 4, en: 3.00, shells: [2, 8, 18, 8], cfg: "[Ar] 3d¹⁰ 4s² 4p⁶" },
    { z: 47, sym: "Ag", name: "Silver", mass: 107.87, family: "Transition Metal", col: 11, row: 5, en: 1.93, shells: [2, 8, 18, 18, 1], cfg: "[Kr] 4d¹⁰ 5s¹" },
    { z: 53, sym: "I", name: "Iodine", mass: 126.90, family: "Halogen", col: 17, row: 5, en: 2.66, shells: [2, 8, 18, 18, 7], cfg: "[Kr] 4d¹⁰ 5s² 5p⁵" },
    { z: 54, sym: "Xe", name: "Xenon", mass: 131.29, family: "Noble Gas", col: 18, row: 5, en: 2.60, shells: [2, 8, 18, 18, 8], cfg: "[Kr] 4d¹⁰ 5s² 5p⁶" },
    { z: 78, sym: "Pt", name: "Platinum", mass: 195.08, family: "Transition Metal", col: 10, row: 6, en: 2.28, shells: [2, 8, 18, 32, 17, 1], cfg: "[Xe] 4f¹⁴ 5d⁹ 6s¹" },
    { z: 79, sym: "Au", name: "Gold", mass: 196.97, family: "Transition Metal", col: 11, row: 6, en: 2.54, shells: [2, 8, 18, 32, 18, 1], cfg: "[Xe] 4f¹⁴ 5d¹⁰ 6s¹" },
    { z: 82, sym: "Pb", name: "Lead", mass: 207.2, family: "Post-Transition", col: 14, row: 6, en: 2.33, shells: [2, 8, 18, 32, 18, 4], cfg: "[Xe] 4f¹⁴ 5d¹⁰ 6s² 6p²" },
  ];

  // Exact analytical acid-base titration curve solver
  function computeTitrationPH(system, volBaseMl, molarityAnalyte = 0.10, volAnalyteMl = 25.0, molarityTitrant = 0.10) {
    const Va = volAnalyteMl / 1000;
    const Vb = Math.max(0, volBaseMl) / 1000;
    const Vtot = Math.max(1e-6, Va + Vb);
    const molesA = molarityAnalyte * Va;
    const molesB = molarityTitrant * Vb;
    const eqVolMl = (molesA / molarityTitrant) * 1000;

    if (system === "weak_acid_strong_base") {
      // CH3COOH (pKa = 4.76) titrated with NaOH
      const Ka = 1.75e-5;
      const pKa = -Math.log10(Ka);
      const Kw = 1e-14;
      if (Vb <= 1e-9) {
        const H = 0.5 * (-Ka + Math.sqrt(Ka * Ka + 4 * Ka * molarityAnalyte));
        return { pH: -Math.log10(H), eqVolMl, halfEqVolMl: eqVolMl / 2, pKa, region: "Initial Weak Acid" };
      }
      if (molesB < molesA - 1e-7) {
        const ratio = molesB / Math.max(1e-9, molesA - molesB);
        const pH = pKa + Math.log10(ratio);
        const inBuffer = Math.abs(pH - pKa) <= 1.0;
        return { pH, eqVolMl, halfEqVolMl: eqVolMl / 2, pKa, region: inBuffer ? "Henderson-Hasselbalch Buffer Zone" : "Pre-Equivalence Weak Acid" };
      }
      if (Math.abs(molesB - molesA) <= 1e-7) {
        const Kb = Kw / Ka;
        const cSalt = molesA / Vtot;
        const OH = Math.sqrt(Kb * cSalt);
        return { pH: 14 + Math.log10(OH), eqVolMl, halfEqVolMl: eqVolMl / 2, pKa, region: "Basic Equivalence Point (A⁻ Hydrolysis)" };
      }
      const excessOH = (molesB - molesA) / Vtot;
      return { pH: Math.min(13.95, 14 + Math.log10(excessOH)), eqVolMl, halfEqVolMl: eqVolMl / 2, pKa, region: "Excess Strong Base (OH⁻)" };
    }

    if (system === "weak_base_strong_acid") {
      // NH3 (pKb = 4.75) titrated with HCl
      const Kb = 1.78e-5;
      const pKb = -Math.log10(Kb);
      const Kw = 1e-14;
      if (Vb <= 1e-9) {
        const OH = 0.5 * (-Kb + Math.sqrt(Kb * Kb + 4 * Kb * molarityAnalyte));
        return { pH: 14 + Math.log10(OH), eqVolMl, halfEqVolMl: eqVolMl / 2, pKa: 14 - pKb, region: "Initial Weak Base (NH₃)" };
      }
      if (molesB < molesA - 1e-7) {
        const pOH = pKb + Math.log10(molesB / Math.max(1e-9, molesA - molesB));
        const pH = 14 - pOH;
        return { pH, eqVolMl, halfEqVolMl: eqVolMl / 2, pKa: 14 - pKb, region: Math.abs(pOH - pKb) <= 1.0 ? "NH₃ / NH₄⁺ Buffer Zone" : "Pre-Equivalence Weak Base" };
      }
      if (Math.abs(molesB - molesA) <= 1e-7) {
        const Ka = Kw / Kb;
        const H = Math.sqrt(Ka * (molesA / Vtot));
        return { pH: -Math.log10(H), eqVolMl, halfEqVolMl: eqVolMl / 2, pKa: 14 - pKb, region: "Acidic Equivalence Point (NH₄⁺)" };
      }
      const excessH = (molesB - molesA) / Vtot;
      return { pH: Math.max(0.3, -Math.log10(excessH)), eqVolMl, halfEqVolMl: eqVolMl / 2, pKa: 14 - pKb, region: "Excess Strong Acid (H⁺)" };
    }

    // Default: Strong Acid (HCl) + Strong Base (NaOH)
    if (Math.abs(molesA - molesB) <= 1e-7) {
      return { pH: 7.0, eqVolMl, halfEqVolMl: eqVolMl / 2, pKa: null, region: "Neutral Equivalence Point (pH = 7.00)" };
    }
    if (molesA > molesB) {
      const H = (molesA - molesB) / Vtot;
      return { pH: Math.max(0.3, -Math.log10(H)), eqVolMl, halfEqVolMl: eqVolMl / 2, pKa: null, region: "Strong Acid Excess (H⁺)" };
    }
    const OH = (molesB - molesA) / Vtot;
    return { pH: Math.min(13.95, 14 + Math.log10(OH)), eqVolMl, halfEqVolMl: eqVolMl / 2, pKa: null, region: "Strong Base Excess (OH⁻)" };
  }

  function indicatorColor(indicator, pH) {
    if (indicator === "phenolphthalein") {
      if (pH < 8.2) return { hex: "#dbeafe", alpha: 0.28, label: "Colorless (pH < 8.2)" };
      if (pH < 9.8) return { hex: "#f472b6", alpha: 0.58, label: "Pale Pink Endpoint" };
      return { hex: "#ec4899", alpha: 0.85, label: "Magenta (Basic)" };
    }
    if (indicator === "bromothymol") {
      if (pH < 6.0) return { hex: "#fbbf24", alpha: 0.78, label: "Yellow (Acidic)" };
      if (pH <= 7.6) return { hex: "#34d399", alpha: 0.78, label: "Emerald Green (Neutral Endpoint)" };
      return { hex: "#38bdf8", alpha: 0.82, label: "Sky Blue (Basic)" };
    }
    if (indicator === "methyl_orange") {
      if (pH < 3.1) return { hex: "#fb7185", alpha: 0.82, label: "Red (Strongly Acidic)" };
      if (pH <= 4.4) return { hex: "#fb923c", alpha: 0.80, label: "Orange Transition" };
      return { hex: "#facc15", alpha: 0.75, label: "Yellow (pH > 4.4)" };
    }
    // Universal indicator rainbow
    if (pH < 3) return { hex: "#ef4444", alpha: 0.82, label: "Strong Acid (Red)" };
    if (pH < 5) return { hex: "#f97316", alpha: 0.80, label: "Weak Acid (Orange)" };
    if (pH < 6.5) return { hex: "#eab308", alpha: 0.78, label: "Mildly Acidic (Yellow)" };
    if (pH <= 7.5) return { hex: "#22c55e", alpha: 0.80, label: "Neutral (Green)" };
    if (pH < 9.5) return { hex: "#06b6d4", alpha: 0.80, label: "Mildly Basic (Teal)" };
    if (pH < 11.5) return { hex: "#3b82f6", alpha: 0.82, label: "Basic (Blue)" };
    return { hex: "#a855f7", alpha: 0.85, label: "Strong Base (Violet)" };
  }

  const api = {
    PLANETS,
    simulateProjectile,
    analyzeOrbitState,
    stepOrbitVerlet,
    doubleSlitIntensity,
    parseFormula,
    balanceChemicalEquation,
    PERIODIC_ELEMENTS,
    computeTitrationPH,
    indicatorColor,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SpacePlantSTEM = api;
})(typeof window !== "undefined" ? window : globalThis);
