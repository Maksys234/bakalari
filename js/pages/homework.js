// const HW_API_URL = "http://localhost:54321/functions/v1/fetch-homework";
const HW_API_URL = "https://fmhancdhndvnxxzftszu.supabase.co/functions/v1/fetch-homework"; // <-- Твой Supabase URL

let allTasks = []; 
let currentFilter = 'active'; // 'active' | 'all'

document.addEventListener('DOMContentLoaded', () => {
    initPage('homework');
    loadHomeworks();
});

// ПЕРЕКЛЮЧЕНИЕ ФИЛЬТРА
function setFilter(filterType, btn) {
    currentFilter = filterType;
    document.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    
    // Перерисовываем
    renderList(allTasks);
}

async function loadHomeworks() {
    const list = document.getElementById('homeworkList');
    const refreshBtn = document.querySelector('.refresh-btn-icon i');
    
    list.innerHTML = `<div class="loader-placeholder"><div class="loader"></div><p>Načítám úkoly...</p></div>`;
    if(refreshBtn) refreshBtn.classList.add('bx-spin');

    const creds = JSON.parse(localStorage.getItem('creds') || '{}');

    try {
        const response = await fetch(HW_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                username: creds.u, 
                password: creds.p,
                mode: 'list' 
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            allTasks = data.data;
            renderList(allTasks);
        } else {
            list.innerHTML = `<div style="text-align:center; padding:20px; color:red">Chyba: ${data.error}</div>`;
        }
    } catch (e) {
        console.error(e);
        list.innerHTML = `<div style="text-align:center; padding:20px; color:red">Offline</div>`;
    } finally {
        if(refreshBtn) refreshBtn.classList.remove('bx-spin');
    }
}

function renderList(tasks) {
    const list = document.getElementById('homeworkList');
    
    // Текущее время (обнуляем часы, чтобы сравнивать только даты)
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    // Максимальная дата в будущем (+2 месяца)
    const maxFuture = new Date();
    maxFuture.setDate(now.getDate() + 62); 

    const filteredTasks = tasks.filter(task => {
        // Если выбран фильтр "История" (Vše) - показываем абсолютно всё
        if (currentFilter === 'all') return true;

        // Парсим дедлайн
        const deadline = parseCzechDate(task.dueDate);
        
        // Если дату не поняли, лучше скрыть, чтобы не мусорить
        if (!deadline) return false;

        // --- ЖЕСТКИЙ ФИЛЬТР ---
        
        // 1. Убираем всё, что было раньше СЕГОДНЯШНЕГО ДНЯ.
        // Если дедлайн был вчера (deadline < now) -> в мусорку.
        if (deadline < now) return false;

        // 2. Убираем слишком далекое будущее (дальше 2 месяцев)
        if (deadline > maxFuture) return false;

        // Остается только то, что нужно сдать Сегодня, Завтра и т.д.
        return true;
    });

    // Если пусто
    if (filteredTasks.length === 0) {
        if (currentFilter === 'active') {
            // Если пусто в актуальном
            list.innerHTML = `
                <div style="text-align:center; padding:50px 20px; color:var(--text-muted)">
                    <i class='bx bx-coffee' style="font-size:3rem; color:#22c55e; margin-bottom:10px;"></i><br>
                    <span style="font-size:1.1rem; color:white; font-weight:600">Žádné úkoly!</span><br>
                    Máš volno.<br><br>
                    <small onclick="setFilter('all', this.parentElement)" style="text-decoration:underline; cursor:pointer; opacity:0.7">
                        Zobrazit staré úkoly
                    </small>
                </div>`;
        } else {
            // Если вообще пусто
            list.innerHTML = `<div style="text-align:center; padding:40px; color:var(--text-muted)">Seznam je prázdný.</div>`;
        }
        return;
    }

    // Сортировка: Сначала то, что горит (ближайшие даты)
    filteredTasks.sort((a, b) => {
        const dateA = parseCzechDate(a.dueDate) || new Date(0);
        const dateB = parseCzechDate(b.dueDate) || new Date(0);
        return dateA - dateB;
    });

    let html = "";
    filteredTasks.forEach(task => {
        // Проверка: Если дедлайн СЕГОДНЯ - красим красным
        const deadline = parseCzechDate(task.dueDate);
        const isToday = deadline && deadline.getTime() === now.getTime();
        const deadlineColor = isToday ? "#ef4444" : "#94a3b8"; 
        const deadlineText = isToday ? "Do: DNES!" : `Do: ${task.dueDate}`;

        html += `
        <div class="hw-card ${task.isDone ? 'done' : ''}" onclick="openDetail('${task.id}', '${task.subject}')">
            <div class="hw-left">
                <span class="hw-subject">${task.subject}</span>
                <span class="hw-date">${task.assignedDate}</span>
            </div>
            <div class="hw-body">
                <div class="hw-title">${task.title}</div>
                <div class="hw-deadline" style="color: ${deadlineColor}">
                    <i class='bx bx-time-five'></i> ${deadlineText}
                </div>
            </div>
        </div>`;
    });
    list.innerHTML = html;
}

// --- ПАРСЕР ДАТ ---
function parseCzechDate(dateStr) {
    if (!dateStr) return null;
    
    // "7. 1." -> ["7", " 1"]
    const parts = dateStr.replace(/\.$/, '').split('.');
    if (parts.length < 2) return null;

    const day = parseInt(parts[0].trim());
    const month = parseInt(parts[1].trim()) - 1; // 0..11
    
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); 

    let year = currentYear;

    // ЛОГИКА СМЕНЫ ГОДА (Учебный год)
    // Если сейчас Осень (Сент-Дек), а задача на Весну (Янв-Июнь) -> +1 Год
    if (currentMonth >= 8 && month < 7) { 
        year = currentYear + 1;
    }
    // Если сейчас Весна (Янв-Июнь), а задача на Осень (Сент-Дек) -> -1 Год (прошлый)
    else if (currentMonth < 7 && month >= 8) {
        year = currentYear - 1;
    }

    const d = new Date(year, month, day);
    d.setHours(23, 59, 59); 
    return d;
}

// --- ДЕТАЛИ ---
async function openDetail(hwId, subject) {
    const modal = document.getElementById('hwModal');
    const descBox = document.getElementById('modalDescription');
    const attachBox = document.getElementById('modalAttachments');
    
    document.getElementById('modalSubject').innerText = subject;
    descBox.innerHTML = `<div style="text-align:center; padding:20px"><i class='bx bx-loader-alt bx-spin' style="font-size:2rem"></i><br>Stahuji zadání...</div>`;
    attachBox.innerHTML = "";
    modal.classList.remove('hidden');

    const creds = JSON.parse(localStorage.getItem('creds') || '{}');

    try {
        const response = await fetch(HW_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                username: creds.u, 
                password: creds.p,
                mode: 'detail',
                hwId: hwId
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            descBox.innerHTML = data.data.rawHtml; 
            if (data.data.attachments && data.data.attachments.length > 0) {
                let attachHtml = "<h3>Přílohy:</h3>";
                data.data.attachments.forEach(att => {
                    attachHtml += `<a href="${att.url}" target="_blank"><i class='bx bx-paperclip'></i> ${att.name}</a>`;
                });
                attachBox.innerHTML = attachHtml;
            }
        } else {
            descBox.innerText = "Chyba načítání detailů.";
        }
    } catch (e) {
        descBox.innerText = "Chyba připojení.";
    }
}

document.querySelector('.close-modal').onclick = () => document.getElementById('hwModal').classList.add('hidden');
window.onclick = (e) => { 
    if(e.target == document.getElementById('hwModal')) document.getElementById('hwModal').classList.add('hidden'); 
}