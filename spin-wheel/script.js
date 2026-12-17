
/* =========================================================
   UNCUT GEMS
   PREMIUM EDITION v3.1.1
   Seamless Supabase Integration
   ========================================================= */


/* =========================================================
   01. SUPABASE CONFIGURATION
   ========================================================= */

const SPIN_API_URL =
    "https://fbbxowdqjowoizmdffdl.supabase.co/functions/v1/spin";

let sessionId = null;


/* =========================================================
   02. DOM ELEMENTS
   ========================================================= */

const canvas = document.getElementById("wheel");
const ctx = canvas.getContext("2d");

const form = document.getElementById("spin-form");
const employeeInput = document.getElementById("employee");
const spinButton = document.getElementById("spin-button");
const resetButton = document.getElementById("reset");
const result = document.getElementById("result");
const hint = document.getElementById("hint");


/* =========================================================
   03. BRILLIANT GEMSTONE PRIZES
   ========================================================= */

const prizes = [
    {
        label: "10 Points",
        color: "#FF365D",
        points: 10
    },
    {
        label: "Bonus Spin",
        color: "#7955FF",
        bonus: true
    },
    {
        label: "5 Points",
        color: "#00C9C0",
        points: 5
    },
    {
        label: "10 Points",
        color: "#B04DFA",
        points: 10
    },
    {
        label: "15 Points",
        color: "#FFB21C",
        points: 15
    },
    {
        label: "20 Points",
        color: "#F63DA4",
        points: 20
    },
    {
        label: "$5 Gift Card",
        color: "#248BFF",
        giftCard: 5
    },
    {
        label: "5 Points",
        color: "#20D477",
        points: 5
    }
];


/* =========================================================
   04. WHEEL CONFIGURATION
   ========================================================= */

const size = canvas.width;
const center = size / 2;
const radius = center - 2;

const fullCircle = Math.PI * 2;
const segmentAngle = fullCircle / prizes.length;

const spinDuration = 4000;
const minimumRotations = 5;


/* =========================================================
   05. APPLICATION STATE
   ========================================================= */

let rotation = 0;
let isSpinning = false;
let bonusAvailable = false;
let sessionComplete = false;
let employeeName = "";


/* =========================================================
   06. DRAW THE WHEEL
   ========================================================= */

function drawWheel() {

    ctx.clearRect(0, 0, size, size);

    prizes.forEach((prize, index) => {

        const startAngle =
            index * segmentAngle - Math.PI / 2;

        const endAngle =
            startAngle + segmentAngle;

        const middleAngle =
            startAngle + segmentAngle / 2;

        const isLocked =
            bonusAvailable && prize.bonus;

        // Draw gemstone segment.

        ctx.beginPath();
        ctx.moveTo(center, center);

        ctx.arc(
            center,
            center,
            radius,
            startAngle,
            endAngle
        );

        ctx.closePath();

        ctx.fillStyle = isLocked
            ? "#475569"
            : prize.color;

        ctx.fill();

        // Platinum segment dividers.

        ctx.strokeStyle = "rgba(255,255,255,0.60)";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Prize labels.

        ctx.save();

        ctx.translate(center, center);
        ctx.rotate(middleAngle);
        ctx.translate(radius * 0.66, 0);

        if (index >= 4) {
            ctx.rotate(Math.PI);
        }

        ctx.font =
            '800 30px "Plus Jakarta Sans", sans-serif';

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        ctx.fillStyle = isLocked
            ? "#CBD5E1"
            : [2, 4, 7].includes(index)
                ? "#102033"
                : "#FFFFFF";

        ctx.fillText(
            isLocked ? "LOCKED" : prize.label,
            0,
            0,
            radius * 0.58
        );

        ctx.restore();

    });

    drawCenterpiece();

}


/* =========================================================
   07. PREMIUM DIAMOND CENTERPIECE
   ========================================================= */

function drawCenterpiece() {

    ctx.save();
    ctx.translate(center, center);

    // Metallic platinum rim.

    const metallicGradient =
        ctx.createLinearGradient(-68, -68, 68, 68);

    metallicGradient.addColorStop(0, "#FFFFFF");
    metallicGradient.addColorStop(0.35, "#91A5BB");
    metallicGradient.addColorStop(0.65, "#E2E8F0");
    metallicGradient.addColorStop(1, "#8096B0");

    ctx.beginPath();
    ctx.arc(0, 0, 68, 0, fullCircle);
    ctx.fillStyle = metallicGradient;
    ctx.fill();

    // Midnight inner circle.

    ctx.beginPath();
    ctx.arc(0, 0, 57, 0, fullCircle);
    ctx.fillStyle = "#0C182A";
    ctx.fill();

    // Diamond outline.

    ctx.strokeStyle = "#A5E5FA";
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";

    ctx.beginPath();

    ctx.moveTo(-36, -15);
    ctx.lineTo(-20, -33);
    ctx.lineTo(20, -33);
    ctx.lineTo(36, -15);
    ctx.lineTo(0, 31);
    ctx.closePath();

    ctx.stroke();

    // Diamond facets.

    ctx.beginPath();

    ctx.moveTo(-36, -15);
    ctx.lineTo(36, -15);

    ctx.moveTo(-20, -33);
    ctx.lineTo(-12, -15);
    ctx.lineTo(0, 31);

    ctx.moveTo(20, -33);
    ctx.lineTo(12, -15);
    ctx.lineTo(0, 31);

    ctx.moveTo(-12, -15);
    ctx.lineTo(0, -33);
    ctx.lineTo(12, -15);

    ctx.stroke();

    ctx.restore();

}


/* =========================================================
   08. AUTOMATIC SUPABASE SPIN REQUEST
   ========================================================= */

async function requestSpin(wasBonusSpin) {

    // Create one unique session per employee entry.
    // Preserve the session ID during retries.

    if (!sessionId) {

        sessionId = crypto.randomUUID();

    }

    const requestBody = {

        session_id: sessionId,

        spin_number: wasBonusSpin ? 2 : 1,

        name: wasBonusSpin ? null : employeeName

    };

    const controller = new AbortController();

    const timeout = setTimeout(() => {

        controller.abort();

    }, 20000);

    console.info(
        "[UNCUT GEMS] Requesting spin from Supabase."
    );

    try {

        // No access codes.
        // No employee authentication.
        // No secret keys stored in the frontend.

        const response = await fetch(SPIN_API_URL, {

            method: "POST",

            headers: {

                "Content-Type": "application/json"

            },

            body: JSON.stringify(requestBody),

            signal: controller.signal

        });

        console.info(
            "[UNCUT GEMS] Server response:",
            response.status
        );

        let data;

        try {

            data = await response.json();

        } catch {

            throw new Error(
                "Unexpected server response. Please retry."
            );

        }

        // Handle temporary rate limiting.

        if (response.status === 429) {

            throw new Error(
                "The wheel is busy. " +
                "Please wait a minute and try again."
            );

        }

        // Handle unsuccessful requests.

        if (!response.ok) {

            throw new Error(
                data?.error ||
                "Unable to connect to rewards. Please retry."
            );

        }

        // Verify the returned session.

        if (!data || data.session_id !== sessionId) {

            throw new Error(
                "Unable to verify your spin session."
            );

        }

        const winningIndex = data.segment_index;

        // Verify the returned prize segment.

        if (
            !Number.isInteger(winningIndex) ||
            winningIndex < 0 ||
            winningIndex >= prizes.length
        ) {

            throw new Error(
                "Invalid reward received."
            );

        }

        const winningPrize = prizes[winningIndex];

        // Confirm that the server and wheel agree.

        if (
            data.label !== winningPrize.label ||
            data.bonus !== Boolean(winningPrize.bonus) ||
            data.points !== (winningPrize.points || 0) ||
            data.gift_card_cents !==
                (winningPrize.giftCard || 0) * 100
        ) {

            throw new Error(
                "Reward configuration mismatch."
            );

        }

        // Prevent consecutive bonus spins.

        if (wasBonusSpin && winningPrize.bonus) {

            throw new Error(
                "Invalid bonus reward received."
            );

        }

        console.info(
            "[UNCUT GEMS] Reward confirmed:",
            winningPrize.label
        );

        return {

            winningIndex,

            winningPrize

        };

    } catch (error) {

        if (error.name === "AbortError") {

            throw new Error(
                "Connection timed out. Please retry."
            );

        }

        if (error instanceof TypeError) {

            throw new Error(
                "Unable to connect to rewards. " +
                "Please check your connection and retry."
            );

        }

        throw error;

    } finally {

        clearTimeout(timeout);

    }

}


/* =========================================================
   09. PREMIUM WHEEL ANIMATION
   ========================================================= */

function animateSpin(winningIndex, onComplete) {

    const segmentDegrees = 360 / prizes.length;

    const winningCenter =
        winningIndex * segmentDegrees +
        segmentDegrees / 2;

    const targetRotation =
        (360 - winningCenter) % 360;

    const currentRotation =
        ((rotation % 360) + 360) % 360;

    const additionalRotation =
        (targetRotation - currentRotation + 360) % 360;

    const startingRotation = rotation;

    const finalRotation =
        rotation +
        minimumRotations * 360 +
        additionalRotation;

    const distance =
        finalRotation - startingRotation;

    const startTime = performance.now();

    function animate(currentTime) {

        const elapsed = currentTime - startTime;

        const progress = Math.min(
            elapsed / spinDuration,
            1
        );

        // Smooth quartic ease-out.

        const easedProgress =
            1 - Math.pow(1 - progress, 4);

        rotation =
            startingRotation +
            distance * easedProgress;

        canvas.style.transform =
            `rotate(${rotation}deg)`;

        if (progress < 1) {

            requestAnimationFrame(animate);

        } else {

            rotation = finalRotation;

            canvas.style.transform =
                `rotate(${rotation}deg)`;

            onComplete();

        }

    }

    requestAnimationFrame(animate);

}


/* =========================================================
   10. HANDLE EMPLOYEE SPIN
   ========================================================= */

async function handleSpin(event) {

    event.preventDefault();

    if (isSpinning || sessionComplete) {
        return;
    }

    const wasBonusSpin = bonusAvailable;

    // Capture the employee name once per session.

    if (!wasBonusSpin && !sessionId) {

        employeeName = employeeInput.value.trim();

        if (!employeeName) {

            result.textContent =
                "Please enter your full name.";

            employeeInput.focus();

            return;

        }

        if (employeeName.length > 100) {

            result.textContent =
                "Please enter a shorter name.";

            return;

        }

    }

    // Prevent duplicate clicks.

    isSpinning = true;

    employeeInput.disabled = true;
    spinButton.disabled = true;
    resetButton.hidden = true;

    spinButton.textContent =
        "GETTING READY...";

    result.textContent =
        `Good luck, ${employeeName}!`;

    hint.textContent =
        "Preparing your reward...";

    try {

        // Automatically request and record the reward.

        const {
            winningIndex,
            winningPrize
        } = await requestSpin(wasBonusSpin);

        spinButton.textContent =
            "SPINNING...";

        hint.textContent =
            "Your chance to shine!";

        // Animate to the server-confirmed prize.

        animateSpin(winningIndex, () => {

            isSpinning = false;

            // Bonus spin awarded.

            if (winningPrize.bonus) {

                bonusAvailable = true;

                result.textContent =
                    "✦ You won a Bonus Spin!";

                spinButton.textContent =
                    "✦ USE BONUS SPIN";

                spinButton.disabled = false;

                hint.textContent =
                    "One extra chance! " +
                    "The bonus segment is now locked.";

                drawWheel();

                return;

            }

            // Final reward awarded.

            sessionComplete = true;

            result.textContent =
                `Congratulations! You won ${winningPrize.label}!`;

            spinButton.hidden = true;
            resetButton.hidden = false;

            hint.textContent =
                "Reward recorded. Thank you for playing!";

            console.info(
                "[UNCUT GEMS] Session complete."
            );

        });

    } catch (error) {

        isSpinning = false;

        spinButton.disabled = false;

        result.textContent =
            error.message || "Something went wrong.";

        console.error(
            "[UNCUT GEMS] Spin failed:",
            error.message
        );

        // Preserve the original session for safe retries.

        if (sessionId) {

            employeeInput.disabled = true;

            spinButton.textContent =
                "✦ RETRY SPIN";

            hint.textContent =
                "Retry to recover your reward.";

        } else {

            employeeInput.disabled = false;

            spinButton.textContent =
                "✦ SPIN THE WHEEL";

            hint.textContent =
                "Please try again.";

        }

    }

}


/* =========================================================
   11. FINISH AND RESET
   ========================================================= */

function resetSession() {

    if (isSpinning || !sessionComplete) {
        return;
    }

    rotation = 0;

    isSpinning = false;
    bonusAvailable = false;
    sessionComplete = false;

    employeeName = "";
    sessionId = null;

    canvas.style.transform =
        "rotate(0deg)";

    employeeInput.value = "";
    employeeInput.disabled = false;

    spinButton.hidden = false;
    spinButton.disabled = false;

    spinButton.textContent =
        "✦ SPIN THE WHEEL";

    resetButton.hidden = true;

    result.textContent = "";

    hint.textContent =
        "One spin per entry. " +
        "Win a bonus for one extra chance.";

    drawWheel();

    employeeInput.focus();

}


/* =========================================================
   12. EVENT LISTENERS
   ========================================================= */

form.addEventListener(
    "submit",
    handleSpin
);

resetButton.addEventListener(
    "click",
    resetSession
);


/* =========================================================
   13. INITIALIZE UNCUT GEMS
   ========================================================= */

drawWheel();

if (document.fonts) {

    document.fonts
        .load('800 30px "Plus Jakarta Sans"')
        .then(drawWheel)
        .catch(() => {});

}

console.info(
    "UNCUT GEMS | Premium Edition v3.1.1"
);

console.info(
    "Seamless Supabase integration initialized."
);


/* =========================================================
   END OF UNCUT GEMS v3.1.1
   ========================================================= */
