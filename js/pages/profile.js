document.addEventListener('DOMContentLoaded', async () => {
    // 1. Инициализация страницы
    initPage('profile');

    // 2. Если данных нет - грузим с сервера
    if (!window.appData.user_info || !window.appData.global_stats) {
        await loadDataFromServer();
    }
    
    // 3. Рисуем данные профиля (Имя, Статистика)
    renderUserProfile();
    
    // 4. Настраиваем форму (Тумблер и Ник)
    initSettingsForm();
});

function renderUserProfile() {
    // --- ДАННЫЕ ПОЛЬЗОВАТЕЛЯ ---
    const creds = JSON.parse(localStorage.getItem('creds') || '{}');
    const loginName = creds.u || "Student";
    
    let displayName = loginName;
    let displayClass = "Student";
    let initials = loginName.slice(0, 2).toUpperCase();

    // Если есть данные с сервера
    if (window.appData.user_info) {
        if (window.appData.user_info.realName) {
            displayName = window.appData.user_info.realName; 
            const parts = displayName.split(' ');
            if (parts.length >= 2) initials = (parts[0][0] + parts[1][0]).toUpperCase();
        }
        if (window.appData.user_info.className) {
            displayClass = window.appData.user_info.className; 
        }
    }

    // Заполняем HTML
    const nameEl = document.getElementById('userName');
    const avatarEl = document.getElementById('userAvatar');
    const badgeEl = document.querySelector('.profile-badge');

    if (nameEl) nameEl.innerText = displayName;
    if (avatarEl) avatarEl.innerText = initials;
    if (badgeEl) badgeEl.innerText = displayClass;

    // --- СТАТИСТИКА ---
    const stats = window.appData.global_stats;
    const avgEl = document.getElementById('totalAvg');
    const countEl = document.getElementById('totalGradesCount');
    
    if (stats) {
        if (avgEl) avgEl.innerText = stats.avg ? stats.avg.toFixed(2) : "—";
        if (countEl) countEl.innerText = stats.count || "0";
    }
}

function initSettingsForm() {
    const toggle = document.getElementById('publicProfileToggle');
    const nickSection = document.getElementById('nicknameSection');
    const nickInput = document.getElementById('nicknameInput');

    // Подставляем сохраненные настройки
    if (toggle && window.appData.settings) {
        const settings = window.appData.settings;

        // Тумблер
        if (settings.public_profile === true) {
            toggle.checked = true;
            if (nickSection) nickSection.style.display = 'block';
        } else {
            toggle.checked = false;
            if (nickSection) nickSection.style.display = 'none';
        }

        // Никнейм
        if (settings.custom_nickname) {
            if (nickInput) nickInput.value = settings.custom_nickname;
        }
    }
    
    // Обновляем превьюшку
    updateNicknamePreview();
    
    // Live Preview при вводе
    if(nickInput) {
        nickInput.addEventListener('input', updateNicknamePreview);
    }
}

// --- ОБРАБОТЧИК ТУМБЛЕРА ---
window.togglePublicProfile = function() {
    const toggle = document.getElementById('publicProfileToggle');
    const nickSection = document.getElementById('nicknameSection');
    
    if (!toggle) return;
    const isPublic = toggle.checked;

    // Показываем/скрываем настройки ника
    if (nickSection) nickSection.style.display = isPublic ? 'block' : 'none';

    // Сохраняем
    updateSettings({ public_profile: isPublic });
}

// --- СОХРАНЕНИЕ НИКА ---
window.saveNickname = function() {
    const nickInput = document.getElementById('nicknameInput');
    const btn = document.querySelector('.icon-btn'); // Кнопка с дискеткой
    
    let newNick = nickInput.value.trim();
    if (newNick.length > 15) { alert("Max 15 znaků!"); return; }
    if (newNick === "") newNick = null;

    // Анимация
    const originalContent = btn.innerHTML;
    btn.innerHTML = "<i class='bx bx-loader-alt bx-spin'></i>";
    
    updateSettings({ custom_nickname: newNick }).then(() => {
        btn.innerHTML = "<i class='bx bx-check'></i>";
        btn.style.background = "#22c55e"; // Зеленый
        
        setTimeout(() => {
            btn.innerHTML = originalContent;
            btn.style.background = ""; // Возвращаем цвет
        }, 1500);
        
        updateNicknamePreview();
    });
}

// --- ПРЕДПРОСМОТР ---
function updateNicknamePreview() {
    const nickInput = document.getElementById('nicknameInput');
    const previewName = document.getElementById('previewName');
    const previewClass = document.getElementById('previewClass');
    
    // Класс
    let cls = "??";
    if (window.appData.user_info && window.appData.user_info.className) {
        cls = window.appData.user_info.className;
    }
    if(previewClass) previewClass.innerText = cls;

    // Имя
    let currentVal = nickInput ? nickInput.value.trim() : "";
    
    if (currentVal) {
        previewName.innerText = currentVal;
        previewName.style.color = "#60a5fa"; // Синий (кастом)
    } else {
        // Если поле пустое -> Реальное имя
        let realName = "Student";
        if (window.appData.user_info && window.appData.user_info.realName) {
            realName = window.appData.user_info.realName;
        }
        previewName.innerText = realName;
        previewName.style.color = "#94a3b8"; // Серый (дефолт)
    }
}

// --- ОЧИСТКА ---
window.clearCache = function() {
    if(confirm("Opravdu vymazat data?")) {
        localStorage.clear();
        window.location.href = 'index.html';
    }
}