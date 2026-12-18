import test from 'node:test'
import assert from 'node:assert/strict'
import {confirmTestPayment} from '../lib/payment.js'
const x={payment_method:'test_card',payment_confirmed:true,payment_amount:25000}
test('valid test payment',()=>assert.doesNotThrow(()=>confirmTestPayment(x,25000)))
test('missing consent rejected',()=>assert.throws(()=>confirmTestPayment({...x,payment_confirmed:false},25000),{status:400}))
test('declined payment rejected',()=>assert.throws(()=>confirmTestPayment({...x,payment_method:'test_declined'},25000),{status:402}))
test('tampered quote rejected',()=>assert.throws(()=>confirmTestPayment(x,30000),{status:409}))
