const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('chi-square-calculator/index.html', 'utf8');
const start = html.indexOf('function chiSquarePValue(x, df) {');
const end = html.indexOf('\n        function calcChi()', start);
const formatStart = html.indexOf('function formatChiSquarePValue(p) {');
const formatEnd = html.indexOf('\n        function calcChi()', formatStart);
const fisherStart = html.indexOf('function logFactorial(n) {');
const fisherEnd = html.indexOf('\n        function formatChiSquarePValue', fisherStart);
assert.ok(start >= 0 && end > start, 'chi-square p-value function should exist in the calculator page');
assert.ok(formatStart >= 0 && formatEnd > formatStart, 'chi-square p-value formatter should exist in the calculator page');
assert.ok(fisherStart >= 0 && fisherEnd > fisherStart, 'Fisher exact function should exist in the calculator page');

const source = html.slice(start, formatStart) + html.slice(formatStart, formatEnd);
const sandbox = {};
vm.runInNewContext(`${source}\nglobalThis.chiSquarePValue = chiSquarePValue;\nglobalThis.formatChiSquarePValue = formatChiSquarePValue;`, sandbox);
const chiSquarePValue = sandbox.chiSquarePValue;
const formatChiSquarePValue = sandbox.formatChiSquarePValue;
const riskMeasureStart = html.indexOf('function calculateRiskMeasures(a, b, c, d) {');
const riskMeasureEnd = html.indexOf('\n        function formatRiskMeasure', riskMeasureStart);
assert.ok(riskMeasureStart >= 0 && riskMeasureEnd > riskMeasureStart, 'risk measure function should exist in the calculator page');
const riskSandbox = {};
vm.runInNewContext(`${html.slice(riskMeasureStart, riskMeasureEnd)}\nglobalThis.calculateRiskMeasures = calculateRiskMeasures;`, riskSandbox);
const calculateRiskMeasures = riskSandbox.calculateRiskMeasures;

const fisherSandbox = {};
vm.runInNewContext(`${html.slice(fisherStart, fisherEnd)}\nglobalThis.fisherExactTwoSided = fisherExactTwoSided;`, fisherSandbox);
const fisherExactTwoSided = fisherSandbox.fisherExactTwoSided;

test('2x2 risk measures and Wald intervals match reference calculations', () => {
  const result = calculateRiskMeasures(10, 20, 5, 25);
  assert.equal(result.oddsRatio, 2.5);
  assert.ok(Math.abs(result.oddsRatioCI.lower - Math.exp(Math.log(2.5) - 1.959963984540054 * Math.sqrt(0.39))) < 1e-12);
  assert.ok(Math.abs(result.oddsRatioCI.upper - Math.exp(Math.log(2.5) + 1.959963984540054 * Math.sqrt(0.39))) < 1e-12);
  assert.equal(result.riskRatio, 2);
  assert.ok(Math.abs(result.riskDifference - 1 / 6) < 1e-12);
  assert.ok(result.riskRatioCI.lower < 2 && result.riskRatioCI.upper > 2);
  assert.ok(result.riskDifferenceCI.lower < result.riskDifference && result.riskDifferenceCI.upper > result.riskDifference);
});

test('2x2 effect measures display boundary estimates and suppress zero-cell Wald intervals', () => {
  const result = calculateRiskMeasures(0, 10, 5, 5);
  assert.equal(result.oddsRatio, 0);
  assert.equal(result.riskRatio, 0);
  assert.ok(Number.isNaN(result.oddsRatioCI.lower));
  assert.equal(calculateRiskMeasures(10, 0, 0, 10).oddsRatio, Infinity);
  assert.equal(calculateRiskMeasures(0, 0, 1, 1), null);
});

test('Fisher two-sided exact test matches probability-ordering reference tables', () => {
  assert.ok(Math.abs(fisherExactTwoSided(1, 9, 11, 3) - 0.0027594561852200836) < 1e-12);
  assert.ok(Math.abs(fisherExactTwoSided(10, 10, 10, 10) - 1) < 1e-12);
  assert.ok(Math.abs(fisherExactTwoSided(0, 5, 5, 0) - 0.007936507936507936) < 1e-12);
});

test('Fisher exact test rejects unsafe counts and overly large tables', () => {
  assert.ok(Number.isNaN(fisherExactTwoSided(-1, 2, 3, 4)));
  assert.ok(Number.isNaN(fisherExactTwoSided(Number.MAX_SAFE_INTEGER + 1, 2, 3, 4)));
  assert.ok(Number.isNaN(fisherExactTwoSided(25001, 25000, 25000, 25000)));
});

test('df=1 chi-square survival function matches reference values', () => {
  const cases = [
    [0, 1],
    [3.841458820694124, 0.05],
    [10.827566170662733, 0.001],
    [30, 4.320463e-8],
    [100, 1.5239706e-23],
  ];

  for (const [statistic, expected] of cases) {
    const actual = chiSquarePValue(statistic, 1);
    assert.ok(Number.isFinite(actual), `p-value should be finite for chi-square=${statistic}`);
    assert.ok(Math.abs(actual - expected) <= Math.max(expected * 0.002, 1e-14),
      `chi-square=${statistic}: expected about ${expected}, got ${actual}`);
  }
});

test('rejects unsupported degrees of freedom and invalid statistics', () => {
  assert.ok(Number.isNaN(chiSquarePValue(1, 2)));
  assert.ok(Number.isNaN(chiSquarePValue(-1, 1)));
  assert.ok(Number.isNaN(chiSquarePValue(Number.NaN, 1)));
});


test('very small chi-square p-values are displayed as a threshold, not zero', () => {
  assert.equal(formatChiSquarePValue(0.000001), '<0.00001');
  assert.equal(formatChiSquarePValue(0), '<0.00001');
  assert.equal(formatChiSquarePValue(0.00001), '0.00001');
  assert.equal(formatChiSquarePValue(0.05), '0.05000');
});

test('invalid chi-square p-values are not displayed as valid results', () => {
  assert.equal(formatChiSquarePValue(Number.NaN), 'Not available');
  assert.equal(formatChiSquarePValue(-0.1), 'Not available');
  assert.equal(formatChiSquarePValue(1.1), 'Not available');
});


test('clearChiSquareResults clears stale results before a new calculation', () => {
  const start = html.indexOf('function clearChiSquareResults() {');
  const end = html.indexOf('function calcChi()', start);
  assert.ok(start >= 0 && end > start, 'result-reset helper should exist before calcChi');

  const elements = {};
  const ids = ['result-area', 'warning-msg', 'exp-a', 'exp-b', 'exp-c', 'exp-d', 'p-val', 'sig-msg', 'chi-stat', 'cramers-v', 'fisher-p', 'odds-ratio', 'odds-ratio-ci', 'risk-ratio', 'risk-ratio-ci', 'risk-difference', 'risk-difference-ci'];
  for (const id of ids) {
    elements[id] = { innerText: 'stale result', style: { display: 'block' } };
  }
  const sandbox = { document: { getElementById: (id) => elements[id] } };
  vm.runInNewContext(`${html.slice(start, end)}\nglobalThis.clearChiSquareResults = clearChiSquareResults;`, sandbox);
  sandbox.clearChiSquareResults();

  assert.equal(elements['result-area'].style.display, 'none');
  assert.equal(elements['warning-msg'].style.display, 'none');
  for (const id of ['exp-a', 'exp-b', 'exp-c', 'exp-d']) {
    assert.equal(elements[id].innerText, 'Exp: -');
  }
  for (const id of ['p-val', 'sig-msg', 'chi-stat', 'cramers-v', 'fisher-p', 'odds-ratio', 'odds-ratio-ci', 'risk-ratio', 'risk-ratio-ci', 'risk-difference', 'risk-difference-ci']) {
    assert.equal(elements[id].innerText, '');
  }
});
