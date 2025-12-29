const API_URL = "https://fmhancdhndvnxxzftszu.supabase.co/functions/v1/fetch-grades";

// --- GLOBAL STATE (Живет только пока открыта вкладка) ---
window.appData = {
    grades: [],
    meta: {},
    settings: {}
};

// --- 1. CORE: INIT & AUTH ---
function initPage(pageName) {
    // Проверка авторизации (Логин/Пароль храним, иначе пользоваться невозможно)
    const creds = localStorage.getItem('creds');
    if (!creds) {
        window.location.href = 'index.html';
        return;
    }
    // Рендер меню
    renderSidebar(pageName);
}

function renderSidebar(activePage) {
    const navHTML = `
    <nav class="navbar">
        <div class="nav-brand"><i class='bx bxs-school'></i><span>Bakaláři Pro</span></div>
        <ul class="nav-links">
            <li class="${activePage === 'dashboard' ? 'active' : ''}" onclick="window.location.href='dashboard.html'"><i class='bx bx-home-alt-2'></i> <span>Přehled</span></li>
            <li class="${activePage === 'grades' ? 'active' : ''}" onclick="window.location.href='grades.html'"><i class='bx bx-book-bookmark'></i> <span>Známky</span></li>
            <li class="${activePage === 'timetable' ? 'active' : ''}" onclick="window.location.href='timetable.html'"><i class='bx bx-time-five'></i> <span>Rozvrh</span></li>
            <li class="${activePage === 'profile' ? 'active' : ''}" onclick="window.location.href='profile.html'"><i class='bx bx-user'></i> <span>Profil</span></li>
        </ul>
    </nav>`;
    document.getElementById('nav-placeholder').innerHTML = navHTML;
}

// --- 2. DATA FETCHING (ALWAYS LIVE) ---
async function loadDataFromServer() {
    const creds = JSON.parse(localStorage.getItem('creds'));
    if (!creds) return null;

    try {
        console.log("[App] Fetching fresh data...");
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: creds.u, password: creds.p })
        });
        
        const data = await response.json();

        if (data.success) {
            window.appData = {
                grades: data.parsed_grades || [],
                meta: data.subjects_meta || {},
                settings: data.settings || {},
                
                // НОВЫЕ ПОЛЯ
                user_info: data.user_info || {}, 
                global_stats: data.global_stats || {}
            };
            
            updateLastUpdateText(new Date());
            return window.appData;
        } else {
            console.error("Server error:", data.error);
            return null;
        }
    } catch (e) {
        console.error("Network error:", e);
        return null;
    }
}

// --- 3. UTILS ---
function calculateStats(grades) {
    let sum = 0, weight = 0;
    grades.forEach(g => {
        let val = parseFloat(g.grade.replace(',', '.').replace('-', '.5'));
        if (!isNaN(val)) { let w = g.weight || 1; sum += val * w; weight += w; }
    });
    return { sum, weight, avg: weight === 0 ? "—" : (sum / weight).toFixed(2) };
}

function getAvgColorClass(avg) {
    if (avg === "—") return "text-muted";
    const n = parseFloat(avg);
    if (n < 1.50) return "g1"; if (n < 2.50) return "g2"; if (n < 3.50) return "g3"; if (n < 4.30) return "g4"; return "g5";
}

function updateLastUpdateText(date) {
    const el = document.getElementById('lastUpdate');
    if (el) el.innerText = "Aktualizováno: " + date.toLocaleTimeString();
}

// Сохранение целей (все равно шлем в БД, кэш не трогаем)
// Универсальная функция сохранения настроек
// --- SETTINGS SYNC ---
async function updateSettings(newSettingsPart) {
    const creds = JSON.parse(localStorage.getItem('creds'));
    if (!creds) return;

    // 1. Обновляем локальный стейт (оперативку)
    if (!window.appData.settings) window.appData.settings = {};
    
    // Объединяем старые настройки с новыми (merge)
    // Например: было { goals: {...} }, пришло { public_profile: true }
    // Стало: { goals: {...}, public_profile: true }
    window.appData.settings = { ...window.appData.settings, ...newSettingsPart };
    
    // 2. Отправляем на сервер (чтобы он обновил базу)
    // Мы используем тот же endpoint fetch-grades, так как он умеет принимать settings
    try {
        console.log("[App] Syncing settings...", newSettingsPart);
        
        // Отправляем запрос фоном, не блокируем интерфейс
        await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                username: creds.u, 
                password: creds.p, 
                settings: window.appData.settings 
            })
        });
        console.log("[App] Settings saved to DB.");
    } catch (e) {
        console.warn("[App] Failed to sync settings (Offline?)");
    }
}

function logout() { localStorage.clear(); window.location.href = 'index.html'; }

// Кнопка обновления теперь просто перезагружает страницу, так как загрузка идет при старте
window.forceRefresh = function() { location.reload(); }