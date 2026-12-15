const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const statisticalPages = [
  't-test-calculator/index.html',
  'chi-square-calculator/index.html',
  'outlier-detector/index.html',
  'one-way-anova-calculator/index.html'
];

test('statistical calculators pin the same jStat CDN release', () => {
  for (const path of statisticalPages) {
    const html = fs.readFileSync(path, 'utf8');
    assert.equal(
      (html.match(/https:\/\/cdn\.jsdelivr\.net\/npm\/jstat@1\.9\.6\/dist\/jstat\.min\.js/g) || []).length,
      1,
      path + ' should load jStat 1.9.6 exactly once'
    );
    assert.doesNotMatch(html, /jstat@latest/);
  }
});
