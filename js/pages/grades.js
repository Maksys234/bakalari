// Переменные для хранения инстансов графиков, чтобы уничтожать старые перед перерисовкой
let barChartInstance = null;
let doughnutChartInstance = null;

document.addEventListener('DOMContentLoaded', async () => {
    initPage('grades');

    const grid = document.getElementById('subjectsGrid');
    const analyticsSection = document.getElementById('analyticsSection');

    // Loader
    grid.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 100px 0;">
            <div class="loader" style="display:inline-block; width: 40px; height: 40px; border-width: 4px;"></div>
            <p style="margin-top: 20px; color: var(--text-muted);">Analyzuji data...</p>
        </div>
    `;

    // Fetch Live Data
    const data = await loadDataFromServer();

    if (!data || !data.grades || data.grades.length === 0) {
        grid.innerHTML = `
            <div style="grid-column: 1/-1; text-align:center; padding: 40px; color: var(--text-muted);">
                <i class='bx bx-ghost' style="font-size: 3rem; margin-bottom: 10px;"></i>
                <h3>Žádná data</h3>
                <button onclick="forceRefresh()" style="margin-top:20px; padding: 10px 20px; border-radius: 8px;">Zkusit znovu</button>
            </div>`;
        analyticsSection.classList.add('hidden');
    } else {
        // Показываем контент
        analyticsSection.classList.remove('hidden');
        renderPageCharts(data.grades); // <--- РИСУЕМ ГРАФИКИ
        renderGradesList(data.grades); // <--- РИСУЕМ СПИСОК
    }
});

// --- CHARTS LOGIC ---
function renderPageCharts(flatGrades) {
    // Настройки шрифтов
    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.color = '#64748b';

    // 1. ПОДГОТОВКА ДАННЫХ
    const subjects = {};
    const gradeCounts = { 1:0, 2:0, 3:0, 4:0, 5:0 };

    flatGrades.forEach(g => {
        // Для списка предметов
        if (!subjects[g.subject]) subjects[g.subject] = [];
        subjects[g.subject].push(g);

        // Для счетчика оценок
        const numeric = parseInt(g.grade.replace(/[^0-9]/g, ''));
        if (numeric >= 1 && numeric <= 5) gradeCounts[numeric]++;
    });

    // Считаем средние баллы для каждого предмета
    let subjectStats = Object.keys(subjects).map(name => {
        const stats = calculateStats(subjects[name]);
        return { 
            name: name, 
            avg: parseFloat(stats.avg) || 0 
        };
    }).filter(s => s.avg > 0); // Убираем предметы без оценок

    // Сортируем: Сначала лучшие (меньший балл), потом худшие
    subjectStats.sort((a, b) => a.avg - b.avg);

    // --- CHART 1: BAR (SUBJECTS RANKING) ---
    const ctxBar = document.getElementById('subjectBarChart').getContext('2d');
    if (barChartInstance) barChartInstance.destroy();

    // Динамические цвета для столбиков
    const barColors = subjectStats.map(s => {
        if(s.avg < 1.5) return '#22c55e'; // Green
        if(s.avg < 2.5) return '#84cc16'; // Lime
        if(s.avg < 3.5) return '#eab308'; // Yellow
        if(s.avg < 4.3) return '#f97316'; // Orange
        return '#ef4444';                 // Red
    });

    barChartInstance = new Chart(ctxBar, {
        type: 'bar',
        data: {
            labels: subjectStats.map(s => s.name),
            datasets: [{
                label: 'Průměr',
                data: subjectStats.map(s => s.avg),
                backgroundColor: barColors,
                borderRadius: 6,
                barThickness: 'flex',
                maxBarThickness: 30
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            indexAxis: 'x', // Вертикальные столбики
            plugins: { legend: { display: false } },
            scales: {
                y: {
                    min: 1, max: 5, reverse: true, // 1 вверху
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: { stepSize: 0.5 }
                },
                x: {
                    grid: { display: false },
                    ticks: { 
                        autoSkip: false, 
                        maxRotation: 45, 
                        minRotation: 0,
                        font: { size: 10 }
                    }
                }
            }
        }
    });

    // --- CHART 2: DOUGHNUT (GRADES DISTRIBUTION) ---
    const ctxPie = document.getElementById('gradesDoughnutChart').getContext('2d');
    if (doughnutChartInstance) doughnutChartInstance.destroy();

    doughnutChartInstance = new Chart(ctxPie, {
        type: 'doughnut',
        data: {
            labels: ['1 (Výborně)', '2 (Chvalitebně)', '3 (Dobře)', '4 (Dostatečně)', '5 (Nedostatečně)'],
            datasets: [{
                data: [gradeCounts[1], gradeCounts[2], gradeCounts[3], gradeCounts[4], gradeCounts[5]],
                backgroundColor: ['#22c55e', '#84cc16', '#eab308', '#f97316', '#ef4444'],
                borderWidth: 0,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '70%', // Толщина бублика
            plugins: {
                legend: { 
                    position: 'right', 
                    labels: { boxWidth: 12, font: { size: 11 } } 
                }
            }
        }
    });
}


// --- LIST RENDER LOGIC (Оставляем как было) ---
function renderGradesList(flatGrades) {
    const grid = document.getElementById('subjectsGrid');
    const userGoals = window.appData.settings.goals || {};
    const subjectsMeta = window.appData.meta || {};

    grid.innerHTML = "";
    
    const subjects = {};
    flatGrades.forEach(g => {
        if (!subjects[g.subject]) subjects[g.subject] = [];
        subjects[g.subject].push(g);
    });

    for (const [subjectName, gradesList] of Object.entries(subjects)) {
        const stats = calculateStats(gradesList);
        const avgColorClass = getAvgColorClass(stats.avg);
        const hasGoal = userGoals[subjectName] ? "🎯" : "";

        // Badge
        let finalBadgeHtml = "";
        const officialFinal = subjectsMeta[subjectName]?.finalGrade;
        if (officialFinal) {
            finalBadgeHtml = `<div class="final-badge final-official">${officialFinal}</div>`;
        } else {
            let predicted = "?";
            const avg = parseFloat(stats.avg);
            if (!isNaN(avg)) {
                if (avg < 1.50) predicted = 1; else if (avg < 2.50) predicted = 2; else if (avg < 3.50) predicted = 3; else if (avg < 4.30) predicted = 4; else predicted = 5;
            }
            finalBadgeHtml = `<div class="final-badge final-predicted">${predicted}</div>`;
        }

        const chips = gradesList.map(g => {
            const mainGrade = g.grade.replace(/[^0-9]/g, '') || 'N';
            let wClass = g.weight >= 8 ? 'weight-high' : (g.weight <= 3 ? 'weight-low' : 'weight-mid');
            return `<div class="grade-chip g-${mainGrade} ${wClass}" title="${g.topic} (${g.date})">${g.grade}</div>`;
        }).join('');

        const cardHTML = `
            <div class="subject-card">
                <div class="subject-header">
                    <div class="subject-header-left">
                        <span class="subject-name">${subjectName}</span>
                        ${finalBadgeHtml}
                    </div>
                    <span class="subject-avg" style="color: var(--${avgColorClass})" 
                          onclick="handleOpenModal('${subjectName}', ${stats.avg}, ${stats.sum}, ${stats.weight})">
                        ${stats.avg} ${hasGoal}
                    </span>
                </div>
                <div class="grades-row">${chips}</div>
            </div>`;
        
        grid.innerHTML += cardHTML;
    }
}

// --- MODAL LOGIC (Для кликов по карточкам) ---
const modal = document.getElementById('goalModal');
const modalSubject = document.getElementById('modalSubject');
const modalCurrentAvg = document.getElementById('modalCurrentAvg');
const targetGradeSpan = document.getElementById('targetGrade');
const calcResult = document.getElementById('calculationResult');
const btnClose = document.querySelector('.close-modal');
const btnMinus = document.getElementById('btnMinus');
const btnPlus = document.getElementById('btnPlus');

let activeSubjectStats = { sum: 0, weight: 0 };
let currentTarget = 1;
let currentSubject = "";

window.handleOpenModal = function(subject, avg, sum, weight) {
    currentSubject = subject;
    activeSubjectStats = { sum, weight };
    
    const userGoals = window.appData.settings.goals || {};
    if (userGoals[subject]) {
        currentTarget = userGoals[subject];
    } else {
        let grade = 5;
        if (avg < 4.30) grade = 4; if (avg < 3.50) grade = 3; if (avg < 2.50) grade = 2; if (avg < 1.50) grade = 1;
        currentTarget = grade;
    }

    modalSubject.innerText = subject;
    modalCurrentAvg.innerText = avg;
    updateGoalCalculation();
    modal.classList.remove('hidden');
}

if(btnClose) btnClose.onclick = closeModal;
if(btnMinus) btnMinus.onclick = () => changeGoal(-1);
if(btnPlus) btnPlus.onclick = () => changeGoal(1);
window.onclick = function(event) { if (event.target == modal) closeModal(); }

function closeModal() {
    modal.classList.add('hidden');
    saveGoalsToCloud(window.appData.settings.goals || {});
    renderGradesList(window.appData.grades);
}

function changeGoal(delta) {
    currentTarget += delta; if (currentTarget < 1) currentTarget = 1; if (currentTarget > 4) currentTarget = 4;
    if (!window.appData.settings.goals) window.appData.settings.goals = {};
    window.appData.settings.goals[currentSubject] = currentTarget;
    updateGoalCalculation();
}

function updateGoalCalculation() {
    targetGradeSpan.innerText = currentTarget;
    let limit = 5.00;
    if (currentTarget === 1) limit = 1.50; else if (currentTarget === 2) limit = 2.50; else if (currentTarget === 3) limit = 3.50; else if (currentTarget === 4) limit = 4.30;
    const { sum, weight } = activeSubjectStats;
    let currentAvg = weight === 0 ? 0 : sum / weight;
    let html = "";
    if (currentAvg < limit) {
        if (currentTarget === 5) html = `<div class="gold-text" style="color:#94a3b8">Užíváš si život? (Máš 5)</div>`;
        else {
            let allowedFives = 0, tempSum = sum, tempWeight = weight;
            for(let i = 1; i <= 50; i++) {
                let nextSum = tempSum + 50; let nextWeight = tempWeight + 10;
                if (parseFloat((nextSum / nextWeight).toFixed(4)) < limit) { allowedFives = i; tempSum = nextSum; tempWeight = nextWeight; } else break;
            }
            if (allowedFives > 0) html = `<div class="gold-text">Můžeš si dovolit: <span class="gold-badge" style="color:#f97316;border-color:#f97316">${allowedFives}x známku 5</span></div>`;
            else html = `<div class="gold-text"><span style="color:#ef4444">Pozor! Žádnou pětku!</span></div>`;
        }
    } else {
        let neededOnes = 0, tempSum = sum, tempWeight = weight, found = false;
        for(let i = 1; i <= 50; i++) {
            tempSum += 10; tempWeight += 10;
            if (parseFloat((tempSum / tempWeight).toFixed(4)) < limit) { neededOnes = i; found = true; break; }
        }
        if (found) html = `<div class="gold-text">Musíš získat: <span class="gold-badge" style="color:#22c55e;border-color:#22c55e">${neededOnes}x známku 1</span></div>`;
        else html = `<div class="gold-text" style="color:#ef4444">Nereálné...</div>`;
    }
    calcResult.innerHTML = html;
}