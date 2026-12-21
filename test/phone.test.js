import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeKzPhone} from '../public/phone-utils.js'

test('normalizes common Kazakhstan mobile number formats',()=>{
 for(const [input,expected] of [
  ['+7 777 123-45-67','+77771234567'],
  ['+7 (777) 123 45 67','+77771234567'],
  ['8 (777) 123-45-67','+77771234567'],
  ['7 777 123 45 67','+77771234567'],
  ['7771234567','+77771234567'],
  ['+77771234567','+77771234567']
 ])assert.equal(normalizeKzPhone(input),expected)
})

test('rejects malformed and non-Kazakhstan phone numbers',()=>{
 for(const input of [
  '',null,7771234567,'+7 777 123-45-6','+7 777 123-45-678',
  '+1 777 123-45-67','+8 777 123-45-67','+7 77A 123-45-67',
  '+7+7771234567','+7 777 123 45 67 ext 2'
 ])assert.equal(normalizeKzPhone(input),null)
})
