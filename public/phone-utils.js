export function normalizeKzPhone(value) {
 if(typeof value!=='string')return null
 const input=value.trim()
 if(!input||!/^[+\d\s().-]+$/.test(input))return null
 const compact=input.replace(/[\s().-]/g,'')
 if(/^\+7\d{10}$/.test(compact))return compact
 if(/^7\d{10}$/.test(compact))return '+'+compact
 if(/^8\d{10}$/.test(compact))return '+7'+compact.slice(1)
 if(/^\d{10}$/.test(compact))return '+7'+compact
 return null
}
