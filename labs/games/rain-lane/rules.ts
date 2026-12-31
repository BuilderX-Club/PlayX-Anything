// A new order takes one turn to prepare. Adding an egg takes another.
// Delivery uses one more turn. A satisfied customer no longer counts down.
export const nights=[
 [[0,4],[1,6]],
 [[2,5],[1,2]],
 [[3,3],[2,6]]
] as const
export type State={night:number,turn:number,bowl:number,given:number}
export const start=(night=0):State=>({night,turn:0,bowl:-1,given:0})
export const late=(s:State)=>nights[s.night].some(([,limit],n)=>!(s.given&(1<<n))&&s.turn>=limit)
export const actions=['clear','chili','egg','cat','rabbit'] as const
export type Action=typeof actions[number]
export function play(s:State,a:Action):State|null{
 if(s.given===3||late(s))return null
 let {given,bowl}=s
 const t=nights[s.night],who=Number(a==='rabbit')
 if(a==='clear'||a==='chili'){
  if(bowl!==-1)return null
  bowl=Number(a==='chili')
 }else if(a==='egg'){
  if(bowl<0||bowl>1)return null
  bowl+=2
 }else{
  if(bowl!==t[who][0]||given&(1<<who))return null
  given|=1<<who;bowl=-1
 }
 return {...s,given,bowl,turn:s.turn+1}
}
export function plan(s:State):Action[]|null{
 if(s.given===3)return []
 let best:Action[]|null=null
 for(const a of actions){
  const t=play(s,a);if(!t)continue
  const rest=plan(t)
  if(rest&&(!best||best.length>1+rest.length))best=[a,...rest]
 }
 return best
}
