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
/* =========================================================
   UNCUT GEMS
   PREMIUM EDITION v3.4
   The Luxury Experience — Signature Audio Edition
   ========================================================= */

/* 01. SUPABASE CONFIGURATION */

const SPIN_API_URL =
    "https://fbbxowdqjowoizmdffdl.supabase.co/functions/v1/spin";

let sessionId = null;


/* 02. ORIGINAL DOM ELEMENTS */

const canvas = document.getElementById("wheel");
const ctx = canvas.getContext("2d");

const form = document.getElementById("spin-form");
const employeeInput = document.getElementById("employee");
const spinButton = document.getElementById("spin-button");
const resetButton = document.getElementById("reset");
const result = document.getElementById("result");
const hint = document.getElementById("hint");


/* 03. PREMIUM EXPERIENCE ELEMENTS */

const wheelStage = document.getElementById("wheel-stage");
const pointer = document.querySelector(".pointer");

const wheelEffects = document.getElementById("wheel-effects");
const effectsCtx = wheelEffects.getContext("2d");

const wheelStatus = document.getElementById("wheel-status");
const wheelStatusText = document.getElementById("wheel-status-text");

const rewardPanel = document.getElementById("reward-panel");
const rewardReveal = document.getElementById("reward-reveal");

const rewardIcon = document.getElementById("reward-icon");
const rewardKicker = document.getElementById("reward-kicker");
const rewardTitle = document.getElementById("reward-title");
const rewardSubtitle = document.getElementById("reward-subtitle");

const rewardConfirmation =
    document.getElementById("reward-confirmation");

const confettiCanvas =
    document.getElementById("confetti-canvas");

const confettiCtx = confettiCanvas.getContext("2d");

const soundToggle = document.getElementById("sound-toggle");
const soundOnIcon = document.getElementById("sound-on-icon");
const soundOffIcon = document.getElementById("sound-off-icon");
const soundLabel = document.getElementById("sound-label");


/* 04. BRILLIANT GEMSTONE PRIZES */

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


/* 05. WHEEL CONFIGURATION */

const size = canvas.width;
const center = size / 2;
const radius = center - 2;

const fullCircle = Math.PI * 2;
const segmentAngle = fullCircle / prizes.length;
const segmentDegrees = 360 / prizes.length;

const spinDuration = 4000;
const minimumRotations = 5;

const motionPreference = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
);


/* 06. APPLICATION STATE */

let rotation = 0;

let isSpinning = false;
let bonusAvailable = false;
let sessionComplete = false;
let bonusLocked = false;

let employeeName = "";
let spinAnimationFrame = null;
let lastTickTime = -Infinity;

let confettiParticles = [];
let confettiAnimationFrame = null;
let confettiStartTime = 0;
let confettiPreviousTime = 0;

let confettiWidth = 0;
let confettiHeight = 0;


/* 07. SIGNATURE AUDIO CONFIGURATION */

let soundEnabled = false;

const audioSupported = typeof window.Audio === "function";

const audioFiles = {
    tick: {
        path: "./audio/tick.wav",
        volume: 0.30
    },
    victory: {
        path: "./audio/victory.wav",
        volume: 0.75
    },
    premium: {
        path: "./audio/premium-win.wav",
        volume: 0.85
    },
    gift: {
        path: "./audio/gift-card.wav",
        volume: 0.80
    },
    bonus: {
        path: "./audio/bonus-spin.wav",
        volume: 0.80
    },
    sparkle: {
        path: "./audio/sparkle.wav",
        volume: 0.75
    }
};

const audioTracks = {};

let audioInitialized = false;


/* 08. UTILITY FUNCTIONS */

function randomBetween(min, max) {
    return min + Math.random() * (max - min);
}

function normalizeRotation(value) {
    return ((value % 360) + 360) % 360;
}

function prefersReducedMotion() {
    return motionPreference.matches;
}

function setRewardColor(color) {
    document.documentElement.style.setProperty(
        "--reward-color",
        color
    );
}

function setWheelStatus(message, state = "ready") {

    wheelStatus.hidden = false;
    wheelStatusText.textContent = message;

    wheelStatus.classList.remove(
        "is-spinning",
        "has-winner"
    );

    if (state === "spinning") {
        wheelStatus.classList.add("is-spinning");
    }

    if (state === "winner") {
        wheelStatus.classList.add("has-winner");
    }
}

function showResult(message, isError = false) {

    result.classList.remove(
        "is-visually-hidden",
        "is-error"
    );

    if (isError) {
        result.classList.add("is-error");
    }

    result.textContent = message;
}


/* 09. INITIALIZE SIGNATURE AUDIO FILES */

function initializeAudioTracks() {

    if (!audioSupported || audioInitialized) {
        return;
    }

    Object.entries(audioFiles).forEach(([key, config]) => {

        try {

            const audio = new Audio();

            audio.preload = "auto";
            audio.volume = config.volume;
            audio.loop = false;

            audio.addEventListener("error", () => {

                console.warn(
                    "[UNCUT GEMS] Unable to load audio:",
                    config.path
                );

            });

            audioTracks[key] = audio;

            audio.src = config.path;

            audio.load();

        } catch (error) {

            console.warn(
                "[UNCUT GEMS] Audio initialization skipped:",
                key,
                error
            );

        }

    });

    audioInitialized = true;

    console.info(
        "[UNCUT GEMS] Signature audio engine initialized."
    );
}


/* 10. SAFE AUDIO PLAYBACK */

function playSound(key) {

    if (!soundEnabled || !audioSupported) {
        return;
    }

    try {

        initializeAudioTracks();

        const audio = audioTracks[key];

        if (!audio) {
            return;
        }

        audio.pause();

        audio.muted = false;
        audio.volume = audioFiles[key].volume;

        audio.currentTime = 0;

        const playback = audio.play();

        if (playback && typeof playback.catch === "function") {

            playback.catch(error => {

                if (error.name !== "AbortError") {

                    console.warn(
                        "[UNCUT GEMS] Sound playback skipped:",
                        key,
                        error
                    );

                }

            });

        }

    } catch (error) {

        console.warn(
            "[UNCUT GEMS] Sound effect unavailable:",
            key,
            error
        );

    }
}


/* 11. STOP ALL AUDIO */

function stopAllSounds() {

    Object.values(audioTracks).forEach(audio => {

        try {

            audio.muted = true;
            audio.pause();
            audio.currentTime = 0;

        } catch (error) {

            console.warn(
                "[UNCUT GEMS] Audio reset skipped.",
                error
            );

        }

    });
}


/* 12. MECHANICAL WHEEL TICK */

function playTick() {

    if (!soundEnabled) {
        return;
    }

    playSound("tick");
}


/* 13. SIGNATURE VICTORY SOUNDS */

function playVictorySound(prize) {

    if (!soundEnabled) {
        return;
    }

    stopAllSounds();

    if (prize.bonus) {
        playSound("bonus");
        return;
    }

    if (prize.giftCard) {
        playSound("gift");
        return;
    }

    if (prize.points >= 15) {
        playSound("premium");
        return;
    }

    playSound("victory");
}


/* 14. SOUND TOGGLE CONTROL */

function updateSoundControl() {

    soundToggle.setAttribute(
        "aria-pressed",
        String(soundEnabled)
    );

    soundToggle.setAttribute(
        "aria-label",
        soundEnabled
            ? "Disable sound effects"
            : "Enable sound effects"
    );

    soundToggle.title = soundEnabled
        ? "Disable sound effects"
        : "Enable sound effects";

    soundOnIcon.hidden = !soundEnabled;
    soundOffIcon.hidden = soundEnabled;

    soundLabel.textContent = soundEnabled
        ? "Sound On"
        : "Sound Off";
}

function toggleSound() {

    if (!audioSupported) {
        return;
    }

    soundEnabled = !soundEnabled;

    updateSoundControl();

    if (soundEnabled) {

        initializeAudioTracks();

        // Playback begins directly from a user interaction.

        playSound("sparkle");

    } else {

        stopAllSounds();

    }
}


/* 15. DRAW THE GEMSTONE WHEEL */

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
            bonusLocked && prize.bonus;

        // Gemstone segment.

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

        // Gemstone depth.

        const gemstoneGradient =
            ctx.createRadialGradient(
                center,
                center,
                radius * 0.15,
                center,
                center,
                radius
            );

        gemstoneGradient.addColorStop(
            0,
            "rgba(255,255,255,0.10)"
        );

        gemstoneGradient.addColorStop(
            0.65,
            "rgba(255,255,255,0)"
        );

        gemstoneGradient.addColorStop(
            1,
            "rgba(0,0,0,0.13)"
        );

        ctx.fillStyle = gemstoneGradient;
        ctx.fill();

        // Platinum dividers.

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


/* 16. PREMIUM DIAMOND CENTERPIECE */

function drawCenterpiece() {

    ctx.save();
    ctx.translate(center, center);

    // Metallic platinum rim.

    const metallicGradient =
        ctx.createLinearGradient(
            -68, -68, 68, 68
        );

    metallicGradient.addColorStop(0, "#FFFFFF");
    metallicGradient.addColorStop(0.35, "#91A5BB");
    metallicGradient.addColorStop(0.65, "#E2E8F0");
    metallicGradient.addColorStop(1, "#8096B0");

    ctx.beginPath();
    ctx.arc(0, 0, 68, 0, fullCircle);
    ctx.fillStyle = metallicGradient;
    ctx.fill();

    // Midnight inner circle.

    const innerGradient =
        ctx.createRadialGradient(
            -15, -20, 0,
            0, 0, 57
        );

    innerGradient.addColorStop(0, "#205078");
    innerGradient.addColorStop(0.6, "#142F48");
    innerGradient.addColorStop(1, "#0A1221");

    ctx.beginPath();
    ctx.arc(0, 0, 57, 0, fullCircle);
    ctx.fillStyle = innerGradient;
    ctx.fill();

    // Diamond outline.

    ctx.shadowColor = "#38BDF8";
    ctx.shadowBlur = 10;
    ctx.strokeStyle = "#B3ECFF";
    ctx.lineWidth = 3.5;
    ctx.lineJoin = "round";

    ctx.beginPath();

    ctx.moveTo(-36, -15);
    ctx.lineTo(-20, -33);
    ctx.lineTo(20, -33);
    ctx.lineTo(36, -15);
    ctx.lineTo(0, 31);

    ctx.closePath();

    // Diamond interior.

    const diamondGradient =
        ctx.createLinearGradient(
            -36, -33, 36, 31
        );

    diamondGradient.addColorStop(
        0,
        "rgba(230,247,255,0.32)"
    );

    diamondGradient.addColorStop(
        0.5,
        "rgba(56,189,248,0.10)"
    );

    diamondGradient.addColorStop(
        1,
        "rgba(179,236,255,0.25)"
    );

    ctx.fillStyle = diamondGradient;
    ctx.fill();
    ctx.stroke();

    // Diamond facets.

    ctx.shadowBlur = 0;
    ctx.lineWidth = 2.5;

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


/* 17. REWARD CELEBRATION THEMES */

function getRewardTheme(prize) {

    if (prize.bonus) {

        return {
            className: "is-bonus",
            color: "#A78BFA",
            icon: "✨",
            kicker: "ANOTHER CHANCE!",
            title: "BONUS SPIN",

            subtitle:
                "The gems are on your side! " +
                "Enjoy one more chance to win.",

            palette: [
                "#7955FF",
                "#A78BFA",
                "#C4B5FD",
                "#E9D5FF",
                "#FFFFFF"
            ],

            particleCount: 180
        };

    }

    if (prize.giftCard) {

        return {
            className: "is-gift",
            color: "#60A5FA",
            icon: "🎁",
            kicker: "A LITTLE SOMETHING EXTRA!",
            title: "$5 GIFT CARD",

            subtitle:
                "Great work deserves a great reward. " +
                "Enjoy your gift card!",

            palette: [
                "#248BFF",
                "#38BDF8",
                "#93C5FD",
                "#B3ECFF",
                "#FFFFFF",
                "#C4D5E7"
            ],

            particleCount: 220
        };

    }

    if (prize.points >= 15) {

        return {
            className: "is-premium",
            color: "#FFB21C",
            icon: "🏆",
            kicker: "PREMIUM REWARD!",
            title: prize.label.toUpperCase(),

            subtitle:
                "An exceptional reward for exceptional work. " +
                "Keep shining!",

            palette: [
                "#FFB21C",
                "#FFD700",
                "#FFD780",
                "#FFF0B3",
                "#FFFFFF",
                "#C4D5E7"
            ],

            particleCount:
                prize.points === 20 ? 240 : 190
        };

    }

    return {
        className: "is-standard",
        color: prize.color,
        icon: "💎",
        kicker: "CONGRATULATIONS!",
        title: prize.label.toUpperCase(),

        subtitle:
            "Every gem counts. " +
            "Thank you for bringing your brilliance!",

        palette: [
            prize.color,
            "#38BDF8",
            "#B3ECFF",
            "#C4D5E7",
            "#FFFFFF"
        ],

        particleCount: 130
    };
}


/* 18. CONFETTI CANVAS CONFIGURATION */

function resizeConfettiCanvas() {

    const pixelRatio = Math.min(
        window.devicePixelRatio || 1,
        2
    );

    confettiWidth = window.innerWidth;
    confettiHeight = window.innerHeight;

    confettiCanvas.width =
        Math.round(confettiWidth * pixelRatio);

    confettiCanvas.height =
        Math.round(confettiHeight * pixelRatio);

    confettiCtx.setTransform(
        pixelRatio, 0,
        0, pixelRatio,
        0, 0
    );
}


/* 19. GEMSTONE CONFETTI PARTICLES */

function createConfettiParticle(
    originX,
    originY,
    palette,
    direction
) {

    const angle =
        direction + randomBetween(-0.85, 0.85);

    const speed =
        randomBetween(5, 15);

    return {
        x: originX,
        y: originY,

        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,

        gravity: randomBetween(0.12, 0.23),
        drag: randomBetween(0.985, 0.997),

        width: randomBetween(4, 10),
        height: randomBetween(5, 13),

        rotation: randomBetween(0, fullCircle),
        rotationSpeed: randomBetween(-0.15, 0.15),

        flip: randomBetween(0, fullCircle),
        flipSpeed: randomBetween(0.05, 0.16),

        color: palette[
            Math.floor(Math.random() * palette.length)
        ],

        shape: Math.random() < 0.25
            ? "diamond"
            : "ribbon",

        opacity: 1,
        life: randomBetween(1800, 3600),
        age: 0
    };
}


/* 20. DRAW GEMSTONE CONFETTI */

function drawConfettiParticle(particle) {

    confettiCtx.save();

    confettiCtx.translate(
        particle.x,
        particle.y
    );

    confettiCtx.rotate(particle.rotation);

    confettiCtx.globalAlpha = particle.opacity;

    confettiCtx.scale(
        Math.cos(particle.flip),
        1
    );

    confettiCtx.fillStyle = particle.color;

    if (particle.shape === "diamond") {

        confettiCtx.beginPath();

        confettiCtx.moveTo(
            0,
            -particle.height / 2
        );

        confettiCtx.lineTo(
            particle.width / 2,
            0
        );

        confettiCtx.lineTo(
            0,
            particle.height / 2
        );

        confettiCtx.lineTo(
            -particle.width / 2,
            0
        );

        confettiCtx.closePath();
        confettiCtx.fill();

    } else {

        confettiCtx.fillRect(
            -particle.width / 2,
            -particle.height / 2,
            particle.width,
            particle.height
        );

    }

    confettiCtx.restore();
}


/* 21. CONFETTI ANIMATION ENGINE */

function animateConfetti(currentTime) {

    const elapsed =
        currentTime - confettiStartTime;

    const delta = Math.max(
        0,
        Math.min(
            currentTime - confettiPreviousTime,
            40
        )
    );

    const frameScale = delta / 16.67;

    confettiPreviousTime = currentTime;

    confettiCtx.clearRect(
        0,
        0,
        confettiWidth,
        confettiHeight
    );

    confettiParticles =
        confettiParticles.filter(particle => {

            particle.age += delta;

            particle.vx *= Math.pow(
                particle.drag,
                frameScale
            );

            particle.vy *= Math.pow(
                particle.drag,
                frameScale
            );

            particle.vy +=
                particle.gravity * frameScale;

            particle.x +=
                particle.vx * frameScale;

            particle.y +=
                particle.vy * frameScale;

            particle.rotation +=
                particle.rotationSpeed * frameScale;

            particle.flip +=
                particle.flipSpeed * frameScale;

            particle.opacity = Math.max(
                0,
                Math.min(
                    1,
                    (particle.life - particle.age) / 700
                )
            );

            return (
                particle.age < particle.life &&
                particle.y < confettiHeight + 80
            );

        });

    confettiParticles.forEach(
        drawConfettiParticle
    );

    if (
        confettiParticles.length > 0 &&
        elapsed < 4500 &&
        !prefersReducedMotion()
    ) {

        confettiAnimationFrame =
            requestAnimationFrame(animateConfetti);

    } else {

        stopConfetti();

    }
}


/* 22. LAUNCH PREMIUM CONFETTI */

function launchConfetti(theme) {

    stopConfetti();

    if (
        prefersReducedMotion() ||
        !confettiCtx
    ) {
        return;
    }

    resizeConfettiCanvas();

    confettiCanvas.hidden = false;

    const wheelBounds =
        wheelStage.getBoundingClientRect();

    const originX = Math.max(
        0,
        Math.min(
            confettiWidth,
            wheelBounds.left + wheelBounds.width / 2
        )
    );

    const originY = Math.max(
        0,
        Math.min(
            confettiHeight,
            wheelBounds.top + wheelBounds.height / 2
        )
    );

    const particleCount =
        confettiWidth < 700
            ? Math.round(theme.particleCount * 0.65)
            : theme.particleCount;

    // Central gemstone explosion.

    for (let i = 0; i < particleCount; i++) {

        confettiParticles.push(
            createConfettiParticle(
                originX,
                originY,
                theme.palette,
                -Math.PI / 2
            )
        );

    }

    // Additional side celebrations.

    if (theme.particleCount >= 180) {

        const sideCount =
            Math.round(particleCount * 0.15);

        for (let i = 0; i < sideCount; i++) {

            confettiParticles.push(
                createConfettiParticle(
                    0,
                    confettiHeight * 0.70,
                    theme.palette,
                    -Math.PI / 4
                )
            );

            confettiParticles.push(
                createConfettiParticle(
                    confettiWidth,
                    confettiHeight * 0.70,
                    theme.palette,
                    -Math.PI * 0.75
                )
            );

        }

    }

    confettiStartTime = performance.now();
    confettiPreviousTime = confettiStartTime;

    confettiAnimationFrame =
        requestAnimationFrame(animateConfetti);
}


/* 23. STOP AND CLEAR CONFETTI */

function stopConfetti() {

    if (confettiAnimationFrame !== null) {

        cancelAnimationFrame(
            confettiAnimationFrame
        );

        confettiAnimationFrame = null;
    }

    confettiParticles = [];

    if (confettiCtx) {

        confettiCtx.clearRect(
            0,
            0,
            confettiWidth,
            confettiHeight
        );

    }

    confettiCanvas.hidden = true;
}


/* 24. WINNING SEGMENT ILLUMINATION */

function illuminateWinningSegment(
    winningIndex,
    color
) {

    if (!effectsCtx) {
        return;
    }

    effectsCtx.clearRect(
        0, 0, size, size
    );

    const rotationRadians =
        normalizeRotation(rotation) *
        Math.PI / 180;

    const startAngle =
        winningIndex * segmentAngle -
        Math.PI / 2 +
        rotationRadians;

    const endAngle =
        startAngle + segmentAngle;

    const innerRadius = 76;
    const outerRadius = radius - 8;

    effectsCtx.save();
    effectsCtx.beginPath();

    effectsCtx.arc(
        center,
        center,
        outerRadius,
        startAngle,
        endAngle
    );

    effectsCtx.arc(
        center,
        center,
        innerRadius,
        endAngle,
        startAngle,
        true
    );

    effectsCtx.closePath();

    const winningGradient =
        effectsCtx.createRadialGradient(
            center,
            center,
            innerRadius,
            center,
            center,
            outerRadius
        );

    winningGradient.addColorStop(
        0,
        "rgba(255,255,255,0.03)"
    );

    winningGradient.addColorStop(
        0.65,
        "rgba(255,255,255,0.12)"
    );

    winningGradient.addColorStop(
        1,
        "rgba(255,255,255,0.24)"
    );

    effectsCtx.fillStyle = winningGradient;
    effectsCtx.fill();

    effectsCtx.shadowColor = color;
    effectsCtx.shadowBlur = 20;

    effectsCtx.strokeStyle =
        "rgba(255,255,255,0.95)";

    effectsCtx.lineWidth = 5;

    effectsCtx.stroke();
    effectsCtx.restore();

    wheelEffects.hidden = false;
}


/* 25. CLEAR WINNING SEGMENT EFFECTS */

function clearWinningSegment() {

    if (effectsCtx) {

        effectsCtx.clearRect(
            0, 0, size, size
        );

    }

    wheelEffects.hidden = true;

    wheelStage.classList.remove(
        "has-winner"
    );
}


/* 26. CINEMATIC REWARD REVEAL */

function showRewardReveal(prize, theme) {

    rewardReveal.classList.remove(
        "is-visible",
        "is-bonus",
        "is-gift",
        "is-premium",
        "is-standard"
    );

    rewardReveal.classList.add(
        theme.className
    );

    rewardIcon.textContent = theme.icon;
    rewardKicker.textContent = theme.kicker;
    rewardTitle.textContent = theme.title;
    rewardSubtitle.textContent = theme.subtitle;

    rewardConfirmation.hidden =
        Boolean(prize.bonus);

    rewardReveal.hidden = false;

    void rewardReveal.offsetWidth;

    rewardReveal.classList.add(
        "is-visible"
    );

    rewardPanel.classList.add(
        "has-winner"
    );
}


/* 27. CLEAR THE REWARD REVEAL */

function clearRewardReveal() {

    rewardReveal.hidden = true;

    rewardReveal.classList.remove(
        "is-visible",
        "is-bonus",
        "is-gift",
        "is-premium",
        "is-standard"
    );

    rewardPanel.classList.remove(
        "has-winner"
    );

    rewardTitle.textContent = "";
    rewardSubtitle.textContent = "";

    rewardConfirmation.hidden = true;

    result.classList.remove(
        "is-visually-hidden",
        "is-error"
    );
}


/* 28. COMPLETE PREMIUM CELEBRATION */

function celebrateReward(
    winningIndex,
    winningPrize
) {

    const theme =
        getRewardTheme(winningPrize);

    setRewardColor(theme.color);

    wheelStage.classList.add(
        "has-winner"
    );

    illuminateWinningSegment(
        winningIndex,
        theme.color
    );

    showRewardReveal(
        winningPrize,
        theme
    );

    result.classList.add(
        "is-visually-hidden"
    );

    setWheelStatus(
        winningPrize.bonus
            ? "Bonus chance unlocked"
            : "Reward secured",
        "winner"
    );

    launchConfetti(theme);
}


/* 29. CLEAR ALL PREMIUM EFFECTS */

function clearCelebration() {

    stopAllSounds();
    stopConfetti();
    clearWinningSegment();
    clearRewardReveal();

    setRewardColor("#38BDF8");

    wheelStage.classList.remove(
        "is-spinning"
    );

    pointer.classList.remove(
        "is-ticking"
    );

    spinButton.classList.remove(
        "is-spinning",
        "is-bonus"
    );
}


/* 30. AUTOMATIC SUPABASE SPIN REQUEST */

async function requestSpin(wasBonusSpin) {

    // Preserve the session ID during retries.

    if (!sessionId) {
        sessionId = crypto.randomUUID();
    }

    const requestBody = {
        session_id: sessionId,
        spin_number: wasBonusSpin ? 2 : 1,
        name: wasBonusSpin
            ? null
            : employeeName
    };

    const controller = new AbortController();

    const timeout = setTimeout(() => {
        controller.abort();
    }, 20000);

    console.info(
        "[UNCUT GEMS] Requesting spin from Supabase."
    );

    try {

        const response = await fetch(
            SPIN_API_URL,
            {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(requestBody),

                signal: controller.signal
            }
        );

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

        // Temporary rate limiting.

        if (response.status === 429) {

            throw new Error(
                "The wheel is busy. " +
                "Please wait a minute and try again."
            );

        }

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

        const winningIndex =
            data.segment_index;

        // Verify the returned segment.

        if (
            !Number.isInteger(winningIndex) ||
            winningIndex < 0 ||
            winningIndex >= prizes.length
        ) {

            throw new Error(
                "Invalid reward received."
            );

        }

        const winningPrize =
            prizes[winningIndex];

        // Confirm server and wheel configuration.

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


/* 31. SYNCHRONIZED POINTER TICKING */

function triggerPointerTick(currentTime) {

    if (currentTime - lastTickTime < 55) {
        return;
    }

    lastTickTime = currentTime;

    if (!prefersReducedMotion()) {

        pointer.classList.remove(
            "is-ticking"
        );

        void pointer.offsetWidth;

        pointer.classList.add(
            "is-ticking"
        );

    }

    playTick();
}


/* 32. PREMIUM WHEEL ANIMATION */

function animateSpin(
    winningIndex,
    onComplete
) {

    const winningCenter =
        winningIndex * segmentDegrees +
        segmentDegrees / 2;

    const targetRotation =
        (360 - winningCenter) % 360;

    const currentRotation =
        normalizeRotation(rotation);

    const additionalRotation =
        (
            targetRotation -
            currentRotation +
            360
        ) % 360;

    const startingRotation = rotation;

    const finalRotation =
        rotation +
        minimumRotations * 360 +
        additionalRotation;

    const distance =
        finalRotation - startingRotation;

    const startTime = performance.now();

    let previousSegment =
        Math.floor(rotation / segmentDegrees);

    let animationFinished = false;

    lastTickTime = -Infinity;

    wheelStage.classList.add(
        "is-spinning"
    );

    spinButton.classList.add(
        "is-spinning"
    );

    setWheelStatus(
        "Discovering your reward...",
        "spinning"
    );

    function finishAnimation() {

        if (animationFinished) {
            return;
        }

        animationFinished = true;

        rotation =
            normalizeRotation(finalRotation);

        canvas.style.transform =
            `rotate(${rotation}deg)`;

        spinAnimationFrame = null;

        wheelStage.classList.remove(
            "is-spinning"
        );

        spinButton.classList.remove(
            "is-spinning"
        );

        pointer.classList.remove(
            "is-ticking"
        );

        onComplete();
    }

    // Accessible instant reveal.

    if (prefersReducedMotion()) {

        finishAnimation();
        return;

    }

    function animate(currentTime) {

        if (animationFinished) {
            return;
        }

        try {

            if (prefersReducedMotion()) {

                finishAnimation();
                return;

            }

            const elapsed =
                currentTime - startTime;

            const progress = Math.max(
                0,
                Math.min(
                    elapsed / spinDuration,
                    1
                )
            );

            // Smooth quartic ease-out.

            const easedProgress =
                1 - Math.pow(1 - progress, 4);

            rotation =
                startingRotation +
                distance * easedProgress;

            canvas.style.transform =
                `rotate(${rotation}deg)`;

            const currentSegment =
                Math.floor(
                    rotation / segmentDegrees
                );

            if (currentSegment !== previousSegment) {

                triggerPointerTick(currentTime);

                previousSegment = currentSegment;

            }

            if (progress < 1) {

                spinAnimationFrame =
                    requestAnimationFrame(animate);

            } else {

                finishAnimation();

            }

        } catch (error) {

            console.warn(
                "[UNCUT GEMS] Animation effect skipped.",
                error
            );

            finishAnimation();

        }

    }

    spinAnimationFrame =
        requestAnimationFrame(animate);
}


/* 33. HANDLE CONFIRMED REWARD */

function completeSpin(
    winningIndex,
    winningPrize
) {

    isSpinning = false;

    // Bonus spin awarded.

    if (winningPrize.bonus) {

        bonusAvailable = true;

        showResult(
            "You won a Bonus Spin!"
        );

        spinButton.textContent =
            "✦ USE BONUS SPIN";

        spinButton.disabled = false;

        spinButton.classList.add(
            "is-bonus"
        );

        hint.textContent =
            "One extra chance! " +
            "The bonus segment will lock during your next spin.";

        celebrateSafely(
            winningIndex,
            winningPrize
        );

        return;

    }

    // Final reward awarded.

    bonusAvailable = false;
    sessionComplete = true;

    showResult(
        `Congratulations! You won ${winningPrize.label}!`
    );

    spinButton.hidden = true;
    resetButton.hidden = false;

    hint.textContent =
        "Reward recorded. Thank you for playing!";

    celebrateSafely(
        winningIndex,
        winningPrize
    );

    console.info(
        "[UNCUT GEMS] Session complete."
    );
}


/* 34. CELEBRATION SAFETY */

function celebrateSafely(
    winningIndex,
    winningPrize
) {

    // Audio is independent of visual effects.

    playVictorySound(winningPrize);

    try {

        celebrateReward(
            winningIndex,
            winningPrize
        );

    } catch (error) {

        console.warn(
            "[UNCUT GEMS] Celebration effect skipped.",
            error
        );

        result.classList.remove(
            "is-visually-hidden"
        );

        rewardReveal.hidden = true;

        stopConfetti();

    }
}


/* 35. HANDLE EMPLOYEE SPIN */

async function handleSpin(event) {

    event.preventDefault();

    if (isSpinning || sessionComplete) {
        return;
    }

    const wasBonusSpin =
        bonusAvailable;

    // Capture the employee name once per session.

    if (!wasBonusSpin && !sessionId) {

        employeeName =
            employeeInput.value.trim();

        if (!employeeName) {

            showResult(
                "Please enter your full name.",
                true
            );

            employeeInput.focus();
            return;

        }

        if (employeeName.length > 100) {

            showResult(
                "Please enter a shorter name.",
                true
            );

            return;

        }

    }

    // Prevent duplicate submissions.

    isSpinning = true;

    employeeInput.disabled = true;
    spinButton.disabled = true;
    resetButton.hidden = true;

    clearCelebration();

    // Lock the bonus segment before the second spin.

    if (wasBonusSpin) {

        bonusLocked = true;

        drawWheel();

    }

    // Audio feedback directly from the spin interaction.

    if (soundEnabled) {

        playSound("sparkle");

    }

    spinButton.textContent =
        "GETTING READY...";

    showResult(
        `Good luck, ${employeeName}!`
    );

    hint.textContent =
        "Preparing your reward...";

    setWheelStatus(
        "Preparing your chance to shine...",
        "spinning"
    );

    let confirmedReward;

    try {

        // The server determines and records the reward.

        confirmedReward =
            await requestSpin(wasBonusSpin);

    } catch (error) {

        handleSpinError(error);
        return;

    }

    // The reward has been confirmed.

    spinButton.textContent =
        "SPINNING...";

    hint.textContent =
        "Your chance to shine!";

    const {
        winningIndex,
        winningPrize
    } = confirmedReward;

    try {

        animateSpin(
            winningIndex,
            () => {

                completeSpin(
                    winningIndex,
                    winningPrize
                );

            }
        );

    } catch (error) {

        // Animation failure must not lose a recorded reward.

        console.warn(
            "[UNCUT GEMS] Animation skipped.",
            error
        );

        rotation = normalizeRotation(
            360 -
            (
                winningIndex * segmentDegrees +
                segmentDegrees / 2
            )
        );

        canvas.style.transform =
            `rotate(${rotation}deg)`;

        wheelStage.classList.remove(
            "is-spinning"
        );

        spinButton.classList.remove(
            "is-spinning"
        );

        pointer.classList.remove(
            "is-ticking"
        );

        completeSpin(
            winningIndex,
            winningPrize
        );

    }
}


/* 36. SAFE SPIN ERROR HANDLING */

function handleSpinError(error) {

    isSpinning = false;

    stopAllSounds();

    spinButton.disabled = false;

    wheelStage.classList.remove(
        "is-spinning"
    );

    spinButton.classList.remove(
        "is-spinning"
    );

    showResult(
        error.message ||
        "Something went wrong.",
        true
    );

    setWheelStatus(
        "Ready to retry"
    );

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

        if (bonusAvailable) {

            spinButton.classList.add(
                "is-bonus"
            );

        }

    } else {

        employeeInput.disabled = false;

        spinButton.textContent =
            "✦ SPIN THE WHEEL";

        hint.textContent =
            "Please try again.";

    }
}


/* 37. FINISH AND RESET */

function resetSession() {

    if (isSpinning || !sessionComplete) {
        return;
    }

    if (spinAnimationFrame !== null) {

        cancelAnimationFrame(
            spinAnimationFrame
        );

        spinAnimationFrame = null;

    }

    clearCelebration();

    rotation = 0;

    isSpinning = false;
    bonusAvailable = false;
    bonusLocked = false;
    sessionComplete = false;

    employeeName = "";
    sessionId = null;

    lastTickTime = -Infinity;

    canvas.style.transform =
        "rotate(0deg)";

    employeeInput.value = "";
    employeeInput.disabled = false;

    spinButton.hidden = false;
    spinButton.disabled = false;

    spinButton.textContent =
        "✦ SPIN THE WHEEL";

    resetButton.hidden = true;

    showResult("");

    hint.textContent =
        "One spin per entry. " +
        "Win a bonus for one extra chance.";

    setWheelStatus(
        "Ready to shine"
    );

    drawWheel();

    employeeInput.focus();
}


/* 38. EVENT LISTENERS */

form.addEventListener(
    "submit",
    handleSpin
);

resetButton.addEventListener(
    "click",
    resetSession
);

soundToggle.addEventListener(
    "click",
    toggleSound
);

pointer.addEventListener(
    "animationend",
    () => {

        pointer.classList.remove(
            "is-ticking"
        );

    }
);

window.addEventListener(
    "resize",
    () => {

        if (!confettiCanvas.hidden) {

            resizeConfettiCanvas();

        }

    }
);

window.addEventListener(
    "pagehide",
    stopAllSounds
);

if (motionPreference.addEventListener) {

    motionPreference.addEventListener(
        "change",
        () => {

            if (prefersReducedMotion()) {

                stopConfetti();

            }

        }
    );

}


/* 39. INITIALIZE UNCUT GEMS */

function initializeExperience() {

    // Initialize the wheel independently of audio.

    drawWheel();

    clearCelebration();

    setWheelStatus(
        "Ready to shine"
    );

    soundToggle.disabled = !audioSupported;

    updateSoundControl();

    if (audioSupported) {

        try {

            initializeAudioTracks();

        } catch (error) {

            console.warn(
                "[UNCUT GEMS] Audio preload skipped.",
                error
            );

        }

    } else {

        soundToggle.title =
            "Sound is unavailable in this browser";

    }

    // Redraw after the premium font loads.

    if (document.fonts) {

        document.fonts
            .load(
                '800 30px "Plus Jakarta Sans"'
            )
            .then(() => {

                if (!isSpinning) {

                    drawWheel();

                }

            })
            .catch(() => {});

    }

    console.info(
        "💎 UNCUT GEMS | Premium Edition v3.4"
    );

    console.info(
        "The Luxury Experience initialized."
    );

    console.info(
        "Signature WAV audio engine ready."
    );

    console.info(
        "Premium celebration engine ready."
    );

    console.info(
        "Supabase reward integration preserved."
    );
}

initializeExperience();


/* =========================================================
   END OF UNCUT GEMS v3.4
   THE LUXURY EXPERIENCE
   SIGNATURE AUDIO EDITION
   ========================================================= */
