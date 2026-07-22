const test = require('node:test');
const assert = require('node:assert/strict');

const {
  extractBarcodeProduct,
  parseFoodAnalysisResponse,
  parseServingGrams
} = require('../frontend/utils.js');

test('localized barcode nutrition uses a declared serving size', () => {
  assert.deepEqual(extractBarcodeProduct({
    status: 'success',
    product: {
      code: '8690504018568',
      product_name: 'Sesame sticks',
      product_name_tr: 'Susamli cubuk',
      brands: 'Ulker',
      serving_size: '30 g',
      nutriments: { 'energy-kcal_100g': 386 }
    }
  }, '8690504018568'), {
    barcode: '8690504018568',
    name: 'Susamli cubuk',
    calories: 116,
    basis: 'per serving (30 g)',
    brand: 'Ulker'
  });
  assert.equal(parseServingGrams('1 porsiyon (45 gr)'), 45);
});

test('food photo responses require valid bounded JSON calories', () => {
  assert.deepEqual(parseFoodAnalysisResponse('```json\n{"name":"Tavuklu pilav","calories":640,"confidence":"medium","meal":"dinner","basis":"One plate"}\n```'), {
    name: 'Tavuklu pilav',
    calories: 640,
    confidence: 'medium',
    meal: 'dinner',
    basis: 'One plate'
  });
  assert.equal(parseFoodAnalysisResponse('{"name":"Unknown","calories":-1}'), null);
  assert.equal(parseFoodAnalysisResponse('not json'), null);
});
