// A tree as its editor holds it, changed and laid out (BehaviorTreeHelper).
// Run with node: `node --experimental-strip-types --test tests/js/*.test.ts`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  behaviorTreeAddChild, behaviorTreeAddDecorator, behaviorTreeFind, behaviorTreeIds, behaviorTreeLayout, behaviorTreeLinks,
  behaviorTreeMove, behaviorTreeNewId, behaviorTreeParse, behaviorTreePlaces, behaviorTreeRemove, behaviorTreeRemoveDecorator,
  behaviorTreeUnwrap, behaviorTreeUpdate, behaviorTreeUpdateDecorator, behaviorTreeWrap, behaviorTreeWrite,
} from '../../assets/js/Helper/BehaviorTreeHelper.ts';

const leaf = (id: string, type = 'rsi_low', settings: Record<string, any> = {}) => ({ id, type, settings });
const TREE = {
  root: {
    id: 'entry', type: 'sequence', children: [
      leaf('guard', 'exposure_under'),
      { id: 'any', type: 'selector', children: [leaf('rsi'), leaf('breakout', 'breakout')] },
    ],
  },
};

test('a tree is read from its JSON and written back, nothing read from what is no tree', () => {
  assert.deepEqual(behaviorTreeParse(behaviorTreeWrite(TREE)), TREE);
  assert.equal(behaviorTreeParse(''), null);
  assert.equal(behaviorTreeParse('{"nope": 1}'), null);
  assert.equal(behaviorTreeParse('not json'), null);
  assert.equal(behaviorTreeWrite(null), '');
});

test('its nodes are walked root first, each before its children', () => {
  assert.deepEqual(behaviorTreePlaces(TREE).map((place) => [place.node.id, place.parent, place.index, place.depth]), [
    ['entry', null, 0, 0], ['guard', 'entry', 0, 1], ['any', 'entry', 1, 1], ['rsi', 'any', 0, 2], ['breakout', 'any', 1, 2],
  ]);
  assert.deepEqual(behaviorTreeLinks(TREE).map((link) => [link.from, link.to]), [['entry', 'guard'], ['entry', 'any'], ['any', 'rsi'], ['any', 'breakout']]);
});

test('a new id is one no node nor decorator has', () => {
  const decorated = behaviorTreeAddDecorator(TREE, 'rsi', { id: 'n000001', type: 'market_open' });
  const draws = [1 / 36 ** 6, 2 / 36 ** 6];

  assert.ok(behaviorTreeIds(decorated).has('n000001'));
  assert.equal(behaviorTreeNewId(decorated, () => draws.shift()!), 'n000002');
});

test('a node is changed, the tree handed left as it was', () => {
  const changed = behaviorTreeUpdate(TREE, 'rsi', { label: 'RSI low', settings: { level: 25 }, invert: true });

  assert.deepEqual(behaviorTreeFind(changed, 'rsi')?.node, { id: 'rsi', type: 'rsi_low', label: 'RSI low', settings: { level: 25 }, invert: true });
  assert.deepEqual(behaviorTreeFind(TREE, 'rsi')?.node, leaf('rsi'));
  assert.equal('invert' in behaviorTreeFind(behaviorTreeUpdate(changed, 'rsi', { invert: undefined }), 'rsi')!.node, false);
});

test('a child is added last or at its place, a node taken off with what it holds', () => {
  const added = behaviorTreeAddChild(TREE, 'any', leaf('macd', 'macd'), 0);

  assert.deepEqual(behaviorTreeFind(added, 'any')?.node.children?.map((child) => child.id), ['macd', 'rsi', 'breakout']);
  assert.deepEqual(behaviorTreePlaces(behaviorTreeRemove(TREE, 'any')).map((place) => place.node.id), ['entry', 'guard']);
  assert.equal(behaviorTreeRemove(TREE, 'entry'), null);
});

test('a node is moved among its siblings as far as they go', () => {
  assert.deepEqual(behaviorTreeFind(behaviorTreeMove(TREE, 'breakout', -1), 'any')?.node.children?.map((child) => child.id), ['breakout', 'rsi']);
  assert.deepEqual(behaviorTreeFind(behaviorTreeMove(TREE, 'rsi', -5), 'any')?.node.children?.map((child) => child.id), ['rsi', 'breakout']);
  assert.equal(behaviorTreeMove(TREE, 'entry', 1), TREE);
});

test('a node is wrapped in a composite taking its place, and unwrapped', () => {
  const wrapped = behaviorTreeWrap(TREE, 'guard', 'selector', 'either');

  assert.deepEqual(behaviorTreeFind(wrapped, 'either')?.node, { id: 'either', type: 'selector', children: [leaf('guard', 'exposure_under')] });
  assert.deepEqual(behaviorTreeUnwrap(wrapped, 'either'), TREE);
  // A composite holding more than one child stays.
  assert.deepEqual(behaviorTreeUnwrap(TREE, 'any'), TREE);
});

test('a decorator is set on a node, changed, taken off', () => {
  const decorated = behaviorTreeAddDecorator(TREE, 'any', { id: 'hours', type: 'market_open' });
  const inverted = behaviorTreeUpdateDecorator(decorated, 'any', 'hours', { invert: true });

  assert.deepEqual(behaviorTreeFind(inverted, 'any')?.node.decorators, [{ id: 'hours', type: 'market_open', invert: true }]);
  assert.equal('decorators' in behaviorTreeFind(behaviorTreeRemoveDecorator(inverted, 'any', 'hours'), 'any')!.node, false);
});

test('a tree is laid root on the left, a column a level, a parent level with its first child', () => {
  const sizes = { entry: [100, 40], guard: [80, 30], any: [120, 40], rsi: [90, 50], breakout: [90, 30] } as Record<string, [number, number]>;
  const laid = behaviorTreeLayout(TREE, { gapX: 10, gapY: 5 })(Object.entries(sizes).map(([id, [width, height]]) => ({ id, width, height })));

  assert.deepEqual(Object.fromEntries(laid), {
    guard: { x: 110, y: 0 },
    rsi: { x: 240, y: 35 },
    breakout: { x: 240, y: 90 },
    any: { x: 110, y: 35 },
    entry: { x: 0, y: 0 },
  });
});
