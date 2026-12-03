import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');

function readSliderCss() {
  const source = fs.readFileSync(path.join(ROOT, 'vendor/effort-slider/upstream-client.js'), 'utf8');
  const literal = source.match(/var SLIDER_CSS = ("(?:\\.|[^"\\])*");/);
  assert.ok(literal, 'SLIDER_CSS string literal must remain readable');
  return JSON.parse(literal[1]);
}

test('Issue #257: enhanced model panel has a stable width independent of effort labels', () => {
  const css = readSliderCss();
  const rule = css.match(/\[data-testid='model-selector-panel'\]\.ces-ag-panel-enhanced\{([^}]+)\}/);
  assert.ok(rule, 'enhanced model panel rule must exist');
  const declarations = rule[1];
  assert.match(declarations, /(?:^|;)width:478px!important(?:;|$)/);
  assert.match(declarations, /(?:^|;)max-width:calc\(100vw - 24px\)!important(?:;|$)/);
  assert.match(declarations, /(?:^|;)box-sizing:border-box(?:;|$)/);
  assert.match(declarations, /(?:^|;)max-height:26rem!important(?:;|$)/);
});
