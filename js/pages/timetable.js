// const TIMETABLE_API_URL = "http://localhost:54321/functions/v1/fetch-timetable";
const TIMETABLE_API_URL = "https://fmhancdhndvnxxzftszu.supabase.co/functions/v1/fetch-timetable"; // <-- Твой ID, если он не менялся

let currentMode = 'current';

document.addEventListener('DOMContentLoaded', () => {
    initPage('timetable');
    loadTimetable();
});

function switchMode(mode, btn) {
    currentMode = mode;
    document.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    loadTimetable();
}

async function loadTimetable() {
    const container = document.getElementById('timetableGrid');
    const refreshBtn = document.querySelector('.refresh-btn-icon i');
    
    container.innerHTML = `<div class="loader-placeholder"><div class="loader"></div><p>Synchronizuji data (${currentMode})...</p></div>`;
    if(refreshBtn) refreshBtn.classList.add('bx-spin');

    const creds = JSON.parse(localStorage.getItem('creds') || '{}');

    try {
        const response = await fetch(TIMETABLE_API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                username: creds.u, 
                password: creds.p,
                mode: currentMode
            })
        });
        
        const data = await response.json();
        
        if (data.success && data.data) {
            renderTimetable(data.data);
        } else {
            container.innerHTML = `<div style="text-align:center; padding:40px; color:#ef4444">Chyba: ${data.error || "Neznámá"}</div>`;
        }
    } catch (e) {
        console.error(e);
        container.innerHTML = `<div style="text-align:center; padding:40px; color:#ef4444">Chyba připojení</div>`;
    } finally {
        if(refreshBtn) refreshBtn.classList.remove('bx-spin');
    }
}

function renderTimetable(data) {
    const container = document.getElementById('timetableGrid');
    let html = "";

    // 1. ПОДГОТОВКА ШАПКИ (ЧАСЫ)
    // Если часы с сервера пришли пустые, создаем заглушку 0..9
    let hours = data.hours && data.hours.length > 0 ? data.hours : [];
    if(hours.length === 0) {
        for(let i=0; i<=9; i++) hours.push({num: i, time: ""});
    }

    let headerCells = `<div class="tt-corner"></div>`; // Пустой угол
    hours.forEach(h => {
        headerCells += `
        <div class="tt-header-cell">
            <span class="h-num">${h.num}</span>
            <span class="h-time">${h.time}</span>
        </div>`;
    });
    html += `<div class="tt-row header-row">${headerCells}</div>`;

    // 2. ОТРИСОВКА ДНЕЙ
    data.days.forEach(day => {
        let lessonsHtml = "";
        
        const dayHeader = `
            <div class="tt-day-header">
                <span class="d-name">${day.name}</span>
                <span class="d-date">${day.date}</span>
            </div>`;

        // Проверка: это Каникулы (один большой ивент)?
        if (day.lessons.length === 1 && day.lessons[0].type === 'event') {
             lessonsHtml += `
                <div class="tt-lesson event-full">
                    <span class="l-subj">${day.lessons[0].title}</span>
                </div>`;
        } else {
            // Обычный день: выводим уроки (включая empty)
            day.lessons.forEach(lesson => {
                if (lesson.type === 'empty') {
                    lessonsHtml += `<div class="tt-lesson empty"></div>`;
                } 
                else if (lesson.type === 'lesson') {
                    const isSub = lesson.changeInfo || lesson.isPink;
                    // Подготовка данных для модалки
                    const modalData = encodeURIComponent(JSON.stringify(lesson));
                    
                    lessonsHtml += `
                    <div class="tt-lesson ${isSub ? 'substitution' : ''}" onclick="openLesson('${modalData}')">
                        <span class="l-subj">${lesson.subject}</span>
                        <span class="l-room">${lesson.room}</span>
                    </div>`;
                }
            });
        }

        html += `<div class="tt-row body-row">${dayHeader}${lessonsHtml}</div>`;
    });

    container.innerHTML = html;
}

// ОТКРЫТИЕ МОДАЛКИ
function openLesson(jsonString) {
    if(!jsonString) return;
    const data = JSON.parse(decodeURIComponent(jsonString));
    
    // Заполняем поля
    document.getElementById('modalSubject').innerText = data.subject || "Předmět";
    document.getElementById('modalTeacher').innerText = data.teacher || "Neznámý";
    document.getElementById('modalRoom').innerText = data.room || "??";
    document.getElementById('modalTopic').innerText = data.theme || "Bez tématu";
    
    const timeEl = document.getElementById('modalTime');
    if (data.changeInfo) {
        timeEl.innerText = data.changeInfo;
        timeEl.style.color = "#f472b6"; // Розовый
    } else {
        timeEl.innerText = "Detail hodiny";
        timeEl.style.color = "white";
    }

    const modal = document.getElementById('lessonModal');
    modal.classList.remove('hidden');
}

// ЗАКРЫТИЕ МОДАЛКИ
document.querySelector('.close-modal').onclick = () => document.getElementById('lessonModal').classList.add('hidden');
window.onclick = (e) => { 
    const modal = document.getElementById('lessonModal');
    if(e.target == modal) modal.classList.add('hidden'); 
}