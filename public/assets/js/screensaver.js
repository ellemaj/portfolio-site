const clockTime = document.getElementById('clock-time');
const clockDate = document.getElementById('clock-date');
const snow = document.getElementById('snow');
const themeToggle = document.getElementById('theme-toggle');

const THEME_KEY = 'screensaver-theme';
const SNOWFLAKE_COUNT = 60;
const IDLE_DELAY = 3000;
const DECEMBER = 11;

let idleTimer;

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
    const now = new Date();

    renderTime(now.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }));
    clockDate.textContent = now.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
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

function applyTheme(theme) {
    const isChristmas = theme === 'christmas';

    document.body.classList.toggle('theme-christmas', isChristmas);
    themeToggle.textContent = isChristmas ? 'Normaal' : 'Kerst';
    themeToggle.setAttribute('aria-pressed', String(isChristmas));

    // Keep existing flakes when switching back before the fade-out has finished
    if (isChristmas && snow.children.length === 0) {
        snow.replaceChildren(...Array.from({ length: SNOWFLAKE_COUNT }, createSnowflake));
    }
}

// Remove the flakes only after the snow has faded out
snow.addEventListener('transitionend', () => {
    if (!document.body.classList.contains('theme-christmas')) snow.replaceChildren();
});

themeToggle.addEventListener('click', () => {
    const theme = document.body.classList.contains('theme-christmas') ? 'normal' : 'christmas';
    document.body.classList.add('theme-animate');
    localStorage.setItem(THEME_KEY, theme);
    applyTheme(theme);
});

function defaultTheme() {
    return new Date().getMonth() === DECEMBER ? 'christmas' : 'normal';
}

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

applyTheme(localStorage.getItem(THEME_KEY) ?? defaultTheme());
wakeUp();
updateClock();
// Tick every second so the minute flips on time instead of up to 59s late
setInterval(updateClock, 1000);
