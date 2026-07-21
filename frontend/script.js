// The packaged Android page deliberately stays on its stable file origin.
// Server URL changes only affect optional API sync, never the phone's storage.

let api = null;
let currentTab = "dashboard";
let currentStoreFilter = "all";
let currentTaskFilter = "active";
let currentTaskSort = "date";
let pendingWipeResolve = null;

let appData = {
  schedule: [],
  wishlist: [],
  tasks: [],
  activityHistory: [],
  calories: { dailyGoal: 2000, entries: [] },
  settings: {
    theme: "dark",
    notifications: true
  }
};

// Local-timezone date as YYYY-MM-DD. Never use toISOString() for "today" —
// it returns UTC, which is a different day than the user's clock for hours
// around midnight (e.g. UTC+3: local Tuesday 01:00 is still Monday in UTC).
function localDateStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

// SVG Icons Constants for dynamically generated content
const ICONS = {
  trash: `<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>`,
  check: `<svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
  externalLink: `<svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`,
  calendar: `<svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>`,
  edit: `<svg viewBox="0 0 24 24" width="15" height="15" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>`,
  alertTriangle: `<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`,
  flame: `<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"></path></svg>`,
  moon: `<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`,
  sparkle: `<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z"></path></svg>`,
  fail: `<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"><circle cx="12" cy="12" r="9"></circle><path d="m9 9 6 6m0-6-6 6"></path></svg>`
};

function normalizeDataShape() {
  appData.schedule = Array.isArray(appData.schedule) ? appData.schedule : [];
  appData.wishlist = Array.isArray(appData.wishlist) ? appData.wishlist : [];
  appData.tasks = Array.isArray(appData.tasks) ? appData.tasks : [];
  appData.activityHistory = Array.isArray(appData.activityHistory) ? appData.activityHistory : [];
  appData.calories = normalizeCalorieData(appData.calories);
  appData.settings = appData.settings || {};
}

function recordOutcome(kind, item, outcome, source, date = localDateStr()) {
  normalizeDataShape();
  const key = `${kind}:${item.id}:${date}:${outcome}`;
  if (appData.activityHistory.some(entry => entry.key === key)) return;
  appData.activityHistory.push({
    key,
    kind,
    itemId: item.id,
    text: item.text || item.name || "Untitled",
    outcome,
    source,
    date,
    recordedAt: new Date().toISOString()
  });
  appData.activityHistory = appData.activityHistory.slice(-500);
}

document.addEventListener("DOMContentLoaded", () => {
  // Initialize QWebChannel
  if (typeof qt !== "undefined") {
    new QWebChannel(qt.webChannelTransport, (channel) => {
      api = channel.objects.api;
      console.log("Connected to Python API via WebChannel.");
      
      // Connect python dataChanged signal to update UI reactively
      api.dataChanged.connect((data_str) => {
        try {
          appData = JSON.parse(data_str);
          renderAll();
        } catch (e) {
          console.error("Error updating from dataChanged signal:", e);
        }
      });
      if (api.wipeFinished && api.wipeFinished.connect) {
        api.wipeFinished.connect((resultStr) => {
          if (!pendingWipeResolve) return;
          let result = { success: false, error: "Invalid delete response" };
          try { result = JSON.parse(resultStr); } catch (_) {}
          pendingWipeResolve(result);
          pendingWipeResolve = null;
        });
      }

      loadData();
    });
  } else {
    console.warn("Qt webChannelTransport not detected. Connecting via HTTP REST API.");
    setupRestApiBridge();
  }

  // Setup Event Listeners
  initClock();
  initNavigation();
  initFilters();
  initViewAllButtons();
  initRain();
  syncAppearanceControls();
  updateFocusUI();
  initNotifications();
  initProactiveAI();
  initIntro();
  initMobileViewport();
  initAndroidRuntime();
  // Register Service Worker for installable PWA support
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js')
      .then(reg => console.log('ServiceWorker registered with scope: ', reg.scope))
      .catch(err => console.error('ServiceWorker registration failed: ', err));
  }
});

// --- CLOCK & DATE ---
function initClock() {
  const timeEl = document.getElementById("live-time");
  const dateEl = document.getElementById("live-date");
  const greetingTimeEl = document.getElementById("greeting-time");

  function updateTime() {
    const now = new Date();
    
    // Time format: 12-hour with AM/PM
    let hours = now.getHours();
    const minutes = now.getMinutes().toString().padStart(2, "0");
    const seconds = now.getSeconds().toString().padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12;
    hours = hours ? hours : 12; // hour '0' should be '12'
    timeEl.textContent = `${hours}:${minutes}:${seconds} ${ampm}`;

    // Date format: Saturday, July 18
    const options = { weekday: 'long', month: 'long', day: 'numeric' };
    dateEl.textContent = now.toLocaleDateString('en-US', options);

    // Update greeting phrase based on hour
    const currentHour = now.getHours();
    if (currentHour < 12) {
      greetingTimeEl.textContent = "Good morning,";
    } else if (currentHour < 18) {
      greetingTimeEl.textContent = "Good afternoon,";
    } else {
      greetingTimeEl.textContent = "Good evening,";
    }
  }

  updateTime();
  setInterval(updateTime, 1000);
}

// --- NAVIGATION & TABS ---
function initNavigation() {
  const navItems = document.querySelectorAll(".nav-item");
  const tabViews = document.querySelectorAll(".tab-view");

  navItems.forEach(item => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      const tabName = item.getAttribute("data-tab");
      
      // Update Navigation styling
      navItems.forEach(nav => nav.classList.remove("active"));
      item.classList.add("active");

      // Switch view panel
      switchTab(tabName);
    });
  });
}

function switchTab(tabName) {
  const tabViews = document.querySelectorAll(".tab-view");
  tabViews.forEach(view => {
    view.classList.remove("active-view");
    if (view.id === tabName) {
      view.classList.add("active-view");
    }
  });
  currentTab = tabName;
  if (tabName === "copilot") {
    const nav = document.getElementById("nav-copilot");
    if (nav) nav.classList.remove("has-dot");
  }
  const activeView = document.getElementById(tabName);
  if (activeView) activeView.scrollTop = 0;
}

function initViewAllButtons() {
  // Let dashboard cards link directly to specific tabs
  document.querySelectorAll(".view-all-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const tabName = btn.getAttribute("data-tab");
      const navItem = document.querySelector(`.nav-item[data-tab="${tabName}"]`);
      if (navItem) {
        navItem.click();
      }
    });
  });
}

// --- FILTERS & INTERACTIVITY ---
function initFilters() {
  // Wishlist store tabs
  const storeFilters = document.querySelectorAll(".filter-tab");
  storeFilters.forEach(tab => {
    tab.addEventListener("click", () => {
      storeFilters.forEach(t => t.classList.remove("active"));
      tab.classList.add("active");
      currentStoreFilter = tab.getAttribute("data-filter");
      renderWishlist();
    });
  });

  // Task filter side buttons
  const taskFilters = document.querySelectorAll(".task-filter-btn");
  taskFilters.forEach(btn => {
    btn.addEventListener("click", () => {
      taskFilters.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentTaskFilter = btn.getAttribute("data-task-filter");
      renderTasks();
    });
  });

  // Task sort side buttons
  const taskSorts = document.querySelectorAll(".task-sort-btn");
  taskSorts.forEach(btn => {
    btn.addEventListener("click", () => {
      taskSorts.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentTaskSort = btn.getAttribute("data-task-sort");
      renderTasks();
    });
  });
}

// --- BACKEND BINDINGS & LOAD/SAVE ---
function loadData() {
  if (api) {
    api.loadData((data_str) => {
      try {
        appData = JSON.parse(data_str);
        renderAll();
      } catch (e) {
        console.error("Error parsing backend data:", e);
      }
    });
  }
}

function saveData() {
  if (api) {
    api.saveData(JSON.stringify(appData));
  } else {
    localStorage.setItem("lifesuite_data", JSON.stringify(appData));
  }
  updateOverallProgress();
}

function setupRestApiBridge() {
  let apiBase = localStorage.getItem("lifesuite_server_url") || window.location.origin;
  if (apiBase.endsWith("/")) {
    apiBase = apiBase.slice(0, -1);
  }
  
  api = {
    // Mock signal bridge
    dataChanged: {
      connect: (callback) => {
        window.dataChangedCallback = callback;
      }
    },
    
    // REST endpoints slots
    loadData: async () => {
      const syncMode = localStorage.getItem("lifesuite_sync_mode") || "local";
      if (syncMode === "local") {
        try {
          const localStr = localStorage.getItem("lifesuite_data");
          if (localStr) {
            appData = JSON.parse(localStr);
            renderAll();
          } else {
            loadMockData();
          }
        } catch (e) {
          loadMockData();
        }
        return;
      }
      
      try {
        const res = await fetch(`${apiBase}/api/data`);
        const dataText = await res.text();
        appData = JSON.parse(dataText);
        renderAll();
      } catch (err) {
        console.error("Error loading data from REST API:", err);
        // Fallback to local
        const localStr = localStorage.getItem("lifesuite_data");
        if (localStr) {
          appData = JSON.parse(localStr);
          renderAll();
        } else {
          loadMockData();
        }
      }
    },
    
    saveData: async (dataStr) => {
      // Save locally as primary/offline copy
      localStorage.setItem("lifesuite_data", dataStr);
      
      const syncMode = localStorage.getItem("lifesuite_sync_mode") || "local";
      if (syncMode === "local") {
        appData = JSON.parse(dataStr);
        renderAll();
        return;
      }
      
      try {
        const res = await fetch(`${apiBase}/api/save`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: dataStr
        });
        const resJson = await res.json();
        if (resJson.success) {
          appData = JSON.parse(dataStr);
          renderAll();
        }
      } catch (err) {
        console.error("Error saving data via REST API:", err);
      }
    },
    
    wipeAllData: async () => {
      const syncMode = localStorage.getItem("lifesuite_sync_mode") || "local";
      if (syncMode === "local") {
        localStorage.removeItem("lifesuite_data");
        return { success: true };
      }
      return { success: false, error: "For security, remote data deletion must be confirmed in the LifeSuite desktop app." };
    },
    
    showNotification: (title, message) => notify(title, message, "info"),
    
    openUrl: (url) => {
      window.open(url, "_blank");
    }
  };
  
  // Call loadData immediately to initialize UI
  api.loadData();
  
  // Poll for data changes every 5 seconds to keep multiple active clients in sync
  setInterval(() => {
    const syncMode = localStorage.getItem("lifesuite_sync_mode") || "local";
    if (syncMode === "remote") {
      api.loadData();
    }
  }, 5000);
}

function loadMockData() {
  const local = localStorage.getItem("lifesuite_data");
  if (local) {
    try {
      appData = JSON.parse(local);
    } catch(e) {
      console.error(e);
    }
  } else {
    // Generate some template mockup data
    appData = {
      schedule: [
        { id: "s1", time: "08:00", text: "Wake up & Drink Water", completed: false },
        { id: "s2", time: "08:15", text: "Stretch & Morning Workout", completed: false },
        { id: "s3", time: "09:00", text: "Start coding / productive work", completed: false },
        { id: "s4", time: "13:00", text: "Lunch break", completed: true },
        { id: "s5", time: "18:00", text: "Read a book", completed: false }
      ],
      wishlist: [
        { id: "w1", name: "Mechanical Keyboard (Keychron K2)", store: "Amazon", price: "$99", link: "https://amazon.com", completed: false },
        { id: "w2", name: "Oversized Hoodie", store: "Trendyol", price: "450 TL", link: "https://trendyol.com", completed: false },
        { id: "w3", name: "Wireless Gaming Mouse", store: "Amazon", price: "$59", link: "https://amazon.com", completed: true }
      ],
      tasks: [
        { id: "t1", text: "Design aesthetic LifeStuff app UI", priority: "high", dueDate: "2026-07-20", completed: false },
        { id: "t2", text: "Integrate PyQt6 backend integration", priority: "medium", dueDate: "2026-07-21", completed: false },
        { id: "t3", text: "Buy groceries for dinner", priority: "low", dueDate: "2026-07-18", completed: true }
      ]
    };
  }
  renderAll();
}

// --- OUTCOME HISTORY AND DAY ROLLOVER ---
function isoWeekKey(d) {
  const date = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = (date.getDay() + 6) % 7; // Monday = 0
  date.setDate(date.getDate() - day);
  return localDateStr(date); // Monday of this week, in local time
}

function datesBeforeToday(startDate, todayStr, limit = 366) {
  const dates = [];
  const cursor = new Date(`${startDate}T12:00:00`);
  if (Number.isNaN(cursor.getTime())) return dates;
  while (localDateStr(cursor) < todayStr && dates.length < limit) {
    dates.push(localDateStr(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

function processDayRollover() {
  const now = new Date();
  const todayStr = localDateStr(now);
  const weekKey = isoWeekKey(now);
  normalizeDataShape();

  // On the first run, establish the boundary without inventing failures for
  // data that may have been imported moments ago.
  if (!appData.settings.last_outcome_rollover) {
    appData.settings.last_outcome_rollover = todayStr;
    appData.settings.last_local_reset = todayStr;
    appData.settings.last_weekly_reset = weekKey;
    saveData();
    return;
  }

  const previousDay = appData.settings.last_outcome_rollover;
  const elapsedDates = datesBeforeToday(previousDay, todayStr);
  const dailyDue = previousDay !== todayStr;
  const weeklyDue = appData.settings.last_weekly_reset !== weekKey;
  let changed = false;

  appData.schedule.forEach(item => {
    const isWeekly = item.frequency === "weekly";
    if ((isWeekly && weeklyDue) || (!isWeekly && dailyDue)) {
      if (isWeekly) {
        if (!item.completed && !item.failed) recordOutcome("routine", item, "failed", "automatic", previousDay);
      } else {
        elapsedDates.forEach((date, index) => {
          if (index > 0 || (!item.completed && !item.failed)) recordOutcome("routine", item, "failed", "automatic", date);
        });
      }
      item.completed = false;
      item.failed = false;
      if (item.type === "Real") item.progress = 0;
      changed = true;
    }
  });

  appData.tasks.forEach(task => {
    if (!task.dueDate || task.dueDate >= todayStr) return;
    if (task.recurrence === "daily") {
      datesBeforeToday(task.dueDate, todayStr).forEach((date, index) => {
        if (index > 0 || (!task.completed && !task.failed)) recordOutcome("task", task, "failed", "automatic", date);
      });
      task.completed = false;
      task.failed = false;
      task.dueDate = todayStr;
      changed = true;
    } else if (!task.completed && !task.failed) {
      recordOutcome("task", task, "failed", "automatic", task.dueDate);
      task.failed = true;
      changed = true;
    }
  });

  appData.settings.last_outcome_rollover = todayStr;
  appData.settings.last_local_reset = todayStr;
  appData.settings.last_weekly_reset = weekKey;
  if (changed || dailyDue || weeklyDue) saveData();
}

// --- RENDER PIPELINE ---
function renderAll() {
  normalizeDataShape();
  processDayRollover();
  updateOverallProgress();
  renderDashboard();
  renderSchedule();
  renderCalories();
  renderWishlist();
  renderTasks();
  renderSettings();
  restoreCopilotHistory();
  syncNativeAlarms();
  updateCopilotModeLabel();
}

// Tween a numeric text value toward its new target (count-up/down effect)
function animateNumber(el, target, suffix = "") {
  if (!el) return;
  const start = parseInt(el.dataset.val || "0", 10) || 0;
  const end = Math.round(target) || 0;
  el.dataset.val = end;
  if (start === end) {
    el.textContent = end + suffix;
    return;
  }
  const duration = 550;
  const t0 = performance.now();
  function step(now) {
    const p = Math.min(1, (now - t0) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(start + (end - start) * eased) + suffix;
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

// --- OVERALL PROGRESS PROGRESSIVE RING & BAR ---
function updateOverallProgress() {
  // Calculate completion percentage across schedule and tasks
  const schedItems = appData.schedule || [];
  const taskItems = appData.tasks || [];

  const totalSched = schedItems.length;
  const completedSched = schedItems.filter(item => item.completed).length;

  const totalTasks = taskItems.length;
  const completedTasks = taskItems.filter(item => item.completed).length;

  const totalItems = totalSched + totalTasks;
  const completedItems = completedSched + completedTasks;

  let percentage = 0;
  if (totalItems > 0) {
    percentage = Math.round((completedItems / totalItems) * 100);
  }

  // Update top-bar progress
  animateNumber(document.getElementById("progress-percentage"), percentage, "%");
  document.getElementById("progress-bar-fill").style.width = `${percentage}%`;

  // Update circular progress ring on Dashboard
  const circle = document.getElementById("circle-progress");
  if (circle) {
    const radius = circle.r.baseVal.value;
    const circumference = radius * 2 * Math.PI;
    const offset = circumference - (percentage / 100) * circumference;
    circle.style.strokeDashoffset = offset;
    animateNumber(document.getElementById("circle-percentage"), percentage, "%");
  }
}

// --- TAB: DASHBOARD ---
function renderDashboard() {
  // Update Display Name greetings
  const displayName = (appData.settings && appData.settings.display_name) || "Achiever";
  const greetingUserEl = document.getElementById("greeting-user");
  const dashGreetingNameEl = document.getElementById("dash-greeting-name");
  
  if (greetingUserEl) greetingUserEl.textContent = displayName;
  if (dashGreetingNameEl) dashGreetingNameEl.textContent = displayName;

  // Pending routine events (incomplete schedule)
  const schedItems = appData.schedule || [];
  const pendingSched = schedItems.filter(s => !s.completed && !s.failed);
  animateNumber(document.getElementById("dash-pending-schedule"), pendingSched.length);

  // Pending tasks
  const taskItems = appData.tasks || [];
  const pendingTasks = taskItems.filter(t => !t.completed && !t.failed);
  const highPending = pendingTasks.filter(t => t.priority === "high");
  animateNumber(document.getElementById("dash-pending-tasks"), pendingTasks.length);

  // Wishlist items
  const wishItems = appData.wishlist || [];
  const activeWish = wishItems.filter(w => !w.completed);
  animateNumber(document.getElementById("dash-wishlist-items"), activeWish.length);

  const historyContainer = document.getElementById("outcome-history-list");
  if (historyContainer) {
    const entries = [...(appData.activityHistory || [])].reverse().slice(0, 8);
    historyContainer.innerHTML = entries.length ? entries.map(entry => `
      <div class="outcome-history-row">
        <span class="outcome-mark">${ICONS.fail}</span>
        <span class="outcome-copy"><strong>${entry.text}</strong><small>${formatDateStr(entry.date)} · ${entry.source === "automatic" ? "Missed at day end" : "Marked failed"}</small></span>
        <span class="outcome-kind">${entry.kind}</span>
      </div>
    `).join("") : '<p class="empty-state">No failed outcomes recorded.</p>';
  }

  // Compute Lacking / Smart Insights
  const smartInsightsList = document.getElementById("smart-insights-list");
  if (smartInsightsList) {
    const todayStr = localDateStr();
    const overdueTasks = taskItems.filter(t => !t.completed && !t.failed && t.dueDate && t.dueDate < todayStr);
    
    const insightsList = [];
    if (overdueTasks.length > 0) {
      insightsList.push(`
        <div class="insight-item lacking">
          <span class="insight-icon">${ICONS.alertTriangle}</span>
          <span>You are lacking focus on <strong>${overdueTasks.length} overdue task(s)</strong>. Get these done first to catch up!</span>
        </div>
      `);
    }

    if (highPending.length > 0) {
      insightsList.push(`
        <div class="insight-item warning">
          <span class="insight-icon">${ICONS.flame}</span>
          <span>Pending Priority: <strong>"${highPending[0].text}"</strong> requires attention. Make sure to check it off today!</span>
        </div>
      `);
    }

    if (pendingSched.length > 0) {
      insightsList.push(`
        <div class="insight-item warning">
          <span class="insight-icon">${ICONS.moon}</span>
          <span>You have <strong>${pendingSched.length} routine(s)</strong> left to complete. Keep up the daily rhythm!</span>
        </div>
      `);
    }

    if (insightsList.length === 0) {
      insightsList.push(`
        <div class="insight-item good">
          <span class="insight-icon">${ICONS.sparkle}</span>
          <span>Excellent momentum! All routines and tasks are checked off or fully on track today!</span>
        </div>
      `);
    }

    smartInsightsList.innerHTML = insightsList.join("");
    Array.from(smartInsightsList.children).forEach((el, i) => el.style.setProperty("--i", i));
  }

  // Render "Up Next" list (next 3 incomplete schedule items, sorted by time)
  const upNextContainer = document.getElementById("dash-next-schedule");
  upNextContainer.innerHTML = "";
  
  const sortedPendingSched = [...pendingSched].sort((a, b) => a.time.localeCompare(b.time));
  const displaySched = sortedPendingSched.slice(0, 3);

  if (displaySched.length === 0) {
    upNextContainer.innerHTML = `<p class="empty-state">No routines left today!</p>`;
  } else {
    upNextContainer.innerHTML = "";
    displaySched.forEach((item, i) => {
      const itemEl = document.createElement("div");
      itemEl.className = "dash-item";
      itemEl.style.setProperty("--i", i);
      itemEl.innerHTML = `
        <span class="dash-item-time">${formatTimeStr(item.time)}</span>
        <span class="dash-item-text">${item.text}</span>
      `;
      upNextContainer.appendChild(itemEl);
    });
  }

  // Render "Important Tasks" list (next 3 high priority tasks)
  const importantContainer = document.getElementById("dash-high-tasks");
  importantContainer.innerHTML = "";

  const displayTasks = highPending.slice(0, 3);

  if (displayTasks.length === 0) {
    importantContainer.innerHTML = `<p class="empty-state">No critical tasks remaining!</p>`;
  } else {
    displayTasks.forEach((task, i) => {
      const itemEl = document.createElement("div");
      itemEl.className = "dash-item";
      itemEl.style.setProperty("--i", i);
      itemEl.innerHTML = `
        <span class="dash-task-badge high">High</span>
        <span class="dash-item-text">${task.text}</span>
      `;
      importantContainer.appendChild(itemEl);
    });
  }
}

// --- TAB: DAILY TIMELINE (SCHEDULE) ---
function renderSchedule() {
  const container = document.getElementById("timeline-list");
  if (!container) return;

  container.innerHTML = "";
  const list = appData.schedule || [];

  if (list.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="padding: 40px 0; text-align: center;">
        <p>No routines added yet. Set your daily timetable!</p>
      </div>
    `;
    return;
  }

  // Sort schedule chronologically (HH:mm)
  const sortedList = [...list].sort((a, b) => a.time.localeCompare(b.time));

  // Group by section
  const groups = {};
  sortedList.forEach(item => {
    const sec = item.section || "Habits";
    if (!groups[sec]) {
      groups[sec] = [];
    }
    groups[sec].push(item);
  });

  // Define section display order (logical time-of-day order)
  const order = ["Morning", "Noon", "Afternoon", "Evening", "Night", "Habits", "General"];
  const sortedSections = Object.keys(groups).sort((a, b) => {
    let indexA = order.indexOf(a);
    let indexB = order.indexOf(b);
    if (indexA === -1) indexA = 99;
    if (indexB === -1) indexB = 99;
    if (indexA !== indexB) {
      return indexA - indexB;
    }
    return a.localeCompare(b);
  });

  // Render grouped sections
  let staggerIndex = 0;
  sortedSections.forEach(sectionName => {
    const groupItems = groups[sectionName];
    
    // 1. Render Section Header
    const header = document.createElement("div");
    header.className = "timeline-section-header";
    header.innerHTML = `
      <div class="timeline-section-dot"></div>
      <div class="timeline-section-title">
        ${sectionName} 
        <span class="timeline-section-count">(${groupItems.length} routines)</span>
      </div>
    `;
    container.appendChild(header);
    
    // 2. Render Cards in this Section
    groupItems.forEach(item => {
      const card = document.createElement("div");
      card.id = `schedule-card-${item.id}`;
      card.className = `timeline-card ${item.completed ? 'completed' : ''} ${item.failed ? 'failed' : ''}`;
      card.style.setProperty("--i", staggerIndex++);
      
      const isReal = item.type === 'Real';
      const progress = item.progress || 0.0;
      const goal = item.goal || 1.0;
      const unit = item.unit || "";
      
      card.innerHTML = `
        <div class="timeline-dot"></div>
        <div class="timeline-time">${formatTimeStr(item.time)}</div>
        <div class="timeline-content glass-card">
          <div style="display: flex; justify-content: space-between; align-items: center; width: 100%; gap: 12px;">
            <span class="timeline-text" style="font-weight: 600; font-size: 15px;">${item.text}</span>
            ${isReal ? `
              <span class="habit-progress-badge" style="font-size: 11px; font-weight: 800; color: var(--primary); background: rgba(var(--primary-rgb), 0.12); padding: 4px 8px; border-radius: 8px; white-space: nowrap;">
                ${progress} / ${goal} ${unit}${item.frequency ? ` · ${item.frequency === "weekly" ? "per week" : "per day"}` : ""}
              </span>
            ` : ''}
          </div>
          
          ${isReal ? `
            <div class="habit-progress-bar-container" style="width: 100%; height: 6px; background: rgba(255,255,255,0.06); border-radius: 3px; margin: 10px 0 2px 0; overflow: hidden; position: relative;">
              <div class="habit-progress-bar-fill" style="width: ${Math.min(100, (progress / goal) * 100)}%; height: 100%; background: linear-gradient(90deg, var(--primary) 0%, var(--secondary) 100%); transition: width 0.3s cubic-bezier(0.16, 1, 0.3, 1);"></div>
            </div>
          ` : ''}
          
          <div class="timeline-actions" style="margin-top: ${isReal ? '8px' : '0'}; display: flex; align-items: center; justify-content: flex-end; width: 100%;">
            ${isReal ? `
              <div class="habit-incrementors" style="display: flex; gap: 6px; align-items: center; margin-right: auto;">
                <button class="action-btn" onclick="changeHabitProgress('${item.id}', -1)" style="padding: 2px 8px; font-size: 14px; font-weight: 800; background: rgba(255,255,255,0.04); border-radius: 6px; border: 1px solid rgba(255,255,255,0.05); color: #fff;">-</button>
                <button class="action-btn" onclick="changeHabitProgress('${item.id}', 1)" style="padding: 2px 8px; font-size: 14px; font-weight: 800; background: rgba(255,255,255,0.04); border-radius: 6px; border: 1px solid rgba(255,255,255,0.05); color: #fff;">+</button>
              </div>
            ` : ''}
            
            ${isReal ? `
              <div class="circle-checkbox ${item.completed ? 'checked' : ''}" onclick="toggleSchedule('${item.id}')" style="opacity: ${item.completed ? '1' : '0.55'}; pointer-events: none;">
                ${ICONS.check}
              </div>
            ` : `
              <div class="circle-checkbox" onclick="toggleSchedule('${item.id}')">
                ${ICONS.check}
              </div>
            `}

            <button class="action-btn fail-action ${item.failed ? 'active' : ''}" onclick="failSchedule('${item.id}')" title="${item.failed ? 'Restore routine' : 'Mark failed'}">
              ${ICONS.fail}
            </button>
            
            <button class="action-btn edit" onclick="editSchedule('${item.id}')" title="Edit" style="margin-left: 8px;">
              ${ICONS.edit}
            </button>
            <button class="action-btn" onclick="deleteSchedule('${item.id}')" title="Delete" style="margin-left: 4px;">
              ${ICONS.trash}
            </button>
          </div>
        </div>
      `;
      
      container.appendChild(card);
    });
  });
}

function toggleSchedule(id) {
  const index = appData.schedule.findIndex(item => item.id === id);
  if (index !== -1) {
    appData.schedule[index].completed = !appData.schedule[index].completed;
    appData.schedule[index].failed = false;
    if (appData.schedule[index].type === "Real") {
      appData.schedule[index].progress = appData.schedule[index].completed ? appData.schedule[index].goal : 0.0;
    }
    saveData();
    renderAll();
  }
}

function failSchedule(id) {
  const item = appData.schedule.find(entry => entry.id === id);
  if (!item) return;
  const nextFailed = !item.failed;
  item.failed = nextFailed;
  item.completed = false;
  if (item.type === "Real") item.progress = 0;
  if (nextFailed) recordOutcome("routine", item, "failed", "manual");
  saveData();
  renderAll();
}

window.changeHabitProgress = function(id, direction) {
  const index = appData.schedule.findIndex(item => item.id === id);
  if (index !== -1) {
    const item = appData.schedule[index];
    const step = item.step || 1.0;
    let newProgress = (item.progress || 0.0) + (direction * step);
    if (newProgress < 0) newProgress = 0.0;
    if (newProgress > item.goal) newProgress = item.goal; // Cap at target goal
    
    item.progress = parseFloat(newProgress.toFixed(2));
    item.completed = (item.progress >= item.goal);
    item.failed = false;
    
    saveData();
    renderAll();
  }
}

function deleteSchedule(id) {
  const card = document.getElementById(`schedule-card-${id}`);
  if (card) {
    card.style.transform = "translateX(-50px) scale(0.9)";
    card.style.opacity = "0";
    card.style.transition = "all 0.3s ease";
  }

  setTimeout(() => {
    appData.schedule = appData.schedule.filter(item => item.id !== id);
    saveData();
    renderAll();
  }, 300);
}

// --- TAB: WISHLIST ---
function renderWishlist() {
  const grid = document.getElementById("wishlist-grid");
  if (!grid) return;

  grid.innerHTML = "";
  const list = appData.wishlist || [];

  // Filter items
  let filtered = list;
  if (currentStoreFilter !== "all") {
    filtered = list.filter(item => item.store === currentStoreFilter);
  }

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column: 1 / -1; padding: 60px 0; text-align: center;">
        <p>No wishlist items in this category.</p>
      </div>
    `;
    return;
  }

  filtered.forEach((item, i) => {
    const card = document.createElement("div");
    card.id = `wishlist-card-${item.id}`;
    card.className = "wishlist-card glass-card";
    card.style.setProperty("--i", i);

    const storeClass = item.store.toLowerCase();

    card.innerHTML = `
      <div class="wishlist-card-header">
        <span class="store-badge ${storeClass}">${item.store}</span>
        <div style="display: flex; gap: 2px;">
          <button class="action-btn edit" onclick="editWishlist('${item.id}')" title="Edit" style="padding: 4px;">
            ${ICONS.edit}
          </button>
          <button class="action-btn" onclick="deleteWishlist('${item.id}')" title="Delete" style="padding: 4px;">
            ${ICONS.trash}
          </button>
        </div>
      </div>
      <div class="wishlist-card-body">
        <h4 class="wishlist-card-title">${item.name}</h4>
        <div class="wishlist-card-price">${item.price}</div>
      </div>
      <div class="wishlist-card-footer">
        <button class="buy-btn" onclick="openLink('${item.link}')">
          Buy Now
          ${ICONS.externalLink}
        </button>
      </div>
    `;
    grid.appendChild(card);
  });
}

function openLink(url) {
  if (api) {
    api.openUrl(url);
  } else {
    window.open(url, "_blank");
  }
}

function deleteWishlist(id) {
  const card = document.getElementById(`wishlist-card-${id}`);
  if (card) {
    card.style.transform = "scale(0.8)";
    card.style.opacity = "0";
    card.style.transition = "all 0.3s ease";
  }

  setTimeout(() => {
    appData.wishlist = appData.wishlist.filter(item => item.id !== id);
    saveData();
    renderAll();
  }, 300);
}

// --- TAB: TASKS ---
function renderTasks() {
  const container = document.getElementById("tasks-list");
  if (!container) return;

  container.innerHTML = "";
  let list = appData.tasks || [];

  // Filter Tasks
  if (currentTaskFilter === "active") {
    list = list.filter(t => !t.completed && !t.failed);
  } else if (currentTaskFilter === "completed") {
    list = list.filter(t => t.completed);
  } else if (currentTaskFilter === "failed") {
    list = list.filter(t => t.failed);
  }

  // Text search filter
  const searchEl = document.getElementById("task-search");
  const query = searchEl ? searchEl.value.trim().toLowerCase() : "";
  if (query) {
    list = list.filter(t => t.text.toLowerCase().includes(query));
  }

  // Sort Tasks
  if (currentTaskSort === "date") {
    list.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  } else if (currentTaskSort === "priority") {
    const priorityWeight = { high: 3, medium: 2, low: 1 };
    list.sort((a, b) => priorityWeight[b.priority] - priorityWeight[a.priority]);
  }

  if (list.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="padding: 40px 0; text-align: center;">
        <p>No tasks found. Click "Create Task" to assign goals!</p>
      </div>
    `;
    return;
  }

  const todayStr = localDateStr();

  list.forEach((task, i) => {
    const card = document.createElement("div");
    card.id = `task-card-${task.id}`;
    card.className = `task-card glass-card ${task.completed ? 'completed' : ''} ${task.failed ? 'failed' : ''}`;
    card.style.setProperty("--i", i);

    const isOverdue = !task.completed && !task.failed && task.dueDate && task.dueDate < todayStr;

    card.innerHTML = `
      <div class="task-main">
        <div class="circle-checkbox" onclick="toggleTask('${task.id}')">
          ${ICONS.check}
        </div>
        <span class="task-text">${task.text}</span>
      </div>
      <div class="task-meta">
        <span class="task-priority-badge ${task.priority}">${task.priority}</span>
        ${task.failed ? '<span class="task-state-badge failed">Failed</span>' : task.completed ? '<span class="task-state-badge completed">Done</span>' : ''}
        ${task.recurrence === 'daily' ? '<span class="task-state-badge recurring">Daily</span>' : ''}
        <span class="task-due-badge ${isOverdue ? 'overdue' : ''}">
          ${ICONS.calendar}
          <span>${isOverdue ? 'Overdue · ' : ''}${formatDateStr(task.dueDate)}</span>
        </span>
        <button class="action-btn edit" onclick="editTask('${task.id}')" title="Edit">
          ${ICONS.edit}
        </button>
        <button class="action-btn fail-action ${task.failed ? 'active' : ''}" onclick="failTask('${task.id}')" title="${task.failed ? 'Restore task' : 'Mark failed'}">
          ${ICONS.fail}
        </button>
        <button class="action-btn" onclick="deleteTask('${task.id}')" title="Delete">
          ${ICONS.trash}
        </button>
      </div>
    `;

    container.appendChild(card);
  });
}

function toggleTask(id) {
  const index = appData.tasks.findIndex(t => t.id === id);
  if (index !== -1) {
    appData.tasks[index].completed = !appData.tasks[index].completed;
    appData.tasks[index].failed = false;
    saveData();
    renderAll();
  }
}

function failTask(id) {
  const task = appData.tasks.find(entry => entry.id === id);
  if (!task) return;
  const nextFailed = !task.failed;
  task.failed = nextFailed;
  task.completed = false;
  if (nextFailed) recordOutcome("task", task, "failed", "manual");
  saveData();
  renderAll();
}

function deleteTask(id) {
  const card = document.getElementById(`task-card-${id}`);
  if (card) {
    card.style.transform = "translateX(50px) scale(0.95)";
    card.style.opacity = "0";
    card.style.transition = "all 0.3s ease";
  }

  setTimeout(() => {
    appData.tasks = appData.tasks.filter(t => t.id !== id);
    saveData();
    renderAll();
  }, 300);
}

// --- MODAL UTILITIES & EDIT MODE ---
let editingScheduleId = null;
let editingWishlistId = null;
let editingTaskId = null;

// --- ROUTINE BUILDER (categories + measurable goals) ---
function populateScheduleSections(selectedName) {
  const select = document.getElementById("schedule-section");
  if (!select) return;

  select.innerHTML = "";
  const addOption = (name, value) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = name;
    option.dataset.sectionName = name;
    select.appendChild(option);
    return option;
  };

  const localSections = [];
  (appData.schedule || []).forEach(s => {
    const sec = s.section || "Habits";
    if (!localSections.includes(sec)) {
      localSections.push(sec);
    }
  });
  if (selectedName && !localSections.includes(selectedName)) {
    localSections.push(selectedName);
  }
  if (localSections.length === 0) localSections.push("Habits");
  localSections.forEach((name, index) => addOption(name, `local:${index}`));

  const newOption = document.createElement("option");
  newOption.value = "__new__";
  newOption.textContent = "+ New category...";
  select.appendChild(newOption);

  const matchingOption = Array.from(select.options).find(option =>
    selectedName && option.dataset.sectionName?.toLocaleLowerCase() === selectedName.toLocaleLowerCase()
  );
  if (matchingOption) select.value = matchingOption.value;
  onScheduleSectionChange();
}

window.onScheduleSectionChange = function() {
  const select = document.getElementById("schedule-section");
  const group = document.getElementById("schedule-new-section-group");
  if (select && group) {
    group.classList.toggle("hidden", select.value !== "__new__");
    if (select.value === "__new__") {
      document.getElementById("schedule-section-new").focus();
    }
  }
};

window.setRoutineKind = function(kind) {
  document.querySelectorAll("#schedule-kind button").forEach(b => {
    b.classList.toggle("active", b.getAttribute("data-kind") === kind);
  });
  const fields = document.getElementById("measurable-fields");
  if (fields) fields.classList.toggle("hidden", kind !== "measurable");
};

function getRoutineKind() {
  const active = document.querySelector("#schedule-kind button.active");
  return active ? active.getAttribute("data-kind") : "check";
}

function resolveScheduleSection() {
  const select = document.getElementById("schedule-section");
  if (!select) return "Habits";
  if (select.value === "__new__") {
    const custom = document.getElementById("schedule-section-new").value.trim();
    return custom || "Habits";
  }
  return select.selectedOptions[0]?.dataset.sectionName || "Habits";
}

window.editSchedule = function(id) {
  const item = (appData.schedule || []).find(s => s.id === id);
  if (!item) return;
  editingScheduleId = id;
  openModal("schedule-modal");
  document.getElementById("schedule-time").value = item.time || "";
  document.getElementById("schedule-text").value = item.text || "";
  populateScheduleSections(item.section || "Habits");

  const isMeasurable = item.type === "Real";
  setRoutineKind(isMeasurable ? "measurable" : "check");
  if (isMeasurable) {
    document.getElementById("schedule-goal").value = item.goal || 1;
    document.getElementById("schedule-unit").value = item.unit || "";
    document.getElementById("schedule-step").value = item.step || 1;
    document.getElementById("schedule-frequency").value = item.frequency === "weekly" ? "weekly" : "daily";
  }

  document.getElementById("schedule-modal-title").textContent = "Edit Routine";
  document.getElementById("schedule-submit-btn").textContent = "Save Changes";
};

window.editWishlist = function(id) {
  const item = (appData.wishlist || []).find(w => w.id === id);
  if (!item) return;
  editingWishlistId = id;
  openModal("wishlist-modal");
  document.getElementById("wishlist-name").value = item.name || "";
  document.getElementById("wishlist-store").value = item.store || "Other";
  document.getElementById("wishlist-price").value = item.price || "";
  document.getElementById("wishlist-link").value = item.link || "";
  document.getElementById("wishlist-modal-title").textContent = "Edit Wishlist Item";
  document.getElementById("wishlist-submit-btn").textContent = "Save Changes";
};

window.editTask = function(id) {
  const task = (appData.tasks || []).find(t => t.id === id);
  if (!task) return;
  editingTaskId = id;
  openModal("task-modal");
  document.getElementById("task-text").value = task.text || "";
  document.getElementById("task-priority").value = task.priority || "medium";
  document.getElementById("task-date").value = task.dueDate || "";
  document.getElementById("task-recurrence").value = task.recurrence || "none";
  document.getElementById("task-modal-title").textContent = "Edit Task";
  document.getElementById("task-submit-btn").textContent = "Save Changes";
};

function resetModalEditState(id) {
  if (id === "schedule-modal") {
    editingScheduleId = null;
    document.getElementById("schedule-form").reset();
    document.getElementById("schedule-modal-title").textContent = "Add Routine Event";
    document.getElementById("schedule-submit-btn").textContent = "Add Routine";
    setRoutineKind("check");
    document.getElementById("schedule-new-section-group").classList.add("hidden");
  } else if (id === "wishlist-modal") {
    editingWishlistId = null;
    document.getElementById("wishlist-form").reset();
    document.getElementById("wishlist-modal-title").textContent = "Add Wishlist Item";
    document.getElementById("wishlist-submit-btn").textContent = "Add to Wishlist";
  } else if (id === "task-modal") {
    editingTaskId = null;
    document.getElementById("task-form").reset();
    document.getElementById("task-modal-title").textContent = "Create New Task";
    document.getElementById("task-submit-btn").textContent = "Create Task";
  } else if (id === "calorie-modal") {
    resetCalorieModal();
  }
}

function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.add("active");
    if (id === "schedule-modal" && !editingScheduleId) {
      populateScheduleSections();
    }
  }
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    modal.classList.remove("active");
    // Delay the reset so the closing animation doesn't flash "Add" labels
    setTimeout(() => resetModalEditState(id), 350);
  }
}

// Form Submission Handlers
function handleScheduleSubmit(e) {
  e.preventDefault();
  const time = document.getElementById("schedule-time").value;
  const text = document.getElementById("schedule-text").value;
  const section = resolveScheduleSection();
  const kind = getRoutineKind();

  // Build the measurable-goal fields when applicable
  let measurable = null;
  if (kind === "measurable") {
    const goal = parseFloat(document.getElementById("schedule-goal").value);
    if (!goal || goal <= 0) {
      showToast("Enter a goal amount for a measurable routine.", "error");
      return;
    }
    const unit = document.getElementById("schedule-unit").value.trim() || "times";
    let step = parseFloat(document.getElementById("schedule-step").value);
    if (!step || step <= 0) {
      // Sensible default: ~8 taps to complete, snapped to 2 decimals
      step = goal <= 10 ? Math.max(0.25, Math.round((goal / 8) * 100) / 100) : Math.round(goal / 10);
    }
    const frequency = document.getElementById("schedule-frequency").value === "weekly" ? "weekly" : "daily";
    measurable = { type: "Real", goal, unit, step, frequency };
  }

  if (editingScheduleId) {
    const item = appData.schedule.find(s => s.id === editingScheduleId);
    if (item) {
      item.time = time;
      item.text = text;
      item.section = section;
      if (measurable) {
        Object.assign(item, measurable);
        // Keep existing progress but clamp it to the (possibly new) goal
        item.progress = Math.min(item.progress || 0, measurable.goal);
        item.completed = item.progress >= measurable.goal;
      } else {
        item.type = "Boolean";
        delete item.goal; delete item.unit; delete item.step;
        delete item.progress; delete item.frequency;
      }
    }
    showStatusToast("Routine updated!");
  } else {
    const newItem = {
      id: "s_" + Date.now(),
      time,
      text,
      section,
      completed: false,
      failed: false
    };
    if (measurable) {
      Object.assign(newItem, measurable, { progress: 0 });
    }
    appData.schedule.push(newItem);
    showStatusToast("Routine added!");
  }

  saveData();
  renderAll();
  closeModal("schedule-modal");
}

function handleWishlistSubmit(e) {
  e.preventDefault();
  const name = document.getElementById("wishlist-name").value;
  const store = document.getElementById("wishlist-store").value;
  const price = document.getElementById("wishlist-price").value;
  const link = document.getElementById("wishlist-link").value;

  if (editingWishlistId) {
    const item = appData.wishlist.find(w => w.id === editingWishlistId);
    if (item) {
      item.name = name;
      item.store = store;
      item.price = price;
      item.link = link;
    }
    showStatusToast("Wishlist item updated!");
  } else {
    appData.wishlist.push({
      id: "w_" + Date.now(),
      name,
      store,
      price,
      link,
      completed: false
    });
    showStatusToast("Item added to wishlist!");
  }

  saveData();
  renderAll();
  closeModal("wishlist-modal");
}

function handleTaskSubmit(e) {
  e.preventDefault();
  const text = document.getElementById("task-text").value;
  const priority = document.getElementById("task-priority").value;
  const dueDate = document.getElementById("task-date").value;
  const recurrence = document.getElementById("task-recurrence").value;

  if (editingTaskId) {
    const task = appData.tasks.find(t => t.id === editingTaskId);
    if (task) {
      task.text = text;
      task.priority = priority;
      task.dueDate = dueDate;
      task.recurrence = recurrence;
    }
    showStatusToast("Task updated!");
  } else {
    appData.tasks.push({
      id: "t_" + Date.now(),
      text,
      priority,
      dueDate,
      completed: false,
      failed: false,
      recurrence
    });
    showStatusToast("Task created successfully!");
  }

  saveData();
  renderAll();
  closeModal("task-modal");
}

// --- EXTRA FORMATTING HELPERS ---
function formatTimeStr(time24) {
  if (!time24) return "";
  const parts = time24.split(":");
  let hours = parseInt(parts[0]);
  const minutes = parts[1];
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;
  return `${hours}:${minutes} ${ampm}`;
}

function formatDateStr(dateStr) {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  
  // Convert "2026-07-20" -> "July 20, 2026"
  const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
  const options = { month: 'short', day: 'numeric' };
  return dateObj.toLocaleDateString('en-US', options);
}

function showToast(message, type = "success") {
  const container = document.getElementById("toast-container");
  if (!container) {
    console.log("Toast:", message);
    return;
  }
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  const icon = type === "error" ? "⚠️" : "✅";
  toast.innerHTML = `<span class="toast-icon">${icon}</span><span>${escapeHTML(message)}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("hide");
    setTimeout(() => toast.remove(), 400);
  }, 3200);
}

function showStatusToast(message) {
  showToast(message);
}

// --- IN-APP NOTIFICATION SYSTEM (banners + notification center) ---
const NOTIF_TYPE_ICONS = {
  alarm: `<svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>`,
  timer: `<svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`,
  sync: `<svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>`,
  success: `<svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`,
  info: `<svg viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z"></path></svg>`
};

let notifItems = [];

function loadNotifications() {
  try {
    notifItems = JSON.parse(localStorage.getItem("lifesuite_notifs") || "[]");
  } catch (e) {
    notifItems = [];
  }
}

function saveNotifications() {
  notifItems = notifItems.slice(0, 50);
  localStorage.setItem("lifesuite_notifs", JSON.stringify(notifItems));
}

function timeAgo(ts) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function notify(title, message, type = "info") {
  const n = {
    id: "n_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
    title,
    message,
    type: NOTIF_TYPE_ICONS[type] ? type : "info",
    time: Date.now(),
    read: false
  };
  notifItems.unshift(n);
  saveNotifications();
  renderNotifBadge();
  renderNotifList();
  showNotifBanner(n);

  // Ring the bell
  const bell = document.getElementById("notif-bell");
  if (bell) {
    bell.classList.remove("ringing");
    void bell.offsetWidth; // restart the animation
    bell.classList.add("ringing");
  }

}
window.notify = notify;

function showNotifBanner(n) {
  const container = document.getElementById("banner-container");
  if (!container) return;

  const banner = document.createElement("div");
  banner.className = `notif-banner ${n.type}`;
  banner.innerHTML = `
    <div class="notif-banner-icon">${NOTIF_TYPE_ICONS[n.type]}</div>
    <div class="notif-banner-body">
      <div class="notif-banner-title">${escapeHTML(n.title)}</div>
      <div class="notif-banner-msg">${escapeHTML(n.message)}</div>
    </div>
    <button class="notif-banner-close" aria-label="Dismiss">&times;</button>
    <div class="notif-banner-countdown"></div>
  `;

  const dismiss = () => {
    if (banner.dataset.closing) return;
    banner.dataset.closing = "1";
    banner.classList.add("hide");
    setTimeout(() => banner.remove(), 380);
  };

  banner.querySelector(".notif-banner-close").addEventListener("click", (e) => {
    e.stopPropagation();
    dismiss();
  });
  banner.addEventListener("click", dismiss);

  container.appendChild(banner);
  setTimeout(dismiss, 6000);
}

function renderNotifBadge() {
  const badge = document.getElementById("notif-badge");
  if (!badge) return;
  const unread = notifItems.filter(n => !n.read).length;
  badge.textContent = unread > 9 ? "9+" : unread;
  badge.classList.toggle("hidden", unread === 0);
}

function renderNotifList() {
  const list = document.getElementById("notif-list");
  if (!list) return;

  if (notifItems.length === 0) {
    list.innerHTML = `<div class="notif-empty">No notifications yet.<br>Routine alarms and timer alerts land here.</div>`;
    return;
  }

  list.innerHTML = notifItems.map(n => `
    <div class="notif-item ${n.read ? '' : 'unread'}">
      <div class="notif-item-icon ${n.type}">${NOTIF_TYPE_ICONS[n.type]}</div>
      <div class="notif-item-body">
        <div class="notif-item-title">${escapeHTML(n.title)}</div>
        <div class="notif-item-msg">${escapeHTML(n.message)}</div>
        <div class="notif-item-time">${timeAgo(n.time)}</div>
      </div>
    </div>
  `).join("");
}

window.toggleNotifCenter = function(e) {
  if (e) e.stopPropagation();
  const panel = document.getElementById("notif-panel");
  if (!panel) return;
  const opening = !panel.classList.contains("open");
  panel.classList.toggle("open", opening);
  if (opening) {
    renderNotifList();
    // Opening the panel marks everything as seen
    setTimeout(() => {
      notifItems.forEach(n => { n.read = true; });
      saveNotifications();
      renderNotifBadge();
    }, 600);
  }
};

window.clearNotifications = function(e) {
  if (e) e.stopPropagation();
  notifItems = [];
  saveNotifications();
  renderNotifBadge();
  renderNotifList();
};

function initNotifications() {
  loadNotifications();
  renderNotifBadge();

  // Click anywhere outside closes the panel
  document.addEventListener("click", (e) => {
    const panel = document.getElementById("notif-panel");
    if (panel && panel.classList.contains("open") && !panel.contains(e.target)) {
      panel.classList.remove("open");
    }
  });
}

// --- PROACTIVE AI COMPANION ---
// Periodically looks at missed routines / overdue tasks and reaches out on its
// own — caring about health and mood first, productivity second. At most one
// check-in per category per day so it feels alive, not naggy.
const CARE_KEYWORDS = {
  meds: ["medication", "medicine", "meds", "pill", "vitamin", "supplement", "ilaç", "hap", "insulin", "antibiotic", "inhaler"],
  mood: ["meditat", "journal", "gratitude", "mood", "therapy", "terapi", "walk", "yürüyüş", "breathe", "breathing", "relax", "skincare", "self care", "self-care", "sunlight", "stretch"],
  fun: ["game", "gaming", "play", "fun", "movie", "film", "series", "anime", "friend", "arkadaş", "music", "hobby", "read a book", "reading", "draw", "guitar", "lofi"]
};

function textMatchesAny(text, words) {
  const t = (text || "").toLowerCase();
  return words.some(w => t.includes(w));
}

function minutesFromTime(hhmm) {
  const parts = (hhmm || "").split(":");
  return parseInt(parts[0], 10) * 60 + (parseInt(parts[1], 10) || 0);
}

function getCareState() {
  const todayStr = localDateStr();
  try {
    const s = JSON.parse(localStorage.getItem("lifesuite_care") || "{}");
    if (s.date === todayStr && s.sent) return s;
  } catch (e) { /* fall through */ }
  return { date: todayStr, sent: {} };
}

function saveCareState(s) {
  localStorage.setItem("lifesuite_care", JSON.stringify(s));
}

function postCopilotBotMessage(text) {
  addCopilotMessageUI("bot", text);
  appendCopilotHistory("assistant", text);
  if (currentTab !== "copilot") {
    const nav = document.getElementById("nav-copilot");
    if (nav) nav.classList.add("has-dot");
  }
}

function runProactiveCheck() {
  const schedule = appData.schedule || [];
  const tasks = appData.tasks || [];
  if (schedule.length === 0 && tasks.length === 0) return;

  const state = getCareState();
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const displayName = (appData.settings && appData.settings.display_name) || "friend";

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayStr = localDateStr(now);

  // Missed = scheduled over an hour ago today and still unchecked
  const missedRoutines = schedule.filter(s => !s.completed && !s.failed && s.time && (nowMin - minutesFromTime(s.time)) >= 60);
  const overdueTasks = tasks.filter(t => !t.completed && !t.failed && t.dueDate && t.dueDate < todayStr);
  const missedNames = [...missedRoutines.map(r => r.text), ...overdueTasks.map(t => t.text)];

  const medsMissed = missedNames.filter(x => textMatchesAny(x, CARE_KEYWORDS.meds));
  const moodMissed = missedNames.filter(x => textMatchesAny(x, CARE_KEYWORDS.mood) || textMatchesAny(x, CARE_KEYWORDS.fun));

  let key = null;

  if (medsMissed.length > 0 && !state.sent.meds) {
    key = "meds";
    notify("Health reminder", `"${medsMissed[0]}" is still unchecked — please don't skip it.`, "alarm");
    postCopilotBotMessage(pick([
      `Hey, before anything else — **"${medsMissed[0]}"** hasn't been checked off yet. Health comes first, everything on the list can wait a few minutes.`,
      `Gentle nudge: **"${medsMissed[0]}"** is still pending today. Please take care of it — your future self will thank you.`
    ]));
  } else if (missedRoutines.length >= 3 && !state.sent.slump) {
    key = "slump";
    notify("Rough day?", `${missedRoutines.length} routines slipped past. One small step is enough to restart.`, "info");
    postCopilotBotMessage(pick([
      `Hey ${displayName}, I noticed **${missedRoutines.length} routines** have slipped past today. That's okay — days like this happen to everyone. Want to pick just *one* small thing to restart with? I'd start with **"${missedRoutines[0].text}"**.`,
      `${displayName}, today looks heavier than usual — a few routines went by unchecked. No judgment here. If you're up for it, **"${missedRoutines[0].text}"** would be an easy win to get momentum back. And if you're not, rest counts too.`
    ]));
  } else if (moodMissed.length > 0 && !state.sent.mood) {
    key = "mood";
    notify("Checking in", `"${moodMissed[0]}" got skipped — that one usually keeps you feeling good.`, "info");
    postCopilotBotMessage(pick([
      `I noticed **"${moodMissed[0]}"** got skipped — that's one of the things that usually keeps you feeling good. No pressure at all... but if today feels heavy, even a five-minute version of it counts. How are you doing?`,
      `Hey, just checking in. **"${moodMissed[0]}"** slipped by today, and I know that one matters for your mood more than for your to-do list. Everything okay? If you want, tell me how your day's going and we'll sort the rest together.`
    ]));
  } else if (overdueTasks.length > 0 && !state.sent.overdue) {
    key = "overdue";
    notify("Task slipped", `"${overdueTasks[0].text}" is past its due date.`, "info");
    postCopilotBotMessage(pick([
      `Quick heads-up: **"${overdueTasks[0].text}"** slipped past its due date${overdueTasks.length > 1 ? ` (and ${overdueTasks.length - 1} more)` : ""}. If it's already done, just tell me and I'll check it off — otherwise want to replan it together?`,
      `**"${overdueTasks[0].text}"** is overdue. Not a big deal — want me to help you find a realistic new date for it, or is it done already?`
    ]));
  } else if (nowMin >= 20 * 60 && !state.sent.praise && schedule.length >= 3 && missedRoutines.length === 0 && overdueTasks.length === 0 && schedule.every(s => s.completed || minutesFromTime(s.time) > nowMin)) {
    key = "praise";
    notify("Day complete", "Everything on track today. Genuinely well done.", "success");
    postCopilotBotMessage(pick([
      `Look at that — everything on track today, nothing missed. Genuinely well done, ${displayName}. Enjoy your evening, you've earned it.`,
      `${displayName}, today was clean: routines done, nothing overdue. That consistency is the whole game. Rest well tonight.`
    ]));
  }

  if (key) {
    state.sent[key] = true;
    saveCareState(state);
  }
}

function initProactiveAI() {
  // First look shortly after launch, then a check every 20 minutes
  setTimeout(runProactiveCheck, 25000);
  setInterval(runProactiveCheck, 20 * 60 * 1000);
}

// --- PYTHON TRACE TRIGGERS ---
window.triggerAlarm = function(itemId) {
  // Highlight the timeline element visually
  const card = document.getElementById(`schedule-card-${itemId}`);
  if (card) {
    card.classList.add("active-alarm");
    // Pulse highlight for 10 seconds then fade out active-alarm glow
    setTimeout(() => {
      card.classList.remove("active-alarm");
    }, 12000);
  }

  // Surface it in the in-app notification system
  const item = (appData.schedule || []).find(s => s.id === itemId);
  if (item) {
    notify("Routine due", `${formatTimeStr(item.time)} — ${item.text}`, "alarm");
  }
};

function renderSettings() {
  // Populate Display Name, AI Provider, and API Key fields
  const displayNameInput = document.getElementById("display-name-input");
  const aiProviderSelect = document.getElementById("ai-provider-select");
  const aiKeyInput = document.getElementById("ai-key-input");
  
  if (displayNameInput) {
    displayNameInput.value = (appData.settings && appData.settings.display_name) || "";
  }
  if (aiProviderSelect) {
    aiProviderSelect.value = (appData.settings && appData.settings.ai_provider) || "openai";
  }
  if (aiKeyInput) {
    aiKeyInput.value = (appData.settings && appData.settings.ai_api_key) || "";
  }
  const mobileUrlInput = document.getElementById("mobile-url-input");
  if (mobileUrlInput) {
    mobileUrlInput.value = localStorage.getItem("lifesuite_server_url") || "";
  }
  const mobileSyncMode = document.getElementById("mobile-sync-mode");
  if (mobileSyncMode) {
    mobileSyncMode.value = localStorage.getItem("lifesuite_sync_mode") || "local";
  }
}

window.saveMobileSyncMode = function() {
  const select = document.getElementById("mobile-sync-mode");
  if (select) {
    localStorage.setItem("lifesuite_sync_mode", select.value);
    if (api && typeof api.loadData === "function") {
      api.loadData();
    }
  }
}

window.saveMobileServerUrl = function() {
  const input = document.getElementById("mobile-url-input");
  if (input) {
    let val = input.value.trim();
    if (val) {
      localStorage.setItem("lifesuite_server_url", val);
    } else {
      localStorage.removeItem("lifesuite_server_url");
    }
  }
}

// --- BACKGROUND RAIN EFFECT (CANVAS SYSTEM) ---
// Intensity presets, user-selectable in Settings (persisted to localStorage)
const RAIN_LEVELS = {
  off:    { drops: 0,   speed: 1.0 },
  light:  { drops: 60,  speed: 0.75 },
  normal: { drops: 140, speed: 1.0 },
  storm:  { drops: 260, speed: 1.45 }
};

let rainColor = "148, 196, 240"; // overwritten from the CSS --rain-rgb variable

function refreshRainColor() {
  const v = getComputedStyle(document.documentElement).getPropertyValue("--rain-rgb").trim();
  if (v) rainColor = v;
}

function getRainLevel() {
  const saved = localStorage.getItem("lifesuite_rain");
  return RAIN_LEVELS[saved] ? saved : "normal";
}

function initRain() {
  const canvas = document.getElementById("rain-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: true });

  refreshRainColor();

  let width = 0;
  let height = 0;
  let dpr = 1;
  function resizeCanvas() {
    width = Math.max(window.innerWidth, document.documentElement.clientWidth);
    height = Math.max(window.innerHeight, document.documentElement.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas, { passive: true });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", resizeCanvas, { passive: true });

  let speedMult = 1;
  const drops = [];

  class Drop {
    constructor() {
      this.reset();
      this.y = Math.random() * height;
    }

    reset() {
      this.depth = .35 + Math.random() * .65;
      this.x = Math.random() * (width + 80);
      this.y = -40 - Math.random() * 120;
      this.vy = (7 + this.depth * 12) * speedMult;
      this.vx = (-1.1 - this.depth * 1.4) * speedMult;
      this.length = 10 + this.depth * 19;
      this.lineWidth = .35 + this.depth * .55;
      this.opacity = .035 + this.depth * .095;
      this.rotation = Math.random() * Math.PI * 2;
      this.rotationSpeed = (Math.random() - .5) * .045;
      this.leafSize = 4 + Math.random() * 5;
      this.leafColor = Math.random() > .18 ? "118, 177, 80" : "224, 180, 68";
    }

    update() {
      const mode = localStorage.getItem("lifesuite_accent") || "rain";
      if (mode === "nature") {
        this.vy = (.7 + this.depth * 1.25) * speedMult;
        this.vx = Math.sin(this.y * .012 + this.rotation) * (0.5 + this.depth);
        this.rotation += this.rotationSpeed;
      } else if (mode === "beach") {
        this.vy = (.3 + this.depth * .55) * speedMult;
        this.vx = (-.25 + Math.sin(this.y * .008 + this.rotation) * .4) * speedMult;
      } else {
        this.vy = (7 + this.depth * 12) * speedMult;
        this.vx = (-1.1 - this.depth * 1.4) * speedMult;
      }
      this.x += this.vx;
      this.y += this.vy;

      if (this.y > height + 50 || this.x < -60 || this.x > width + 60) {
        this.reset();
      }
    }

    draw() {
      const mode = localStorage.getItem("lifesuite_accent") || "rain";
      if (mode === "nature") {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        ctx.fillStyle = `rgba(${this.leafColor}, ${Math.min(.38, this.opacity + .16)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, this.leafSize, this.leafSize * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }
      if (mode === "beach") {
        ctx.beginPath();
        ctx.fillStyle = `rgba(218, 247, 246, ${this.opacity * .62})`;
        ctx.arc(this.x, this.y, .45 + this.depth * .75, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.beginPath();
      ctx.strokeStyle = `rgba(${rainColor}, ${this.opacity})`;
      ctx.lineWidth = this.lineWidth;
      ctx.lineCap = "round";
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(this.x + this.vx * .55, this.y + this.length);
      ctx.stroke();
    }
  }

  function applyLevel(levelName) {
    const level = RAIN_LEVELS[levelName] || RAIN_LEVELS.normal;
    speedMult = level.speed;
    const mobileScale = window.innerWidth <= 768 ? .58 : 1;
    const target = Math.round(level.drops * mobileScale);
    while (drops.length < target) drops.push(new Drop());
    drops.length = target;
  }

  applyLevel(getRainLevel());
  window.__applyRainLevel = applyLevel;

  function animate() {
    ctx.clearRect(0, 0, width, height);
    drops.forEach(drop => {
      drop.update();
      drop.draw();
    });
    requestAnimationFrame(animate);
  }

  animate();
}

window.setRainIntensity = function(levelName) {
  if (!RAIN_LEVELS[levelName]) return;
  localStorage.setItem("lifesuite_rain", levelName);
  if (window.__applyRainLevel) {
    window.__applyRainLevel(levelName);
  }
  syncAppearanceControls();
};

// --- ACCENT THEME PICKER ---
window.setAccentTheme = function(name) {
  const valid = ["rain", "aurora", "twilight", "ember", "nature", "beach", "graphite"];
  if (!valid.includes(name)) return;

  if (name === "rain") {
    document.documentElement.removeAttribute("data-accent");
  } else {
    document.documentElement.setAttribute("data-accent", name);
  }
  localStorage.setItem("lifesuite_accent", name);
  refreshRainColor();
  if (window.AndroidThemeBridge && window.AndroidThemeBridge.setLauncherTheme) {
    window.AndroidThemeBridge.setLauncherTheme(name);
  }
  syncAppearanceControls();
};

function syncAppearanceControls() {
  let accent = localStorage.getItem("lifesuite_accent") || "rain";
  if (!["rain", "aurora", "twilight", "ember", "nature", "beach", "graphite"].includes(accent)) {
    accent = "rain";
    localStorage.setItem("lifesuite_accent", accent);
    document.documentElement.removeAttribute("data-accent");
    if (window.AndroidThemeBridge && window.AndroidThemeBridge.setLauncherTheme) {
      window.AndroidThemeBridge.setLauncherTheme(accent);
    }
  }
  document.querySelectorAll(".accent-swatch").forEach(s => {
    s.classList.toggle("active", s.getAttribute("data-accent-choice") === accent);
  });

  const rainLevel = getRainLevel();
  document.querySelectorAll("#rain-intensity-control button").forEach(b => {
    b.classList.toggle("active", b.getAttribute("data-rain") === rainLevel);
  });
  const effectLabel = document.getElementById("weather-effect-label");
  if (effectLabel) effectLabel.textContent = accent === "nature" ? "Falling Leaves" : accent === "beach" ? "Sea Mist" : "Background Rain";
}

// --- INTRO & MOBILE VIEWPORT ---
function initIntro() {
  if (!localStorage.getItem("lifesuite_intro_seen_v2")) {
    requestAnimationFrame(() => document.getElementById("intro-overlay")?.classList.add("visible"));
  }
}

window.finishIntro = function() {
  const overlay = document.getElementById("intro-overlay");
  localStorage.setItem("lifesuite_intro_seen_v2", "1");
  if (!overlay) return;
  overlay.classList.add("leaving");
  setTimeout(() => {
    overlay.classList.remove("visible", "leaving");
    overlay.setAttribute("aria-hidden", "true");
  }, 760);
};

window.replayIntro = function() {
  const overlay = document.getElementById("intro-overlay");
  if (!overlay) return;
  overlay.classList.remove("leaving");
  overlay.classList.add("visible");
  overlay.setAttribute("aria-hidden", "false");
};

function initMobileViewport() {
  const update = () => {
    const height = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    document.documentElement.style.setProperty("--app-height", `${Math.round(height)}px`);
  };
  update();
  window.addEventListener("resize", update, { passive: true });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", update, { passive: true });
    window.visualViewport.addEventListener("scroll", update, { passive: true });
  }
}

function initAndroidRuntime() {
  if (!window.AndroidNotificationBridge) return;
  document.documentElement.classList.add("android-runtime");
  window.AndroidNotificationBridge.requestNotificationPermission();
  updateAndroidAlertStatus(window.AndroidNotificationBridge.hasOverlayPermission());
}

window.requestAndroidAlertPermissions = function() {
  if (!window.AndroidNotificationBridge) return;
  window.AndroidNotificationBridge.requestNotificationPermission();
  window.AndroidNotificationBridge.requestOverlayPermission();
};

window.testAndroidAlert = function() {
  if (!window.AndroidNotificationBridge) return;
  window.AndroidNotificationBridge.showTestAlert();
};

window.updateAndroidAlertStatus = function(enabled) {
  const status = document.getElementById("android-alert-status");
  if (!status) return;
  status.textContent = enabled ? "Ready" : "Permission required";
  status.classList.toggle("ready", !!enabled);
};

function syncNativeAlarms() {
  if (!window.AndroidNotificationBridge || !window.AndroidNotificationBridge.syncRoutineAlarms) return;
  const alarms = (appData.schedule || [])
    .filter(item => !item.completed && item.time && item.text)
    .map(item => ({ id: String(item.id), time: item.time, title: "Daily Program", message: item.text }));
  window.AndroidNotificationBridge.syncRoutineAlarms(JSON.stringify(alarms));
}

function updateCopilotModeLabel() {
  const label = document.getElementById("copilot-mode-label");
  if (!label) return;
  const provider = appData.settings && appData.settings.ai_api_key
    ? ((appData.settings.ai_provider || "openai") === "deepseek" ? "DeepSeek connected" : "OpenAI connected")
    : "On-device assistant";
  label.textContent = provider;
}

// --- FOCUS TIMER (POMODORO) ---
const FOCUS_MODES = {
  focus: { seconds: 25 * 60, label: "Focus session" },
  short: { seconds: 5 * 60, label: "Short break" },
  long:  { seconds: 15 * 60, label: "Long rest" }
};

let focusMode = "focus";
let focusRemaining = FOCUS_MODES.focus.seconds;
let focusInterval = null;

function getFocusSessionsToday() {
  try {
    const saved = JSON.parse(localStorage.getItem("lifesuite_focus_sessions") || "{}");
    const todayStr = localDateStr();
    return saved.date === todayStr ? saved.count : 0;
  } catch (e) {
    return 0;
  }
}

function addFocusSessionToday() {
  const todayStr = localDateStr();
  const count = getFocusSessionsToday() + 1;
  localStorage.setItem("lifesuite_focus_sessions", JSON.stringify({ date: todayStr, count }));
  return count;
}

function updateFocusUI() {
  const timeEl = document.getElementById("focus-time");
  const progressEl = document.getElementById("focus-progress");
  const startBtn = document.getElementById("focus-start-btn");
  const sessionsEl = document.getElementById("focus-sessions");
  const card = document.getElementById("focus-card");
  if (!timeEl) return;

  const mins = Math.floor(focusRemaining / 60).toString().padStart(2, "0");
  const secs = (focusRemaining % 60).toString().padStart(2, "0");
  timeEl.textContent = `${mins}:${secs}`;

  const total = FOCUS_MODES[focusMode].seconds;
  if (progressEl) progressEl.style.width = `${((total - focusRemaining) / total) * 100}%`;
  if (startBtn) startBtn.textContent = focusInterval ? "Pause" : "Start";
  if (card) card.classList.toggle("running", !!focusInterval);

  if (sessionsEl) {
    const count = getFocusSessionsToday();
    sessionsEl.textContent = `${count} session${count === 1 ? "" : "s"} today`;
  }
}

window.setFocusMode = function(mode) {
  if (!FOCUS_MODES[mode]) return;
  clearInterval(focusInterval);
  focusInterval = null;
  focusMode = mode;
  focusRemaining = FOCUS_MODES[mode].seconds;
  document.querySelectorAll(".focus-mode-btn").forEach(b => {
    b.classList.toggle("active", b.getAttribute("data-focus-mode") === mode);
  });
  updateFocusUI();
};

window.toggleFocusTimer = function() {
  if (focusInterval) {
    clearInterval(focusInterval);
    focusInterval = null;
    updateFocusUI();
    return;
  }

  focusInterval = setInterval(() => {
    focusRemaining--;
    if (focusRemaining <= 0) {
      clearInterval(focusInterval);
      focusInterval = null;
      onFocusTimerDone();
      return;
    }
    updateFocusUI();
  }, 1000);
  updateFocusUI();
};

window.resetFocusTimer = function() {
  clearInterval(focusInterval);
  focusInterval = null;
  focusRemaining = FOCUS_MODES[focusMode].seconds;
  updateFocusUI();
};

function onFocusTimerDone() {
  if (focusMode === "focus") {
    const count = addFocusSessionToday();
    notify("Focus complete", `Session ${count} done today — take a 5 minute break.`, "timer");
    setFocusMode("short");
  } else {
    notify("Break over", "Ready for another focus session?", "timer");
    setFocusMode("focus");
  }
}

// --- PROFILE SETTINGS AND USER PREFERENCES ---
function saveProfileSettings() {
  if (!appData.settings) {
    appData.settings = {};
  }
  appData.settings.display_name = document.getElementById("display-name-input").value.trim();
  
  const aiProviderSelect = document.getElementById("ai-provider-select");
  if (aiProviderSelect) {
    appData.settings.ai_provider = aiProviderSelect.value;
  }
  
  const aiKeyInput = document.getElementById("ai-key-input");
  if (aiKeyInput) {
    appData.settings.ai_api_key = aiKeyInput.value.trim();
  }
  
  saveData();
  
  // Instantly update dashboard name greetings
  const displayName = appData.settings.display_name || "Achiever";
  const greetingUserEl = document.getElementById("greeting-user");
  const dashGreetingNameEl = document.getElementById("dash-greeting-name");
  
  if (greetingUserEl) greetingUserEl.textContent = displayName;
  if (dashGreetingNameEl) dashGreetingNameEl.textContent = displayName;
}

// --- AI COPILOT CHAT SYSTEM ---
let copilotMessages = [];
let restoredCopilotSignature = "";

function persistCopilotHistory() {
  copilotMessages = copilotMessages
    .filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
    .slice(-100);
  appData.copilotMessages = copilotMessages;
  localStorage.setItem("lifesuite_copilot_history", JSON.stringify(copilotMessages));
  restoredCopilotSignature = JSON.stringify(copilotMessages);
  saveData();
}

function clearCopilotChat() {
  const chat = document.getElementById("copilot-chat");
  if (chat) chat.innerHTML = "";
  copilotMessages = [];
  restoredCopilotSignature = "";
  appData.copilotMessages = [];
  localStorage.removeItem("lifesuite_copilot_history");
  saveData();
  showStatusToast("Copilot chat cleared.");
}

function clearAIMemory() {
  appData.activityHistory = [];
  saveData();
  showStatusToast("AI outcome memory cleared. Chat was kept.");
}

function beginFullDataWipe() {
  const modal = document.getElementById("wipe-modal");
  if (!modal) return;
  document.getElementById("wipe-step-one").classList.remove("hidden");
  document.getElementById("wipe-step-two").classList.add("hidden");
  const input = document.getElementById("wipe-confirm-input");
  if (input) input.value = "";
  validateWipeConfirmation();
  modal.classList.add("active");
}

function showWipeConfirmation() {
  document.getElementById("wipe-step-one").classList.add("hidden");
  document.getElementById("wipe-step-two").classList.remove("hidden");
  setTimeout(() => document.getElementById("wipe-confirm-input")?.focus(), 50);
}

function validateWipeConfirmation() {
  const input = document.getElementById("wipe-confirm-input");
  const button = document.getElementById("wipe-confirm-btn");
  if (button) button.disabled = !input || input.value.trim() !== "DELETE ALL";
}

function closeWipeModal() {
  document.getElementById("wipe-modal")?.classList.remove("active");
}

async function confirmFullDataWipe() {
  const input = document.getElementById("wipe-confirm-input");
  if (!input || input.value.trim() !== "DELETE ALL") return;
  const button = document.getElementById("wipe-confirm-btn");
  if (button) {
    button.disabled = true;
    button.textContent = "Deleting...";
  }
  try {
    let result = { success: true };
    if (typeof qt !== "undefined" && api && api.wipeAllData) {
      result = await new Promise(resolve => {
        pendingWipeResolve = resolve;
        api.wipeAllData();
        setTimeout(() => {
          if (pendingWipeResolve === resolve) {
            pendingWipeResolve = null;
            resolve({ success: false, error: "Delete timed out. Your local data was kept." });
          }
        }, 60000);
      });
    } else if (api && api.wipeAllData) {
      result = await api.wipeAllData();
    }
    if (result && result.success === false) throw new Error(result.error || "Delete failed");
    localStorage.removeItem("lifesuite_data");
    localStorage.removeItem("lifesuite_copilot_history");
    const today = localDateStr();
    appData = {
      schedule: [], wishlist: [], tasks: [], activityHistory: [], copilotMessages: [],
      calories: { dailyGoal: 2000, entries: [] },
      settings: {
        theme: "dark", notifications: true,
        last_outcome_rollover: today,
        last_local_reset: today,
        last_weekly_reset: isoWeekKey(new Date())
      }
    };
    copilotMessages = [];
    restoredCopilotSignature = "";
    closeWipeModal();
    renderAll();
    showStatusToast("All LifeSuite data was deleted.");
  } catch (error) {
    showToast(`Could not delete all data: ${error.message}`, "error");
  } finally {
    if (button) {
      button.textContent = "Delete permanently";
      validateWipeConfirmation();
    }
  }
}

function restoreCopilotHistory() {
  const stored = (() => {
    try { return JSON.parse(localStorage.getItem("lifesuite_copilot_history") || "[]"); }
    catch (_) { return []; }
  })();
  const history = Array.isArray(appData.copilotMessages) && appData.copilotMessages.length
    ? appData.copilotMessages
    : stored;
  const clean = history.filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string").slice(-100);
  const signature = JSON.stringify(clean);
  if (signature === restoredCopilotSignature) return;
  copilotMessages = clean;
  restoredCopilotSignature = signature;
  const chat = document.getElementById("copilot-chat");
  if (!chat || !clean.length) return;
  chat.innerHTML = "";
  clean.forEach(m => addCopilotMessageUI(m.role === "user" ? "user" : "bot", m.content));
}

function appendCopilotHistory(role, content) {
  copilotMessages.push({ role, content });
  persistCopilotHistory();
}

function handleCopilotSubmit(event) {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendCopilotMessage();
  }
}

window.resizeCopilotInput = function(el) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
};

function addCopilotMessageUI(sender, text) {
  const chatContainer = document.getElementById("copilot-chat");
  if (!chatContainer) return;
  
  const messageEl = document.createElement("div");
  messageEl.className = `chat-message ${sender}`;
  
  const bubbleEl = document.createElement("div");
  bubbleEl.className = "message-bubble";
  bubbleEl.innerHTML = sender === "bot" ? parseMarkdown(text) : escapeHTML(text);
  
  messageEl.appendChild(bubbleEl);
  chatContainer.appendChild(messageEl);
  
  // Scroll to bottom
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

// Inline markdown: code, bold, italics — input is already HTML-escaped
function mdInline(s) {
  return s
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
    .replace(/(^|\s)_([^_\n]+)_(?=[\s.,:;!?)]|$)/g, '$1<em>$2</em>');
}

// Block-level markdown renderer for chat bubbles. Headings become styled
// section labels matching the app's card headers instead of raw ### text.
function parseMarkdown(text) {
  const lines = escapeHTML(text || "").split(/\r?\n/);
  let html = "";
  let listType = null;

  const closeList = () => {
    if (listType) {
      html += `</${listType}>`;
      listType = null;
    }
  };

  lines.forEach(raw => {
    const line = raw.trimEnd();
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);

    if (heading) {
      closeList();
      html += `<div class="md-h">${mdInline(heading[1].replace(/:\s*$/, ""))}</div>`;
    } else if (bullet) {
      if (listType !== "ul") { closeList(); html += "<ul>"; listType = "ul"; }
      html += `<li>${mdInline(bullet[1])}</li>`;
    } else if (numbered) {
      if (listType !== "ol") { closeList(); html += "<ol>"; listType = "ol"; }
      html += `<li>${mdInline(numbered[1])}</li>`;
    } else if (line.trim() === "") {
      closeList();
    } else {
      closeList();
      html += `<p>${mdInline(line)}</p>`;
    }
  });

  closeList();
  return html;
}

function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      "'": '&#39;',
      '"': '&quot;'
    }[tag] || tag)
  );
}

async function sendCopilotMessage() {
  const inputEl = document.getElementById("copilot-input");
  if (!inputEl) return;
  
  const text = inputEl.value.trim();
  if (!text) return;
  
  // Clear input
  inputEl.value = "";
  resizeCopilotInput(inputEl);
  
  // Add user message to UI & history
  addCopilotMessageUI("user", text);
  appendCopilotHistory("user", text);
  
  const provider = (appData.settings && appData.settings.ai_provider) || "openai";
  const apiKey = (appData.settings && appData.settings.ai_api_key) || "";
  
  // Show typing indicator
  const chatContainer = document.getElementById("copilot-chat");
  const loadingEl = document.createElement("div");
  loadingEl.className = "chat-message bot loading-msg";
  loadingEl.innerHTML = `<div class="message-bubble"><div class="typing-dots"><span></span><span></span><span></span></div></div>`;
  chatContainer.appendChild(loadingEl);
  chatContainer.scrollTop = chatContainer.scrollHeight;

  // No API key: answer with the built-in offline assistant instead of erroring
  if (!apiKey) {
    setTimeout(() => {
      loadingEl.remove();
      const reply = generateLocalAIResponse(text);
      addCopilotMessageUI("bot", reply);
      appendCopilotHistory("assistant", reply);
    }, 500 + Math.random() * 500);
    return;
  }
  
  try {
    // Collect stats context
    const displayName = (appData.settings && appData.settings.display_name) || "Achiever";
    const schedItems = appData.schedule || [];
    const taskItems = appData.tasks || [];
    const wishItems = appData.wishlist || [];
    const outcomeHistory = (appData.activityHistory || []).slice(-40);
    const calorieGoal = appData.calories.dailyGoal;
    const calorieTotals = calorieTotalsForDate(appData.calories.entries, localDateStr());
    
    const pendingSched = schedItems.filter(s => !s.completed && !s.failed);
    const completedSched = schedItems.filter(s => s.completed);
    const pendingTasks = taskItems.filter(t => !t.completed && !t.failed);
    const todayStr = localDateStr();
    const overdueTasks = taskItems.filter(t => !t.completed && !t.failed && t.dueDate && t.dueDate < todayStr);
    
    // Construct system prompt containing current workload and outcome history
    const systemPrompt = `You are LifeSuite Copilot, an elite, professional productivity assistant. You analyze the user's workload, identify what they are lacking in, and help them design clear, actionable strategies to balance their day.

User's Display Name: ${displayName}
Current Dashboard Context:
- Pending Routines (${pendingSched.length}): ${JSON.stringify(pendingSched.map(r => `${r.time} [${r.section || 'Habits'}] ${r.text}` + (r.type === 'Real' ? ` (${r.progress || 0}/${r.goal} ${r.unit}${r.frequency === 'weekly' ? '/week' : ''})` : '')))}
- Completed Routines (${completedSched.length}): ${JSON.stringify(completedSched.map(r => `${r.time} [${r.section || 'Habits'}] ${r.text}`))}
- Overdue Tasks (${overdueTasks.length}): ${JSON.stringify(overdueTasks.map(t => t.text + ' (due ' + t.dueDate + ')'))}
- Other Active Tasks (${pendingTasks.length}): ${JSON.stringify(pendingTasks.map(t => t.text + ' (Priority: ' + t.priority + ')'))}
- Recent saved outcomes: ${JSON.stringify(outcomeHistory.map(entry => `${entry.date}: ${entry.text} was ${entry.outcome} (${entry.source})`))}
- Calories today: ${calorieTotals.consumed} of ${calorieGoal} kcal (${Math.max(0, calorieGoal - calorieTotals.consumed)} remaining)
- Wishlist items (${wishItems.length}): ${JSON.stringify(wishItems.map(w => w.name + ' for ' + w.price))}

Right now for the user it is ${new Date().toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })} (${new Date().toTimeString().slice(0, 5)} in 24h, local date ${localDateStr()}). This clock is authoritative — always reason from it. A routine counts as "missed so far" only if its time is EARLIER than the current time and it is not completed; routines scheduled later today are upcoming, not missed. Never guess or assume a different time.

You live inside the LifeSuite app's chat panel. The app has these sections the user can open: Dashboard (overview + Focus Timer), Daily Program (the routine timeline), Calories (daily meal and kcal tracking), Wishlist, Task Tracker, and Settings. When pointing the user somewhere, name these sections exactly (e.g. "check them off in your Daily Program").

FORMATTING RULES (strict — the chat panel renders a limited markdown set):
- NEVER use markdown headings (#, ##, ###), tables, code blocks, or horizontal rules.
- Structure replies with short paragraphs and simple "-" bullet lists. Use **bold** for the key item in a line.
- Keep replies compact: a few sentences or a short list. No long essays, no filler, no repeating the user's question.

Guidelines:
1. Be direct, warm, and specific to the user's actual data — quote their real routines/tasks by name.
2. You have tools to manage the user's workspace: addTask, removeTask, completeTask, addRoutine, addWishlistItem, and proposeTask.
3. When the user explicitly commands an action ("add a task...", "mark X as done", "add Y to my wishlist", "add a routine at 8am"), call the matching tool directly. Resolve relative dates ("tomorrow", "friday") to YYYY-MM-DD yourself using today's date.
4. When you are only *suggesting* something the user didn't ask for (e.g. "you should add a Morning Stretch routine at 08:30"), use 'proposeTask' so the user confirms first. Always describe what you proposed in your final text.
5. When asked to plan a day, propose concrete routines with times rather than vague advice.`;

    const messages = [{ role: "system", content: systemPrompt }, ...copilotMessages];
    
    // Tools schema definition
    const tools = [
      {
        type: "function",
        function: {
          name: "addTask",
          description: "Add a task directly when the user explicitly commands it.",
          parameters: {
            type: "object",
            properties: {
              text: { type: "string", description: "The task title/description." },
              priority: { type: "string", enum: ["low", "medium", "high"], description: "The priority of the task. Default is medium." },
              dueDate: { type: "string", description: "Due date in YYYY-MM-DD format. Default is today's date." }
            },
            required: ["text"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "removeTask",
          description: "Delete/remove a task from the list.",
          parameters: {
            type: "object",
            properties: {
              taskId: { type: "string", description: "The unique task ID to delete (e.g., t_1720000000000)." },
              searchText: { type: "string", description: "The text of the task to search and remove if the ID is unknown." }
            }
          }
        }
      },
      {
        type: "function",
        function: {
          name: "completeTask",
          description: "Mark an existing task as completed when the user says they finished it.",
          parameters: {
            type: "object",
            properties: {
              taskId: { type: "string", description: "The unique task ID to complete (e.g., t_1720000000000)." },
              searchText: { type: "string", description: "Text of the task to search and complete if the ID is unknown." }
            }
          }
        }
      },
      {
        type: "function",
        function: {
          name: "addRoutine",
          description: "Add a routine to the daily schedule/timetable when the user explicitly commands it.",
          parameters: {
            type: "object",
            properties: {
              text: { type: "string", description: "The routine description." },
              time: { type: "string", description: "Routine time in HH:MM 24h format, e.g. 08:30." },
              section: { type: "string", enum: ["Morning", "Noon", "Afternoon", "Evening", "Night", "Habits"], description: "Time-of-day section. Infer from the time if not given." }
            },
            required: ["text", "time"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "addWishlistItem",
          description: "Add an item to the shopping wishlist when the user explicitly asks.",
          parameters: {
            type: "object",
            properties: {
              name: { type: "string", description: "Product name." },
              store: { type: "string", enum: ["Amazon", "Trendyol", "Other"], description: "Store category. Default Other." },
              price: { type: "string", description: "Price tag as free text, e.g. '$99' or '450 TL'." },
              link: { type: "string", description: "Product URL if the user gave one." }
            },
            required: ["name"]
          }
        }
      },
      {
        type: "function",
        function: {
          name: "proposeTask",
          description: "Recommend a task or schedule routine to the user with a confirmation widget. Use this when proposing new routines or suggesting a task they should do.",
          parameters: {
            type: "object",
            properties: {
              text: { type: "string", description: "The title of the task or routine." },
              type: { type: "string", enum: ["task", "schedule"], description: "The type of task: 'task' adds to task list, 'schedule' adds to daily timetable routines." },
              priority: { type: "string", enum: ["low", "medium", "high"], description: "If type is 'task', the priority. Default is medium." },
              dueDate: { type: "string", description: "If type is 'task', the due date (YYYY-MM-DD)." },
              time: { type: "string", description: "If type is 'schedule', the routine time (HH:MM format, e.g., 08:30)." }
            },
            required: ["text", "type"]
          }
        }
      }
    ];

    let apiUrl = "https://api.openai.com/v1/chat/completions";
    let modelName = "gpt-4o-mini";
    
    if (provider === "deepseek") {
      apiUrl = "https://api.deepseek.com/v1/chat/completions";
      modelName = "deepseek-chat";
    }
    
    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: modelName,
        messages: messages,
        temperature: 0.7,
        tools: tools
      })
    });
    
    if (!response.ok) {
      loadingEl.remove();
      const errData = await response.json().catch(() => ({}));
      const errMsg = errData.error?.message || `HTTP ${response.status}`;
      addCopilotMessageUI("bot", `❌ ${provider === "openai" ? "OpenAI" : "DeepSeek"} API Error: ${errMsg}`);
      return;
    }
    
    const data = await response.json();
    const choice = data.choices[0];
    
    if (choice.message.tool_calls) {
      const toolCalls = choice.message.tool_calls;
      const toolMessages = [];
      
      for (const call of toolCalls) {
        const name = call.function.name;
        const args = JSON.parse(call.function.arguments);
        let result = { success: true };
        
        if (name === "addTask") {
          addTaskDirectly(args.text, args.priority, args.dueDate);
          result = { success: true, taskId: "t_" + Date.now() };
        } else if (name === "removeTask") {
          const removed = removeTaskDirectly(args.taskId, args.searchText);
          if (removed) {
            result = { success: true, removedName: removed };
          } else {
            result = { success: false, error: "Task not found" };
          }
        } else if (name === "completeTask") {
          const completed = completeTaskDirectly(args.taskId, args.searchText);
          if (completed) {
            result = { success: true, completedName: completed };
          } else {
            result = { success: false, error: "Task not found" };
          }
        } else if (name === "addRoutine") {
          addRoutineDirectly(args.time, args.text, args.section);
          result = { success: true };
        } else if (name === "addWishlistItem") {
          addWishlistDirectly(args.name, args.store, args.price, args.link);
          result = { success: true };
        } else if (name === "proposeTask") {
          proposeTaskUI(args.text, args.type, args.priority, args.dueDate, args.time);
          result = { status: "proposed_to_user" };
        }
        
        toolMessages.push({
          role: "tool",
          tool_call_id: call.id,
          name: name,
          content: JSON.stringify(result)
        });
      }
      
      // Submit tool outputs back to model to get final conversational response
      const followUp = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: modelName,
          messages: [...messages, choice.message, ...toolMessages],
          temperature: 0.7
        })
      });
      
      loadingEl.remove();
      if (!followUp.ok) {
        addCopilotMessageUI("bot", `❌ Error finalizing chat conversation.`);
        return;
      }
      
      const finalData = await followUp.json();
      const botText = finalData.choices[0].message.content;
      
      // Add final answer to chat and history
      addCopilotMessageUI("bot", botText);
      appendCopilotHistory("assistant", botText);
      
    } else {
      // Normal chat response without tool calls
      loadingEl.remove();
      const botText = choice.message.content;
      addCopilotMessageUI("bot", botText);
      appendCopilotHistory("assistant", botText);
    }
    
  } catch (error) {
    console.error("Cloud Chat Error:", error);
    loadingEl.remove();
    addCopilotMessageUI("bot", `❌ Connection Error: Failed to contact ${provider === "openai" ? "OpenAI" : "DeepSeek"} servers: ${error.message}`);
  }
}

// --- AI TOOL HELPER ACTIONS ---
function addTaskDirectly(text, priority, dueDate) {
  const newTask = {
    id: "t_" + Date.now(),
    text,
    priority: priority || "medium",
    dueDate: dueDate || localDateStr(),
    completed: false,
    failed: false,
    recurrence: "none"
  };
  appData.tasks.push(newTask);
  saveData();
  renderAll();
  showStatusToast(`Task "${text}" added!`);
}

function removeTaskDirectly(taskId, searchText) {
  let index = -1;
  if (taskId) {
    index = appData.tasks.findIndex(t => t.id === taskId);
  } else if (searchText) {
    index = appData.tasks.findIndex(t => t.text.toLowerCase().includes(searchText.toLowerCase()));
  }
  
  if (index !== -1) {
    const tName = appData.tasks[index].text;
    appData.tasks.splice(index, 1);
    saveData();
    renderAll();
    showStatusToast(`Task "${tName}" removed!`);
    return tName;
  }
  return null;
}

function completeTaskDirectly(taskId, searchText) {
  let task = null;
  if (taskId) {
    task = appData.tasks.find(t => t.id === taskId);
  }
  if (!task && searchText) {
    task = appData.tasks.find(t => t.text.toLowerCase().includes(searchText.toLowerCase()));
  }
  if (!task) return null;

  task.completed = true;
  task.failed = false;
  saveData();
  renderAll();
  showStatusToast(`Task "${task.text}" completed!`);
  return task.text;
}

function addRoutineDirectly(time, text, section) {
  appData.schedule.push({
    id: "s_" + Date.now(),
    time: time || "08:00",
    text,
    completed: false,
    section: section || "AI Recommendations"
  });
  saveData();
  renderAll();
  showStatusToast(`Routine "${text}" added to schedule!`);
}

function addWishlistDirectly(name, store, price, link) {
  appData.wishlist.push({
    id: "w_" + Date.now(),
    name,
    store: ["Amazon", "Trendyol", "Other"].includes(store) ? store : "Other",
    price: price || "",
    link: link || "",
    completed: false
  });
  saveData();
  renderAll();
  showStatusToast(`"${name}" added to wishlist!`);
}

function proposeTaskUI(text, type, priority, dueDate, time) {
  const chatContainer = document.getElementById("copilot-chat");
  const bubble = document.createElement("div");
  bubble.className = "chat-message bot proposal-message";
  
  const id = "prop_" + Date.now() + "_" + Math.floor(Math.random()*1000);
  let meta = "";
  if (type === "task") {
    meta = `Priority: ${priority || "medium"} | Due: ${dueDate || "Today"}`;
  } else {
    meta = `Schedule Time: ${time || "08:00"}`;
  }
  
  bubble.innerHTML = `
    <div class="message-bubble propose-task-card glass-card" style="padding: 16px 20px; border-radius: 20px; border: 1px solid rgba(255,255,255,0.08); background: rgba(255,255,255,0.02); backdrop-filter: blur(10px); margin: 8px 0; width: 100%; box-sizing: border-box; box-shadow: inset 0 1px 1px 0 rgba(255,255,255,0.12), 0 8px 25px rgba(0,0,0,0.3);">
      <div style="font-weight: 800; font-size: 10px; text-transform: uppercase; color: var(--primary); margin-bottom: 6px; letter-spacing: 0.5px;">💡 AI Suggestion (${type})</div>
      <div class="prop-title" style="font-size: 15px; font-weight: 600; color: #fff; margin-bottom: 4px;">${text}</div>
      <div style="font-size: 12px; color: var(--text-muted); margin-bottom: 12px;">${meta}</div>
      <div style="display: flex; gap: 8px;">
        <button class="btn btn-primary" onclick="acceptProposed('${id}', '${type}', \`${text}\`, '${priority}', '${dueDate}', '${time}')" style="padding: 6px 14px; font-size: 12.5px; border-radius: 8px; font-weight: 700;">Accept</button>
        <button class="btn btn-secondary" onclick="declineProposed('${id}')" style="padding: 6px 14px; font-size: 12.5px; border-radius: 8px; font-weight: 700;">Decline</button>
      </div>
    </div>
  `;
  bubble.id = id;
  chatContainer.appendChild(bubble);
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

window.addTaskDirectly = addTaskDirectly;
window.removeTaskDirectly = removeTaskDirectly;
window.proposeTaskUI = proposeTaskUI;

window.acceptProposed = function(elementId, type, text, priority, dueDate, time) {
  const el = document.getElementById(elementId);
  if (!el) return;
  
  if (type === "task") {
    addTaskDirectly(text, priority, dueDate);
  } else {
    const newRoutine = {
      id: "s_" + Date.now(),
      time: time || "08:00",
      text: text,
      completed: false,
      section: "AI Recommendations"
    };
    appData.schedule.push(newRoutine);
    appData.schedule.sort((a, b) => a.time.localeCompare(b.time));
    saveData();
    renderAll();
    showStatusToast(`Routine "${text}" added to schedule!`);
  }
  
  // Update UI card to state "Accepted"
  el.querySelector(".propose-task-card").innerHTML = `
    <div style="font-weight: 800; font-size: 11px; text-transform: uppercase; color: var(--success); margin-bottom: 4px;">✅ Suggestion Accepted</div>
    <div style="font-size: 14px; color: var(--text-secondary); text-decoration: line-through;">${text}</div>
  `;
  setTimeout(() => el.remove(), 2500);
};

window.declineProposed = function(elementId) {
  const el = document.getElementById(elementId);
  if (el) {
    el.remove();
  }
};

function analyzeProductivityAI() {
  sendCopilotPrompt("Run a productivity analysis on my current schedule and tasks. Tell me what I'm lacking in most and how to balance my day.");
}

window.sendCopilotPrompt = function(text) {
  const inputEl = document.getElementById("copilot-input");
  if (inputEl) {
    inputEl.value = text;
    sendCopilotMessage();
  }
};

// --- LOCAL OFFLINE AI EXPERT SYSTEM ---
function generateLocalAIResponse(userMessage) {
  const query = userMessage.toLowerCase().trim();
  const displayName = (appData.settings && appData.settings.display_name) || "Achiever";
  
  const schedItems = appData.schedule || [];
  const taskItems = appData.tasks || [];
  const wishItems = appData.wishlist || [];
  
  const pendingSched = schedItems.filter(s => !s.completed && !s.failed);
  const completedSched = schedItems.filter(s => s.completed);
  const pendingTasks = taskItems.filter(t => !t.completed && !t.failed);
  const completedTasks = taskItems.filter(t => t.completed);
  const todayStr = localDateStr();
  const overdueTasks = taskItems.filter(t => !t.completed && !t.failed && t.dueDate && t.dueDate < todayStr);
  const highTasks = pendingTasks.filter(t => t.priority === "high");
  
  // 1. CLEAR CHAT REQUEST
  if (query === "clear" || query === "clean" || query === "reset") {
    setTimeout(() => {
      clearCopilotChat();
    }, 100);
    return "Clearing history...";
  }

  // 2. HELP / INFO REQUEST
  if (query === "help" || query === "commands" || query === "what can you do" || query.includes("how to use")) {
    return `🤖 **LifeSuite Local AI Copilot Guide**\n\nI am your offline-first diagnostic assistant. Here are some commands you can type to query your data instantly:\n* **"status" / "analyze" / "lacks"**: Run a full diagnostic checklist of your overdue tasks and routines.\n* **"routines" / "habits"**: Check remaining habits and how they are categorized.\n* **"tasks" / "todos"**: View your current task lists organized by priority.\n* **"overdue" / "late"**: Show only overdue tasks past their deadlines.\n* **"wishlist" / "wish"**: View shopping wishlist items.\n* **"done" / "completed"**: Review everything you completed today.\n* **"motivation"**: Fetch a motivational quote and routine check-in advice.\n* **"clear"**: Reset this conversation history.`;
  }

  // 3. CONVERSATIONAL GREETINGS
  if (query === "hi" || query === "hello" || query === "hey" || query.includes("greet") || query.startsWith("yo") || query.includes("how are you") || query.includes("who are you")) {
    return `👋 **Hello ${displayName}!** I am your **Offline Local Copilot**.\n\nI run locally on your device to protect your privacy. Currently, you have **${pendingTasks.length} pending task(s)** and **${pendingSched.length} routine(s)** remaining. Let me know if you want me to **analyze** your day or show your **routines**!`;
  }
  
  // 4. MISSED / OVERDUE QUERY (time-of-day aware)
  if (query.includes("overdue") || query.includes("late") || query.includes("behind") || query.includes("miss") || query.includes("so far")) {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const nowLabel = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    const missedRoutines = pendingSched
      .filter(s => s.time && minutesFromTime(s.time) < nowMin)
      .sort((a, b) => a.time.localeCompare(b.time));
    const upcomingCount = pendingSched.length - missedRoutines.length;

    if (missedRoutines.length === 0 && overdueTasks.length === 0) {
      return `✅ **All caught up!** It's **${nowLabel}** and nothing scheduled before now is unchecked, and no tasks are overdue. ${upcomingCount > 0 ? `You have **${upcomingCount} routine(s)** still coming up later today.` : `Nothing left on the clock today.`}`;
    }

    let res = `🕐 It's **${nowLabel}** — here's where you stand, ${displayName}:\n\n`;
    if (missedRoutines.length > 0) {
      res += `**Missed so far today (${missedRoutines.length}):**\n`;
      missedRoutines.forEach(s => {
        res += `- **${formatTimeStr(s.time)}** — ${s.text} _(${s.section || "Habits"})_\n`;
      });
      res += `\n`;
    }
    if (overdueTasks.length > 0) {
      res += `**Tasks past their due date (${overdueTasks.length}):**\n`;
      overdueTasks.forEach(t => {
        res += `- **${t.text}** (was due ${t.dueDate})\n`;
      });
      res += `\n`;
    }
    if (upcomingCount > 0) {
      res += `Still ahead today: **${upcomingCount} routine(s)**.\n\n`;
    }
    res += `*Recommendation:* Start with **"${missedRoutines.length > 0 ? missedRoutines[0].text : overdueTasks[0].text}"** — one catch-up win changes the whole day's momentum.`;
    return res;
  }

  // 5. COMPLETED ITEMS QUERY
  if (query.includes("completed") || query.includes(" finished") || query.includes(" done") || query.startsWith("done")) {
    const totalDone = completedSched.length + completedTasks.length;
    if (totalDone === 0) {
      return `⏳ You haven't checked off any routines or tasks today yet, ${displayName}. Let's get started on something small!`;
    }
    let res = `🎉 **Completed Items Tracker today:**\n\n`;
    if (completedSched.length > 0) {
      res += `**Completed Routines (${completedSched.length}):**\n`;
      completedSched.forEach(r => res += `* [x] _${r.time}_ - ${r.text} (${r.section || "Habits"})\n`);
      res += `\n`;
    }
    if (completedTasks.length > 0) {
      res += `**Completed Tasks (${completedTasks.length}):**\n`;
      completedTasks.forEach(t => res += `* [x] ${t.text}\n`);
    }
    return res;
  }

  // 6. DETAILED ANALYSIS / LACKS SYSTEM
  if (query.includes("analyze") || query.includes("analysis") || query.includes("lack") || query.includes("status") || query.includes("diagnostic")) {
    let response = `📊 **Daily Productivity Analysis for ${displayName}**\n\n`;
    
    if (overdueTasks.length > 0) {
      response += `⚠️ **Overdue Tracker Alert:**\nYou are currently lacking progress on **${overdueTasks.length} task(s)** past their due dates:\n`;
      overdueTasks.forEach(t => {
        response += `* **${t.text}** (due ${t.dueDate})\n`;
      });
      response += `*Recommendation:* Prioritize these items first to clear your backlog.\n\n`;
    } else {
      response += `✅ **Overdue Status:** Excellent! You have no overdue tasks.\n\n`;
    }
    
    if (highTasks.length > 0) {
      response += `🔥 **High Priority Focus:**\nYou have **${highTasks.length} high priority task(s)** waiting:\n`;
      highTasks.forEach(t => {
        response += `* **${t.text}**\n`;
      });
      response += `*Recommendation:* Dedicate your next deep work session to one of these.\n\n`;
    }
    
    const totalRoutines = schedItems.length;
    if (totalRoutines > 0) {
      const routineCompletion = Math.round((completedSched.length / totalRoutines) * 100);
      response += `💤 **Daily Routines Completion:** **${routineCompletion}%** (${completedSched.length}/${totalRoutines} done)\n`;
      if (pendingSched.length > 0) {
        response += `You still have **${pendingSched.length} routine(s)** left. Make sure to check in:\n`;
        const sections = {};
        pendingSched.forEach(s => {
          const sec = s.section || "Habits";
          if (!sections[sec]) sections[sec] = [];
          sections[sec].push(s.text);
        });
        for (const [sec, items] of Object.entries(sections)) {
          response += `* _${sec}_: ${items.join(", ")}\n`;
        }
      } else {
        response += `🎉 Great job! All routines are complete for today.\n`;
      }
      response += `\n`;
    }
    
    if (wishItems.length > 0) {
      response += `🛍️ **Wishlist Status:** You have **${wishItems.length} item(s)** saved. Keep them as rewards for when you finish your critical tasks!\n\n`;
    }
    
    response += `🛠️ **Action Plan:**\n`;
    if (overdueTasks.length > 0) {
      response += `1. Clear overdue item: **"${overdueTasks[0].text}"**.\n`;
      response += `2. Complete your remaining routines.\n`;
    } else if (highTasks.length > 0) {
      response += `1. Tackle high-priority item: **"${highTasks[0].text}"**.\n`;
      response += `2. Check off your routines chronologically.\n`;
    } else {
      response += `1. Review your wishlist for rewards.\n`;
      response += `2. Plan tomorrow's routines ahead of time.\n`;
    }
    
    return response;
  }
  
  // 7. ROUTINES / HABITS
  if (query.includes("routine") || query.includes("habit") || query.includes("schedule")) {
    if (schedItems.length === 0) {
      return `📅 **Routines:** You haven't added any routines yet! Set up your daily timetable in the **Daily Program** tab.`;
    }
    let res = `📅 **Your Daily Routines (${completedSched.length}/${schedItems.length} Completed):**\n\n`;
    if (pendingSched.length > 0) {
      res += `**Remaining Routines:**\n`;
      pendingSched.forEach(s => {
        res += `* **[${s.time}]** ${s.text} _(${s.section || "Habits"})_\n`;
      });
    } else {
      res += `🎉 All routines completed successfully for today!`;
    }
    return res;
  }
  
  // 8. TASKS / TRACKER
  if (query.includes("task") || query.includes("todo") || query.includes("tracker") || query.includes("list")) {
    if (taskItems.length === 0) {
      return `📝 **Task Tracker:** You have no tasks listed! Add some tasks in the **Task Tracker** tab.`;
    }
    let res = `📝 **Your Active Tasks (${pendingTasks.length} Pending):**\n\n`;
    if (pendingTasks.length > 0) {
      pendingTasks.forEach(t => {
        const dateStr = t.dueDate ? ` (due ${t.dueDate})` : "";
        res += `* **[${t.priority.toUpperCase()}]** ${t.text}${dateStr}\n`;
      });
    } else {
      res += `🎉 All tasks are completed! Excellent job.`;
    }
    return res;
  }
  
  // 9. WISHLIST
  if (query.includes("wish") || query.includes("wishlist") || query.includes("shopping") || query.includes("buy")) {
    if (wishItems.length === 0) {
      return `🛍️ **Wishlist:** Your wishlist is empty. Add items you want to buy under the **Wishlist** tab!`;
    }
    let res = `🛍️ **Your Saved Wishlist Items (${wishItems.length} items):**\n\n`;
    wishItems.forEach(w => {
      const priceStr = w.price ? ` - $${w.price}` : "";
      const storeStr = w.store ? ` _(${w.store})_` : "";
      res += `* **${w.name}**${priceStr}${storeStr}\n`;
    });
    return res;
  }
  
  // 10. MOTIVATION / QUOTES
  if (query.includes("motivate") || query.includes("motivation") || query.includes("quote") || query.includes("inspire") || query.includes("stuck") || query.includes("lazy")) {
    const quotes = [
      '"The secret of getting ahead is getting started." — Mark Twain',
      '"It always seems impossible until it\'s done." — Nelson Mandela',
      '"Focus on being productive instead of busy." — Tim Ferriss',
      '"Your habits will determine your future." — Jack Canfield',
      '"Don\'t watch the clock; do what it does. Keep going." — Sam Levenson'
    ];
    const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
    return `💡 **Motivational Spark for ${displayName}:**\n\n${randomQuote}\n\n*Remember:* Small consistent progress every day leads to massive results over time. Look at your **${pendingSched.length} pending routines** and take just one small step to finish the first one right now. You\'ve got this!`;
  }

  // 11. COZY WEATHER / RAIN THEME
  if (query.includes("rain") || query.includes("weather") || query.includes("cozy") || query.includes("storm")) {
    return `🌧️ **Cozy Weather Check:**\nIt's a beautiful rainy day inside LifeSuite! The drops are falling, the sound is relaxing, and the panel gradients are reflecting cool storm blues. Enjoy this cozy space while getting your tasks organized!`;
  }
  
  // FALLBACK
  return `🤖 **Offline Local AI Copilot**\n\nI am running locally on your device, so I can only help you with stats and commands. Based on your current workspace:\n* **Pending Tasks:** ${pendingTasks.length}\n* **Pending Routines:** ${pendingSched.length}\n\n_Try asking me: "status", "show my routines", "what is on my wishlist?", or "give me some motivation"! (Type "help" for a full list of local keywords.)_`;
}

// --- OFFLINE NEURAL AI PIPELINE (TRANSFORMERS.JS) ---
let localAIModel = null;
let localAIModelLoading = false;

async function initNeuralModel() {
  if (localAIModel) return localAIModel;
  if (localAIModelLoading) {
    throw new Error("Local neural model is currently downloading/loading. Please wait...");
  }
  localAIModelLoading = true;
  
  addCopilotMessageUI("bot", "⏳ Downloading and loading the **Offline Neural AI model (LaMini-GPT-124M ~240MB)** directly in your browser. This only happens once (the files cache locally for future offline runs). Please hold on while I compile ONNX web weights...");
  
  try {
    if (window.transformers) {
      // Force loading from Xenova's HuggingFace repository CDN
      window.transformers.env.allowLocalModels = false;
      
      // Load generator model pipeline
      localAIModel = await window.transformers.pipeline('text-generation', 'Xenova/LaMini-GPT-124M');
      
      addCopilotMessageUI("bot", "✅ Offline Neural AI model loaded successfully! You can now type instructions or ask productivity questions completely locally.");
      localAIModelLoading = false;
      return localAIModel;
    } else {
      throw new Error("Transformers.js library is not imported correctly.");
    }
  } catch (err) {
    console.error("Local Neural Model Load Error:", err);
    localAIModelLoading = false;
    addCopilotMessageUI("bot", "❌ Failed to load offline neural model: " + err.message + "\nPlease make sure you have internet connection for the first load.");
    throw err;
  }
}
