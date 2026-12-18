import {must} from './pricing.js'
export function confirmTestPayment(x,amount){
must(x.payment_confirmed===true&&['test_card','test_declined'].includes(x.payment_method),400,'payment_required')
must(Number.isSafeInteger(x.payment_amount)&&x.payment_amount===amount,409,'payment_amount_changed')
must(x.payment_method==='test_card',402,'payment_declined')
}
