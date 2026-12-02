import test from 'node:test';
import assert from 'node:assert/strict';
import { getCabinOrderTileSizeLabel } from './cabinOrderDisplay';

test('Cabin Orders tile displays Digital when PrintName contains Digital (case-insensitive)', () => {
  assert.equal(
    getCabinOrderTileSizeLabel({ PrintSize: '8x10', PrintName: 'Digital File' }),
    'Digital'
  );
  assert.equal(
    getCabinOrderTileSizeLabel({ PrintSize: '8x10', PrintName: 'digital' }),
    'Digital'
  );
  assert.equal(
    getCabinOrderTileSizeLabel({ PrintSize: '5x7', PrintName: 'USB Digital Package' }),
    'Digital'
  );
});

test('Cabin Orders tile preserves 5x7, 8x10, and other PrintSize values when PrintName is not Digital', () => {
  assert.equal(
    getCabinOrderTileSizeLabel({ PrintSize: '8x10', PrintName: 'Lustre 8x10' }),
    '8x10'
  );
  assert.equal(getCabinOrderTileSizeLabel({ PrintSize: '5x7', PrintName: '' }), '5x7');
  assert.equal(getCabinOrderTileSizeLabel({ PrintSize: '8x10' }), '8x10');
  assert.equal(getCabinOrderTileSizeLabel({ PrintSize: '' }), '');
});
