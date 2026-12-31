const clockTime = document.getElementById('clock-time');
const clockDate = document.getElementById('clock-date');
const snow = document.getElementById('snow');
const fireworksCanvas = document.getElementById('fireworks');
const themeToggle = document.getElementById('theme-toggle');

// Seasons by calendar:
//   christmas  1 - 30 December
//   newyear    31 December - 1 January, 09:00
//   winter     1 January, 09:00 - end of February
// Each season is on by default. The toggle switches the current season off or on again, and that
// choice only lasts until the season is over. Outside a season the toggle is hidden.
const SEASONS = {
    christmas: { label: 'Kerst', snowflakes: 60, fireworks: false },
    newyear: { label: 'Oud & Nieuw', snowflakes: 0, fireworks: true },
    winter: { label: 'Winter', snowflakes: 25, fireworks: false },
};
const STORAGE_KEY = 'screensaver-season';
const NEW_YEAR_ENDS_AT_HOUR = 9;
const FADE_MS = 1500; // keep in sync with the transitions under .theme-animate in app.css
const IDLE_DELAY = 3000;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Testing: ?tijd=2026-12-31T23:59:30 (or ?tijd=2027-01-15) makes the page act as if it is that moment,
// with the clock running on from there. Nothing is saved while testing.
const testTime = new URLSearchParams(location.search).get('tijd');
const testing = testTime !== null;
const clockOffset = testOffset();

let season = seasonAt(now());
let idleTimer;
let seasonTimer;
let stopFireworks = null;

function testOffset() {
    if (!testing) return 0;
    // A bare date would be read as midnight UTC, take noon local time instead
    const moment = new Date(testTime.includes('T') ? testTime : `${testTime}T12:00`);
    return Number.isNaN(moment.getTime()) ? 0 : moment.getTime() - Date.now();
}

function now() {
    return new Date(Date.now() + clockOffset);
}

function createDigit(char) {
    const digit = document.createElement('span');
    digit.className = 'clock-digit';
    digit.textContent = char;
    // Remove the class afterwards so the animation can play again on the next change
    digit.addEventListener('animationend', () => digit.classList.remove('clock-digit-change'));
    return digit;
}

function renderTime(time) {
    // Build one span per character once, so later only the changed digits animate
    if (clockTime.children.length !== time.length) {
        clockTime.replaceChildren(...[...time].map(createDigit));
        return;
    }

    [...time].forEach((char, index) => {
        const digit = clockTime.children[index];
        if (digit.textContent === char) return;

        digit.textContent = char;
        digit.classList.add('clock-digit-change');
    });
}

function updateClock() {
    const date = now();

    renderTime(date.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }));
    clockDate.textContent = date.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
}

function randomBetween(min, max) {
    return min + Math.random() * (max - min);
}

function createSnowflake() {
    const flake = document.createElement('span');
    const size = randomBetween(2, 6);
    const duration = randomBetween(8, 18);

    flake.className = 'snowflake';
    flake.style.left = `${randomBetween(0, 100)}%`;
    flake.style.width = `${size}px`;
    flake.style.height = `${size}px`;
    flake.style.opacity = randomBetween(0.3, 0.9);
    flake.style.animationDuration = `${duration}s`;
    // A negative delay starts each flake partway through its fall, so the screen is filled right away
    flake.style.animationDelay = `-${randomBetween(0, duration)}s`;
    flake.style.setProperty('--drift', `${randomBetween(-60, 60)}px`);
    return flake;
}

/**
 * The season at a given moment, or null. The id names that one occurrence of the season
 * (winter-2026 runs into 2027), so a choice made one year never carries over to the next.
 */
function seasonAt(date) {
    const year = date.getFullYear();
    const month = date.getMonth(); // 0 = January
    const day = date.getDate();

    if (month === 11 && day === 31) return { name: 'newyear', id: `newyear-${year}` };
    if (month === 0 && day === 1 && date.getHours() < NEW_YEAR_ENDS_AT_HOUR) {
        return { name: 'newyear', id: `newyear-${year - 1}` };
    }
    if (month === 11) return { name: 'christmas', id: `christmas-${year}` };
    if (month <= 1) return { name: 'winter', id: `winter-${year - 1}` };
    return null;
}

// true or false when a choice was saved for this season, otherwise null
function savedChoice(id) {
    if (testing) return null;
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return saved?.id === id ? saved.on === true : null;
    } catch {
        return null; // corrupt value, fall back to the default
    }
}

function saveChoice(id, on) {
    if (!testing) localStorage.setItem(STORAGE_KEY, JSON.stringify({ id, on }));
}

function isOn() {
    return document.body.classList.contains('theme-on');
}

function showDecorations() {
    if (reducedMotion.matches) return;
    const { snowflakes, fireworks } = SEASONS[season.name];

    // Keep what is still there when switching back on before the fade-out has finished
    if (snow.children.length === 0) {
        snow.replaceChildren(...Array.from({ length: snowflakes }, createSnowflake));
    }
    if (fireworks && !stopFireworks) stopFireworks = startFireworks(fireworksCanvas);
}

function clearDecorations() {
    snow.replaceChildren();
    stopFireworks?.();
    stopFireworks = null;
}

function setThemeOn(on) {
    document.body.classList.toggle('theme-on', on);
    themeToggle.setAttribute('aria-pressed', String(on));
    if (season) themeToggle.textContent = on ? 'Normaal' : SEASONS[season.name].label;
    if (on) showDecorations();
}

function applySeason() {
    for (const name of Object.keys(SEASONS)) {
        document.body.classList.toggle(`season-${name}`, season?.name === name);
    }
    themeToggle.hidden = season === null;
    setThemeOn(season !== null && (savedChoice(season.id) ?? true));
}

// Switch over by itself when the screensaver is open at a season boundary
function checkSeason() {
    const next = seasonAt(now());
    if (next?.id === season?.id) return;

    season = next;
    document.body.classList.add('theme-animate');
    setThemeOn(false);
    // Let the old season fade out first, otherwise its colours jump straight to the new ones.
    // The old decorations are cleared here too: transitionend may fire after the new season is already on.
    clearTimeout(seasonTimer);
    seasonTimer = setTimeout(() => {
        clearDecorations();
        applySeason();
    }, FADE_MS);
}

// Remove the decorations only after they have faded out, so nothing keeps animating unseen
for (const layer of [snow, fireworksCanvas]) {
    layer.addEventListener('transitionend', () => {
        if (!isOn()) clearDecorations();
    });
}

themeToggle.addEventListener('click', () => {
    if (!season) return;
    const on = !isOn();
    document.body.classList.add('theme-animate');
    saveChoice(season.id, on);
    setThemeOn(on);
});

function toggleFullscreen() {
    if (document.fullscreenElement) {
        document.exitFullscreen();
    } else {
        // The browser may refuse fullscreen, the screensaver then just stays in the window
        document.documentElement.requestFullscreen().catch(() => {});
    }
}

// Show cursor and controls on activity, hide them again after a few quiet seconds
function wakeUp() {
    document.body.classList.remove('is-idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => document.body.classList.add('is-idle'), IDLE_DELAY);
}

document.addEventListener('pointermove', wakeUp);
document.addEventListener('pointerdown', wakeUp);
document.addEventListener('keydown', wakeUp);

document.addEventListener('dblclick', (event) => {
    if (event.target !== themeToggle) toggleFullscreen();
});

document.addEventListener('keydown', (event) => {
    if (event.key.toLowerCase() !== 'f' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    toggleFullscreen();
});

function tick() {
    updateClock();
    checkSeason();
}

applySeason();
wakeUp();
updateClock();
// Tick every second so the minute flips on time instead of up to 59s late
setInterval(tick, 1000);
