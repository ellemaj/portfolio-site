// Fireworks on a canvas, used by the screensaver's New Year's Eve season.
// startFireworks(canvas) draws until the returned stop function is called.

const FIREWORK_COLORS = ['#ffd36e', '#ff8fa3', '#fff1d0', '#8fd3ff', '#c9a7ff', '#ffa45c', '#7ee0b5'];
const WILLOW_COLOR = '#ffcf7a';
const ROCKET_COLOR = '#ffe2b0';
const MAX_SPARKS = 1400;
const ROCKET_GRAVITY = 260; // px/s²
const SPARK_GRAVITY = 70; // px/s²

function fireworksRandom(min, max) {
    return min + Math.random() * (max - min);
}

function pickColor() {
    return FIREWORK_COLORS[Math.floor(Math.random() * FIREWORK_COLORS.length)];
}

// Keeps the items for which update returns true, in place, so no new array is made every frame
function keepWhere(list, update) {
    let kept = 0;
    for (const item of list) {
        if (update(item)) list[kept++] = item;
    }
    list.length = kept;
}

function startFireworks(canvas) {
    const ctx = canvas.getContext('2d');
    const rockets = [];
    const sparks = [];
    const flashes = [];
    let width = 0;
    let height = 0;
    let ratio = 1;
    let untilLaunch = 0.4; // s, so the first rocket goes up right away
    let last = performance.now();
    let frame;

    // Match the canvas to its size on screen, sharp on high-DPI screens but capped at 2x
    function fitCanvas() {
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        const r = Math.min(2, window.devicePixelRatio || 1);
        if (w === width && h === height && r === ratio) return;

        width = w;
        height = h;
        ratio = r;
        canvas.width = Math.round(w * r);
        canvas.height = Math.round(h * r);
        ctx.setTransform(r, 0, 0, r, 0, 0);
    }

    // Clear in device pixels: with a scaled transform, rounding can leave the last pixel row uncleared
    function clearCanvas() {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
    }

    // Bursts scale with the screen: smaller on a phone, a bit bigger on a large monitor
    function scale() {
        return Math.min(1.25, Math.max(0.65, Math.min(width, height) / 650));
    }

    function launch() {
        const targetY = fireworksRandom(0.1, 0.42) * height;
        const y = height + 10;
        // Just fast enough for gravity to stop it at the target height, where it bursts
        const vy = -Math.sqrt(2 * ROCKET_GRAVITY * (y - targetY));
        rockets.push({ x: fireworksRandom(0.1, 0.9) * width, y, vx: fireworksRandom(-20, 20), vy });
    }

    function burst({ x, y }) {
        const roll = Math.random();
        const kind = roll < 0.18 ? 'willow' : roll < 0.4 ? 'ring' : 'peony';
        const willow = kind === 'willow';
        const color = pickColor();
        const accent = pickColor();
        const speed = fireworksRandom(110, 175) * scale();
        const count = Math.round(65 * (kind === 'ring' ? 0.7 : 1));

        for (let i = 0; i < count && sparks.length < MAX_SPARKS; i++) {
            // A ring spreads its sparks evenly at one speed, the others scatter
            const angle = kind === 'ring' ? (i / count) * Math.PI * 2 : fireworksRandom(0, Math.PI * 2);
            const v = kind === 'ring' ? speed * fireworksRandom(0.96, 1.03) : speed * fireworksRandom(0.3, 1);
            sparks.push({
                x,
                y,
                vx: Math.cos(angle) * v,
                vy: Math.sin(angle) * v,
                age: 0,
                life: willow ? fireworksRandom(2.2, 3) : fireworksRandom(1.1, 1.8),
                color: willow ? WILLOW_COLOR : Math.random() < 0.2 ? accent : color,
                drag: willow ? 2.2 : 1.4,
                gravity: willow ? SPARK_GRAVITY * 1.6 : SPARK_GRAVITY,
                size: fireworksRandom(1.4, 2.4),
            });
        }
        flashes.push({ x, y, age: 0, radius: 46 * scale() });
    }

    // A bright head with a short tail behind it, pointing back along the way it came
    function streak(x, y, vx, vy, tail, lineWidth, color, alpha) {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.beginPath();
        ctx.moveTo(x - vx * tail, y - vy * tail);
        ctx.lineTo(x, y);
        ctx.stroke();
    }

    function tick(time) {
        frame = requestAnimationFrame(tick);
        // Capped, so returning to a tab that was in the background doesn't make everything jump
        const dt = Math.min(0.05, Math.max(0, time - last) / 1000);
        last = time;
        fitCanvas();

        untilLaunch -= dt;
        if (untilLaunch <= 0) {
            launch();
            untilLaunch = fireworksRandom(0.9, 2.6);
        }

        // Wiped clean every frame: the tails are drawn explicitly, so nothing builds up into a haze
        clearCanvas();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';

        keepWhere(rockets, (rocket) => {
            rocket.vy += ROCKET_GRAVITY * dt;
            rocket.x += rocket.vx * dt;
            rocket.y += rocket.vy * dt;
            if (rocket.vy >= -25) {
                burst(rocket);
                return false;
            }
            streak(rocket.x, rocket.y, rocket.vx, rocket.vy, 0.07, 2, ROCKET_COLOR, 0.75);
            return true;
        });

        keepWhere(sparks, (spark) => {
            spark.age += dt;
            if (spark.age >= spark.life) return false;

            // Exponential drag, so the slowdown doesn't depend on the frame rate
            const slow = Math.exp(-spark.drag * dt);
            spark.vx *= slow;
            spark.vy = spark.vy * slow + spark.gravity * dt;
            spark.x += spark.vx * dt;
            spark.y += spark.vy * dt;

            const progress = spark.age / spark.life;
            let alpha = Math.pow(1 - progress, 1.6);
            // Towards the end the sparks crackle a little
            if (progress > 0.65 && Math.random() < 0.5) alpha *= 0.35;
            streak(spark.x, spark.y, spark.vx, spark.vy, 0.09, spark.size, spark.color, alpha);
            return true;
        });

        keepWhere(flashes, (flash) => {
            flash.age += dt;
            if (flash.age >= 0.18) return false;

            const glow = ctx.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, flash.radius);
            glow.addColorStop(0, 'rgb(255 240 210 / 0.5)');
            glow.addColorStop(1, 'rgb(255 240 210 / 0)');
            ctx.globalAlpha = 1 - flash.age / 0.18;
            ctx.fillStyle = glow;
            ctx.fillRect(flash.x - flash.radius, flash.y - flash.radius, flash.radius * 2, flash.radius * 2);
            return true;
        });
    }

    frame = requestAnimationFrame(tick);

    return () => {
        cancelAnimationFrame(frame);
        clearCanvas();
    };
}
