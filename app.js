const STORAGE_KEY = "weather_locations_v1";

const weatherMap = {
    0: { text: "Ясно" },
    1: { text: "Преимущественно ясно" },
    2: { text: "Переменная облачность" },
    3: { text: "Пасмурно" },
    45: { text: "Туман" },
    48: { text: "Изморозь" },
    51: { text: "Слабая морось" },
    53: { text: "Морось" },
    55: { text: "Сильная морось" },
    61: { text: "Небольшой дождь" },
    63: { text: "Дождь" },
    65: { text: "Сильный дождь" },
    66: { text: "Ледяной дождь" },
    67: { text: "Ледяной дождь" },
    71: { text: "Небольшой снег" },
    73: { text: "Снег" },
    75: { text: "Глубокий снег" },
    77: { text: "Град" },
    80: { text: "Короткий ливень" },
    81: { text: "Ливень" },
    82: { text: "Сильный ливень" },
    85: { text: "Снегопад" },
    86: { text: "Сильный снегопад" },
    95: { text: "Гроза" },
    96: { text: "Гроза с градом" },
    99: { text: "Гроза с градом и молниями" }
};

let locations = [];
let selectedCity = null;
let searchTimer = null;

const els = {
    initialForm: document.getElementById("initialForm"),
    mainContent: document.getElementById("mainContent"),
    citiesContainer: document.getElementById("citiesContainer"),
    refreshBtn: document.getElementById("refreshBtn"),
    addCityBtn: document.getElementById("addCityBtn"),
    addModal: document.getElementById("addModal"),
    closeModal: document.getElementById("closeModal"),
    cityInput: document.getElementById("cityInput"),
    suggestions: document.getElementById("suggestions"),
    cityError: document.getElementById("cityError"),
    confirmAddBtn: document.getElementById("confirmAddBtn"),
    initialCityInput: document.getElementById("initialCityInput"),
    initialSuggestions: document.getElementById("initialSuggestions"),
    initialError: document.getElementById("initialError"),
    initialAddBtn: document.getElementById("initialAddBtn"),
    globalLoading: document.getElementById("globalLoading")
};

function loadFromStorage() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length) {
                locations = parsed;
                return true;
            }
        }
    } catch (e) {}
    return false;
}

function saveToStorage() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(locations));
}

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function getWeatherInfo(code) {
    return weatherMap[code] || { text: "Неизвестно", icon: "❓" };
}

function formatDayName(dateStr) {
    const d = new Date(dateStr + "T12:00:00");
    const today = new Date();
    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);

    if (d.toDateString() === today.toDateString()) return "Сегодня";
    if (d.toDateString() === tomorrow.toDateString()) return "Завтра";

    const days = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
    return days[d.getDay()];
}