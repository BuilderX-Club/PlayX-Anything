export const orders = [
 [{dish:0,deadline:3},{dish:3,deadline:6}],
 [{dish:3,deadline:5},{dish:0,deadline:2}],
 [{dish:2,deadline:3},{dish:3,deadline:6}]
] as const
export const names=['清汤面','红油面','清汤加蛋','红油加蛋'] as const
export const ids=['clear','chili','egg','cat','rabbit','tea'] as const
export type Action=typeof ids[number]
export type Shift={wave:number,turn:number,mask:number,bowl:number,coins:number,tea:number,extension:number}
export const begin=(wave=0,coins=0,tea=1):Shift=>({wave,coins,tea,turn:0,mask:0,bowl:-1,extension:0})
export const left=(s:Shift,i:number)=>orders[s.wave][i].deadline+s.extension-s.turn
export const late=(s:Shift)=>[0,1].some(i=>!(s.mask&(1<<i))&&left(s,i)<=0)
export const price=(dish:number)=>dish<2?5:8
export type Outcome={state:Shift;who?:number;result:'made'|'egg'|'tea'|'served'|'wrong'|'blocked'}
export function step(s:Shift,k:Action):Outcome{
 const blocked:Outcome={state:s,result:'blocked'}
 if(late(s)||s.mask===3)return blocked
 const state={...s,turn:s.turn+1}
 if(k==='tea'){
 if(!s.tea)return blocked
 state.tea=0;state.extension+=3;return {state,result:'tea'}
 }
 if(k==='clear'||k==='chili'){
 if(s.bowl!==-1)return blocked
 state.bowl=Number(k==='chili');return {state,result:'made'}
 }
 if(k==='egg'){
 if(s.bowl<0||s.bowl>=2)return blocked
 state.bowl+=2;return {state,result:'egg'}
 }
 const who=Number(k==='rabbit')
 if((s.mask&(1<<who))||s.bowl<0)return blocked
 if(orders[s.wave][who].dish!==s.bowl)return {state,result:'wrong',who}
 state.mask|=1<<who
 state.coins+=price(s.bowl)+(left(s,who)>1?1:0)
 state.bowl=-1
 return {state,result:'served',who}
}
