import assert from 'node:assert/strict';
import {displayNationalPhone, editPhoneField, editOtp, normalizePhone, completeOtp, enteredWholeCode} from '../src/auth/format.ts';
// Typing the last digit, pasting or autofilling submits. Correcting one digit of a full code does not.
for(const [before,after,expected] of [['02468','024681',true],['','024681',true],['111111','024681',true],['023681','024681',false],['02 681','024681',false],['024681','024681',false],['02468','0246 1',false],['024681','0246817',false]])
  assert.equal(enteredWholeCode(before,after),expected,before+' to '+after);
const check=(previous,proposal,selection,value,display,position,caret)=>{
  const actual=editPhoneField(previous,proposal,selection,caret);
  assert.deepEqual(actual,{value,display,selection:{start:position,end:position}});
};
check('','+91 (90000) 00001',{start:0,end:0},'9000000001','90000 00001',11);
check('','௯௦௦௦௦-௦௦௦௦௨',{start:0,end:0},'9000000002','90000 00002',11);
check('','००९१ ९०००० ००००३',{start:0,end:0},'9000000003','90000 00003',11);
check('90000','900001',{start:5,end:5},'900001','90000 1',7);
check('91234 56789','9123456789',{start:6,end:6},'912356789','91235 6789',4,5);
check('91234 56789','9123456789',{start:5,end:5},'912346789','91234 6789',5,5);
check('91234 56789','9123456789',{start:5,end:6},'9123456789','91234 56789',5,5);
check('91234 56789','91734 56789',{start:2,end:3},'9173456789','91734 56789',3,3);
check('91234 56789','91234 6789',{start:7,end:7},'912346789','91234 6789',5,6);
check('91234 56789','919234 56789',{start:2,end:2},'9123456789','91234 56789',2,3);
check('91234 56789','91234 567890',{start:11,end:11},'9123456789','91234 56789',11,12);
assert.equal(normalizePhone(editPhoneField('','+44 90000 00001').value),null);
assert.equal(normalizePhone(displayNationalPhone('9000000001')),'+919000000001');
assert.equal(editOtp('','0246817'),'0246817');
assert.equal(completeOtp(editOtp('','0246817')),false);
assert.equal(editOtp('','௦௨௪ ௬௮௧'),'024681');
assert.equal(editOtp('','०२४-६८१'),'024681');
assert.equal(editOtp('023681','02681',{start:2,end:3}),'02 681');
assert.equal(editOtp('02 681','024 681',{start:2,end:2}),'024681');
console.log('PASS grouped localized phone paste, separator deletion, middle replace, ten-digit cap; OTP localized and overflow safeguards');
