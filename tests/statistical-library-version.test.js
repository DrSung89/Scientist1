const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const calculatorsUsingJStat = [
  't-test-calculator/index.html',
  'one-way-anova-calculator/index.html'
];
const calculatorsNotUsingJStat = [
  'chi-square-calculator/index.html',
  'outlier-detector/index.html'
];

test('calculators that use jStat pin the same CDN release', () => {
  for (const path of calculatorsUsingJStat) {
    const html = fs.readFileSync(path, 'utf8');
    assert.equal(
      (html.match(/https:\/\/cdn\.jsdelivr\.net\/npm\/jstat@1\.9\.6\/dist\/jstat\.min\.js/g) || []).length,
      1,
      path + ' should load jStat 1.9.6 exactly once'
    );
    assert.doesNotMatch(html, /jstat@latest/);
  }
});

test('calculators that do not use jStat do not load the library', () => {
  for (const path of calculatorsNotUsingJStat) {
    const html = fs.readFileSync(path, 'utf8');
    assert.doesNotMatch(html, /<script[^>]+jstat/i);
    assert.doesNotMatch(html, /\bjStat\./);
  }
});
