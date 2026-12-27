import assert from 'node:assert/strict';
import { gen, property } from '@anomaly/tear/pbt';
import { propTest } from '@anomaly/tear/pbt/node';
import { snap } from '../tokens.js';

propTest(
  'snap-nearest-tie: snap picks the nearer scale value and the later value on a tie',
  property(gen.int({ min: -5, max: 15 }), (value) => {
    assert.equal(snap(value, [0, 10]), value < 5 ? 0 : 10, `snap-nearest-tie: snap(${value}, [0, 10])`);
  }),
);
