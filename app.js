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

function createCardSkeleton(loc) {
    const card = document.createElement("div");
    card.className = "city-card" + (loc.isPrimary ? " primary" : "");
    card.dataset.id = loc.id;

    const header = document.createElement("div");
    header.className = "city-header";

    const nameEl = document.createElement("div");
    nameEl.className = "city-name";
    nameEl.textContent = loc.isPrimary ? "Текущее местоположение" : loc.name;

    header.appendChild(nameEl);

    if (!loc.isPrimary) {
        const removeBtn = document.createElement("button");
        removeBtn.className = "city-remove";
        removeBtn.type = "button";
        removeBtn.innerHTML = "&times;";
        removeBtn.title = "Удалить";
        removeBtn.addEventListener("click", () => {
            locations = locations.filter(l => l.id !== loc.id);
            saveToStorage();
            renderAll();
        });
        header.appendChild(removeBtn);
    }

    card.appendChild(header);

    const body = document.createElement("div");
    body.className = "card-body";
    body.innerHTML = `<div class="card-loading"><div class="spinner"></div><p>Загрузка...</p></div>`;
    card.appendChild(body);

    return card;
}

function renderCardData(card, data) {
    const body = card.querySelector(".card-body");
    const current = data.current;
    const daily = data.daily;
    const info = getWeatherInfo(current.weather_code);

    let daysHtml = "";
    for (let i = 0; i < Math.min(3, daily.time.length); i++) {
        const dInfo = getWeatherInfo(daily.weather_code[i]);
        daysHtml += `
            <div class="day-item">
                <div class="day-name">${formatDayName(daily.time[i])}</div>
                <div class="day-desc">${dInfo.text}</div>
                <div class="day-temps">${Math.round(daily.temperature_2m_max[i])}° / ${Math.round(daily.temperature_2m_min[i])}°</div>
            </div>
        `;
    }

    body.innerHTML = `
        <div class="current-temp">${Math.round(current.temperature_2m)}°</div>
        <div class="current-desc">${info.text}</div>
        <div class="forecast-days">${daysHtml}</div>
    `;
}
function renderCardError(card, msg) {
    const body = card.querySelector(".card-body");
    body.innerHTML = `<div class="card-error"><p>${msg || "Не удалось загрузить данные"}</p></div>`;
}

async function loadWeatherFor(loc, card) {
    try {
        const data = await fetchWeather(loc.lat, loc.lon);
        renderCardData(card, data);
    } catch (e) {
        renderCardError(card, "Ошибка загрузки");
    }
}

function renderAll() {
    els.citiesContainer.innerHTML = "";
    if (!locations.length) {
        els.mainContent.classList.add("hidden");
        els.initialForm.classList.remove("hidden");
        els.refreshBtn.disabled = true;
        return;
    }

    els.initialForm.classList.add("hidden");
    els.mainContent.classList.remove("hidden");
    els.refreshBtn.disabled = false;

    locations.forEach(loc => {
        const card = createCardSkeleton(loc);
        els.citiesContainer.appendChild(card);
        loadWeatherFor(loc, card);
    });
}

async function refreshAll() {
    if (!locations.length) return;
    els.refreshBtn.disabled = true;
    const cards = els.citiesContainer.querySelectorAll(".city-card");
    cards.forEach(card => {
        const body = card.querySelector(".card-body");
        body.innerHTML = `<div class="card-loading"><div class="spinner"></div><p>Обновление...</p></div>`;
    });

    const promises = locations.map((loc, i) => {
        const card = cards[i];
        return loadWeatherFor(loc, card);
    });

    await Promise.allSettled(promises);
    els.refreshBtn.disabled = false;
}

function addLocation(city, isPrimary = false) {
    const exists = locations.some(l =>
        Math.abs(l.lat - city.latitude) < 0.05 && Math.abs(l.lon - city.longitude) < 0.05
    );
    if (exists && !isPrimary) {
        return false;
    }

    const loc = {
        id: generateId(),
        name: city.name + (city.admin1 ? `, ${city.admin1}` : ""),
        lat: city.latitude,
        lon: city.longitude,
        isPrimary: !!isPrimary
    };

    if (isPrimary) {
        locations = locations.filter(l => !l.isPrimary);
        locations.unshift(loc);
    } else {
        locations.push(loc);
    }

    saveToStorage();
    return true;
}

function requestGeo() {
    if (!navigator.geolocation) {
        showInitialForm();
        return;
    }

    els.globalLoading.classList.remove("hidden");

    navigator.geolocation.getCurrentPosition(
        async (pos) => {
            const { latitude, longitude } = pos.coords;
            const loc = {
                id: generateId(),
                name: "Текущее местоположение",
                lat: latitude,
                lon: longitude,
                isPrimary: true
            };
            locations = [loc];
            saveToStorage();
            els.globalLoading.classList.add("hidden");
            renderAll();
        },
        () => {
            els.globalLoading.classList.add("hidden");
            showInitialForm();
        },
        { timeout: 10000, maximumAge: 300000 }
    );
}

function showInitialForm() {
    els.initialForm.classList.remove("hidden");
    els.mainContent.classList.add("hidden");
    els.refreshBtn.disabled = true;
}

function init() {
    setupAutocomplete(els.cityInput, els.suggestions, els.cityError, els.confirmAddBtn);
    setupAutocomplete(els.initialCityInput, els.initialSuggestions, els.initialError, els.initialAddBtn);

    els.refreshBtn.addEventListener("click", refreshAll);

    els.addCityBtn.addEventListener("click", () => {
        selectedCity = null;
        els.cityInput.value = "";
        els.confirmAddBtn.disabled = true;
        els.cityError.classList.add("hidden");
        els.suggestions.classList.add("hidden");
        els.addModal.classList.remove("hidden");
        els.cityInput.focus();
    });

    els.closeModal.addEventListener("click", () => {
        els.addModal.classList.add("hidden");
    });

    els.addModal.addEventListener("click", (e) => {
        if (e.target === els.addModal) els.addModal.classList.add("hidden");
    });

    els.confirmAddBtn.addEventListener("click", () => {
        if (!selectedCity) {
            els.cityError.textContent = "Выберите город из списка";
            els.cityError.classList.remove("hidden");
            return;
        }
        const ok = addLocation(selectedCity, false);
        if (!ok) {
            els.cityError.textContent = "Этот город уже добавлен";
            els.cityError.classList.remove("hidden");
            return;
        }
        els.addModal.classList.add("hidden");
        renderAll();
    });

    els.initialAddBtn.addEventListener("click", () => {
        if (!selectedCity) {
            els.initialError.textContent = "Выберите город из списка";
            els.initialError.classList.remove("hidden");
            return;
        }
        addLocation(selectedCity, true);
        renderAll();
    });

    const hasData = loadFromStorage();
    if (hasData) {
        renderAll();
    } else {
        requestGeo();
    }
}

document.addEventListener("DOMContentLoaded", init);function init() {
    setupAutocomplete(els.cityInput, els.suggestions, els.cityError, els.confirmAddBtn);
    setupAutocomplete(els.initialCityInput, els.initialSuggestions, els.initialError, els.initialAddBtn);

    els.refreshBtn.addEventListener("click", refreshAll);

    els.addCityBtn.addEventListener("click", () => {
        selectedCity = null;
        els.cityInput.value = "";
        els.confirmAddBtn.disabled = true;
        els.cityError.classList.add("hidden");
        els.suggestions.classList.add("hidden");
        els.addModal.classList.remove("hidden");
        els.cityInput.focus();
    });

    els.closeModal.addEventListener("click", () => {
        els.addModal.classList.add("hidden");
    });

    els.addModal.addEventListener("click", (e) => {
        if (e.target === els.addModal) els.addModal.classList.add("hidden");
    });

    els.confirmAddBtn.addEventListener("click", () => {
        if (!selectedCity) {
            els.cityError.textContent = "Выберите город из списка";
            els.cityError.classList.remove("hidden");
            return;
        }
        const ok = addLocation(selectedCity, false);
        if (!ok) {
            els.cityError.textContent = "Этот город уже добавлен";
            els.cityError.classList.remove("hidden");
            return;
        }
        els.addModal.classList.add("hidden");
        renderAll();
    });

    els.initialAddBtn.addEventListener("click", () => {
        if (!selectedCity) {
            els.initialError.textContent = "Выберите город из списка";
            els.initialError.classList.remove("hidden");
            return;
        }
        addLocation(selectedCity, true);
        renderAll();
    });

    const hasData = loadFromStorage();
    if (hasData) {
        renderAll();
    } else {
        requestGeo();
    }
}

document.addEventListener("DOMContentLoaded", init);