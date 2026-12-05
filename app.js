/**
 * Mintal Math - Interactive Flashcard & Adaptive Learning Application
 * Features:
 * - 4 Core Arithmetic Operations (+, -, *, /)
 * - 4 Specialist Problem Modes (% Tips, x² Powers & Roots, ? Algebra, ⋯ Chain Math)
 * - Leitner 5-Box Spaced Repetition System
 * - Daily Mint (Wordle-style 15-question daily challenge with calendar streak)
 * - Gamified Mint Leaves XP & Level progression
 * - Ghost Race (compete against your personal record in 60s Sprint)
 * - Adaptive Weak-Spot Weighting & 12x12 Multiplication Heatmap
 * - PWA Offline Caching & Web Audio sound effects
 */

(function () {
  'use strict';

  // --- Constants & Storage Keys ---
  const STORAGE_KEY = 'mintal_math_user_data_v2';
  const SETTINGS_KEY = 'mintal_math_settings_v2';

  // --- Sound Engine (Web Audio API) ---
  class SoundManager {
    constructor() {
      this.enabled = true;
      this.ctx = null;
    }

    init() {
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();
      }
    }

    playCorrect() {
      if (!this.enabled) return;
      try {
        this.init();
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const now = this.ctx.currentTime;

        const osc1 = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(659.25, now); // E5
        osc1.frequency.exponentialRampToValueAtTime(987.77, now + 0.12); // B5

        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(1318.51, now + 0.05); // E6

        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(this.ctx.destination);

        osc1.start(now);
        osc2.start(now + 0.05);
        osc1.stop(now + 0.35);
        osc2.stop(now + 0.35);
      } catch (e) {}
    }

    playWrong() {
      if (!this.enabled) return;
      try {
        this.init();
        if (this.ctx.state === 'suspended') this.ctx.resume();
        const now = this.ctx.currentTime;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.25);

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(now);
        osc.stop(now + 0.25);
      } catch (e) {}
    }
  }

  // --- Seeded Random Number Generator for Daily Mint ---
  function createSeededRNG(seedStr) {
    let hash = 0;
    for (let i = 0; i < seedStr.length; i++) {
      hash = (hash << 5) - hash + seedStr.charCodeAt(i);
      hash |= 0;
    }
    let s = Math.abs(hash) || 123456789;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  // --- Mental Math Strategies / Tips Engine ---
  function generateMentalMathTip(problem) {
    const { op, num1, num2, answer, type } = problem;

    if (type === 'percent') {
      return problem.customTip || `Find 10% first by moving the decimal, then scale as needed!`;
    }

    if (type === 'pow') {
      return problem.customTip || `Memorizing common squares and roots builds fast pattern recognition.`;
    }

    if (type === 'algebra') {
      return problem.customTip || `Use the inverse operation to isolate the unknown!`;
    }

    if (type === 'chain') {
      return problem.customTip || `Break calculations down into order of operations: parentheses first!`;
    }

    if (op === '*') {
      if (num1 === 0 || num2 === 0) return `Multiplication by 0: Any number multiplied by 0 always equals 0!`;
      if (num1 === 1 || num2 === 1) return `Multiplicative identity: Multiplying by 1 is always the number itself!`;
      if (num2 === 9 || num1 === 9) {
        const other = num2 === 9 ? num1 : num2;
        return `Multiply by 10 and subtract itself: (${other} × 10) − ${other} = ${other * 10} − ${other} = ${answer}!`;
      }
      if (num2 === 5 || num1 === 5) {
        const other = num2 === 5 ? num1 : num2;
        return `Multiply by 10, then divide by 2: (${other} × 10) ÷ 2 = ${other * 10} ÷ 2 = ${answer}!`;
      }
      if (num2 === 4 || num1 === 4) {
        const other = num2 === 4 ? num1 : num2;
        return `Double it twice: (${other} × 2) = ${other * 2}, and (${other * 2} × 2) = ${answer}!`;
      }
      if (num2 === 8 || num1 === 8) {
        const other = num2 === 8 ? num1 : num2;
        return `Double it three times (×2, ×2, ×2): ${other * 2} → ${other * 4} → ${answer}!`;
      }
      if (num2 === 11 || num1 === 11) {
        const other = num2 === 11 ? num1 : num2;
        return `Multiply by 10 and add the number: (${other} × 10) + ${other} = ${other * 10} + ${other} = ${answer}!`;
      }
      if (num1 >= 12 && num2 >= 3 && num2 <= 9) {
        const tens = Math.floor(num1 / 10) * 10;
        const ones = num1 % 10;
        if (ones > 0) {
          return `Decompose into tens and ones: (${tens} × ${num2}) + (${ones} × ${num2}) = ${tens * num2} + ${ones * num2} = ${answer}!`;
        }
      }
      if (num1 === num2) return `Square of ${num1}: Remember your perfect squares: ${num1}² = ${answer}!`;
      return `Break down the problem: ${num1} × ${num2} = ${answer}. Commutative property: ${num2} × ${num1} gives the same result.`;
    }

    if (op === '+') {
      if (num1 === 0 || num2 === 0) return `Identity property: Adding 0 leaves the number unchanged (${answer})!`;
      if (num2 % 10 >= 7) {
        const rounded = Math.ceil(num2 / 10) * 10;
        const diff = rounded - num2;
        return `Round up to ${rounded}: (${num1} + ${rounded}) − ${diff} = ${num1 + rounded} − ${diff} = ${answer}!`;
      }
      if (num1 >= 10 && num2 >= 10) {
        const tens1 = Math.floor(num1 / 10) * 10;
        const tens2 = Math.floor(num2 / 10) * 10;
        const ones = (num1 % 10) + (num2 % 10);
        return `Add tens first, then units: (${tens1} + ${tens2}) + (${ones}) = ${tens1 + tens2 + ones}!`;
      }
      return `Group numbers to make a clean 10 or 100 for faster addition.`;
    }

    if (op === '-') {
      if (num2 === 0) return `Subtracting 0 leaves ${num1} unchanged (${answer})!`;
      if (num1 === num2) return `Any number minus itself always equals 0!`;
      if (num2 % 10 >= 7) {
        const rounded = Math.ceil(num2 / 10) * 10;
        const diff = rounded - num2;
        return `Subtract ${rounded} first, then add back ${diff}: (${num1} − ${rounded}) + ${diff} = ${answer}!`;
      }
      return `Count up from ${num2} to ${num1} or subtract the tens first, then the ones.`;
    }

    if (op === '/') {
      if (num1 === 0) return `Dividing zero: 0 divided by any non-zero number is always 0!`;
      if (num2 === 1) return `Dividing by 1: Any number divided by 1 is itself (${answer})!`;
      if (num1 === num2) return `Any non-zero number divided by itself always equals 1!`;
      if (num2 === 5) return `Divide by 5 shortcut: Double the number and divide by 10! (${num1} × 2) ÷ 10 = ${answer}!`;
      if (num2 === 4) return `Divide by 4: Halve it twice: (${num1} ÷ 2) = ${num1 / 2}, then half again = ${answer}!`;
      return `Think backwards: What number times ${num2} equals ${num1}? Answer is ${answer}.`;
    }

    return `Keep practicing this pattern to build instant recall!`;
  }

  // --- App State ---
  const state = {
    mode: 'practice', // 'practice', 'fractions', 'daily', 'speedrun', 'test20'
    selectedOps: ['+', '-', '*', '/'],
    difficulty: 'medium', // 'easy', 'medium', 'hard', 'custom'
    fractionDifficulty: 'medium',
    customMin: 0,
    customMax: 25,
    adaptiveEnabled: true,
    targetDrillWeakSpot: false,
    activeLeitnerFilter: null, // filter by box 1..5
    reviewFractionKey: null,
    fractionMode: 'compare',
    fractionOrder: [],

    currentProblem: null,
    cardFlipped: false,
    answerPending: false,
    problemStartTime: null,
    isPaused: false,
    pausedElapsedMs: 0,

    session: {
      streak: 0,
      bestStreak: 0,
      totalAttempted: 0,
      totalCorrect: 0,
      latencies: []
    },

    daily: {
      active: false,
      questions: [],
      currentIndex: 0,
      correct: 0,
      dateStr: ''
    },

    speedrun: {
      timer: null,
      timeLeft: 60,
      active: false,
      score: 0,
      ghostTargetScore: 15
    },

    test20: {
      active: false,
      currentIndex: 0,
      total: 20,
      correct: 0
    }
  };

  const sound = new SoundManager();

  // Tracks which Leitner box's problem list is currently expanded in the analytics modal
  let leitnerDetailBoxNum = null;

  // --- Local Storage Management ---
  function getTodayString() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function loadUserData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}

    return {
      overall: {
        totalAttempted: 0,
        totalCorrect: 0,
        bestStreak: 0,
        sumLatencyMs: 0
      },
      gamification: {
        leaves: 0,
        dailyStreak: 0,
        lastDailyDate: '',
        bestSpeedrunScore: 12
      },
      problems: {} // "key" -> { attempts, correct, wrong, lastLatencyMs, box (1-5), lastSeen }
    };
  }

  function saveUserData(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      theme: 'light',
      sound: true,
      adaptive: true,
      ops: ['+', '-', '*', '/'],
      difficulty: 'medium',
      fractionDifficulty: 'medium'
    };
  }

  function saveSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (e) {}
  }

  // --- XP & Level Calculations ---
  function getRankDetails(leaves) {
    if (leaves < 150) return { rank: 'Seedling', min: 0, max: 150 };
    if (leaves < 450) return { rank: 'Scholar', min: 150, max: 450 };
    if (leaves < 1000) return { rank: 'Prodigy', min: 450, max: 1000 };
    if (leaves < 2500) return { rank: 'Master', min: 1000, max: 2500 };
    return { rank: 'Monarch', min: 2500, max: 5000 };
  }

  function awardLeaves(amount) {
    const data = loadUserData();
    data.gamification.leaves = (data.gamification.leaves || 0) + amount;
    saveUserData(data);
    updateXPDisplay();
  }

  function updateXPDisplay() {
    const data = loadUserData();
    const leaves = data.gamification.leaves || 0;
    const rankInfo = getRankDetails(leaves);

    const leavesCountEl = document.getElementById('leaves-count');
    const rankNameEl = document.getElementById('rank-name');
    if (leavesCountEl) leavesCountEl.textContent = leaves;
    if (rankNameEl) rankNameEl.textContent = rankInfo.rank;

    // Daily Habit display in modal
    const dailyStatusEl = document.getElementById('daily-mint-status');
    const dailyStreakEl = document.getElementById('daily-streak-display');
    const today = getTodayString();

    const isDoneToday = data.gamification.lastDailyDate === today;
    if (dailyStatusEl) {
      if (isDoneToday) {
        dailyStatusEl.textContent = 'Completed today. Come back tomorrow to keep your streak.';
        dailyStatusEl.style.color = 'var(--mint-600)';
      } else {
        dailyStatusEl.textContent = 'Not completed today yet!';
        dailyStatusEl.style.color = 'var(--text-muted)';
      }
    }
    if (dailyStreakEl) {
      dailyStreakEl.textContent = `${data.gamification.dailyStreak || 0} day streak`;
    }
  }

  // --- DOM Elements ---
  const elements = {
    // Screen Views
    setupView: document.getElementById('setup-view'),
    practiceView: document.getElementById('practice-view'),
    startSessionBtn: document.getElementById('start-session-btn'),
    sessionSetupDialog: document.getElementById('session-setup-dialog'),
    confirmSessionBtn: document.getElementById('confirm-session-btn'),
    closeSessionDialogBtn: document.getElementById('close-session-dialog-btn'),
    cancelSessionDialogBtn: document.getElementById('cancel-session-dialog-btn'),
    startDailyBtn: document.getElementById('start-daily-btn'),
    exitPracticeBtn: document.getElementById('exit-practice-btn'),
    practiceStreak: document.getElementById('practice-streak'),
    practiceModeTag: document.getElementById('practice-mode-tag'),
    practicePauseBtn: document.getElementById('practice-pause-btn'),

    // Header
    soundBtn: document.getElementById('sound-btn'),
    soundIcon: document.getElementById('sound-icon'),
    themeBtn: document.getElementById('theme-btn'),
    themeIcon: document.getElementById('theme-icon'),
    headerSettings: document.querySelector('.header-settings'),
    analyticsBtn: document.getElementById('analytics-btn'),
    installBtn: document.getElementById('install-btn'),
    leavesBadge: document.getElementById('leaves-badge'),

    // Toggles & Inputs
    adaptiveToggle: document.getElementById('adaptive-toggle'),
    arithmeticOptions: document.getElementById('arithmetic-options'),
    fractionOptions: document.getElementById('fraction-options'),
    fractionMode: document.getElementById('fraction-mode'),
    fractionDifficultyOptions: document.querySelectorAll('input[name="fractionDifficulty"]'),
    fractionVisual: document.getElementById('fraction-visual'),
    fractionBars: document.getElementById('fraction-bars'),
    fractionGroupChoices: document.getElementById('fraction-group-choices'),
    fractionGroupPrompt: document.getElementById('fraction-group-prompt'),
    fractionGroupButtons: document.getElementById('fraction-group-buttons'),
    fractionOrderStatus: document.getElementById('fraction-order-status'),
    fractionOrderReset: document.getElementById('fraction-order-reset'),
    actionSection: document.querySelector('.action-section'),
    comparisonChoices: document.getElementById('comparison-choices'),
    answerInput: document.getElementById('answer-input'),
    answerForm: document.getElementById('answer-form'),
    customRangeBox: document.getElementById('custom-range-box'),
    customMinSlider: document.getElementById('custom-min'),
    customMaxSlider: document.getElementById('custom-max'),
    customMinVal: document.getElementById('custom-min-val'),
    customMaxVal: document.getElementById('custom-max-val'),
    numpadToggle: document.getElementById('numpad-toggle'),
    submitBtn: document.getElementById('submit-btn'),
    flipBtn: document.getElementById('flip-btn'),
    skipBtn: document.getElementById('skip-btn'),
    numpad: document.getElementById('numpad'),
    toast: document.getElementById('toast'),

    // Status Bar
    statStreak: document.getElementById('stat-streak'),
    statAccuracy: document.getElementById('stat-accuracy'),
    statBestStreak: document.getElementById('stat-best-streak'),
    statAvgTime: document.getElementById('stat-avg-time'),

    // Flashcard Components
    flashcard: document.getElementById('flashcard'),
    cardFront: document.querySelector('.card-front'),
    cardBack: document.querySelector('.card-back'),
    cardBadge: document.getElementById('card-badge'),
    leitnerBadge: document.getElementById('leitner-badge'),
    problemText: document.getElementById('problem-text'),
    num1: document.getElementById('num1'),
    num2: document.getElementById('num2'),
    opSymbol: document.getElementById('op-symbol'),
    placeholderVal: document.getElementById('placeholder-val'),
    pauseOverlay: document.getElementById('pause-overlay'),
    resumeBtn: document.getElementById('resume-btn'),
    cardFeedback: document.getElementById('card-feedback'),
    solutionAnswer: document.getElementById('solution-answer'),
    solutionTip: document.getElementById('solution-tip'),

    // Banners
    adaptiveBannerText: document.getElementById('adaptive-status-text'),
    viewWeakspotsBtn: document.getElementById('view-weakspots-btn'),
    speedrunBanner: document.getElementById('speedrun-banner'),
    speedrunVal: document.getElementById('speedrun-val'),
    speedrunTitle: document.getElementById('speedrun-title'),
    speedrunPauseBtn: document.getElementById('speedrun-pause-btn'),
    userRunnerScore: document.getElementById('user-runner-score'),
    ghostRunnerScore: document.getElementById('ghost-runner-score'),
    userFill: document.getElementById('user-fill'),
    ghostFill: document.getElementById('ghost-fill'),

    // Modal
    analyticsModal: document.getElementById('analytics-modal'),
    closeModalBtn: document.getElementById('close-modal-btn'),
    closeModalBottomBtn: document.getElementById('close-modal-bottom-btn'),
    mTotalSolved: document.getElementById('m-total-solved'),
    mOverallAccuracy: document.getElementById('m-overall-accuracy'),
    mBestStreak: document.getElementById('m-best-streak'),
    leitnerShelf: document.getElementById('leitner-shelf'),
    leitnerBoxDetail: document.getElementById('leitner-box-detail'),
    weaknessList: document.getElementById('weakness-list'),
    strengthList: document.getElementById('strength-list'),
    heatmapGrid: document.getElementById('heatmap-grid'),
    drillWeakspotsBtn: document.getElementById('drill-weakspots-btn'),
    resetStatsBtn: document.getElementById('reset-stats-btn')
  };

  // --- Toast Utility ---
  let toastTimeout;
  function showToast(msg) {
    clearTimeout(toastTimeout);
    elements.toast.textContent = msg;
    elements.toast.classList.add('show');
    toastTimeout = setTimeout(() => {
      elements.toast.classList.remove('show');
    }, 2500);
  }

  // --- Difficulty & Range Utilities ---
  function getRangeForDifficulty(diff) {
    switch (diff) {
      case 'easy':
        return { min: 0, max: 10 };
      case 'medium':
        return { min: 0, max: 15 };
      case 'hard':
        return { min: 0, max: 25 };
      case 'custom':
        return {
          min: parseInt(state.customMin, 10) >= 0 ? parseInt(state.customMin, 10) : 0,
          max: parseInt(state.customMax, 10) || 25
        };
      default:
        return { min: 0, max: 15 };
    }
  }

  function randomInt(min, max, rng = Math.random) {
    return Math.floor(rng() * (max - min + 1)) + min;
  }

  function getProblemKey(op, num1, num2, type = 'basic') {
    if (type !== 'basic') return `${type}:${num1}_${num2}`;
    if (op === '+' || op === '*') {
      const [a, b] = num1 <= num2 ? [num1, num2] : [num2, num1];
      return `${op === '+' ? 'add' : 'mul'}:${a}${op === '+' ? '+' : 'x'}${b}`;
    }
    return `${op === '-' ? 'sub' : 'div'}:${num1}${op}${num2}`;
  }

  // --- Specialist Generators (#1 Problem Types) ---

  // 1. Percentages & Tips (%)
  function generatePercentProblem(rng = Math.random) {
    const percentages = [10, 15, 20, 25, 30, 50, 75];
    const pct = percentages[Math.floor(rng() * percentages.length)];
    // Pick base amount that gives clean whole number
    const multipliers = [20, 40, 60, 80, 100, 120, 140, 160, 200, 300, 400];
    const base = multipliers[Math.floor(rng() * multipliers.length)];
    const answer = Math.round((pct / 100) * base);

    const isTip = pct === 15 || pct === 20;
    const displayText = isTip
      ? `${pct}% tip on $${base} = ?`
      : `${pct}% of ${base} = ?`;

    let tip = `Find 10% first: ${base} ÷ 10 = ${base / 10}.`;
    if (pct === 20) tip += ` Then double it: ${(base / 10) * 2} = ${answer}!`;
    else if (pct === 15) tip += ` Then add half (${base / 20}): ${base / 10 + base / 20} = ${answer}!`;
    else if (pct === 25) tip = `25% is one-quarter: ${base} ÷ 4 = ${answer}!`;
    else if (pct === 50) tip = `50% is half: ${base} ÷ 2 = ${answer}!`;

    return {
      type: 'percent',
      num1: pct,
      num2: base,
      op: '%',
      displayText,
      answer,
      badge: isTip ? 'Real World • Tips' : 'Percentages',
      key: `pct:${pct}of${base}`,
      customTip: tip
    };
  }

  // 2. Squares & Roots (x²)
  function generatePowerProblem(rng = Math.random) {
    const isRoot = rng() > 0.6;
    if (isRoot) {
      const roots = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 20, 25];
      const r = roots[Math.floor(rng() * roots.length)];
      const sq = r * r;
      return {
        type: 'pow',
        num1: sq,
        num2: 2,
        op: 'sqrt',
        displayText: `√${sq} = ?`,
        answer: r,
        badge: 'Roots',
        key: `sqrt:${sq}`,
        customTip: `Think: What number multiplied by itself equals ${sq}? Since ${r} × ${r} = ${sq}, the square root is ${r}!`
      };
    } else {
      const bases = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 25];
      const b = bases[Math.floor(rng() * bases.length)];
      const ans = b * b;
      let tip = `Remember: ${b}² = ${b} × ${b} = ${ans}.`;
      if (b % 10 === 5) {
        const tens = Math.floor(b / 10);
        tip = `Trick for numbers ending in 5: (${tens} × ${tens + 1}) followed by 25 → ${tens * (tens + 1)}25 = ${ans}!`;
      }
      return {
        type: 'pow',
        num1: b,
        num2: 2,
        op: 'pow',
        displayText: `${b}² = ?`,
        answer: ans,
        badge: 'Powers & Squares',
        key: `sq:${b}`,
        customTip: tip
      };
    }
  }

  // 3. Missing Operand / Algebra (?)
  function generateAlgebraProblem(range, rng = Math.random) {
    const ops = ['+', '-', '*'];
    const op = ops[Math.floor(rng() * ops.length)];
    let a, b, result, displayText, answer, tip;

    if (op === '+') {
      a = randomInt(range.min, range.max, rng);
      b = randomInt(range.min, range.max, rng);
      result = a + b;
      if (rng() > 0.5) {
        displayText = `${a} + ? = ${result}`;
        answer = b;
        tip = `Use inverse subtraction: ${result} − ${a} = ${b}!`;
      } else {
        displayText = `? + ${b} = ${result}`;
        answer = a;
        tip = `Use inverse subtraction: ${result} − ${b} = ${a}!`;
      }
    } else if (op === '-') {
      const x = randomInt(range.min, range.max, rng);
      const y = randomInt(range.min, range.max, rng);
      a = Math.max(x, y);
      b = Math.min(x, y);
      result = a - b;
      if (rng() > 0.5) {
        displayText = `${a} − ? = ${result}`;
        answer = b;
        tip = `Subtract result from total: ${a} − ${result} = ${b}!`;
      } else {
        displayText = `? − ${b} = ${result}`;
        answer = a;
        tip = `Add back: ${result} + ${b} = ${a}!`;
      }
    } else {
      // Multiplication
      a = randomInt(2, Math.min(range.max, 12), rng);
      b = randomInt(2, Math.min(range.max, 12), rng);
      result = a * b;
      displayText = `${a} × ? = ${result}`;
      answer = b;
      tip = `Use inverse division: ${result} ÷ ${a} = ${b}!`;
    }

    return {
      type: 'algebra',
      num1: a,
      num2: b,
      op,
      displayText,
      answer,
      badge: 'Algebra • Missing Operand',
      key: `alg:${op}:${a}_${b}`,
      customTip: tip
    };
  }

  // 4. Chain Arithmetic (⋯)
  function generateChainProblem(rng = Math.random) {
    const patterns = [
      // (a * b) - c
      () => {
        const a = randomInt(3, 9, rng);
        const b = randomInt(3, 9, rng);
        const c = randomInt(2, 15, rng);
        const ans = a * b - c;
        return {
          displayText: `(${a} × ${b}) − ${c} = ?`,
          answer: ans,
          customTip: `Parentheses first: ${a} × ${b} = ${a * b}. Then subtract ${c} = ${ans}!`
        };
      },
      // (a * b) + c
      () => {
        const a = randomInt(3, 9, rng);
        const b = randomInt(3, 9, rng);
        const c = randomInt(5, 25, rng);
        const ans = a * b + c;
        return {
          displayText: `(${a} × ${b}) + ${c} = ?`,
          answer: ans,
          customTip: `Parentheses first: ${a} × ${b} = ${a * b}. Then add ${c} = ${ans}!`
        };
      },
      // a + b + c
      () => {
        const a = randomInt(10, 30, rng);
        const b = randomInt(10, 30, rng);
        const c = randomInt(5, 20, rng);
        const ans = a + b + c;
        return {
          displayText: `${a} + ${b} + ${c} = ?`,
          answer: ans,
          customTip: `Add the first two first: ${a} + ${b} = ${a + b}. Then add ${c} = ${ans}!`
        };
      }
    ];

    const pick = patterns[Math.floor(rng() * patterns.length)]();
    return {
      type: 'chain',
      op: 'chain',
      displayText: pick.displayText,
      answer: pick.answer,
      badge: 'Chain Math',
      key: `chain:${pick.displayText}`,
      customTip: pick.customTip
    };
  }

  // --- Leitner & Adaptive Memory Retrieval ---
  function getProblemLeitnerBox(key) {
    const data = loadUserData();
    return (data.problems[key] && data.problems[key].box) || 1;
  }

  function getStrugglingProblems() {
    const userData = loadUserData();
    const struggling = [];

    for (const [key, record] of Object.entries(userData.problems)) {
      const attempts = record.attempts || 0;
      const wrong = record.wrong || 0;
      if (attempts >= 2) {
        const errorRate = wrong / attempts;
        if (errorRate >= 0.3 || (record.lastLatencyMs && record.lastLatencyMs > 4500)) {
          struggling.push({ key, errorRate, ...record });
        }
      } else if (attempts === 1 && wrong === 1) {
        struggling.push({ key, errorRate: 1.0, ...record });
      }
    }
    struggling.sort((a, b) => b.errorRate - a.errorRate);
    return struggling;
  }

  function recreateProblemFromKey(key, box) {
    const groupMatch = key.match(/^frac:(order|greatest|least):(\d+-\d+-\d+(?:\|\d+-\d+-\d+){2,3})$/);
    if (groupMatch) {
      const parts = groupMatch[2].split('|').map((item) => {
        const [whole, numerator, denominator] = item.split('-').map(Number);
        return { whole, numerator, denominator };
      });
      if (parts.every(validFractionPart) &&
          parts.every((part, i) => parts.slice(0, i).every((other) => compareFractionParts(part, other) !== 0))) {
        return createFractionGroup(groupMatch[1], parts, box);
      }
      return null;
    }
    const fractionMatch = key.match(/^frac:(\d+)-(\d+)-(\d+)\|(\d+)-(\d+)-(\d+)$/);
    if (fractionMatch) {
      const [, lw, ln, ld, rw, rn, rd] = fractionMatch.map(Number);
      const left = { whole: lw, numerator: ln, denominator: ld };
      const right = { whole: rw, numerator: rn, denominator: rd };
      if ([left, right].every(validFractionPart)) {
        return createFractionComparison(left, right, box);
      }
      return null;
    }

    const basicMatch = key.match(/^(add|sub|mul|div):(\d+)(?:\+|x|-|\/)(\d+)$/);
    if (basicMatch) {
      const [, prefix, first, second] = basicMatch;
      const num1 = Number(first);
      const num2 = Number(second);
      const operations = { add: '+', sub: '-', mul: '*', div: '/' };
      const op = operations[prefix];
      const opSymbol = { '+': '+', '-': '−', '*': '×', '/': '÷' }[op];
      const answer = op === '+' ? num1 + num2
        : op === '-' ? num1 - num2
          : op === '*' ? num1 * num2
            : num1 / num2;
      const problem = {
        type: 'basic',
        num1,
        num2,
        op,
        opSymbol,
        displayText: `${num1} ${opSymbol} ${num2} = ?`,
        answer,
        badge: 'Leitner Review',
        key,
        box
      };
      problem.tip = generateMentalMathTip(problem);
      return problem;
    }

    const percentMatch = key.match(/^pct:(\d+)of(\d+)$/);
    if (percentMatch) {
      const pct = Number(percentMatch[1]);
      const base = Number(percentMatch[2]);
      const problem = {
        type: 'percent',
        num1: pct,
        num2: base,
        op: '%',
        displayText: `${pct}% of ${base} = ?`,
        answer: (pct / 100) * base,
        badge: 'Leitner Review',
        key,
        box
      };
      problem.tip = generateMentalMathTip(problem);
      return problem;
    }

    const squareMatch = key.match(/^sq:(\d+)$/);
    if (squareMatch) {
      const base = Number(squareMatch[1]);
      const problem = {
        type: 'pow',
        num1: base,
        num2: 2,
        op: 'pow',
        displayText: `${base}² = ?`,
        answer: base * base,
        badge: 'Leitner Review',
        key,
        box
      };
      problem.tip = generateMentalMathTip(problem);
      return problem;
    }

    const rootMatch = key.match(/^sqrt:(\d+)$/);
    if (rootMatch) {
      const square = Number(rootMatch[1]);
      const answer = Math.sqrt(square);
      const problem = {
        type: 'pow',
        num1: square,
        num2: 2,
        op: 'sqrt',
        displayText: `√${square} = ?`,
        answer,
        badge: 'Leitner Review',
        key,
        box
      };
      problem.tip = generateMentalMathTip(problem);
      return problem;
    }

    return null;
  }

  function validFractionPart(part) {
    return (part.denominator === 1 && part.numerator === 0 && part.whole >= 1 && part.whole <= 3) ||
      (part.whole <= 2 && [2, 3, 4, 5, 6, 8, 10, 12].includes(part.denominator) &&
        part.numerator > 0 && (part.numerator < part.denominator ||
          (part.whole === 0 && part.numerator <= part.denominator * 2)));
  }

  function compareFractionParts(left, right) {
    return (left.whole * left.denominator + left.numerator) * right.denominator -
      (right.whole * right.denominator + right.numerator) * left.denominator;
  }

  function formatFraction(part) {
    if (part.denominator === 1) return String(part.whole);
    return `${part.whole ? `${part.whole} ` : ''}${part.numerator}/${part.denominator}`;
  }

  function fractionPartKey(part) {
    return `${part.whole}-${part.numerator}-${part.denominator}`;
  }

  function createFractionComparison(left, right, box = 1) {
    const leftNumerator = left.whole * left.denominator + left.numerator;
    const rightNumerator = right.whole * right.denominator + right.numerator;
    const leftCross = leftNumerator * right.denominator;
    const rightCross = rightNumerator * left.denominator;
    const answer = leftCross < rightCross ? '<' : leftCross > rightCross ? '>' : '=';
    const leftText = formatFraction(left);
    const rightText = formatFraction(right);
    return {
      type: 'fraction-comparison',
      left,
      right,
      answer,
      displayText: `${leftText} ? ${rightText}`,
      badge: 'Compare fractions',
      key: `frac:${left.whole}-${left.numerator}-${left.denominator}|${right.whole}-${right.numerator}-${right.denominator}`,
      box,
      tip: `${(left.whole && left.numerator) || (right.whole && right.numerator) ? 'First turn mixed numbers into improper fractions. ' : ''}Compare ${leftNumerator} × ${right.denominator} = ${leftCross} and ${rightNumerator} × ${left.denominator} = ${rightCross}.`
    };
  }

  function generateFractionComparison(rng = Math.random, difficulty = 'hard') {
    const parts = fractionParts(difficulty);
    const target = ['<', '=', '>'][Math.floor(rng() * 3)];
    const variety = Math.floor(rng() * 4);
    const pairs = [];
    for (const left of parts) {
      for (const right of parts) {
        if (fractionPartKey(left) === fractionPartKey(right)) continue;
        const difference = compareFractionParts(left, right);
        const relation = difference < 0 ? '<' : difference > 0 ? '>' : '=';
        if (relation !== target) continue;
        if (target !== '=' && variety === 0 && left.denominator !== right.denominator) continue;
        if (target !== '=' && variety === 1 && Math.abs(difference) / (left.denominator * right.denominator) > 0.25) continue;
        if (variety === 3 && left.denominator !== 1 && right.denominator !== 1) continue;
        pairs.push([left, right]);
      }
    }
    const [left, right] = pairs[Math.floor(rng() * pairs.length)];
    const problem = createFractionComparison(left, right);
    problem.box = getProblemLeitnerBox(problem.key);
    return problem;
  }

  function fractionParts(difficulty = 'hard') {
    const parts = [1, 2, 3].map((whole) => ({ whole, numerator: 0, denominator: 1 }));
    const denominatorsByDifficulty = {
      easy: [2, 3, 4],
      medium: [2, 3, 4, 5, 6, 8],
      hard: [2, 3, 4, 5, 6, 8, 10, 12]
    };
    const denominators = denominatorsByDifficulty[difficulty] || denominatorsByDifficulty.hard;
    for (const whole of [0, 1, 2]) {
      for (const denominator of denominators) {
        if (whole === 0) {
          parts.push({ whole, numerator: denominator, denominator });
          parts.push({ whole, numerator: 2 * denominator, denominator });
        }
        for (let numerator = 1; numerator < denominator; numerator++) {
          parts.push({ whole, numerator, denominator });
          if (whole === 0) {
            parts.push({ whole, numerator: numerator + denominator, denominator });
          }
        }
      }
    }
    return parts;
  }

  function createFractionGroup(mode, parts, box = 1) {
    const sorted = parts.map((_, index) => index).sort((a, b) => compareFractionParts(parts[a], parts[b]));
    const answer = mode === 'order' ? sorted.join(',') : String(mode === 'least' ? sorted[0] : sorted[sorted.length - 1]);
    const orderedText = sorted.map((index) => formatFraction(parts[index])).join(' < ');
    return {
      type: 'fraction-group', mode, parts, answer, orderedText,
      badge: mode === 'order' ? 'Order fractions' : `Find the ${mode}`,
      key: `frac:${mode}:${parts.map(fractionPartKey).join('|')}`,
      box,
      tip: 'Compare the lengths of the bars. Each full bar represents one whole.'
    };
  }

  function generateFractionGroup(mode, rng = Math.random, difficulty = 'hard') {
    const pool = fractionParts(difficulty);
    const parts = [];
    const count = mode === 'order' && rng() < 0.5 ? 4 : 3;
    while (parts.length < count) {
      const part = pool[Math.floor(rng() * pool.length)];
      parts.push(part);
      for (let i = pool.length - 1; i >= 0; i--) {
        if (compareFractionParts(pool[i], part) === 0) pool.splice(i, 1);
      }
    }
    const problem = createFractionGroup(mode, parts);
    problem.box = getProblemLeitnerBox(problem.key);
    return problem;
  }

  // --- Main Problem Generator ---
  function generateProblem() {
    if (state.reviewFractionKey) {
      const key = state.reviewFractionKey;
      state.reviewFractionKey = null;
      const problem = recreateProblemFromKey(key, getProblemLeitnerBox(key));
      if (problem) {
        elements.adaptiveBannerText.textContent = 'Let’s practice this comparison again.';
        return problem;
      }
    }

    // If in Daily Mint mode, serve deterministic daily question
    if (state.mode === 'daily' && state.daily.active) {
      if (state.daily.currentIndex < state.daily.questions.length) {
        const q = state.daily.questions[state.daily.currentIndex];
        elements.adaptiveBannerText.innerHTML = `<strong>Daily Mint:</strong> Question ${state.daily.currentIndex + 1} of ${state.daily.questions.length}`;
        return q;
      }
    }

    const userData = loadUserData();

    // Check if filtering by Leitner Box
    if (state.activeLeitnerFilter) {
      const boxKeys = Object.keys(userData.problems).filter(
        (k) => (userData.problems[k].box || 1) === state.activeLeitnerFilter
          && recreateProblemFromKey(k, state.activeLeitnerFilter)
      );
      if (boxKeys.length > 0) {
        const chosenKey = boxKeys[Math.floor(Math.random() * boxKeys.length)];
        elements.adaptiveBannerText.innerHTML = `<strong>Reviewing Box ${state.activeLeitnerFilter}:</strong> Target practice`;
        return recreateProblemFromKey(
          chosenKey,
          state.activeLeitnerFilter
        );
      }
    }

    // Adaptive weak spot targeting
    const weakSpots = getStrugglingProblems().filter((spot) => {
      if (state.mode !== 'fractions') return !spot.key.startsWith('frac:');
      if (state.fractionMode === 'order') return spot.key.startsWith('frac:order:');
      if (state.fractionMode === 'extreme') return /^frac:(least|greatest):/.test(spot.key);
      return /^frac:\d/.test(spot.key);
    });
    const shouldTargetWeakSpot =
      state.adaptiveEnabled &&
      weakSpots.length > 0 &&
      (state.targetDrillWeakSpot || Math.random() < 0.4);

    if (shouldTargetWeakSpot) {
      const pickIdx = Math.floor(Math.pow(Math.random(), 1.5) * weakSpots.length);
      const chosen = weakSpots[pickIdx];

      if (state.mode === 'fractions') {
        const problem = recreateProblemFromKey(chosen.key, chosen.box || 1);
        if (problem) {
          elements.adaptiveBannerText.textContent = 'Let’s practice a comparison that was tricky before.';
          return problem;
        }
      }

      // Parse standard arithmetic keys
      const [prefix, body] = chosen.key.split(':');
      if (['add', 'sub', 'mul', 'div'].includes(prefix)) {
        let op = '+';
        if (prefix === 'sub') op = '-';
        if (prefix === 'mul') op = '*';
        if (prefix === 'div') op = '/';

        const parts = body.split(/[+x\-\/]/);
        const num1 = parseInt(parts[0], 10);
        const num2 = parseInt(parts[1], 10);

        let answer = 0;
        let opSymbol = op;
        if (op === '+') { answer = num1 + num2; opSymbol = '+'; }
        else if (op === '-') { answer = num1 - num2; opSymbol = '−'; }
        else if (op === '*') { answer = num1 * num2; opSymbol = '×'; }
        else if (op === '/') { answer = num1 / num2; opSymbol = '÷'; }

        elements.adaptiveBannerText.innerHTML = `Targeting weak spot: <strong>${num1} ${opSymbol} ${num2}</strong> (Accuracy: ${Math.round((1 - chosen.errorRate) * 100)}%)`;

        const prob = {
          type: 'basic',
          num1,
          num2,
          op,
          opSymbol,
          displayText: `${num1} ${opSymbol} ${num2} = ?`,
          answer,
          badge: 'Smart Weak-Spot Drill',
          key: chosen.key,
          box: chosen.box || 1
        };
        prob.tip = generateMentalMathTip(prob);
        return prob;
      }
    }

    if (state.mode === 'fractions') {
      elements.adaptiveBannerText.textContent = state.fractionMode === 'order'
        ? 'Select the numbers in order from least to greatest.'
        : state.fractionMode === 'extreme' ? 'Select the requested value.' : 'Choose the sign that makes the comparison true.';
      if (state.fractionMode === 'order') return generateFractionGroup('order', Math.random, state.fractionDifficulty);
      if (state.fractionMode === 'extreme') return generateFractionGroup(Math.random() < 0.5 ? 'least' : 'greatest', Math.random, state.fractionDifficulty);
      return generateFractionComparison(Math.random, state.fractionDifficulty);
    }

    // Standard Generation from Selected Operations
    const availableOps = state.selectedOps.length > 0 ? state.selectedOps : ['+'];
    const chosenOp = availableOps[Math.floor(Math.random() * availableOps.length)];
    const range = getRangeForDifficulty(state.difficulty);

    let problem;

    // Check specialist modes
    if (chosenOp === '%') {
      problem = generatePercentProblem();
    } else if (chosenOp === 'pow') {
      problem = generatePowerProblem();
    } else if (chosenOp === 'alg') {
      problem = generateAlgebraProblem(range);
    } else if (chosenOp === 'chain') {
      problem = generateChainProblem();
    } else {
      // Basic 4 arithmetic operations
      let num1, num2, answer, opSymbol, badge;

      if (chosenOp === '+') {
        if (state.difficulty === 'medium' || state.difficulty === 'hard') {
          num1 = randomInt(10, 99);
          num2 = randomInt(range.min, Math.min(range.max, 15, num1 - 1));
        } else {
          num1 = randomInt(range.min, range.max);
          num2 = randomInt(range.min, range.max);
        }
        answer = num1 + num2;
        opSymbol = '+';
        badge = 'Addition';
      } else if (chosenOp === '-') {
        const a = randomInt(range.min, range.max);
        const b = randomInt(range.min, range.max);
        num1 = Math.max(a, b);
        num2 = Math.min(a, b);
        answer = num1 - num2;
        opSymbol = '−';
        badge = 'Subtraction';
      } else if (chosenOp === '*') {
        num1 = randomInt(range.min, range.max);
        num2 = randomInt(range.min, range.max);
        answer = num1 * num2;
        opSymbol = '×';
        badge = 'Multiplication';
      } else if (chosenOp === '/') {
        const minDivisor = Math.max(1, range.min === 0 ? 1 : range.min);
        const maxDivisor = Math.max(minDivisor, range.max);
        const divisor = randomInt(minDivisor, maxDivisor);
        const quotient = randomInt(range.min, range.max);
        num1 = divisor * quotient;
        num2 = divisor;
        answer = quotient;
        opSymbol = '÷';
        badge = 'Division';
      }

      problem = {
        type: 'basic',
        num1,
        num2,
        op: chosenOp,
        opSymbol,
        displayText: `${num1} ${opSymbol} ${num2} = ?`,
        answer,
        badge,
        key: getProblemKey(chosenOp, num1, num2)
      };
    }

    problem.box = getProblemLeitnerBox(problem.key);
    problem.tip = generateMentalMathTip(problem);

    if (state.mode !== 'daily') {
      if (state.adaptiveEnabled) {
        elements.adaptiveBannerText.textContent = `Smart adaptive learning active: analyzing your response accuracy and speed.`;
      } else {
        elements.adaptiveBannerText.textContent = `Adaptive mode disabled. Problems are randomly generated.`;
      }
    }

    return problem;
  }

  // --- Screen View Navigation (Setup vs Practice) ---
  function goToPracticeView(modeName) {
    if (elements.setupView) elements.setupView.style.display = 'none';
    if (elements.practiceView) elements.practiceView.style.display = 'flex';

    if (elements.practiceModeTag) {
      const modeTitles = {
        practice: 'Practice',
        fractions: 'Compare fractions',
        daily: 'Daily Mint',
        speedrun: '60s Sprint',
        test20: 'Target 20'
      };
      elements.practiceModeTag.textContent = modeTitles[modeName] || modeName || 'Practice';
    }

    if (elements.practiceStreak) {
      elements.practiceStreak.textContent = state.session.streak;
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => {
      if (state.currentProblem.type.startsWith('fraction-')) {
        const choices = state.currentProblem.type === 'fraction-comparison' ? elements.comparisonChoices : elements.fractionGroupButtons;
        const button = choices.querySelector('button:not(:disabled)');
        if (button && !state.cardFlipped) button.focus();
      } else {
        elements.answerInput.focus();
      }
    }, 120);
  }

  function goToSetupView() {
    // Stop all active timers
    clearInterval(state.speedrun.timer);
    state.speedrun.active = false;
    state.daily.active = false;
    state.test20.active = false;

    if (elements.speedrunBanner) elements.speedrunBanner.classList.add('hidden');
    if (elements.pauseOverlay) elements.pauseOverlay.style.display = 'none';
    state.isPaused = false;
    elements.answerInput.disabled = false;
    updatePauseControls();

    if (elements.practiceView) elements.practiceView.style.display = 'none';
    if (elements.setupView) elements.setupView.style.display = 'flex';

    updateStatusBar();
    updateXPDisplay();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updatePauseControls() {
    const label = state.isPaused ? 'Resume practice' : 'Pause practice';
    elements.practicePauseBtn.classList.toggle('is-paused', state.isPaused);
    elements.practicePauseBtn.setAttribute('aria-label', label);
    elements.practicePauseBtn.title = `${label} (P)`;
    if (elements.speedrunPauseBtn) {
      elements.speedrunPauseBtn.textContent = state.isPaused ? 'Resume' : 'Pause';
    }
  }

  // --- Pause & Resume Timer ---
  function togglePause() {
    state.isPaused = !state.isPaused;

    if (state.isPaused) {
      if (state.problemStartTime) {
        state.pausedElapsedMs = Date.now() - state.problemStartTime;
      }
      if (state.mode === 'speedrun' && state.speedrun.active) {
        clearInterval(state.speedrun.timer);
      }

      if (elements.pauseOverlay) elements.pauseOverlay.style.display = 'flex';
      updatePauseControls();

      elements.answerInput.disabled = true;
      showToast('Practice paused (P)');
    } else {
      if (state.problemStartTime) {
        state.problemStartTime = Date.now() - state.pausedElapsedMs;
      }
      if (state.mode === 'speedrun' && state.speedrun.active) {
        startSpeedrunCountdown();
      }

      if (elements.pauseOverlay) elements.pauseOverlay.style.display = 'none';
      updatePauseControls();

      elements.answerInput.disabled = false;
      if (state.currentProblem.type.startsWith('fraction-')) {
        const choices = state.currentProblem.type === 'fraction-comparison' ? elements.comparisonChoices : elements.fractionGroupButtons;
        const choice = choices.querySelector('button:not(:disabled)');
        if (choice && !state.cardFlipped) choice.focus();
      } else {
        elements.answerInput.focus();
      }
      showToast('Practice resumed');
    }
  }

  // --- Display Problem on Flashcard ---
  function renderFraction(part) {
    if (part.denominator === 1) return `<span class="fraction-value">${part.whole}</span>`;
    const label = `${part.whole ? `${part.whole} and ` : ''}${part.numerator} over ${part.denominator}`;
    return `<span class="fraction-value" role="img" aria-label="${label}">${part.whole || ''}<span class="fraction-parts" aria-hidden="true"><span>${part.numerator}</span><span>${part.denominator}</span></span></span>`;
  }

  function renderFractionBars(parts) {
    const maxWhole = Math.max(...parts.map((part) => Math.ceil(part.whole + part.numerator / part.denominator)));
    return parts.map((part) => {
      const value = part.whole + part.numerator / part.denominator;
      const cells = Array.from({ length: maxWhole }, (_, i) =>
        `<span class="fraction-bar-cell"><span style="width:${Math.max(0, Math.min(1, value - i)) * 100}%"></span></span>`
      ).join('');
      return `<div class="fraction-bar-row"><span>${formatFraction(part)}</span><div class="fraction-bar-track" aria-hidden="true">${cells}</div></div>`;
    }).join('');
  }

  function showNextProblem() {
    state.cardFlipped = false;
    state.answerPending = false;
    elements.flashcard.classList.remove('flipped');
    elements.cardFront.setAttribute('aria-hidden', 'false');
    elements.cardBack.setAttribute('aria-hidden', 'true');
    elements.cardFeedback.textContent = '';
    elements.cardFeedback.className = 'card-feedback';

    if (state.isPaused) {
      state.isPaused = false;
      if (elements.pauseOverlay) elements.pauseOverlay.style.display = 'none';
      updatePauseControls();
      elements.answerInput.disabled = false;
    }
    state.pausedElapsedMs = 0;

    state.currentProblem = generateProblem();
    state.problemStartTime = Date.now();
    const isComparison = state.currentProblem.type === 'fraction-comparison';
    const isGroup = state.currentProblem.type === 'fraction-group';
    const isFraction = isComparison || isGroup;
    elements.actionSection.classList.toggle('comparison-mode', isFraction);
    elements.problemText.classList.toggle('fraction-comparison', isFraction);
    elements.comparisonChoices.hidden = !isComparison;
    elements.fractionGroupChoices.hidden = !isGroup;
    elements.fractionVisual.hidden = !isFraction;
    elements.fractionVisual.open = false;
    state.fractionOrder = [];
    elements.comparisonChoices.querySelectorAll('button').forEach((button) => {
      button.disabled = false;
    });
    elements.skipBtn.querySelector('span').textContent = 'Skip';

    // Render Math Problem text
    if (isComparison) {
      elements.problemText.innerHTML = `${renderFraction(state.currentProblem.left)} <span class="math-placeholder" id="placeholder-val">?</span> ${renderFraction(state.currentProblem.right)}`;
    } else if (isGroup) {
      elements.problemText.innerHTML = state.currentProblem.parts.map(renderFraction).join(' <span aria-hidden="true">·</span> ');
      elements.fractionGroupPrompt.textContent = isGroup && state.currentProblem.mode === 'order'
        ? 'Select each number from least to greatest:'
        : `Select the ${state.currentProblem.mode} number:`;
      elements.fractionGroupButtons.innerHTML = state.currentProblem.parts.map((part, index) =>
        `<button type="button" class="comparison-btn" data-index="${index}" aria-label="${formatFraction(part)}">${renderFraction(part)}</button>`
      ).join('');
      elements.fractionOrderStatus.textContent = '';
      elements.fractionOrderReset.hidden = state.currentProblem.mode !== 'order';
      elements.fractionOrderReset.disabled = false;
    } else if (state.currentProblem.displayText) {
      elements.problemText.innerHTML = state.currentProblem.displayText.replace(
        '?',
        `<span class="math-placeholder" id="placeholder-val">?</span>`
      );
    } else {
      elements.num1.textContent = state.currentProblem.num1;
      elements.num2.textContent = state.currentProblem.num2;
      elements.opSymbol.textContent = state.currentProblem.opSymbol;
      elements.placeholderVal.textContent = '?';
      elements.placeholderVal.style.color = '';
    }

    // Badges & Solution
    elements.cardBadge.textContent = state.currentProblem.badge;
    const boxNum = state.currentProblem.box || 1;
    elements.leitnerBadge.textContent = `Box ${boxNum}`;
    elements.solutionAnswer.textContent = isGroup ? state.currentProblem.orderedText : isComparison
      ? state.currentProblem.displayText.replace('?', state.currentProblem.answer)
      : state.currentProblem.answer;
    elements.solutionTip.innerHTML = `<strong>Mental Tip:</strong> ${state.currentProblem.tip}`;
    if (isFraction) {
      elements.fractionBars.innerHTML = renderFractionBars(isGroup ? state.currentProblem.parts : [state.currentProblem.left, state.currentProblem.right]);
    }

    elements.answerInput.value = '';
    if (isFraction && elements.practiceView.style.display !== 'none') {
      (isGroup ? elements.fractionGroupButtons : elements.comparisonChoices).querySelector('button').focus({ preventScroll: true });
    } else if (!isFraction) {
      elements.answerInput.focus();
    }
  }

  // --- Answer Checking & Storage ---
  function checkAnswer(comparisonAnswer) {
    if (state.isPaused) {
      togglePause();
      return;
    }

    const isComparison = state.currentProblem.type === 'fraction-comparison';
    const isGroup = state.currentProblem.type === 'fraction-group';
    let userAnswer;
    if (isComparison || isGroup) {
      if (state.answerPending || (isComparison && !['<', '=', '>'].includes(comparisonAnswer))) return;
      if (isGroup && (typeof comparisonAnswer !== 'string' || !/^\d+(,\d+)*$/.test(comparisonAnswer))) return;
      userAnswer = comparisonAnswer;
      state.answerPending = true;
      (isGroup ? elements.fractionGroupChoices : elements.comparisonChoices).querySelectorAll('button').forEach((button) => {
        button.disabled = true;
      });
      elements.skipBtn.querySelector('span').textContent = 'Next';
    } else {
      const rawVal = elements.answerInput.value.trim();
      if (rawVal === '') {
        elements.answerInput.focus();
        return;
      }
      if (!/^-?\d+$/.test(rawVal)) {
        showToast('Enter a whole number');
        elements.answerInput.focus();
        return;
      }
      userAnswer = parseInt(rawVal, 10);
    }

    const latencyMs = Date.now() - state.problemStartTime;
    const isCorrect = userAnswer === state.currentProblem.answer;
    const submittedProblem = state.currentProblem;

    // Save in storage with Leitner box progression
    recordProblemAttempt(state.currentProblem.key, isCorrect, latencyMs);

    state.session.totalAttempted++;
    state.session.latencies.push(latencyMs);

    const ph = document.getElementById('placeholder-val');

    if (isCorrect) {
      sound.playCorrect();
      state.session.totalCorrect++;
      state.session.streak++;
      if (state.session.streak > state.session.bestStreak) {
        state.session.bestStreak = state.session.streak;
      }

      // Mint Leaves XP Calculation
      let leavesGained = 10;
      if (latencyMs < 2000) leavesGained += 5; // Fast answer bonus
      if (state.session.streak > 0 && state.session.streak % 5 === 0) leavesGained += 15; // Streak milestone bonus
      awardLeaves(leavesGained);

      if (ph) {
        ph.textContent = userAnswer;
        ph.style.color = 'var(--accent-correct)';
      }
      elements.cardFeedback.textContent = 'Correct!';
      elements.cardFeedback.className = 'card-feedback correct';

      // Mode handlers
      if (state.mode === 'speedrun' && state.speedrun.active) {
        state.speedrun.score++;
        updateGhostRace();
      } else if (state.mode === 'test20' && state.test20.active) {
        state.test20.correct++;
        advanceTestProgress();
      } else if (state.mode === 'daily' && state.daily.active) {
        state.daily.correct++;
        advanceDailyProgress();
      }

      setTimeout(() => {
        if (state.currentProblem !== submittedProblem || elements.practiceView.style.display === 'none' || state.isPaused) return;
        const challengeStillActive =
          state.mode === 'speedrun' ||
          (state.mode === 'daily' && state.daily.active) ||
          (state.mode === 'test20' && state.test20.active);
        if (state.mode === 'practice' || state.mode === 'fractions' || challengeStillActive) {
          showNextProblem();
        }
      }, 550);
    } else {
      sound.playWrong();
      state.session.streak = 0;

      if (ph) {
        ph.textContent = userAnswer;
        ph.style.color = 'var(--accent-wrong)';
      }
      elements.cardFeedback.textContent = isGroup
        ? `Incorrect. Correct order: ${state.currentProblem.orderedText}. See the fraction bars.`
        : `Incorrect. Answer is ${state.currentProblem.answer}`;
      elements.cardFeedback.className = 'card-feedback wrong';
      if (isComparison || isGroup) elements.fractionVisual.open = true;

      setTimeout(() => {
        if (state.currentProblem === submittedProblem && elements.practiceView.style.display !== 'none') {
          flipCard(true);
          if (isComparison || isGroup) elements.skipBtn.focus();
        }
      }, 400);

      if (state.mode === 'test20' && state.test20.active) {
        advanceTestProgress();
      } else if (state.mode === 'daily' && state.daily.active) {
        advanceDailyProgress();
      }
    }

    updateStatusBar();
  }

  function recordProblemAttempt(key, isCorrect, latencyMs) {
    const data = loadUserData();
    if (!data.problems[key]) {
      data.problems[key] = {
        attempts: 0,
        correct: 0,
        wrong: 0,
        box: 1,
        lastLatencyMs: latencyMs,
        lastSeen: Date.now()
      };
    }

    const rec = data.problems[key];
    rec.attempts++;
    if (isCorrect) {
      rec.correct++;
      // Advance Leitner Box: Box 1 -> Box 5
      rec.box = Math.min(5, (rec.box || 1) + 1);
    } else {
      rec.wrong++;
      // Demote to Box 1 on error
      rec.box = 1;
    }
    rec.lastLatencyMs = latencyMs;
    rec.lastSeen = Date.now();

    data.overall.totalAttempted++;
    if (isCorrect) data.overall.totalCorrect++;
    data.overall.sumLatencyMs += latencyMs;
    if (state.session.streak > (data.overall.bestStreak || 0)) {
      data.overall.bestStreak = state.session.streak;
    }

    saveUserData(data);
  }

  function updateStatusBar() {
    elements.statStreak.textContent = state.session.streak;
    elements.statBestStreak.textContent = state.session.bestStreak;

    if (state.session.totalAttempted > 0) {
      const acc = Math.round((state.session.totalCorrect / state.session.totalAttempted) * 100);
      elements.statAccuracy.textContent = `${acc}%`;

      const avgMs =
        state.session.latencies.reduce((a, b) => a + b, 0) / state.session.latencies.length;
      elements.statAvgTime.textContent = `${(avgMs / 1000).toFixed(1)}s`;
    } else {
      elements.statAccuracy.textContent = '100%';
      elements.statAvgTime.textContent = '--';
    }
  }

  function flipCard(forceState) {
    if (typeof forceState === 'boolean') {
      state.cardFlipped = forceState;
    } else {
      state.cardFlipped = !state.cardFlipped;
    }

    if (state.cardFlipped) {
      elements.flashcard.classList.add('flipped');
    } else {
      elements.flashcard.classList.remove('flipped');
    }
    elements.cardFront.setAttribute('aria-hidden', String(state.cardFlipped));
    elements.cardBack.setAttribute('aria-hidden', String(!state.cardFlipped));
    if (state.currentProblem.type === 'fraction-comparison') {
      elements.comparisonChoices.hidden = state.cardFlipped;
    } else if (state.currentProblem.type === 'fraction-group') {
      elements.fractionGroupChoices.hidden = state.cardFlipped;
    }
  }

  function selectFractionGroupButton(button) {
    if (!button || state.isPaused || state.answerPending || state.cardFlipped) return;
    const index = Number(button.dataset.index);
    if (state.currentProblem.mode !== 'order') {
      checkAnswer(String(index));
      return;
    }
    if (state.fractionOrder.includes(index)) return;
    state.fractionOrder.push(index);
    button.disabled = true;
    elements.fractionOrderStatus.textContent = `Your order: ${state.fractionOrder.map((i) => formatFraction(state.currentProblem.parts[i])).join(' → ')}`;
    if (state.fractionOrder.length === state.currentProblem.parts.length) {
      checkAnswer(state.fractionOrder.join(','));
    } else {
      const next = elements.fractionGroupButtons.querySelector('button:not(:disabled)');
      if (next) next.focus();
    }
  }

  function resetFractionOrder() {
    if (state.isPaused || state.answerPending) return;
    state.fractionOrder = [];
    elements.fractionOrderStatus.textContent = '';
    elements.fractionGroupButtons.querySelectorAll('button').forEach((button) => { button.disabled = false; });
    elements.fractionGroupButtons.querySelector('button').focus();
  }

  // --- Ghost Race & Speedrun (#2 Gamification) ---
  function startSpeedrunCountdown() {
    clearInterval(state.speedrun.timer);
    state.speedrun.timer = setInterval(() => {
      state.speedrun.timeLeft--;
      elements.speedrunVal.textContent = `${state.speedrun.timeLeft}s`;

      updateGhostRace();

      if (state.speedrun.timeLeft <= 0) {
        clearInterval(state.speedrun.timer);
        state.speedrun.active = false;
        elements.speedrunBanner.classList.add('hidden');

        // Check if PB beaten
        const data = loadUserData();
        const curPB = data.gamification.bestSpeedrunScore || 12;
        if (state.speedrun.score > curPB) {
          data.gamification.bestSpeedrunScore = state.speedrun.score;
          saveUserData(data);
          awardLeaves(100);
          alert(`New record! You solved ${state.speedrun.score} problems and beat your best!`);
        } else {
          awardLeaves(25);
          alert(`Sprint finished! You solved ${state.speedrun.score} problems in 60 seconds. Best score: ${curPB}`);
        }
      }
    }, 1000);
  }

  function startSpeedrun() {
    const data = loadUserData();
    const pb = (data.gamification && data.gamification.bestSpeedrunScore) || 12;

    state.speedrun.active = true;
    state.speedrun.timeLeft = 60;
    state.speedrun.score = 0;
    state.speedrun.ghostTargetScore = pb;

    elements.speedrunBanner.classList.remove('hidden');
    elements.speedrunTitle.textContent = '60s Sprint';
    elements.speedrunVal.textContent = '60s';
    elements.ghostTrack = document.getElementById('ghost-track');
    if (elements.ghostTrack) elements.ghostTrack.style.display = 'flex';

    goToPracticeView('speedrun');
    updateGhostRace();
    startSpeedrunCountdown();
    showNextProblem();
  }

  function updateGhostRace() {
    const elapsed = 60 - state.speedrun.timeLeft;
    const ghostPace = Math.floor((elapsed / 60) * state.speedrun.ghostTargetScore);

    elements.userRunnerScore.textContent = state.speedrun.score;
    elements.ghostRunnerScore.textContent = ghostPace;

    const maxExpected = Math.max(state.speedrun.ghostTargetScore, 20);
    const userPct = Math.min(100, (state.speedrun.score / maxExpected) * 100);
    const ghostPct = Math.min(100, (ghostPace / maxExpected) * 100);

    elements.userFill.style.width = `${userPct}%`;
    elements.ghostFill.style.width = `${ghostPct}%`;
  }

  // --- Daily Mint Mode (#2 Habits) ---
  function startDailyMint() {
    const today = getTodayString();
    const rng = createSeededRNG(today);

    // Deterministically generate 15 balanced questions for today
    const dailyQuestions = [];
    const diffRange = { min: 0, max: 15 };

    // 4 Addition / Subtraction
    for (let i = 0; i < 4; i++) {
      const isAdd = i % 2 === 0;
      const n1 = randomInt(diffRange.min, diffRange.max, rng);
      const n2 = randomInt(diffRange.min, diffRange.max, rng);
      const ans = isAdd ? n1 + n2 : Math.max(n1, n2) - Math.min(n1, n2);
      const opSym = isAdd ? '+' : '−';
      const a = isAdd ? n1 : Math.max(n1, n2);
      const b = isAdd ? n2 : Math.min(n1, n2);
      dailyQuestions.push({
        type: 'basic',
        num1: a,
        num2: b,
        op: isAdd ? '+' : '-',
        opSymbol: opSym,
        displayText: `${a} ${opSym} ${b} = ?`,
        answer: ans,
        badge: 'Daily Mint • Arithmetic',
        key: getProblemKey(isAdd ? '+' : '-', a, b)
      });
    }

    // 4 Multiplication / Division
    for (let i = 0; i < 4; i++) {
      const isMul = i % 2 === 0;
      const n1 = randomInt(2, 12, rng);
      const n2 = randomInt(2, 12, rng);
      if (isMul) {
        dailyQuestions.push({
          type: 'basic',
          num1: n1,
          num2: n2,
          op: '*',
          opSymbol: '×',
          displayText: `${n1} × ${n2} = ?`,
          answer: n1 * n2,
          badge: 'Daily Mint • Multiplication',
          key: getProblemKey('*', n1, n2)
        });
      } else {
        const dividend = n1 * n2;
        dailyQuestions.push({
          type: 'basic',
          num1: dividend,
          num2: n1,
          op: '/',
          opSymbol: '÷',
          displayText: `${dividend} ÷ ${n1} = ?`,
          answer: n2,
          badge: 'Daily Mint • Division',
          key: getProblemKey('/', dividend, n1)
        });
      }
    }

    // 3 Percentages / Tips
    for (let i = 0; i < 3; i++) {
      dailyQuestions.push(generatePercentProblem(rng));
    }

    // 2 Powers / Roots
    for (let i = 0; i < 2; i++) {
      dailyQuestions.push(generatePowerProblem(rng));
    }

    // 2 Missing Operand / Algebra
    for (let i = 0; i < 2; i++) {
      dailyQuestions.push(generateAlgebraProblem(diffRange, rng));
    }

    // Attach tips & Leitner box to all
    dailyQuestions.forEach((q) => {
      q.tip = generateMentalMathTip(q);
      q.box = getProblemLeitnerBox(q.key);
    });

    state.daily.active = true;
    state.daily.questions = dailyQuestions;
    state.daily.currentIndex = 0;
    state.daily.correct = 0;
    state.daily.dateStr = today;

    elements.speedrunBanner.classList.remove('hidden');
    elements.speedrunTitle.textContent = 'Daily Mint progress';
    elements.speedrunVal.textContent = `1 / 15`;
    const ghostTrack = document.getElementById('ghost-track');
    if (ghostTrack) ghostTrack.style.display = 'none';

    goToPracticeView('daily');
    showNextProblem();
  }

  function advanceDailyProgress() {
    state.daily.currentIndex++;
    if (state.daily.currentIndex >= state.daily.questions.length) {
      // Completed Daily Mint!
      elements.speedrunBanner.classList.add('hidden');
      state.daily.active = false;

      const data = loadUserData();
      const today = getTodayString();
      const alreadyDone = data.gamification.lastDailyDate === today;

      if (!alreadyDone) {
        data.gamification.dailyStreak = (data.gamification.dailyStreak || 0) + 1;
        data.gamification.lastDailyDate = today;
        saveUserData(data);
        awardLeaves(50);
      }

      updateXPDisplay();

      const score = state.daily.correct;
      alert(`Daily Mint finished!\nScore: ${score} / 15\nStreak: ${data.gamification.dailyStreak} days`);
      goToSetupView();
    } else {
      elements.speedrunVal.textContent = `${state.daily.currentIndex + 1} / 15`;
    }
  }

  // --- Target 20 Mode ---
  function startTest20() {
    state.test20.active = true;
    state.test20.currentIndex = 0;
    state.test20.correct = 0;
    elements.speedrunBanner.classList.remove('hidden');
    elements.speedrunTitle.textContent = '20-question test';
    elements.speedrunVal.textContent = `1 / 20`;
    const ghostTrack = document.getElementById('ghost-track');
    if (ghostTrack) ghostTrack.style.display = 'none';
    goToPracticeView('test20');
    showNextProblem();
  }

  function advanceTestProgress() {
    state.test20.currentIndex++;
    if (state.test20.currentIndex >= state.test20.total) {
      elements.speedrunBanner.classList.add('hidden');
      state.test20.active = false;
      const scorePct = Math.round((state.test20.correct / state.test20.total) * 100);
      awardLeaves(30);
      alert(`Test complete!\nScore: ${state.test20.correct} / 20 (${scorePct}%)\n${scorePct >= 90 ? 'Outstanding mastery!' : scorePct >= 75 ? 'Great job!' : 'Keep practicing your weak spots!'}`);
      goToSetupView();
    } else {
      elements.speedrunVal.textContent = `${state.test20.currentIndex + 1} / 20`;
    }
  }

  // Generic Session Launcher
  function startCurrentSession() {
    if (state.mode === 'daily') {
      startDailyMint();
    } else if (state.mode === 'speedrun') {
      startSpeedrun();
    } else if (state.mode === 'test20') {
      startTest20();
    } else {
      if (state.mode === 'fractions') {
        state.activeLeitnerFilter = null;
        state.targetDrillWeakSpot = false;
      }
      goToPracticeView(state.mode);
      showNextProblem();
    }
  }

  function selectSessionMode(mode) {
    state.mode = mode;
    elements.arithmeticOptions.hidden = mode === 'fractions';
    elements.fractionOptions.hidden = mode !== 'fractions';
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      const selected = btn.dataset.mode === mode;
      btn.classList.toggle('active', selected);
      btn.setAttribute('aria-selected', String(selected));
    });
    updateStartSessionBtnLabel();
  }

  function openSessionSetupDialog() {
    if (state.mode === 'daily') {
      selectSessionMode('practice');
    } else {
      updateStartSessionBtnLabel();
    }

    if (!elements.sessionSetupDialog.open) {
      elements.sessionSetupDialog.showModal();
    }
  }

  function closeSessionSetupDialog() {
    if (elements.sessionSetupDialog.open) {
      elements.sessionSetupDialog.close();
    }
  }

  function updateStartSessionBtnLabel() {
    if (!elements.confirmSessionBtn) return;
    const labels = {
      practice: 'Start practicing',
      fractions: 'Start comparing',
      daily: 'Start Daily Mint',
      speedrun: 'Start 60-second sprint',
      test20: 'Start 20-question test'
    };
    elements.confirmSessionBtn.textContent = labels[state.mode] || labels.practice;
  }

  // --- Analytics & Leitner Box Drawer Renderer ---
  function openAnalyticsModal() {
    const data = loadUserData();
    const total = data.overall.totalAttempted || 0;
    const correct = data.overall.totalCorrect || 0;
    const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0;

    elements.mTotalSolved.textContent = total;
    elements.mOverallAccuracy.textContent = `${accuracy}%`;
    elements.mBestStreak.textContent = data.overall.bestStreak || state.session.bestStreak;

    updateXPDisplay();

    // Render 5 Leitner Boxes
    renderLeitnerShelf(data);

    // Weak Spots List
    elements.weaknessList.innerHTML = '';
    const weakSpots = getStrugglingProblems();

    if (weakSpots.length === 0) {
      elements.weaknessList.innerHTML = `<div style="font-size:0.85rem; color:var(--text-muted); padding: 0.5rem 0;">No weak spots detected yet! Keep practicing to calibrate.</div>`;
    } else {
      weakSpots.slice(0, 5).forEach((spot) => {
        const item = document.createElement('div');
        item.className = 'weakness-item';
        const accPct = Math.round(((spot.attempts - spot.wrong) / spot.attempts) * 100);

        item.innerHTML = `
          <div>
            <span class="weakness-badge">${formatProblemKey(spot.key)}</span>
            <span style="font-size:0.75rem; color:var(--text-muted); margin-left:8px;">(${spot.attempts} tries)</span>
          </div>
          <div style="display:flex; align-items:center; gap:0.5rem;">
            <span class="weakness-rate">${accPct}% acc</span>
            <button class="practice-weak-btn" data-key="${spot.key}">Practice</button>
          </div>
        `;

        item.querySelector('.practice-weak-btn').addEventListener('click', () => {
          elements.analyticsModal.classList.remove('open');
          if (spot.key.startsWith('frac:')) {
            goToSetupView();
            selectSessionMode('fractions');
            const review = recreateProblemFromKey(spot.key, 1);
            state.fractionMode = review && review.type === 'fraction-group'
              ? (review.mode === 'order' ? 'order' : 'extreme') : 'compare';
            elements.fractionMode.value = state.fractionMode;
            state.activeLeitnerFilter = null;
            state.reviewFractionKey = spot.key;
            goToPracticeView('fractions');
            showNextProblem();
            return;
          }
          state.targetDrillWeakSpot = true;
          showNextProblem();
        });

        elements.weaknessList.appendChild(item);
      });
    }

    // Strong Spots
    elements.strengthList.innerHTML = '';
    const mastered = [];
    for (const [key, rec] of Object.entries(data.problems)) {
      if (rec.attempts >= 3 && rec.wrong === 0) {
        mastered.push({ key, ...rec });
      }
    }
    mastered.sort((a, b) => b.attempts - a.attempts);

    if (mastered.length === 0) {
      elements.strengthList.innerHTML = `<div style="font-size:0.85rem; color:var(--text-muted); padding: 0.5rem 0;">Get 3+ correct answers on a problem with 100% accuracy to master it.</div>`;
    } else {
      mastered.slice(0, 5).forEach((m) => {
        const item = document.createElement('div');
        item.className = 'weakness-item';
        item.innerHTML = `
          <div>
            <span class="weakness-badge" style="color:var(--mint-600);">${formatProblemKey(m.key)}</span>
          </div>
          <span style="font-size:0.8rem; font-weight:700; color:var(--mint-600);">Mastered (${m.correct} correct)</span>
        `;
        elements.strengthList.appendChild(item);
      });
    }

    function formatProblemKey(key) {
      if (key.startsWith('frac:')) {
        const problem = recreateProblemFromKey(key, 1);
        if (problem) return problem.type === 'fraction-group'
          ? `${problem.badge}: ${problem.parts.map(formatFraction).join(', ')}` : problem.displayText;
      }
      return key.replace(':', ' ');
    }

    // Times Table Heatmap Matrix
    renderHeatmap(data);

    elements.analyticsModal.classList.add('open');
  }

  function renderLeitnerShelf(data) {
    const boxCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const rec of Object.values(data.problems)) {
      const b = rec.box || 1;
      if (boxCounts[b] !== undefined) boxCounts[b]++;
    }

    elements.leitnerShelf.innerHTML = '';
    const labels = [
      { num: 1, title: 'Box 1', tag: 'Daily Review' },
      { num: 2, title: 'Box 2', tag: 'Every 2-3 Days' },
      { num: 3, title: 'Box 3', tag: 'Weekly' },
      { num: 4, title: 'Box 4', tag: 'Bi-Weekly' },
      { num: 5, title: 'Box 5', tag: 'Mastered' }
    ];

    labels.forEach((b) => {
      const card = document.createElement('div');
      card.className = `leitner-box-card ${leitnerDetailBoxNum === b.num ? 'active-filter' : ''}`;
      card.innerHTML = `
        <div class="leitner-box-title">${b.title}</div>
        <div class="leitner-box-count">${boxCounts[b.num]}</div>
        <div class="leitner-box-tag">${b.tag}</div>
      `;
      card.addEventListener('click', () => {
        if (boxCounts[b.num] === 0) {
          showToast(`No problems currently in ${b.title}!`);
          return;
        }
        leitnerDetailBoxNum = leitnerDetailBoxNum === b.num ? null : b.num;
        renderLeitnerShelf(data);
      });
      elements.leitnerShelf.appendChild(card);
    });

    renderLeitnerBoxDetail(data, labels);
  }

  // Shows the individual problems currently sitting in the selected Leitner box
  function renderLeitnerBoxDetail(data, labels) {
    if (!elements.leitnerBoxDetail) return;

    if (!leitnerDetailBoxNum) {
      elements.leitnerBoxDetail.classList.add('hidden');
      elements.leitnerBoxDetail.innerHTML = '';
      return;
    }

    const boxLabel = labels.find((l) => l.num === leitnerDetailBoxNum) || { title: `Box ${leitnerDetailBoxNum}` };
    const problemsInBox = Object.entries(data.problems)
      .filter(([, rec]) => (rec.box || 1) === leitnerDetailBoxNum)
      .map(([key, rec]) => ({ key, ...rec }))
      .sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));

    elements.leitnerBoxDetail.classList.remove('hidden');
    elements.leitnerBoxDetail.innerHTML = `
      <div class="section-subtitle">
        <span>${boxLabel.title} — ${problemsInBox.length} Problem${problemsInBox.length === 1 ? '' : 's'}</span>
        <button id="close-leitner-detail-btn" class="practice-weak-btn" style="background:none; border:none; text-decoration:underline; font-size:0.75rem; cursor:pointer;">Close</button>
      </div>
      <div id="leitner-box-detail-list" class="weakness-list"></div>
      <button id="practice-box-btn" class="btn-primary" style="width:100%; margin-top:0.65rem; justify-content:center;">Practice this box</button>
    `;

    const listEl = elements.leitnerBoxDetail.querySelector('#leitner-box-detail-list');
    if (problemsInBox.length === 0) {
      listEl.innerHTML = `<div class="leitner-box-detail-empty">No problems in this box.</div>`;
    } else {
      problemsInBox.forEach((p) => {
        const accPct = p.attempts > 0 ? Math.round(((p.attempts - p.wrong) / p.attempts) * 100) : 0;
        const item = document.createElement('div');
        item.className = 'weakness-item';
        item.innerHTML = `
          <div>
            <span class="weakness-badge">${formatProblemKey(p.key)}</span>
            <span style="font-size:0.75rem; color:var(--text-muted); margin-left:8px;">(${p.attempts} tries)</span>
          </div>
          <span class="weakness-rate">${accPct}% acc</span>
        `;
        listEl.appendChild(item);
      });
    }

    elements.leitnerBoxDetail.querySelector('#close-leitner-detail-btn').addEventListener('click', () => {
      leitnerDetailBoxNum = null;
      renderLeitnerShelf(data);
    });

    elements.leitnerBoxDetail.querySelector('#practice-box-btn').addEventListener('click', () => {
      state.activeLeitnerFilter = leitnerDetailBoxNum;
      state.targetDrillWeakSpot = false;
      elements.analyticsModal.classList.remove('open');
      showToast(`Filtering practice to Box ${leitnerDetailBoxNum}`);
      goToPracticeView('practice');
      showNextProblem();
    });
  }


  function renderHeatmap(data) {
    elements.heatmapGrid.innerHTML = '';
    for (let r = 1; r <= 12; r++) {
      for (let c = 1; c <= 12; c++) {
        const cell = document.createElement('div');
        cell.className = 'heatmap-cell';
        cell.textContent = `${r * c}`;
        const key = getProblemKey('*', r, c);
        const stat = data.problems[key];

        if (stat) {
          const acc = (stat.attempts - stat.wrong) / stat.attempts;
          if (stat.attempts >= 2 && acc >= 0.85) {
            cell.classList.add('mastered');
            cell.title = `${r} × ${c} = ${r * c}: Mastered (${Math.round(acc * 100)}% acc)`;
          } else if (acc < 0.6) {
            cell.classList.add('struggling');
            cell.title = `${r} × ${c} = ${r * c}: Struggling (${Math.round(acc * 100)}% acc)`;
          } else {
            cell.classList.add('learning');
            cell.title = `${r} × ${c} = ${r * c}: In progress (${Math.round(acc * 100)}% acc)`;
          }
        } else {
          cell.title = `${r} × ${c} = ${r * c}: Not attempted`;
        }

        cell.addEventListener('click', () => {
          elements.analyticsModal.classList.remove('open');
          state.currentProblem = {
            type: 'basic',
            num1: r,
            num2: c,
            op: '*',
            opSymbol: '×',
            displayText: `${r} × ${c} = ?`,
            answer: r * c,
            badge: 'Matrix Focus',
            key,
            box: (stat && stat.box) || 1
          };
          state.currentProblem.tip = generateMentalMathTip(state.currentProblem);
          elements.problemText.innerHTML = `${r} × ${c} = <span class="math-placeholder" id="placeholder-val">?</span>`;
          elements.cardBadge.textContent = 'Matrix Practice';
          elements.leitnerBadge.textContent = `Box ${state.currentProblem.box}`;
          elements.solutionAnswer.textContent = r * c;
          elements.solutionTip.innerHTML = `<strong>Mental Tip:</strong> ${state.currentProblem.tip}`;
          elements.cardFeedback.textContent = '';
          elements.answerInput.value = '';
          elements.answerInput.focus();
          state.problemStartTime = Date.now();
        });

        elements.heatmapGrid.appendChild(cell);
      }
    }
  }

  // --- Theme & Sound Toggles ---
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    elements.themeIcon.textContent = theme === 'dark' ? 'Dark' : 'Light';
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    const settings = loadSettings();
    settings.theme = next;
    saveSettings(settings);
  }

  function toggleSound() {
    sound.enabled = !sound.enabled;
    elements.soundIcon.textContent = sound.enabled ? 'On' : 'Off';
    showToast(sound.enabled ? 'Sound enabled' : 'Sound muted');
  }

  // --- PWA Installation (#4) ---
  let deferredPrompt = null;
  function setupPWA() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('SW registration failed:', err);
      });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (elements.installBtn) {
        elements.installBtn.style.display = 'flex';
      }
    });

    if (elements.installBtn) {
      elements.installBtn.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          showToast('Thank you for installing Mintal Math!');
          elements.installBtn.style.display = 'none';
        }
        deferredPrompt = null;
      });
    }
  }

  // --- Setup Event Listeners ---
  function setupEvents() {
    elements.answerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (state.cardFlipped) showNextProblem();
      else checkAnswer();
    });

    elements.submitBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (state.cardFlipped) showNextProblem();
      else checkAnswer();
    });

    elements.comparisonChoices.querySelectorAll('.comparison-btn').forEach((button) => {
      button.addEventListener('click', () => checkAnswer(button.dataset.comparison));
    });

    elements.fractionMode.addEventListener('change', () => {
      state.fractionMode = elements.fractionMode.value;
    });
    elements.fractionDifficultyOptions.forEach((option) => {
      option.addEventListener('change', () => {
        if (!option.checked) return;
        state.fractionDifficulty = option.value;
        const settings = loadSettings();
        settings.fractionDifficulty = state.fractionDifficulty;
        saveSettings(settings);
      });
    });
    elements.fractionGroupButtons.addEventListener('click', (event) => {
      selectFractionGroupButton(event.target.closest('button[data-index]'));
    });
    elements.fractionOrderReset.addEventListener('click', resetFractionOrder);

    elements.flipBtn.addEventListener('click', () => flipCard());
    elements.flashcard.addEventListener('click', (e) => {
      if (e.target.tagName !== 'BUTTON') flipCard();
    });
    elements.skipBtn.addEventListener('click', () => showNextProblem());
    elements.startSessionBtn.addEventListener('click', openSessionSetupDialog);
    elements.confirmSessionBtn.addEventListener('click', () => {
      closeSessionSetupDialog();
      startCurrentSession();
    });
    elements.closeSessionDialogBtn.addEventListener('click', closeSessionSetupDialog);
    elements.cancelSessionDialogBtn.addEventListener('click', closeSessionSetupDialog);
    elements.sessionSetupDialog.addEventListener('click', (event) => {
      if (event.target === elements.sessionSetupDialog) {
        closeSessionSetupDialog();
      }
    });
    elements.startDailyBtn.addEventListener('click', () => {
      state.mode = 'daily';
      startDailyMint();
    });
    elements.exitPracticeBtn.addEventListener('click', goToSetupView);

    elements.themeBtn.addEventListener('click', toggleTheme);
    elements.soundBtn.addEventListener('click', toggleSound);
    elements.analyticsBtn.addEventListener('click', openAnalyticsModal);
    if (elements.headerSettings) {
      elements.headerSettings.addEventListener('click', (event) => {
        if (event.target.closest('.settings-menu-item')) {
          elements.headerSettings.open = false;
        }
      });
    }
    elements.viewWeakspotsBtn.addEventListener('click', openAnalyticsModal);
    elements.leavesBadge.addEventListener('click', openAnalyticsModal);

    elements.closeModalBtn.addEventListener('click', () => elements.analyticsModal.classList.remove('open'));
    elements.closeModalBottomBtn.addEventListener('click', () => elements.analyticsModal.classList.remove('open'));

    elements.drillWeakspotsBtn.addEventListener('click', () => {
      elements.analyticsModal.classList.remove('open');
      state.targetDrillWeakSpot = true;
      showToast('Weak spots practice started');
      showNextProblem();
    });

    elements.resetStatsBtn.addEventListener('click', () => {
      if (confirm('Are you sure you want to clear your local history and start fresh?')) {
        localStorage.removeItem(STORAGE_KEY);
        state.session = {
          streak: 0,
          bestStreak: 0,
          totalAttempted: 0,
          totalCorrect: 0,
          latencies: []
        };
        updateStatusBar();
        updateXPDisplay();
        openAnalyticsModal();
        showToast('Storage reset successfully');
      }
    });

    // Mode Selector — stages a session mode; confirmation starts the session
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectSessionMode(btn.dataset.mode);
      });
    });

    // Operation Pills (All: Arithmetic + Specialist)
    document.querySelectorAll('.op-pill').forEach((pill) => {
      pill.addEventListener('click', () => {
        const op = pill.dataset.op;
        if (state.selectedOps.includes(op)) {
          if (state.selectedOps.length > 1) {
            state.selectedOps = state.selectedOps.filter((o) => o !== op);
            pill.classList.remove('active');
          } else {
            showToast('Keep at least one operation active');
          }
        } else {
          state.selectedOps.push(op);
          pill.classList.add('active');
        }
        state.targetDrillWeakSpot = false;
        state.activeLeitnerFilter = null;
        showNextProblem();
      });
    });

    // Difficulty Tabs
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const diff = btn.dataset.diff;
        state.difficulty = diff;

        if (diff === 'custom') elements.customRangeBox.classList.add('open');
        else elements.customRangeBox.classList.remove('open');

        state.targetDrillWeakSpot = false;
        state.activeLeitnerFilter = null;
        showNextProblem();
      });
    });

    // Custom Sliders
    elements.customMinSlider.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      state.customMin = val;
      elements.customMinVal.textContent = val;
      if (state.difficulty === 'custom') showNextProblem();
    });

    elements.customMaxSlider.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10);
      state.customMax = val;
      elements.customMaxVal.textContent = val;
      if (state.difficulty === 'custom') showNextProblem();
    });

    // Adaptive Learning Switch
    elements.adaptiveToggle.addEventListener('change', (e) => {
      state.adaptiveEnabled = e.target.checked;
      showToast(state.adaptiveEnabled ? 'Adaptive learning enabled' : 'Adaptive learning paused');
      showNextProblem();
    });

    // Numpad Toggle & Clicks
    elements.numpadToggle.addEventListener('click', () => {
      const isVisible = getComputedStyle(elements.numpad).display === 'grid';
      elements.numpad.style.display = isVisible ? 'none' : 'grid';
      updateNumpadToggleLabel(!isVisible);
    });
    updateNumpadToggleLabel();
    window.addEventListener('resize', () => updateNumpadToggleLabel());

    elements.numpad.querySelectorAll('.numpad-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.key;
        if (key === 'clear') {
          elements.answerInput.value = '';
        } else if (key === 'backspace') {
          elements.answerInput.value = elements.answerInput.value.slice(0, -1);
        } else if (key === 'sign') {
          elements.answerInput.value = elements.answerInput.value.startsWith('-')
            ? elements.answerInput.value.slice(1)
            : `-${elements.answerInput.value}`;
        } else {
          elements.answerInput.value += key;
        }
        elements.answerInput.focus();
      });
    });

    // Pause Timer Listeners
    if (elements.practicePauseBtn) elements.practicePauseBtn.addEventListener('click', togglePause);
    if (elements.speedrunPauseBtn) elements.speedrunPauseBtn.addEventListener('click', togglePause);
    if (elements.resumeBtn) elements.resumeBtn.addEventListener('click', togglePause);

    // Keyboard Shortcuts
    document.addEventListener('keydown', (e) => {
      if (elements.analyticsModal.classList.contains('open')) {
        if (e.key === 'Escape') elements.analyticsModal.classList.remove('open');
        return;
      }
      if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        togglePause();
        return;
      }
      if (e.key === ' ' && document.activeElement !== elements.answerInput && !e.target.closest('button, select, summary, input, textarea, a')) {
        e.preventDefault();
        flipCard();
      } else if (e.key === 'Escape') {
        elements.answerInput.value = '';
      }
    });
  }

  function updateNumpadToggleLabel(isVisible = getComputedStyle(elements.numpad).display === 'grid') {
    elements.numpadToggle.textContent = isVisible ? 'Hide keypad' : 'Show keypad';
    elements.numpadToggle.setAttribute('aria-expanded', String(isVisible));
  }

  // --- Initialization ---
  function init() {
    const settings = loadSettings();
    const fractionDifficulties = ['easy', 'medium', 'hard'];
    state.fractionDifficulty = fractionDifficulties.includes(settings.fractionDifficulty)
      ? settings.fractionDifficulty : 'medium';
    elements.fractionDifficultyOptions.forEach((option) => {
      option.checked = option.value === state.fractionDifficulty;
    });
    applyTheme(settings.theme || 'light');
    setupPWA();
    setupEvents();
    updateStatusBar();
    updateXPDisplay();
    updateStartSessionBtnLabel();
    showNextProblem();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
