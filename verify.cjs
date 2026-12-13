'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script } = require('node:vm');
const T = require('./dist/trail.js');
const save = state => JSON.parse(JSON.stringify(state));
const plan = { order: [0, 1, 2], reroll: -1 };

test('route supplies, weather forecasts and day-one rolls', () => {
  assert.deepEqual([T.meal, T.maxFood, T.maxEnergy], [3, 8, 6]);
  assert.deepEqual(T.routes.map(r => [r.goal, r.food]), [[26, 4], [30, 3], [33, 2]]);
  assert.deepEqual(T.weather.slice(2), ['Sunny', 'Breezy', 'Rainy', 'Snowy', 'Blizzard']);
  for (const [i, route] of T.routes.entries()) {
    const state = T.begin(i, 142);
    assert.deepEqual(T.dice(state), [3, 5, 2]);
    assert.deepEqual([state.food, state.energy, state.day], [route.food, 6, 1]);
    assert.equal(route.weather.length, 7);
    route.weather.forEach((need, day) => {
      assert.ok(T.weather[need]);
      assert.equal(T.project({ ...state, day: day + 1 }).need, need);
    });
  }
});

test('a paid reroll follows the die across swaps and does not change tomorrow', () => {
  const start = T.begin(0, 142);
  const swapped = T.swap(start, 0, 2);
  assert.deepEqual(T.dice(swapped), [2, 5, 3]);
  const paid = T.reroll(swapped, 0);
  assert.equal(paid.reroll, 2);
  assert.equal(paid.food, start.food - 1);
  const moved = T.swap(paid, 0, 2);
  assert.deepEqual(T.dice(moved), [3, 5, 5]);
  for (const slot of [0, 1, 2]) assert.deepEqual(T.reroll(moved, slot), moved);
  assert.deepEqual(start, T.begin(0, 142));
  const next = T.endDay(moved);
  assert.equal(next.food, 5);
  assert.deepEqual(next.order, plan.order);
  assert.equal(next.reroll, -1);
  assert.deepEqual(T.dice(next), T.dice(T.endDay(start)));
  assert.equal(T.reroll(next, 1).food, 4);
});

test('food and shelter resolve together, including shortages, healing and caps', () => {
  const day = { ...T.begin(0, 1), energy: 5, food: 1 }; // 2 hike, 2 forage, 5 shelter
  assert.deepEqual(T.project(day), {
    distance: 2, food: 0, energy: 6, need: 3, shortage: 0, cold: 0, rest: 1, status: 'play'
  });
  assert.equal(T.project({ ...day, energy: 6 }).rest, 0);
  assert.equal(T.project({ ...day, route: 2 }).rest, 0); // Just one over the forecast.
  const hungry = T.project({ ...day, food: 0 });
  assert.deepEqual([hungry.shortage, hungry.rest, hungry.energy], [1, 0, 4]);
  assert.equal(T.project({ ...day, seed: 5, food: 7 }).food, 8);
  const exposed = T.project({ ...day, seed: 3, food: 0 });
  assert.deepEqual([exposed.shortage, exposed.cold, exposed.energy], [2, 1, 2]);
});

test('summiting skips the nightly costs, exhaustion takes priority over lateness', () => {
  const last = { ...T.begin(2, 1), day: 7, distance: 25, energy: 1, food: 0 };
  assert.deepEqual(T.dice(last), [6, 1, 4]);
  assert.equal(T.project(last).status, 'tired');
  assert.equal(T.endDay(last).energy, 0);
  assert.equal(T.endDay({ ...last, energy: 5 }).status, 'late');
  for (const distance of [27, 32]) {
    assert.deepEqual(T.project({ ...last, distance }), {
      distance: 33, energy: 1, food: 0, need: 6, shortage: 0, cold: 0, rest: 0, status: 'won'
    });
  }
});

test('saved decisions replay both past days and a partly arranged hand', () => {
  const first = T.swap(T.reroll(T.begin(0, 142), 2), 1, 2);
  const next = T.reroll(T.swap(T.endDay(first), 0, 1), 1);
  const data = save(next);
  Object.assign(data, { food: 999, status: 'won', distance: 999, energy: -1, day: 7 });
  const restored = T.restore(data);
  assert.deepEqual(restored, next);
  data.history[0].order.reverse();
  data.order.reverse();
  assert.deepEqual(restored, next);
});

test('invalid seeds, routes, plans and extra days are rejected', () => {
  const s = T.begin(0, 7);
  for (const route of [-1, 3, 0.5, '1', null]) {
    assert.throws(() => T.begin(route, 7), RangeError);
    assert.equal(T.restore({ ...s, route }), null);
  }
  for (const seed of [0, -1, 1.5, 2 ** 32, '7', NaN, Infinity]) {
    assert.throws(() => T.begin(0, seed), RangeError);
    assert.equal(T.restore({ ...s, seed }), null);
  }
  for (const data of [null, {}, { ...s, history: {} }, { ...s, history: Array(8).fill(plan) }]) {
    assert.equal(T.restore(data), null);
  }
  for (const slot of [null, undefined, '0', -1, 3, 1.2, NaN]) {
    assert.deepEqual(T.swap(s, slot, 0), s);
    assert.deepEqual(T.swap(s, 1, slot), s);
    assert.deepEqual(T.reroll(s, slot), s);
  }
  const orders = [[], [0, 1], [0, 1, 2, 3], [1, 1, 2], [0, 1, 3], [0, , 1], [0, '1', 2]];
  const bad = [...orders.map(order => ({ ...plan, order })),
    ...[null, -2, 3, 1.2, '0'].map(reroll => ({ ...plan, reroll }))];
  for (const action of bad) {
    assert.equal(T.restore({ ...s, ...action }), null);
    assert.equal(T.restore({ ...s, history: [action] }), null);
  }
  assert.equal(T.restore({ ...s, history: [null] }), null);
});

test('neither a live hand nor a forged replay can spend a missing snack', () => {
  let s = T.begin(0, 10);
  for (let i = 0; i < 3; ++i) s = T.endDay(s);
  assert.equal(s.food, 0);
  assert.deepEqual(T.reroll(s, 0), s);
  assert.equal(T.restore({ ...s, food: 8, reroll: 0 }), null);
  assert.equal(T.restore({ ...s, history: [...s.history, { ...plan, reroll: 1 }] }), null);
});

test('all three endings survive a reload and reject additional actions', () => {
  for (const [seed, status, days] of [[1, 'tired', 5], [3, 'late', 7], [7, 'won', 6]]) {
    let s = T.begin(0, seed);
    for (let i = 0; i < days; ++i) s = T.endDay(s);
    assert.deepEqual([s.status, s.day, s.history.length], [status, days, days]);
    assert.deepEqual(T.restore(save(s)), s);
    assert.deepEqual(T.swap(s, 0, 1), s);
    assert.deepEqual(T.reroll(s, 2), s);
    assert.deepEqual(T.endDay(s), s);
    assert.equal(T.restore({ ...s, history: [...s.history, plan] }), null);
  }
});

// Replay through the public swap controls. A valid solution must be possible
// without knowing the fourth die, spending food or editing the saved state.
for (const [route, trail] of T.routes.entries()) {
  test(trail.name + ' can be completed without rerolls across 258 starting seeds', () => {
    for (const seed of [...Array.from({ length: 256 }, (_, i) => i + 1), 0x80000000, 0xffffffff]) {
      let s = T.expedition(route, seed);
      assert.deepEqual(s, T.begin(route, s.seed));
      if (seed === 7 || (seed === 142 && route === 0)) assert.equal(s.seed, seed);
      const path = T.solution(route, s.seed);
      assert.ok(path && path.length <= 7, 'No solution for seed ' + s.seed);
      for (const order of path) {
        assert.equal(s.status, 'play');
        for (let i = 0; i < 2; ++i) s = T.swap(s, i, s.order.indexOf(order[i]));
        assert.deepEqual(s.order, order);
        s = T.endDay(s);
      }
      assert.equal(s.status, 'won');
      assert.equal(s.distance, trail.goal);
      assert.deepEqual(T.restore(save(s)), s);
    }
  });
}

test('standalone bundle contains the game, illustrations, fonts and licenses', () => {
  const read = name => readFileSync(join(__dirname, 'dist', name));
  for (const name of ['trail.js', 'game.js', 'index.html', 'style.css', 'scout.svg', 'valley.svg']) {
    const source = read(name).toString('utf8');
    assert.ok(source.trim(), name);
    if (name.endsWith('.js')) new Script(source, { filename: name });
    if (name.endsWith('.svg')) assert.match(source, /<svg\b/);
    assert.doesNotMatch(source, /(?:src\s*=\s*|url\(\s*|@import\s+)["']?(?:https?:)?\/\//i, name);
  }
  for (const name of ['DMSans', 'Fraunces']) {
    assert.equal(read('assets/' + name + '.ttf').readUInt32BE(0), 0x00010000, name);
  }
  for (const name of ['dm-sans', 'fraunces']) {
    assert.match(read('assets/' + name + '-license.txt').toString(), /SIL OPEN FONT LICENSE/i);
  }
});
