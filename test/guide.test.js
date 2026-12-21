import test from 'node:test'
import assert from 'node:assert/strict'
import {quizQuestions,gradeQuiz,chatReply} from '../lib/guide.js'
import {reviewStats,filterReviews} from '../public/review-utils.js'
const db={vehicles:[{status:'available'},{status:'hidden'}]}
const testAnswers={t1:0,t2:1,t3:2,t4:0,t5:1,t6:1,t7:0,t8:2,t9:0,t10:1}
const quizAnswers={q1:0,q2:1,q3:0,q4:2,q5:1,q6:0,q7:1,q8:0,q9:2,q10:1}
test('both modes have ten unique questions with no answer keys in either language',()=>{
 for(const mode of ['test','quiz'])for(const lang of ['ru','kz']){
  const q=quizQuestions(mode,lang)
  assert.equal(q.length,10);assert.equal(new Set(q.map(x=>x.id)).size,10)
  for(const item of q){assert.deepEqual(Object.keys(item),['id','title','options']);assert.equal(item.options.length,3);assert(!/\b(?:HTTP|Fetch|API|CSS|ER)\b/i.test([item.title,...item.options].join(' ')),'quiz should cover user-facing tasks only')}
 }
})
test('grade both modes and provide explanations',()=>{
 for(const [mode,answers] of [['test',testAnswers],['quiz',quizAnswers]]){const r=gradeQuiz({mode,lang:'kz',answers});assert.equal(r.score,10);assert.equal(r.total,10);assert(r.results.every(v=>v.correct&&v.explanation))}
})
test('score and individual feedback reflect incorrect answers',()=>{const r=gradeQuiz({mode:'test',answers:{...testAnswers,t1:1,t2:0}});assert.equal(r.score,8);assert.equal(r.results[0].correct,false);assert.equal(r.results[1].correct,false)})
test('reject incomplete, invalid and unknown-key answers',()=>{for(const answers of [{t1:0},{...testAnswers,t1:8},{...testAnswers,t1:'0'},{...testAnswers,t11:1}])assert.throws(()=>gradeQuiz({mode:'test',answers}),{status:400});assert.throws(()=>quizQuestions('bad'),{status:400})})
test('chat reports actual available model count',()=>{assert.equal(chatReply(db,{message:'каталог'}).topic,'catalog');assert.match(chatReply(db,{message:'көлік',lang:'kz'}).reply,/1/)})
test('specific help intents outrank generic terms',()=>{for(const [message,topic] of [['төлем','payment'],['отмена аренды','cancel'],['цена автомобиля','price'],['возврат автомобиля','return'],['отзыв о машине','review'],['как работает модерация отзывов','moderation'],['личные данные','privacy']])assert.equal(chatReply(db,{message}).topic,topic)})
test('context follow-up and suggestions are localized',()=>{const r=chatReply(db,{message:'Толығырақ',previousTopic:'deposit',lang:'kz'});assert.equal(r.topic,'deposit');assert(r.suggestions.length>0);assert.match(r.reply,/кепіл/i)})
test('chat fallback is honest and validates excessive or empty text',()=>{const r=chatReply(db,{message:'weather'});assert.equal(r.topic,'other');assert.equal(r.link,null);assert(r.suggestions.length>0);for(const message of ['', 'x'.repeat(501)])assert.throws(()=>chatReply(db,{message}),{status:400})})
test('review aggregation and filters are deterministic',()=>{
 const rows=[{vehicle_id:'v1',rating:5,created_at:'2026-12-01'},{vehicle_id:'v2',rating:2,created_at:'2026-12-02'},{vehicle_id:'v1',rating:4,created_at:'2026-12-03'}]
 assert.deepEqual(reviewStats(rows),{count:3,counts:[0,1,0,1,1],average:11/3})
 assert.equal(reviewStats([]).average,null)
 assert.deepEqual(filterReviews(rows,{vehicle:'v1',sort:'high'}).map(r=>r.rating),[5,4])
 assert.deepEqual(filterReviews(rows,{rating:'2'}).map(r=>r.vehicle_id),['v2'])
 assert.equal(rows[0].rating,5)
})
