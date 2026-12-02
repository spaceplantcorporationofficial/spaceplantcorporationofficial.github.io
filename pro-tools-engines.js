/* SpacePlant Pro Business & Maker Web Engines — 100% Client-Side, Zero Tracking, Zero External APIs
 * Powers 6 free browser tools on spaceplant.ai feeding live App Store apps:
 * LegalBookPro, TripCraft, SellerExtreme, FilamentBid, TrimLedger, and RoadOps.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SpacePlantProEngines = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function round2(v) {
    return Math.round((Number(v) + Number.EPSILON) * 100) / 100;
  }

  /* =========================================================================
   * 1. LEGALBOOKPRO — Contract Red-Flag Scanner Engine
   * ========================================================================= */
  const CONTRACT_RULES = [
    {
      id: "auto_renew",
      title: "Automatic Renewal / Trap Notice Window",
      severity: "HIGH",
      weight: 18,
      pattern: /\b(auto(?:matically)?[\s-]+renew(?:s|al|ed)?|evergreen|unless\s+(?:written\s+)?notice\s+is\s+(?:received|given)\s+(?:at\s+least\s+)?\d+\s+days?\s+prior)\b/i,
      summary: "Contract silently renews for a full term unless you cancel inside a narrow notice window.",
      redline: "Replace with: \"This Agreement expires at the end of the Initial Term and renews only upon mutual written confirmation, or converts to month-to-month cancelable on 15 days' written notice.\""
    },
    {
      id: "unlimited_liability",
      title: "Uncapped or One-Sided Liability",
      severity: "HIGH",
      weight: 20,
      pattern: /\b(unlimited\s+liability|without\s+limitation\s+of\s+liability|liable\s+for\s+all\s+(?:direct,\s+)?indirect,?\s+incidental|consequential\s+damages\s+borne\s+solely|shall\s+not\s+be\s+limited\s+in\s+amount)\b/i,
      summary: "Exposes you to uncapped financial damages far exceeding the contract value.",
      redline: "Add cap: \"Except for willful misconduct, each party's aggregate liability shall not exceed the fees actually paid under this Agreement in the preceding 12 months, and neither party is liable for consequential or lost-profit damages.\""
    },
    {
      id: "ip_grab",
      title: "Broad IP Assignment / Pre-Existing Tool Grab",
      severity: "HIGH",
      weight: 18,
      pattern: /\b(work[\s-]+made[\s-]+for[\s-]+hire|assigns?\s+all\s+right,?\s+title,?\s+and\s+interest\s+in\s+all\s+(?:inventions|work|materials|background)|perpetual,?\s+irrevocable,?\s+royalty[\s-]+free\s+license\s+to\s+all\s+pre-?existing|all\s+ideas\s+conceived\s+during\s+the\s+term)\b/i,
      summary: "May transfer ownership of your reusable templates, libraries, or side projects alongside deliverables.",
      redline: "Carve out background IP: \"Contractor retains exclusive ownership of all Pre-Existing IP, reusable tools, and generic know-how, granting Client a non-exclusive license solely as embedded in paid Deliverables.\""
    },
    {
      id: "non_compete",
      title: "Restrictive Non-Compete / Non-Solicitation",
      severity: "HIGH",
      weight: 16,
      pattern: /\b(non[\s-]?compete|not\s+(?:directly\s+or\s+indirectly\s+)?compete|restrictive\s+covenant|shall\s+not\s+solicit\s+any\s+(?:client|customer|employee)|for\s+a\s+period\s+of\s+(?:two|three|2|3|24|36)\s+(?:years?|months?)\s+following)\b/i,
      summary: "Restricts you from working with future clients or competing businesses after the agreement ends.",
      redline: "Strike non-compete or narrow strictly: \"Nothing herein restricts either party from providing similar services to third parties provided Confidential Information is not used.\""
    },
    {
      id: "unilateral_change",
      title: "Unilateral Price or Terms Modification",
      severity: "HIGH",
      weight: 15,
      pattern: /\b(sole\s+(?:and\s+absolute\s+)?discretion\s+to\s+(?:modify|amend|change|increase)|may\s+(?:modify|change|amend)\s+these\s+terms\s+at\s+any\s+time\s+without\s+(?:prior\s+)?notice|reserve[sd]?\s+the\s+right\s+to\s+increase\s+(?:fees|rent|prices?)\s+at\s+any\s+time)\b/i,
      summary: "Lets the counterparty change pricing, rules, or obligations unilaterally mid-contract.",
      redline: "Require bilateral sign-off: \"No amendment or price increase is effective unless signed in writing by both parties at least 30 days before renewal.\""
    },
    {
      id: "asymmetric_indemnity",
      title: "One-Way Indemnification & Legal Fees",
      severity: "HIGH",
      weight: 15,
      pattern: /\b(shall\s+indemnify,?\s+defend,?\s+and\s+hold\s+harmless|indemnify\s+from\s+any\s+and\s+all\s+claims|attorneys['’]?\s+fees\s+(?:and\s+costs\s+)?solely\s+at\s+(?:tenant|contractor|client|customer|user)['’]?s?\s+expense)\b/i,
      summary: "Forces you to pay the other side's defense lawyers even for claims you didn't directly cause.",
      redline: "Make mutual & fault-based: \"Each party shall mutually indemnify the other solely for third-party claims directly caused by its own gross negligence, willful misconduct, or uncured breach, capped at fees paid.\""
    },
    {
      id: "arbitration_waiver",
      title: "Mandatory Binding Arbitration & Class Waiver",
      severity: "MED",
      weight: 10,
      pattern: /\b(binding\s+arbitration|waives?\s+(?:any\s+)?right\s+to\s+(?:a\s+)?jury\s+trial|class[\s-]+action\s+waiver|arbitrated\s+exclusively\s+in)\b/i,
      summary: "Removes access to public courts, jury trials, and group claims — often in an expensive private forum.",
      redline: "Add small-claims carve-out: \"Either party may bring qualifying claims in local small-claims court or seek injunctive relief for IP/confidentiality breaches in court.\""
    },
    {
      id: "deposit_forfeit",
      title: "Non-Refundable Fee / Deposit Forfeiture",
      severity: "MED",
      weight: 11,
      pattern: /\b(non[\s-]?refundable|forfeit(?:s|ed|ure)?\s+(?:the\s+)?(?:security\s+)?deposit|liquidated\s+damages\s+equal\s+to|retain\s+the\s+entire\s+deposit|accelerated\s+(?:rent|balance)\s+immediately\s+due)\b/i,
      summary: "Allows retention of your full deposit or accelerates all remaining payments upon minor default.",
      redline: "Limit to actual documented costs: \"Security deposits must be itemized with receipts and returned within statutory deadlines, less only actual documented damages beyond normal wear and tear.\""
    },
    {
      id: "termination_asymmetry",
      title: "One-Sided Termination Without Cure Period",
      severity: "MED",
      weight: 11,
      pattern: /\b(terminate\s+(?:immediately|at\s+any\s+time)\s+without\s+(?:cause|notice|liability|refund)|no\s+cure\s+period|may\s+not\s+terminate\s+prior\s+to|early\s+termination\s+fee\s+of\s+(?:50%|75%|100%|all\s+remaining))\b/i,
      summary: "Lets them exit immediately with zero refund while locking you in with steep early-exit penalties.",
      redline: "Balance exit terms: \"Either party may terminate for material breach after 15 business days' written notice and opportunity to cure, or for convenience on 30 days' notice with pro-rata payment for work completed.\""
    },
    {
      id: "late_fee_penalty",
      title: "Punitive Late Fees / Compounding Interest",
      severity: "MED",
      weight: 8,
      pattern: /\b(late\s+fee\s+of\s+(?:\$\d{3,}|(?:10|15|20|25)%)|(?:2|3|5)%\s+per\s+(?:day|week)|compounded\s+daily|grace\s+period\s+of\s+(?:0|1|one)\s+day)\b/i,
      summary: "Imposes unusually steep late penalties or minimal grace period.",
      redline: "Standardize late terms: \"A 5-business-day grace period applies before late interest accrues at the lesser of 1.0% per month or the maximum rate permitted by law.\""
    },
    {
      id: "payment_net60",
      title: "Slow Payment Terms (Net 60/90 or Pay-When-Paid)",
      severity: "MED",
      weight: 9,
      pattern: /\b(net[\s-]?(?:60|75|90|120)|pay[\s-]+when[\s-]+paid|payment\s+contingent\s+upon\s+(?:end[\s-]?client|third[\s-]?party)|sole\s+satisfaction\s+before\s+payment)\b/i,
      summary: "Delays your cash flow 60–90+ days or ties payment to subjective approval / third-party funding.",
      redline: "Tighten cash terms: \"Invoices are due Net 15 with objective written acceptance criteria; Deliverables are deemed accepted if no written defects are cited within 5 business days.\""
    },
    {
      id: "as_is_no_warranty",
      title: "Blanket \"As-Is\" / Landlord Entry or Maintenance Shift",
      severity: "INFO",
      weight: 6,
      pattern: /\b(as[\s-]+is,?\s+where[\s-]+is|tenant\s+(?:shall\s+be\s+)?responsible\s+for\s+all\s+(?:structural|hvac|plumbing|roof)\s+repairs|enter\s+(?:the\s+)?premises\s+at\s+any\s+time\s+without\s+(?:prior\s+)?notice)\b/i,
      summary: "Shifts major repair liability onto you or permits unannounced entry without statutory notice.",
      redline: "Clarify habitability & notice: \"Landlord maintains structural, plumbing, HVAC, and electrical systems and provides at least 24 hours' written notice prior to non-emergency entry.\""
    },
    {
      id: "distant_venue",
      title: "Inconvenient Venue / Exclusive Foreign Jurisdiction",
      severity: "INFO",
      weight: 6,
      pattern: /\b(exclusive\s+jurisdiction\s+of\s+the\s+courts\s+of|waives?\s+any\s+objection\s+to\s+(?:venue|forum\s+non\s+conveniens))\b/i,
      summary: "Forces disputes into a distant state or country where litigating becomes prohibitively expensive.",
      redline: "Neutralize venue: \"Disputes may be heard in the state or federal courts of the defending party's principal county, or via remote video appearance where permitted.\""
    },
    {
      id: "data_ai_training",
      title: "Broad Data Resale or Unbounded Content Usage",
      severity: "MED",
      weight: 10,
      pattern: /\b(perpetual,?\s+worldwide,?\s+transferable\s+license\s+to\s+(?:use|sell|sublicense|train)|share\s+(?:your|customer)\s+data\s+with\s+third[\s-]+party\s+(?:partners|affiliates|advertisers)|no\s+obligation\s+to\s+delete\s+data)\b/i,
      summary: "Permits selling, sublicensing, or indefinitely retaining your private files and business data.",
      redline: "Lock privacy boundary: \"Provider accesses Customer Data solely to deliver the contracted service, never sells or trains external models on Customer Data, and deletes all copies within 30 days of termination.\""
    }
  ];

  const CONTRACT_SAMPLES = {
    lease: "RESIDENTIAL LEASE EXCERPT:\nThis Lease shall automatically renew for an additional 12-month term unless written notice is received at least 90 days prior to expiration. Landlord reserves the right to increase rent at any time in its sole discretion to modify these terms without notice. Tenant shall be responsible for all structural, HVAC, and plumbing repairs and Landlord may enter the premises at any time without prior notice. Any late rent incurs a late fee of $250 after a grace period of 1 day. Upon early move-out, Tenant forfeits the security deposit and accelerated balance immediately due applies.",
    freelance: "INDEPENDENT CONTRACTOR AGREEMENT:\nAll Deliverables, notes, and pre-existing tools shall be deemed work-made-for-hire, and Contractor assigns all right, title, and interest in all inventions and background materials conceived during the term. Invoices are payable Net 90 and payment contingent upon end-client satisfaction before payment. Contractor shall not directly or indirectly compete for a period of 2 years following termination. Contractor shall indemnify, defend, and hold harmless Client from any and all claims with unlimited liability. Client may terminate immediately without cause or refund.",
    nda: "MUTUAL NON-DISCLOSURE & VENDOR NDA:\nRecipient waives any right to a jury trial and agrees to binding arbitration with a class-action waiver under the exclusive jurisdiction of the courts of Delaware, waiving any objection to forum non conveniens. Provider retains a perpetual, worldwide, transferable license to use, sell, or train on submitted feedback and may share customer data with third-party partners with no obligation to delete data.",
    saas: "ENTERPRISE SAAS ORDER FORM:\nSubscription is an evergreen agreement that automatically renews for 24 months unless written notice is given 60 days prior. Fees are strictly non-refundable, and Vendor may modify these terms at any time without prior notice. Customer may not terminate prior to term end without an early termination fee of 100% of remaining fees. Vendor provides the service as-is, where-is, while Customer accepts unlimited liability for unauthorized seats."
  };

  function scanContractClauses(text) {
    const clean = String(text || "").trim();
    if (!clean) {
      return { wordCount: 0, riskScore: 0, grade: "A", level: "Clean", findings: [], highCount: 0, medCount: 0, infoCount: 0 };
    }
    const words = clean.split(/\s+/).filter(Boolean).length;
    const sentences = clean.split(/(?<=[.!?\n])\s+/).map(s => s.trim()).filter(Boolean);
    const findings = [];
    let rawWeight = 0;

    for (const rule of CONTRACT_RULES) {
      const m = clean.match(rule.pattern);
      if (m) {
        const matchedPhrase = m[0];
        const excerpt = sentences.find(s => rule.pattern.test(s)) || matchedPhrase;
        findings.push({
          id: rule.id,
          title: rule.title,
          severity: rule.severity,
          weight: rule.weight,
          matchedPhrase,
          excerpt: excerpt.slice(0, 260),
          summary: rule.summary,
          redline: rule.redline
        });
        rawWeight += rule.weight;
      }
    }

    const sevOrder = { HIGH: 0, MED: 1, INFO: 2 };
    findings.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity] || b.weight - a.weight);

    const riskScore = clamp(Math.round(rawWeight), 0, 100);
    const highCount = findings.filter(f => f.severity === "HIGH").length;
    const medCount = findings.filter(f => f.severity === "MED").length;
    const infoCount = findings.filter(f => f.severity === "INFO").length;
    let grade = "A", level = "Low Risk";
    if (riskScore >= 65 || highCount >= 3) { grade = "F"; level = "Critical Traps"; }
    else if (riskScore >= 45 || highCount >= 2) { grade = "D"; level = "High Risk"; }
    else if (riskScore >= 25 || highCount >= 1) { grade = "C"; level = "Needs Redlines"; }
    else if (riskScore >= 10) { grade = "B"; level = "Minor Clauses"; }

    return { wordCount: words, riskScore, grade, level, findings, highCount, medCount, infoCount };
  }

  /* =========================================================================
   * 2. TRIPCRAFT — Multi-City Trip Budget & Pace Planner Engine
   * ========================================================================= */
  const FX_RATES = {
    USD: { symbol: "$", rate: 1.0, name: "US Dollar" },
    EUR: { symbol: "€", rate: 0.92, name: "Euro" },
    JPY: { symbol: "¥", rate: 152.0, name: "Japanese Yen" },
    GBP: { symbol: "£", rate: 0.79, name: "British Pound" },
    MXN: { symbol: "MX$", rate: 19.8, name: "Mexican Peso" },
    CAD: { symbol: "CA$", rate: 1.39, name: "Canadian Dollar" }
  };

  function planTripBudget(cfg) {
    const days = clamp(Math.round(Number(cfg.days || 5)), 1, 60);
    const nights = Math.max(0, days - 1);
    const travelers = clamp(Math.round(Number(cfg.travelers || 2)), 1, 20);
    const flightsPerPerson = Math.max(0, Number(cfg.flightsPerPerson || 0));
    const lodgingPerNight = Math.max(0, Number(cfg.lodgingPerNight || 0));
    const foodPerPersonDay = Math.max(0, Number(cfg.foodPerPersonDay || 0));
    const transitPerPersonDay = Math.max(0, Number(cfg.transitPerPersonDay || 0));
    const activitiesPerPersonDay = Math.max(0, Number(cfg.activitiesPerPersonDay || 0));
    const bufferPct = clamp(Number(cfg.bufferPct ?? 12), 0, 40);
    const currency = FX_RATES[cfg.currency] ? cfg.currency : "USD";
    const fx = FX_RATES[currency];

    const flightsTotal = round2(flightsPerPerson * travelers);
    const lodgingTotal = round2(lodgingPerNight * nights);
    const foodTotal = round2(foodPerPersonDay * travelers * days);
    const transitTotal = round2(transitPerPersonDay * travelers * days);
    const activitiesTotal = round2(activitiesPerPersonDay * travelers * days);
    const subtotal = round2(flightsTotal + lodgingTotal + foodTotal + transitTotal + activitiesTotal);
    const bufferTotal = round2(subtotal * (bufferPct / 100));
    const grandTotal = round2(subtotal + bufferTotal);
    const perPerson = round2(grandTotal / travelers);
    const perDayGroup = round2(grandTotal / days);
    const perPersonDay = round2(perPerson / days);
    const localTotal = round2(grandTotal * fx.rate);

    const categories = [
      { key: "flights", label: "Flights", amount: flightsTotal, color: "#38bdf8" },
      { key: "lodging", label: "Lodging", amount: lodgingTotal, color: "#c084fc" },
      { key: "food", label: "Food & Coffee", amount: foodTotal, color: "#34d399" },
      { key: "activities", label: "Activities", amount: activitiesTotal, color: "#fbbf24" },
      { key: "transit", label: "Local Transit", amount: transitTotal, color: "#fb7185" },
      { key: "buffer", label: `Buffer (${bufferPct}%)`, amount: bufferTotal, color: "#94a3b8" }
    ].map(c => ({
      ...c,
      sharePct: grandTotal > 0 ? round2((c.amount / grandTotal) * 100) : 0
    }));

    return {
      days, nights, travelers, currency, fxSymbol: fx.symbol, fxRate: fx.rate,
      flightsTotal, lodgingTotal, foodTotal, transitTotal, activitiesTotal,
      subtotal, bufferTotal, grandTotal, perPerson, perDayGroup, perPersonDay,
      localTotal, categories
    };
  }

  /* =========================================================================
   * 3. SELLEREXTREME — Multi-Marketplace Reseller Profit Calculator
   * ========================================================================= */
  const MARKETPLACES = [
    {
      id: "ebay", name: "eBay", color: "#38bdf8",
      feeFn: (price, adPct) => price * (0.1325 + adPct / 100) + 0.30,
      note: "13.25% FVF + $0.30 (+ promoted ad %)"
    },
    {
      id: "poshmark", name: "Poshmark", color: "#fb7185",
      feeFn: (price) => (price < 15 ? 2.95 : price * 0.20),
      note: "Flat $2.95 under $15, else 20%"
    },
    {
      id: "mercari", name: "Mercari", color: "#c084fc",
      feeFn: (price) => price * 0.10,
      note: "10% flat seller fee"
    },
    {
      id: "depop", name: "Depop", color: "#fbbf24",
      feeFn: (price, adPct) => price * (0.033 + (adPct > 0 ? 0.08 : 0)) + 0.45,
      note: "3.3% + $0.45 payment (+8% if boosted)"
    },
    {
      id: "whatnot", name: "Whatnot", color: "#60a5fa",
      feeFn: (price) => price * 0.109 + 0.30,
      note: "8% commission + 2.9% + $0.30 processing"
    },
    {
      id: "local", name: "Local Cash", color: "#34d399",
      feeFn: () => 0,
      note: "0% platform fee (local pickup)"
    }
  ];

  function calcResaleProfit(cfg) {
    const salePrice = Math.max(0, Number(cfg.salePrice || 0));
    const itemCost = Math.max(0, Number(cfg.itemCost || 0));
    const sellerShipping = Math.max(0, Number(cfg.sellerShipping || 0));
    const packaging = Math.max(0, Number(cfg.packaging || 0));
    const promotedPct = clamp(Number(cfg.promotedPct || 0), 0, 30);
    const taxReservePct = clamp(Number(cfg.taxReservePct || 0), 0, 45);
    const baseCost = itemCost + sellerShipping + packaging;

    const results = MARKETPLACES.map(mp => {
      const shippingForMp = mp.id === "local" ? 0 : sellerShipping;
      const packForMp = mp.id === "local" ? 0 : packaging;
      const directCost = itemCost + shippingForMp + packForMp;
      const fees = round2(salePrice > 0 ? mp.feeFn(salePrice, promotedPct) : 0);
      const preTaxProfit = round2(salePrice - fees - directCost);
      const taxReserve = preTaxProfit > 0 ? round2(preTaxProfit * (taxReservePct / 100)) : 0;
      const netProfit = round2(preTaxProfit - taxReserve);
      const marginPct = salePrice > 0 ? round2((netProfit / salePrice) * 100) : 0;
      const roiPct = directCost > 0 ? round2((netProfit / directCost) * 100) : (netProfit > 0 ? 999 : 0);

      // Binary search exact break-even sale price (where preTaxProfit == 0)
      let lo = directCost, hi = Math.max(directCost * 3 + 20, 50);
      for (let i = 0; i < 32; i++) {
        const mid = (lo + hi) / 2;
        if (mid - mp.feeFn(mid, promotedPct) - directCost >= 0) hi = mid;
        else lo = mid;
      }
      const breakEvenPrice = round2(hi);

      return {
        id: mp.id, name: mp.name, color: mp.color, note: mp.note,
        fees, directCost: round2(directCost), preTaxProfit, taxReserve,
        netProfit, marginPct, roiPct, breakEvenPrice
      };
    });

    const onlineOnly = results.filter(r => r.id !== "local").sort((a, b) => b.netProfit - a.netProfit);
    const bestOnline = onlineOnly[0] || results[0];
    return { salePrice, baseCost: round2(baseCost), results, bestOnline };
  }

  /* =========================================================================
   * 4. FILAMENTBID — 3D Print Cost & Client Quote Calculator
   * ========================================================================= */
  const FILAMENT_PRESETS = {
    PLA: { name: "PLA Standard", pricePerKg: 22, watts: 115 },
    PETG: { name: "PETG Tough", pricePerKg: 26, watts: 135 },
    ABS: { name: "ABS / ASA", pricePerKg: 30, watts: 175 },
    TPU: { name: "TPU Flexible", pricePerKg: 36, watts: 120 },
    PACF: { name: "PA-CF Nylon Carbon", pricePerKg: 78, watts: 195 },
    RESIN: { name: "Engineering Resin", pricePerKg: 42, watts: 65 }
  };

  function calc3DPrintQuote(cfg) {
    const weightG = Math.max(1, Number(cfg.weightG || 85));
    const spoolPricePerKg = Math.max(1, Number(cfg.spoolPricePerKg || 24));
    const wastePct = clamp(Number(cfg.wastePct ?? 12), 0, 80);
    const printHours = Math.max(0.1, Number(cfg.printHours || 4.5));
    const watts = Math.max(10, Number(cfg.watts || 130));
    const kwhRate = Math.max(0, Number(cfg.kwhRate ?? 0.16));
    const machineHourly = Math.max(0, Number(cfg.machineHourly ?? 1.25));
    const laborMinutes = Math.max(0, Number(cfg.laborMinutes ?? 15));
    const laborHourly = Math.max(0, Number(cfg.laborHourly ?? 35));
    const failurePct = clamp(Number(cfg.failurePct ?? 8), 0, 50);
    const marginPct = clamp(Number(cfg.marginPct ?? 45), 0, 85);
    const qty = clamp(Math.round(Number(cfg.qty || 1)), 1, 500);
    const hardwareExtras = Math.max(0, Number(cfg.hardwareExtras || 0));

    const effectiveGrams = weightG * (1 + wastePct / 100);
    const materialCostUnit = (effectiveGrams / 1000) * spoolPricePerKg;
    const energyCostUnit = (watts / 1000) * printHours * kwhRate;
    const machineCostUnit = printHours * machineHourly;
    // Labor amortized slightly on batches (setup once + 60% per extra unit)
    const laborUnitMinutes = qty === 1 ? laborMinutes : (laborMinutes + (qty - 1) * laborMinutes * 0.6) / qty;
    const laborCostUnit = (laborUnitMinutes / 60) * laborHourly;
    const directUnit = materialCostUnit + energyCostUnit + machineCostUnit + laborCostUnit + hardwareExtras;
    const failureBufferUnit = directUnit * (failurePct / 100);
    const trueUnitCost = directUnit + failureBufferUnit;

    // Volume discount on margin for larger batches
    const batchDiscountPct = qty >= 50 ? 15 : qty >= 20 ? 10 : qty >= 10 ? 6 : 0;
    const rawUnitPrice = trueUnitCost / Math.max(0.1, 1 - marginPct / 100);
    const unitPrice = round2(rawUnitPrice * (1 - batchDiscountPct / 100));
    const unitProfit = round2(unitPrice - trueUnitCost);
    const totalCost = round2(trueUnitCost * qty);
    const totalQuote = round2(unitPrice * qty);
    const totalProfit = round2(totalQuote - totalCost);
    const effectiveMarginPct = unitPrice > 0 ? round2((unitProfit / unitPrice) * 100) : 0;
    const totalGrams = round2(effectiveGrams * qty);
    const totalPrintHours = round2(printHours * qty);

    return {
      qty, totalGrams, totalPrintHours, batchDiscountPct,
      materialCostUnit: round2(materialCostUnit),
      energyCostUnit: round2(energyCostUnit),
      machineCostUnit: round2(machineCostUnit),
      laborCostUnit: round2(laborCostUnit),
      hardwareExtras: round2(hardwareExtras),
      failureBufferUnit: round2(failureBufferUnit),
      trueUnitCost: round2(trueUnitCost),
      unitPrice, unitProfit, totalCost, totalQuote, totalProfit, effectiveMarginPct
    };
  }

  /* =========================================================================
   * 5. TRIMLEDGER — Real 2D Guillotine / Shelf Plywood Cut-List Optimizer
   * ========================================================================= */
  const PART_PALETTE = [
    "#34d399", "#38bdf8", "#fbbf24", "#c084fc", "#fb7185",
    "#2dd4bf", "#60a5fa", "#f59e0b", "#a78bfa", "#f472b6"
  ];

  function packCutList2D(sheetW, sheetH, kerf, parts, allowRotate, sheetCost) {
    const SW = Math.max(4, Number(sheetW || 48));
    const SH = Math.max(4, Number(sheetH || 96));
    const K = clamp(Number(kerf ?? 0.125), 0, 0.5);
    const rotateOk = allowRotate !== false;
    const costPerSheet = Math.max(0, Number(sheetCost ?? 58));

    // Expand part quantities into individual items
    const items = [];
    const oversized = [];
    (parts || []).forEach((p, idx) => {
      const w = Number(p.w);
      const h = Number(p.h);
      const qty = clamp(Math.round(Number(p.qty || 1)), 1, 200);
      const label = String(p.label || `Part ${idx + 1}`).trim() || `Part ${idx + 1}`;
      const color = PART_PALETTE[idx % PART_PALETTE.length];
      if (!(w > 0 && h > 0)) return;
      const fitsNormal = w <= SW && h <= SH;
      const fitsRot = rotateOk && h <= SW && w <= SH;
      if (!fitsNormal && !fitsRot) {
        oversized.push({ label, w, h, qty });
        return;
      }
      for (let q = 0; q < qty; q++) {
        items.push({ label, w, h, color, area: w * h });
      }
    });

    // Sort by longest side descending, then area descending (Best-Fit Guillotine heuristic)
    items.sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.area - a.area);

    // Maintain free rectangles per sheet (Guillotine split with kerf)
    const sheets = [];
    function newSheet() {
      const s = { index: sheets.length, rects: [], free: [{ x: 0, y: 0, w: SW, h: SH }] };
      sheets.push(s);
      return s;
    }

    function placeInSheet(sheet, item) {
      let best = null;
      for (let i = 0; i < sheet.free.length; i++) {
        const f = sheet.free[i];
        const orientations = [{ w: item.w, h: item.h, rotated: false }];
        if (rotateOk && item.w !== item.h) {
          orientations.push({ w: item.h, h: item.w, rotated: true });
        }
        for (const o of orientations) {
          if (o.w <= f.w + 1e-6 && o.h <= f.h + 1e-6) {
            // Best Short Side Fit score
            const leftoverH = f.w - o.w;
            const leftoverV = f.h - o.h;
            const shortSide = Math.min(leftoverH, leftoverV);
            const longSide = Math.max(leftoverH, leftoverV);
            if (!best || shortSide < best.shortSide || (shortSide === best.shortSide && longSide < best.longSide)) {
              best = { idx: i, f, w: o.w, h: o.h, rotated: o.rotated, shortSide, longSide };
            }
          }
        }
      }
      if (!best) return false;

      const f = best.f;
      sheet.rects.push({
        x: round2(f.x), y: round2(f.y), w: round2(best.w), h: round2(best.h),
        rotated: best.rotated, label: item.label, color: item.color
      });

      // Remove used free rect and Guillotine split remaining area respecting blade kerf K
      sheet.free.splice(best.idx, 1);
      const rightW = f.w - best.w - K;
      const bottomH = f.h - best.h - K;

      // Split along shorter leftover axis to keep larger contiguous offcut
      if (rightW >= bottomH) {
        if (rightW > 0.25) sheet.free.push({ x: f.x + best.w + K, y: f.y, w: rightW, h: f.h });
        if (bottomH > 0.25) sheet.free.push({ x: f.x, y: f.y + best.h + K, w: best.w, h: bottomH });
      } else {
        if (bottomH > 0.25) sheet.free.push({ x: f.x, y: f.y + best.h + K, w: f.w, h: bottomH });
        if (rightW > 0.25) sheet.free.push({ x: f.x + best.w + K, y: f.y, w: rightW, h: best.h });
      }
      return true;
    }

    for (const item of items) {
      let placed = false;
      for (const s of sheets) {
        if (placeInSheet(s, item)) { placed = true; break; }
      }
      if (!placed) {
        const s = newSheet();
        placeInSheet(s, item);
      }
    }

    const totalPartsArea = items.reduce((acc, it) => acc + it.w * it.h, 0);
    const totalStockArea = Math.max(1, sheets.length * SW * SH);
    const utilizationPct = sheets.length > 0 ? round2((totalPartsArea / totalStockArea) * 100) : 0;
    const wastePct = sheets.length > 0 ? round2(100 - utilizationPct) : 0;

    return {
      sheetW: SW, sheetH: SH, kerf: K, allowRotate: rotateOk,
      sheetCount: sheets.length,
      partCount: items.length,
      utilizationPct, wastePct,
      totalCost: round2(sheets.length * costPerSheet),
      oversized,
      sheets: sheets.map(s => ({
        index: s.index,
        rects: s.rects,
        usedPct: round2((s.rects.reduce((a, r) => a + r.w * r.h, 0) / (SW * SH)) * 100)
      }))
    };
  }

  /* =========================================================================
   * 6. ROADOPS — Owner-Operator Trucking Rate-Per-Mile & Net Profit Engine
   * ========================================================================= */
  function calcTruckingLoad(cfg) {
    const loadedMiles = Math.max(1, Number(cfg.loadedMiles || 640));
    const deadheadMiles = Math.max(0, Number(cfg.deadheadMiles || 65));
    const totalMiles = loadedMiles + deadheadMiles;
    const linehaul = Math.max(0, Number(cfg.linehaul || 1850));
    const fuelSurcharge = Math.max(0, Number(cfg.fuelSurcharge || 0));
    const accessorials = Math.max(0, Number(cfg.accessorials || 0));
    const mpg = Math.max(2, Number(cfg.mpg || 6.8));
    const dieselPrice = Math.max(0, Number(cfg.dieselPrice || 3.85));
    const factoringPct = clamp(Number(cfg.factoringPct ?? 2.5), 0, 10);
    const dispatchPct = clamp(Number(cfg.dispatchPct ?? 0), 0, 20);
    const maintPerMile = Math.max(0, Number(cfg.maintPerMile ?? 0.22));
    const tollsAndScale = Math.max(0, Number(cfg.tollsAndScale || 45));
    const fixedDaily = Math.max(0, Number(cfg.fixedDaily ?? 185));
    const tripDays = Math.max(0.5, Number(cfg.tripDays || 1.5));
    const targetNetRpm = Math.max(0, Number(cfg.targetNetRpm ?? 1.25));

    const grossRevenue = round2(linehaul + fuelSurcharge + accessorials);
    const loadedRpm = round2(grossRevenue / loadedMiles);
    const allInRpm = round2(grossRevenue / totalMiles);
    const deadheadPct = round2((deadheadMiles / totalMiles) * 100);

    const gallons = totalMiles / mpg;
    const fuelCost = round2(gallons * dieselPrice);
    const factoringCost = round2(grossRevenue * (factoringPct / 100));
    const dispatchCost = round2(grossRevenue * (dispatchPct / 100));
    const maintCost = round2(totalMiles * maintPerMile);
    const fixedCost = round2(fixedDaily * tripDays);
    const totalCost = round2(fuelCost + factoringCost + dispatchCost + maintCost + tollsAndScale + fixedCost);

    const trueCpm = round2(totalCost / totalMiles);
    const netProfit = round2(grossRevenue - totalCost);
    const netRpm = round2(netProfit / totalMiles);
    const profitPerDay = round2(netProfit / tripDays);
    const marginPct = grossRevenue > 0 ? round2((netProfit / grossRevenue) * 100) : 0;

    // Exact Counter-Offer Gross Revenue needed so Net Profit / totalMiles >= targetNetRpm
    // gross * (1 - feeRate) - nonPctCosts = targetNetRpm * totalMiles
    const feeRate = (factoringPct + dispatchPct) / 100;
    const nonPctCosts = fuelCost + maintCost + tollsAndScale + fixedCost;
    const counterOfferGross = round2((nonPctCosts + targetNetRpm * totalMiles) / Math.max(0.5, 1 - feeRate));
    const counterOfferLoadedRpm = round2(counterOfferGross / loadedMiles);

    let verdict = "STRONG LOAD";
    if (netRpm < 0.35) verdict = "PASS / COUNTER HARD";
    else if (netRpm < targetNetRpm) verdict = "NEGOTIATE UP";

    return {
      loadedMiles, deadheadMiles, totalMiles, deadheadPct,
      grossRevenue, loadedRpm, allInRpm,
      fuelCost, factoringCost, dispatchCost, maintCost, tollsAndScale: round2(tollsAndScale), fixedCost,
      totalCost, trueCpm, netProfit, netRpm, profitPerDay, marginPct,
      targetNetRpm, counterOfferGross, counterOfferLoadedRpm, verdict
    };
  }

  return {
    CONTRACT_RULES,
    CONTRACT_SAMPLES,
    scanContractClauses,
    FX_RATES,
    planTripBudget,
    MARKETPLACES,
    calcResaleProfit,
    FILAMENT_PRESETS,
    calc3DPrintQuote,
    packCutList2D,
    calcTruckingLoad
  };
});
