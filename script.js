"use strict";

const STORAGE_KEY = "expense-tracker-entries";
const BUDGET_KEY = "expense-tracker-monthly-budget";

const form = document.getElementById("entryForm");
const titleInput = document.getElementById("titleInput");
const amountInput = document.getElementById("amountInput");
const dateInput = document.getElementById("dateInput");
const typeInput = document.getElementById("typeInput");
const categoryInput = document.getElementById("categoryInput");
const formError = document.getElementById("formError");
const formHeading = document.getElementById("formHeading");
const submitButton = document.getElementById("submitButton");
const cancelEditButton = document.getElementById("cancelEdit");

const balanceTotal = document.getElementById("balanceTotal");
const incomeTotal = document.getElementById("incomeTotal");
const expenseTotal = document.getElementById("expenseTotal");

const entryList = document.getElementById("entryList");
const emptyState = document.getElementById("emptyState");
const searchInput = document.getElementById("searchInput");
const categoryFilter = document.getElementById("categoryFilter");
const monthFilter = document.getElementById("monthFilter");
const sortSelect = document.getElementById("sortSelect");
const clearFiltersButton = document.getElementById("clearFilters");
const exportCsvButton = document.getElementById("exportCsv");
const exportMessage = document.getElementById("exportMessage");
const duplicateMessage = document.getElementById("duplicateMessage");
const categorySummary = document.getElementById("categorySummary");
const categoryEmpty = document.getElementById("categoryEmpty");

const budgetForm = document.getElementById("budgetForm");
const budgetInput = document.getElementById("budgetInput");
const budgetError = document.getElementById("budgetError");
const clearBudgetButton = document.getElementById("clearBudget");
const budgetEmpty = document.getElementById("budgetEmpty");
const budgetDetails = document.getElementById("budgetDetails");
const budgetAmount = document.getElementById("budgetAmount");
const budgetSpent = document.getElementById("budgetSpent");
const budgetRemaining = document.getElementById("budgetRemaining");
const budgetProgress = document.getElementById("budgetProgress");
const budgetBar = document.getElementById("budgetBar");
const budgetMessage = document.getElementById("budgetMessage");

const compareThisLabel = document.getElementById("compareThisLabel");
const compareLastLabel = document.getElementById("compareLastLabel");
const comparisonRows = document.getElementById("comparisonRows");
const comparisonEmpty = document.getElementById("comparisonEmpty");

const topCategoryEmpty = document.getElementById("topCategoryEmpty");
const topCategoryText = document.getElementById("topCategoryText");

const dailyAverageEmpty = document.getElementById("dailyAverageEmpty");
const dailyAverageText = document.getElementById("dailyAverageText");

const savingsRateEmpty = document.getElementById("savingsRateEmpty");
const savingsRateText = document.getElementById("savingsRateText");

const biggestExpenseEmpty = document.getElementById("biggestExpenseEmpty");
const biggestExpenseText = document.getElementById("biggestExpenseText");

const weeklySpendingEmpty = document.getElementById("weeklySpendingEmpty");
const weeklySpendingText = document.getElementById("weeklySpendingText");

const moneyFormat = new Intl.NumberFormat("en-PK", {
  style: "currency",
  currency: "PKR",
  maximumFractionDigits: 0
});

let entries = loadEntries();
let monthlyBudget = loadBudget();
let editingId = null;

function loadEntries() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
}

function saveEntries() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

function loadBudget() {
  try {
    const saved = Number(localStorage.getItem(BUDGET_KEY));
    return Number.isFinite(saved) && saved > 0 ? saved : null;
  } catch (error) {
    return null;
  }
}

function spentThisMonth() {
  const currentMonth = todayValue().slice(0, 7);
  return entries.reduce(function (total, entry) {
    if (entry.type === "expense" && entry.date.slice(0, 7) === currentMonth) {
      return total + entry.amount;
    }
    return total;
  }, 0);
}

function renderBudget() {
  const hasBudget = monthlyBudget !== null;
  budgetEmpty.hidden = hasBudget;
  budgetDetails.hidden = !hasBudget;
  clearBudgetButton.hidden = !hasBudget;
  if (document.activeElement !== budgetInput) {
    budgetInput.value = hasBudget ? monthlyBudget : "";
  }

  if (!hasBudget) {
    return;
  }

  const spent = spentThisMonth();
  const remaining = monthlyBudget - spent;
  const percent = (spent / monthlyBudget) * 100;

  budgetAmount.textContent = formatMoney(monthlyBudget);
  budgetSpent.textContent = formatMoney(spent);
  budgetRemaining.textContent = formatMoney(remaining);
  budgetRemaining.classList.toggle("over", remaining < 0);

  budgetBar.style.width = Math.min(percent, 100) + "%";
  budgetBar.classList.toggle("warning", percent > 80 && percent <= 100);
  budgetBar.classList.toggle("danger", percent > 100);
  budgetProgress.setAttribute("aria-valuenow", String(Math.round(Math.min(percent, 100))));

  if (percent > 100) {
    budgetMessage.textContent =
      "Over budget by " + formatMoney(spent - monthlyBudget) +
      " (" + Math.round(percent) + "% used).";
  } else if (percent > 80) {
    budgetMessage.textContent =
      Math.round(percent) + "% of the budget used. Careful, the limit is close.";
  } else {
    budgetMessage.textContent = Math.round(percent) + "% of the budget used.";
  }
}

function monthKey(offset) {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() + offset);
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0");
}

function monthLabel(key) {
  return new Date(key + "-01T00:00:00").toLocaleDateString("en-GB", {
    month: "short",
    year: "numeric"
  });
}

function monthTotals(key) {
  const totals = { income: 0, expense: 0, saving: 0 };
  entries.forEach(function (entry) {
    if (entry.date.slice(0, 7) === key) {
      totals[entry.type] += entry.amount;
    }
  });
  totals.saving = totals.income - totals.expense;
  return totals;
}

function changeText(current, previous) {
  const diff = current - previous;
  if (diff === 0) {
    return { text: "No change", direction: "flat" };
  }
  const arrow = diff > 0 ? "▲" : "▼";
  const sign = diff > 0 ? "+" : "-";
  let percent = "";
  if (previous !== 0) {
    percent = " (" + sign + Math.abs(Math.round((diff / Math.abs(previous)) * 100)) + "%)";
  }
  return {
    text: arrow + " " + sign + formatMoney(Math.abs(diff)) + percent,
    direction: diff > 0 ? "up" : "down"
  };
}

function renderComparison() {
  const thisKey = monthKey(0);
  const lastKey = monthKey(-1);
  const current = monthTotals(thisKey);
  const previous = monthTotals(lastKey);

  compareThisLabel.textContent = monthLabel(thisKey);
  compareLastLabel.textContent = monthLabel(lastKey);
  comparisonRows.innerHTML = "";

  const hasData =
    current.income || current.expense || previous.income || previous.expense;
  comparisonEmpty.hidden = Boolean(hasData);

  [
    { label: "Income", key: "income", upIsGood: true },
    { label: "Expense", key: "expense", upIsGood: false },
    { label: "Saving", key: "saving", upIsGood: true }
  ].forEach(function (row) {
    const change = changeText(current[row.key], previous[row.key]);
    const wrap = document.createElement("div");
    wrap.className = "comparison-row";

    const label = document.createElement("span");
    label.className = "comparison-label";
    label.textContent = row.label;

    const thisValue = document.createElement("strong");
    thisValue.textContent = formatMoney(current[row.key]);

    const lastValue = document.createElement("span");
    lastValue.className = "comparison-last";
    lastValue.textContent = formatMoney(previous[row.key]);

    const changeEl = document.createElement("span");
    const good =
      change.direction !== "flat" &&
      (change.direction === "up") === row.upIsGood;
    changeEl.className =
      "comparison-change " +
      (change.direction === "flat" ? "flat" : good ? "good" : "bad");
    changeEl.textContent = change.text;

    wrap.appendChild(label);
    wrap.appendChild(thisValue);
    wrap.appendChild(lastValue);
    wrap.appendChild(changeEl);
    comparisonRows.appendChild(wrap);
  });
}

function renderTopCategory() {
  const currentMonth = monthKey(0);
  const totals = {};
  let totalSpent = 0;

  entries.forEach(function (entry) {
    if (entry.type === "expense" && entry.date.slice(0, 7) === currentMonth) {
      totals[entry.category] = (totals[entry.category] || 0) + entry.amount;
      totalSpent += entry.amount;
    }
  });

  const rows = Object.keys(totals)
    .map(function (category) {
      return { category: category, amount: totals[category] };
    })
    .sort(function (a, b) {
      if (b.amount !== a.amount) {
        return b.amount - a.amount;
      }
      return a.category < b.category ? -1 : 1;
    });

  if (rows.length === 0 || totalSpent === 0) {
    topCategoryEmpty.hidden = false;
    topCategoryText.hidden = true;
    topCategoryText.textContent = "";
    return;
  }

  const top = rows[0];
  const share = Math.round((top.amount / totalSpent) * 100);
  topCategoryEmpty.hidden = true;
  topCategoryText.hidden = false;
  topCategoryText.textContent =
    top.category + " is your top category in " + monthLabel(currentMonth) +
    " at " + formatMoney(top.amount) +
    " (" + share + "% of this month's spending).";
}

// This month's expense total divided by the days elapsed so far,
// so the average updates as entries are added, edited or deleted.
function renderDailyAverage() {
  const spent = spentThisMonth();
  const daysElapsed = new Date().getDate();

  if (spent === 0) {
    dailyAverageEmpty.hidden = false;
    dailyAverageText.hidden = true;
    dailyAverageText.textContent = "";
    return;
  }

  dailyAverageEmpty.hidden = true;
  dailyAverageText.hidden = false;
  dailyAverageText.textContent =
    "Average daily spending in " + monthLabel(monthKey(0)) +
    " is about " + formatMoney(spent / daysElapsed) + " a day (" +
    formatMoney(spent) + " over " + daysElapsed +
    (daysElapsed === 1 ? " day" : " days") + " so far).";
}

// Share of this month's income kept after expenses. It can go
// negative when spending passes income, and that is shown plainly.
function renderSavingsRate() {
  const totals = monthTotals(monthKey(0));

  if (totals.income === 0) {
    savingsRateEmpty.hidden = false;
    savingsRateText.hidden = true;
    savingsRateText.textContent = "";
    return;
  }

  const rate = Math.round((totals.saving / totals.income) * 100);
  savingsRateEmpty.hidden = true;
  savingsRateText.hidden = false;
  savingsRateText.textContent =
    "You kept " + rate + "% of your income in " + monthLabel(monthKey(0)) +
    " (" + formatMoney(totals.saving) + " saved from " +
    formatMoney(totals.income) + " income).";
}

// Largest single expense entry in the current calendar month.
// On a tie, the most recent entry is shown.
function renderBiggestExpense() {
  const currentMonth = monthKey(0);
  let biggest = null;

  entries.forEach(function (entry) {
    if (entry.type !== "expense" || entry.date.slice(0, 7) !== currentMonth) {
      return;
    }
    if (
      biggest === null ||
      entry.amount > biggest.amount ||
      (entry.amount === biggest.amount && entry.date > biggest.date)
    ) {
      biggest = entry;
    }
  });

  if (biggest === null) {
    biggestExpenseEmpty.hidden = false;
    biggestExpenseText.hidden = true;
    biggestExpenseText.textContent = "";
    return;
  }

  biggestExpenseEmpty.hidden = true;
  biggestExpenseText.hidden = false;
  biggestExpenseText.textContent =
    biggest.title + " was your biggest single expense in " +
    monthLabel(currentMonth) + " at " + formatMoney(biggest.amount) +
    " on " + formatDate(biggest.date) + ".";
}

// Expense total for the last 7 days, today included, with the
// daily average over those 7 days.
function renderWeeklySpending() {
  const end = todayValue();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - 6);
  const start =
    startDate.getFullYear() + "-" +
    String(startDate.getMonth() + 1).padStart(2, "0") + "-" +
    String(startDate.getDate()).padStart(2, "0");

  let spent = 0;
  entries.forEach(function (entry) {
    if (entry.type === "expense" && entry.date >= start && entry.date <= end) {
      spent += entry.amount;
    }
  });

  if (spent === 0) {
    weeklySpendingEmpty.hidden = false;
    weeklySpendingText.hidden = true;
    weeklySpendingText.textContent = "";
    return;
  }

  weeklySpendingEmpty.hidden = true;
  weeklySpendingText.hidden = false;
  weeklySpendingText.textContent =
    "You spent " + formatMoney(spent) + " in the last 7 days, about " +
    formatMoney(spent / 7) + " a day.";
}

function formatMoney(amount) {
  return moneyFormat.format(amount);
}

function formatDate(dateValue) {
  const date = new Date(dateValue + "T00:00:00");
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
}

function todayValue() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return now.getFullYear() + "-" + month + "-" + day;
}

function showError(message) {
  formError.textContent = message;
  formError.hidden = false;
}

function hideError() {
  formError.textContent = "";
  formError.hidden = true;
}

function getVisibleEntries() {
  const searchText = searchInput.value.trim().toLowerCase();
  const selectedCategory = categoryFilter.value;
  const selectedMonth = monthFilter.value;

  return entries
    .filter(function (entry) {
      const searchMatches =
        !searchText || entry.title.toLowerCase().includes(searchText);
      const categoryMatches =
        selectedCategory === "all" || entry.category === selectedCategory;
      const monthMatches =
        !selectedMonth || entry.date.slice(0, 7) === selectedMonth;
      return searchMatches && categoryMatches && monthMatches;
    })
    .sort(function (a, b) {
      const sortMode = sortSelect ? sortSelect.value : "newest";
      if (sortMode === "highest") {
        return b.amount - a.amount;
      }
      if (sortMode === "lowest") {
        return a.amount - b.amount;
      }
      if (a.date === b.date) {
        return sortMode === "oldest"
          ? a.createdAt - b.createdAt
          : b.createdAt - a.createdAt;
      }
      if (sortMode === "oldest") {
        return a.date < b.date ? -1 : 1;
      }
      return a.date < b.date ? 1 : -1;
    });
}

function updateCategoryFilter() {
  const currentValue = categoryFilter.value;
  const categories = [];

  entries.forEach(function (entry) {
    if (!categories.includes(entry.category)) {
      categories.push(entry.category);
    }
  });
  categories.sort();

  categoryFilter.innerHTML = "";
  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = "All categories";
  categoryFilter.appendChild(allOption);

  categories.forEach(function (category) {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    categoryFilter.appendChild(option);
  });

  categoryFilter.value = categories.includes(currentValue) ? currentValue : "all";
}

function renderTotals(visibleEntries) {
  let income = 0;
  let expense = 0;

  visibleEntries.forEach(function (entry) {
    if (entry.type === "income") {
      income += entry.amount;
    } else {
      expense += entry.amount;
    }
  });

  incomeTotal.textContent = formatMoney(income);
  expenseTotal.textContent = formatMoney(expense);
  balanceTotal.textContent = formatMoney(income - expense);
}

function renderCategorySummary(visibleEntries) {
  const totals = {};

  visibleEntries.forEach(function (entry) {
    if (entry.type === "expense") {
      totals[entry.category] = (totals[entry.category] || 0) + entry.amount;
    }
  });

  const rows = Object.keys(totals)
    .map(function (category) {
      return { category: category, amount: totals[category] };
    })
    .sort(function (a, b) {
      return b.amount - a.amount;
    });

  categorySummary.innerHTML = "";

  if (rows.length === 0) {
    categoryEmpty.hidden = false;
    categoryEmpty.textContent =
      entries.length === 0
        ? "No expenses to summarise yet. Add an expense entry above."
        : "No expenses match these filters.";
    return;
  }

  categoryEmpty.hidden = true;
  const highest = rows[0].amount;

  rows.forEach(function (row) {
    const wrap = document.createElement("div");
    wrap.className = "category-row";

    const head = document.createElement("div");
    head.className = "category-row-head";

    const name = document.createElement("span");
    name.className = "category-name";
    name.textContent = row.category;

    const amount = document.createElement("span");
    amount.className = "category-amount";
    amount.textContent = formatMoney(row.amount);

    head.appendChild(name);
    head.appendChild(amount);

    const track = document.createElement("div");
    track.className = "category-track";

    const bar = document.createElement("div");
    bar.className = "category-bar";
    bar.style.width = Math.round((row.amount / highest) * 100) + "%";

    track.appendChild(bar);
    wrap.appendChild(head);
    wrap.appendChild(track);
    categorySummary.appendChild(wrap);
  });
}

function csvCell(value) {
  const text = String(value);
  if (/[",\n]/.test(text)) {
    return '"' + text.replace(/"/g, '""') + '"';
  }
  return text;
}

function showExportMessage(message) {
  exportMessage.textContent = message;
  exportMessage.hidden = false;
}

function exportCsv() {
  const visibleEntries = getVisibleEntries();

  if (visibleEntries.length === 0) {
    showExportMessage("Nothing to export. There are no entries in the current view.");
    return;
  }

  const lines = ["date,title,category,type,amount"];
  visibleEntries.forEach(function (entry) {
    lines.push(
      [entry.date, entry.title, entry.category, entry.type, entry.amount]
        .map(csvCell)
        .join(",")
    );
  });

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "expense-tracker-" + todayValue() + ".csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  showExportMessage(
    "Exported " + visibleEntries.length +
    (visibleEntries.length === 1 ? " entry" : " entries") + " to CSV."
  );
}

function renderEntries() {
  duplicateMessage.textContent = "";
  duplicateMessage.hidden = true;
  updateCategoryFilter();
  const visibleEntries = getVisibleEntries();
  renderTotals(visibleEntries);
  renderCategorySummary(visibleEntries);
  renderBudget();
  renderComparison();
  renderTopCategory();
  renderDailyAverage();
  renderSavingsRate();
  renderBiggestExpense();
  renderWeeklySpending();

  entryList.innerHTML = "";

  if (visibleEntries.length === 0) {
    emptyState.hidden = false;
    emptyState.textContent =
      entries.length === 0
        ? "No entries yet. Add your first income or expense above."
        : "No entries match these filters. Try another search, category or month.";
    return;
  }

  emptyState.hidden = true;

  visibleEntries.forEach(function (entry) {
    const item = document.createElement("li");
    item.className = "entry";

    const main = document.createElement("div");
    main.className = "entry-main";

    const title = document.createElement("div");
    title.className = "entry-title";
    title.textContent = entry.title;

    const meta = document.createElement("div");
    meta.className = "entry-meta";
    meta.textContent =
      entry.category + " · " + formatDate(entry.date) + " · " +
      (entry.type === "income" ? "Income" : "Expense");

    main.appendChild(title);
    main.appendChild(meta);

    const amount = document.createElement("span");
    amount.className = "entry-amount " + entry.type;
    amount.textContent =
      (entry.type === "income" ? "+" : "-") + formatMoney(entry.amount);

    const editButton = document.createElement("button");
    editButton.type = "button";
    editButton.className = "edit-button";
    editButton.textContent = "Edit";
    editButton.setAttribute("aria-label", "Edit " + entry.title);
    editButton.addEventListener("click", function () {
      startEdit(entry.id);
    });

    const duplicateButton = document.createElement("button");
    duplicateButton.type = "button";
    duplicateButton.className = "duplicate-button";
    duplicateButton.textContent = "Duplicate";
    duplicateButton.setAttribute("aria-label", "Duplicate " + entry.title);
    duplicateButton.addEventListener("click", function () {
      duplicateEntry(entry.id);
    });

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.className = "delete-button";
    deleteButton.textContent = "Delete";
    deleteButton.setAttribute("aria-label", "Delete " + entry.title);
    deleteButton.addEventListener("click", function () {
      deleteEntry(entry.id);
    });

    item.appendChild(main);
    item.appendChild(amount);
    item.appendChild(editButton);
    item.appendChild(duplicateButton);
    item.appendChild(deleteButton);
    entryList.appendChild(item);
  });
}

function resetForm() {
  editingId = null;
  form.reset();
  dateInput.value = todayValue();
  typeInput.value = "expense";
  formHeading.textContent = "Add entry";
  submitButton.textContent = "Add entry";
  cancelEditButton.hidden = true;
  hideError();
}

function startEdit(id) {
  const entry = entries.find(function (item) { return item.id === id; });
  if (!entry) return;
  editingId = id;
  titleInput.value = entry.title;
  amountInput.value = entry.amount;
  dateInput.value = entry.date;
  typeInput.value = entry.type;
  categoryInput.value = entry.category;
  formHeading.textContent = "Edit entry";
  submitButton.textContent = "Save changes";
  cancelEditButton.hidden = false;
  hideError();
  form.scrollIntoView({ behavior: "smooth", block: "start" });
  titleInput.focus();
}

function deleteEntry(id) {
  entries = entries.filter(function (entry) {
    return entry.id !== id;
  });
  if (editingId === id) resetForm();
  saveEntries();
  renderEntries();
}

// The copy gets today's date, so a regular amount like rent or salary
// can be added again in one click. Edit the copy if anything changed.
function duplicateEntry(id) {
  const entry = entries.find(function (item) { return item.id === id; });
  if (!entry) return;

  entries.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    title: entry.title,
    amount: entry.amount,
    date: todayValue(),
    type: entry.type,
    category: entry.category,
    createdAt: Date.now()
  });

  saveEntries();
  renderEntries();
  duplicateMessage.textContent =
    "Duplicated \"" + entry.title + "\" with today's date.";
  duplicateMessage.hidden = false;
}

cancelEditButton.addEventListener("click", function () {
  resetForm();
  titleInput.focus();
});

form.addEventListener("submit", function (event) {
  event.preventDefault();
  hideError();

  const title = titleInput.value.trim();
  const amount = Number(amountInput.value);
  const date = dateInput.value;
  const type = typeInput.value;
  const category = categoryInput.value;

  if (!title) {
    showError("Please enter a title for this entry.");
    titleInput.focus();
    return;
  }

  if (!amountInput.value || Number.isNaN(amount) || amount <= 0) {
    showError("Please enter an amount greater than zero.");
    amountInput.focus();
    return;
  }

  if (!date) {
    showError("Please choose a date for this entry.");
    dateInput.focus();
    return;
  }

  if (editingId) {
    const entry = entries.find(function (item) { return item.id === editingId; });
    if (entry) {
      entry.title = title;
      entry.amount = amount;
      entry.date = date;
      entry.type = type;
      entry.category = category;
    }
  } else {
    entries.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
      title: title,
      amount: amount,
      date: date,
      type: type,
      category: category,
      createdAt: Date.now()
    });
  }

  saveEntries();
  resetForm();
  renderEntries();
  titleInput.focus();
});

budgetForm.addEventListener("submit", function (event) {
  event.preventDefault();
  const amount = Number(budgetInput.value);

  if (!budgetInput.value || Number.isNaN(amount) || amount <= 0) {
    budgetError.textContent = "Please enter a budget greater than zero.";
    budgetError.hidden = false;
    budgetInput.focus();
    return;
  }

  budgetError.textContent = "";
  budgetError.hidden = true;
  monthlyBudget = amount;
  localStorage.setItem(BUDGET_KEY, String(amount));
  renderBudget();
});

clearBudgetButton.addEventListener("click", function () {
  monthlyBudget = null;
  localStorage.removeItem(BUDGET_KEY);
  budgetError.textContent = "";
  budgetError.hidden = true;
  renderBudget();
});

searchInput.addEventListener("input", renderEntries);
categoryFilter.addEventListener("change", renderEntries);
monthFilter.addEventListener("change", renderEntries);
sortSelect.addEventListener("change", renderEntries);

exportCsvButton.addEventListener("click", exportCsv);

clearFiltersButton.addEventListener("click", function () {
  searchInput.value = "";
  categoryFilter.value = "all";
  monthFilter.value = "";
  sortSelect.value = "newest";
  renderEntries();
});

dateInput.value = todayValue();
renderEntries();
