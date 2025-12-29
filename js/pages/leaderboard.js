const LB_API_URL = "https://fmhancdhndvnxxzftszu.supabase.co/functions/v1/fetch-leaderboard";

// Глобальные переменные для хранения данных (чтобы не качать второй раз для модалки)
let cachedLeaderboard = [];
let cachedMyRank = -1;

async function loadLeaderboard() {
    const miniList = document.getElementById('miniLeaderboardList');
    const refreshBtn = document.querySelector('.refresh-btn-icon i');
    if(refreshBtn) refreshBtn.classList.add('bx-spin');

    const creds = JSON.parse(localStorage.getItem('creds') || '{}');
    
    try {
        const response = await fetch(LB_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: creds.u }) 
        });

        const data = await response.json();

        if (data.success) {
            cachedLeaderboard = data.leaderboard;
            cachedMyRank = data.myRank;
            
            // Рисуем виджет
            renderMiniWidget(cachedLeaderboard, cachedMyRank);
        } else {
            miniList.innerHTML = `<div style="padding:10px; color:red; text-align:center">Chyba</div>`;
        }
    } catch (e) {
        console.error(e);
        miniList.innerHTML = `<div style="padding:10px; color:red; text-align:center">Offline</div>`;
    } finally {
        if(refreshBtn) refreshBtn.classList.remove('bx-spin');
    }
}

// --- ОТРИСОВКА ВИДЖЕТА (Справа) ---
function renderMiniWidget(users, myRank) {
    const list = document.getElementById('miniLeaderboardList');
    let html = "";
    
    if (users.length === 0) {
        list.innerHTML = `<div style="text-align:center; padding:20px; color:grey">Žádná data</div>`;
        return;
    }

    // 1. Берем ТОП 10
    const top10 = users.slice(0, 10);
    
    top10.forEach((user, index) => {
        html += generateRowHTML(user, index + 1, true); // true = compact mode
    });

    // 2. Если я не в топ 10, добавляем меня снизу
    if (myRank > 10) {
        // Разделитель
        html += `<div class="separator-row">•••</div>`;
        
        // Находим меня в списке
        const me = users.find(u => u.isMe);
        if (me) {
            html += generateRowHTML(me, myRank, true);
        }
    } else if (myRank === -1) {
        // Если профиль скрыт или ошибка
        html += `<div class="separator-row"></div>`;
        html += `<div style="text-align:center; font-size:0.8rem; color:grey; padding:5px;">Nejste v žebříčku</div>`;
    }

    list.innerHTML = html;
}

// --- ОТРИСОВКА ПОЛНОГО СПИСКА (Модалка) ---
function renderFullTable(users) {
    const list = document.getElementById('fullLeaderboardList');
    let html = "";
    
    users.forEach((user, index) => {
        html += generateRowHTML(user, index + 1, false); // false = full mode
    });
    
    list.innerHTML = html;
}

// --- ГЕНЕРАТОР HTML СТРОКИ ---
function generateRowHTML(user, rank, isCompact) {
    // Определяем имя: "Nick (Vy)"
    let displayName = user.nickname || `Student`;
    if (user.isMe) {
        displayName += " (Vy)";
    }

    const userClass = user.className || "??";
    const activeClass = user.isMe ? "active" : "";
    
    // Цвета ранга
    let rankColorClass = "";
    if (rank === 1) rankColorClass = "top1";
    else if (rank === 2) rankColorClass = "top2";
    else if (rank === 3) rankColorClass = "top3";

    if (isCompact) {
        // Версия для Виджета
        return `
        <div class="w-item ${activeClass}">
            <div class="w-rank ${rankColorClass}">${rank}</div>
            <div class="w-info">
                <span class="w-class">${userClass}</span>
                <span class="w-name ${user.isMe ? 'me':''}">${displayName}</span>
            </div>
            <span class="w-avg">${user.avg.toFixed(2)}</span>
        </div>`;
    } else {
        // Версия для Модалки (пошире)
        return `
        <div class="full-item ${activeClass}" style="${user.isMe ? 'background:rgba(59,130,246,0.1)':''}">
            <div class="full-rank ${rankColorClass}">${rank}.</div>
            <div style="flex:1; display:flex; flex-direction:column;">
                <div style="display:flex; align-items:center; gap:8px;">
                    <span class="w-class">${userClass}</span>
                    <span style="font-weight:600; color:${user.isMe ? '#60a5fa':'white'}">${displayName}</span>
                </div>
            </div>
            <div style="font-weight:700; font-size:1.1rem;">${user.avg.toFixed(2)}</div>
        </div>`;
    }
}

// --- МОДАЛКА ЛОГИКА ---
window.openFullLeaderboard = function() {
    const modal = document.getElementById('lbModal');
    modal.classList.remove('hidden');
    // Рендерим полный список при открытии
    renderFullTable(cachedLeaderboard);
}

window.closeFullLeaderboard = function() {
    document.getElementById('lbModal').classList.add('hidden');
}

// Закрытие по клику вне окна
window.onclick = function(event) {
    const modal = document.getElementById('lbModal');
    if (event.target == modal) {
        closeFullLeaderboard();
    }
}