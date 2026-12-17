
/**
 * ============================================================
 * UNCUT GEMS
 * Employee Rewards & Management Platform
 * ============================================================
 *
 * Architected & Engineered by Emrys
 *
 * Full-Stack Development
 * UI/UX Design
 * Database Architecture
 *
 * @author  Emrys K
 * @project UNCUT GEMS
 * @version 3.4.0
 * @since   2026
 *
 * ============================================================
 */
/* 01. SUPABASE CONFIGURATION */

import { createClient } from
    "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm";

const SUPABASE_URL =
    "https://fbbxowdqjowoizmdffdl.supabase.co";

const SUPABASE_KEY =
    "sb_publishable_CbWgAfJ2T4LJ3pGcTrcZjg_asiUx30z";

const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_KEY,
    {
        auth: {
            persistSession: false,
            autoRefreshToken: true,
            detectSessionInUrl: false
        }
    }
);

const ADMIN_DOMAIN = "uncut-gems.invalid";

const DATABASE_PAGE_SIZE = 500;
const EMPLOYEE_PAGE_SIZE = 15;
const REWARD_PAGE_SIZE = 25;
const RECENT_REWARDS_LIMIT = 25;


/* 02. APPLICATION STATE */

const $ = id => document.getElementById(id);

let currentAdmin = null;
let allSpins = [];
let employees = [];
let adminDirectory = new Map();

let currentView = "overview";
let employeePage = 1;
let rewardPage = 1;
let rewardStatus = "all";
let selectedEmployee = null;

let reportRange = {
    period: "30",
    from: "",
    to: ""
};

let isAuthenticating = false;
let isLoading = false;
let isFulfilling = false;
let isSigningOut = false;
let dataReady = false;
let sessionVersion = 0;

const views = {
    overview: {
        title: "Management Overview",
        description:
            "Monitor employee engagement and rewards."
    },
    employees: {
        title: "Employee Directory",
        description:
            "Explore participation and individual reward histories."
    },
    rewards: {
        title: "Reward Management",
        description:
            "Track outstanding rewards and manage fulfillment."
    },
    reports: {
        title: "Reports & Analytics",
        description:
            "Analyze rewards performance and participation trends."
    }
};

const rewardColors = {
    "5 Points": "#00C9C0",
    "10 Points": "#B04DFA",
    "15 Points": "#FFB21C",
    "20 Points": "#F63DA4",
    "$5 Gift Card": "#248BFF",
    "Bonus Spin": "#7955FF"
};

const rewardOrder = Object.keys(rewardColors);

const refreshIds = [
    "refresh-data",
    "employees-refresh",
    "rewards-refresh",
    "reports-refresh"
];

const exportIds = [
    "export-csv",
    "employees-export",
    "rewards-export",
    "reports-export",
    "employee-detail-export"
];


/* 03. FORMATTING UTILITIES */

const numberFormatter = new Intl.NumberFormat("en-US");

const currencyFormatter = new Intl.NumberFormat(
    "en-US",
    {
        style: "currency",
        currency: "USD"
    }
);

const dateFormatter = new Intl.DateTimeFormat(
    "en-US",
    {
        dateStyle: "medium",
        timeStyle: "short"
    }
);

function formatNumber(value) {
    return numberFormatter.format(value);
}

function formatCurrency(cents) {
    return currencyFormatter.format(cents / 100);
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? "—"
        : dateFormatter.format(date);
}

function localDateKey(date = new Date()) {
    const year = date.getFullYear();

    const month = String(
        date.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        date.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

function parseLocalDate(value) {
    const [year, month, day] =
        value.split("-").map(Number);

    return new Date(year, month - 1, day);
}

function getInitials(name) {
    return String(name)
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(word => word.charAt(0))
        .join("")
        .toUpperCase();
}

function getEmployeeName(spin) {
    return spin.spin_sessions?.employee_name
        || "Unknown employee";
}

function getEmployeeId(spin) {
    return spin.spin_sessions?.employee_id
        || null;
}

function getRewardStatus(spin) {
    if (spin.segment_index === 1) {
        return "Bonus";
    }

    return spin.fulfilled_at
        ? "Fulfilled"
        : "Pending";
}

function getSpinType(spin) {
    return spin.spin_number === 2
        ? "Bonus Spin"
        : "Initial Spin";
}

function getFulfilledBy(spin) {
    if (!spin.fulfilled_by) return "—";

    return adminDirectory.get(spin.fulfilled_by)
        || "Other administrator";
}

function sumPoints(records) {
    return records.reduce(
        (total, spin) =>
            total + Number(spin.points || 0),
        0
    );
}

function sumGifts(records) {
    return records.reduce(
        (total, spin) =>
            total + Number(spin.gift_card_cents || 0),
        0
    );
}

function uniqueEmployees(records) {
    return new Set(
        records.map(getEmployeeId).filter(Boolean)
    ).size;
}

function pendingRewards(records) {
    return records.filter(
        spin => getRewardStatus(spin) === "Pending"
    );
}

function fulfilledRewards(records) {
    return records.filter(
        spin => getRewardStatus(spin) === "Fulfilled"
    );
}

function bonusRewards(records) {
    return records.filter(
        spin => getRewardStatus(spin) === "Bonus"
    );
}

function filterByDate(records, from, to) {
    return records.filter(spin => {
        const date = localDateKey(
            new Date(spin.created_at)
        );

        return (!from || date >= from)
            && (!to || date <= to);
    });
}


/* 04. SAFE DOM UTILITIES */

function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined) {
        element.textContent = text;
    }

    return element;
}

function setText(id, value) {
    $(id).textContent = value;
}

function createCell(value) {
    const cell = document.createElement("td");

    if (value instanceof Node) {
        cell.appendChild(value);
    } else {
        cell.textContent = value ?? "—";
    }

    return cell;
}

function createRow(values) {
    const row = document.createElement("tr");

    values.forEach(value => {
        row.appendChild(createCell(value));
    });

    return row;
}

function createButton(label, className, callback) {
    const button = createElement(
        "button",
        className,
        label
    );

    button.type = "button";

    button.addEventListener("click", callback);

    return button;
}

function createStatusBadge(spin) {
    const status = getRewardStatus(spin);

    return createElement(
        "span",
        `status-badge ${status.toLowerCase()}`,
        status
    );
}

function createRewardLabel(spin) {
    const label = createElement(
        "span",
        "reward-label",
        spin.reward_label
    );

    label.style.color =
        rewardColors[spin.reward_label]
        || "#CBD5E1";

    return label;
}

function showEmptyState(container, message) {
    container.replaceChildren(
        createElement("p", "empty-state", message)
    );
}

function showEmptyTable(id, columns, message) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = columns;

    cell.appendChild(
        createElement("p", "empty-state", message)
    );

    row.appendChild(cell);

    $(id).replaceChildren(row);
}


/* 05. STATUS MESSAGES */

function showMessage(id, message, type = "") {
    const element = $(id);

    element.textContent = message;

    element.classList.remove("error", "success");

    if (type) {
        element.classList.add(type);
    }

    element.hidden = !message;
}

function showLoginMessage(message, type = "") {
    showMessage("login-message", message, type);
}

function showDashboardMessage(message, type = "") {
    showMessage("dashboard-message", message, type);
}

function setConnectionStatus(status) {
    const indicator = $("connection-indicator");

    indicator.classList.remove("online", "offline");

    if (status === "online") {
        indicator.classList.add("online");

        setText(
            "connection-label",
            "Database connected"
        );

    } else if (status === "offline") {
        indicator.classList.add("offline");

        setText(
            "connection-label",
            "Connection unavailable"
        );

    } else {
        setText(
            "connection-label",
            "Connecting..."
        );
    }
}

function updateControls() {
    const busy = isLoading || isFulfilling;

    refreshIds.forEach(id => {
        $(id).disabled = !currentAdmin || busy;
    });

    exportIds.forEach(id => {
        $(id).disabled =
            !currentAdmin
            || busy
            || !dataReady
            || allSpins.length === 0;
    });

    document.querySelectorAll(
        ".fulfill-button"
    ).forEach(button => {
        button.disabled =
            busy || !dataReady || !currentAdmin;
    });

    document.querySelectorAll(
        ".dashboard-nav [data-view]"
    ).forEach(button => {
        button.disabled = !currentAdmin;
    });
}


/* 06. PASSWORD VISIBILITY */

function resetPasswordVisibility() {
    $("password").type = "password";

    $("toggle-password").setAttribute(
        "aria-pressed",
        "false"
    );

    $("toggle-password").setAttribute(
        "aria-label",
        "Show password"
    );
}

$("toggle-password").addEventListener(
    "click",
    () => {
        const visible =
            $("password").type === "text";

        $("password").type =
            visible ? "password" : "text";

        $("toggle-password").setAttribute(
            "aria-pressed",
            String(!visible)
        );

        $("toggle-password").setAttribute(
            "aria-label",
            visible
                ? "Show password"
                : "Hide password"
        );
    }
);


/* 07. ADMINISTRATOR AUTHORIZATION */

async function verifyAdministrator(userId) {
    const { data, error } = await supabase
        .from("admins")
        .select("user_id, display_name")
        .eq("user_id", userId)
        .maybeSingle();

    if (error) {
        throw new Error(
            "Unable to verify administrator access."
        );
    }

    if (!data) {
        throw new Error(
            "This account is not authorized."
        );
    }

    return data;
}

async function requireAdministrator() {
    const { data, error } =
        await supabase.auth.getUser();

    if (error || !data.user) {
        throw new Error(
            "Your session has expired. Please sign in again."
        );
    }

    const administrator =
        await verifyAdministrator(data.user.id);

    if (
        !currentAdmin ||
        administrator.user_id !== currentAdmin.user_id
    ) {
        throw new Error(
            "Administrator session changed."
        );
    }

    return administrator;
}


/* 08. ADMINISTRATOR LOGIN */

function setLoginLoading(loading) {
    isAuthenticating = loading;

    $("login-button").disabled =
        loading || isSigningOut;

    $("username").disabled = loading;
    $("password").disabled = loading;
    $("toggle-password").disabled = loading;

    $("login-button").querySelector("span")
        .textContent = loading
            ? "Verifying credentials..."
            : "Sign in to dashboard";
}

$("login-form").addEventListener(
    "submit",
    async event => {
        event.preventDefault();

        if (
            isAuthenticating ||
            isSigningOut ||
            currentAdmin
        ) {
            return;
        }

        const username = $("username")
            .value.trim().toLowerCase();

        const password = $("password").value;

        if (!/^[a-z0-9_-]{3,32}$/.test(username)) {
            showLoginMessage(
                "Please enter a valid username.",
                "error"
            );

            return;
        }

        if (!password) {
            showLoginMessage(
                "Please enter your password.",
                "error"
            );

            return;
        }

        setLoginLoading(true);
        showLoginMessage("");

        try {
            const { data, error } =
                await supabase.auth.signInWithPassword({
                    email: `${username}@${ADMIN_DOMAIN}`,
                    password
                });

            $("password").value = "";

            if (error || !data.user || !data.session) {
                throw new Error(
                    "Incorrect username or password."
                );
            }

            const administrator =
                await verifyAdministrator(data.user.id);

            await openDashboard(administrator);

        } catch (error) {
            await supabase.auth.signOut({
                scope: "local"
            }).catch(() => {});

            showLoginScreen();

            showLoginMessage(
                error.message
                    || "Unable to sign in.",
                "error"
            );

        } finally {
            setLoginLoading(false);

            $("password").value = "";

            resetPasswordVisibility();
        }
    }
);


/* 09. DASHBOARD SESSION MANAGEMENT */

function clearDashboardData() {
    allSpins = [];
    employees = [];
    adminDirectory.clear();

    dataReady = false;
    selectedEmployee = null;

    const dialog = $("employee-detail-dialog");

    if (dialog.open) {
        dialog.close();
    }

    document.querySelectorAll(
        ".stat-value"
    ).forEach(element => {
        element.textContent = "—";
    });

    [
        "engagement-chart",
        "reward-distribution",
        "report-engagement-chart",
        "report-distribution"
    ].forEach(id => {
        showEmptyState(
            $(id),
            "Awaiting rewards data..."
        );
    });

    [
        ["rewards-table-body", 6],
        ["employees-table-body", 7],
        ["all-rewards-table-body", 8],
        ["report-breakdown-body", 7],
        ["employee-detail-history", 4]
    ].forEach(([id, columns]) => {
        showEmptyTable(
            id,
            columns,
            "Awaiting rewards data..."
        );
    });

    [
        "report-fulfillment-rate",
        "report-fulfilled-count",
        "report-pending-count",
        "report-bonus-count",
        "report-points-awarded",
        "report-points-fulfilled",
        "report-points-pending",
        "report-gifts-awarded",
        "report-gifts-fulfilled",
        "report-gifts-pending"
    ].forEach(id => setText(id, "—"));

    [
        "reward-tab-all",
        "reward-tab-pending",
        "reward-tab-fulfilled",
        "reward-tab-bonus"
    ].forEach(id => setText(id, "0"));

    setText(
        "employee-result-count",
        "Awaiting employee data..."
    );

    setText(
        "reward-result-count",
        "Awaiting rewards data..."
    );

    setText("employee-page-info", "Page 1 of 1");
    setText("reward-page-info", "Page 1 of 1");

    [
        "employee-prev",
        "employee-next",
        "reward-prev",
        "reward-next"
    ].forEach(id => {
        $(id).disabled = true;
    });

    $("report-completion-ring")
        .style.setProperty("--completion", "0%");

    setText("employee-detail-avatar", "");
    setText("employee-detail-name", "Employee");

    setText(
        "employee-detail-meta",
        "Recorded participation history"
    );

    updateControls();
}

function resetFilters() {
    employeePage = 1;
    rewardPage = 1;
    rewardStatus = "all";

    $("employee-search").value = "";
    $("employee-sort").value = "recent";

    $("reward-search").value = "";
    $("reward-type-filter").value = "all";
    $("reward-date-from").value = "";
    $("reward-date-to").value = "";

    $("report-period").value = "30";
    $("report-date-from").value = "";
    $("report-date-to").value = "";

    reportRange = {
        period: "30",
        from: "",
        to: ""
    };

    updateRewardTabs();
    updateReportDateInputs();

    setText(
        "report-period-label",
        "Last 30 days"
    );
}

function showLoginScreen() {
    sessionVersion++;

    currentAdmin = null;

    isLoading = false;
    isFulfilling = false;

    $("dashboard-screen").hidden = true;

    clearDashboardData();
    resetFilters();

    setText("admin-name", "");
    setText("admin-avatar", "");
    setText("welcome-message", "Welcome back.");

    showDashboardMessage("");

    setConnectionStatus("connecting");

    $("login-screen").hidden = false;
    $("password").value = "";

    $("login-button").disabled =
        isAuthenticating || isSigningOut;

    $("logout-button").disabled = false;

    resetPasswordVisibility();
}

async function openDashboard(administrator) {
    sessionVersion++;

    currentAdmin = administrator;

    adminDirectory.set(
        administrator.user_id,
        administrator.display_name
    );

    setText(
        "admin-name",
        administrator.display_name
    );

    setText(
        "admin-avatar",
        getInitials(administrator.display_name)
    );

    setText(
        "welcome-message",
        `Welcome back, ${administrator.display_name}.`
    );

    $("login-screen").hidden = true;
    $("dashboard-screen").hidden = false;

    showLoginMessage("");

    navigateTo("overview");

    updateControls();

    await loadDashboard();
}


/* 10. SIDEBAR NAVIGATION */

function navigateTo(view) {
    if (!currentAdmin || !views[view]) {
        return;
    }

    currentView = view;

    Object.keys(views).forEach(name => {
        $(`view-${name}`).hidden = name !== view;
    });

    document.querySelectorAll(
        ".dashboard-nav [data-view]"
    ).forEach(button => {
        const active =
            button.dataset.view === view;

        button.classList.toggle("active", active);

        if (active) {
            button.setAttribute(
                "aria-current",
                "page"
            );
        } else {
            button.removeAttribute("aria-current");
        }
    });

    setText("page-title", views[view].title);

    setText(
        "page-description",
        views[view].description
    );

    if (dataReady) {
        renderCurrentView();
    }

    window.scrollTo({
        top: 0,
        behavior: "auto"
    });
}

document.querySelectorAll(
    ".dashboard-nav [data-view]"
).forEach(button => {
    button.addEventListener("click", () => {
        navigateTo(button.dataset.view);
    });
});

function renderCurrentView() {
    if (!currentAdmin || !dataReady) return;

    switch (currentView) {
        case "employees":
            renderEmployees();
            break;

        case "rewards":
            renderRewards();
            break;

        case "reports":
            renderReports();
            break;

        default:
            renderOverview();
    }

    updateControls();
}


/* 11. DATABASE RETRIEVAL */

async function fetchAllSpins(version) {
    const records = [];
    const snapshotTime = new Date().toISOString();

    let offset = 0;

    while (true) {
        if (version !== sessionVersion) {
            throw new Error("Session changed.");
        }

        const { data, error } = await supabase
            .from("spins")
            .select(`
                id,
                session_id,
                spin_number,
                segment_index,
                reward_label,
                points,
                gift_card_cents,
                created_at,
                fulfilled_at,
                fulfilled_by,
                spin_sessions (
                    employee_id,
                    employee_name
                )
            `)
            .lte("created_at", snapshotTime)
            .order("created_at", {
                ascending: false
            })
            .order("id", {
                ascending: false
            })
            .range(
                offset,
                offset + DATABASE_PAGE_SIZE - 1
            );

        if (error) throw error;

        records.push(...data);

        if (data.length < DATABASE_PAGE_SIZE) {
            break;
        }

        offset += DATABASE_PAGE_SIZE;
    }

    return records;
}

async function fetchAdminDirectory() {
    const directory = new Map();

    if (currentAdmin) {
        directory.set(
            currentAdmin.user_id,
            currentAdmin.display_name
        );
    }

    const { data, error } = await supabase
        .from("admins")
        .select("user_id, display_name");

    if (!error && data) {
        data.forEach(admin => {
            directory.set(
                admin.user_id,
                admin.display_name
            );
        });
    }

    return directory;
}

async function loadDashboard() {
    if (!currentAdmin || isLoading) {
        return false;
    }

    const version = sessionVersion;

    isLoading = true;

    updateControls();

    setConnectionStatus("connecting");
    showDashboardMessage("");

    try {
        const administrator =
            await requireAdministrator();

        if (version !== sessionVersion) {
            return false;
        }

        const [records, directory] =
            await Promise.all([
                fetchAllSpins(version),
                fetchAdminDirectory()
            ]);

        if (version !== sessionVersion) {
            return false;
        }

        currentAdmin = administrator;

        allSpins = records;
        adminDirectory = directory;

        employees = buildEmployeeDirectory();

        dataReady = true;

        renderCurrentView();

        setConnectionStatus("online");

        return true;

    } catch (error) {
        if (version !== sessionVersion) {
            return false;
        }

        console.error(
            "[UNCUT GEMS] Data retrieval failed:",
            error.message
        );

        clearDashboardData();

        setConnectionStatus("offline");

        showDashboardMessage(
            "Unable to load rewards data. " +
            "Please refresh or sign in again.",
            "error"
        );

        return false;

    } finally {
        if (version === sessionVersion) {
            isLoading = false;

            updateControls();
        }
    }
}


/* 12. OVERVIEW DASHBOARD */

function renderOverview() {
    setText(
        "total-spins",
        formatNumber(allSpins.length)
    );

    setText(
        "total-points",
        formatNumber(sumPoints(allSpins))
    );

    setText(
        "total-gift-cards",
        formatCurrency(sumGifts(allSpins))
    );

    setText(
        "total-employees",
        formatNumber(uniqueEmployees(allSpins))
    );

    const end = new Date();
    const start = new Date(end);

    start.setDate(start.getDate() - 6);

    renderEngagementChart(
        "engagement-chart",
        allSpins,
        localDateKey(start),
        localDateKey(end)
    );

    renderDistribution(
        "reward-distribution",
        allSpins
    );

    renderRecentRewards();
}

function renderRecentRewards() {
    const container = $("rewards-table-body");

    container.replaceChildren();

    const records = allSpins.slice(
        0,
        RECENT_REWARDS_LIMIT
    );

    if (!records.length) {
        showEmptyTable(
            "rewards-table-body",
            6,
            "No employee rewards have been recorded yet."
        );

        return;
    }

    records.forEach(spin => {
        container.appendChild(
            createRow([
                getEmployeeName(spin),
                createRewardLabel(spin),
                getSpinType(spin),
                formatDate(spin.created_at),
                createStatusBadge(spin),
                createFulfillmentAction(spin)
            ])
        );
    });
}


/* 13. EMPLOYEE DIRECTORY */

function buildEmployeeDirectory() {
    const directory = new Map();

    allSpins.forEach(spin => {
        const id = getEmployeeId(spin);

        if (!id) return;

        if (!directory.has(id)) {
            directory.set(id, {
                id,
                name: getEmployeeName(spin),
                spins: [],
                sessions: new Set(),
                points: 0,
                gifts: 0,
                pending: 0,
                lastActivity: spin.created_at
            });
        }

        const employee = directory.get(id);

        employee.spins.push(spin);
        employee.sessions.add(spin.session_id);

        employee.points += Number(
            spin.points || 0
        );

        employee.gifts += Number(
            spin.gift_card_cents || 0
        );

        if (getRewardStatus(spin) === "Pending") {
            employee.pending++;
        }

        if (
            new Date(spin.created_at) >
            new Date(employee.lastActivity)
        ) {
            employee.lastActivity =
                spin.created_at;
        }
    });

    return Array.from(directory.values());
}

function getFilteredEmployees() {
    const search = $("employee-search")
        .value.trim().toLowerCase();

    const sort = $("employee-sort").value;

    const records = employees.filter(employee =>
        employee.name.toLowerCase().includes(search)
    );

    const comparators = {
        recent: (a, b) =>
            new Date(b.lastActivity)
            - new Date(a.lastActivity),

        "name-asc": (a, b) =>
            a.name.localeCompare(b.name),

        "name-desc": (a, b) =>
            b.name.localeCompare(a.name),

        "spins-desc": (a, b) =>
            b.spins.length - a.spins.length,

        "points-desc": (a, b) =>
            b.points - a.points,

        "gift-desc": (a, b) =>
            b.gifts - a.gifts,

        "pending-desc": (a, b) =>
            b.pending - a.pending
    };

    records.sort(
        comparators[sort] || comparators.recent
    );

    return records;
}

function renderEmployees() {
    const currentMonth =
        localDateKey().slice(0, 7);

    const activeEmployees = employees.filter(
        employee => employee.spins.some(spin =>
            localDateKey(
                new Date(spin.created_at)
            ).startsWith(currentMonth)
        )
    );

    const repeatEmployees = employees.filter(
        employee => employee.sessions.size > 1
    );

    const average = employees.length
        ? allSpins.length / employees.length
        : 0;

    setText(
        "employee-total",
        formatNumber(employees.length)
    );

    setText(
        "employee-active",
        formatNumber(activeEmployees.length)
    );

    setText(
        "employee-average-spins",
        average.toFixed(1)
    );

    setText(
        "employee-repeat",
        formatNumber(repeatEmployees.length)
    );

    renderEmployeeTable();
}

function renderEmployeeTable() {
    if (!dataReady || !currentAdmin) return;

    const records = getFilteredEmployees();

    const totalPages = Math.max(
        1,
        Math.ceil(
            records.length / EMPLOYEE_PAGE_SIZE
        )
    );

    employeePage = Math.min(
        Math.max(employeePage, 1),
        totalPages
    );

    const start =
        (employeePage - 1) * EMPLOYEE_PAGE_SIZE;

    const visibleRecords = records.slice(
        start,
        start + EMPLOYEE_PAGE_SIZE
    );

    const container = $("employees-table-body");

    container.replaceChildren();

    setText(
        "employee-result-count",
        `${formatNumber(records.length)} of ` +
        `${formatNumber(employees.length)} participants`
    );

    setText(
        "employee-page-info",
        `Page ${employeePage} of ${totalPages}`
    );

    $("employee-prev").disabled =
        employeePage <= 1;

    $("employee-next").disabled =
        employeePage >= totalPages;

    if (!visibleRecords.length) {
        showEmptyTable(
            "employees-table-body",
            7,
            "No employees match your search."
        );

        return;
    }

    visibleRecords.forEach(employee => {
        const nameButton = createButton(
            employee.name,
            "employee-name-button",
            () => openEmployeeProfile(employee.id)
        );

        const profileButton = createButton(
            "View Profile",
            "secondary-button profile-button",
            () => openEmployeeProfile(employee.id)
        );

        container.appendChild(
            createRow([
                nameButton,
                formatNumber(employee.spins.length),
                formatNumber(employee.points),
                formatCurrency(employee.gifts),
                formatNumber(employee.pending),
                formatDate(employee.lastActivity),
                profileButton
            ])
        );
    });
}

$("employee-search").addEventListener(
    "input",
    () => {
        employeePage = 1;
        renderEmployeeTable();
    }
);

$("employee-sort").addEventListener(
    "change",
    () => {
        employeePage = 1;
        renderEmployeeTable();
    }
);

$("employee-prev").addEventListener(
    "click",
    () => {
        employeePage--;
        renderEmployeeTable();
    }
);

$("employee-next").addEventListener(
    "click",
    () => {
        employeePage++;
        renderEmployeeTable();
    }
);


/* 14. INDIVIDUAL EMPLOYEE PROFILES */

function openEmployeeProfile(employeeId) {
    if (!currentAdmin || !dataReady) return;

    const employee = employees.find(
        record => record.id === employeeId
    );

    if (!employee) return;

    selectedEmployee = employee.id;

    setText(
        "employee-detail-avatar",
        getInitials(employee.name)
    );

    setText(
        "employee-detail-name",
        employee.name
    );

    setText(
        "employee-detail-meta",
        `${employee.sessions.size} recorded sessions · ` +
        `Last active ${formatDate(employee.lastActivity)}`
    );

    setText(
        "detail-total-spins",
        formatNumber(employee.spins.length)
    );

    setText(
        "detail-total-points",
        formatNumber(employee.points)
    );

    setText(
        "detail-total-gifts",
        formatCurrency(employee.gifts)
    );

    setText(
        "detail-pending-count",
        formatNumber(employee.pending)
    );

    const history = $("employee-detail-history");

    history.replaceChildren();

    employee.spins.forEach(spin => {
        history.appendChild(
            createRow([
                createRewardLabel(spin),
                getSpinType(spin),
                formatDate(spin.created_at),
                createStatusBadge(spin)
            ])
        );
    });

    const dialog = $("employee-detail-dialog");

    if (!dialog.open) {
        dialog.showModal();
    }

    updateControls();
}

function closeEmployeeProfile() {
    const dialog = $("employee-detail-dialog");

    if (dialog.open) {
        dialog.close();
    }

    selectedEmployee = null;
}

$("close-employee-detail").addEventListener(
    "click",
    closeEmployeeProfile
);

$("employee-detail-close-bottom").addEventListener(
    "click",
    closeEmployeeProfile
);

$("employee-detail-dialog").addEventListener(
    "close",
    () => {
        selectedEmployee = null;
    }
);

$("employee-detail-dialog").addEventListener(
    "click",
    event => {
        if (
            event.target ===
            $("employee-detail-dialog")
        ) {
            closeEmployeeProfile();
        }
    }
);


/* 15. REWARD MANAGEMENT */

function updateRewardTabs() {
    document.querySelectorAll(
        "[data-reward-status]"
    ).forEach(button => {
        const active =
            button.dataset.rewardStatus === rewardStatus;

        button.classList.toggle("active", active);

        button.setAttribute(
            "aria-pressed",
            String(active)
        );
    });
}

function getFilteredRewards() {
    const search = $("reward-search")
        .value.trim().toLowerCase();

    const type = $("reward-type-filter").value;

    const from = $("reward-date-from").value;
    const to = $("reward-date-to").value;

    if (from && to && from > to) {
        return [];
    }

    return filterByDate(
        allSpins,
        from,
        to
    ).filter(spin => {
        const status =
            getRewardStatus(spin).toLowerCase();

        const matchesStatus =
            rewardStatus === "all"
            || status === rewardStatus;

        const matchesSearch =
            getEmployeeName(spin)
                .toLowerCase()
                .includes(search)
            || spin.reward_label
                .toLowerCase()
                .includes(search);

        let matchesType = true;

        if (type === "points") {
            matchesType = Number(spin.points) > 0;

        } else if (type === "gift") {
            matchesType =
                Number(spin.gift_card_cents) > 0;

        } else if (type === "bonus") {
            matchesType = spin.segment_index === 1;
        }

        return matchesStatus
            && matchesSearch
            && matchesType;
    });
}

function renderRewards() {
    const pending = pendingRewards(allSpins);
    const fulfilled = fulfilledRewards(allSpins);
    const bonuses = bonusRewards(allSpins);

    setText(
        "reward-pending-count",
        formatNumber(pending.length)
    );

    setText(
        "reward-fulfilled-count",
        formatNumber(fulfilled.length)
    );

    setText(
        "reward-pending-points",
        formatNumber(sumPoints(pending))
    );

    setText(
        "reward-pending-gifts",
        formatCurrency(sumGifts(pending))
    );

    setText(
        "reward-tab-all",
        formatNumber(allSpins.length)
    );

    setText(
        "reward-tab-pending",
        formatNumber(pending.length)
    );

    setText(
        "reward-tab-fulfilled",
        formatNumber(fulfilled.length)
    );

    setText(
        "reward-tab-bonus",
        formatNumber(bonuses.length)
    );

    updateRewardTabs();

    renderRewardsTable();
}

function renderRewardsTable() {
    if (!currentAdmin || !dataReady) return;

    const records = getFilteredRewards();

    const totalPages = Math.max(
        1,
        Math.ceil(
            records.length / REWARD_PAGE_SIZE
        )
    );

    rewardPage = Math.min(
        Math.max(rewardPage, 1),
        totalPages
    );

    const start =
        (rewardPage - 1) * REWARD_PAGE_SIZE;

    const visibleRecords = records.slice(
        start,
        start + REWARD_PAGE_SIZE
    );

    const container = $("all-rewards-table-body");

    container.replaceChildren();

    setText(
        "reward-result-count",
        `${formatNumber(records.length)} of ` +
        `${formatNumber(allSpins.length)} recorded spins`
    );

    setText(
        "reward-page-info",
        `Page ${rewardPage} of ${totalPages}`
    );

    $("reward-prev").disabled =
        rewardPage <= 1;

    $("reward-next").disabled =
        rewardPage >= totalPages;

    const from = $("reward-date-from").value;
    const to = $("reward-date-to").value;

    if (from && to && from > to) {
        showEmptyTable(
            "all-rewards-table-body",
            8,
            "The start date must be before or equal to the end date."
        );

        return;
    }

    if (!visibleRecords.length) {
        showEmptyTable(
            "all-rewards-table-body",
            8,
            "No rewards match your selected filters."
        );

        return;
    }

    visibleRecords.forEach(spin => {
        container.appendChild(
            createRow([
                getEmployeeName(spin),
                createRewardLabel(spin),
                getSpinType(spin),
                formatDate(spin.created_at),
                createStatusBadge(spin),
                getFulfilledBy(spin),
                formatDate(spin.fulfilled_at),
                createFulfillmentAction(spin)
            ])
        );
    });

    updateControls();
}

document.querySelectorAll(
    "[data-reward-status]"
).forEach(button => {
    button.addEventListener("click", () => {
        rewardStatus = button.dataset.rewardStatus;

        rewardPage = 1;

        updateRewardTabs();
        renderRewardsTable();
    });
});

[
    "reward-search",
    "reward-type-filter",
    "reward-date-from",
    "reward-date-to"
].forEach(id => {
    $(id).addEventListener("input", () => {
        rewardPage = 1;
        renderRewardsTable();
    });
});

$("reward-clear-filters").addEventListener(
    "click",
    () => {
        rewardStatus = "all";
        rewardPage = 1;

        $("reward-search").value = "";
        $("reward-type-filter").value = "all";
        $("reward-date-from").value = "";
        $("reward-date-to").value = "";

        updateRewardTabs();
        renderRewardsTable();
    }
);

$("reward-prev").addEventListener(
    "click",
    () => {
        rewardPage--;
        renderRewardsTable();
    }
);

$("reward-next").addEventListener(
    "click",
    () => {
        rewardPage++;
        renderRewardsTable();
    }
);


/* 16. SECURE REWARD FULFILLMENT */

function createFulfillmentAction(spin) {
    if (getRewardStatus(spin) !== "Pending") {
        return "—";
    }

    const button = createButton(
        "Mark Fulfilled",
        "fulfill-button",
        () => fulfillReward(spin, button)
    );

    button.disabled =
        isLoading
        || isFulfilling
        || !dataReady;

    return button;
}

async function fulfillReward(spin, button) {
    if (
        !currentAdmin ||
        !dataReady ||
        isLoading ||
        isFulfilling ||
        spin.fulfilled_at ||
        spin.segment_index === 1
    ) {
        return;
    }

    const confirmed = window.confirm(
        `Mark ${spin.reward_label} for ` +
        `${getEmployeeName(spin)} as fulfilled?\n\n` +
        "Only confirm if the reward has already been delivered."
    );

    if (!confirmed) return;

    const version = sessionVersion;

    isFulfilling = true;

    button.textContent = "Saving...";

    updateControls();

    try {
        const administrator =
            await requireAdministrator();

        if (version !== sessionVersion) return;

        const { data, error } = await supabase
            .from("spins")
            .update({
                fulfilled_at: new Date().toISOString(),
                fulfilled_by: administrator.user_id
            })
            .eq("id", spin.id)
            .is("fulfilled_at", null)
            .neq("segment_index", 1)
            .select("id, fulfilled_at, fulfilled_by")
            .maybeSingle();

        if (error) throw error;

        if (version !== sessionVersion) return;

        const refreshed = await loadDashboard();

        if (version !== sessionVersion) return;

        if (!data) {
            showDashboardMessage(
                refreshed
                    ? "This reward may already have been fulfilled by another administrator."
                    : "Reward status could not be confirmed. Please refresh.",
                refreshed ? "" : "error"
            );

            return;
        }

        if (!refreshed) {
            showDashboardMessage(
                "Fulfillment was saved, but the dashboard could not refresh. Please refresh before continuing.",
                "error"
            );

            return;
        }

        showDashboardMessage(
            `${spin.reward_label} for ` +
            `${getEmployeeName(spin)} ` +
            `was marked fulfilled by ` +
            `${administrator.display_name}.`,
            "success"
        );

    } catch (error) {
        if (version !== sessionVersion) return;

        console.error(
            "[UNCUT GEMS] Fulfillment failed:",
            error.message
        );

        showDashboardMessage(
            "Unable to confirm fulfillment. " +
            "Please refresh before trying again.",
            "error"
        );

    } finally {
        if (version === sessionVersion) {
            isFulfilling = false;

            renderCurrentView();
            updateControls();
        }
    }
}


/* 17. REPORT DATE RANGE MANAGEMENT */

function updateReportDateInputs() {
    const custom =
        $("report-period").value === "custom";

    $("report-date-from").disabled = !custom;
    $("report-date-to").disabled = !custom;
}

function resolveReportRange() {
    const today = new Date();

    const to = localDateKey(today);

    const period = reportRange.period;

    if (period === "custom") {
        return {
            from: reportRange.from,
            to: reportRange.to,
            label:
                `${reportRange.from} to ${reportRange.to}`
        };
    }

    if (period === "all") {
        const oldest = allSpins.length
            ? localDateKey(
                new Date(
                    allSpins[allSpins.length - 1]
                        .created_at
                )
            )
            : to;

        return {
            from: oldest,
            to,
            label: "All recorded activity"
        };
    }

    if (period === "month") {
        const start = new Date(
            today.getFullYear(),
            today.getMonth(),
            1
        );

        return {
            from: localDateKey(start),
            to,
            label: "This calendar month"
        };
    }

    const days = Number(period) || 30;

    const start = new Date(today);

    start.setDate(start.getDate() - days + 1);

    return {
        from: localDateKey(start),
        to,
        label: `Last ${days} days`
    };
}

function getReportRecords() {
    const range = resolveReportRange();

    return filterByDate(
        allSpins,
        range.from,
        range.to
    );
}

$("report-period").addEventListener(
    "change",
    updateReportDateInputs
);

$("apply-report-filters").addEventListener(
    "click",
    () => {
        if (!currentAdmin || !dataReady) return;

        const period = $("report-period").value;

        const from = $("report-date-from").value;
        const to = $("report-date-to").value;

        if (period === "custom") {
            if (!from || !to || from > to) {
                showDashboardMessage(
                    "Please select a valid start and end date.",
                    "error"
                );

                return;
            }
        }

        reportRange = {
            period,
            from,
            to
        };

        showDashboardMessage("");

        renderReports();
    }
);


/* 18. REPORTS AND ANALYTICS */

function renderReports() {
    const range = resolveReportRange();

    const records = getReportRecords();

    const pending = pendingRewards(records);
    const fulfilled = fulfilledRewards(records);
    const bonuses = bonusRewards(records);

    const deliverable =
        pending.length + fulfilled.length;

    const fulfillmentRate = deliverable
        ? fulfilled.length / deliverable * 100
        : 0;

    setText(
        "report-period-label",
        `${range.label} · ${range.from} to ${range.to}`
    );

    setText(
        "report-total-spins",
        formatNumber(records.length)
    );

    setText(
        "report-total-points",
        formatNumber(sumPoints(records))
    );

    setText(
        "report-total-gifts",
        formatCurrency(sumGifts(records))
    );

    setText(
        "report-total-employees",
        formatNumber(uniqueEmployees(records))
    );

    setText(
        "report-fulfillment-rate",
        deliverable
            ? `${fulfillmentRate.toFixed(1)}%`
            : "—"
    );

    $("report-completion-ring")
        .style.setProperty(
            "--completion",
            `${fulfillmentRate}%`
        );

    setText(
        "report-fulfilled-count",
        formatNumber(fulfilled.length)
    );

    setText(
        "report-pending-count",
        formatNumber(pending.length)
    );

    setText(
        "report-bonus-count",
        formatNumber(bonuses.length)
    );

    setText(
        "report-points-awarded",
        formatNumber(sumPoints(records))
    );

    setText(
        "report-points-fulfilled",
        formatNumber(sumPoints(fulfilled))
    );

    setText(
        "report-points-pending",
        formatNumber(sumPoints(pending))
    );

    setText(
        "report-gifts-awarded",
        formatCurrency(sumGifts(records))
    );

    setText(
        "report-gifts-fulfilled",
        formatCurrency(sumGifts(fulfilled))
    );

    setText(
        "report-gifts-pending",
        formatCurrency(sumGifts(pending))
    );

    renderEngagementChart(
        "report-engagement-chart",
        records,
        range.from,
        range.to
    );

    renderDistribution(
        "report-distribution",
        records
    );

    renderReportBreakdown(records);
}

function renderReportBreakdown(records) {
    const container = $("report-breakdown-body");

    container.replaceChildren();

    if (!records.length) {
        showEmptyTable(
            "report-breakdown-body",
            7,
            "No rewards recorded during this period."
        );

        return;
    }

    const labels = new Set([
        ...rewardOrder,
        ...records.map(spin => spin.reward_label)
    ]);

    labels.forEach(label => {
        const matching = records.filter(
            spin => spin.reward_label === label
        );

        const percentage =
            matching.length / records.length * 100;

        const rewardLabel = createElement(
            "span",
            "reward-label",
            label
        );

        rewardLabel.style.color =
            rewardColors[label] || "#CBD5E1";

        container.appendChild(
            createRow([
                rewardLabel,
                formatNumber(matching.length),
                `${percentage.toFixed(1)}%`,
                formatNumber(sumPoints(matching)),
                formatCurrency(sumGifts(matching)),
                formatNumber(
                    pendingRewards(matching).length
                ),
                formatNumber(
                    fulfilledRewards(matching).length
                )
            ])
        );
    });
}


/* 19. PARTICIPATION CHARTS */

function createSVG(tag, attributes = {}) {
    const element = document.createElementNS(
        "http://www.w3.org/2000/svg",
        tag
    );

    Object.entries(attributes).forEach(
        ([name, value]) => {
            element.setAttribute(
                name,
                String(value)
            );
        }
    );

    return element;
}

function calendarDayNumber(date) {
    return Date.UTC(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
    ) / 86400000;
}

function renderEngagementChart(
    containerId,
    records,
    from,
    to
) {
    const container = $(containerId);

    container.replaceChildren();

    const start = parseLocalDate(from);
    const end = parseLocalDate(to);

    const totalDays = Math.max(
        1,
        calendarDayNumber(end)
            - calendarDayNumber(start) + 1
    );

    // Limit the number of chart points for long reports.
    const bucketSize = Math.max(
        1,
        Math.ceil(totalDays / 30)
    );

    const bucketCount = Math.ceil(
        totalDays / bucketSize
    );

    const buckets = Array.from(
        { length: bucketCount },
        (_, index) => {
            const date = new Date(start);

            date.setDate(
                start.getDate() + index * bucketSize
            );

            const lastDate = new Date(date);

            lastDate.setDate(
                date.getDate() + bucketSize - 1
            );

            if (lastDate > end) {
                lastDate.setTime(end.getTime());
            }

            return {
                label: date.toLocaleDateString(
                    "en-US",
                    {
                        month: "short",
                        day: "numeric"
                    }
                ),
                from: localDateKey(date),
                to: localDateKey(lastDate),
                count: 0
            };
        }
    );

    records.forEach(spin => {
        const date = new Date(spin.created_at);

        const dayIndex =
            calendarDayNumber(date)
            - calendarDayNumber(start);

        if (dayIndex < 0 || dayIndex >= totalDays) {
            return;
        }

        const bucketIndex = Math.floor(
            dayIndex / bucketSize
        );

        buckets[bucketIndex].count++;
    });

    const values = buckets.map(
        bucket => bucket.count
    );

    const maxValue = Math.max(
        4,
        Math.ceil(Math.max(...values) / 4) * 4
    );

    const width = 600;
    const height = 240;

    const left = 42;
    const right = 22;
    const top = 24;
    const bottom = 42;

    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;

    const baseline = top + plotHeight;

    const svg = createSVG("svg", {
        viewBox: `0 0 ${width} ${height}`,
        role: "img",
        "aria-label":
            "Recorded spin activity: " +
            buckets.map(bucket =>
                `${bucket.from} to ${bucket.to}: ` +
                `${bucket.count} spins`
            ).join(", ")
    });

    for (let i = 0; i <= 4; i++) {
        const y = top + plotHeight / 4 * i;

        svg.appendChild(
            createSVG("line", {
                x1: left,
                y1: y,
                x2: width - right,
                y2: y,
                class: "chart-grid-line"
            })
        );

        const label = createSVG("text", {
            x: left - 10,
            y: y + 4,
            "text-anchor": "end",
            "font-size": 11
        });

        label.textContent =
            maxValue - maxValue / 4 * i;

        svg.appendChild(label);
    }

    const coordinates = values.map(
        (value, index) => ({
            x: values.length === 1
                ? left + plotWidth / 2
                : left
                    + plotWidth / (values.length - 1)
                    * index,

            y: baseline
                - value / maxValue * plotHeight
        })
    );

    const linePath = coordinates.map(
        (point, index) =>
            `${index === 0 ? "M" : "L"} ` +
            `${point.x} ${point.y}`
    ).join(" ");

    const first = coordinates[0];

    const last =
        coordinates[coordinates.length - 1];

    const gradientId =
        `${containerId}-gradient`;

    const defs = createSVG("defs");

    const gradient = createSVG(
        "linearGradient",
        {
            id: gradientId,
            x1: "0%",
            y1: "0%",
            x2: "0%",
            y2: "100%"
        }
    );

    gradient.append(
        createSVG("stop", {
            offset: "0%",
            "stop-color": "#38BDF8",
            "stop-opacity": "0.25"
        }),

        createSVG("stop", {
            offset: "100%",
            "stop-color": "#38BDF8",
            "stop-opacity": "0"
        })
    );

    defs.appendChild(gradient);

    svg.appendChild(defs);

    svg.appendChild(
        createSVG("path", {
            d:
                `${linePath} ` +
                `L ${last.x} ${baseline} ` +
                `L ${first.x} ${baseline} Z`,

            fill: `url(#${gradientId})`
        })
    );

    svg.appendChild(
        createSVG("path", {
            d: linePath,
            class: "chart-line"
        })
    );

    const labelInterval = Math.max(
        1,
        Math.ceil(buckets.length / 6)
    );

    coordinates.forEach((point, index) => {
        const circle = createSVG("circle", {
            cx: point.x,
            cy: point.y,
            r: buckets.length > 15 ? 3 : 4,
            class: "chart-point"
        });

        const tooltip = createSVG("title");

        tooltip.textContent =
            `${buckets[index].from} to ` +
            `${buckets[index].to}: ` +
            `${values[index]} spins`;

        circle.appendChild(tooltip);

        svg.appendChild(circle);

        const showLabel =
            index === 0
            || index === buckets.length - 1
            || (
                index % labelInterval === 0
                && index < buckets.length - 1
                    - labelInterval / 2
            );

        if (showLabel) {
            const label = createSVG("text", {
                x: point.x,
                y: height - 15,
                "text-anchor": "middle",
                "font-size": 11
            });

            label.textContent =
                buckets[index].label;

            svg.appendChild(label);
        }
    });

    container.appendChild(svg);

    if (bucketSize > 1) {
        container.appendChild(
            createElement(
                "p",
                "data-note",
                `Activity grouped into ${bucketSize}-day intervals.`
            )
        );
    }

    if (values.every(value => value === 0)) {
        container.appendChild(
            createElement(
                "p",
                "empty-state",
                "No spins recorded during this period."
            )
        );
    }
}


/* 20. REWARD DISTRIBUTION CHARTS */

function renderDistribution(containerId, records) {
    const container = $(containerId);

    container.replaceChildren();

    if (!records.length) {
        showEmptyState(
            container,
            "No rewards recorded during this period."
        );

        return;
    }

    const counts = new Map(
        rewardOrder.map(label => [label, 0])
    );

    records.forEach(spin => {
        counts.set(
            spin.reward_label,
            (counts.get(spin.reward_label) || 0) + 1
        );
    });

    counts.forEach((count, label) => {
        const percentage =
            count / records.length * 100;

        const row = createElement(
            "div",
            "distribution-row"
        );

        const name = createElement(
            "span",
            "distribution-label",
            label
        );

        const track = createElement(
            "div",
            "distribution-track"
        );

        const fill = createElement(
            "div",
            "distribution-fill"
        );

        fill.style.width = `${percentage}%`;

        fill.style.background =
            rewardColors[label] || "#38BDF8";

        track.setAttribute(
            "aria-label",
            `${label}: ${count} spins`
        );

        track.appendChild(fill);

        const value = createElement(
            "span",
            "distribution-value",
            `${percentage.toFixed(1)}%`
        );

        row.title =
            `${count} of ${records.length} spins`;

        row.append(name, track, value);

        container.appendChild(row);
    });
}


/* 21. SECURE CSV EXPORT ENGINE */

function escapeCSV(value) {
    let text = String(value ?? "");

    // Prevent spreadsheet formula injection.
    if (
        /^[\s\uFEFF]*[=+\-@]/.test(text)
        || /^[\t\r\n]/.test(text)
    ) {
        text = "'" + text;
    }

    return `"${text.replace(/"/g, '""')}"`;
}

async function downloadCSV(
    filename,
    headers,
    rows
) {
    if (
        !currentAdmin ||
        !dataReady ||
        isLoading ||
        isFulfilling
    ) {
        return;
    }

    if (!rows.length) {
        window.alert(
            "No records match your selected filters."
        );

        return;
    }

    const version = sessionVersion;

    try {
        await requireAdministrator();

        if (version !== sessionVersion) return;

        const csv = [headers, ...rows]
            .map(row =>
                row.map(escapeCSV).join(",")
            )
            .join("\r\n");

        const blob = new Blob(
            ["\uFEFF", csv],
            {
                type: "text/csv;charset=utf-8;"
            }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;

        link.download =
            `UNCUT-GEMS-${filename}-${localDateKey()}.csv`;

        document.body.appendChild(link);

        link.click();
        link.remove();

        setTimeout(
            () => URL.revokeObjectURL(url),
            1000
        );

        showDashboardMessage(
            "CSV export prepared successfully.",
            "success"
        );

    } catch (error) {
        if (version !== sessionVersion) return;

        showDashboardMessage(
            "Unable to export data. Please sign in again or retry.",
            "error"
        );
    }
}

function exportRewardRecords(records, filename) {
    const headers = [
        "Employee Name",
        "Reward",
        "Points",
        "Gift Card Value (USD)",
        "Spin Type",
        "Awarded At (UTC)",
        "Status",
        "Fulfilled By",
        "Fulfilled At (UTC)",
        "Spin ID"
    ];

    const rows = records.map(spin => [
        getEmployeeName(spin),
        spin.reward_label,
        spin.points || 0,

        (
            Number(spin.gift_card_cents || 0)
            / 100
        ).toFixed(2),

        getSpinType(spin),

        new Date(
            spin.created_at
        ).toISOString(),

        getRewardStatus(spin),

        spin.fulfilled_by
            ? getFulfilledBy(spin)
            : "",

        spin.fulfilled_at || "",
        spin.id
    ]);

    return downloadCSV(
        filename,
        headers,
        rows
    );
}


/* 22. EMPLOYEE CSV EXPORT */

function exportEmployees() {
    const records = getFilteredEmployees();

    const headers = [
        "Employee Name",
        "Total Spins",
        "Spin Sessions",
        "Points Awarded",
        "Gift Card Value (USD)",
        "Pending Rewards",
        "Last Activity (UTC)"
    ];

    const rows = records.map(employee => [
        employee.name,
        employee.spins.length,
        employee.sessions.size,
        employee.points,
        (employee.gifts / 100).toFixed(2),
        employee.pending,

        new Date(
            employee.lastActivity
        ).toISOString()
    ]);

    return downloadCSV(
        "Employee-Directory",
        headers,
        rows
    );
}

function exportEmployeeHistory() {
    const employee = employees.find(
        record => record.id === selectedEmployee
    );

    if (!employee) return;

    const safeName = employee.name
        .replace(/[^a-zA-Z0-9_-]/g, "-")
        .slice(0, 80);

    return exportRewardRecords(
        employee.spins,
        `Employee-History-${safeName}`
    );
}


/* 23. MANAGEMENT REPORT EXPORT */

function exportReport() {
    const range = resolveReportRange();

    const records = getReportRecords();

    if (!records.length) {
        window.alert(
            "No rewards were recorded during this reporting period."
        );

        return;
    }

    const headers = [
        "Period Start",
        "Period End",
        "Reward",
        "Quantity",
        "Distribution (%)",
        "Points Awarded",
        "Gift Card Value (USD)",
        "Pending Rewards",
        "Fulfilled Rewards",
        "Bonus Spins Awarded",
        "Unique Participants"
    ];

    const labels = new Set([
        ...rewardOrder,
        ...records.map(spin => spin.reward_label)
    ]);

    const rows = Array.from(labels).map(label => {
        const matching = records.filter(
            spin => spin.reward_label === label
        );

        return [
            range.from,
            range.to,
            label,
            matching.length,

            (
                matching.length
                / records.length * 100
            ).toFixed(2),

            sumPoints(matching),

            (
                sumGifts(matching) / 100
            ).toFixed(2),

            pendingRewards(matching).length,
            fulfilledRewards(matching).length,
            bonusRewards(matching).length,
            uniqueEmployees(matching)
        ];
    });

    rows.push([
        range.from,
        range.to,
        "TOTAL",
        records.length,
        "100.00",
        sumPoints(records),

        (
            sumGifts(records) / 100
        ).toFixed(2),

        pendingRewards(records).length,
        fulfilledRewards(records).length,
        bonusRewards(records).length,
        uniqueEmployees(records)
    ]);

    return downloadCSV(
        `Management-Report-${range.from}-to-${range.to}`,
        headers,
        rows
    );
}


/* 24. REFRESH AND EXPORT EVENT LISTENERS */

refreshIds.forEach(id => {
    $(id).addEventListener(
        "click",
        async () => {
            if (
                currentAdmin
                && !isLoading
                && !isFulfilling
            ) {
                const refreshed =
                    await loadDashboard();

                if (refreshed && currentAdmin) {
                    showDashboardMessage(
                        "Rewards data refreshed successfully.",
                        "success"
                    );
                }
            }
        }
    );
});

$("export-csv").addEventListener(
    "click",
    () => exportRewardRecords(
        allSpins,
        "All-Rewards"
    )
);

$("employees-export").addEventListener(
    "click",
    exportEmployees
);

$("rewards-export").addEventListener(
    "click",
    () => exportRewardRecords(
        getFilteredRewards(),
        "Filtered-Rewards"
    )
);

$("reports-export").addEventListener(
    "click",
    exportReport
);

$("employee-detail-export").addEventListener(
    "click",
    exportEmployeeHistory
);


/* 25. ADMINISTRATOR SIGN OUT */

$("logout-button").addEventListener(
    "click",
    async () => {
        if (isSigningOut) return;

        isSigningOut = true;

        $("logout-button").disabled = true;

        // Remove private information immediately.
        showLoginScreen();

        $("login-button").disabled = true;

        try {
            const { error } =
                await supabase.auth.signOut({
                    scope: "local"
                });

            if (error) throw error;

            $("username").value = "";

            showLoginMessage(
                "You have been signed out successfully.",
                "success"
            );

            isSigningOut = false;

            $("login-button").disabled = false;

            $("username").focus();

        } catch (error) {
            showLoginMessage(
                "Unable to confirm sign-out. " +
                "Please close this browser tab.",
                "error"
            );
        }
    }
);


/* 26. AUTHENTICATION STATE MONITORING */

supabase.auth.onAuthStateChange(event => {
    if (event === "SIGNED_OUT" && currentAdmin) {
        showLoginScreen();

        showLoginMessage(
            "Your session has ended. Please sign in again."
        );
    }
});


/* 27. APPLICATION INITIALIZATION */

function initialize() {
    showLoginScreen();

    $("login-button").disabled = false;

    console.info(
        "💎 UNCUT GEMS | Premium Management Edition v3.3"
    );

    console.info(
        "[UNCUT GEMS] Administrator authentication initialized."
    );

    console.info(
        "[UNCUT GEMS] Employee Directory initialized."
    );

    console.info(
        "[UNCUT GEMS] Reward Management initialized."
    );

    console.info(
        "[UNCUT GEMS] Reports & Analytics initialized."
    );
}

initialize();


/* =========================================================
   END OF UNCUT GEMS
   PREMIUM MANAGEMENT EDITION v3.3
   ========================================================= */