import assert from 'node:assert/strict';
import {test} from 'node:test';
import {normalizeProduceCategory,availableProduceCategories} from '../src/market/category.ts';
test('categorize exactly the real Grower categories and never mislabel unknown products as vegetables',()=>{
 assert.deepEqual(['Fruit','Vegetable','Grain','Spices','Pulses','unknown'].map(normalizeProduceCategory),['Fruits','Vegetables','Grains','Spices','Pulses','Other']);
 assert.deepEqual(availableProduceCategories([{category:'Grains'},{category:'Fruits'},{category:'Fruits'}]),['All','Fruits','Vegetables','Grains','Pulses']);
 assert.deepEqual(availableProduceCategories([{category:'Spices'},{category:'Pulses'}]),['All','Fruits','Vegetables','Grains','Spices','Pulses']);
});
