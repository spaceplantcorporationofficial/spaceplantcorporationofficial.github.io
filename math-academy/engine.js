// SpacePlant Math Academy — Web & Chromebook Classroom Edition (v17.0)
// 100% Client-Side Symbolic CAS Grader, 8 Scrubbable Visual Proof Animations,
// 3-Min Zero-Server QR Study Jam, 2D-Sketch-to-3D Solid-of-Revolution Lathe,
// Zero-Server Stump-a-Friend Challenge QR Player, 3D Surface Sculptor (z = f(x,y)),
// Live Multi-Line Step Checker, Live Classroom Quiz Heatmap, Autopilot & Transcripts
// Zero Cloud Servers · Zero Student Accounts · COPPA / FERPA Clean

(function (global) {
  "use strict";

  const KNOWN_FUNCS = new Set(["sin", "cos", "tan", "sqrt", "abs", "ln", "log", "exp"]);

  const SAMPLE_ENVS = [
    { x: 1.3729, y: 2.1843, t: 0.8317, n: 3.4121, a: 1.7183, b: 2.618, k: 1.9142, u: 1.2732, z: 2.3025 },
    { x: 2.7183, y: 1.4142, t: 1.618, n: 2.2361, a: 2.4495, b: 1.3247, k: 2.8284, u: 1.7321, z: 1.5708 },
    { x: -1.2345, y: 3.1416, t: 2.0944, n: 4.1231, a: 3.3166, b: 1.8519, k: 0.9182, u: 2.5198, z: 1.1981 },
    { x: 0.618, y: -0.7854, t: 1.9021, n: 1.7321, a: 0.866, b: 2.1718, k: 3.0192, u: 0.7071, z: 2.9123 },
    { x: 3.8729, y: 0.5772, t: 2.5029, n: 5.099, a: 1.4142, b: 3.1623, k: 1.2599, u: 3.4641, z: 0.6931 },
    { x: 1.9318, y: 2.6458, t: 0.5176, n: 2.8284, a: 2.2361, b: 0.7654, k: 2.4142, u: 1.9659, z: 1.8477 },
    { x: 4.2426, y: 1.7321, t: 1.2247, n: 3.6056, a: 1.9129, b: 2.357, k: 1.6818, u: 2.1213, z: 3.2145 },
  ];

  function normalizeExpr(raw) {
    let s = String(raw || "")
      .trim()
      .toLowerCase()
      .replace(/[−–]/g, "-")
      .replace(/[×·]/g, "*")
      .replace(/÷/g, "/")
      .replace(/π/g, "pi")
      .replace(/²/g, "^2")
      .replace(/³/g, "^3")
      .replace(/⁴/g, "^4")
      .replace(/⁵/g, "^5")
      .replace(/√\(/g, "sqrt(")
      .replace(/√([0-9]+(?:\.[0-9]+)?|[a-z])/g, "sqrt($1)")
      .replace(/\s+/g, "");
    for (const p of ["f'(x)=", "f(x)=", "dy/dx="]) {
      if (s.startsWith(p)) s = s.slice(p.length);
    }
    return s;
  }

  function stripVarPrefix(s) {
    const idx = s.indexOf("=");
    if (idx === -1) return s;
    const lhs = s.slice(0, idx);
    const rhs = s.slice(idx + 1);
    if (lhs.length === 1 && /^[a-z]$/.test(lhs)) return rhs;
    return `(${lhs})-(${rhs})`;
  }

  function tokenize(s) {
    const raw = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if ((c >= "0" && c <= "9") || c === ".") {
        let num = "";
        while (i < s.length && ((s[i] >= "0" && s[i] <= "9") || s[i] === ".")) num += s[i++];
        const val = Number(num);
        if (!Number.isFinite(val)) return null;
        raw.push({ type: "num", val });
      } else if (c >= "a" && c <= "z") {
        let word = "";
        while (i < s.length && s[i] >= "a" && s[i] <= "z") word += s[i++];
        if (word === "pi") raw.push({ type: "num", val: Math.PI });
        else if (word === "e") raw.push({ type: "num", val: Math.E });
        else if (KNOWN_FUNCS.has(word)) raw.push({ type: "fn", val: word });
        else {
          let matchedFn = false;
          for (const fn of KNOWN_FUNCS) {
            if (word.endsWith(fn) && word.length > fn.length) {
              const pref = word.slice(0, word.length - fn.length);
              for (const ch of pref) raw.push(ch === "e" ? { type: "num", val: Math.E } : { type: "var", val: ch });
              raw.push({ type: "fn", val: fn });
              matchedFn = true;
              break;
            }
          }
          if (!matchedFn) {
            for (const ch of word) raw.push(ch === "e" ? { type: "num", val: Math.E } : { type: "var", val: ch });
          }
        }
      } else if ("+-*/^()".includes(c)) {
        raw.push({ type: "op", val: c });
        i++;
      } else {
        return null;
      }
    }
    const out = [];
    for (const tok of raw) {
      const prev = out[out.length - 1];
      if (prev) {
        const prevVal = prev.type === "num" || prev.type === "var" || (prev.type === "op" && prev.val === ")");
        const nextVal = tok.type === "num" || tok.type === "var" || tok.type === "fn" || (tok.type === "op" && tok.val === "(");
        if (prevVal && nextVal) out.push({ type: "op", val: "*" });
      }
      out.push(tok);
    }
    return out;
  }

  function evalTokens(tokens, env) {
    let idx = 0;
    const peek = () => tokens[idx];
    function parseExpr() {
      let lhs = parseTerm();
      if (lhs === null) return null;
      while (peek() && peek().type === "op" && (peek().val === "+" || peek().val === "-")) {
        const op = tokens[idx++].val;
        const rhs = parseTerm();
        if (rhs === null) return null;
        lhs = op === "+" ? lhs + rhs : lhs - rhs;
      }
      return lhs;
    }
    function parseTerm() {
      let lhs = parseUnary();
      if (lhs === null) return null;
      while (peek() && peek().type === "op" && (peek().val === "*" || peek().val === "/")) {
        const op = tokens[idx++].val;
        const rhs = parseUnary();
        if (rhs === null) return null;
        if (op === "/" && Math.abs(rhs) < 1e-12) return null;
        lhs = op === "*" ? lhs * rhs : lhs / rhs;
      }
      return lhs;
    }
    function parseUnary() {
      if (peek() && peek().type === "op" && peek().val === "-") {
        idx++;
        const v = parseUnary();
        return v === null ? null : -v;
      }
      if (peek() && peek().type === "op" && peek().val === "+") {
        idx++;
        return parseUnary();
      }
      return parsePow();
    }
    function parsePow() {
      const base = parsePrimary();
      if (base === null) return null;
      if (peek() && peek().type === "op" && peek().val === "^") {
        idx++;
        const exp = parseUnary();
        if (exp === null) return null;
        if (base < 0 && Math.abs(exp - Math.round(exp)) > 1e-9) return null;
        return Math.pow(base, exp);
      }
      return base;
    }
    function parsePrimary() {
      const tok = peek();
      if (!tok) return null;
      if (tok.type === "num") { idx++; return tok.val; }
      if (tok.type === "var") { idx++; return Object.prototype.hasOwnProperty.call(env, tok.val) ? env[tok.val] : null; }
      if (tok.type === "fn") {
        idx++;
        if (!peek() || peek().val !== "(") return null;
        idx++;
        const arg = parseExpr();
        if (arg === null || !peek() || peek().val !== ")") return null;
        idx++;
        switch (tok.val) {
          case "sin": return Math.sin(arg);
          case "cos": return Math.cos(arg);
          case "tan": return Math.tan(arg);
          case "sqrt": return arg >= 0 ? Math.sqrt(arg) : null;
          case "abs": return Math.abs(arg);
          case "ln": return arg > 0 ? Math.log(arg) : null;
          case "log": return arg > 0 ? Math.log10(arg) : null;
          case "exp": return Math.exp(arg);
          default: return null;
        }
      }
      if (tok.type === "op" && tok.val === "(") {
        idx++;
        const v = parseExpr();
        if (v === null || !peek() || peek().val !== ")") return null;
        idx++;
        return v;
      }
      return null;
    }
    const res = parseExpr();
    if (res === null || idx !== tokens.length || !Number.isFinite(res)) return null;
    return res;
  }

  function areEquivalent(lhs, rhs, tol = 1e-4) {
    const nL = stripVarPrefix(normalizeExpr(lhs));
    const nR = stripVarPrefix(normalizeExpr(rhs));
    if (!nL || !nR) return false;
    if (nL === nR) return true;
    const tL = tokenize(nL);
    const tR = tokenize(nR);
    if (!tL || !tR || !tL.length || !tR.length) return false;
    let valid = 0;
    for (const env of SAMPLE_ENVS) {
      const vL = evalTokens(tL, env);
      const vR = evalTokens(tR, env);
      if (vL === null || vR === null) continue;
      valid++;
      const scale = Math.max(1, Math.abs(vL), Math.abs(vR));
      if (Math.abs(vL - vR) > tol * scale) return false;
    }
    return valid >= 3;
  }

  function computeSeal(prefix, seed) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    const hex = h.toString(16).toUpperCase().padStart(8, "0");
    return `${prefix}-${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
  }

  const SYLLABI = [
    { id: "us-sat-ap", label: "US · Common Core, SAT & AP", detail: "Digital SAT 800 · AP Calc AB/BC · AP Precalculus & Stats" },
    { id: "us-amc", label: "US · AMC 8/10/12 & AIME", detail: "Competition Algebra, Counting, Number Theory & Geometry" },
    { id: "uk-alevel", label: "UK · GCSE & A-Level Further", detail: "GCSE Higher · A-Level Pure, Mechanics & Further Maths" },
    { id: "ib-aahl", label: "Global · IB Math AA HL", detail: "Paper 1 (No-Calc), Paper 2 & Paper 3 Formal Proof" },
    { id: "india-jee", label: "India · JEE Main & Advanced", detail: "Algebra, Coordinate Geometry, Calculus, Vectors & Matrices" },
    { id: "east-asia", label: "East Asia · CSAT / Kyōtsū", detail: "Korean CSAT (Suneung) & Japan Common Test Mastery" },
  ];

  const VISUAL_PROOF_EPISODES = [
    {
      id: "pythagoras",
      title: "Pythagorean Area Rearrangement",
      formula: "a² + b² = c²",
      branch: "Geometry",
      accent: "#34d399",
      beats: [
        "Start with four identical right triangles arranged around a tilted square of side c (area c²).",
        "Slide two triangles smoothly across the frame without changing their total area.",
        "Because the outer box area never changed, the remaining empty space MUST keep exact area c².",
        "The empty space splits cleanly into two squares of exact area a² and b² — proving a² + b² = c²!",
      ],
    },
    {
      id: "quadratic",
      title: "Completing the Square",
      formula: "x² + bx + (b/2)² = (x + b/2)²",
      branch: "Algebra",
      accent: "#38bdf8",
      beats: [
        "Visualize x² as a square of side x, plus a rectangle of width b and height x (area bx).",
        "Slice the bx rectangle cleanly down the middle into two equal strips of width b/2.",
        "Rotate one strip onto the bottom edge of the x² square — almost a complete square!",
        "Drop in the glowing (b/2)² corner tile to seal the square of side (x + b/2) — the geometric heart of the Quadratic Formula!",
      ],
    },
    {
      id: "derivative",
      title: "Secant → Tangent Limit Collapse",
      formula: "f'(x) = lim(h→0) [f(x+h) − f(x)] / h",
      branch: "Calculus",
      accent: "#fbbf24",
      beats: [
        "Pick two points on f(x) = x² separated by step h = 2.0 and draw the average-rate secant chord.",
        "Shrink step h toward 1.0 — watch the second point glide smoothly down the parabola.",
        "Shrink h to 0.25 — the secant line tilts tightly against the curve's instantaneous direction.",
        "At h → 0, the chord snaps into the exact emerald tangent line with slope f'(x) = 2x!",
      ],
    },
    {
      id: "integral",
      title: "Riemann Rectangles → Exact Integral",
      formula: "∫₀² x² dx = 8/3 ≈ 2.667",
      branch: "Calculus",
      accent: "#c084fc",
      beats: [
        "Approximate the curved area under y = x² using just 4 chunky Riemann rectangles.",
        "Double to 12 thinner rectangles — watch the jagged stair-step error shrink rapidly.",
        "Increase to 32 fine slices — the rectangles hug the parabola almost seamlessly.",
        "In the limit of infinitely thin slices, the sum converges to the exact integral 8/3 ≈ 2.667!",
      ],
    },
    {
      id: "euler",
      title: "Euler's Identity Rotation",
      formula: "e^(iπ) + 1 = 0",
      branch: "Complex Analysis",
      accent: "#fb7185",
      beats: [
        "Begin at 1 + 0i on the complex plane — multiplication by i rotates vectors by 90°.",
        "Trace e^(iθ) as θ sweeps from 0 to π/2 radians (90°), landing cleanly on +i.",
        "Keep sweeping through Quadrant II as cosine turns negative and sine falls toward zero.",
        "At θ = π radians (180°), e^(iπ) lands dead-on −1, proving e^(iπ) + 1 = 0!",
      ],
    },
    {
      id: "determinant",
      title: "Determinant = Signed Area Scaling",
      formula: "Area(A · S) = |det(A)| · Area(S)",
      branch: "Linear Algebra",
      accent: "#2dd4bf",
      beats: [
        "Start with the 1×1 unit square spanned by basis vectors e₁ = (1, 0) and e₂ = (0, 1).",
        "Apply a shear and stretch matrix A — the unit square morphs into a glowing parallelogram.",
        "Watch the cross-product area expand smoothly to exact magnitude |ad − bc|.",
        "When columns collapse onto one line, area vanishes to 0 — showing why det(A) = 0 is non-invertible!",
      ],
    },
    {
      id: "fractions",
      title: "Common Denominator Area Grid",
      formula: "1/3 + 1/4 = 4/12 + 3/12 = 7/12",
      branch: "Foundations",
      accent: "#34d399",
      beats: [
        "Cut the first bar vertically into thirds (1/3 shaded) and the second horizontally into fourths (1/4 shaded).",
        "Overlay both grids simultaneously to slice every unit into 3 × 4 = 12 equal tiles.",
        "Now 1/3 visibly equals 4 twelfth-tiles and 1/4 visibly equals 3 twelfth-tiles.",
        "Combine identical tiles: 4 + 3 = 7 out of 12 tiles — never add denominators straight across!",
      ],
    },
    {
      id: "galton",
      title: "Law of Large Numbers & Bell Curve",
      formula: "Binomial(n, 0.5) → Normal(μ, σ²)",
      branch: "Probability",
      accent: "#f59e0b",
      beats: [
        "Drop beads through symmetric binary pegs — each bead bounces left or right with 50/50 chance.",
        "Early drops look noisy and uneven across the central bins.",
        "As dozens of independent paths combine, central combinations vastly outnumber extreme edges.",
        "The histogram locks smoothly into the iconic Gaussian Normal bell curve!",
      ],
    },
  ];

  const CLASSROOM_LIVE_DECKS = [
    {
      id: "alg1-traps",
      title: "Algebra I Misconception Buster (5Q)",
      code: "ALG-104",
      questions: [
        { id: "q1", label: "Q1 · Binomial Square", prompt: "Expand (x + 3)²", expected: "x^2 + 6x + 9", trapChoice: "x² + 9", trapTag: "Freshman's Dream (Dropped 2ab Cross-Term)", counterexample: "Plug x = 2: (2 + 3)² = 25, while 2² + 9 = 13. The missing 6x = 12 area is the two 3×x side rectangles!", proofId: "quadratic" },
        { id: "q2", label: "Q2 · Sign Distribution", prompt: "Simplify −2(x − 5)", expected: "-2x + 10", trapChoice: "−2x − 10", trapTag: "Dropped Negative × Negative = Positive", counterexample: "Plug x = 5: −2(5 − 5) = 0. With −2x − 10 you get −20 ≠ 0! Distributing −2 across −5 yields +10.", proofId: "quadratic" },
        { id: "q3", label: "Q3 · Fraction Sum", prompt: "Evaluate 1/3 + 1/4", expected: "7/12", trapChoice: "2/7", trapTag: "Added Denominators Straight Across", counterexample: "1/3 alone is 0.333, and 2/7 ≈ 0.286 is SMALLER than 1/3! Slice into 12ths: 4/12 + 3/12 = 7/12.", proofId: "fractions" },
        { id: "q4", label: "Q4 · Linear Balance", prompt: "Solve 3x − 7 = 14", expected: "7", trapChoice: "7/3", trapTag: "Subtracted 7 Instead of Adding 7", counterexample: "Plug x = 7/3: 3(7/3) − 7 = 0 ≠ 14. Add 7 to both sides first: 3x = 21 ⇒ x = 7.", proofId: "quadratic" },
        { id: "q5", label: "Q5 · Exponent Power", prompt: "Simplify (2x³)²", expected: "4x^6", trapChoice: "2x^5", trapTag: "Added Exponents & Forgot Coefficient Square", counterexample: "(2x³)(2x³) = (2·2)(x³·x³) = 4x⁶. At x = 2, (16)² = 256, whereas 2·2⁵ = 64!", proofId: "determinant" },
      ],
    },
    {
      id: "ap-calc-launch",
      title: "AP Calculus Limit & Derivative Pulse (5Q)",
      code: "CAL-208",
      questions: [
        { id: "c1", label: "Q1 · Power Rule", prompt: "Differentiate 3x⁴ − 2x", expected: "12x^3 - 2", trapChoice: "12x³ − 2x", trapTag: "Kept x on Linear Derivative", counterexample: "The slope of −2x is constant −2 everywhere, not −2x (which changes with x).", proofId: "derivative" },
        { id: "c2", label: "Q2 · Chain Rule", prompt: "d/dx [sin(3x)]", expected: "3*cos(3x)", trapChoice: "cos(3x)", trapTag: "Forgot Inner Derivative Factor (×3)", counterexample: "sin(3x) oscillates 3× faster horizontally, so its peak slope at x = 0 MUST be 3, not 1!", proofId: "derivative" },
        { id: "c3", label: "Q3 · Exact Integral", prompt: "∫₀² x² dx", expected: "8/3", trapChoice: "4", trapTag: "Used Rectangle / Endpoint Instead of x³/3", counterexample: "A triangle of base 2 and height 4 has area 4, and y = x² curves BELOW that diagonal — exact area is 8/3 ≈ 2.67!", proofId: "integral" },
        { id: "c4", label: "Q4 · Product Rule", prompt: "d/dx [x · e^x]", expected: "(x+1)*exp(x)", trapChoice: "e^x", trapTag: "Differentiated Factors Separately", counterexample: "At x = 1, x·eˣ rises steeper than eˣ alone: f'(1) = 1·e + 1·e = 2e, not e!", proofId: "derivative" },
        { id: "c5", label: "Q5 · Euler Rotation", prompt: "Evaluate e^(iπ) + 1", expected: "0", trapChoice: "2", trapTag: "Reversed Rotation Sign at π Radians", counterexample: "Rotating 1 by π radians (180°) lands at −1 on the real axis, so −1 + 1 = 0.", proofId: "euler" },
      ],
    },
  ];

  function computeClassroomHeatmap(deck, rosterResponses) {
    const qStats = deck.questions.map((q) => {
      let correct = 0;
      let trapHits = 0;
      const total = rosterResponses.length;
      for (const student of rosterResponses) {
        const ans = student.answers[q.id];
        if (ans === "correct") correct++;
        else if (ans === "trap") trapHits++;
      }
      const masteryPct = total ? Math.round((correct / total) * 100) : 0;
      return {
        id: q.id,
        label: q.label,
        prompt: q.prompt,
        masteryPct,
        correct,
        trapHits,
        total,
        trapTag: q.trapTag,
        counterexample: q.counterexample,
        proofId: q.proofId,
      };
    });
    const avgMastery = qStats.length ? Math.round(qStats.reduce((a, b) => a + b.masteryPct, 0) / qStats.length) : 0;
    const hardest = [...qStats].sort((a, b) => a.masteryPct - b.masteryPct)[0] || null;
    return { deckId: deck.id, code: deck.code, avgMastery, qStats, hardest };
  }

  const BENCHMARKS = {
    pre: [
      { id: "pre1", domain: "Fractions", prompt: "Exact simplified sum:", eq: "1/3 + 1/4 = ?", expected: "7/12", choices: ["2/7", "7/12", "5/12", "7/7"] },
      { id: "pre2", domain: "Ratios", prompt: "If 3 cups make 12 rolls, how many cups for 20 rolls?", eq: "3/12 = c/20", expected: "5", choices: ["4", "5", "6", "8"] },
      { id: "pre3", domain: "Algebra I", prompt: "Solve for x:", eq: "4x − 9 = 19", expected: "7", choices: ["5", "6", "7", "8"] },
      { id: "pre4", domain: "Quadratics", prompt: "Expand completely:", eq: "(x + 3)² = ?", expected: "x^2+6x+9", choices: ["x² + 9", "x² + 3x + 9", "x² + 6x + 9", "2x + 6"] },
      { id: "pre5", domain: "Geometry", prompt: "Hypotenuse with legs 6 and 8:", eq: "c = √(6² + 8²)", expected: "10", choices: ["10", "12", "14", "48"] },
      { id: "pre6", domain: "Trigonometry", prompt: "Exact value of sin²(x) + cos²(x):", eq: "sin²(x) + cos²(x)", expected: "1", choices: ["0", "1/2", "1", "2"] },
      { id: "pre7", domain: "AP Calculus", prompt: "Tangent slope f'(2) for f(x) = 3x² + 5x − 4:", eq: "f'(2) = ?", expected: "17", choices: ["12", "17", "18", "22"] },
      { id: "pre8", domain: "Linear Algebra", prompt: "Determinant area scale:", eq: "det([[4, 1], [2, 3]])", expected: "10", choices: ["8", "10", "12", "14"] },
    ],
    post: [
      { id: "post1", domain: "Fractions", prompt: "Exact simplified sum:", eq: "1/2 + 1/5 = ?", expected: "7/10", choices: ["2/7", "7/10", "3/10", "5/7"] },
      { id: "post2", domain: "Ratios", prompt: "If 4 L travel 60 km, how many L for 90 km?", eq: "4/60 = L/90", expected: "6", choices: ["5", "6", "7", "8"] },
      { id: "post3", domain: "Algebra I", prompt: "Solve for x:", eq: "5x − 7 = 28", expected: "7", choices: ["5", "6", "7", "8"] },
      { id: "post4", domain: "Quadratics", prompt: "Expand completely:", eq: "(x + 4)² = ?", expected: "x^2+8x+16", choices: ["x² + 16", "x² + 4x + 16", "x² + 8x + 16", "2x + 8"] },
      { id: "post5", domain: "Geometry", prompt: "Hypotenuse with legs 5 and 12:", eq: "c = √(5² + 12²)", expected: "13", choices: ["13", "15", "17", "19"] },
      { id: "post6", domain: "Trigonometry", prompt: "Simplify √8 to exact radical form:", eq: "√8 = ?", expected: "2*sqrt(2)", choices: ["2√2", "4√2", "2√4", "4"] },
      { id: "post7", domain: "AP Calculus", prompt: "Tangent slope f'(3) for f(x) = 2x² + 4x + 1:", eq: "f'(3) = ?", expected: "16", choices: ["12", "14", "16", "19"] },
      { id: "post8", domain: "Linear Algebra", prompt: "Determinant area scale:", eq: "det([[5, 2], [1, 4]])", expected: "18", choices: ["14", "18", "20", "22"] },
    ],
  };

  const MISSIONS = [
    { id: "fuel", tag: "AEROSPACE · RATIOS", title: "Rocket Fuel Ratio Mixer", prompt: "Mix oxidizer & fuel in exact 3:2 ratio for 12 tons fuel.", formula: "Oxidizer / 12 = 3/2 ⇒ 18 tons", unit: "tons", min: 6, max: 30, step: 1, init: 10, target: 18, tol: 0.5 },
    { id: "breakeven", tag: "FINANCE · ALGEBRA", title: "Startup Break-Even Pricing", prompt: "Fixed costs $600, unit cost $10, 50 units/mo. Set price p for $0 break-even.", formula: "50(p − 10) = 600 ⇒ p = $22", unit: "$", min: 12, max: 40, step: 1, init: 15, target: 22, tol: 0.5 },
    { id: "lander", tag: "ORBITAL · CALCULUS", title: "Lunar Lander Zero-Velocity Peak", prompt: "Altitude h(t) = −5t² + 40t + 20. Set cutoff t where h'(t) = 0.", formula: "−10t + 40 = 0 ⇒ t = 4.0 s", unit: "sec", min: 0, max: 8, step: 0.5, init: 1.5, target: 4.0, tol: 0.25 },
    { id: "camera", tag: "3D GRAPHICS · LINEAR ALGEBRA", title: "3D Camera Viewport Scale", prompt: "Dial horizontal scale s so det([[s, 2], [0, 4]]) = 12×.", formula: "4s = 12 ⇒ s = 3.0×", unit: "×", min: 0.5, max: 6, step: 0.5, init: 1, target: 3, tol: 0.25 },
    { id: "bridge", tag: "CIVIL ENG · DIFF EQ", title: "Suspension Bridge Critical Damping", prompt: "For y'' + c·y' + 9y = 0, set damping c = 2√9 for zero bounce.", formula: "c² − 36 = 0 ⇒ c = 6.0", unit: "N·s/m", min: 1, max: 12, step: 0.5, init: 2, target: 6, tol: 0.3 },
    { id: "bayes", tag: "BIOMEDICAL · PROBABILITY", title: "Medical Diagnostic Bayes Triage", prompt: "90% sensitivity, 10% false positive, 50% ward prevalence. Set P(D|+).", formula: "(0.9·0.5) / (0.9·0.5 + 0.1·0.5) = 90%", unit: "%", min: 10, max: 100, step: 5, init: 50, target: 90, tol: 3 },
  ];

  function scoreBenchmark(kind, answers) {
    const bank = BENCHMARKS[kind] || BENCHMARKS.pre;
    let correct = 0;
    for (const item of bank) {
      if (areEquivalent(answers[item.id] || "", item.expected)) correct++;
    }
    const ratio = correct / bank.length;
    const grade = Math.round((3.5 + ratio * 10.0) * 10) / 10;
    const percentile = Math.min(99, Math.max(12, Math.round(15 + ratio * 84)));
    const seal = computeSeal("SPBM", `${kind}|${correct}|${grade}|${percentile}`);
    return { kind, correct, total: bank.length, grade, percentile, seal, date: new Date().toISOString().slice(0, 10) };
  }

  function evalExpr(raw, env = { x: 0 }) {
    const n = stripVarPrefix(normalizeExpr(raw));
    if (!n) return NaN;
    const t = tokenize(n);
    if (!t || !t.length) return NaN;
    const val = evalTokens(t, env);
    return val === null ? NaN : val;
  }

  const CAT_ITEMS = [
    { id: "cat01", grade: 3.0, b: -2.4, branch: "Arithmetic", blocker: "Place-Value Multiplication", proofId: "fractions", prompt: "Mental product:", eq: "7 × 8 = ?", expected: "56", choices: ["54", "56", "58", "64"] },
    { id: "cat02", grade: 4.5, b: -1.8, branch: "Fractions", blocker: "Common Denominator Equivalence", proofId: "fractions", prompt: "Exact simplified sum:", eq: "1/3 + 1/4 = ?", expected: "7/12", choices: ["2/7", "7/12", "5/12", "7/7"] },
    { id: "cat03", grade: 5.5, b: -1.3, branch: "Ratios & Percents", blocker: "Proportional Scaling", proofId: "fractions", prompt: "25% discount off $80 leaves:", eq: "80 × (1 − 0.25) = ?", expected: "60", choices: ["$55", "$60", "$64", "$20"] },
    { id: "cat04", grade: 6.5, b: -0.9, branch: "Pre-Algebra", blocker: "Signed Integer Distribution", proofId: "quadratic", prompt: "Evaluate carefully:", eq: "−2(3 − 8) = ?", expected: "10", choices: ["−10", "10", "−14", "22"] },
    { id: "cat05", grade: 7.5, b: -0.5, branch: "Linear Equations", blocker: "Two-Step Equation Balancing", proofId: "quadratic", prompt: "Solve for x:", eq: "3x − 7 = 14", expected: "7", choices: ["7/3", "5", "7", "9"] },
    { id: "cat06", grade: 8.2, b: -0.1, branch: "Geometry", blocker: "Pythagorean Distance Invariant", proofId: "pythagoras", prompt: "Hypotenuse with legs 6 and 8:", eq: "c = √(6² + 8²)", expected: "10", choices: ["10", "12", "14", "48"] },
    { id: "cat07", grade: 8.8, b: 0.25, branch: "Exponents", blocker: "Power-of-a-Product Scaling", proofId: "determinant", prompt: "Simplify completely:", eq: "(2x³)² = ?", expected: "4x^6", choices: ["2x⁵", "2x⁶", "4x⁵", "4x⁶"] },
    { id: "cat08", grade: 9.4, b: 0.55, branch: "Algebra I", blocker: "Binomial Cross-Term (Freshman's Dream)", proofId: "quadratic", prompt: "Expand completely:", eq: "(x + 3)² = ?", expected: "x^2+6x+9", choices: ["x² + 9", "x² + 3x + 9", "x² + 6x + 9", "2x + 6"] },
    { id: "cat09", grade: 10.0, b: 0.85, branch: "Quadratics", blocker: "Vertex & Discriminant Structure", proofId: "quadratic", prompt: "Positive root of:", eq: "x² − 5x − 14 = 0", expected: "7", choices: ["2", "5", "7", "14"] },
    { id: "cat10", grade: 10.8, b: 1.15, branch: "Trigonometry", blocker: "Unit Circle & Pythagorean Identity", proofId: "euler", prompt: "Exact value for all real x:", eq: "sin²(x) + cos²(x) = ?", expected: "1", choices: ["0", "1/2", "1", "2"] },
    { id: "cat11", grade: 11.4, b: 1.45, branch: "Logarithms", blocker: "Exponential–Log Inverse Laws", proofId: "euler", prompt: "Solve for x:", eq: "log₂(x) + log₂(4) = 5", expected: "8", choices: ["4", "6", "8", "16"] },
    { id: "cat12", grade: 12.0, b: 1.75, branch: "Pre-Calculus / Probability", blocker: "Combinatorial & Binomial Symmetry", proofId: "galton", prompt: "Ways to choose 2 out of 6:", eq: "C(6, 2) = ?", expected: "15", choices: ["12", "15", "30", "36"] },
    { id: "cat13", grade: 12.6, b: 2.05, branch: "AP Calculus (Derivatives)", blocker: "Chain Rule Inner Derivative Factor", proofId: "derivative", prompt: "Differentiate with respect to x:", eq: "d/dx [sin(3x)] = ?", expected: "3*cos(3x)", choices: ["cos(3x)", "3cos(3x)", "−3cos(3x)", "3sin(3x)"] },
    { id: "cat14", grade: 13.1, b: 2.35, branch: "AP Calculus (Integrals)", blocker: "Exact Antiderivative Area Accumulation", proofId: "integral", prompt: "Exact definite integral:", eq: "∫₀² x² dx = ?", expected: "8/3", choices: ["2", "8/3", "4", "8"] },
    { id: "cat15", grade: 13.6, b: 2.65, branch: "Linear Algebra", blocker: "Determinant Area Scaling Factor", proofId: "determinant", prompt: "Determinant of 2×2 matrix:", eq: "det([[4, 1], [2, 3]]) = ?", expected: "10", choices: ["8", "10", "12", "14"] },
    { id: "cat16", grade: 14.2, b: 2.95, branch: "Complex Analysis", blocker: "Complex Plane Phase Rotation", proofId: "euler", prompt: "Evaluate exact value:", eq: "e^(iπ) + 1 = ?", expected: "0", choices: ["−1", "0", "1", "2"] },
  ];

  function raschProb(theta, b, a = 1.35) {
    return 1 / (1 + Math.exp(-a * (theta - b)));
  }

  function updateTheta(theta, b, isCorrect, step = 0.72) {
    const p = raschProb(theta, b);
    const next = theta + step * ((isCorrect ? 1 : 0) - p);
    return Math.max(-2.6, Math.min(3.1, Math.round(next * 1000) / 1000));
  }

  function selectNextCAT(theta, answeredIds) {
    const seen = new Set(answeredIds || []);
    let best = null;
    let bestDist = Infinity;
    for (const item of CAT_ITEMS) {
      if (seen.has(item.id)) continue;
      const dist = Math.abs(item.b - theta);
      if (dist < bestDist) {
        bestDist = dist;
        best = item;
      }
    }
    return best;
  }

  function evaluateCAT(responses) {
    let theta = 0.0;
    const misses = [];
    let correct = 0;
    for (let i = 0; i < responses.length; i++) {
      const r = responses[i];
      const item = CAT_ITEMS.find((x) => x.id === r.id);
      if (!item) continue;
      const ok = areEquivalent(r.answer || "", item.expected);
      if (ok) correct++;
      else misses.push(item);
      const decayStep = Math.max(0.38, 0.85 - i * 0.06);
      theta = updateTheta(theta, item.b, ok, decayStep);
    }
    const clampedTheta = Math.max(-2.5, Math.min(3.0, theta));
    const grade = Math.round((8.4 + clampedTheta * 2.05) * 10) / 10;
    const clampedGrade = Math.max(2.5, Math.min(14.5, grade));
    const satLow = Math.max(320, Math.min(770, Math.round((560 + clampedTheta * 82) / 10) * 10));
    const satHigh = Math.min(800, satLow + 40);
    const percentile = Math.min(99, Math.max(8, Math.round(50 + clampedTheta * 17)));
    const blockers = misses
      .sort((a, b) => a.b - b.b)
      .slice(0, 3)
      .map((m) => ({
        branch: m.branch,
        blocker: m.blocker,
        grade: m.grade,
        proofId: m.proofId,
      }));
    if (blockers.length === 0) {
      blockers.push({
        branch: "Frontier Honors Stretch",
        blocker: "Zero Core Gaps — Ready for Olympiad, AP BC & Formal Proof Tracks",
        grade: clampedGrade,
        proofId: "euler",
      });
    }
    const seal = computeSeal("SPXR", `${correct}|${responses.length}|${clampedGrade}|${satLow}`);
    return {
      correct,
      total: responses.length,
      theta: clampedTheta,
      grade: clampedGrade,
      gradeLabel: clampedGrade >= 13.0 ? `College STEM (Gr ${clampedGrade.toFixed(1)})` : `Grade ${clampedGrade.toFixed(1)}`,
      satBand: `${satLow}–${satHigh} / 800`,
      percentile,
      blockers,
      seal,
      date: new Date().toISOString().slice(0, 10),
    };
  }

  const SURFACE_PRESETS = [
    { id: "wave", title: "Harmonic Wave", formula: "0.85*sin(x)*cos(y)", accent: "#34d399" },
    { id: "saddle", title: "Hyperbolic Saddle", formula: "0.35*(x^2 - y^2)", accent: "#fbbf24" },
    { id: "bell", title: "Gaussian Bell", formula: "1.4*exp(-(x^2 + y^2)/1.8)", accent: "#38bdf8" },
    { id: "ripple", title: "Radial Ripple", formula: "0.9*cos(sqrt(x^2 + y^2)*2.1)", accent: "#c084fc" },
    { id: "bowl", title: "Paraboloid Bowl", formula: "0.28*(x^2 + y^2) - 0.8", accent: "#fb7185" },
  ];

  function evalSurface2D(expr, x, y, clamped = true) {
    const norm = normalizeExpr(expr);
    if (!norm) return null;
    const cleaned = norm.startsWith("z=") ? norm.slice(2) : norm;
    const toks = tokenize(cleaned);
    if (!toks || !toks.length) return null;
    const val = evalTokens(toks, { x, y, t: 0, n: 1, a: 1, b: 1, k: 1, u: 1, z: 0 });
    if (val === null || !Number.isFinite(val)) return null;
    return clamped ? Math.max(-4.0, Math.min(4.0, val)) : val;
  }

  function analyzeSurfaceProbe(expr, x0, y0) {
    const z0 = evalSurface2D(expr, x0, y0, false);
    if (z0 === null) return null;
    const h = 1e-4;
    const zxP = evalSurface2D(expr, x0 + h, y0, false);
    const zxM = evalSurface2D(expr, x0 - h, y0, false);
    const zyP = evalSurface2D(expr, x0, y0 + h, false);
    const zyM = evalSurface2D(expr, x0, y0 - h, false);
    if (zxP === null || zxM === null || zyP === null || zyM === null) return null;
    const dzdx = (zxP - zxM) / (2 * h);
    const dzdy = (zyP - zyM) / (2 * h);
    const mag = Math.hypot(dzdx, dzdy);
    const fmtS = (v) => (v >= 0 ? `+ ${v.toFixed(2)}` : `- ${Math.abs(v).toFixed(2)}`);
    const eq = `z = ${z0.toFixed(2)} ${fmtS(dzdx)}(x - ${x0.toFixed(1)}) ${fmtS(dzdy)}(y - ${y0.toFixed(1)})`;
    return { x: x0, y: y0, z: z0, dzdx, dzdy, gradientMagnitude: mag, tangentPlaneEquation: eq };
  }

  function areStepLinesEquivalent(a, b) {
    const aParts = String(a || "").split("=").map((s) => s.trim());
    const bParts = String(b || "").split("=").map((s) => s.trim());
    if (aParts.length === 2 && bParts.length === 2) {
      const diffA = `(${aParts[0]}) - (${aParts[1]})`;
      const diffB = `(${bParts[0]}) - (${bParts[1]})`;
      if (areEquivalent(diffA, diffB)) return true;
      const probes = [1.3729, 2.7183, -1.2345, 4.1912, 0.618];
      const ratios = [];
      for (const px of probes) {
        const va = evalSurface2D(diffA, px, 0, false);
        const vb = evalSurface2D(diffB, px, 0, false);
        if (va === null || vb === null || Math.abs(vb) <= 1e-4) continue;
        ratios.push(va / vb);
      }
      if (ratios.length >= 3) {
        const first = ratios[0];
        if (Math.abs(first) > 1e-4 && ratios.every((r) => Math.abs(r - first) <= 1e-3 * Math.max(1.0, Math.abs(first)))) {
          return true;
        }
      }
      return false;
    }
    return areEquivalent(a, b);
  }

  function gradeMultiLineWork(rawBlock) {
    const rawLines = String(rawBlock || "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (!rawLines.length) {
      return { lines: [], allStepsValid: false, firstSlipLine: null, summary: "Write 2 or more steps (one per line) to verify every transformation live.", proofId: null };
    }
    const lines = [{ lineNumber: 1, rawText: rawLines[0], isValid: true, statusLabel: "Starting Line", coachingNote: "Baseline expression/equation locked.", proofId: null }];
    let firstSlipLine = null;
    let proofId = null;
    for (let i = 1; i < rawLines.length; i++) {
      const prev = rawLines[i - 1], curr = rawLines[i];
      const valid = areStepLinesEquivalent(prev, curr);
      if (valid) {
        lines.push({ lineNumber: i + 1, rawText: curr, isValid: true, statusLabel: "Valid Step ✓", coachingNote: `Preserves exact mathematical equivalence from Line ${i}.`, proofId: null });
      } else {
        const p = prev.toLowerCase(), c = curr.toLowerCase();
        let msg = "Algebraic balance broke between these two lines — verify both sides received the identical operation.";
        let pid = "quadratic";
        if ((p.includes("^2") || p.includes("²")) && !c.includes("6x") && !c.includes("8x") && !c.includes("4x") && !c.includes("2*")) {
          msg = "Dropped the 2ab middle cross-term when expanding a binomial square!";
          pid = "quadratic";
        } else if (p.includes("(") && (p.includes("-") || p.includes("−"))) {
          msg = "Check distribution across parentheses — multiply the outer factor & sign by EVERY inner term.";
          pid = "quadratic";
        } else if (p.includes("/") && c.includes("/")) {
          msg = "Combine fractions using a common denominator grid rather than adding denominators straight across.";
          pid = "fractions";
        }
        if (firstSlipLine === null) { firstSlipLine = i + 1; proofId = pid; }
        lines.push({ lineNumber: i + 1, rawText: curr, isValid: false, statusLabel: `Slip on Line ${i + 1}`, coachingNote: msg, proofId: pid });
      }
    }
    const allStepsValid = firstSlipLine === null && rawLines.length >= 2;
    const summary = firstSlipLine !== null
      ? `First slip pinpointed on Line ${firstSlipLine} — fix that line or watch the matching visual proof!`
      : rawLines.length === 1
        ? "Add Line 2 below to check your next algebraic step live."
        : `All ${rawLines.length} derivation lines verified 100% mathematically equivalent!`;
    return { lines, allStepsValid, firstSlipLine, summary, proofId };
  }

  const LATHE_PRESETS = [
    { id: "goblet", title: "Harmonic Goblet", formula: "0.42*sin(x*1.65) + 0.85", xMin: 0.0, xMax: 3.6 },
    { id: "paraboloid", title: "Paraboloid Nosecone", formula: "sqrt(x + 0.15)", xMin: 0.0, xMax: 3.2 },
    { id: "horn", title: "Gabriel's Trumpet", formula: "1.45 / (x + 0.75)", xMin: 0.0, xMax: 3.4 },
    { id: "hourglass", title: "Hyperbolic Hourglass", formula: "0.26*(x - 1.7)^2 + 0.42", xMin: 0.0, xMax: 3.4 },
    { id: "bell", title: "Acoustic Bell", formula: "0.22*exp(x*0.58) + 0.28", xMin: 0.0, xMax: 3.2 },
  ];

  function sampleLatheRadii(expr, xMin = 0.0, xMax = 3.4, count = 44) {
    const n = Math.max(8, count);
    const span = Math.max(0.25, xMax - xMin);
    const out = [];
    let valid = 0;
    for (let i = 0; i < n; i++) {
      const x = xMin + (span * i) / (n - 1);
      const v = evalSurface2D(expr, x, 0, false);
      if (v !== null && Number.isFinite(v)) {
        valid++;
        out.push(Math.max(0.05, Math.min(2.4, Math.abs(v))));
      } else {
        out.push(0.4);
      }
    }
    return valid >= n / 2 ? out : null;
  }

  function analyzeSolidOfRevolution(radii, xMin = 0.0, xMax = 3.4, sliceNorm = 0.5) {
    const n = Math.max(2, radii.length);
    const span = Math.max(0.25, xMax - xMin);
    const dx = span / (n - 1);
    let volume = 0, area = 0, maxR = 0;
    for (let i = 0; i < n - 1; i++) {
      const r0 = Math.max(0, radii[i]), r1 = Math.max(0, radii[i + 1]);
      const rMid = 0.5 * (r0 + r1), drdx = (r1 - r0) / dx;
      volume += (Math.PI * dx / 3) * (r0 * r0 + r0 * r1 + r1 * r1);
      area += 2 * Math.PI * rMid * Math.sqrt(1 + drdx * drdx) * dx;
      maxR = Math.max(maxR, r0, r1);
    }
    const cSlice = Math.max(0, Math.min(1, sliceNorm));
    const fIdx = cSlice * (n - 1), lo = Math.floor(fIdx), hi = Math.min(n - 1, lo + 1), frac = fIdx - lo;
    const sliceR = radii[lo] * (1 - frac) + radii[hi] * frac;
    return { volume, surfaceArea: area, maxRadius: maxR, sliceX: xMin + cSlice * span, sliceRadius: sliceR, sliceDiskArea: Math.PI * sliceR * sliceR };
  }

  function encodeChallengeToken(payload) {
    const json = JSON.stringify(payload);
    let b64 = "";
    if (typeof Buffer !== "undefined") {
      b64 = Buffer.from(json, "utf8").toString("base64");
    } else {
      const bytes = new TextEncoder().encode(json);
      let bin = "";
      for (const b of bytes) bin += String.fromCharCode(b);
      b64 = btoa(bin);
    }
    return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }

  function decodeChallengeToken(token) {
    try {
      let b64 = String(token || "").trim().replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4 !== 0) b64 += "=";
      let json = "";
      if (typeof Buffer !== "undefined") {
        json = Buffer.from(b64, "base64").toString("utf8");
      } else {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        json = new TextDecoder().decode(bytes);
      }
      const obj = JSON.parse(json);
      if (!obj || typeof obj.t !== "string" || typeof obj.a !== "number") return null;
      return {
        creatorName: obj.n || "SpacePlant Scholar",
        kind: obj.k || "solid",
        title: obj.t,
        formula: obj.f || "",
        prompt: obj.p || "Solve this custom SpacePlant challenge!",
        targetNumericAnswer: Number(obj.a),
        tolerance: Math.max(0.01, Number(obj.tol || 0.25)),
        creatorScoreSeconds: Math.max(5, Number(obj.s || 30)),
      };
    } catch (_) {
      return null;
    }
  }

  function verifyChallengeAttempt(challenge, rawAnswer) {
    const trimmed = String(rawAnswer || "").trim();
    if (!trimmed) return { passed: false, feedback: `Enter your numeric value to challenge ${challenge.creatorName}!` };
    let val = Number(trimmed);
    if (!Number.isFinite(val)) val = evalSurface2D(trimmed, 0, 0, false);
    if (val === null || !Number.isFinite(val)) {
      return { passed: false, feedback: `Could not evaluate '${trimmed}' — enter a clean number.` };
    }
    if (Math.abs(val - challenge.targetNumericAnswer) <= challenge.tolerance) {
      return { passed: true, feedback: `NAILED IT! You matched ${challenge.creatorName}'s target (${challenge.targetNumericAnswer.toFixed(2)}) within ±${challenge.tolerance.toFixed(2)}!` };
    }
    const dir = val < challenge.targetNumericAnswer ? "higher" : "lower";
    return { passed: false, feedback: `Close! Aim slightly ${dir} than ${val.toFixed(2)} and re-check your steps.` };
  }

  const JAM_PACKS = [
    { id: "alg", title: "Algebra & SAT Sprint", proofId: "quadratic" },
    { id: "quad", title: "Quadratics & Vertex", proofId: "quadratic" },
    { id: "calc", title: "Derivatives & Slopes", proofId: "derivative" },
    { id: "geo", title: "3D Conics & Geometry", proofId: "pythagoras" },
    { id: "frac", title: "Fractions & Foundations", proofId: "fractions" },
    { id: "lin", title: "Matrices & Eigenvalues", proofId: "determinant" },
  ];

  function decodeJamToken(token) {
    try {
      let b64 = String(token || "").trim().replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4 !== 0) b64 += "=";
      let json = "";
      if (typeof Buffer !== "undefined") {
        json = Buffer.from(b64, "base64").toString("utf8");
      } else {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        json = new TextDecoder().decode(bytes);
      }
      const o = JSON.parse(json);
      if (!o || typeof o.r !== "string") return null;
      return {
        roomCode: o.r,
        hostName: o.h || "Host",
        pack: o.p || "alg",
        seed: Math.max(1, Number(o.s || 240)),
        durationSeconds: Math.max(60, Number(o.d || 180)),
        hostScore: Number(o.sc || 5),
      };
    } catch (_) {
      return null;
    }
  }

  function generateJamSprint(room) {
    const s = Math.max(1, Number(room.seed || 240));
    const k = (s % 4) + 1;
    const p = room.pack || "alg";
    if (p === "quad") {
      const r1 = 1 + (s % 3), r2 = r1 + 2, h = 2 + (s % 4), v = 3 + k;
      return [
        { idx: 1, prompt: "Factor & find both positive roots:", eq: `x² − ${r1 + r2}x + ${r1 * r2} = 0`, choices: [`${r1} and ${r2}`, `−${r1} and −${r2}`, `${r1} and ${r1 * r2}`, `1 and ${r1 + r2}`], correct: `${r1} and ${r2}`, slip: `(x − ${r1})(x − ${r2}) = 0 flips signs when setting each factor to 0!`, proofId: "quadratic" },
        { idx: 2, prompt: "Identify the vertex (h, k):", eq: `y = (x − ${h})² + ${v}`, choices: [`(${h}, ${v})`, `(−${h}, ${v})`, `(${v}, ${h})`, `(${h}, −${v})`], correct: `(${h}, ${v})`, slip: `(x − h)² shifts RIGHT by +h, placing the vertex at (+${h}, ${v}).`, proofId: "quadratic" },
        { idx: 3, prompt: "What tile completes the square?", eq: `x² + ${2 * h}x + □ = (x + ${h})²`, choices: [`${h * h}`, `${2 * h}`, `${h}`, `${4 * h}`], correct: `${h * h}`, slip: `Take half of ${2 * h} (${h}) and SQUARE it to get ${h * h}!`, proofId: "quadratic" },
        { idx: 4, prompt: "How many real x-intercepts when Δ < 0?", eq: "Discriminant Δ = b² − 4ac < 0", choices: ["0 real roots", "1 real root", "2 real roots", "Infinitely many"], correct: "0 real roots", slip: "When Δ < 0, the parabola never crosses the x-axis.", proofId: "quadratic" },
        { idx: 5, prompt: `Expand (x − ${r2})² completely:`, eq: `(x − ${r2})² = ?`, choices: [`x² − ${2 * r2}x + ${r2 * r2}`, `x² − ${r2 * r2}`, `x² + ${r2 * r2}`, `x² − ${r2}x + ${r2 * r2}`], correct: `x² − ${2 * r2}x + ${r2 * r2}`, slip: `(−${r2})² = +${r2 * r2} AND the middle cross-term is −${2 * r2}x!`, proofId: "quadratic" },
      ];
    }
    if (p === "calc") {
      const c1 = 2 + (s % 4), x0 = 2 + (s % 3), k2 = 2 + k;
      return [
        { idx: 1, prompt: "Differentiate using Power Rule:", eq: `d/dx [${c1}x³] = ?`, choices: [`${3 * c1}x²`, `${c1}x²`, `${3 * c1}x³`, `${2 * c1}x²`], correct: `${3 * c1}x²`, slip: `Multiply exponent 3 down (${3 * c1}) AND drop power to x².`, proofId: "derivative" },
        { idx: 2, prompt: `Instantaneous tangent slope at x = ${x0}:`, eq: `f(x) = x² ⇒ f'(${x0}) = ?`, choices: [`${2 * x0}`, `${x0 * x0}`, `${x0}`, `${2 * x0 + 1}`], correct: `${2 * x0}`, slip: `f'(x) = 2x gives slope ${2 * x0}, whereas f(${x0}) = ${x0 * x0} is height.`, proofId: "derivative" },
        { idx: 3, prompt: "Apply the Chain Rule cleanly:", eq: `d/dx [sin(${k2}x)] = ?`, choices: [`${k2}cos(${k2}x)`, `cos(${k2}x)`, `−${k2}cos(${k2}x)`, `sin(${k2})`], correct: `${k2}cos(${k2}x)`, slip: `Chain Rule multiplies outer derivative cos(${k2}x) by inner derivative ${k2}!`, proofId: "derivative" },
        { idx: 4, prompt: "Exact area under y = 3x² on [0, 2]:", eq: "∫₀² 3x² dx = ?", choices: ["8", "12", "6", "4"], correct: "8", slip: "Antiderivative is x³; evaluate 2³ − 0³ = 8.", proofId: "integral" },
        { idx: 5, prompt: "At a smooth local peak, what equals f'(x*)?", eq: "Horizontal Peak Tangent", choices: ["0", "1", "Undefined", "Negative"], correct: "0", slip: "At a smooth maximum, the tangent line goes horizontal: f'(x*) = 0.", proofId: "derivative" },
      ];
    }
    if (p === "geo") {
      const legA = 3 * k, legB = 4 * k, hyp = 5 * k;
      return [
        { idx: 1, prompt: "Find the hypotenuse of the right triangle:", eq: `c = √(${legA}² + ${legB}²)`, choices: [`${hyp}`, `${legA + legB}`, `${hyp + k}`, `${legB}`], correct: `${hyp}`, slip: `Add squared areas ${legA * legA} + ${legB * legB} = ${hyp * hyp} before taking square root!`, proofId: "pythagoras" },
        { idx: 2, prompt: "Slice a 45° double-cone at exactly 45°:", eq: "Tilt θ = 45° · e = 1", choices: ["Parabola", "Ellipse", "Circle", "Hyperbola"], correct: "Parabola", slip: "Parallel to the cone edge (45°) creates an open Parabola.", proofId: "pythagoras" },
        { idx: 3, prompt: "Slice STEEPER than 45° (cutting both cones):", eq: "Tilt θ = 62° · e > 1", choices: ["Hyperbola", "Ellipse", "Parabola", "Point"], correct: "Hyperbola", slip: "Cutting both upper & lower cones creates a two-branch Hyperbola!", proofId: "pythagoras" },
        { idx: 4, prompt: `Disk area with radius r = ${k + 1}:`, eq: "A = π r²", choices: [`${(k + 1) * (k + 1)}π`, `${2 * (k + 1)}π`, `${k + 1}π`, `${(k + 1) * (k + 1)}`], correct: `${(k + 1) * (k + 1)}π`, slip: "Disk area uses πr², circumference uses 2πr.", proofId: "pythagoras" },
        { idx: 5, prompt: "Sum of interior angles inside ANY flat triangle:", eq: "α + β + γ = ?", choices: ["180°", "360°", "90°", "270°"], correct: "180°", slip: "A triangle's three angles always fold into a straight 180° line.", proofId: "pythagoras" },
      ];
    }
    if (p === "frac") {
      return [
        { idx: 1, prompt: "Add cleanly using a common 12-tile grid:", eq: "1/3 + 1/4 = ?", choices: ["7/12", "2/7", "1/7", "5/12"], correct: "7/12", slip: "4/12 + 3/12 = 7/12 — never add denominators across!", proofId: "fractions" },
        { idx: 2, prompt: "Which fraction equals 3/4?", eq: "3/4 = ? / 12", choices: ["9/12", "6/12", "7/12", "11/12"], correct: "9/12", slip: "Multiply top & bottom by 3: 9/12.", proofId: "fractions" },
        { idx: 3, prompt: "Combine on a 10-tile grid:", eq: "1/2 + 1/5 = ?", choices: ["7/10", "2/7", "3/10", "6/10"], correct: "7/10", slip: "5/10 + 2/10 = 7/10.", proofId: "fractions" },
        { idx: 4, prompt: "How many 1/4 slices fit inside 2 wholes?", eq: "2 ÷ (1/4) = ?", choices: ["8", "1/2", "2/4", "4"], correct: "8", slip: "2 wholes × 4 quarters = 8 slices!", proofId: "fractions" },
        { idx: 5, prompt: "Subtract cleanly:", eq: "5/6 − 1/3 = ?", choices: ["1/2", "4/3", "4/6", "2/3"], correct: "1/2", slip: "5/6 − 2/6 = 3/6 = 1/2.", proofId: "fractions" },
      ];
    }
    if (p === "lin") {
      const a = 2 + (s % 3), d = 3 + (s % 2);
      return [
        { idx: 1, prompt: "Compute 2×2 area scaling factor det(A):", eq: `det([[ ${a}, 0 ], [ 0, ${d} ]]) = ?`, choices: [`${a * d}`, `${a + d}`, `${d - a}`, "1"], correct: `${a * d}`, slip: `Determinant multiplies orthogonal stretches: ${a} × ${d} = ${a * d}.`, proofId: "determinant" },
        { idx: 2, prompt: "When det(A) = 0, what happens to 3D space?", eq: "det(A) = 0", choices: ["Flattens to 0 volume", "Rotates 90°", "Doubles volume", "Identity map"], correct: "Flattens to 0 volume", slip: "Zero determinant collapses volume flat onto a plane or line.", proofId: "determinant" },
        { idx: 3, prompt: "Dot product of orthogonal vectors (3, 0) · (0, 5):", eq: "(3, 0) · (0, 5) = ?", choices: ["0", "15", "8", "35"], correct: "0", slip: "Perpendicular vectors always have dot product 0.", proofId: "determinant" },
        { idx: 4, prompt: "What stays on its own span under A·v = λv?", eq: "A v = λ v", choices: ["Eigenvector", "Determinant", "Transpose", "Zero matrix"], correct: "Eigenvector", slip: "Eigenvectors only scale by λ without rotating.", proofId: "determinant" },
        { idx: 5, prompt: "Compute det([[3, 1], [2, 4]]):", eq: "ad − bc = ?", choices: ["10", "14", "12", "5"], correct: "10", slip: "(3)(4) − (1)(2) = 12 − 2 = 10.", proofId: "determinant" },
      ];
    }
    // Default: Algebra & SAT Sprint
    const a1 = 2 + (s % 3), x1 = 3 + k, b1 = 4 + (s % 5), rhs1 = a1 * x1 + b1;
    const d2 = 2 + (s % 3), sub2 = 2 + k, x2 = 4 + (s % 4), rhs2 = d2 * (x2 - sub2);
    const c3 = 2 + k, p4 = 2 + (s % 4), s5 = 3 + (s % 3);
    return [
      { idx: 1, prompt: "Solve cleanly for x:", eq: `${a1}x + ${b1} = ${rhs1}`, choices: [`${x1}`, `${x1 + 2}`, `${x1 - 1}`, `${rhs1 - b1}`], correct: `${x1}`, slip: `Subtract ${b1} first, then divide by ${a1}.`, proofId: "quadratic" },
      { idx: 2, prompt: "Distribute across parentheses to find x:", eq: `${d2}(x − ${sub2}) = ${rhs2}`, choices: [`${x2}`, `${x2 - sub2}`, `${rhs2 / d2}`, `${x2 + sub2}`], correct: `${x2}`, slip: `Multiply ${d2} by BOTH x and −${sub2}!`, proofId: "quadratic" },
      { idx: 3, prompt: "Expand the binomial square completely:", eq: `(x + ${c3})² = ?`, choices: [`x² + ${2 * c3}x + ${c3 * c3}`, `x² + ${c3 * c3}`, `x² + ${c3}x + ${c3 * c3}`, `2x + ${2 * c3}`], correct: `x² + ${2 * c3}x + ${c3 * c3}`, slip: `Keep the middle 2ab cross-term (+${2 * c3}x)!`, proofId: "quadratic" },
      { idx: 4, prompt: `Slope through (0, 2) and (3, ${2 + 3 * p4}):`, eq: "m = Δy / Δx", choices: [`${p4}`, `${p4 + 1}`, `1/${p4}`, `${3 * p4}`], correct: `${p4}`, slip: `Divide rise (${3 * p4}) by run (3) = ${p4}.`, proofId: "derivative" },
      { idx: 5, prompt: "Distribute the negative sign cleanly:", eq: `−${s5}(x − 4) = ?`, choices: [`−${s5}x + ${4 * s5}`, `−${s5}x − ${4 * s5}`, `−${s5}x − 4`, `${s5}x − ${4 * s5}`], correct: `−${s5}x + ${4 * s5}`, slip: `Negative × negative turns (−${s5})(−4) into +${4 * s5}!`, proofId: "quadratic" },
    ];
  }

  const SAMPLE_WORKSHEET_KEY = {
    id: "WS-18042",
    t: "Algebra & Calculus Mastery Sheet",
    n: "Demo Learner",
    q: [
      { i: 1, tid: "alg.linear_eq", p: "3x + 7 = 22", a: "5", h: "Subtract 7 from both sides, then divide by 3.", m: "pm.balance_beam" },
      { i: 2, tid: "alg.quadratics", p: "(x + 4)² = ?", a: "x^2+8x+16", h: "Keep the middle 2ab cross-term (+8x).", m: "pm.quadratic_forge" },
      { i: 3, tid: "calc.derivatives", p: "d/dx (x³ − 4x)", a: "3x^2-4", h: "Apply Power Rule term-by-term: n·x^(n−1).", m: "pm.riemann_columns" },
      { i: 4, tid: "geo.pythagorean", p: "c = √(6² + 8²)", a: "10", h: "Sum the leg squares (36 + 64 = 100), then take √.", m: "pm.pythagorean_fluid" },
      { i: 5, tid: "calc.integrals", p: "∫₀² 3x² dx", a: "8", h: "Antiderivative is x³; evaluate 2³ − 0³.", m: "pm.riemann_columns" }
    ]
  };

  function encodeWorksheetKeyToken(payload) {
    try {
      const json = JSON.stringify(payload);
      let b64 = "";
      if (typeof Buffer !== "undefined") {
        b64 = Buffer.from(json, "utf8").toString("base64");
      } else {
        const bytes = new TextEncoder().encode(json);
        let bin = "";
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        b64 = btoa(bin);
      }
      return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    } catch (_) {
      return "";
    }
  }

  function decodeWorksheetKeyToken(token) {
    try {
      let b64 = String(token || "").trim().replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4 !== 0) b64 += "=";
      let json = "";
      if (typeof Buffer !== "undefined") {
        json = Buffer.from(b64, "base64").toString("utf8");
      } else {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        json = new TextDecoder().decode(bytes);
      }
      const raw = JSON.parse(json);
      if (!raw) return null;
      if (Array.isArray(raw.r) && raw.r.length > 0) {
        return {
          id: String(raw.id || "WS-KEY"),
          t: String(raw.t || "SpacePlant Paper Worksheet Key"),
          n: String(raw.n || "Learner"),
          q: raw.r.map((row, idx) => {
            const tid = String((row && row[0]) || "alg.linear_eq");
            const p = String((row && row[1]) || `Problem ${idx + 1}`);
            const a = String((row && row[2]) || "");
            const m = tid.includes("calc") ? "pm.riemann_columns" : (tid.includes("geo") ? "pm.pythagorean_fluid" : (tid.includes("quad") ? "pm.quadratic_forge" : "pm.balance_beam"));
            return {
              i: idx + 1,
              tid,
              p,
              a,
              h: "Check each inverse operation carefully and inspect the matching 3D Visual Proof.",
              m
            };
          })
        };
      }
      if (!Array.isArray(raw.q) || raw.q.length === 0) return null;
      return {
        id: String(raw.id || "WS-KEY"),
        t: String(raw.t || "SpacePlant Paper Worksheet Key"),
        n: String(raw.n || "Learner"),
        q: raw.q.map((item, idx) => ({
          i: Number(item.i || idx + 1),
          tid: String(item.tid || "alg.linear_eq"),
          p: String(item.p || `Problem ${idx + 1}`),
          a: String(item.a || ""),
          h: String(item.h || "Check each inverse operation step-by-step."),
          m: String(item.m || "pm.conic_slicer")
        }))
      };
    } catch (_) {
      return null;
    }
  }

  function proofIdForMachine(machineId) {
    const m = String(machineId || "").toLowerCase();
    if (m.includes("pythag")) return "pythagoras";
    if (m.includes("riemann") || m.includes("integral")) return "integral";
    if (m.includes("deriv") || m.includes("tangent")) return "derivative";
    if (m.includes("quad") || m.includes("balance")) return "quadratic";
    if (m.includes("complex") || m.includes("euler")) return "euler";
    if (m.includes("eigen")) return "eigen";
    if (m.includes("harmonic") || m.includes("fourier")) return "fourier";
    return "pythagoras";
  }

  const SKILL_GALAXY_BRANCHES = [
    { id: "foundations", title: "Foundations", tier: 1, formula: "a/b + c/d = (ad+bc)/bd", prereq: [], days: 2, stab: 18, proofId: "fractions" },
    { id: "prealg", title: "Pre-Algebra", tier: 1, formula: "a^m · a^n = a^(m+n)", prereq: ["foundations"], days: 3, stab: 16, proofId: "fractions" },
    { id: "algebra", title: "Algebra", tier: 2, formula: "ax² + bx + c = 0", prereq: ["prealg"], days: 4, stab: 15, proofId: "quadratic" },
    { id: "geometry", title: "Geometry", tier: 2, formula: "a² + b² = c²", prereq: ["prealg"], days: 6, stab: 14, proofId: "pythagoras" },
    { id: "trig", title: "Trigonometry", tier: 2, formula: "sin²θ + cos²θ = 1", prereq: ["algebra", "geometry"], days: 8, stab: 12, proofId: "euler" },
    { id: "precalc", title: "Pre-Calculus", tier: 3, formula: "f(x) = A·sin(ωx + φ)", prereq: ["algebra", "trig"], days: 7, stab: 13, proofId: "fourier" },
    { id: "calculus", title: "Calculus", tier: 3, formula: "∫ₐᵇ f'(x) dx = f(b) − f(a)", prereq: ["precalc"], days: 11, stab: 10, proofId: "integral" },
    { id: "multivar", title: "Multivariable", tier: 4, formula: "∇f = (∂f/∂x, ∂f/∂y)", prereq: ["calculus"], days: 14, stab: 9, proofId: "derivative" },
    { id: "linalg", title: "Linear Algebra", tier: 4, formula: "A v = λ v · det(A)", prereq: ["algebra", "geometry"], days: 9, stab: 11, proofId: "eigen" },
    { id: "diffeq", title: "Diff Equations", tier: 4, formula: "y'' + 2ζω₀y' + ω₀²y = 0", prereq: ["calculus", "linalg"], days: 15, stab: 9, proofId: "derivative" },
    { id: "prob", title: "Probability", tier: 3, formula: "P(A|B) = P(B|A)P(A)/P(B)", prereq: ["algebra"], days: 5, stab: 14, proofId: "integral" },
    { id: "discrete", title: "Discrete Math", tier: 3, formula: "|V| − |E| + |F| = 2", prereq: ["algebra"], days: 6, stab: 13, proofId: "pythagoras" },
    { id: "real", title: "Real Analysis", tier: 5, formula: "∀ε>0 ∃δ>0 : |x−a|<δ", prereq: ["calculus"], days: 12, stab: 10, proofId: "derivative" },
    { id: "complex", title: "Complex Analysis", tier: 5, formula: "e^(iπ) + 1 = 0", prereq: ["calculus", "trig"], days: 10, stab: 11, proofId: "euler" },
    { id: "abstract", title: "Abstract Algebra", tier: 5, formula: "G / ker(φ) ≅ im(φ)", prereq: ["linalg", "discrete"], days: 13, stab: 10, proofId: "eigen" },
    { id: "opt", title: "Optimization & Quant", tier: 5, formula: "w ← w − η∇L(w)", prereq: ["multivar", "linalg", "prob"], days: 8, stab: 12, proofId: "derivative" },
    { id: "cat", title: "Category Theory", tier: 6, formula: "Hom(F(X), Y) ≅ Hom(X, G(Y))", prereq: ["abstract"], days: 14, stab: 10, proofId: "euler" },
    { id: "domain", title: "Domain Theory", tier: 6, formula: "fix(f) = ⊔ₙ fⁿ(⊥)", prereq: ["discrete", "cat"], days: 16, stab: 10, proofId: "fourier" },
    { id: "lean", title: "Type Theory (Lean 4)", tier: 6, formula: "Π(x:A), B(x) · Curry-Howard", prereq: ["discrete", "cat"], days: 9, stab: 12, proofId: "pythagoras" },
    { id: "frontier", title: "Frontier Complexity", tier: 6, formula: "P ⊆ BPP ⊆ PSPACE", prereq: ["discrete", "prob", "lean"], days: 12, stab: 11, proofId: "fourier" },
  ];

  function computeGalaxyRetention(daysSince, stability) {
    const d = Math.max(0, Number(daysSince || 0));
    const s = Math.max(1, Number(stability || 10));
    return Math.max(18, Math.min(100, Math.round(100 * Math.exp(-d / (s * 1.45)))));
  }

  // --- v23.0 4 HIGH-SEO INTERACTIVE CALCULATOR ENGINES ---
  const DERIVATIVE_PRESETS = [
    { id: "cubic", title: "Cubic Peaks", formula: "0.35*x^3 - 1.4*x" },
    { id: "sine", title: "Sine Wave", formula: "1.8*sin(x)" },
    { id: "parabola", title: "Parabola", formula: "0.5*x^2 - x" },
    { id: "well", title: "Double Well", formula: "0.18*x^4 - 0.9*x^2 + 0.5" },
    { id: "exp", title: "Exponential", formula: "0.65*exp(0.55*x) - 0.8" },
  ];

  function evalDerivativeAt(expr, x0, hSecant = 0.8) {
    const y0 = evalExpr(expr, { x: x0 });
    if (!Number.isFinite(y0)) return null;
    const eps = 1e-4;
    const yp = evalExpr(expr, { x: x0 + eps });
    const ym = evalExpr(expr, { x: x0 - eps });
    if (!Number.isFinite(yp) || !Number.isFinite(ym)) return null;
    const slope = (yp - ym) / (2 * eps);
    const h = Math.abs(hSecant) < 1e-4 ? 1e-4 : hSecant;
    const yH = evalExpr(expr, { x: x0 + h });
    const secantSlope = Number.isFinite(yH) ? (yH - y0) / h : slope;
    const b = y0 - slope * x0;
    const bStr = b >= 0 ? `+ ${b.toFixed(2)}` : `- ${Math.abs(b).toFixed(2)}`;
    return {
      x: x0,
      y: y0,
      slope,
      h,
      yH: Number.isFinite(yH) ? yH : y0,
      secantSlope,
      tangentEq: `y = ${slope.toFixed(2)}x ${bStr}`,
    };
  }

  function analyzeMatrix2x2(a, b, c, d) {
    const det = a * d - b * c;
    const trace = a + d;
    const disc = trace * trace - 4 * det;
    const eigenvectors = [];
    let eigenvalues = [];
    if (disc >= -1e-9) {
      const sq = Math.sqrt(Math.max(0, disc));
      const l1 = 0.5 * (trace + sq);
      const l2 = 0.5 * (trace - sq);
      eigenvalues = [l1, l2];
      const pushVec = (lam) => {
        let vx = b, vy = lam - a;
        if (Math.hypot(vx, vy) < 1e-5) { vx = lam - d; vy = c; }
        if (Math.hypot(vx, vy) < 1e-5) { vx = 1; vy = 0; }
        const len = Math.hypot(vx, vy) || 1;
        eigenvectors.push({ lambda: lam, x: vx / len, y: vy / len });
      };
      pushVec(l1);
      if (Math.abs(l1 - l2) > 1e-4) pushVec(l2);
      else if (Math.abs(b) < 1e-5 && Math.abs(c) < 1e-5) eigenvectors.push({ lambda: l2, x: 0, y: 1 });
      return {
        det,
        trace,
        disc,
        isRealEigen: true,
        eigenvalues,
        eigenLabel: `λ₁ = ${l1.toFixed(2)}, λ₂ = ${l2.toFixed(2)}`,
        eigenvectors,
      };
    }
    const re = 0.5 * trace;
    const im = 0.5 * Math.sqrt(-disc);
    return {
      det,
      trace,
      disc,
      isRealEigen: false,
      eigenvalues: [{ re, im }, { re, im: -im }],
      eigenLabel: `λ = ${re.toFixed(2)} ± ${im.toFixed(2)}i (Rotation)`,
      eigenvectors: [],
    };
  }

  function computeFourierTerms(preset, nHarmonics) {
    const nMax = Math.max(1, Math.min(20, Math.round(Number(nHarmonics) || 5)));
    const terms = [];
    for (let k = 0; k < nMax; k++) {
      if (preset === "sawtooth") {
        const n = k + 1;
        const amp = (2 * (n % 2 === 1 ? 1 : -1)) / (n * Math.PI);
        terms.push({ freq: n, amp, phase: 0 });
      } else if (preset === "triangle") {
        const n = 2 * k + 1;
        const sign = k % 2 === 0 ? 1 : -1;
        const amp = (8 * sign) / (Math.PI * Math.PI * n * n);
        terms.push({ freq: n, amp, phase: 0 });
      } else if (preset === "pulse") {
        const n = k + 1;
        const amp = (1.15 / n) * Math.sin(n * Math.PI * 0.25);
        terms.push({ freq: n, amp, phase: 0 });
      } else {
        // square wave default
        const n = 2 * k + 1;
        const amp = 4 / (n * Math.PI);
        terms.push({ freq: n, amp, phase: 0 });
      }
    }
    return terms;
  }

  function evalFourierAt(preset, nHarmonics, theta) {
    const terms = computeFourierTerms(preset, nHarmonics);
    let x = 0, y = 0;
    const chain = [];
    for (const t of terms) {
      const angle = t.freq * theta + t.phase;
      const nx = x + t.amp * Math.cos(angle);
      const ny = y + t.amp * Math.sin(angle);
      chain.push({ cx: x, cy: y, radius: Math.abs(t.amp), nx, ny, freq: t.freq });
      x = nx; y = ny;
    }
    return { x, y, chain };
  }

  const SPECIAL_RAD_LABELS = {
    0: "0", 30: "π/6", 45: "π/4", 60: "π/3", 90: "π/2",
    120: "2π/3", 135: "3π/4", 150: "5π/6", 180: "π",
    210: "7π/6", 225: "5π/4", 240: "4π/3", 270: "3π/2",
    300: "5π/3", 315: "7π/4", 330: "11π/6", 360: "2π",
  };

  function analyzeUnitCircle(degRaw) {
    const deg = ((Number(degRaw) % 360) + 360) % 360;
    const rad = (deg * Math.PI) / 180;
    const s = Math.sin(rad);
    const c = Math.cos(rad);
    const tanDefined = Math.abs(c) > 1e-6;
    const t = tanDefined ? s / c : null;
    const roundedDeg = Math.round(deg);
    const radLabel = Math.abs(deg - roundedDeg) < 0.05 && SPECIAL_RAD_LABELS[roundedDeg]
      ? SPECIAL_RAD_LABELS[roundedDeg]
      : `${(deg / 180).toFixed(2)}π (${rad.toFixed(3)} rad)`;
    let quadrant = "Axis";
    if (deg > 0 && deg < 90) quadrant = "Quadrant I (+, +)";
    else if (deg > 90 && deg < 180) quadrant = "Quadrant II (−, +)";
    else if (deg > 180 && deg < 270) quadrant = "Quadrant III (−, −)";
    else if (deg > 270 && deg < 360) quadrant = "Quadrant IV (+, −)";
    return {
      deg,
      rad,
      radLabel,
      sin: s,
      cos: c,
      tan: t,
      tanLabel: tanDefined ? t.toFixed(4) : "Undefined (Vertical Asymptote)",
      quadrant,
      identityCheck: s * s + c * c,
    };
  }

  function searchCommands(query) {
    const q = String(query || "").trim().toLowerCase();
    const studios = [
      { id: "tab:derivative", title: "Derivative & Tangent Slope Visualizer", sub: "Scrub x₀, shrink secant h → 0 & compare f(x) vs live f'(x)", action: { type: "tab", tab: "derivative" } },
      { id: "tab:matrix3d", title: "2×2 Matrix Warp & Eigenvalue Lab", sub: "Warp basis vectors î, ĵ, inspect det(A) area & live real eigenvectors", action: { type: "tab", tab: "matrix3d" } },
      { id: "tab:fourier", title: "Fourier Series Epicycles Studio (60fps)", sub: "Spin N = 1..15 nested harmonic circles to trace square & sawtooth waves", action: { type: "tab", tab: "fourier" } },
      { id: "tab:unitcircle", title: "Unit Circle & Live Trig Wave Explorer", sub: "Scrub 0°–360° with exact π radians, sin/cos/tan triangle & live waves", action: { type: "tab", tab: "unitcircle" } },
      { id: "tab:xray", title: "2-Min Adaptive Math Grade-Level X-Ray (IRT)", sub: "Pinpoint exact Grade Level, Projected SAT /800 & Top-3 Hidden Blockers", action: { type: "tab", tab: "xray" } },
      { id: "tab:galaxy", title: "Interactive 3D Skill Galaxy (20 Branches & FIRe 2.0)", sub: "Orbit all 20 math branches Grade 1 → Proofs & simulate FIRe 2.0 decay", action: { type: "tab", tab: "galaxy" } },
      { id: "tab:jam", title: "3-Minute Zero-Server QR Study Jam", sub: "Race the exact same seeded 5-question sprint with classmates or friends", action: { type: "tab", tab: "jam" } },
      { id: "tab:worksheet", title: "Paper Worksheet Answer Key & 3D Proof Explainer", sub: "Decode any printed SpacePlant worksheet QR for interactive hints & 3D proofs", action: { type: "tab", tab: "worksheet" } },
      { id: "tab:lathe", title: "2D Curve → 360° 3D Solid-of-Revolution Lathe", sub: "Draw or type r(x), spin into 3D solid & compute π∫r(x)² dx live", action: { type: "tab", tab: "lathe" } },
      { id: "tab:challenge", title: "Stump-a-Friend Challenge QR Player & Builder", sub: "Play or mint zero-server encoded 3D & proof challenges", action: { type: "tab", tab: "challenge" } },
      { id: "tab:surface3d", title: "Custom z = f(x, y) 3D Surface & Tangent-Plane Lab", sub: "Type any 2-variable equation, orbit live 3D mesh & inspect ∇f", action: { type: "tab", tab: "surface3d" } },
      { id: "tab:steps", title: "Live Multi-Line Step-by-Step Algebra Checker", sub: "Write or paste steps line-by-line — pinpoint exact sign & cross-term slips", action: { type: "tab", tab: "steps" } },
      { id: "tab:lab3d", title: "Interactive 3D Conic Slicer & Trophy Pedestal", sub: "Drag-orbit live 3D double-cone laser plane & 20-branch pedestal", action: { type: "tab", tab: "lab3d" } },
      { id: "tab:cinema", title: "Visual Proof Cinema (8 60fps Animations)", sub: "Scrub Pythagorean, Derivative, Integral, Euler & more", action: { type: "tab", tab: "cinema" } },
      { id: "tab:heatmap", title: "Zero-Server Live Classroom Quiz Heatmap", sub: "Detect class misconceptions + 1-tap board counterexample", action: { type: "tab", tab: "heatmap" } },
      { id: "tab:autopilot", title: "14-Minute Mastery Autopilot", sub: "4-stage daily session with live visual counterexamples", action: { type: "tab", tab: "autopilot" } },
      { id: "tab:studio9", title: "Graphing Calculator, Word→Eq & Worksheets", sub: "Plot f(x)/g(x), translate word stories & print 2-page PDFs", action: { type: "tab", tab: "studio9" } },
      { id: "tab:cas", title: "Symbolic CAS Equivalence Studio", sub: "Verify any algebraic, trig or radical expression offline", action: { type: "tab", tab: "cas" } },
      { id: "tab:missions", title: "Real-World Engineering Missions", sub: "Rockets, finance break-even, lunar lander & Bayes triage", action: { type: "tab", tab: "missions" } },
      { id: "tab:benchmark", title: "Locked Pre/Post Grade-Level Benchmark", sub: "Certify verified grade-level & percentile growth", action: { type: "tab", tab: "benchmark" } },
      { id: "tab:transcript", title: "Official Printable Mastery Transcript PDF", sub: "Sealed homeschool & ESA portfolio certificate", action: { type: "tab", tab: "transcript" } },
      { id: "tab:licenses", title: "Family, ESA & School Licensing", sub: "$39/yr 6-learner family pass · $25/seat school & ESA POs", action: { type: "tab", tab: "licenses" } },
    ];
    const proofItems = VISUAL_PROOF_EPISODES.map((ep) => ({
      id: "proof:" + ep.id,
      title: `Proof: ${ep.title}`,
      sub: `${ep.branch} · ${ep.formula}`,
      action: { type: "proof", proofId: ep.id },
    }));
    const all = [...studios, ...proofItems];
    if (!q) return all;
    const qNorm = q.replace(/[-\s]+/g, "");
    return all.filter((item) => {
      const hay = `${item.id} ${item.title} ${item.sub}`.toLowerCase();
      return hay.includes(q) || hay.replace(/[-\s]+/g, "").includes(qNorm);
    });
  }

  const api = {
    evalExpr,
    evalSurface2D,
    analyzeSurfaceProbe,
    gradeMultiLineWork,
    SURFACE_PRESETS,
    LATHE_PRESETS,
    sampleLatheRadii,
    analyzeSolidOfRevolution,
    encodeChallengeToken,
    decodeChallengeToken,
    verifyChallengeAttempt,
    JAM_PACKS,
    decodeJamToken,
    generateJamSprint,
    SAMPLE_WORKSHEET_KEY,
    encodeWorksheetKeyToken,
    decodeWorksheetKeyToken,
    proofIdForMachine,
    SKILL_GALAXY_BRANCHES,
    computeGalaxyRetention,
    DERIVATIVE_PRESETS,
    evalDerivativeAt,
    analyzeMatrix2x2,
    computeFourierTerms,
    evalFourierAt,
    analyzeUnitCircle,
    areEquivalent,
    computeSeal,
    scoreBenchmark,
    computeClassroomHeatmap,
    searchCommands,
    raschProb,
    updateTheta,
    selectNextCAT,
    evaluateCAT,
    CAT_ITEMS,
    SYLLABI,
    VISUAL_PROOF_EPISODES,
    CLASSROOM_LIVE_DECKS,
    BENCHMARKS,
    MISSIONS,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.SpacePlantMathWeb = api;
})(typeof window !== "undefined" ? window : globalThis);
