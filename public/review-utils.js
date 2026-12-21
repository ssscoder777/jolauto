export function reviewStats(reviews){
 const counts=Array(5).fill(0)
 let total=0
 for(const review of reviews){
  const rating=Number(review.rating)
  if(Number.isInteger(rating)&&rating>=1&&rating<=5){counts[rating-1]++;total+=rating}
 }
 const count=counts.reduce((a,b)=>a+b,0)
 return {count,counts,average:count?total/count:null}
}
export function filterReviews(reviews,{vehicle='',rating='',sort='recent'}={}){
 const rows=reviews.filter(r=>(!vehicle||r.vehicle_id===vehicle)&&(!rating||Number(r.rating)===Number(rating)))
 return rows.sort((a,b)=>sort==='high'?Number(b.rating)-Number(a.rating)||Date.parse(b.created_at)-Date.parse(a.created_at):sort==='low'?Number(a.rating)-Number(b.rating)||Date.parse(b.created_at)-Date.parse(a.created_at):Date.parse(b.created_at)-Date.parse(a.created_at))
}
