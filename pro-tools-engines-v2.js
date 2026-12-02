/* SpacePlant Pro Business & Creator Web Engines v2 — 100% Client-Side, Zero Tracking
 * Powers 6 additional live-app web tools on spaceplant.ai (/tools/):
 * ScopeGuard ($4.99), Avalon ($2.99), VoxStudio (VOXPRO1M), OfferCraft (OFFERPRO1M),
 * ClipControl (CLIPPRO1M), and BriefKit (BRIEFKIT1M).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SpacePlantProEnginesV2 = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round2(v) { return Math.round((Number(v) + Number.EPSILON) * 100) / 100; }

  /* =========================================================================
   * 7. SCOPEGUARD ($4.99) — Scope Creep Diff & Change-Order Builder
   * ========================================================================= */
  function tokenize(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(w => w.length > 2);
  }

  function analyzeScopeCreep(cfg) {
    const origLines = String(cfg.originalScope || "").split(/\n+/).map(s => s.trim().replace(/^[-•*]\s*/, "")).filter(Boolean);
    const reqLines = String(cfg.clientRequest || "").split(/\n+/).map(s => s.trim().replace(/^[-•*]\s*/, "")).filter(Boolean);
    const hourlyRate = Math.max(10, Number(cfg.hourlyRate || 125));
    const extraHours = Math.max(0.5, Number(cfg.extraHours || 8));
    const rushPct = clamp(Number(cfg.rushPct || 0), 0, 100);
    const baseContract = Math.max(100, Number(cfg.baseContract || 4500));

    const origTokenSets = origLines.map(l => new Set(tokenize(l)));
    const items = reqLines.map(req => {
      const rToks = tokenize(req);
      let bestOverlap = 0;
      for (const oSet of origTokenSets) {
        if (!rToks.length) continue;
        const hits = rToks.filter(t => oSet.has(t)).length;
        bestOverlap = Math.max(bestOverlap, hits / Math.max(1, Math.min(rToks.length, oSet.size)));
      }
      const status = bestOverlap >= 0.55 ? "IN_SCOPE" : bestOverlap >= 0.28 ? "PARTIAL_OVERLAP" : "OUT_OF_SCOPE";
      return { text: req, overlapPct: Math.round(bestOverlap * 100), status };
    });

    const outCount = items.filter(i => i.status === "OUT_OF_SCOPE").length;
    const partialCount = items.filter(i => i.status === "PARTIAL_OVERLAP").length;
    const baseChangeFee = round2(hourlyRate * extraHours);
    const rushFee = round2(baseChangeFee * (rushPct / 100));
    const totalChangeOrder = round2(baseChangeFee + rushFee);
    const marginErosionPct = round2((totalChangeFeePct(totalChangeOrder, baseContract)));
    const effectiveRateIfFree = round2(baseContract / (baseContract / hourlyRate + extraHours));

    const outList = items.filter(i => i.status !== "IN_SCOPE").map((i, idx) => `${idx + 1}. ${i.text}`).join("\n") || "1. Requested additional deliverables";
    const emailDraft = [
      `Subject: Change Order #1 — Additional Scope & Timeline Alignment`,
      ``,
      `Hi ${cfg.clientName || "there"},`,
      ``,
      `Happy to help bring these additions into the project! Looking against our signed Statement of Work, the following item(s) fall outside our original deliverable list:`,
      outList,
      ``,
      `To keep quality high and protect our launch schedule, here is the clean Change Order breakdown:`,
      `- Estimated Effort: ${extraHours} hrs @ $${hourlyRate}/hr = $${baseChangeFee.toLocaleString()}` + (rushFee > 0 ? `\n- Rush / Priority Alignment (${rushPct}%): $${rushFee.toLocaleString()}` : ""),
      `- Total Change Order: $${totalChangeOrder.toLocaleString()} (adds ~${Math.max(1, Math.ceil(extraHours / 6))} business day(s))`,
      ``,
      `Reply "Approved" to add this Change Order now, or let me know if you'd prefer to queue these items for Phase 2 so we stay on our original budget and date.`,
      ``,
      `Best,`,
      `${cfg.senderName || "Your Name"}`
    ].join("\n");

    return {
      items, outCount, partialCount,
      baseChangeFee, rushFee, totalChangeOrder,
      marginErosionPct, effectiveRateIfFree, emailDraft
    };
  }

  function totalChangeFeePct(change, base) {
    return base > 0 ? (change / base) * 100 : 0;
  }

  /* =========================================================================
   * 8. AVALON ($2.99) — Offline AI Prompt PII & Secret Scrubber
   * ========================================================================= */
  function luhnCheck(numStr) {
    const digits = numStr.replace(/\D/g, "");
    if (digits.length < 13 || digits.length > 19) return false;
    let sum = 0, alt = false;
    for (let i = digits.length - 1; i >= 0; i--) {
      let d = parseInt(digits[i], 10);
      if (alt) { d *= 2; if (d > 9) d -= 9; }
      sum += d; alt = !alt;
    }
    return sum % 10 === 0;
  }

  function scrubPromptPII(text, opts) {
    const o = Object.assign({ emails: true, phones: true, secrets: true, ssn: true, cards: true, ips: true, customTerms: "" }, opts || {});
    let out = String(text || "");
    const mapping = {};
    const reverseMap = {};
    const counts = { API_KEY: 0, EMAIL: 0, PHONE: 0, SSN: 0, CARD: 0, IP: 0, CUSTOM: 0 };

    function replaceToken(raw, tag) {
      if (reverseMap[raw]) return reverseMap[raw];
      counts[tag] = (counts[tag] || 0) + 1;
      const tok = `[${tag}_${counts[tag]}]`;
      reverseMap[raw] = tok;
      mapping[tok] = raw;
      return tok;
    }

    if (o.secrets) {
      out = out.replace(/\b(?:sk-[A-Za-z0-9_-]{16,}|pk_(?:live|test)_[A-Za-z0-9]{12,}|rk_(?:live|test)_[A-Za-z0-9]{12,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{25,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g, m => replaceToken(m, "API_KEY"));
    }
    if (o.emails) {
      out = out.replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, m => replaceToken(m, "EMAIL"));
    }
    if (o.ssn) {
      out = out.replace(/\b\d{3}-\d{2}-\d{4}\b/g, m => replaceToken(m, "SSN"));
    }
    if (o.cards) {
      out = out.replace(/\b(?:\d[ -]*?){13,19}\b/g, m => (luhnCheck(m) ? replaceToken(m.trim(), "CARD") : m));
    }
    if (o.phones) {
      out = out.replace(/(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\b\d{3})[-.\s]\d{3}[-.\s]\d{4}\b/g, m => replaceToken(m, "PHONE"));
    }
    if (o.ips) {
      out = out.replace(/\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g, m => replaceToken(m, "IP"));
    }
    if (o.customTerms) {
      const terms = String(o.customTerms).split(/[,;\n]+/).map(s => s.trim()).filter(s => s.length >= 2);
      terms.sort((a, b) => b.length - a.length);
      for (const term of terms) {
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        out = out.replace(new RegExp(escaped, "gi"), m => replaceToken(m, "CUSTOM"));
      }
    }

    const totalRedacted = Object.values(counts).reduce((a, b) => a + b, 0);
    return { scrubbed: out, mapping, counts, totalRedacted };
  }

  function restorePromptPII(scrubbedText, mapping) {
    let out = String(scrubbedText || "");
    Object.entries(mapping || {}).forEach(([tok, orig]) => {
      out = out.split(tok).join(orig);
    });
    return out;
  }

  /* =========================================================================
   * 9. VOXSTUDIO (VOXPRO1M) — Voiceover Script Timer & Teleprompter Pacer
   * ========================================================================= */
  function fmtMMSS(sec) {
    const s = Math.max(0, Math.round(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m}:${String(rem).padStart(2, "0")}`;
  }

  function analyzeVoiceoverScript(text, customWpm) {
    const clean = String(text || "").trim();
    const wpm = clamp(Number(customWpm || 150), 80, 240);
    if (!clean) {
      return { words: 0, sentences: 0, secCustom: 0, fmtCustom: "0:00", secSlow: 0, secMed: 0, secFast: 0, fit30s: true, fit60s: true, wordsOver60s: 0, beats: [] };
    }
    const wordsArr = clean.split(/\s+/).filter(Boolean);
    const words = wordsArr.length;
    const sentences = clean.split(/[.!?]+/).filter(s => s.trim().length > 0).length;
    const commas = (clean.match(/[,;:]/g) || []).length;
    const paras = clean.split(/\n\s*\n/).filter(Boolean).length;
    const pauseSec = commas * 0.22 + sentences * 0.45 + Math.max(0, paras - 1) * 0.65;

    function calcSec(rate) { return round2((words / rate) * 60 + pauseSec); }
    const secCustom = calcSec(wpm);
    const secSlow = calcSec(125);
    const secMed = calcSec(150);
    const secFast = calcSec(175);

    const maxWords60 = Math.max(10, Math.floor(((60 - pauseSec) / 60) * wpm));
    const wordsOver60s = Math.max(0, words - maxWords60);

    // Split into clean teleprompter cue cards (~12-16 words each)
    const rawSents = clean.split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(Boolean);
    let cursor = 0;
    const beats = rawSents.map((s, idx) => {
      const wc = s.split(/\s+/).filter(Boolean).length;
      const dur = (wc / wpm) * 60 + 0.45;
      const startStr = fmtMMSS(cursor);
      cursor += dur;
      return { index: idx + 1, start: startStr, durationSec: round2(dur), words: wc, text: s };
    });

    return {
      words, sentences, wpm,
      secCustom, fmtCustom: fmtMMSS(secCustom),
      secSlow, fmtSlow: fmtMMSS(secSlow),
      secMed, fmtMed: fmtMMSS(secMed),
      secFast, fmtFast: fmtMMSS(secFast),
      fit30s: secCustom <= 30.5,
      fit60s: secCustom <= 60.5,
      wordsOver60s, beats
    };
  }

  /* =========================================================================
   * 10. OFFERCRAFT (OFFERPRO1M) — Side-by-Side Job Offer & Equity Comparator
   * ========================================================================= */
  function evalSingleOffer(o) {
    const base = Math.max(0, Number(o.base || 0));
    const bonusPct = clamp(Number(o.bonusPct || 0), 0, 100);
    const signOn = Math.max(0, Number(o.signOn || 0));
    const equity4yr = Math.max(0, Number(o.equity4yr || 0));
    const matchPct = clamp(Number(o.matchPct || 0), 0, 20);
    const ptoDays = clamp(Number(o.ptoDays || 15), 0, 60);
    const commuteCostYr = Math.max(0, Number(o.commuteCostYr || 0));
    const taxRatePct = clamp(Number(o.taxRatePct ?? 28), 0, 55);

    const annualBonus = round2(base * (bonusPct / 100));
    const annualEquity = round2(equity4yr / 4);
    const annual401k = round2(base * (matchPct / 100));
    const ptoValue = round2((base / 260) * ptoDays);

    const year1Total = round2(base + annualBonus + signOn + annualEquity + annual401k);
    const avg4YrTotal = round2(base + annualBonus + signOn / 4 + annualEquity + annual401k);
    const grossTaxableYr1 = base + annualBonus + signOn + annualEquity;
    const estNetCashYr1 = round2(grossTaxableYr1 * (1 - taxRatePct / 100) - commuteCostYr);
    const trueNetAnnualValue = round2(avg4YrTotal * (1 - taxRatePct / 100) - commuteCostYr + ptoValue * 0.5);

    return {
      label: o.label || "Offer",
      base, annualBonus, signOn, annualEquity, annual401k, ptoValue, commuteCostYr,
      year1Total, avg4YrTotal, estNetCashYr1, trueNetAnnualValue
    };
  }

  function compareJobOffers(offerA, offerB) {
    const a = evalSingleOffer(offerA);
    const b = evalSingleOffer(offerB);
    const winner = b.avg4YrTotal >= a.avg4YrTotal ? b.label : a.label;
    const yr1Delta = round2(b.year1Total - a.year1Total);
    const avg4YrDelta = round2(b.avg4YrTotal - a.avg4YrTotal);
    const netDelta = round2(b.trueNetAnnualValue - a.trueNetAnnualValue);
    const counterBaseTarget = Math.ceil((Math.max(a.base, b.base) * 1.10) / 1000) * 1000;
    const counterSignOn = Math.max(10000, Math.ceil((Math.abs(yr1Delta) + 5000) / 2500) * 2500);
    return { a, b, winner, yr1Delta, avg4YrDelta, netDelta, counterBaseTarget, counterSignOn };
  }

  /* =========================================================================
   * 11. CLIPCONTROL (CLIPPRO1M) — Short-Form Viral Hook & .SRT Caption Planner
   * ========================================================================= */
  const HOOK_PATTERNS = [
    /\b(nobody tells you|biggest mistake|stop doing|here['’]?s why|secret|truth is|unpopular opinion|never|instantly|in \d+ seconds|\$\d+|100%|zero)\b/i,
    /[?!]/
  ];

  function fmtSrtTime(sec) {
    const msTotal = Math.max(0, Math.round(sec * 1000));
    const h = Math.floor(msTotal / 3600000);
    const m = Math.floor((msTotal % 3600000) / 60000);
    const s = Math.floor((msTotal % 60000) / 1000);
    const ms = msTotal % 1000;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms).padStart(3, "0")}`;
  }

  function planShortFormClips(transcript, targetWps, wordsPerCard) {
    const clean = String(transcript || "").trim();
    const wps = clamp(Number(targetWps || 2.8), 1.5, 4.5);
    const chunkW = clamp(Math.round(Number(wordsPerCard || 4)), 2, 8);
    if (!clean) return { totalWords: 0, durationSec: 0, hookScore: 0, cards: [], srt: "", topHook: "" };

    const sents = clean.split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(Boolean);
    let bestHook = sents[0] || "";
    let bestScore = 0;
    let totalHits = 0;
    sents.forEach((s, idx) => {
      let sc = idx === 0 ? 15 : 0;
      if (HOOK_PATTERNS[0].test(s)) { sc += 40; totalHits++; }
      if (HOOK_PATTERNS[1].test(s)) { sc += 18; totalHits++; }
      if (/\d/.test(s)) sc += 15;
      if (s.split(/\s+/).length <= 16) sc += 12;
      if (sc > bestScore) { bestScore = sc; bestHook = s; }
    });

    const words = clean.split(/\s+/).filter(Boolean);
    const cards = [];
    let t = 0;
    for (let i = 0; i < words.length; i += chunkW) {
      const slice = words.slice(i, i + chunkW).join(" ");
      const wc = Math.min(chunkW, words.length - i);
      const dur = Math.max(0.65, wc / wps);
      cards.push({ index: cards.length + 1, start: t, end: t + dur, text: slice });
      t += dur;
    }

    const srt = cards.map(c => `${c.index}\n${fmtSrtTime(c.start)} --> ${fmtSrtTime(c.end)}\n${c.text.toUpperCase()}\n`).join("\n");
    const hookScore = clamp(Math.round(35 + totalHits * 16 + (bestScore > 40 ? 20 : 0)), 10, 99);
    return { totalWords: words.length, durationSec: round2(t), hookScore, cards, srt, topHook: bestHook };
  }

  /* =========================================================================
   * 12. BRIEFKIT (BRIEFKIT1M) — Meeting Notes → Slide Deck & Podcast Brief
   * ========================================================================= */
  function buildMeetingBrief(notesText, maxSlides) {
    const clean = String(notesText || "").trim();
    const limit = clamp(Math.round(Number(maxSlides || 6)), 3, 12);
    if (!clean) return { slides: [], actionItems: [], decisions: [], podcastDurationSec: 0, markdownDeck: "" };

    const lines = clean.split(/\n+/).map(l => l.trim().replace(/^[-•*]\s*/, "")).filter(Boolean);
    const actionItems = [];
    const decisions = [];
    const points = [];

    lines.forEach(l => {
      if (/\b(todo|action|follow[\s-]?up|owner|by friday|by monday|deadline|ship|send|fix|build|schedule)\b/i.test(l)) {
        actionItems.push(l);
      } else if (/\b(decided|approved|agreed|confirmed|chosen|go with|greenlight|lock)\b/i.test(l)) {
        decisions.push(l);
      } else {
        points.push(l);
      }
    });

    const slides = [];
    slides.push({ num: 1, title: "Executive Overview", bullets: (points.slice(0, 3).length ? points.slice(0, 3) : lines.slice(0, 3)) });
    if (decisions.length) {
      slides.push({ num: slides.length + 1, title: "Key Decisions Locked", bullets: decisions.slice(0, 4) });
    }
    const rest = points.slice(3);
    const chunkSize = Math.max(2, Math.ceil(rest.length / Math.max(1, limit - slides.length - (actionItems.length ? 1 : 0))));
    for (let i = 0; i < rest.length && slides.length < limit - (actionItems.length ? 1 : 0); i += chunkSize) {
      slides.push({ num: slides.length + 1, title: `Key Insights — Part ${slides.length}`, bullets: rest.slice(i, i + chunkSize) });
    }
    if (actionItems.length) {
      slides.push({ num: slides.length + 1, title: "Next Steps & Action Owners", bullets: actionItems.slice(0, 5) });
    }

    const totalWords = clean.split(/\s+/).filter(Boolean).length;
    const podcastDurationSec = Math.max(45, Math.round(totalWords * 0.55 + slides.length * 14));
    const markdownDeck = slides.map(s => `## Slide ${s.num}: ${s.title}\n` + s.bullets.map(b => `- ${b}`).join("\n")).join("\n\n---\n\n");

    return { slides, actionItems, decisions, podcastDurationSec, podcastFmt: fmtMMSS(podcastDurationSec), markdownDeck };
  }

  return {
    analyzeScopeCreep,
    scrubPromptPII,
    restorePromptPII,
    analyzeVoiceoverScript,
    compareJobOffers,
    planShortFormClips,
    buildMeetingBrief
  };
});
