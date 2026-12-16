const $ = id => document.getElementById(id);

const STORAGE_KEY = "spendwise_transactions";

let transactions = [];
let editId = null;
let toastTimer;

// Load saved transactions

try {
    const saved = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || "[]"
    );

    if (Array.isArray(saved)) {
        transactions = saved.filter(t =>
            t &&
            typeof t.id === "string" &&
            typeof t.description === "string" &&
            Number.isFinite(t.amount) &&
            t.amount > 0 &&
            ["income", "expense"].includes(t.type) &&
            typeof t.category === "string" &&
            typeof t.date === "string"
        );
    }
} catch (error) {
    showToast("Saved data could not be loaded.");
}

// Currency formatting

function currency(amount) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR"
    }).format(amount);
}

// Today's date

function today() {
    const date = new Date();

    const year = date.getFullYear();

    const month = String(
        date.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        date.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

$("date").value = today();

// Save transactions

function saveTransactions(next) {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(next)
        );

        transactions = next;
        return true;

    } catch (error) {
        showToast("Unable to save. Check browser storage.");
        return false;
    }
}

// Notification

function showToast(message) {
    const toast = $("toast");

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}

// Update dashboard

function updateDashboard() {
    let income = 0;
    let expense = 0;

    transactions.forEach(transaction => {
        const paise = Math.round(
            transaction.amount * 100
        );

        if (transaction.type === "income") {
            income += paise;
        } else {
            expense += paise;
        }
    });

    $("totalIncome").textContent =
        currency(income / 100);

    $("totalExpense").textContent =
        currency(expense / 100);

    $("totalBalance").textContent =
        currency((income - expense) / 100);

    $("totalTransactions").textContent =
        transactions.length;

    $("totalBalance").style.color =
        income - expense < 0
            ? "#f87171"
            : "#34d399";
}

// Add or update transaction

$("transactionForm").addEventListener(
    "submit",
    function (event) {

        event.preventDefault();

        const description =
            $("description").value.trim();

        const amount =
            Number($("amount").value);

        const type = $("type").value;

        const category = $("category").value;

        const date = $("date").value;

        $("formError").textContent = "";

        if (!description || description.length > 80) {
            $("formError").textContent =
                "Enter a valid description.";
            $("description").focus();
            return;
        }

        if (!Number.isFinite(amount) ||
            amount < 0.01 ||
            amount > 100000000) {

            $("formError").textContent =
                "Enter a valid positive amount.";

            $("amount").focus();
            return;
        }

        if (!["income", "expense"].includes(type)) {
            $("formError").textContent =
                "Select a valid transaction type.";
            return;
        }

        if (!category) {
            $("formError").textContent =
                "Please select a category.";
            $("category").focus();
            return;
        }

        if (!date ||
            !Number.isFinite(Date.parse(date))) {

            $("formError").textContent =
                "Please select a valid date.";

            $("date").focus();
            return;
        }

        const transaction = {
            id: editId || (
                globalThis.crypto?.randomUUID?.() ||
                Date.now().toString() +
                Math.random().toString(36).slice(2)
            ),
            description,
            amount: Math.round(amount * 100) / 100,
            type,
            category,
            date
        };

        const next = editId
            ? transactions.map(item =>
                item.id === editId
                    ? transaction
                    : item
            )
            : [...transactions, transaction];

        if (!saveTransactions(next)) {
            return;
        }

        showToast(
            editId
                ? "Transaction updated successfully!"
                : "Transaction added successfully!"
        );

        resetForm();
        renderAll();
    }
);

// Reset form

function resetForm() {
    $("transactionForm").reset();

    $("date").value = today();

    $("formTitle").textContent =
        "Add Transaction";

    $("submitBtn").textContent =
        "+ Add Transaction";

    $("cancelEdit").hidden = true;

    $("formError").textContent = "";

    editId = null;
}

// Edit transaction

function editTransaction(id) {
    const item = transactions.find(
        transaction => transaction.id === id
    );

    if (!item) return;

    editId = id;

    $("description").value = item.description;
    $("amount").value = item.amount;
    $("type").value = item.type;
    $("category").value = item.category;
    $("date").value = item.date;

    $("formTitle").textContent =
        "Edit Transaction";

    $("submitBtn").textContent =
        "Save Changes";

    $("cancelEdit").hidden = false;

    $("formError").textContent = "";

    $("description").focus();

    $("transactionForm").scrollIntoView({
        block: "start"
    });
}

// Cancel editing

$("cancelEdit").addEventListener(
    "click",
    () => {
        resetForm();
        $("description").focus();
    }
);

// Delete transaction

function deleteTransaction(id) {
    const confirmed = confirm(
        "Delete this transaction?"
    );

    if (!confirmed) return;

    const next = transactions.filter(
        item => item.id !== id
    );

    if (!saveTransactions(next)) return;

    if (editId === id) {
        resetForm();
    }

    renderAll();

    $("searchInput").focus();

    showToast("Transaction deleted.");
}

// Create empty state

function emptyState(title, message) {
    const box = document.createElement("div");

    box.className = "empty-state";

    const heading = document.createElement("h3");
    heading.textContent = title;

    const text = document.createElement("p");
    text.textContent = message;

    box.append(heading, text);

    return box;
}

// Display transaction history

function renderTransactions() {
    const list = $("transactionList");

    const search =
        $("searchInput").value.toLowerCase().trim();

    const filter = $("filterType").value;

    const filtered = transactions.filter(item => {

        const matchesSearch =
            item.description.toLowerCase().includes(search) ||
            item.category.toLowerCase().includes(search);

        const matchesType =
            filter === "all" ||
            item.type === filter;

        return matchesSearch && matchesType;
    });

    filtered.sort(
        (a, b) => b.date.localeCompare(a.date)
    );

    list.replaceChildren();

    $("recordCount").textContent =
        `${filtered.length} records`;

    if (filtered.length === 0) {
        list.appendChild(
            emptyState(
                transactions.length === 0
                    ? "No transactions yet"
                    : "No matching transactions",

                transactions.length === 0
                    ? "Add your first transaction."
                    : "Try changing your search or filter."
            )
        );

        return;
    }

    filtered.forEach(item => {

        const row = document.createElement("div");
        row.className = "transaction-item";

        const info = document.createElement("div");
        info.className = "transaction-info";

        const title = document.createElement("h3");
        title.textContent = item.description;

        const details = document.createElement("p");
        details.textContent =
            `${item.category} • ${item.date}`;

        info.append(title, details);

        const amount = document.createElement("div");

        amount.className =
            "transaction-amount " +
            (item.type === "income"
                ? "income-text"
                : "expense-text");

        amount.textContent =
            (item.type === "income" ? "+" : "-") +
            currency(item.amount);

        const actions = document.createElement("div");
        actions.className = "actions";

        const edit = document.createElement("button");
        edit.className = "edit-btn";
        edit.type = "button";
        edit.textContent = "Edit";

        edit.setAttribute(
            "aria-label",
            `Edit ${item.description}`
        );

        edit.addEventListener("click", () =>
            editTransaction(item.id)
        );

        const remove = document.createElement("button");
        remove.className = "delete-btn";
        remove.type = "button";
        remove.textContent = "Delete";

        remove.setAttribute(
            "aria-label",
            `Delete ${item.description}`
        );

        remove.addEventListener("click", () =>
            deleteTransaction(item.id)
        );

        actions.append(edit, remove);

        row.append(info, amount, actions);

        list.appendChild(row);
    });
}

// Expense category analytics

function renderChart() {
    const chart = $("expenseChart");

    chart.replaceChildren();

    const expenses = transactions.filter(
        item => item.type === "expense"
    );

    if (expenses.length === 0) {
        chart.appendChild(
            emptyState(
                "No expenses yet",
                "Your spending breakdown will appear here."
            )
        );

        return;
    }

    const categories = new Map();

    let total = 0;

    expenses.forEach(item => {
        const paise = Math.round(item.amount * 100);

        categories.set(
            item.category,
            (categories.get(item.category) || 0) + paise
        );

        total += paise;
    });

    [...categories.entries()]
        .sort((a, b) => b[1] - a[1])
        .forEach(([category, amount]) => {

            const percentage =
                (amount / total) * 100;

            const item = document.createElement("div");
            item.className = "chart-item";

            const label = document.createElement("div");
            label.className = "chart-label";

            const name = document.createElement("span");
            name.textContent = category;

            const value = document.createElement("span");

            value.textContent =
                `${currency(amount / 100)} (${percentage.toFixed(1)}%)`;

            label.append(name, value);

            const track = document.createElement("div");
            track.className = "chart-track";

            const bar = document.createElement("div");
            bar.className = "chart-bar";

            bar.style.width = percentage + "%";

            track.setAttribute("aria-hidden", "true");

            track.appendChild(bar);

            item.append(label, track);

            chart.appendChild(item);
        });
}

// Search and filter

$("searchInput").addEventListener(
    "input",
    renderTransactions
);

$("filterType").addEventListener(
    "change",
    renderTransactions
);

// Safe CSV formatting

function csvCell(value) {
    let text = String(value);

    if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) {
        text = "'" + text;
    }

    return '"' + text.replace(/"/g, '""') + '"';
}

// Export CSV

$("exportBtn").addEventListener("click", () => {

    if (transactions.length === 0) {
        showToast("No transactions to export.");
        return;
    }

    const rows = [
        ["Description", "Amount (INR)", "Type",
         "Category", "Date"]
    ];

    transactions.forEach(item => {
        rows.push([
            item.description,
            item.amount.toFixed(2),
            item.type,
            item.category,
            item.date
        ]);
    });

    const csv = rows.map(row =>
        row.map(csvCell).join(",")
    ).join("\r\n");

    const blob = new Blob(
        ["\uFEFF", csv],
        { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = "spendwise-transactions.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => {
        URL.revokeObjectURL(url);
    }, 1000);

    showToast("CSV export started!");
});

// Render complete dashboard

function renderAll() {
    updateDashboard();
    renderTransactions();
    renderChart();
}

renderAll();
