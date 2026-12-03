const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const context = {};
vm.runInNewContext(source.slice(source.indexOf('  // --- Time Practice'), source.indexOf('  // --- Main Problem Generator')), context);

function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

test('clock and duration input validates values and noon/midnight', () => {
  const { parseTimeAnswer: parse, formatClock } = context;
  assert.equal(parse('12', '00', 'AM', false), 0);
  assert.equal(parse('12', '0', 'PM', false), 720);
  assert.equal(parse(' 1 ', '05', 'PM', false), 785);
  assert.equal(parse('0', '5', 'AM', true), 5);
  assert.equal(parse('23', '59', '', true), 1439);
  for (const [h, m, period, duration] of [
    ['0', '00', 'AM', false], ['13', '00', 'PM', false], ['12', '60', 'AM', false],
    ['24', '00', '', true], ['1', '', 'AM', false], ['1', '1.5', 'AM', false],
    ['-1', '00', '', true], ['1', '05', '', false]
  ]) assert.equal(parse(h, m, period, duration), null);
  assert.equal(formatClock(0), '12:00 AM');
  assert.equal(formatClock(720), '12:00 PM');
  assert.equal(formatClock(1435), '11:55 PM');
});

test('all modes and difficulties generate valid varied five-minute problems', () => {
  const rng = random(17);
  const missing = new Set(), boundaries = new Set(), skills = new Set();
  for (const mode of ['elapsed', 'add', 'subtract', 'missing']) {
    for (const difficulty of ['simple', 'moderate', 'challenging']) {
      let previous = null;
      for (let i = 0; i < 500; i++) {
        const p = context.generateTimeProblem(mode, difficulty, false, null, previous, rng);
        assert.equal(p.mode, mode);
        assert.equal(p.difficulty, difficulty);
        assert.notEqual(p.key, previous);
        previous = p.key;
        assert.equal(p.start % 5, 0);
        assert.equal(p.end % 5, 0);
        assert.equal(p.duration % 5, 0);
        assert.ok(p.duration > 0 && p.duration < 1440);
        assert.equal(p.end, (p.start + p.duration) % 1440);
        assert.equal(p.answer, p.missing === 'start' ? p.start : p.missing === 'end' ? p.end : p.duration);
        if (mode === 'elapsed') assert.equal(p.missing, 'duration');
        if (mode === 'add') assert.equal(p.missing, 'end');
        if (mode === 'subtract') assert.equal(p.missing, 'start');
        if (mode === 'missing') missing.add(p.missing);
        if (difficulty === 'simple') {
          assert.equal(p.start % 60, 0);
          assert.equal(p.duration % 60, 0);
        }
        if (p.start < 720 && p.start + p.duration >= 720) boundaries.add('noon');
        if (p.start + p.duration >= 1440) boundaries.add('midnight');
        p.skills.forEach((skill) => skills.add(skill));
      }
    }
  }
  assert.deepEqual([...missing].sort(), ['duration', 'end', 'start']);
  assert.deepEqual([...boundaries].sort(), ['midnight', 'noon']);
  assert.deepEqual([...skills].sort(), ['borrowing', 'boundary', 'carrying']);
});

test('adaptive practice stays in mode, adjusts difficulty and targets weak skills', () => {
  const { chooseTimeDifficulty, generateTimeProblem, recordTimePerformance } = context;
  const data = {};
  const p = { mode: 'add', skills: ['boundary'] };
  for (let i = 0; i < 5; i++) recordTimePerformance(data, p, false);
  assert.equal(data.timeModes.add.attempts, 5);
  assert.equal(data.timeModes.add.skills.boundary.wrong, 5);
  assert.equal(chooseTimeDifficulty('moderate', true, data.timeModes.add), 'simple');
  assert.equal(chooseTimeDifficulty('moderate', false, data.timeModes.add), 'moderate');
  for (let i = 0; i < 10; i++) recordTimePerformance(data, p, true);
  assert.equal(data.timeModes.add.recent.length, 10);
  assert.equal(chooseTimeDifficulty('moderate', true, data.timeModes.add), 'challenging');
  const weak = { recent: [true, true, true, true, true], skills: { boundary: { wrong: 5, correct: 0 } } };
  const rng = random(123);
  let transitions = 0;
  for (let i = 0; i < 200; i++) {
    const problem = generateTimeProblem('subtract', 'moderate', true, weak, null, rng);
    assert.equal(problem.mode, 'subtract');
    assert.equal(problem.difficulty, 'challenging');
    if (problem.skills.includes('boundary')) transitions++;
  }
  assert.ok(transitions > 130);
});

test('skill attribution follows the calculation being performed', () => {
  const { timeSkills } = context;
  assert.deepEqual(Array.from(timeSkills(10 * 60 + 50, 30, 'end')), ['carrying']);
  assert.deepEqual(Array.from(timeSkills(10 * 60 + 50, 30, 'start')), ['borrowing']);
  assert.deepEqual(Array.from(timeSkills(10 * 60 + 50, 30, 'duration')), ['borrowing']);
  assert.ok(timeSkills(23 * 60 + 55, 10, 'end').includes('boundary'));
  assert.ok(timeSkills(11 * 60 + 55, 10, 'end').includes('boundary'));
});

test('time answers score once, format feedback, and continue practice', () => {
  const callbacks = [], attempts = [];
  let next = 0, flips = 0;
  const elements = {
    timeHour: { value: '12', focus() {} }, timeMinute: { value: '00' }, timePeriod: { value: 'PM' },
    skipBtn: { querySelector: () => ({}) }, cardFeedback: {}, practiceView: { style: { display: 'flex' } }
  };
  const state = {
    isPaused: false, answerPending: false, mode: 'time', problemStartTime: 1000,
    currentProblem: { type: 'time', missing: 'end', answer: 720, key: 'time:add' },
    session: { totalAttempted: 0, totalCorrect: 0, streak: 0, bestStreak: 0, latencies: [] }
  };
  const scoring = {
    ...context, elements, state, Date: { now: () => 2000 }, document: { getElementById: () => null },
    recordProblemAttempt: (...args) => attempts.push(args), sound: { playCorrect() {}, playWrong() {} },
    awardLeaves() {}, updateStatusBar() {}, setTimeout: (callback) => callbacks.push(callback),
    showNextProblem: () => next++, flipCard: () => flips++, showToast() {}
  };
  vm.runInNewContext(source.slice(source.indexOf('  function checkAnswer('), source.indexOf('  function recordProblemAttempt(')), scoring);
  scoring.checkAnswer();
  scoring.checkAnswer();
  assert.equal(attempts.length, 1);
  assert.equal(attempts[0][1], true);
  callbacks.shift()();
  assert.equal(next, 1);
  state.answerPending = false;
  elements.timePeriod.value = 'AM';
  scoring.checkAnswer();
  assert.equal(attempts[1][1], false);
  assert.match(elements.cardFeedback.textContent, /12:00 PM/);
  callbacks.shift()();
  assert.equal(flips, 1);
});
