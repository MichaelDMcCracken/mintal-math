const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');

function loadFunctions(startMarker, endMarker, context) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start);
  vm.runInNewContext(source.slice(start, end), context);
}

test('fraction comparisons cover all signs, equivalent fractions and mixed numbers', () => {
  const context = { getProblemLeitnerBox: () => 1 };
  loadFunctions('  function recreateProblemFromKey(', '  // --- Main Problem Generator', context);
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const signs = new Set();
  let mixed = false, improper = false, mixedEqualImproper = false, whole = false, wholeEquivalent = false;
  for (let i = 0; i < 500; i++) {
    const problem = context.generateFractionComparison(rng);
    const { left, right, answer } = problem;
    for (const part of [left, right]) {
      assert.ok(context.validFractionPart(part));
      whole ||= part.denominator === 1;
      if (part.whole > 0 && part.denominator !== 1) assert.ok(part.numerator < part.denominator);
      mixed ||= part.whole > 0 && part.denominator !== 1;
      improper ||= part.numerator > part.denominator;
    }
    const a = (left.whole * left.denominator + left.numerator) * right.denominator;
    const b = (right.whole * right.denominator + right.numerator) * left.denominator;
    assert.equal(answer, a < b ? '<' : a > b ? '>' : '=');
    mixedEqualImproper ||= answer === '=' &&
      ((left.whole > 0 && left.numerator > 0 && right.numerator > right.denominator) ||
       (right.whole > 0 && right.numerator > 0 && left.numerator > left.denominator));
    wholeEquivalent ||= answer === '=' && (left.denominator === 1 || right.denominator === 1);
    assert.equal(context.recreateProblemFromKey(problem.key, 3).answer, answer);
    assert.equal(context.recreateProblemFromKey(problem.key, 3).box, 3);
    signs.add(answer);
  }
  assert.deepEqual([...signs].sort(), ['<', '=', '>']);
  assert.ok(mixed);
  assert.ok(improper);
  assert.ok(mixedEqualImproper);
  assert.ok(whole);
  assert.ok(wholeEquivalent);
  assert.equal(context.recreateProblemFromKey('frac:0-3-2|1-1-2', 1).answer, '=');
  assert.equal(context.recreateProblemFromKey('frac:0-13-19|0-1-2', 1), null);
  assert.equal(context.recreateProblemFromKey('frac:1-3-2|0-1-2', 1), null);
});

test('comparison answers score once and only advance the current problem', () => {
  const buttons = [{ disabled: false }, { disabled: false }, { disabled: false }];
  const skipLabel = { textContent: '' };
  const placeholder = { textContent: '', style: {} };
  const feedback = {};
  const elements = {
    answerInput: { focus() {} },
    comparisonChoices: { querySelectorAll: () => buttons },
    fractionVisual: {},
    skipBtn: { querySelector: () => skipLabel, focus() {} },
    practiceView: { style: { display: 'flex' } },
    cardFeedback: feedback
  };
  const state = {
    isPaused: false, answerPending: false, problemStartTime: 1000, mode: 'fractions',
    currentProblem: { type: 'fraction-comparison', answer: '=', key: 'fraction' },
    session: { totalAttempted: 0, totalCorrect: 0, streak: 0, bestStreak: 0, latencies: [] }
  };
  const attempts = [], callbacks = [];
  let next = 0, flipped = 0;
  const context = {
    elements, state, Date: { now: () => 2000 },
    document: { getElementById: () => placeholder },
    recordProblemAttempt: (...args) => attempts.push(args),
    sound: { playCorrect() {}, playWrong() {} },
    awardLeaves() {}, updateStatusBar() {},
    setTimeout: (callback) => callbacks.push(callback),
    showNextProblem: () => next++,
    flipCard: () => flipped++
  };
  loadFunctions('  function checkAnswer(', '  function recordProblemAttempt(', context);
  context.checkAnswer('=');
  context.checkAnswer('=');
  assert.equal(attempts.length, 1);
  assert.equal(attempts[0][1], true);
  assert.equal(attempts[0][2], 1000);
  assert.ok(buttons.every((button) => button.disabled));
  assert.equal(feedback.textContent, 'Correct!');
  callbacks.shift()();
  assert.equal(next, 1);

  state.answerPending = false;
  state.currentProblem = { type: 'fraction-comparison', answer: '>', key: 'another' };
  context.checkAnswer('<');
  assert.equal(attempts[1][1], false);
  assert.match(feedback.textContent, /Answer is >/);
  callbacks.shift()();
  assert.equal(flipped, 1);

  state.answerPending = false;
  context.checkAnswer('>');
  state.currentProblem = { type: 'fraction-comparison', answer: '<', key: 'next' };
  callbacks.shift()();
  assert.equal(next, 1);
});

test('comparison mode renders mixed fractions and restores arithmetic controls', () => {
  const buttons = [{ dataset: { mode: 'practice' } }, { dataset: { mode: 'fractions' } }];
  for (const button of buttons) {
    button.classList = { toggle(name, selected) { button.selected = selected; } };
    button.setAttribute = (name, value) => { button[name] = value; };
  }
  const elements = {
    arithmeticOptions: { hidden: false },
    fractionOptions: { hidden: true },
    fractionVisual: {},
    fractionBars: {},
    fractionGroupChoices: {},
    fractionGroupPrompt: {},
    fractionGroupButtons: {},
    fractionOrderStatus: {},
    fractionOrderReset: { disabled: true },
    confirmSessionBtn: { textContent: '' },
    flashcard: { classList: { remove() {} } },
    cardFront: { setAttribute() {} }, cardBack: { setAttribute() {} },
    cardFeedback: {},
    actionSection: { classList: { toggle(name, value) { this[name] = value; } } },
    comparisonChoices: { hidden: true, querySelectorAll: () => [{ disabled: true }] },
    skipBtn: { querySelector: () => ({}) },
    problemText: { classList: { toggle(name, value) { this[name] = value; } } },
    cardBadge: {}, leitnerBadge: {}, solutionAnswer: {}, solutionTip: {},
    answerInput: { value: '', focus() {} },
    practiceView: { style: { display: 'none' } }
  };
  const state = { mode: 'practice', isPaused: false };
  let problem = {
    type: 'fraction-comparison', left: { whole: 1, numerator: 1, denominator: 2 },
    right: { whole: 0, numerator: 3, denominator: 4 },
    answer: '>', displayText: '1 1/2 ? 3/4', badge: 'Compare fractions', box: 1, tip: 'Compare.'
  };
  const context = {
    state, elements, Date,
    formatFraction: (part) => part.denominator === 1 ? String(part.whole) : `${part.whole ? `${part.whole} ` : ''}${part.numerator}/${part.denominator}`,
    document: { querySelectorAll: () => buttons },
    generateProblem: () => problem
  };
  loadFunctions('  function selectSessionMode(', '  function openSessionSetupDialog()', context);
  context.updateStartSessionBtnLabel = () => {};
  context.selectSessionMode('fractions');
  assert.equal(elements.arithmeticOptions.hidden, true);
  assert.equal(buttons[1]['aria-selected'], 'true');
  loadFunctions('  function renderFraction(', '  // --- Answer Checking', context);
  context.showNextProblem();
  assert.equal(elements.actionSection.classList['comparison-mode'], true);
  assert.equal(elements.problemText.classList['fraction-comparison'], true);
  assert.match(elements.problemText.innerHTML, /1 and 1 over 2/);
  assert.match(elements.problemText.innerHTML, /3 over 4/);
  assert.equal(elements.solutionAnswer.textContent, '1 1/2 > 3/4');
  problem = {
    type: 'fraction-group', mode: 'order',
    parts: [{ whole: 0, numerator: 1, denominator: 2 }, { whole: 1, numerator: 0, denominator: 1 }, { whole: 0, numerator: 3, denominator: 2 }],
    orderedText: '1/2 < 1 < 3/2', badge: 'Order fractions', box: 1, tip: 'Compare.'
  };
  context.showNextProblem();
  assert.equal(elements.fractionGroupChoices.hidden, false);
  assert.equal(elements.comparisonChoices.hidden, true);
  assert.equal(elements.fractionOrderReset.disabled, false);
  assert.equal(elements.fractionOrderReset.hidden, false);
  assert.match(elements.fractionGroupButtons.innerHTML, /data-index="2"/);
  problem.mode = 'least';
  context.showNextProblem();
  assert.equal(elements.fractionOrderReset.hidden, true);
  assert.match(elements.fractionGroupPrompt.textContent, /least/);
  context.selectSessionMode('practice');
  assert.equal(elements.arithmeticOptions.hidden, false);
  assert.equal(buttons[0]['aria-selected'], 'true');
  problem = { type: 'basic', displayText: '1 + 1 = ?', answer: 2, badge: 'Addition', box: 1, tip: 'Add.' };
  context.showNextProblem();
  assert.equal(elements.problemText.classList['fraction-comparison'], false);
});

test('group exercises have distinct values, exact answers and reproducible review keys', () => {
  const context = { getProblemLeitnerBox: () => 1 };
  loadFunctions('  function recreateProblemFromKey(', '  // --- Main Problem Generator', context);
  let seed = 99;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const sizes = new Set();
  for (const mode of ['order', 'least', 'greatest']) {
    for (let i = 0; i < 250; i++) {
      const problem = context.generateFractionGroup(mode, rng);
      sizes.add(problem.parts.length);
      const sorted = problem.parts.map((_, index) => index)
        .sort((a, b) => context.compareFractionParts(problem.parts[a], problem.parts[b]));
      assert.ok(sorted.every((index, j) => j === 0 || context.compareFractionParts(problem.parts[sorted[j - 1]], problem.parts[index]) < 0));
      assert.equal(problem.answer, mode === 'order' ? sorted.join(',') : String(mode === 'least' ? sorted[0] : sorted.at(-1)));
      const restored = context.recreateProblemFromKey(problem.key, 4);
      assert.equal(restored.answer, problem.answer);
      assert.equal(restored.box, 4);
    }
  }
  assert.deepEqual([...sizes].sort(), [3, 4]);
  assert.equal(context.recreateProblemFromKey('frac:order:0-1-2|0-2-4|0-3-4', 1), null);
  assert.equal(context.recreateProblemFromKey('frac:least:0-1-0|0-1-2|0-3-4', 1), null);
  assert.equal(context.createFractionComparison(
    { whole: 2, numerator: 0, denominator: 1 }, { whole: 0, numerator: 8, denominator: 4 }
  ).answer, '=');
});

test('fraction difficulty limits denominators across comparison and group exercises', () => {
  const context = { getProblemLeitnerBox: () => 1 };
  loadFunctions('  function recreateProblemFromKey(', '  // --- Main Problem Generator', context);
  let seed = 123;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };

  for (const difficulty of ['easy', 'medium', 'hard']) {
    const maxDenominator = difficulty === 'easy' ? 4 : difficulty === 'medium' ? 8 : 12;
    let observedMaxDenominator = 1;
    for (let i = 0; i < 100; i++) {
      const comparison = context.generateFractionComparison(rng, difficulty);
      const group = context.generateFractionGroup('order', rng, difficulty);
      for (const part of [comparison.left, comparison.right, ...group.parts]) {
        assert.ok(part.denominator <= maxDenominator, `${difficulty} generated denominator ${part.denominator}`);
        observedMaxDenominator = Math.max(observedMaxDenominator, part.denominator);
      }
    }
    if (difficulty === 'hard') assert.equal(observedMaxDenominator, 12);
  }
});

test('group submissions use the shared scoring flow and show visual feedback on mistakes', () => {
  const buttons = [{ disabled: false }, { disabled: false }, { disabled: false }];
  const attempts = [], callbacks = [];
  const elements = {
    answerInput: { focus() {} }, fractionGroupChoices: { querySelectorAll: () => buttons },
    fractionVisual: {}, skipBtn: { querySelector: () => ({}), focus() {} },
    practiceView: { style: { display: 'flex' } }, cardFeedback: {}
  };
  const state = {
    isPaused: false, answerPending: false, problemStartTime: 1000, mode: 'fractions',
    currentProblem: { type: 'fraction-group', answer: '1,0,2', key: 'group' },
    session: { totalAttempted: 0, totalCorrect: 0, streak: 0, bestStreak: 0, latencies: [] }
  };
  let flips = 0, next = 0;
  const context = {
    elements, state, Date: { now: () => 2000 }, document: { getElementById: () => null },
    recordProblemAttempt: (...args) => attempts.push(args),
    sound: { playCorrect() {}, playWrong() {} }, awardLeaves() {}, updateStatusBar() {},
    setTimeout: (callback) => callbacks.push(callback), flipCard: () => flips++, showNextProblem: () => next++
  };
  loadFunctions('  function checkAnswer(', '  function recordProblemAttempt(', context);
  context.checkAnswer('0,1,2');
  context.checkAnswer('1,0,2');
  assert.equal(attempts.length, 1);
  assert.equal(attempts[0][1], false);
  assert.equal(elements.fractionVisual.open, true);
  assert.ok(buttons.every((button) => button.disabled));
  callbacks.shift()();
  assert.equal(flips, 1);
  state.answerPending = false;
  state.currentProblem = { type: 'fraction-group', answer: '2', key: 'greatest' };
  context.checkAnswer('2');
  assert.equal(attempts[1][1], true);
  callbacks.shift()();
  assert.equal(next, 1);
});

test('ordering and greatest/least controls submit selections and allow resetting', () => {
  const buttons = [0, 1, 2].map((index) => ({ dataset: { index: String(index) }, disabled: false, focus() {} }));
  const answers = [];
  const state = {
    isPaused: false, answerPending: false, cardFlipped: false, fractionOrder: [],
    currentProblem: { mode: 'order', parts: ['1/2', '1/3', '3/4'] }
  };
  const elements = {
    fractionOrderStatus: {},
    fractionGroupButtons: {
      querySelector: (selector) => selector.includes(':not') ? buttons.find((button) => !button.disabled) : buttons[0],
      querySelectorAll: () => buttons
    }
  };
  const context = { state, elements, formatFraction: (part) => part, checkAnswer: (answer) => answers.push(answer) };
  loadFunctions('  function selectFractionGroupButton(', '  // --- Ghost Race', context);
  context.selectFractionGroupButton(buttons[1]);
  assert.equal(buttons[1].disabled, true);
  assert.match(elements.fractionOrderStatus.textContent, /1\/3/);
  context.resetFractionOrder();
  assert.ok(buttons.every((button) => !button.disabled));
  for (const index of [1, 0, 2]) context.selectFractionGroupButton(buttons[index]);
  assert.deepEqual(answers, ['1,0,2']);
  state.currentProblem.mode = 'greatest';
  context.selectFractionGroupButton(buttons[2]);
  state.currentProblem.mode = 'least';
  context.selectFractionGroupButton(buttons[1]);
  assert.deepEqual(answers, ['1,0,2', '2', '1']);
  state.isPaused = true;
  context.selectFractionGroupButton(buttons[0]);
  assert.equal(answers.length, 3);
});
