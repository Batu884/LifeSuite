let selectedCalorieDate = localDateStr();
let editingCalorieEntryId = null;

const CALORIE_MEALS = [
  { key: "breakfast", label: "Breakfast", icon: "sunrise" },
  { key: "lunch", label: "Lunch", icon: "sun" },
  { key: "dinner", label: "Dinner", icon: "moon" },
  { key: "snacks", label: "Snacks", icon: "apple" }
];

function normalizeCalorieGoal(value) {
  const parsed = Math.round(Number(value));
  return Number.isFinite(parsed) && parsed >= 100 && parsed <= 20000 ? parsed : 2000;
}

function normalizeCalorieAmount(value) {
  const parsed = Math.round(Number(value));
  return Number.isFinite(parsed) && parsed > 0 && parsed <= 20000 ? parsed : 0;
}

function normalizeCalorieData(data) {
  const source = data && typeof data === "object" ? data : {};
  return {
    dailyGoal: normalizeCalorieGoal(source.dailyGoal),
    entries: (Array.isArray(source.entries) ? source.entries : []).filter(entry =>
      entry && typeof entry.id === "string" && /^\d{4}-\d{2}-\d{2}$/.test(entry.date || "")
      && typeof entry.name === "string" && normalizeCalorieAmount(entry.calories) > 0
    ).map(entry => ({
      ...entry,
      name: entry.name.trim().slice(0, 80),
      calories: normalizeCalorieAmount(entry.calories),
      meal: ["breakfast", "lunch", "dinner", "snacks"].includes(entry.meal) ? entry.meal : "snacks"
    }))
  };
}

function calorieTotalsForDate(entries, date) {
  const meals = { breakfast: 0, lunch: 0, dinner: 0, snacks: 0 };
  let consumed = 0;
  (Array.isArray(entries) ? entries : []).forEach(entry => {
    if (!entry || entry.date !== date) return;
    const amount = normalizeCalorieAmount(entry.calories);
    if (!amount) return;
    const meal = Object.prototype.hasOwnProperty.call(meals, entry.meal) ? entry.meal : "snacks";
    meals[meal] += amount;
    consumed += amount;
  });
  return { consumed, meals };
}

const CALORIE_MEAL_ICONS = {
  sunrise: `<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"><path d="M17 18a5 5 0 0 0-10 0"></path><path d="M12 2v7M4.22 10.22l1.42 1.42M1 18h2M21 18h2M18.36 11.64l1.42-1.42M23 22H1"></path></svg>`,
  sun: `<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path></svg>`,
  moon: `<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`,
  apple: `<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"><path d="M12 6c-1.5-2.5.5-4 2.5-4"></path><path d="M18.5 8.5c-2.2-2.2-4.8-1.2-6.5 0-1.7-1.2-4.3-2.2-6.5 0-3.8 3.8.9 12.5 4.2 12.5 1.1 0 1.6-.5 2.3-.5s1.2.5 2.3.5c3.3 0 8-8.7 4.2-12.5z"></path></svg>`
};

function calorieDateObject(dateStr) {
  const date = new Date(`${dateStr}T12:00:00`);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

function calorieEntryId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === "function") return globalThis.crypto.randomUUID();
  return `cal-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function renderCalories() {
  const root = document.getElementById("calorie-meals");
  if (!root) return;
  appData.calories = normalizeCalorieData(appData.calories);
  const goal = appData.calories.dailyGoal;
  const entries = appData.calories.entries.filter(entry => entry.date === selectedCalorieDate)
    .sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
  const totals = calorieTotalsForDate(entries, selectedCalorieDate);
  const remaining = goal - totals.consumed;
  const percent = Math.round((totals.consumed / goal) * 100);
  const visualPercent = Math.min(100, Math.max(0, percent));
  const dateInput = document.getElementById("calorie-date");
  const goalInput = document.getElementById("calorie-goal");
  dateInput.value = selectedCalorieDate;
  if (document.activeElement !== goalInput) goalInput.value = goal;
  const selected = calorieDateObject(selectedCalorieDate);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  let dateLabel = selected.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
  if (selectedCalorieDate === localDateStr()) dateLabel = "Today";
  else if (selectedCalorieDate === localDateStr(yesterday)) dateLabel = "Yesterday";
  document.getElementById("calorie-date-label").textContent = dateLabel;
  document.getElementById("calorie-consumed").textContent = totals.consumed.toLocaleString();
  document.getElementById("calorie-remaining").textContent = Math.abs(remaining).toLocaleString();
  document.getElementById("calorie-balance-label").textContent = remaining >= 0 ? "Remaining" : "Over goal";
  document.getElementById("calorie-progress-label").textContent = `${percent}% of ${goal.toLocaleString()} kcal`;
  document.getElementById("calorie-entry-count").textContent = entries.length === 1 ? "1 entry" : `${entries.length} entries`;
  document.getElementById("calorie-progress-fill").style.width = `${visualPercent}%`;
  const ring = document.getElementById("calorie-ring");
  ring.style.setProperty("--calorie-progress", `${visualPercent * 3.6}deg`);
  ring.classList.toggle("over-goal", remaining < 0);

  root.innerHTML = CALORIE_MEALS.map(meal => {
    const mealEntries = entries.filter(entry => entry.meal === meal.key);
    const rows = mealEntries.length ? mealEntries.map(entry => `
      <div class="calorie-entry"><div class="calorie-entry-copy"><strong>${escapeHTML(entry.name)}</strong><span>${entry.calories.toLocaleString()} kcal</span></div>
        <div class="calorie-entry-actions"><button class="action-btn edit-btn" type="button" data-calorie-edit="${escapeHTML(entry.id)}" title="Edit entry" aria-label="Edit ${escapeHTML(entry.name)}">${ICONS.edit}</button><button class="action-btn delete-btn" type="button" data-calorie-delete="${escapeHTML(entry.id)}" title="Delete entry" aria-label="Delete ${escapeHTML(entry.name)}">${ICONS.trash}</button></div></div>
    `).join("") : '<p class="calorie-empty">Nothing logged</p>';
    return `<section class="calorie-meal glass-card"><div class="calorie-meal-header"><span class="calorie-meal-icon">${CALORIE_MEAL_ICONS[meal.icon]}</span><div><h3>${meal.label}</h3><span>${totals.meals[meal.key].toLocaleString()} kcal</span></div><button class="icon-btn calorie-meal-add" type="button" data-calorie-add="${meal.key}" title="Add to ${meal.label}" aria-label="Add to ${meal.label}"><svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2.5" fill="none" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg></button></div><div class="calorie-entry-list">${rows}</div></section>`;
  }).join("");
  root.querySelectorAll("[data-calorie-add]").forEach(button => button.addEventListener("click", () => openCalorieModal(button.dataset.calorieAdd)));
  root.querySelectorAll("[data-calorie-edit]").forEach(button => button.addEventListener("click", () => editCalorieEntry(button.dataset.calorieEdit)));
  root.querySelectorAll("[data-calorie-delete]").forEach(button => button.addEventListener("click", () => deleteCalorieEntry(button.dataset.calorieDelete)));
}

function setCalorieDate(value) { if (/^\d{4}-\d{2}-\d{2}$/.test(value || "")) { selectedCalorieDate = value; renderCalories(); } }
function shiftCalorieDate(days) { const date = calorieDateObject(selectedCalorieDate); date.setDate(date.getDate() + Number(days || 0)); selectedCalorieDate = localDateStr(date); renderCalories(); }
function saveCalorieGoal(value) { const goal = normalizeCalorieGoal(value); appData.calories.dailyGoal = goal; saveData(); renderCalories(); showStatusToast(`Daily calorie goal set to ${goal.toLocaleString()} kcal.`); }

function openCalorieModal(meal = "breakfast") {
  editingCalorieEntryId = null;
  document.getElementById("calorie-form").reset();
  const captureNote = document.getElementById("calorie-capture-note");
  if (captureNote) {
    captureNote.textContent = "";
    captureNote.className = "calorie-capture-note hidden";
  }
  document.getElementById("calorie-entry-date").value = selectedCalorieDate;
  document.getElementById("calorie-meal").value = CALORIE_MEALS.some(item => item.key === meal) ? meal : "breakfast";
  document.getElementById("calorie-modal-title").textContent = "Add Food";
  document.getElementById("calorie-submit-btn").textContent = "Add Entry";
  openModal("calorie-modal");
  setTimeout(() => document.getElementById("calorie-food-name")?.focus(), 80);
}

function editCalorieEntry(id) {
  const entry = appData.calories.entries.find(item => item.id === id);
  if (!entry) return;
  editingCalorieEntryId = id;
  document.getElementById("calorie-food-name").value = entry.name;
  document.getElementById("calorie-amount").value = entry.calories;
  document.getElementById("calorie-meal").value = entry.meal;
  document.getElementById("calorie-entry-date").value = entry.date;
  document.getElementById("calorie-modal-title").textContent = "Edit Food";
  document.getElementById("calorie-submit-btn").textContent = "Save Changes";
  openModal("calorie-modal");
}

function handleCalorieSubmit(event) {
  event.preventDefault();
  const name = document.getElementById("calorie-food-name").value.trim().slice(0, 80);
  const calories = normalizeCalorieAmount(document.getElementById("calorie-amount").value);
  const meal = document.getElementById("calorie-meal").value;
  const date = document.getElementById("calorie-entry-date").value;
  if (!name || !calories || !CALORIE_MEALS.some(item => item.key === meal) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) { showToast("Enter a food name, valid calories, meal, and date.", "error"); return; }
  if (editingCalorieEntryId) {
    const entry = appData.calories.entries.find(item => item.id === editingCalorieEntryId);
    if (entry) Object.assign(entry, { name, calories, meal, date, updatedAt: new Date().toISOString() });
  } else appData.calories.entries.push({ id: calorieEntryId(), name, calories, meal, date, createdAt: new Date().toISOString() });
  selectedCalorieDate = date;
  const wasEditing = Boolean(editingCalorieEntryId);
  editingCalorieEntryId = null;
  saveData(); renderCalories(); closeModal("calorie-modal");
  showStatusToast(wasEditing ? "Calorie entry updated." : "Food added to calories.");
}

function deleteCalorieEntry(id) {
  const before = appData.calories.entries.length;
  appData.calories.entries = appData.calories.entries.filter(entry => entry.id !== id);
  if (appData.calories.entries.length === before) return;
  saveData(); renderCalories(); showStatusToast("Calorie entry deleted.");
}

function resetCalorieModal() {
  editingCalorieEntryId = null;
  document.getElementById("calorie-form").reset();
  document.getElementById("calorie-modal-title").textContent = "Add Food";
  document.getElementById("calorie-submit-btn").textContent = "Add Entry";
}
