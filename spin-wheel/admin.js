
/* =========================================================
   UNCUT GEMS
   PREMIUM MANAGEMENT EDITION v3.2
   Authentication + Management Dashboard
   ========================================================= */


/* =========================================================
   01. SUPABASE CONFIGURATION
   ========================================================= */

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

const PAGE_SIZE = 500;

const RECENT_REWARDS_LIMIT = 25;


/* =========================================================
   02. DOM REFERENCES
   ========================================================= */

const $ = (id) => document.getElementById(id);

const loginScreen = $("login-screen");
const dashboardScreen = $("dashboard-screen");

const loginForm = $("login-form");
const usernameInput = $("username");
const passwordInput = $("password");

const loginButton = $("login-button");
const loginMessage = $("login-message");

const togglePassword = $("toggle-password");

const logoutButton = $("logout-button");

const adminName = $("admin-name");
const adminAvatar = $("admin-avatar");
const welcomeMessage = $("welcome-message");

const connectionIndicator = $("connection-indicator");
const connectionLabel = $("connection-label");

const totalSpins = $("total-spins");
const totalPoints = $("total-points");
const totalGiftCards = $("total-gift-cards");
const totalEmployees = $("total-employees");

const engagementChart = $("engagement-chart");
const rewardDistribution = $("reward-distribution");

const rewardsTableBody = $("rewards-table-body");

const refreshButton = $("refresh-data");
const exportButton = $("export-csv");

const dashboardMessage = $("dashboard-message");


/* =========================================================
   03. APPLICATION STATE
   ========================================================= */

let currentAdmin = null;

let allSpins = [];

let isAuthenticating = false;

let isLoading = false;

let isFulfilling = false;

let sessionVersion = 0;


/* =========================================================
   04. REWARD DESIGN SYSTEM
   ========================================================= */

const rewardColors = {

    "5 Points": "#00C9C0",

    "10 Points": "#B04DFA",

    "15 Points": "#FFB21C",

    "20 Points": "#F63DA4",

    "$5 Gift Card": "#248BFF",

    "Bonus Spin": "#7955FF"

};

const rewardOrder = [

    "5 Points",

    "10 Points",

    "15 Points",

    "20 Points",

    "$5 Gift Card",

    "Bonus Spin"

];


/* =========================================================
   05. FORMATTING UTILITIES
   ========================================================= */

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

    return dateFormatter.format(new Date(value));

}

function getEmployeeName(spin) {

    return spin.spin_sessions?.employee_name
        || "Unknown employee";

}

function getRewardStatus(spin) {

    if (spin.segment_index === 1) {

        return "Bonus";

    }

    return spin.fulfilled_at
        ? "Fulfilled"
        : "Pending";

}


/* =========================================================
   06. STATUS MESSAGES
   ========================================================= */

function showMessage(element, message, type = "") {

    element.textContent = message;

    element.classList.remove("error", "success");

    if (type) {

        element.classList.add(type);

    }

    element.hidden = !message;

}

function showLoginMessage(message, type = "") {

    showMessage(loginMessage, message, type);

}

function showDashboardMessage(message, type = "") {

    showMessage(dashboardMessage, message, type);

}

function setConnectionStatus(status) {

    connectionIndicator.classList.remove(
        "online",
        "offline"
    );

    switch (status) {

        case "online":

            connectionIndicator.classList.add("online");

            connectionLabel.textContent =
                "Database connected";

            break;

        case "offline":

            connectionIndicator.classList.add("offline");

            connectionLabel.textContent =
                "Connection unavailable";

            break;

        default:

            connectionLabel.textContent =
                "Connecting...";

    }

}


/* =========================================================
   07. SAFE DOM CREATION
   ========================================================= */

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

function showEmptyState(container, message) {

    container.replaceChildren(
        createElement("p", "empty-state", message)
    );

}


/* =========================================================
   08. PASSWORD VISIBILITY
   ========================================================= */

function resetPasswordVisibility() {

    passwordInput.type = "password";

    togglePassword.setAttribute(
        "aria-pressed",
        "false"
    );

    togglePassword.setAttribute(
        "aria-label",
        "Show password"
    );

}

togglePassword.addEventListener("click", () => {

    const isVisible =
        passwordInput.type === "text";

    passwordInput.type =
        isVisible ? "password" : "text";

    togglePassword.setAttribute(
        "aria-pressed",
        String(!isVisible)
    );

    togglePassword.setAttribute(
        "aria-label",
        isVisible
            ? "Show password"
            : "Hide password"
    );

});


/* =========================================================
   09. ADMINISTRATOR AUTHORIZATION
   ========================================================= */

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

    return verifyAdministrator(data.user.id);

}


/* =========================================================
   10. LOGIN SCREEN
   ========================================================= */

function clearDashboard() {

    allSpins = [];

    adminName.textContent = "";

    adminAvatar.textContent = "";

    welcomeMessage.textContent = "Welcome back.";

    totalSpins.textContent = "—";

    totalPoints.textContent = "—";

    totalGiftCards.textContent = "—";

    totalEmployees.textContent = "—";

    rewardsTableBody.replaceChildren();

    showEmptyState(
        engagementChart,
        "Awaiting rewards data..."
    );

    showEmptyState(
        rewardDistribution,
        "Awaiting rewards data..."
    );

    refreshButton.disabled = true;

    exportButton.disabled = true;

    showDashboardMessage("");

    setConnectionStatus("connecting");

}

function showLoginScreen() {

    sessionVersion++;

    currentAdmin = null;

    isLoading = false;

    isFulfilling = false;

    dashboardScreen.hidden = true;

    clearDashboard();

    loginScreen.hidden = false;

    loginButton.disabled = isAuthenticating;

    usernameInput.disabled = isAuthenticating;

    passwordInput.disabled = isAuthenticating;

    logoutButton.disabled = false;

    passwordInput.value = "";

    resetPasswordVisibility();

}

function setLoginLoading(loading) {

    isAuthenticating = loading;

    loginButton.disabled = loading;

    usernameInput.disabled = loading;

    passwordInput.disabled = loading;

    togglePassword.disabled = loading;

    loginButton.querySelector("span").textContent =
        loading
            ? "Verifying credentials..."
            : "Sign in to dashboard";

}


/* =========================================================
   11. ADMINISTRATOR LOGIN
   ========================================================= */

loginForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    if (isAuthenticating || currentAdmin) {

        return;

    }

    const username = usernameInput.value

        .trim()

        .toLowerCase();

    const password = passwordInput.value;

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

        // Convert the username into its internal
        // Supabase authentication alias.

        const email =
            `${username}@${ADMIN_DOMAIN}`;

        const { data, error } =
            await supabase.auth.signInWithPassword({

                email,

                password

            });

        passwordInput.value = "";

        if (error || !data.user || !data.session) {

            throw new Error(
                "Incorrect username or password."
            );

        }

        // Authentication alone is not enough.
        // Verify membership in the private admins table.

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
                || "Unable to sign in. Please try again.",

            "error"

        );

    } finally {

        setLoginLoading(false);

        passwordInput.value = "";

        resetPasswordVisibility();

    }

});


/* =========================================================
   12. OPEN PRIVATE DASHBOARD
   ========================================================= */

async function openDashboard(administrator) {

    sessionVersion++;

    currentAdmin = administrator;

    adminName.textContent =
        administrator.display_name;

    adminAvatar.textContent =
        administrator.display_name.charAt(0).toUpperCase();

    welcomeMessage.textContent =
        `Welcome back, ${administrator.display_name}.`;

    loginScreen.hidden = true;

    dashboardScreen.hidden = false;

    showLoginMessage("");

    await loadDashboard();

}


/* =========================================================
   13. RETRIEVE ALL RECORDED SPINS

   Pagination prevents the default database row limit
   from silently truncating dashboard totals.
   ========================================================= */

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

                offset + PAGE_SIZE - 1

            );

        if (error) {

            throw error;

        }

        records.push(...data);

        if (data.length < PAGE_SIZE) {

            break;

        }

        offset += PAGE_SIZE;

    }

    return records;

}


/* =========================================================
   14. DASHBOARD DATA LOADING
   ========================================================= */

async function loadDashboard() {

    if (!currentAdmin || isLoading) {

        return;

    }

    const version = sessionVersion;

    isLoading = true;

    refreshButton.disabled = true;

    exportButton.disabled = true;

    setConnectionStatus("connecting");

    showDashboardMessage("");

    try {

        const administrator =
            await requireAdministrator();

        if (version !== sessionVersion) {

            return;

        }

        currentAdmin = administrator;

        const records =
            await fetchAllSpins(version);

        if (version !== sessionVersion) {

            return;

        }

        allSpins = records;

        renderStatistics();

        renderEngagementChart();

        renderRewardDistribution();

        renderRecentRewards();

        setConnectionStatus("online");

        exportButton.disabled =
            allSpins.length === 0;

    } catch (error) {

        if (version !== sessionVersion) {

            return;

        }

        console.error(
            "[UNCUT GEMS] Dashboard load failed:",
            error.message
        );

        clearDashboard();

        setConnectionStatus("offline");

        showDashboardMessage(

            "Unable to load rewards data. " +
            "Please refresh or sign in again.",

            "error"

        );

    } finally {

        if (version === sessionVersion) {

            isLoading = false;

            refreshButton.disabled = false;

        }

    }

}


/* =========================================================
   15. KEY PERFORMANCE INDICATORS
   ========================================================= */

function renderStatistics() {

    const points = allSpins.reduce(

        (total, spin) =>

            total + Number(spin.points || 0),

        0

    );

    const giftCards = allSpins.reduce(

        (total, spin) =>

            total + Number(spin.gift_card_cents || 0),

        0

    );

    const employees = new Set(

        allSpins

            .map(spin =>
                spin.spin_sessions?.employee_id
            )

            .filter(Boolean)

    );

    totalSpins.textContent =
        formatNumber(allSpins.length);

    totalPoints.textContent =
        formatNumber(points);

    totalGiftCards.textContent =
        formatCurrency(giftCards);

    totalEmployees.textContent =
        formatNumber(employees.size);

}


/* =========================================================
   16. EMPLOYEE ENGAGEMENT CHART

   Last seven calendar days in the browser's local
   time zone, including today.
   ========================================================= */

function localDateKey(date) {

    const year = date.getFullYear();

    const month = String(
        date.getMonth() + 1
    ).padStart(2, "0");

    const day = String(
        date.getDate()
    ).padStart(2, "0");

    return `${year}-${month}-${day}`;

}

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

function renderEngagementChart() {

    engagementChart.replaceChildren();

    const today = new Date();

    today.setHours(0, 0, 0, 0);

    const days = [];

    const counts = new Map();

    for (let i = 6; i >= 0; i--) {

        const date = new Date(today);

        date.setDate(today.getDate() - i);

        const key = localDateKey(date);

        days.push({

            key,

            label: date.toLocaleDateString(

                "en-US",

                {
                    month: "short",
                    day: "numeric"
                }

            )

        });

        counts.set(key, 0);

    }

    allSpins.forEach(spin => {

        const key = localDateKey(
            new Date(spin.created_at)
        );

        if (counts.has(key)) {

            counts.set(
                key,
                counts.get(key) + 1
            );

        }

    });

    const values = days.map(
        day => counts.get(day.key)
    );

    const maxValue = Math.max(

        4,

        Math.ceil(Math.max(...values) / 4) * 4

    );

    const width = 600;

    const height = 240;

    const left = 40;

    const right = 20;

    const top = 24;

    const bottom = 42;

    const plotWidth = width - left - right;

    const plotHeight = height - top - bottom;

    const baseline = top + plotHeight;

    const svg = createSVG("svg", {

        viewBox: `0 0 ${width} ${height}`,

        role: "img",

        "aria-label":

            "Recorded spins over the last seven days: " +

            days.map(

                (day, i) =>
                    `${day.label}: ${values[i]}`

            ).join(", ")

    });

    // Horizontal grid lines and axis labels.

    for (let i = 0; i <= 4; i++) {

        const y = top + (plotHeight / 4) * i;

        const label = maxValue - (maxValue / 4) * i;

        svg.appendChild(

            createSVG("line", {

                x1: left,

                y1: y,

                x2: width - right,

                y2: y,

                class: "chart-grid-line"

            })

        );

        const text = createSVG("text", {

            x: left - 10,

            y: y + 4,

            "text-anchor": "end",

            "font-size": 11

        });

        text.textContent = label;

        svg.appendChild(text);

    }

    const coordinates = values.map(

        (value, index) => ({

            x: left + (plotWidth / 6) * index,

            y: baseline -
                (value / maxValue) * plotHeight

        })

    );

    const linePath = coordinates.map(

        (point, index) =>

            `${index === 0 ? "M" : "L"} ` +

            `${point.x} ${point.y}`

    ).join(" ");

    const first = coordinates[0];

    const last = coordinates[coordinates.length - 1];

    const areaPath =

        `${linePath} ` +

        `L ${last.x} ${baseline} ` +

        `L ${first.x} ${baseline} Z`;

    const defs = createSVG("defs");

    const gradient = createSVG("linearGradient", {

        id: "engagement-gradient",

        x1: "0%",

        y1: "0%",

        x2: "0%",

        y2: "100%"

    });

    gradient.appendChild(

        createSVG("stop", {

            offset: "0%",

            "stop-color": "#38BDF8",

            "stop-opacity": "0.22"

        })

    );

    gradient.appendChild(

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

            d: areaPath,

            fill: "url(#engagement-gradient)"

        })

    );

    svg.appendChild(

        createSVG("path", {

            d: linePath,

            class: "chart-line"

        })

    );

    coordinates.forEach((point, index) => {

        const circle = createSVG("circle", {

            cx: point.x,

            cy: point.y,

            r: 4,

            class: "chart-point"

        });

        const tooltip = createSVG("title");

        tooltip.textContent =

            `${days[index].label}: ` +

            `${values[index]} spins`;

        circle.appendChild(tooltip);

        svg.appendChild(circle);

        const dateLabel = createSVG("text", {

            x: point.x,

            y: height - 15,

            "text-anchor": "middle",

            "font-size": 11

        });

        dateLabel.textContent =
            days[index].label;

        svg.appendChild(dateLabel);

    });

    engagementChart.appendChild(svg);

    if (values.every(value => value === 0)) {

        engagementChart.appendChild(

            createElement(

                "p",

                "empty-state",

                "No spins recorded in the last seven days."

            )

        );

    }

}


/* =========================================================
   17. REWARD DISTRIBUTION
   ========================================================= */

function renderRewardDistribution() {

    rewardDistribution.replaceChildren();

    if (!allSpins.length) {

        showEmptyState(

            rewardDistribution,

            "No rewards have been recorded yet."

        );

        return;

    }

    const counts = new Map(

        rewardOrder.map(label => [label, 0])

    );

    allSpins.forEach(spin => {

        const label = spin.reward_label;

        counts.set(

            label,

            (counts.get(label) || 0) + 1

        );

    });

    counts.forEach((count, label) => {

        const percentage =

            (count / allSpins.length) * 100;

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

        fill.style.width =
            `${percentage}%`;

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

            `${count} of ${allSpins.length} spins`;

        row.append(name, track, value);

        rewardDistribution.appendChild(row);

    });

}


/* =========================================================
   18. RECENT REWARDS TABLE
   ========================================================= */

function renderRecentRewards() {

    rewardsTableBody.replaceChildren();

    if (!allSpins.length) {

        const row = document.createElement("tr");

        const cell = document.createElement("td");

        cell.colSpan = 6;

        cell.appendChild(

            createElement(

                "p",

                "empty-state",

                "No employee rewards have been recorded yet."

            )

        );

        row.appendChild(cell);

        rewardsTableBody.appendChild(row);

        return;

    }

    const recentSpins = allSpins.slice(

        0,

        RECENT_REWARDS_LIMIT

    );

    recentSpins.forEach(spin => {

        const row = document.createElement("tr");

        const status = getRewardStatus(spin);

        const employeeCell = createElement(

            "td",

            "",

            getEmployeeName(spin)

        );

        const rewardCell = createElement(

            "td",

            "",

            spin.reward_label

        );

        rewardCell.style.color =

            rewardColors[spin.reward_label]

            || "#CBD5E1";

        const spinTypeCell = createElement(

            "td",

            "",

            spin.spin_number === 2

                ? "Bonus Spin"

                : "Initial Spin"

        );

        const dateCell = createElement(

            "td",

            "",

            formatDate(spin.created_at)

        );

        const statusCell = document.createElement("td");

        const statusBadge = createElement(

            "span",

            `status-badge ${status.toLowerCase()}`,

            status

        );

        statusCell.appendChild(statusBadge);

        const actionCell = document.createElement("td");

        if (status === "Pending") {

            const button = createElement(

                "button",

                "fulfill-button",

                "Mark Fulfilled"

            );

            button.type = "button";

            button.disabled = isFulfilling;

            button.addEventListener(

                "click",

                () => fulfillReward(spin, button)

            );

            actionCell.appendChild(button);

        } else {

            actionCell.textContent = "—";

        }

        row.append(

            employeeCell,

            rewardCell,

            spinTypeCell,

            dateCell,

            statusCell,

            actionCell

        );

        rewardsTableBody.appendChild(row);

    });

}


/* =========================================================
   19. REWARD FULFILLMENT

   Records that an administrator has manually delivered
   a reward. Does not automatically issue gift cards
   or transfer points into another system.
   ========================================================= */

async function fulfillReward(spin, button) {

    if (

        !currentAdmin ||

        isFulfilling ||

        isLoading ||

        spin.fulfilled_at ||

        spin.segment_index === 1

    ) {

        return;

    }

    const confirmed = window.confirm(

        `Mark ${spin.reward_label} for ` +

        `${getEmployeeName(spin)} as fulfilled?\n\n` +

        "Only confirm if the reward has already " +

        "been delivered."

    );

    if (!confirmed) {

        return;

    }

    const version = sessionVersion;

    isFulfilling = true;

    button.disabled = true;

    button.textContent = "Saving...";

    refreshButton.disabled = true;

    exportButton.disabled = true;

    try {

        const administrator =
            await requireAdministrator();

        if (version !== sessionVersion) {

            return;

        }

        const { data, error } = await supabase

            .from("spins")

            .update({

                fulfilled_at:
                    new Date().toISOString(),

                fulfilled_by:
                    administrator.user_id

            })

            .eq("id", spin.id)

            .is("fulfilled_at", null)

            .neq("segment_index", 1)

            .select("id, fulfilled_at, fulfilled_by")

            .maybeSingle();

        if (error) {

            throw error;

        }

        if (version !== sessionVersion) {

            return;

        }

        if (!data) {

            await loadDashboard();

            showDashboardMessage(

                "This reward may already have been " +

                "fulfilled by another administrator."

            );

            return;

        }

        await loadDashboard();

        if (version === sessionVersion) {

            showDashboardMessage(

                `${spin.reward_label} for ` +

                `${getEmployeeName(spin)} ` +

                "has been marked as fulfilled.",

                "success"

            );

        }

    } catch (error) {

        if (version !== sessionVersion) {

            return;

        }

        console.error(

            "[UNCUT GEMS] Fulfillment failed:",

            error.message

        );

        showDashboardMessage(

            "Unable to update reward status. " +

            "Please refresh and try again.",

            "error"

        );

    } finally {

        if (version === sessionVersion) {

            isFulfilling = false;

            refreshButton.disabled = false;

            exportButton.disabled =
                allSpins.length === 0;

            renderRecentRewards();

        }

    }

}


/* =========================================================
   20. CSV EXPORT

   Escapes CSV values and neutralizes spreadsheet
   formulas in user-entered employee names.
   ========================================================= */

function escapeCSV(value) {

    let text = String(value ?? "");

    if (/^[\s\uFEFF]*[=+\-@]/.test(text) ||

        /^[\t\r\n]/.test(text)) {

        text = "'" + text;

    }

    return `"${text.replace(/"/g, '""')}"`;

}

async function exportCSV() {

    if (

        !currentAdmin ||

        !allSpins.length ||

        isLoading ||

        isFulfilling

    ) {

        return;

    }

    const version = sessionVersion;

    exportButton.disabled = true;

    try {

        await requireAdministrator();

        if (version !== sessionVersion) {

            return;

        }

        const headers = [

            "Employee Name",

            "Reward",

            "Points",

            "Gift Card Value (USD)",

            "Spin Type",

            "Date and Time (UTC)",

            "Status",

            "Fulfilled At (UTC)",

            "Spin ID",

            "Session ID"

        ];

        const rows = allSpins.map(spin => [

            getEmployeeName(spin),

            spin.reward_label,

            spin.points || 0,

            (
                Number(spin.gift_card_cents || 0)
                / 100
            ).toFixed(2),

            spin.spin_number === 2

                ? "Bonus Spin"

                : "Initial Spin",

            new Date(spin.created_at).toISOString(),

            getRewardStatus(spin),

            spin.fulfilled_at || "",

            spin.id,

            spin.session_id

        ]);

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

            `UNCUT-GEMS-Rewards-${localDateKey(new Date())}.csv`;

        document.body.appendChild(link);

        link.click();

        link.remove();

        setTimeout(

            () => URL.revokeObjectURL(url),

            1000

        );

        showDashboardMessage(

            "Rewards CSV export prepared successfully.",

            "success"

        );

    } catch (error) {

        showDashboardMessage(

            "Unable to export rewards. " +

            "Please sign in again or retry.",

            "error"

        );

    } finally {

        if (version === sessionVersion) {

            exportButton.disabled =
                allSpins.length === 0;

        }

    }

}


/* =========================================================
   21. MANUAL DATA REFRESH
   ========================================================= */

refreshButton.addEventListener("click", async () => {

    if (!isFulfilling) {

        await loadDashboard();

    }

});

exportButton.addEventListener("click", exportCSV);


/* =========================================================
   22. ADMINISTRATOR SIGN OUT
   ========================================================= */

logoutButton.addEventListener("click", async () => {

    logoutButton.disabled = true;

    // Immediately remove private data from the screen.

    showLoginScreen();

    loginButton.disabled = true;

    try {

        const { error } =
            await supabase.auth.signOut({

                scope: "local"

            });

        if (error) {

            throw error;

        }

        usernameInput.value = "";

        showLoginMessage(

            "You have been signed out successfully.",

            "success"

        );

    } catch (error) {

        showLoginMessage(

            "Unable to confirm sign-out. " +

            "Please close this browser tab.",

            "error"

        );

        return;

    }

    loginButton.disabled = false;

    usernameInput.focus();

});


/* =========================================================
   23. AUTHENTICATION STATE MONITORING
   ========================================================= */

supabase.auth.onAuthStateChange((event) => {

    if (event === "SIGNED_OUT" && currentAdmin) {

        showLoginScreen();

        showLoginMessage(

            "Your session has ended. Please sign in again."

        );

    }

});


/* =========================================================
   24. INITIALIZATION
   ========================================================= */

function initialize() {

    showLoginScreen();

    loginButton.disabled = false;

    console.info(

        "UNCUT GEMS | Premium Management Edition v3.2"

    );

    console.info(

        "Administrator authentication initialized."

    );

}

initialize();


/* =========================================================
   END OF UNCUT GEMS
   PREMIUM MANAGEMENT EDITION v3.2
   ========================================================= */
