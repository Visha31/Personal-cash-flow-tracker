document.addEventListener("DOMContentLoaded", function () {
    const storageKey = "expenseTrackerTransactions";
    let transactions = [];

    try {
        const saved = JSON.parse(localStorage.getItem(storageKey) || "[]");
        transactions = Array.isArray(saved) ? saved : [];
    } catch {
        transactions = [];
    }

    let editingId = null;
    let chart = null;

    const money = value => "₹" + Number(value).toLocaleString("en-IN", {
        maximumFractionDigits: 2
    });

    function today() {
        const d = new Date();
        return [
            d.getFullYear(),
            String(d.getMonth() + 1).padStart(2, "0"),
            String(d.getDate()).padStart(2, "0")
        ].join("-");
    }

    document.body.innerHTML = `
        <main id="tracker">
            <h1>Personal Cash Flow Tracker</h1>
            <a href="index.html">← Back to Home</a>

            <section class="summary">
                <div>Income <strong id="incomeTotal">₹0</strong></div>
                <div>Expenses <strong id="expenseTotal">₹0</strong></div>
                <div>Balance <strong id="balanceTotal">₹0</strong></div>
            </section>

            <section>
                <h2>Add Transaction</h2>
                <form id="transactionForm">
                    <input id="description" placeholder="Description" required>

                    <input id="amount" type="number" min="0.01"
                           step="0.01" placeholder="Amount" required>

                    <select id="type">
                        <option value="expense">Expense</option>
                        <option value="income">Income</option>
                    </select>

                    <select id="category">
                        <option>Food</option>
                        <option>Travel</option>
                        <option>Shopping</option>
                        <option>Bills</option>
                        <option>Health</option>
                        <option>Education</option>
                        <option>Other</option>
                    </select>

                    <input id="date" type="date" required>
                    <button type="submit" id="saveButton">Add Transaction</button>
                    <button type="button" id="cancelEdit" hidden>Cancel</button>
                </form>
            </section>

            <section>
                <h2>Monthly Expense Breakdown</h2>
                <input type="month" id="chartMonth">
                <canvas id="expenseChart" width="320" height="260"></canvas>
                <p id="chartEmpty"></p>
                <div id="chartLegend"></div>
            </section>

            <section>
                <h2>Transactions</h2>
                <div class="tableWrap">
                    <table>
                        <thead>
                            <tr>
                                <th>Description</th>
                                <th>Amount</th>
                                <th>Type</th>
                                <th>Category</th>
                                <th>Date</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody id="transactionList"></tbody>
                    </table>
                </div>
            </section>
        </main>
    `;

    const style = document.createElement("style");
    style.textContent = `
        body {
            margin: 0;
            background: #f1f5f9;
            color: #172033;
            font-family: Arial, sans-serif;
        }
        #tracker {
            max-width: 960px;
            margin: auto;
            padding: 20px;
        }
        #tracker * { box-sizing: border-box; }
        #tracker section {
            background: white;
            padding: 20px;
            margin: 18px 0;
            border-radius: 14px;
            box-shadow: 0 2px 12px #0001;
        }
        #tracker .summary {
            display: flex;
            flex-wrap: wrap;
            gap: 15px;
        }
        #tracker .summary div {
            flex: 1;
            min-width: 130px;
            padding: 14px;
            background: #e2e8f0;
            border-radius: 10px;
        }
        #tracker strong {
            display: block;
            margin-top: 8px;
            font-size: 24px;
        }
        #incomeTotal { color: #15803d; }
        #expenseTotal { color: #dc2626; }
        #transactionForm {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
        }
        #tracker input, #tracker select, #tracker button {
            padding: 10px;
            border: 1px solid #cbd5e1;
            border-radius: 7px;
            font: inherit;
        }
        #tracker button {
            background: #2563eb;
            color: white;
            cursor: pointer;
        }
        #tracker canvas {
            display: block;
            max-width: 100%;
            margin: 15px auto;
        }
        #chartLegend div { margin: 6px 0; }
        #chartLegend span {
            display: inline-block;
            width: 12px;
            height: 12px;
            margin-right: 8px;
            border-radius: 3px;
        }
        #tracker table {
            width: 100%;
            border-collapse: collapse;
        }
        #tracker th, #tracker td {
            padding: 10px;
            text-align: left;
            border-bottom: 1px solid #e2e8f0;
        }
        #tracker .tableWrap { overflow-x: auto; }
        #tracker .delete { background: #dc2626; }
    `;
    document.head.appendChild(style);

    const get = id => document.getElementById(id);
    const form = get("transactionForm");

    get("date").value = today();
    get("chartMonth").value = today().slice(0, 7);

    function save() {
        try {
            localStorage.setItem(storageKey, JSON.stringify(transactions));
        } catch {
            alert("Browser storage is unavailable. Changes may not be saved.");
        }
        updateDashboard();
    }

    function updateExpenseChart() {
        const totals = new Map();
        const month = get("chartMonth").value;

        transactions.forEach(item => {
            if (item.type === "expense" &&
                String(item.date).slice(0, 7) === month) {
                const category = item.category || "Other";
                totals.set(category,
                    (totals.get(category) || 0) + Number(item.amount));
            }
        });

        const canvas = get("expenseChart");
        const ctx = canvas.getContext("2d");
        const legend = get("chartLegend");
        const colors = [
            "#4169e1", "#ff6384", "#36a2eb", "#ffce56",
            "#9966ff", "#4bc0c0", "#ff9f40", "#8bc34a"
        ];

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        legend.replaceChildren();

        const total = [...totals.values()].reduce((a, b) => a + b, 0);

        get("chartEmpty").textContent = total > 0
            ? "" : "No expenses for this month.";

        if (total <= 0) return;

        let angle = -Math.PI / 2;
        let index = 0;

        totals.forEach((value, category) => {
            if (value <= 0) return;

            const color = colors[index++ % colors.length];
            const end = angle + (value / total) * Math.PI * 2;

            ctx.beginPath();
            ctx.moveTo(160, 130);
            ctx.arc(160, 130, 115, angle, end);
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();
            angle = end;

            const row = document.createElement("div");
            const swatch = document.createElement("span");
            swatch.style.background = color;
            row.append(swatch, document.createTextNode(
                category + " — " + money(value)
            ));
            legend.appendChild(row);
        });
    }

    function resetForm() {
        editingId = null;
        form.reset();
        get("date").value = today();
        get("saveButton").textContent = "Add Transaction";
        get("cancelEdit").hidden = true;
    }

    function updateDashboard() {
        let income = 0;
        let expense = 0;

        transactions.forEach(item => {
            if (item.type === "income") income += Number(item.amount);
            if (item.type === "expense") expense += Number(item.amount);
        });

        get("incomeTotal").textContent = money(income);
        get("expenseTotal").textContent = money(expense);
        get("balanceTotal").textContent = money(income - expense);

        const list = get("transactionList");
        list.replaceChildren();

        transactions.forEach(item => {
            const row = document.createElement("tr");

            [
                item.description,
                money(item.amount),
                item.type,
                item.category,
                item.date
            ].forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });

            const actions = document.createElement("td");
            const edit = document.createElement("button");
            const remove = document.createElement("button");

            edit.textContent = "Edit";
            remove.textContent = "Delete";
            remove.className = "delete";

            edit.onclick = () => {
                editingId = item.id;
                get("description").value = item.description;
                get("amount").value = item.amount;
                get("type").value = item.type;
                get("category").value = item.category;
                get("date").value = item.date;
                get("saveButton").textContent = "Save Changes";
                get("cancelEdit").hidden = false;
                form.scrollIntoView({ behavior: "smooth" });
            };

            remove.onclick = () => {
                if (!confirm("Delete this transaction?")) return;
                transactions = transactions.filter(t => t.id !== item.id);
                if (editingId === item.id) resetForm();
                save();
            };

            actions.append(edit, remove);
            row.appendChild(actions);
            list.appendChild(row);
        });

        updateExpenseChart();
    }

    form.addEventListener("submit", event => {
        event.preventDefault();

        const amount = Number(get("amount").value);
        const description = get("description").value.trim();

        if (!description || !Number.isFinite(amount) || amount <= 0) {
            alert("Enter a description and a valid positive amount.");
            return;
        }

        const item = {
            id: editingId ?? (Date.now() + "-" + Math.random()),
            description,
            amount,
            type: get("type").value,
            category: get("category").value,
            date: get("date").value
        };

        if (editingId !== null) {
            transactions = transactions.map(t =>
                t.id === editingId ? item : t
            );
        } else {
            transactions.unshift(item);
        }

        if (item.type === "expense") {
            get("chartMonth").value = item.date.slice(0, 7);
        }

        resetForm();
        save();
    });

    get("cancelEdit").onclick = resetForm;
    get("chartMonth").addEventListener("change", updateExpenseChart);

    updateDashboard();
    // Monthly Budget
const budgetSection = document.createElement("section");

budgetSection.innerHTML = `
    <h2>Monthly Budget</h2>

    <input id="budgetInput" type="number"
           min="1" placeholder="Enter budget">

    <button id="setBudget">Set Budget</button>

    <p id="budgetStatus"></p>

    <progress id="budgetProgress" max="100" value="0"
              style="width:100%; height:22px"></progress>
`;

get("chartMonth").closest("section").before(budgetSection);

let budgets = {};

try {
    budgets = JSON.parse(localStorage.getItem("monthlyBudgets") || "{}") || {};
} catch {
    budgets = {};
}

function updateBudget() {
    const month = get("chartMonth").value;
    const budget = Number(budgets[month] || 0);

    const spent = transactions
        .filter(t => t.type === "expense" &&
            String(t.date).slice(0, 7) === month)
        .reduce((sum, t) => sum + Number(t.amount), 0);

    get("budgetInput").value = budget || "";

    if (!budget) {
        get("budgetStatus").textContent = "Set a budget for this month.";
        get("budgetProgress").value = 0;
        return;
    }

    const remaining = budget - spent;
    const percent = spent / budget * 100;

    get("budgetProgress").value = Math.min(percent, 100);

    get("budgetStatus").textContent = remaining < 0
        ? "⚠️ Over budget by " + money(-remaining)
        : "Remaining budget: " + money(remaining)
          + " (" + percent.toFixed(1) + "% spent)";

    get("budgetStatus").style.color =
        remaining < 0 ? "red" : "green";
}

get("setBudget").onclick = () => {
    const amount = Number(get("budgetInput").value);

    if (!Number.isFinite(amount) || amount <= 0) {
        alert("Enter a valid budget.");
        return;
    }

    budgets[get("chartMonth").value] = amount;

    try {
        localStorage.setItem("monthlyBudgets", JSON.stringify(budgets));
    } catch {
        alert("Budget could not be saved in browser storage.");
    }

    updateBudget();
};

const previousDashboardUpdate = updateDashboard;

updateDashboard = function () {
    previousDashboardUpdate();
    updateBudget();
};

get("chartMonth").addEventListener("change", updateBudget);

updateBudget();
// Download Transactions as CSV
const exportSection = document.createElement("section");

exportSection.innerHTML = `
    <h2>Download Report</h2>
    <button type="button" id="downloadCSV">
        📥 Download CSV
    </button>
`;

get("transactionList").closest("section").after(exportSection);

get("downloadCSV").onclick = function () {
    if (transactions.length === 0) {
        alert("No transactions to download.");
        return;
    }

    function csvCell(value) {
        let text = String(value ?? "");

        // Prevent text from being interpreted as an Excel formula.
        if (/^[\s]*[=+\-@]/.test(text)) {
            text = "'" + text;
        }

        return '"' + text.replace(/"/g, '""') + '"';
    }

    const rows = [
        ["Description", "Amount", "Type", "Category", "Date"]
    ];

    transactions.forEach(item => {
        rows.push([
            item.description,
            item.amount,
            item.type,
            item.category,
            item.date
        ]);
    });

    const csv = rows
        .map(row => row.map(csvCell).join(","))
        .join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "Expense_Tracker_Report.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
};
// Monthly Spending Report
const reportSection = document.createElement("section");

reportSection.innerHTML = `
    <h2>Monthly Spending Report</h2>
    <div id="monthlyReport"></div>
`;

get("chartMonth").closest("section").after(reportSection);

function updateMonthlyReport() {
    const month = get("chartMonth").value;

    const monthly = transactions.filter(t =>
        String(t.date).slice(0, 7) === month
    );

    let income = 0;
    let expenses = 0;
    const categories = new Map();

    monthly.forEach(t => {
        const amount = Number(t.amount);

        if (t.type === "income") income += amount;

        if (t.type === "expense") {
            expenses += amount;

            categories.set(
                t.category,
                (categories.get(t.category) || 0) + amount
            );
        }
    });

    const highest = [...categories.entries()]
        .sort((a, b) => b[1] - a[1])[0];

    const lines = [
        "Total Income: " + money(income),
        "Total Expenses: " + money(expenses),
        "Net Savings: " + money(income - expenses),
        "Transactions: " + monthly.length,
        "Highest Spending Category: " +
            (highest
                ? highest[0] + " — " + money(highest[1])
                : "No expenses")
    ];

    const report = get("monthlyReport");
    report.replaceChildren();

    lines.forEach(line => {
        const p = document.createElement("p");
        p.textContent = line;
        report.appendChild(p);
    });
}

const previousReportDashboardUpdate = updateDashboard;

updateDashboard = function () {
    previousReportDashboardUpdate();
    updateMonthlyReport();
};

get("chartMonth").addEventListener(
    "change",
    updateMonthlyReport
);

updateMonthlyReport();
// Monthly Savings Goal
const savingsSection = document.createElement("section");

savingsSection.innerHTML = `
    <h2>Monthly Savings Goal</h2>

    <input id="savingsGoalInput" type="number"
           min="1" placeholder="Enter savings target">

    <button type="button" id="saveSavingsGoal">
        Set Savings Goal
    </button>

    <p id="savingsGoalStatus"></p>

    <progress id="savingsGoalProgress" max="100" value="0"
              style="width:100%; height:22px"></progress>
`;

get("chartMonth").closest("section").after(savingsSection);

let savingsGoals = {};

try {
    savingsGoals = JSON.parse(
        localStorage.getItem("monthlySavingsGoals") || "{}"
    ) || {};
} catch {
    savingsGoals = {};
}

function updateSavingsGoal() {
    const month = get("chartMonth").value;
    const goal = Number(savingsGoals[month] || 0);

    let income = 0;
    let expenses = 0;

    transactions.forEach(t => {
        if (String(t.date).slice(0, 7) !== month) return;

        if (t.type === "income") income += Number(t.amount);
        if (t.type === "expense") expenses += Number(t.amount);
    });

    const savings = income - expenses;

    get("savingsGoalInput").value = goal || "";

    if (!goal) {
        get("savingsGoalStatus").textContent =
            "Set a savings target for this month.";
        get("savingsGoalProgress").value = 0;
        return;
    }

    const percent = Math.max(0, savings / goal * 100);
    const remaining = Math.max(0, goal - savings);

    get("savingsGoalProgress").value = Math.min(percent, 100);

    get("savingsGoalStatus").textContent =
        "Net savings: " + money(savings) +
        " | Goal: " + money(goal) +
        " | " + percent.toFixed(1) + "% achieved" +
        (remaining === 0
            ? " 🎉 Goal reached!"
            : " | Still needed: " + money(remaining));

    get("savingsGoalStatus").style.color =
        remaining === 0 ? "green" : "";
}

get("saveSavingsGoal").onclick = () => {
    const amount = Number(get("savingsGoalInput").value);
    const month = get("chartMonth").value;

    if (!month || !Number.isFinite(amount) || amount <= 0) {
        alert("Enter a valid savings target.");
        return;
    }

    savingsGoals[month] = amount;

    try {
        localStorage.setItem(
            "monthlySavingsGoals",
            JSON.stringify(savingsGoals)
        );
    } catch {
        alert("Savings goal could not be saved permanently.");
    }

    updateSavingsGoal();
};

const previousSavingsDashboardUpdate = updateDashboard;

updateDashboard = function () {
    previousSavingsDashboardUpdate();
    updateSavingsGoal();
};

get("chartMonth").addEventListener("change", updateSavingsGoal);

updateSavingsGoal();
// Search and Filter Transactions
const filterSection = document.createElement("section");

filterSection.innerHTML = `
    <h2>Search & Filter</h2>

    <input id="searchTransactions" type="search"
           placeholder="Search description or category">

    <select id="filterType">
        <option value="all">All Transactions</option>
        <option value="income">Income</option>
        <option value="expense">Expense</option>
    </select>

    <input id="filterMonth" type="month">

    <button id="clearFilters" type="button">
        Clear Filters
    </button>

    <p id="filterCount"></p>
`;

const transactionBody = get("transactionList");

transactionBody.closest("section").before(filterSection);

function filterTransactionRows() {
    const search = get("searchTransactions")
        .value.trim().toLowerCase();

    const type = get("filterType").value;
    const month = get("filterMonth").value;

    let visible = 0;

    Array.from(transactionBody.rows).forEach(row => {
        const cells = row.cells;

        const description = cells[0].textContent;
        const category = cells[3].textContent;
        const rowType = cells[2].textContent.toLowerCase();
        const date = cells[4].textContent.trim();

        const matchesSearch = (
            description + " " + category
        ).toLowerCase().includes(search);

        const matchesType =
            type === "all" || rowType === type;

        const matchesMonth =
            !month || date.startsWith(month);

        const matches =
            matchesSearch && matchesType && matchesMonth;

        row.style.display = matches ? "" : "none";

        if (matches) visible++;
    });

    get("filterCount").textContent =
        "Showing " + visible + " transactions";
}

get("searchTransactions")
    .addEventListener("input", filterTransactionRows);

get("filterType")
    .addEventListener("change", filterTransactionRows);

get("filterMonth")
    .addEventListener("change", filterTransactionRows);

get("clearFilters").onclick = () => {
    get("searchTransactions").value = "";
    get("filterType").value = "all";
    get("filterMonth").value = "";

    filterTransactionRows();
};

// Reapply filters when transactions change.
const transactionObserver = new MutationObserver(
    filterTransactionRows
);

transactionObserver.observe(transactionBody, {
    childList: true
});

filterTransactionRows();
// Dark Mode
const themeButton = document.createElement("button");
themeButton.type = "button";
themeButton.id = "themeToggle";

get("tracker").prepend(themeButton);

const darkStyle = document.createElement("style");

darkStyle.textContent = `
    #themeToggle {
        padding: 10px 18px;
        cursor: pointer;
        border-radius: 8px;
    }

    body.dark-mode {
        background: #0f172a;
        color: #e2e8f0;
        color-scheme: dark;
    }

    body.dark-mode #tracker {
        color: #e2e8f0;
    }

    body.dark-mode #tracker section {
        background: #1e293b;
        color: #e2e8f0;
    }

    body.dark-mode #tracker .summary div {
        background: #334155;
        color: #e2e8f0;
    }

    body.dark-mode #tracker input,
    body.dark-mode #tracker select {
        background: #334155;
        color: #f1f5f9;
        border-color: #64748b;
    }

    body.dark-mode #tracker th,
    body.dark-mode #tracker td {
        color: #e2e8f0;
        border-color: #475569;
    }

    body.dark-mode #incomeTotal {
        color: #4ade80;
    }

    body.dark-mode #expenseTotal {
        color: #f87171;
    }

    body.dark-mode #tracker #themeToggle {
        background: #facc15;
        color: #172033;
    }
`;

document.head.appendChild(darkStyle);

function applyTheme(isDark) {
    document.body.classList.toggle("dark-mode", isDark);

    themeButton.textContent = isDark
        ? "☀️ Light Mode"
        : "🌙 Dark Mode";

    themeButton.setAttribute("aria-pressed", String(isDark));
}

let savedTheme = "light";

try {
    savedTheme = localStorage.getItem("expenseTrackerTheme")
        || "light";
} catch {
    // Use light mode if browser storage is unavailable.
}

applyTheme(savedTheme === "dark");

themeButton.onclick = () => {
    const isDark = !document.body.classList.contains("dark-mode");

    applyTheme(isDark);

    try {
        localStorage.setItem(
            "expenseTrackerTheme",
            isDark ? "dark" : "light"
        );
    } catch {
        // The theme still works for this visit.
    }
};
// Monthly Expense Comparison
const comparisonSection = document.createElement("section");

comparisonSection.innerHTML = `
    <h2>Monthly Expense Comparison</h2>
    <div id="expenseComparison"></div>
`;

get("chartMonth").closest("section").after(comparisonSection);

function updateExpenseComparison() {
    const month = get("chartMonth").value;
    const output = get("expenseComparison");

    if (!month) {
        output.textContent = "Select a month in the pie chart.";
        return;
    }

    const [year, monthNumber] = month.split("-").map(Number);

    const previousDate = new Date(year, monthNumber - 2, 1);

    const previousMonth =
        previousDate.getFullYear() + "-" +
        String(previousDate.getMonth() + 1).padStart(2, "0");

    function getMonthlyExpenses(selectedMonth) {
        return transactions
            .filter(t =>
                t.type === "expense" &&
                String(t.date).slice(0, 7) === selectedMonth
            )
            .reduce((sum, t) => sum + Number(t.amount), 0);
    }

    const current = getMonthlyExpenses(month);
    const previous = getMonthlyExpenses(previousMonth);
    const difference = current - previous;

    output.replaceChildren();

    const lines = [
        "Selected month (" + month + "): " + money(current),
        "Previous month (" + previousMonth + "): " + money(previous)
    ];

    if (previous === 0) {
        lines.push("No previous-month spending to compare.");
    } else if (difference === 0) {
        lines.push("Spending is unchanged.");
    } else {
        const percent = Math.abs(difference / previous * 100);

        lines.push(
            (difference > 0 ? "🔴 Spending increased by " :
                              "🟢 Spending decreased by ") +
            money(Math.abs(difference)) +
            " (" + percent.toFixed(1) + "%)"
        );
    }

    lines.forEach(line => {
        const p = document.createElement("p");
        p.textContent = line;
        output.appendChild(p);
    });
}

const previousComparisonUpdate = updateDashboard;

updateDashboard = function () {
    previousComparisonUpdate();
    updateExpenseComparison();
};

get("chartMonth").addEventListener(
    "change",
    updateExpenseComparison
);

updateExpenseComparison();
// Category Budgets
const categoryBudgetSection = document.createElement("section");

categoryBudgetSection.innerHTML = `
    <h2>Category Budgets</h2>

    <select id="budgetCategory"></select>

    <input id="categoryBudgetAmount" type="number"
           min="1" placeholder="Enter category budget">

    <button type="button" id="saveCategoryBudget">
        Set Category Budget
    </button>

    <div id="categoryBudgetResults"></div>
`;

get("chartMonth").closest("section").after(categoryBudgetSection);

const categorySelect = get("budgetCategory");

Array.from(get("category").options).forEach(option => {
    const newOption = document.createElement("option");
    newOption.value = option.value;
    newOption.textContent = option.textContent;
    categorySelect.appendChild(newOption);
});

let categoryBudgets = {};

try {
    categoryBudgets = JSON.parse(
        localStorage.getItem("categoryBudgets") || "{}"
    ) || {};
} catch {
    categoryBudgets = {};
}

function loadCategoryBudget() {
    const month = get("chartMonth").value;
    const category = categorySelect.value;

    get("categoryBudgetAmount").value =
        categoryBudgets[month]?.[category] || "";
}

function updateCategoryBudgets() {
    const month = get("chartMonth").value;
    const results = get("categoryBudgetResults");

    results.replaceChildren();

    const limits = categoryBudgets[month] || {};

    if (Object.keys(limits).length === 0) {
        results.textContent = "No category budgets set for this month.";
        return;
    }

    Object.entries(limits).forEach(([category, limit]) => {
        const spent = transactions
            .filter(t =>
                t.type === "expense" &&
                t.category === category &&
                String(t.date).slice(0, 7) === month
            )
            .reduce((sum, t) => sum + Number(t.amount), 0);

        const remaining = Number(limit) - spent;
        const percent = spent / Number(limit) * 100;

        const card = document.createElement("div");
        card.style.margin = "16px 0";

        const text = document.createElement("p");

        text.textContent =
            category + " | Spent: " + money(spent) +
            " / " + money(limit) +
            (remaining < 0
                ? " | Over budget by " + money(-remaining)
                : " | Remaining: " + money(remaining));

        text.style.color = remaining < 0 ? "red" : "";

        const progress = document.createElement("progress");
        progress.max = 100;
        progress.value = Math.min(percent, 100);
        progress.style.width = "100%";

        card.append(text, progress);
        results.appendChild(card);
    });
}

get("saveCategoryBudget").onclick = () => {
    const month = get("chartMonth").value;
    const category = categorySelect.value;
    const amount = Number(get("categoryBudgetAmount").value);

    if (!month || !Number.isFinite(amount) || amount <= 0) {
        alert("Select a month and enter a valid budget.");
        return;
    }

    categoryBudgets[month] ||= {};
    categoryBudgets[month][category] = amount;

    try {
        localStorage.setItem(
            "categoryBudgets",
            JSON.stringify(categoryBudgets)
        );
    } catch {
        alert("Category budgets could not be saved permanently.");
    }

    updateCategoryBudgets();
};

categorySelect.addEventListener("change", loadCategoryBudget);

get("chartMonth").addEventListener("change", () => {
    loadCategoryBudget();
    updateCategoryBudgets();
});

const previousCategoryDashboardUpdate = updateDashboard;

updateDashboard = function () {
    previousCategoryDashboardUpdate();
    updateCategoryBudgets();
};

loadCategoryBudget();
updateCategoryBudgets();
// Monthly Income vs Expense Bar Chart
const barSection = document.createElement("section");

barSection.innerHTML = `
    <h2>Income vs Expense</h2>
    <p>Last 6 months</p>
    <p>
        <span style="color:#16a34a">■ Income</span>
        &nbsp;
        <span style="color:#dc2626">■ Expense</span>
    </p>
    <div id="monthlyBarChart"></div>
`;

get("chartMonth").closest("section").after(barSection);

function updateMonthlyBarChart() {
    const container = get("monthlyBarChart");
    const selected = get("chartMonth").value;

    container.replaceChildren();

    if (!selected) {
        container.textContent = "Select a month first.";
        return;
    }

    const [year, month] = selected.split("-").map(Number);
    const months = [];

    for (let i = 5; i >= 0; i--) {
        const d = new Date(year, month - 1 - i, 1);

        const key =
            d.getFullYear() + "-" +
            String(d.getMonth() + 1).padStart(2, "0");

        let income = 0;
        let expense = 0;

        transactions.forEach(t => {
            if (String(t.date).slice(0, 7) !== key) return;

            if (t.type === "income") {
                income += Number(t.amount);
            }

            if (t.type === "expense") {
                expense += Number(t.amount);
            }
        });

        months.push({
            label: d.toLocaleDateString("en-IN", {
                month: "short",
                year: "numeric"
            }),
            income,
            expense
        });
    }

    const maximum = Math.max(
        1,
        ...months.flatMap(m => [m.income, m.expense])
    );

    months.forEach(m => {
        const row = document.createElement("div");
        row.style.margin = "20px 0";

        const title = document.createElement("strong");
        title.textContent = m.label;
        row.appendChild(title);

        [
            { label: "Income", value: m.income, color: "#16a34a" },
            { label: "Expense", value: m.expense, color: "#dc2626" }
        ].forEach(item => {
            const text = document.createElement("p");
            text.textContent = item.label + ": " + money(item.value);
            text.style.margin = "6px 0";

            const track = document.createElement("div");
            track.style.cssText =
                "height:18px;background:#94a3b844;border-radius:6px;";

            const bar = document.createElement("div");
            bar.style.height = "100%";
            bar.style.borderRadius = "6px";
            bar.style.background = item.color;
            bar.style.width =
                (item.value / maximum * 100) + "%";

            track.appendChild(bar);
            row.append(text, track);
        });

        container.appendChild(row);
    });
}

const previousBarDashboardUpdate = updateDashboard;

updateDashboard = function () {
    previousBarDashboardUpdate();
    updateMonthlyBarChart();
};

get("chartMonth").addEventListener(
    "change",
    updateMonthlyBarChart
);

updateMonthlyBarChart();
// Monthly PDF Report
const pdfSection = document.createElement("section");

pdfSection.innerHTML = `
    <h2>Monthly PDF Report</h2>
    <p>Save the selected month's report as a PDF.</p>
    <button type="button" id="printMonthlyPDF">
        📄 Save PDF Report
    </button>
`;

get("chartMonth").closest("section").after(pdfSection);

const pdfPrintStyle = document.createElement("style");

pdfPrintStyle.textContent = `
    #monthlyPrintReport {
        display: none;
    }

    @media print {
        body {
            background: white !important;
            color: black !important;
            margin: 15mm !important;
        }

        body > *:not(#monthlyPrintReport) {
            display: none !important;
        }

        #monthlyPrintReport {
            display: block !important;
            color: black !important;
            font-family: Arial, sans-serif;
        }

        #monthlyPrintReport table {
            width: 100%;
            border-collapse: collapse;
        }

        #monthlyPrintReport th,
        #monthlyPrintReport td {
            border: 1px solid #999;
            padding: 8px;
            text-align: left;
            color: black !important;
        }

        #monthlyPrintReport tr {
            break-inside: avoid;
        }
    }
`;

document.head.appendChild(pdfPrintStyle);

get("printMonthlyPDF").onclick = () => {
    const month = get("chartMonth").value;

    if (!month) {
        alert("Select a month first.");
        return;
    }

    const monthly = transactions.filter(t =>
        String(t.date).slice(0, 7) === month
    );

    if (!monthly.length) {
        alert("No transactions for this month.");
        return;
    }

    let income = 0;
    let expenses = 0;

    monthly.forEach(t => {
        if (t.type === "income") income += Number(t.amount);
        if (t.type === "expense") expenses += Number(t.amount);
    });

    document.getElementById("monthlyPrintReport")?.remove();

    const report = document.createElement("div");
    report.id = "monthlyPrintReport";

    report.innerHTML = `
        <h1>Personal Expense Tracker</h1>
        <h2>Monthly Report — ${month}</h2>
        <p>Income: ${money(income)}</p>
        <p>Expenses: ${money(expenses)}</p>
        <p>Net Savings: ${money(income - expenses)}</p>
        <h3>Transactions</h3>
        <table>
            <thead>
                <tr>
                    <th>Description</th>
                    <th>Amount</th>
                    <th>Type</th>
                    <th>Category</th>
                    <th>Date</th>
                </tr>
            </thead>
            <tbody></tbody>
        </table>
    `;

    const tbody = report.querySelector("tbody");

    monthly.forEach(t => {
        const row = document.createElement("tr");

        [
            t.description,
            money(t.amount),
            t.type,
            t.category,
            t.date
        ].forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        tbody.appendChild(row);
    });

    document.body.appendChild(report);
    window.print();
    report.remove();
};

// Quick Navigation Menu
const quickNav = document.createElement("nav");

quickNav.id = "quickNavigation";
quickNav.setAttribute("aria-label", "Dashboard navigation");

quickNav.innerHTML = `
    <h2>Quick Navigation</h2>
    <div id="navigationLinks"></div>
`;

get("tracker").prepend(quickNav);

const navLinks = get("navigationLinks");

Array.from(get("tracker").querySelectorAll("section"))
    .forEach((section, index) => {
        const heading = section.querySelector("h2");
        if (!heading) return;

        if (!section.id) {
            section.id = "dashboard-section-" + index;
        }

        const link = document.createElement("a");
        link.href = "#" + section.id;
        link.textContent = heading.textContent;

        link.addEventListener("click", event => {
            event.preventDefault();

            section.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        });

        navLinks.appendChild(link);
    });

const navStyle = document.createElement("style");

navStyle.textContent = `
    #quickNavigation {
        padding: 16px;
        margin: 18px 0;
        border-radius: 12px;
        background: #64748b22;
    }

    #navigationLinks {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        margin-top: 12px;
    }

    #navigationLinks a {
        background: #2563eb;
        color: white;
        padding: 10px 14px;
        border-radius: 8px;
        text-decoration: none;
        font-size: 14px;
    }

    #navigationLinks a:hover {
        background: #1d4ed8;
    }
`;

document.head.appendChild(navStyle);
// Backup and Restore
const backupCard = document.createElement("section");

backupCard.innerHTML = `
    <h2>Backup & Restore</h2>
    <button type="button" id="backupData">Download Backup</button>
    <p>Choose a backup file to restore</p>
    <input type="file" id="restoreFile" accept=".json">
    <button type="button" id="restoreData">Restore Backup</button>
`;

get("transactionList").closest("section").after(backupCard);

const backupKeys = [
    "expenseTrackerTransactions",
    "monthlyBudgets",
    "monthlySavingsGoals",
    "categoryBudgets",
    "expenseTrackerTheme"
];

get("backupData").onclick = () => {
    try {
        const data = {};

        backupKeys.forEach(key => {
            const value = localStorage.getItem(key);
            if (value !== null) data[key] = value;
        });

        const blob = new Blob(
            [JSON.stringify({ version: 1, data }, null, 2)],
            { type: "application/json" }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = "Expense_Tracker_Backup.json";
        link.click();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
        alert("Could not create backup.");
    }
};

get("restoreData").onclick = async () => {
    const file = get("restoreFile").files[0];

    if (!file) {
        alert("Choose a backup file first.");
        return;
    }

    try {
        const backup = JSON.parse(await file.text());

        if (backup.version !== 1 ||
            !backup.data ||
            typeof backup.data !== "object") {
            throw new Error("Invalid backup");
        }

        const entries = backupKeys
            .filter(key => typeof backup.data[key] === "string")
            .map(key => [key, backup.data[key]]);

        const transactionData = JSON.parse(
            backup.data.expenseTrackerTransactions || "null"
        );

        if (!Array.isArray(transactionData) ||
            !transactionData.every(t =>
                t && typeof t.description === "string" &&
                ["income", "expense"].includes(t.type) &&
                Number.isFinite(Number(t.amount)) &&
                Number(t.amount) > 0 &&
                /^\d{4}-\d{2}-\d{2}$/.test(t.date)
            )) {
            throw new Error("Invalid transactions");
        }

        if (!confirm(
            "Restore will replace the saved settings in this backup. Continue?"
        )) return;

        const previous = entries.map(([key]) => [
            key, localStorage.getItem(key)
        ]);

        try {
            entries.forEach(([key, value]) => {
                localStorage.setItem(key, value);
            });
        } catch (error) {
            previous.forEach(([key, value]) => {
                if (value === null) localStorage.removeItem(key);
                else localStorage.setItem(key, value);
            });
            throw error;
        }

        alert("Backup restored.");
        location.reload();
    } catch {
        alert("Could not restore. Choose a valid tracker backup file.");
    }
};
});