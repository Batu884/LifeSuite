(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.LifeSuiteUtils = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>'"]/g, (character) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#39;",
      '"': "&quot;"
    })[character]);
  }

  function normalizeExternalUrl(value) {
    const input = String(value == null ? "" : value).trim();
    if (!input) return null;
    const candidate = /^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`;
    try {
      const parsed = new URL(candidate);
      if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) return null;
      return parsed.href;
    } catch (_error) {
      return null;
    }
  }

  function buildRoutineAlarms(schedule) {
    return (Array.isArray(schedule) ? schedule : [])
      .filter((item) => item && /^([01]\d|2[0-3]):[0-5]\d$/.test(String(item.time || "")) && item.text)
      .map((item) => ({
        id: String(item.id),
        time: item.time,
        title: "Daily Program",
        message: String(item.text),
        skipToday: item.completed === true || item.failed === true
      }));
  }

  async function invokeFirstAvailable(target, methodNames, ...args) {
    for (const methodName of methodNames) {
      if (target && typeof target[methodName] === "function") {
        let result = await target[methodName](...args);
        if (typeof result === "string") {
          try {
            result = JSON.parse(result);
          } catch (_) {
            // Non-JSON return values are valid for legacy bridge methods.
          }
        }
        if (result && typeof result === "object" && result.success === false) {
          throw new Error(result.error || "The requested operation failed.");
        }
        return result;
      }
    }
    throw new Error("Requested bridge operation is unavailable.");
  }

  function normalizeTaskPriority(value) {
    return value === "high" || value === "medium" || value === "low"
      ? value
      : "medium";
  }

  function normalizeCalorieGoal(value) {
    const parsed = Math.round(Number(value));
    return Number.isFinite(parsed) && parsed >= 100 && parsed <= 20000 ? parsed : 2000;
  }

  function normalizeCalorieAmount(value) {
    const parsed = Math.round(Number(value));
    return Number.isFinite(parsed) && parsed > 0 && parsed <= 20000 ? parsed : 0;
  }

  function calorieTotalsForDate(entries, date) {
    const meals = { breakfast: 0, lunch: 0, dinner: 0, snacks: 0 };
    let consumed = 0;
    (Array.isArray(entries) ? entries : []).forEach((entry) => {
      if (!entry || entry.date !== date) return;
      const amount = normalizeCalorieAmount(entry.calories);
      if (!amount) return;
      const meal = Object.prototype.hasOwnProperty.call(meals, entry.meal) ? entry.meal : "snacks";
      meals[meal] += amount;
      consumed += amount;
    });
    return { consumed, meals };
  }

  function parseServingGrams(value) {
    const match = String(value == null ? "" : value).replace(",", ".").match(/([\d.]+)\s*(?:g|gr)\b/i);
    const grams = match ? Number(match[1]) : 0;
    return Number.isFinite(grams) && grams > 0 && grams <= 5000 ? grams : 0;
  }

  function extractBarcodeProduct(response, barcode) {
    const product = response && response.product;
    if (!product || (response.status && response.status !== "success")) return null;
    const nutriments = product.nutriments || {};
    const kcal100 = Number(nutriments["energy-kcal_100g"] || 0);
    const kcalServing = Number(nutriments["energy-kcal_serving"] || 0);
    const servingGrams = Number(product.serving_quantity || 0) || parseServingGrams(product.serving_size);
    let calories = 0;
    let basis = "";
    if (Number.isFinite(kcalServing) && kcalServing > 0) {
      calories = Math.round(kcalServing);
      basis = product.serving_size ? `per serving (${product.serving_size})` : "per serving";
    } else if (Number.isFinite(kcal100) && kcal100 > 0 && servingGrams > 0) {
      calories = Math.round(kcal100 * servingGrams / 100);
      basis = `per serving (${servingGrams} g)`;
    } else if (Number.isFinite(kcal100) && kcal100 > 0) {
      calories = Math.round(kcal100);
      basis = "per 100 g";
    }
    const name = String(product.product_name_tr || product.product_name || product.brands || "Scanned product").trim().slice(0, 80);
    return calories ? {
      barcode: String(product.code || barcode || ""),
      name,
      calories,
      basis,
      brand: String(product.brands || "").trim().slice(0, 80)
    } : null;
  }

  function parseFoodAnalysisResponse(value) {
    let text = String(value == null ? "" : value).trim();
    text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    try {
      const parsed = JSON.parse(text.slice(start, end + 1));
      const calories = normalizeCalorieAmount(parsed.calories);
      const name = String(parsed.name || "Estimated meal").trim().slice(0, 80);
      const confidence = ["low", "medium", "high"].includes(parsed.confidence) ? parsed.confidence : "low";
      const meal = ["breakfast", "lunch", "dinner", "snacks"].includes(parsed.meal) ? parsed.meal : "lunch";
      const basis = String(parsed.basis || "Visual estimate from the photo").trim().slice(0, 180);
      return name && calories ? { name, calories, confidence, meal, basis } : null;
    } catch (_error) {
      return null;
    }
  }

  return {
    escapeHTML,
    normalizeExternalUrl,
    buildRoutineAlarms,
    invokeFirstAvailable,
    normalizeTaskPriority,
    normalizeCalorieGoal,
    normalizeCalorieAmount,
    calorieTotalsForDate,
    parseServingGrams,
    extractBarcodeProduct,
    parseFoodAnalysisResponse
  };
});
