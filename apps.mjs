// --- Constants & Configuration ---
const APP_STORAGE_KEY = 'advance_todo_v4';
const APP_MUTE_KEY = 'todo_mute_v4';

const LUXURY_QUOTES = [
    ["Success is the sum of small efforts repeated day in and day out.", "Robert Collier"],
    ["Your mind is for having ideas, not holding them.", "David Allen"],
    ["The secret of getting ahead is getting started.", "Mark Twain"],
    ["Productivity is never an accident. It is always the result of a commitment to excellence.", "Paul J. Meyer"],
    ["Focus on being productive instead of busy.", "Tim Ferriss"],
    ["Quality is not an act, it is a habit.", "Aristotle"],
    ["The only way to do great work is to love what you do.", "Steve Jobs"],
    ["Believe you can and you're halfway there.", "Theodore Roosevelt"]
];

const TASK_PLACEHOLDERS = [
    "What's need to be done?",
    "Plan your day...",
    "Organize your goals...",
    "Track your progress...",
    "Achieve your dreams..."
];

// --- Application State ---
let taskArray = [];
let isMuted = localStorage.getItem(APP_MUTE_KEY) === 'true';
let activeFilter = 'all';
let activeSort = 'newest';
let searchString = '';
let placeholderIndex = 0;

// --- DOM References ---
const ui = {
    inputField: document.getElementById('todo-input'),
    addBtn: document.getElementById('add-todo-btn'),
    taskList: document.getElementById('todo-list'),
    priority: document.getElementById('priority-select'),
    category: document.getElementById('category-select'),
    sort: document.getElementById('sort-select'),
    search: document.getElementById('search-input'),
    themeToggle: document.getElementById('theme-toggle'),
    muteToggle: document.getElementById('mute-toggle'),
    timeDisplay: document.getElementById('real-time'),
    hijriDisplay: document.getElementById('hijri-date'),
    quoteEl: document.getElementById('quote-text'),
    bgBox: document.getElementById('bg-container'),
    toastBox: document.getElementById('toast-container'),
    stats: {
        total: document.getElementById('stat-total'),
        active: document.getElementById('stat-active'),
        done: document.getElementById('stat-done'),
        streak: document.getElementById('stat-streak')
    }
};

// --- Initialization ---
function initializeApp() {
    console.log("Elite ToDo App: Initialization starting...");

    const savedData = localStorage.getItem(APP_STORAGE_KEY);
    if (savedData) {
        taskArray = JSON.parse(savedData);
    }

    updateClock();
    setInterval(updateClock, 1000);
    setInterval(cyclePlaceholder, 3500);
    displayRandomQuote();
    updateMuteIcon();
    setupAutoTheme();
    renderBackground();
    attachEventListeners();
    renderTasks();
}

function attachEventListeners() {
    // IMPORTANT: Binding the click event properly
    if (ui.addBtn) {
        ui.addBtn.addEventListener('click', handleAddTask);
    }

    if (ui.inputField) {
        ui.inputField.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') handleAddTask();
        });
    }

    ui.themeToggle.onclick = () => {
        document.documentElement.classList.toggle('dark');
        localStorage.setItem('theme-preference', document.documentElement.classList.contains('dark') ? 'dark' : 'light');
        playTone('tap');
    };

    ui.muteToggle.onclick = () => {
        isMuted = !isMuted;
        localStorage.setItem(APP_MUTE_KEY, isMuted);
        updateMuteIcon();
    };

    ui.search.oninput = (e) => {
        searchString = e.target.value.toLowerCase();
        renderTasks();
    };

    ui.sort.onchange = (e) => {
        activeSort = e.target.value;
        renderTasks();
    };

    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.onclick = () => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            activeFilter = btn.dataset.filter;
            renderTasks();
        };
    });
}

// --- Task Actions ---

function handleAddTask() {
    // Checking if input exists and has value
    const text = ui.inputField.value.trim();
    if (!text) {
        notifyUser("Please enter a valid task!");
        return;
    }

    const newTask = {
        id: "task_" + Date.now(),
        title: text,
        priority: ui.priority.value,
        category: ui.category.value,
        isDone: false,
        isStarred: false,
        createdAt: Date.now()
    };

    taskArray = [newTask, ...taskArray];
    ui.inputField.value = ""; // Input khali karna

    playTone('tap');
    commitToStorage();
    renderTasks();
    notifyUser("Task added to your list ✨");
}

// Exporting to window because of module scope in HTML onclicks
window.toggleTaskStatus = (id) => {
    const task = taskArray.find(t => t.id === id);
    if (task) {
        task.isDone = !task.isDone;
        if (task.isDone) {
            playTone('done');
            if (window.confetti) {
                confetti({
                    particleCount: 80,
                    spread: 70,
                    origin: { y: 0.8 },
                    colors: ['#8b5cf6', '#ec4899', '#ffffff']
                });
            }
            notifyUser("Congratulations! Task completed 🏆");
        }
        commitToStorage();
        renderTasks();
    }
};

window.deleteTaskById = (id) => {
    taskArray = taskArray.filter(t => t.id !== id);
    playTone('delete');
    commitToStorage();
    renderTasks();
    notifyUser("Task removed from list 🗑️");
};

window.toggleStarTask = (id) => {
    const task = taskArray.find(t => t.id === id);
    if (task) {
        task.isStarred = !task.isStarred;
        commitToStorage();
        renderTasks();
    }
};

// --- Rendering Engine ---

function renderTasks() {
    let listToRender = [...taskArray];

    if (activeFilter === 'active') listToRender = listToRender.filter(t => !t.isDone);
    else if (activeFilter === 'done') listToRender = listToRender.filter(t => t.isDone);
    else if (activeFilter === 'starred') listToRender = listToRender.filter(t => t.isStarred);

    if (searchString) {
        listToRender = listToRender.filter(t =>
            t.title.toLowerCase().includes(searchString) ||
            t.category.toLowerCase().includes(searchString)
        );
    }

    switch (activeSort) {
        case 'oldest': listToRender.sort((a, b) => a.createdAt - b.createdAt); break;
        case 'priority':
            const pWeights = { high: 3, medium: 2, low: 1 };
            listToRender.sort((a, b) => pWeights[b.priority] - pWeights[a.priority]);
            break;
        default: listToRender.sort((a, b) => b.createdAt - a.createdAt);
    }

    ui.taskList.innerHTML = "";

    if (listToRender.length === 0) {
        ui.taskList.innerHTML = `<div style="text-align: center; padding: 3rem; color: var(--text-muted); font-weight: 600;">No tasks found. 🚀</div>`;
    }

    listToRender.forEach(t => {
        const item = document.createElement('div');
        item.className = `task-item glass ${t.isDone ? 'done' : ''}`;
        item.innerHTML = `
            <input type="checkbox" class="task-check" ${t.isDone ? 'checked' : ''} onclick="toggleTaskStatus('${t.id}')">
            <div class="task-content">
                <span class="task-name">${t.title}</span>
                <div class="task-tags">
                    <span class="tag tag-${t.priority}">${t.priority}</span>
                    <span class="tag" style="background: rgba(255,255,255,0.05); color: var(--text-muted)">📂 ${t.category}</span>
                </div>
            </div>
            <div class="action-btns">
                <button class="btn-icon ${t.isStarred ? 'star-active' : ''}" onclick="toggleStarTask('${t.id}')">
                    ${t.isStarred ? '★' : '☆'}
                </button>
                <button class="btn-icon" onclick="deleteTaskById('${t.id}')">
                    🗑️
                </button>
            </div>
        `;
        ui.taskList.appendChild(item);
    });

    updateStatsDisplay();
}

function commitToStorage() {
    localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(taskArray));
}

function updateStatsDisplay() {
    const total = taskArray.length;
    const active = taskArray.filter(t => !t.isDone).length;
    const done = taskArray.filter(t => t.isDone).length;

    ui.stats.total.innerText = total;
    ui.stats.active.innerText = active;
    ui.stats.done.innerText = done;
    ui.stats.streak.innerText = done;
}

function updateClock() {
    const now = new Date();
    if (window.moment) {
        ui.timeDisplay.innerText = moment(now).format('HH:mm:ss');
    }
    try {
        const options = { day: 'numeric', month: 'long', year: 'numeric' };
        ui.hijriDisplay.innerText = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', options).format(now);
    } catch (e) {
        ui.hijriDisplay.innerText = now.toLocaleDateString();
    }
}

function cyclePlaceholder() {
    placeholderIndex = (placeholderIndex + 1) % TASK_PLACEHOLDERS.length;
    ui.inputField.placeholder = TASK_PLACEHOLDERS[placeholderIndex];
}

function displayRandomQuote() {
    const q = LUXURY_QUOTES[Math.floor(Math.random() * LUXURY_QUOTES.length)];
    ui.quoteEl.innerHTML = `"${q[0]}" <br><strong style="color:var(--primary)">— ${q[1]}</strong>`;
}

function notifyUser(msg) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerText = msg;
    ui.toastBox.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 400);
    }, 3000);
}

function playTone(type) {
    if (isMuted) return;
    const audio = document.getElementById('sound-' + type);
    if (audio) {
        audio.currentTime = 0;
        audio.play().catch(() => { });
    }
}

function updateMuteIcon() {
    ui.muteToggle.innerText = isMuted ? '🔇' : '🔊';
}

function setupAutoTheme() {
    const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    if (!localStorage.getItem('theme-preference')) {
        if (darkQuery.matches) document.documentElement.classList.add('dark');
    }
}

function renderBackground() {
    for (let i = 0; i < 4; i++) {
        const shape = document.createElement('div');
        shape.className = 'floating-shape';
        shape.style.width = '300px';
        shape.style.height = '300px';
        shape.style.top = Math.random() * 100 + '%';
        shape.style.left = Math.random() * 100 + '%';
        ui.bgBox.appendChild(shape);
    }
}

initializeApp();