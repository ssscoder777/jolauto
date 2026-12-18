import test from 'node:test'
import assert from 'node:assert/strict'
import {quizQuestions,gradeQuiz,chatReply} from '../lib/guide.js'
test('questions do not reveal key',()=>{let q=quizQuestions('test','kz');assert.equal(q.length,5);assert.deepEqual(Object.keys(q[0]),['id','title','options'])})
test('grade test and quiz',()=>{assert.equal(gradeQuiz({mode:'test',answers:{t1:0,t2:1,t3:2,t4:0,t5:1}}).score,5);assert.equal(gradeQuiz({mode:'quiz',answers:{q1:0,q2:1,q3:0,q4:2,q5:1}}).score,5)})
test('invalid answers rejected',()=>assert.throws(()=>gradeQuiz({mode:'test',answers:{t1:0}}),{status:400}))
test('chat matches domains and falls back',()=>{let db={vehicles:[{status:'available'},{status:'hidden'}]};assert.equal(chatReply(db,{message:'каталог'}).topic,'catalog');assert.match(chatReply(db,{message:'көлік',lang:'kz'}).reply,/1/);assert.equal(chatReply(db,{message:'төлем',lang:'kz'}).topic,'payment');assert.equal(chatReply(db,{message:'weather'}).topic,'other');assert.throws(()=>chatReply(db,{message:''}),{status:400})})
