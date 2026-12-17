import {cards,characterNames,creditKill,applyReward,finishRound,invalid,player,resolve,slots,type PendingReward,type Move} from "./engine"
import {revealHands,type View,type RoomAction} from "./room"

// This table runs only in the tab. There is no poll, deadline, or implicit turn.
// The sparring partners follow a script. Actual cards, damage, debt and wins
// are handled by the same rules as at a multiplayer table.
const rounds=[
  {card:'charge', title:'攒点', bots:{a:{card:'charge'}, b:{card:'charge'}, c:{card:'charge'}}},
  {card:'duck', title:'躲避', bots:{a:{card:'charge'}, b:{card:'duck'}, c:{card:'knife',target:'me'}}},
  {card:'loan', title:'借债', bots:{a:{card:'duck'}, b:{card:'charge'}, c:{card:'charge'}}},
  {card:'combo', title:'分配目标', bots:{a:{card:'charge'}, b:{card:'duck'}, c:{card:'gun',target:'a'}}},
  {card:'charge', title:'还债', bots:{b:{card:'charge'}, c:{card:'knife',target:'b'}}},
  {card:'knife', title:'最后一击', bots:{c:{card:'reflect'}}},
] as {card:string,title:string,bots:Record<string,Move>}[]
export const lessonCount=rounds.length
export const lessonCard=(r:View)=>cards.find(c=>c.id===rounds[r.round-1].card)!
export const lessonTitle=(r:View)=>r.round===5&&!r.players[0].debt?'再攒点':rounds[r.round-1].title
export const lessonTargets=(r:View)=>r.round===4?['a','b']:r.round===6?['c']:[]
export function aimed(r:View){
 const ids=lessonTargets(r)
 return ids.every((id,i)=>(r.mine?.targets?.[i]??r.mine?.target)===id)
}

export function newLesson(avatar=0,name=characterNames[avatar]):View{
 const bots=[1,2,3,4,5,6,0].filter(n=>n!==avatar&&characterNames[n]!==name).slice(0,3)
 const players=[player('me',name,avatar),...bots.map((n,i)=>player(['a','b','c'][i],characterNames[n],n,true))]
 return {code:'lesson', me:'me',host:'me',players,practice:true,mode:'classic',chats:[],emotes:[],phase:'pick',
   round:1,until:0,seconds:0,targetSeconds:0,games:1,game:1,scores:{},results:[],mvps:[],ready:[],mine:null,
   history:[],winners:null,version:1}
}

function proceed(r:View):View{
 if(r.winners){
  return {...r,phase:'over',mvps:r.winners,results:[{game:1,rounds:r.round,winners:r.winners}]}
 }
 return {...r,phase:'pick',round:r.round+1,mine:null,ready:[],draft:undefined,publicMoves:undefined}
}

export function lessonMove(r:View,a:RoomAction):View{
 if(a.round!=null&&a.round!==r.round || r.phase==='over')return r
 const round=rounds[r.round-1]
 if(r.phase==='pick'&&(a.op==='play'||a.op==='draft')&&a.move){
   if(invalid(r.players,r.me,r.round,a.move,true))return r
   if(a.op==='draft')return {...r,draft:a.move}
   if(a.move.card!==round.card)return r
   const mine={card:round.card,targets:slots(round.card).map(()=>'')}
   return {...r,phase:'target',draft:undefined,mine,publicMoves:{...round.bots,me:mine}}
 }
 if(r.phase==='target'&&r.mine){
   if(a.op==='target'){
     const targets=a.targets??(a.target?[a.target]:[])
     if(targets.length!==slots(r.mine.card).length||targets.some(id=>id&&!r.players.some(p=>p.id===id&&p.hp>0&&id!==r.me)))return r
     const mine={card:r.mine.card,target:targets[0],targets}
     return {...r,mine,publicMoves:{...round.bots,me:mine}}
   }
   if(a.op!=='next'||!aimed(r))return r
   const moves={...round.bots,me:r.mine}
   const {players,logs,winners,kills,contests,pending}=resolve(r.players,r.round,moves)
   const history=[{round:r.round,moves,logs,kills,contests},...r.history]
   return {...r,phase:'reveal',players,history,winners,reward:pending[0]?{...pending[0],id:'last'}:undefined}
 }
 if(r.phase==='reveal'&&a.op==='next'){
   const contest=r.history[0].contests?.[0]
   if(contest)return {...r,phase:'rps',rps:{...contest,id:'throw-1',attempt:1,mine:null,ready:[]}}
   if(r.reward)return {...r,phase:'reward'}
   return proceed(r)
 }
 if(r.phase==='rps'&&r.rps){
   const d=r.rps
   if(a.op==='rps'&&!d.show&&a.hand&&d.id===a.duelId){
     const show=revealHands(d.contenders,{me:a.hand,c:'scissors'})
     return {...r,rps:{...d,show,mine:a.hand,ready:d.contenders}}
   }
   if(a.op!=='next'||!d.show)return r
   if(d.show.winner!==r.me){
     const attempt=d.attempt+1
     return {...r,rps:{...d,show:undefined,attempt,id:'throw-'+attempt,mine:null,ready:[]}}
   }
   const next=structuredClone(r)
   const h=next.history[0]
   h.logs.push('猜拳夺点 · 石头胜剪刀，你赢了！')
   const pending:PendingReward[]=[]
   creditKill(next.players[0],next.players.find(p=>p.id===d.victim)!,h.moves[r.me],h.kills??={},h.logs,pending)
   return {...next,phase:'reward',rps:undefined,reward:{...pending[0],id:'duel'}}
 }
 if(r.phase==='reward'&&a.op==='reward'&&r.reward&&r.reward.id===a.rewardId&&a.choice){
   const next=structuredClone(r)
   const logs=next.history[0].logs
   logs.push(applyReward(next.players[0],a.choice))
   next.winners=finishRound(next.players,logs)
   delete next.reward
   return proceed(next)
 }
 return r
}
