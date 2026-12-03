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
  let mixed = false, improper = false, mixedEqualImproper = false;
  for (let i = 0; i < 500; i++) {
    const problem = context.generateFractionComparison(rng);
    const { left, right, answer } = problem;
    for (const part of [left, right]) {
      assert.ok([2, 3, 4, 5, 6, 8].includes(part.denominator));
      assert.ok(part.numerator > 0 && part.numerator < 2 * part.denominator);
      assert.notEqual(part.numerator, part.denominator);
      assert.ok(part.whole >= 0 && part.whole <= 2);
      if (part.whole > 0) assert.ok(part.numerator < part.denominator);
      mixed ||= part.whole > 0;
      improper ||= part.numerator > part.denominator;
    }
    const a = (left.whole * left.denominator + left.numerator) * right.denominator;
    const b = (right.whole * right.denominator + right.numerator) * left.denominator;
    assert.equal(answer, a < b ? '<' : a > b ? '>' : '=');
    mixedEqualImproper ||= answer === '=' &&
      ((left.whole > 0 && right.numerator > right.denominator) ||
       (right.whole > 0 && left.numerator > left.denominator));
    assert.equal(context.recreateProblemFromKey(problem.key, 3).answer, answer);
    assert.equal(context.recreateProblemFromKey(problem.key, 3).box, 3);
    signs.add(answer);
  }
  assert.deepEqual([...signs].sort(), ['<', '=', '>']);
  assert.ok(mixed);
  assert.ok(improper);
  assert.ok(mixedEqualImproper);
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
    skipBtn: { querySelector: () => skipLabel },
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
    confirmSessionBtn: { textContent: '' },
    flashcard: { classList: { remove() {} } },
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
    document: { querySelectorAll: () => buttons },
    generateProblem: () => problem
  };
  loadFunctions('  function selectSessionMode(', '  function openSessionSetupDialog()', context);
  context.updateStartSessionBtnLabel = () => {};
  context.selectSessionMode('fractions');
  assert.equal(elements.arithmeticOptions.hidden, true);
  assert.equal(buttons[1]['aria-selected'], 'true');
  loadFunctions('  function showNextProblem()', '  // --- Answer Checking', context);
  context.showNextProblem();
  assert.equal(elements.actionSection.classList['comparison-mode'], true);
  assert.equal(elements.problemText.classList['fraction-comparison'], true);
  assert.match(elements.problemText.innerHTML, /1 and 1 over 2/);
  assert.match(elements.problemText.innerHTML, /3 over 4/);
  assert.equal(elements.solutionAnswer.textContent, '1 1/2 > 3/4');
  context.selectSessionMode('practice');
  assert.equal(elements.arithmeticOptions.hidden, false);
  assert.equal(buttons[0]['aria-selected'], 'true');
  problem = { type: 'basic', displayText: '1 + 1 = ?', answer: 2, badge: 'Addition', box: 1, tip: 'Add.' };
  context.showNextProblem();
  assert.equal(elements.problemText.classList['fraction-comparison'], false);
});
