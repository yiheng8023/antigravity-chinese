'use strict';

const assert = require('node:assert/strict');
const queues = new WeakMap();
const turn = () => new Promise(resolve => setImmediate(resolve));

function trackFrames(window) {
  const pending = [];
  queues.set(window, pending);
  window.requestAnimationFrame = callback => pending.push(callback);
  window.setInterval = () => 0;
}

// Wait for the observer and its actual frame queue, not a fixed wall-clock
// delay. Keep the 15-second fallback off so it cannot mask missed mutations.
async function settle(window) {
  const pending = queues.get(window);
  await turn();
  for (let i = 0; pending.length && i < 100; i++) {
    for (const callback of pending.splice(0)) callback(window.performance.now());
    await turn();
  }
  assert.equal(pending.length, 0, 'translation should finish within 100 frames');
}

module.exports = { trackFrames, settle };
