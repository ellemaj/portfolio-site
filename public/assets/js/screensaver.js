const clockTime = document.getElementById('clock-time');
const clockDate = document.getElementById('clock-date');
const snow = document.getElementById('snow');
const themeToggle = document.getElementById('theme-toggle');

const THEME_KEY = 'screensaver-theme';
const SNOWFLAKE_COUNT = 60;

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
    snow.replaceChildren(...(isChristmas ? Array.from({ length: SNOWFLAKE_COUNT }, createSnowflake) : []));
}

themeToggle.addEventListener('click', () => {
    const theme = document.body.classList.contains('theme-christmas') ? 'normal' : 'christmas';
    localStorage.setItem(THEME_KEY, theme);
    applyTheme(theme);
});

applyTheme(localStorage.getItem(THEME_KEY));
updateClock();
// Tick every second so the minute flips on time instead of up to 59s late
setInterval(updateClock, 1000);
