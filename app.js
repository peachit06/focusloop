// ==========================================
// FocusLoop - Application JavaScript Code
// ==========================================

// --- State Variables ---
let userProfile = {
    email: '',
    avgUsageTime: 4,         // hours
    selectedPlatforms: [],   // ['tiktok', 'reels', 'shorts']
    targetFocusTime: 2,      // hours
    isOnboarded: false
};

let sessionStats = {
    todayFocusMinutes: 0,
    todayShortformUsed: 45, // default simulation start
    totalBlocks: 0,
    history: [] // [{ date: 'YYYY-MM-DD', focusMinutes: X, shortformMinutes: Y, blocks: Z }]
};

let activeSession = {
    timerInterval: null,
    status: 'stopped',      // 'stopped', 'running', 'paused'
    timeLeft: 1500,         // 25 mins in seconds
    initialTime: 1500,
    distractionAttempts: 0
};

// Chart instances
let platformChartInstance = null;
let timeChartInstance = null;
let trendChartInstance = null;

// Mock database for seed data (7 days history)
const seedHistoryData = [
    { date: '06-13', focusMinutes: 90, shortformMinutes: 80, blocks: 4 },
    { date: '06-14', focusMinutes: 120, shortformMinutes: 70, blocks: 2 },
    { date: '06-15', focusMinutes: 60, shortformMinutes: 110, blocks: 9 },
    { date: '06-16', focusMinutes: 150, shortformMinutes: 50, blocks: 1 },
    { date: '06-17', focusMinutes: 110, shortformMinutes: 65, blocks: 3 },
    { date: '06-18', focusMinutes: 130, shortformMinutes: 55, blocks: 2 }
];

// --- Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    // 1. Update Clock
    updateClock();
    setInterval(updateClock, 1000);

    // 2. Load data from LocalStorage
    loadAppData();

    // 3. Setup Navigation & Actions Listeners
    setupEventListeners();

    // 4. Determine initial screen routing
    determineInitialScreen();
});

// --- Clock Utility ---
function updateClock() {
    const clockEl = document.getElementById('phone-clock');
    if (clockEl) {
        const now = new Date();
        let hours = now.getHours();
        let minutes = now.getMinutes();
        hours = hours < 10 ? '0' + hours : hours;
        minutes = minutes < 10 ? '0' + minutes : minutes;
        clockEl.textContent = `${hours}:${minutes}`;
    }
}

// --- Data Persistence ---
function loadAppData() {
    const activeEmail = localStorage.getItem('focusloop_active_email');
    if (activeEmail) {
        userProfile.email = activeEmail;
        
        const storedProfile = localStorage.getItem('focusloop_profile_' + activeEmail);
        if (storedProfile) {
            userProfile = JSON.parse(storedProfile);
        } else {
            userProfile = {
                email: activeEmail,
                avgUsageTime: 4,
                selectedPlatforms: [],
                targetFocusTime: 2,
                isOnboarded: false
            };
        }
        
        const storedStats = localStorage.getItem('focusloop_stats_' + activeEmail);
        if (storedStats) {
            sessionStats = JSON.parse(storedStats);
        } else {
            sessionStats = {
                todayFocusMinutes: 0,
                todayShortformUsed: 45,
                totalBlocks: 0,
                history: [...seedHistoryData]
            };
            saveAppData();
        }
    } else {
        userProfile = {
            email: '',
            avgUsageTime: 4,
            selectedPlatforms: [],
            targetFocusTime: 2,
            isOnboarded: false
        };
        sessionStats = {
            todayFocusMinutes: 0,
            todayShortformUsed: 45,
            totalBlocks: 0,
            history: [...seedHistoryData]
        };
    }
}

function saveAppData() {
    if (userProfile.email) {
        localStorage.setItem('focusloop_active_email', userProfile.email);
        localStorage.setItem('focusloop_profile_' + userProfile.email, JSON.stringify(userProfile));
        localStorage.setItem('focusloop_stats_' + userProfile.email, JSON.stringify(sessionStats));
    } else {
        localStorage.removeItem('focusloop_active_email');
    }
}

// --- Routing & Navigation ---
function showScreen(screenId) {
    // Hide all screens
    const screens = document.querySelectorAll('.app-screen');
    screens.forEach(s => s.classList.remove('active'));

    // Show target screen
    const targetScreen = document.getElementById(screenId);
    if (targetScreen) {
        targetScreen.classList.add('active');
    }

    // Adjust Nav Active state
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        if (item.getAttribute('data-target') === screenId) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });

    // Header visibility rules
    const header = document.getElementById('app-header');
    if (screenId === 'screen-login' || screenId === 'screen-onboarding') {
        header.style.display = 'none';
    } else {
        header.style.display = 'flex';
        // Set dynamic header titles
        const titleText = document.getElementById('header-title-text');
        if (screenId === 'screen-home') titleText.textContent = 'FocusLoop 대시보드';
        if (screenId === 'screen-focus') titleText.textContent = '몰입 집중 모드';
        if (screenId === 'screen-analytics') titleText.textContent = '숏폼 사용 분석';
        if (screenId === 'screen-ai') titleText.textContent = 'AI 헬스 매니저';
    }

    // If analytics screen, update charts
    if (screenId === 'screen-analytics') {
        setTimeout(initOrUpdateCharts, 100);
    }
    
    // If AI feedback screen, update feedback block
    if (screenId === 'screen-ai') {
        updateAIFeedbackPanel();
    }
}

function determineInitialScreen() {
    if (!userProfile.email) {
        showScreen('screen-login');
        document.getElementById('app-nav').style.display = 'none';
    } else if (!userProfile.isOnboarded) {
        showScreen('screen-onboarding');
        document.getElementById('app-nav').style.display = 'none';
    } else {
        showScreen('screen-home');
        document.getElementById('app-nav').style.display = 'flex';
        updateDashboardMetrics();
    }
}

// --- Event Listeners Setup ---
function setupEventListeners() {
    // 1. Auth Handlers
    document.getElementById('btn-submit-login').addEventListener('click', handleEmailLogin);
    document.getElementById('btn-submit-register').addEventListener('click', handleEmailRegister);
    document.getElementById('btn-login-google').addEventListener('click', () => handleSocialLogin('Google'));
    document.getElementById('btn-login-kakao').addEventListener('click', () => handleSocialLogin('Kakao'));
    document.getElementById('btn-logout').addEventListener('click', handleLogout);

    // Toggle between Login & Register forms
    document.getElementById('link-goto-register').addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('login-form-container').style.display = 'none';
        document.getElementById('register-form-container').style.display = 'block';
        document.getElementById('auth-title').textContent = '회원가입';
        document.getElementById('auth-subtitle').textContent = '새로운 디톡스 여정을 시작해 보세요.';
    });

    document.getElementById('link-goto-login').addEventListener('click', (e) => {
        e.preventDefault();
        document.getElementById('register-form-container').style.display = 'none';
        document.getElementById('login-form-container').style.display = 'block';
        document.getElementById('auth-title').textContent = 'FocusLoop';
        document.getElementById('auth-subtitle').textContent = '건강한 디지털 습관 형성 프로젝트';
    });

    // 2. Onboarding Quiz Navigation
    document.getElementById('input-usage-time').addEventListener('input', (e) => {
        document.getElementById('val-usage-time').textContent = `${e.target.value}시간`;
    });

    document.getElementById('input-target-time').addEventListener('input', (e) => {
        document.getElementById('val-target-time').textContent = `${e.target.value}시간`;
    });

    // Multi-select for platforms
    const platformOptions = document.querySelectorAll('.platform-option');
    platformOptions.forEach(opt => {
        opt.addEventListener('click', () => {
            opt.classList.toggle('selected');
        });
    });

    // Step navigation
    document.getElementById('btn-onboard-next-1').addEventListener('click', () => {
        toggleQuizStep(1, 2);
    });
    document.getElementById('btn-onboard-prev-2').addEventListener('click', () => {
        toggleQuizStep(2, 1);
    });
    document.getElementById('btn-onboard-next-2').addEventListener('click', () => {
        // Validation check
        const selected = document.querySelectorAll('.platform-option.selected');
        if (selected.length === 0) {
            showToast('알림', '자주 사용하는 숏폼을 최소 하나 이상 선택해 주세요.');
            return;
        }
        toggleQuizStep(2, 3);
    });
    document.getElementById('btn-onboard-prev-3').addEventListener('click', () => {
        toggleQuizStep(3, 2);
    });
    document.getElementById('btn-onboard-complete').addEventListener('click', handleOnboardingComplete);

    // 3. Navigation Bar Items
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const target = item.getAttribute('data-target');
            // Prevent leaving focus screen if timer is running
            if (activeSession.status === 'running' && target !== 'screen-focus') {
                showToast('집중 모드 진행 중', '집중 모드 수행 중에는 탭 이동이 제한됩니다.');
                return;
            }
            showScreen(target);
        });
    });

    // Quick focus button on dashboard
    document.getElementById('btn-quick-focus').addEventListener('click', () => {
        showScreen('screen-focus');
    });

    // 4. Timer Controls
    document.getElementById('btn-timer-action').addEventListener('click', toggleTimer);

    // 5. Blocker Simulator Actions
    const simBtns = document.querySelectorAll('.btn-sim');
    simBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const trigger = e.target.getAttribute('data-trigger');
            triggerMockDistraction(trigger);
        });
    });

    document.getElementById('btn-close-blocker').addEventListener('click', () => {
        document.getElementById('blocker-overlay').classList.remove('active');
    });

    // 6. Chat Coach Input
    document.getElementById('btn-chat-send').addEventListener('click', handleChatSend);
    document.getElementById('chat-user-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleChatSend();
    });
}

// --- Auth Functions ---
function handleEmailRegister() {
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;
    const confirmPassword = document.getElementById('register-confirm-password').value;

    // Validation
    if (!validateEmail(email)) {
        showToast('회원가입 오류', '올바른 이메일 형식을 입력해 주세요 (예: user@univ.ac.kr).');
        return;
    }
    if (password.length < 6) {
        showToast('회원가입 오류', '비밀번호는 최소 6자리 이상이어야 합니다.');
        return;
    }
    if (password !== confirmPassword) {
        showToast('회원가입 오류', '비밀번호가 일치하지 않습니다.');
        return;
    }

    let users = JSON.parse(localStorage.getItem('focusloop_users')) || [];
    if (users.some(u => u.email === email)) {
        showToast('회원가입 오류', '이미 가입된 이메일 주소입니다.');
        return;
    }

    // Register User credentials
    users.push({ email, password });
    localStorage.setItem('focusloop_users', JSON.stringify(users));

    // Clear inputs
    document.getElementById('register-email').value = '';
    document.getElementById('register-password').value = '';
    document.getElementById('register-confirm-password').value = '';

    // Log in this user
    userProfile.email = email;
    userProfile.isOnboarded = false;
    sessionStats = {
        todayFocusMinutes: 0,
        todayShortformUsed: 45,
        totalBlocks: 0,
        history: [...seedHistoryData]
    };
    saveAppData();

    showToast('회원가입 성공', '회원가입이 완료되었습니다. 초기 설정을 시작합니다.');

    // Switch view back to default login form for next logout, then transition
    document.getElementById('register-form-container').style.display = 'none';
    document.getElementById('login-form-container').style.display = 'block';
    document.getElementById('auth-title').textContent = 'FocusLoop';
    document.getElementById('auth-subtitle').textContent = '건강한 디지털 습관 형성 프로젝트';

    determineInitialScreen();
}

function handleEmailLogin() {
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    if (!validateEmail(email)) {
        showToast('로그인 오류', '올바른 이메일 형식을 입력해 주세요.');
        return;
    }
    if (!password) {
        showToast('로그인 오류', '비밀번호를 입력해 주세요.');
        return;
    }

    let users = JSON.parse(localStorage.getItem('focusloop_users')) || [];
    const matchedUser = users.find(u => u.email === email && u.password === password);

    if (!matchedUser) {
        showToast('로그인 실패', '이메일 또는 비밀번호가 등록되지 않았거나 일치하지 않습니다.');
        return;
    }

    // Clear login inputs
    document.getElementById('login-email').value = '';
    document.getElementById('login-password').value = '';

    // Set Active Email session
    localStorage.setItem('focusloop_active_email', email);
    
    // Load App data for this user
    loadAppData();

    showToast('로그인 성공', `${email} 계정으로 로그인되었습니다.`);
    determineInitialScreen();
}

function handleSocialLogin(provider) {
    const email = `${provider.toLowerCase()}_user@social.com`;
    
    let users = JSON.parse(localStorage.getItem('focusloop_users')) || [];
    if (!users.some(u => u.email === email)) {
        users.push({ email, password: 'social_dummy_password' });
        localStorage.setItem('focusloop_users', JSON.stringify(users));
    }

    localStorage.setItem('focusloop_active_email', email);
    loadAppData();
    
    showToast('간편 로그인 성공', `${provider} 계정으로 인증되었습니다.`);
    determineInitialScreen();
}

function handleLogout() {
    if (activeSession.status === 'running') {
        stopTimer();
    }
    
    localStorage.removeItem('focusloop_active_email');
    userProfile.email = '';
    userProfile.isOnboarded = false;
    
    showToast('로그아웃', '정상적으로 로그아웃되었습니다.');
    determineInitialScreen();
}

// --- Onboarding Survey Logic ---
function toggleQuizStep(current, next) {
    const currentStepEl = document.querySelector(`.quiz-step[data-step="${current}"]`);
    const nextStepEl = document.querySelector(`.quiz-step[data-step="${next}"]`);
    const progressFill = document.getElementById('onboarding-progress');

    if (currentStepEl && nextStepEl) {
        currentStepEl.classList.remove('active');
        nextStepEl.classList.add('active');
        
        // Update progress bar fill width
        const pct = (next / 3) * 100;
        progressFill.style.width = `${pct}%`;
    }
}

function handleOnboardingComplete() {
    // Gather variables
    userProfile.avgUsageTime = parseInt(document.getElementById('input-usage-time').value);
    userProfile.targetFocusTime = parseInt(document.getElementById('input-target-time').value);
    
    userProfile.selectedPlatforms = [];
    const selectedPlatformsEls = document.querySelectorAll('.platform-option.selected');
    selectedPlatformsEls.forEach(el => {
        userProfile.selectedPlatforms.push(el.getAttribute('data-platform'));
    });

    userProfile.isOnboarded = true;
    saveAppData();

    showToast('설정 완료', '개인 도파민 통제 성향 분석 설문이 저장되었습니다.');
    
    // Switch to Dashboard
    document.getElementById('app-nav').style.display = 'flex';
    updateDashboardMetrics();
    showScreen('screen-home');
}

// --- Dashboard Logic ---
function updateDashboardMetrics() {
    // Set user visual name
    const emailPrefix = userProfile.email.split('@')[0];
    const uppercasePrefix = emailPrefix.charAt(0).toUpperCase() + emailPrefix.slice(1);
    
    document.getElementById('user-display-name').textContent = `${uppercasePrefix} 님`;
    document.getElementById('user-avatar').textContent = uppercasePrefix.charAt(0);

    // Focus cumulative minutes conversion
    const focusHrs = Math.floor(sessionStats.todayFocusMinutes / 60);
    const focusMins = sessionStats.todayFocusMinutes % 60;
    let focusStr = '';
    if (focusHrs > 0) focusStr += `${focusHrs}시간 `;
    focusStr += `${focusMins}분`;
    document.getElementById('stat-focus-time').textContent = focusStr;

    // Focus target
    document.getElementById('stat-focus-goal').textContent = `${userProfile.targetFocusTime}시간`;

    // Blocks Count
    document.getElementById('stat-block-count').textContent = `${sessionStats.totalBlocks}회`;

    // Short-form usage time simulation
    document.getElementById('stat-shortform-used').textContent = `${sessionStats.todayShortformUsed}분`;

    // Set Warning box messages
    const warningBox = document.getElementById('warning-box');
    const warningText = document.getElementById('warning-text');
    
    let platformsKo = userProfile.selectedPlatforms.map(p => {
        if (p === 'tiktok') return '틱톡';
        if (p === 'reels') return '인스타 릴스';
        if (p === 'shorts') return '유튜브 쇼츠';
        return p;
    }).join(', ');

    if (sessionStats.todayShortformUsed > 60) {
        warningBox.style.display = 'flex';
        warningBox.style.background = 'rgba(244, 63, 94, 0.1)';
        warningText.textContent = `주의! 오늘의 숏폼 사용량이 1시간을 넘었습니다. ${platformsKo} 접속 차단 예방 집중을 켜세요.`;
    } else if (sessionStats.totalBlocks > 5) {
        warningBox.style.display = 'flex';
        warningBox.style.background = 'rgba(244, 63, 94, 0.1)';
        warningText.textContent = `위험 신호! 오늘 집중 모드 중 숏폼 강제 차단 횟수가 ${sessionStats.totalBlocks}회로 증가했습니다.`;
    } else {
        warningBox.style.display = 'flex';
        warningBox.style.background = 'rgba(16, 185, 129, 0.08)';
        warningBox.style.border = '1px solid rgba(16, 185, 129, 0.2)';
        warningBox.querySelector('i').className = 'fa-solid fa-circle-check';
        warningBox.querySelector('i').style.color = 'var(--neon-green)';
        warningBox.querySelector('i').style.animation = 'none';
        warningBox.querySelector('p').textContent = '도파민 디톡스 진행 우수';
        warningText.textContent = `좋은 습관 유지 중! ${platformsKo} 억제 지수를 잘 통제하고 있습니다.`;
    }
}

// --- Focus Timer Logic ---
function toggleTimer() {
    const actionBtn = document.getElementById('btn-timer-action');

    if (activeSession.status === 'stopped') {
        // Start Timer
        const selectMinutes = parseInt(document.getElementById('select-focus-time').value);
        activeSession.timeLeft = selectMinutes * 60;
        activeSession.initialTime = selectMinutes * 60;
        activeSession.distractionAttempts = 0;
        activeSession.status = 'running';

        actionBtn.innerHTML = '<i class="fa-solid fa-square"></i> 집중 종료 (포기)';
        actionBtn.className = 'btn btn-accent';

        // Hide duration picker, show simulator panel
        document.getElementById('focus-duration-picker').style.display = 'none';
        document.getElementById('simulator-panel').style.display = 'block';
        document.getElementById('focus-screen-desc').textContent = '⚠️ 집중 모드가 동작 중입니다. 숏폼 유혹에 주의하세요!';

        // Start interval loop
        activeSession.timerInterval = setInterval(timerTick, 1000);
        updateTimerDisplay();
    } else {
        // Force Stop Timer
        stopTimer(false);
    }
}

function timerTick() {
    if (activeSession.timeLeft > 0) {
        activeSession.timeLeft--;
        updateTimerDisplay();
    } else {
        // Finished successfully
        stopTimer(true);
    }
}

function updateTimerDisplay() {
    const minutes = Math.floor(activeSession.timeLeft / 60);
    const seconds = activeSession.timeLeft % 60;
    
    const displayStr = `${minutes < 10 ? '0' + minutes : minutes}:${seconds < 10 ? '0' + seconds : seconds}`;
    document.getElementById('timer-display').textContent = displayStr;

    // Update circular progress SVG stroke-dashoffset
    // Max offset = 565, corresponds to 0% progress
    // 0 offset corresponds to 100% progress
    const timerStroke = document.getElementById('timer-stroke');
    if (timerStroke) {
        const progressRatio = activeSession.timeLeft / activeSession.initialTime;
        const offset = 565 - (progressRatio * 565);
        timerStroke.style.strokeDashoffset = offset;
    }

    document.getElementById('timer-status').textContent = '집중 몰입 중';
}

function stopTimer(completed = false) {
    clearInterval(activeSession.timerInterval);
    activeSession.timerInterval = null;
    activeSession.status = 'stopped';

    const actionBtn = document.getElementById('btn-timer-action');
    actionBtn.innerHTML = '<i class="fa-solid fa-play"></i> 집중 시작';
    actionBtn.className = 'btn btn-primary';

    // Show duration picker, hide simulator
    document.getElementById('focus-duration-picker').style.display = 'block';
    document.getElementById('simulator-panel').style.display = 'none';
    document.getElementById('focus-screen-desc').textContent = '스마트폰 숏폼 접근이 자동으로 완전 차단됩니다.';

    // Reset circle SVG
    const timerStroke = document.getElementById('timer-stroke');
    if (timerStroke) {
        timerStroke.style.strokeDashoffset = 0;
    }
    document.getElementById('timer-status').textContent = '대기 중';
    document.getElementById('timer-display').textContent = '25:00';

    if (completed) {
        const minutesFocused = Math.round(activeSession.initialTime / 60);
        sessionStats.todayFocusMinutes += minutesFocused;
        
        // Log to history
        const todayStr = getTodayString();
        let dayLog = sessionStats.history.find(h => h.date === todayStr);
        if (dayLog) {
            dayLog.focusMinutes += minutesFocused;
            dayLog.blocks += activeSession.distractionAttempts;
        } else {
            sessionStats.history.push({
                date: todayStr,
                focusMinutes: minutesFocused,
                shortformMinutes: 10, // simulated default starting value
                blocks: activeSession.distractionAttempts
            });
        }
        
        // Save
        saveAppData();
        updateDashboardMetrics();
        
        showToast('집중 완료!', `축하합니다! ${minutesFocused}분 집중 목표를 완벽하게 완수하셨습니다.`);
    } else {
        // Force stopped early
        showToast('몰입 포기', '집중 세션을 중간에 종료했습니다. 다시 도전해 보세요.');
    }
}

// Helper to get mm-dd string
function getTodayString() {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${mm}-${dd}`;
}

// --- Blocker Simulator Logic ---
function triggerMockDistraction(type) {
    if (activeSession.status !== 'running') return;

    if (type === 'notification') {
        // Trigger a notification reminder toast
        showToast('SNS 알림 차단', '인스타그램 알림 메시지가 음소거/필터링되었습니다.');
    } else {
        // App opening simulated blocker
        activeSession.distractionAttempts++;
        sessionStats.totalBlocks++;
        
        // Increment history blocks count for today
        const todayStr = getTodayString();
        let dayLog = sessionStats.history.find(h => h.date === todayStr);
        if (dayLog) {
            dayLog.blocks++;
        }
        
        saveAppData();
        updateDashboardMetrics();

        // Show blocker screen
        const overlay = document.getElementById('blocker-overlay');
        const descText = document.getElementById('blocker-warning-desc');
        const countText = document.getElementById('blocker-session-count');

        let appKo = '';
        if (type === 'tiktok') appKo = '틱톡(TikTok)';
        if (type === 'reels') appKo = '인스타 릴스(Instagram Reels)';
        if (type === 'shorts') appKo = '유튜브 쇼츠(YouTube Shorts)';

        descText.innerHTML = `지금은 집중 몰입 예약 모드 시간입니다.<br><strong>${appKo}</strong> 실행 시도가 안전하게 자동 차단되었습니다.`;
        countText.textContent = `${activeSession.distractionAttempts}회`;
        
        overlay.classList.add('active');

        // Add shake feedback
        const phoneMockup = document.querySelector('.phone-mockup');
        phoneMockup.classList.add('shake');
        setTimeout(() => {
            phoneMockup.classList.remove('shake');
        }, 500);
    }
}

// --- Toast Alert Popup ---
function showToast(title, desc, duration = 3000) {
    const toast = document.getElementById('toast-notify');
    const tTitle = document.getElementById('toast-title');
    const tDesc = document.getElementById('toast-desc');

    tTitle.textContent = title;
    tDesc.textContent = desc;

    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, duration);
}

// --- Chart.js Draw Code ---
function initOrUpdateCharts() {
    // 1. Chart Data Extraction
    const labels = sessionStats.history.map(h => h.date);
    const focusData = sessionStats.history.map(h => h.focusMinutes);
    const shortformData = sessionStats.history.map(h => h.shortformMinutes);

    // 2. Chart 1: Platform Consumption Ratio (Doughnut)
    const ctx1 = document.getElementById('platformChart').getContext('2d');
    
    // Set dynamic ratios based on survey select
    let tiktokPct = 20, reelsPct = 50, shortsPct = 30;
    if (userProfile.selectedPlatforms.length > 0) {
        const hasTiktok = userProfile.selectedPlatforms.includes('tiktok');
        const hasReels = userProfile.selectedPlatforms.includes('reels');
        const hasShorts = userProfile.selectedPlatforms.includes('shorts');
        
        const count = userProfile.selectedPlatforms.length;
        tiktokPct = hasTiktok ? Math.round(100 / count) : 0;
        reelsPct = hasReels ? Math.round(100 / count) : 0;
        shortsPct = hasShorts ? (100 - tiktokPct - reelsPct) : 0;
    }

    if (platformChartInstance) platformChartInstance.destroy();
    platformChartInstance = new Chart(ctx1, {
        type: 'doughnut',
        data: {
            labels: ['틱톡', '릴스', '쇼츠'],
            datasets: [{
                data: [tiktokPct, reelsPct, shortsPct],
                backgroundColor: ['#e2e8f0', '#fbcfe8', '#fecdd3'],
                borderColor: '#ffffff',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'right',
                    labels: { color: '#475569', font: { size: 10 } }
                }
            },
            cutout: '65%'
        }
    });

    // 3. Chart 2: Peak Distraction Times (Bar Chart)
    const ctx2 = document.getElementById('timeChart').getContext('2d');
    
    // Mocking high usage around night (9 PM - 11 PM)
    if (timeChartInstance) timeChartInstance.destroy();
    timeChartInstance = new Chart(ctx2, {
        type: 'bar',
        data: {
            labels: ['오전', '오후', '저녁(18~21)', '야간(21~24)'],
            datasets: [{
                label: '숏폼 실행 횟수',
                data: [4, 8, 12, 28],
                backgroundColor: 'rgba(8, 145, 178, 0.45)',
                borderColor: '#0891b2',
                borderWidth: 1,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: { ticks: { color: '#64748b', font: { size: 9 } }, grid: { display: false } },
                y: { ticks: { color: '#64748b', font: { size: 9 } }, grid: { color: 'rgba(0,0,0,0.03)' } }
            }
        }
    });

    // 4. Chart 3: Weekly Progress Trend (Line Chart)
    const ctx3 = document.getElementById('trendChart').getContext('2d');
    
    if (trendChartInstance) trendChartInstance.destroy();
    trendChartInstance = new Chart(ctx3, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: '집중(분)',
                    data: focusData,
                    borderColor: '#8b5cf6',
                    backgroundColor: 'rgba(139, 92, 246, 0.08)',
                    tension: 0.3,
                    fill: true,
                    borderWidth: 2
                },
                {
                    label: '숏폼(분)',
                    data: shortformData,
                    borderColor: '#f43f5e',
                    backgroundColor: 'rgba(244, 63, 94, 0.03)',
                    tension: 0.3,
                    fill: true,
                    borderWidth: 2
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: '#475569', font: { size: 10 } }
                }
            },
            scales: {
                x: { ticks: { color: '#64748b', font: { size: 9 } }, grid: { display: false } },
                y: { ticks: { color: '#64748b', font: { size: 9 } }, grid: { color: 'rgba(0,0,0,0.03)' } }
            }
        }
    });
}

// --- AI Advice Logic ---
function updateAIFeedbackPanel() {
    const feedbackBox = document.getElementById('ai-main-feedback');
    const routineList = document.getElementById('ai-routines');

    let platformsKo = userProfile.selectedPlatforms.map(p => {
        if (p === 'tiktok') return '틱톡';
        if (p === 'reels') return '릴스';
        if (p === 'shorts') return '쇼츠';
        return p;
    }).join(', ');

    // 1. Text Feedback logic
    let feedbackText = '';
    if (sessionStats.totalBlocks > 5) {
        feedbackText = `최근 집중 모드 수행 중 숏폼 차단 횟수가 부쩍 늘었습니다. 특히 <strong>${platformsKo}</strong> 실행 위기가 감지되고 있으니, 뽀모도로(25분) 보다는 짧은 15분 몰입 루틴을 시도해 두뇌 피로를 먼저 낮추는 것이 좋습니다.`;
    } else {
        feedbackText = `분석 결과, 고효영 님은 일일 평균 <strong>${userProfile.avgUsageTime}시간</strong>의 스마트폰 사용 이력을 지니고 있으며, 저녁 9시 전후로 도파민 충동 소비(릴스/쇼츠)가 가장 강한 것으로 조사되었습니다. 충동 방지를 위해 저녁 8시 45분에 차단 예약을 설정해 두세요!`;
    }
    feedbackBox.innerHTML = feedbackText;

    // 2. Generate customized routine UI
    routineList.innerHTML = '';
    
    // Routine 1: Target the evening
    const r1 = document.createElement('div');
    r1.className = 'routine-item';
    r1.innerHTML = `
        <span class="routine-time-badge">20:45</span>
        <div class="routine-desc">저녁 디톡스 집중 50분 (${userProfile.selectedPlatforms.includes('reels') ? '릴스' : '숏폼'} 접속 차단)</div>
    `;
    
    // Routine 2: Afternoon study
    const r2 = document.createElement('div');
    r2.className = 'routine-item';
    r2.innerHTML = `
        <span class="routine-time-badge">14:00</span>
        <div class="routine-desc">오후 과제 몰입 25분 (알림 올 패널 차단)</div>
    `;
    
    routineList.appendChild(r1);
    routineList.appendChild(r2);
}

// --- AI Chatbot Simulator ---
function handleChatSend() {
    const inputEl = document.getElementById('chat-user-input');
    const text = inputEl.value.trim();
    if (!text) return;

    // Append user message
    appendChatMessage('user', text);
    inputEl.value = '';

    // Simulate AI thinking and response
    setTimeout(() => {
        const response = generateAIResponse(text);
        appendChatMessage('ai', response);
    }, 800);
}

function appendChatMessage(sender, text) {
    const chatBox = document.getElementById('chat-box');
    const msg = document.createElement('div');
    msg.className = `msg ${sender}`;
    msg.innerHTML = text;
    chatBox.appendChild(msg);

    // Scroll to bottom
    chatBox.scrollTop = chatBox.scrollHeight;
}

function generateAIResponse(query) {
    let response = '';
    const q = query.toLowerCase();

    if (q.includes('밤') || q.includes('새벽') || q.includes('잠')) {
        response = `밤시간대는 피로도가 높아 충동 제어 호르몬이 약해지기 쉬운 타이밍입니다. 가장 추천하는 솔루션은 <strong>'취침 전 충전기를 침대에서 멀리 배치하기'</strong>와 <strong>'저녁 9시 30분 안티도파민 집중 예약 예약 걸어두기'</strong>입니다.`;
    } else if (q.includes('릴스') || q.includes('인스타') || q.includes('instagram')) {
        response = `인스타그램 릴스는 화려한 인터페이스와 빠른 알고리즘 전환으로 시각 자극이 가장 강합니다. 매번 지우는 것이 어렵다면, 릴스 탭만 안보이게 해주는 스마트폰 시간대 홈 화면 잠금이나, 저희 FocusLoop 집중 모드를 45분씩 하루 2세션 설정하는 습관이 효과적입니다.`;
    } else if (q.includes('쇼츠') || q.includes('유튜브') || q.includes('youtube')) {
        response = `유튜브 쇼츠는 학습 유익 영상과 자극 영상이 섞여있어 더 쉽게 자기합리화를 유도합니다. 유튜브 앱 접근을 주간 집중 모드로 완전 분리하고, PC나 웹 브라우저로만 보거나, '공부 채널' 전용 구글 보조계정으로 전환하여 홈 노출 알고리즘을 밋밋하게 세팅해 보세요.`;
    } else if (q.includes('틱톡') || q.includes('tiktok')) {
        response = `틱톡은 초 단위의 초고속 전개 특성상 즉각 보상 체계를 뇌에 각인시킵니다. 이 통제권을 찾으려면 집중 25분을 한 번 달성할 때마다 5분 동안 스트레칭 등 완전히 무자극 휴식을 취해 뇌를 리셋해야 효과가 있습니다.`;
    } else if (q.includes('공부') || q.includes('집중') || q.includes('팁')) {
        response = `집중에 실패하는 가장 큰 원인은 '의지 박약'이 아니라 '주변에 닿는 기기 차단 실패'입니다. 공부하기 5분 전 미리 FocusLoop 집중 모드를 켜서 숏폼 차단을 락(Lock)해 두고, 첫 10분만 억지로 펜을 움직이세요. 뇌의 '작업 흥분 이론'에 따라 이내 몰입하게 됩니다!`;
    } else {
        response = `숏폼 차단 및 사용 조절을 위한 좋은 질문입니다. 고효영 님의 평균 사용량과 성향 데이터를 분석해 보면, 우선 매일 고정된 시간에 25분간 한 세션씩 모바일 차단 상태에서 온전히 집중해 보는 것부터 훈련을 권장합니다. 다른 상세한 상황을 말해 주시면 최적의 솔루션을 설계해 드릴게요!`;
    }

    return response;
}

// Regex Helper for Email Validation
function validateEmail(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
}
