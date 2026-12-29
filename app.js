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

async function fetchWeather(lat, lon) {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=3`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("Ошибка загрузки погоды");
    return res.json();
}

async function searchCities(query) {
    if (!query || query.length < 2) return [];
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=6&language=ru&format=json`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    return data.results || [];
}

function showSuggestions(listEl, items, inputEl, onSelect) {
    listEl.innerHTML = "";
    if (!items.length) {
        listEl.classList.add("hidden");
        return;
    }
    items.forEach((item, idx) => {
        const li = document.createElement("li");
        const region = item.admin1 ? `, ${item.admin1}` : "";
        const country = item.country ? `, ${item.country}` : "";
        li.textContent = `${item.name}${region}${country}`;
        li.dataset.idx = idx;
        li.addEventListener("click", () => {
            onSelect(item);
            listEl.classList.add("hidden");
        });
        listEl.appendChild(li);
    });
    listEl.classList.remove("hidden");
}

function setupAutocomplete(input, list, errorEl, btn) {
    input.addEventListener("input", () => {
        selectedCity = null;
        btn.disabled = true;
        errorEl.classList.add("hidden");
        const q = input.value.trim();
        clearTimeout(searchTimer);
        if (q.length < 2) {
            list.classList.add("hidden");
            return;
        }
        searchTimer = setTimeout(async () => {
            try {
                const results = await searchCities(q);
                showSuggestions(list, results, input, (city) => {
                    selectedCity = city;
                    input.value = city.name + (city.admin1 ? `, ${city.admin1}` : "");
                    btn.disabled = false;
                    errorEl.classList.add("hidden");
                });
            } catch (e) {
                list.classList.add("hidden");
            }
        }, 280);
    });

    input.addEventListener("blur", () => {
        setTimeout(() => list.classList.add("hidden"), 180);
    });
}