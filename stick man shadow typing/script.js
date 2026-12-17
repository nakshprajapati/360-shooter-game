const canvas = document.getElementById('arenaCanvas');
const ctx = canvas.getContext('2d');

function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

const sentences = [
    "Their is no time to hesitate when your shadow blade strikes first.",
    "Its a dark arena and your enemy dont know your next move.",
    "He run fast across the floor, and struck their guard with no mercy.",
    "Me and my sword was ready before the staff master even blinked."
];

const MIN_WPM = 20;
const GRAMMAR_HP_DAMAGE = 12; // HP lost per wrong keystroke

const sentenceDisplay = document.getElementById('sentence-display');
const typeInput = document.getElementById('type-input');
const playerHpBar = document.getElementById('player-hp');
const enemyHpBar = document.getElementById('enemy-hp');
const actionBanner = document.getElementById('action-banner');
const wpmText = document.getElementById('wpm-text');
const timeLimitText = document.getElementById('time-limit-text');

let currentSentence = "";
let playerHP = 100;
let startTime = null;
let timeLimitSeconds = 0;
let remainingSeconds = 0;
let countdownInterval = null;
let isFinished = false;
let lastTypedLength = 0;
let lastMoveIndex = -1;

let groundY = () => canvas.height * 0.68;

let player = {
    x: canvas.width * 0.42,
    y: groundY(),
    angle: 0,
    hitFlash: 0,
    isAttacking: false,
    isKnockedDown: false,
    hasCrown: true,
    weapon: 'sword',
    slashAngle: -0.4,
    crouch: 0
};

let enemy = {
    x: canvas.width * 0.58,
    y: groundY(),
    angle: 0,
    hitFlash: 0,
    weapon: 'staff',
    isDecapitated: false,
    isKnockedDown: false,
    staffThrust: 0,
    headX: 0, headY: 0, headVx: 0, headVy: 0, headRot: 0
};

let particles = [];

function calculateTimeLimit(len) {
    return Math.max(8, Math.ceil(len * 0.6) + 2);
}

function loadSentence() {
    currentSentence = sentences[Math.floor(Math.random() * sentences.length)];
    sentenceDisplay.innerHTML = '';
    currentSentence.split('').forEach(char => {
        const span = document.createElement('span');
        span.innerText = char;
        sentenceDisplay.appendChild(span);
    });
    typeInput.value = '';
    lastTypedLength = 0;
    lastMoveIndex = -1;

    timeLimitSeconds = calculateTimeLimit(currentSentence.length);
    remainingSeconds = timeLimitSeconds;
    timeLimitText.classList.remove('urgent');
    timeLimitText.innerText = `Time Limit (20 WPM Min): ${remainingSeconds}s`;
}

function startCountdown() {
    clearInterval(countdownInterval);
    countdownInterval = setInterval(() => {
        if (isFinished) {
            clearInterval(countdownInterval);
            return;
        }
        remainingSeconds--;
        timeLimitText.innerText = `Time Left: ${Math.max(0, remainingSeconds)}s`;
        if (remainingSeconds <= 4) {
            timeLimitText.classList.add('urgent');
        }
        if (remainingSeconds <= 0) {
            clearInterval(countdownInterval);
            triggerDefeat("TOO SLOW");
        }
    }, 1000);
}

function triggerDefeat(labelText = "DEFEATED") {
    isFinished = true;
    clearInterval(countdownInterval);
    typeInput.disabled = true;

    player.isKnockedDown = true;
    player.angle = -Math.PI / 2;
    enemy.staffThrust = 24;
    spawnSlashParticles(player.x, groundY() - 25, "#b30000", 20);

    actionBanner.innerText = labelText;
    actionBanner.classList.add('show');
}

function spawnSlashParticles(x, y, color = "#111", count = 12) {
    for (let i = 0; i < count; i++) {
        particles.push({
            x: x, y: y,
            vx: (Math.random() - 0.5) * 15,
            vy: (Math.random() - 0.5) * 15,
            size: Math.random() * 3.5 + 2,
            life: 22,
            color: color
        });
    }
}

// Enemy pokes player when grammar mistake happens
function triggerGrammarCounterHit() {
    player.hitFlash = 7;
    spawnSlashParticles(player.x, player.y - 26, "#b30000", 12);

    let f = 0;
    const pokeAnim = setInterval(() => {
        f++;
        const arc = Math.sin((f / 10) * Math.PI);
        enemy.staffThrust = arc * 22;
        if (!player.isAttacking && !isFinished) {
            player.angle = -arc * 0.25;
        }
        if (f >= 10) {
            clearInterval(pokeAnim);
            enemy.staffThrust = 0;
            if (!isFinished) player.angle = 0;
        }
    }, 18);
}

// Distinct moves: some ground-only, some aerial — characters do NOT jump on every move
function triggerDistinctMove() {
    if (player.isAttacking || isFinished) return;
    player.isAttacking = true;

    let moveType;
    do {
        moveType = Math.floor(Math.random() * 5);
    } while (moveType === lastMoveIndex);
    lastMoveIndex = moveType;

    let frame = 0;
    const totalFrames = 16;
    const arenaMinX = canvas.width * 0.22;
    const arenaMaxX = canvas.width * 0.78;
    const startPx = player.x;
    const dirToEnemy = enemy.x >= player.x ? 1 : -1;
    const targetX = Math.min(arenaMaxX, Math.max(arenaMinX, enemy.x - dirToEnemy * 42));

    const anim = setInterval(() => {
        frame++;
        const p = frame / totalFrames;
        const arc = Math.sin(p * Math.PI);

        if (moveType === 0) {
            // 1. Ground Quick Dash Slash (No jump)
            player.x = startPx + (targetX - startPx) * arc;
            player.y = groundY();
            player.slashAngle = -0.8 + arc * 1.9;
        } else if (moveType === 1) {
            // 2. Ground Low Sweep (No jump, player crouches)
            player.x = startPx + (targetX - startPx) * arc;
            player.y = groundY();
            player.crouch = arc * 10;
            player.slashAngle = 0.6;
            if (frame === 8) enemy.angle = (enemy.x >= player.x ? 1 : -1) * 0.35;
        } else if (moveType === 2) {
            // 3. Ground Heavy Thrust (No jump)
            player.x = startPx + (targetX - startPx) * (arc * 0.8);
            player.y = groundY();
            player.slashAngle = 0.1;
        } else if (moveType === 3) {
            // 4. Aerial 360 Tornado Spin (Jumps & spins)
            player.x = startPx + (targetX - startPx) * p;
            player.y = groundY() - arc * 165;
            player.angle = p * Math.PI * 2;
            player.slashAngle = -0.5;
        } else {
            // 5. Aerial Drop Strike (Jumps without 360 spin, slams down)
            player.x = startPx + (targetX - startPx) * p;
            player.y = groundY() - Math.sin(p * Math.PI * 0.85) * 130;
            player.slashAngle = -0.9 + p * 1.5;
        }

        if (frame === 8) {
            enemy.hitFlash = 6;
            spawnSlashParticles(enemy.x, enemy.y - 28, "#b30000", 12);
            enemy.x = Math.min(arenaMaxX, Math.max(arenaMinX, enemy.x + (Math.random() > 0.5 ? 85 : -85)));
        }

        if (frame >= totalFrames) {
            clearInterval(anim);
            player.y = groundY();
            enemy.y = groundY();
            player.angle = 0;
            enemy.angle = 0;
            player.crouch = 0;
            player.slashAngle = -0.4;
            player.isAttacking = false;
        }
    }, 18);
}

// Clean Mortal Kombat Style Fatality Ending
function triggerFatality() {
    isFinished = true;
    clearInterval(countdownInterval);
    typeInput.disabled = true;

    const dir = enemy.x >= player.x ? 1 : -1;
    player.x = enemy.x - dir * 36;
    player.y = groundY();
    player.angle = 0;
    player.slashAngle = 0.55;

    enemy.isDecapitated = true;
    enemy.isKnockedDown = true;
    enemy.angle = dir * (Math.PI / 2);
    enemy.y = groundY() + 8;

    enemy.headX = enemy.x + dir * 18;
    enemy.headY = groundY() - 32;
    enemy.headVx = dir * 8.5;
    enemy.headVy = -12.5;
    enemy.headRot = 0;

    spawnSlashParticles(enemy.x, groundY() - 28, "#b30000", 36);
    actionBanner.innerText = "FATALITY";
    actionBanner.classList.add('show');
}

// Typing Input Handler: grammar mistake reduces player HP without blocking forward typing
typeInput.addEventListener('input', () => {
    if (isFinished) return;

    if (!startTime) {
        startTime = new Date();
        startCountdown();
    }

    const spans = sentenceDisplay.querySelectorAll('span');
    const typed = typeInput.value.split('');
    const newIndex = typed.length - 1;

    if (typed.length > lastTypedLength && newIndex >= 0 && newIndex < spans.length) {
        if (typed[newIndex] === spans[newIndex].innerText) {
            triggerDistinctMove();
        } else {
            // Grammar / character mistake -> HP drops
            playerHP = Math.max(0, playerHP - GRAMMAR_HP_DAMAGE);
            playerHpBar.style.width = playerHP + "%";
            triggerGrammarCounterHit();

            if (playerHP <= 0) {
                triggerDefeat("DEFEATED");
                return;
            }
        }
    }
    lastTypedLength = typed.length;

    spans.forEach((span, idx) => {
        if (typed[idx] == null) {
            span.classList.remove('correct', 'incorrect');
        } else if (typed[idx] === span.innerText) {
            span.classList.add('correct');
            span.classList.remove('incorrect');
        } else {
            span.classList.add('incorrect');
            span.classList.remove('correct');
        }
    });

    const progressRatio = Math.min(1, typed.length / currentSentence.length);
    enemyHpBar.style.width = ((1 - progressRatio) * 100) + "%";

    const elapsedMins = (new Date() - startTime) / 60000;
    if (elapsedMins > 0.01) {
        const wpm = Math.round((typed.length / 5) / elapsedMins);
        wpmText.innerText = `${wpm} WPM (Min: ${MIN_WPM})`;
    }

    if (typed.length >= currentSentence.length) {
        const totalSecondsTaken = Math.max(0.5, (new Date() - startTime) / 1000);
        const finalWpm = Math.round(((currentSentence.length / 5) / (totalSecondsTaken / 60)));
        wpmText.innerText = `${finalWpm} WPM (Min: ${MIN_WPM})`;
        enemyHpBar.style.width = "0%";

        if (finalWpm >= MIN_WPM) {
            triggerFatality();
        } else {
            triggerDefeat("TOO SLOW");
        }
    }
});

// Draw Compact, Agile Stickman
function drawStickman(fighter, facingRight) {
    ctx.save();
    const baseFootY = fighter.isKnockedDown ? groundY() + 6 : fighter.y;
    ctx.translate(fighter.x, baseFootY - 30 + (fighter.crouch || 0));
    ctx.rotate(fighter.angle);

    const dir = facingRight ? 1 : -1;
    ctx.strokeStyle = fighter.hitFlash > 0 ? "#b30000" : "#111111";
    if (fighter.hitFlash > 0) fighter.hitFlash--;
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";

    if (!fighter.isDecapitated) {
        ctx.beginPath();
        ctx.arc(0, -24, 8.5, 0, Math.PI * 2);
        ctx.fillStyle = "#111111";
        ctx.fill();

        if (fighter.hasCrown) {
            ctx.fillStyle = "#e6b800";
            ctx.beginPath();
            ctx.moveTo(-7, -32);
            ctx.lineTo(-8, -41);
            ctx.lineTo(-3, -36);
            ctx.lineTo(0, -43);
            ctx.lineTo(3, -36);
            ctx.lineTo(8, -41);
            ctx.lineTo(7, -32);
            ctx.closePath();
            ctx.fill();
        }
    }

    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(0, 10);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, 10);
    ctx.lineTo(-10 * dir, 30 - (fighter.crouch || 0) * 0.5);
    ctx.moveTo(0, 10);
    ctx.lineTo(12 * dir, 30 - (fighter.crouch || 0) * 0.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(-10 * dir, 3);
    ctx.moveTo(0, -8);
    ctx.lineTo(15 * dir, -3);
    ctx.stroke();

    if (fighter.weapon === 'sword') {
        ctx.save();
        ctx.translate(15 * dir, -3);
        ctx.rotate((fighter.slashAngle || -0.4) * dir);

        ctx.strokeStyle = "#222";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(34 * dir, -14);
        ctx.stroke();

        ctx.strokeStyle = "#e6b800";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(3 * dir, -3);
        ctx.lineTo(8 * dir, 3);
        ctx.stroke();
        ctx.restore();
    } else if (fighter.weapon === 'staff') {
        const thrust = (fighter.staffThrust || 0) * dir;
        ctx.strokeStyle = "#3d2616";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo((-16 + thrust) * dir, 22);
        ctx.lineTo((30 + thrust) * dir, -28);
        ctx.stroke();
    }

    ctx.restore();
}

function loop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#e5e5e5";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(canvas.width * 0.1, groundY());
    ctx.lineTo(canvas.width * 0.9, groundY());
    ctx.stroke();

    if (!player.isAttacking && !isFinished) {
        player.y = groundY() + Math.sin(Date.now() / 180) * 1.2;
        enemy.y = groundY() + Math.cos(Date.now() / 180) * 1.2;
    }

    const playerFacingRight = player.x <= enemy.x;
    drawStickman(player, playerFacingRight);
    drawStickman(enemy, !playerFacingRight);

    if (enemy.isDecapitated) {
        enemy.headX += enemy.headVx;
        enemy.headY += enemy.headVy;
        enemy.headVy += 0.55;
        enemy.headRot += 0.22;

        if (enemy.headY >= groundY() - 8) {
            enemy.headY = groundY() - 8;
            enemy.headVy *= -0.4;
            enemy.headVx *= 0.82;
            if (Math.abs(enemy.headVy) < 0.8) enemy.headVy = 0;
        }

        ctx.save();
        ctx.translate(enemy.headX, enemy.headY);
        ctx.rotate(enemy.headRot);
        ctx.fillStyle = "#111";
        ctx.beginPath();
        ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    for (let i = particles.length - 1; i >= 0; i--) {
        let p = particles[i];
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.3;
        p.life--;
        if (p.life <= 0) particles.splice(i, 1);
    }

    requestAnimationFrame(loop);
}

document.addEventListener('click', () => {
    if (!isFinished) typeInput.focus();
});

function resetGame() {
    clearInterval(countdownInterval);
    isFinished = false;
    startTime = null;
    playerHP = 100;
    playerHpBar.style.width = "100%";
    typeInput.disabled = false;
    enemyHpBar.style.width = "100%";
    wpmText.innerText = `0 WPM (Min: ${MIN_WPM})`;
    actionBanner.classList.remove('show');

    player.x = canvas.width * 0.42;
    player.y = groundY();
    player.angle = 0;
    player.slashAngle = -0.4;
    player.crouch = 0;
    player.isAttacking = false;
    player.isKnockedDown = false;
    player.hitFlash = 0;

    enemy.x = canvas.width * 0.58;
    enemy.y = groundY();
    enemy.angle = 0;
    enemy.staffThrust = 0;
    enemy.isDecapitated = false;
    enemy.isKnockedDown = false;

    particles = [];
    loadSentence();
    typeInput.focus();
}

loadSentence();
loop();