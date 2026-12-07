import test from 'node:test';
import assert from 'node:assert/strict';
import {validateAnswer} from '../src/answer-validation.js';
test('explicit literal accepts only matching supported literal',()=>{
 for(const a of ['null','`null`','```javascript\nnull\n```','```js\nnull\n```'])assert.equal(validateAnswer(a,'null','javascript-literal'),true);
 for(const a of ['undefined','"null"','null;','null or undefined','```javascript\nnull\n``` extra'])assert.equal(validateAnswer(a,'null','javascript-literal'),false);
 assert.equal(validateAnswer('null','null;','javascript-literal'),false);
});
test('yes-no accepts only a single matching answer',()=>{
 for(const a of ['No.','NO','no','`no`'])assert.equal(validateAnswer(a,'no','yes-no'),true);
 for(const a of ['yes','No, maybe','no yes','no..',''])assert.equal(validateAnswer(a,'no','yes-no'),false);
 assert.equal(validateAnswer('maybe','maybe','yes-no'),false);
 assert.equal(validateAnswer('No.','no'),false);
});
