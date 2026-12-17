import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'

async function load(copy){
 const hooks=registerHooks({
  resolve:(name,ctx,next)=>next(['./engine','./room','./social'].includes(name)?name+'.ts':name,ctx)
 })
 try{return (await import('../lib/practice.ts?test='+copy)).practice}
 finally{hooks.deregister()}
}

test('local practice works without fetch, restores the sealed card and forgets the room on leave',async t=>{
 let now=Date.now()
 t.mock.method(Date,'now',()=>now)
 const saved=new Map()
 Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
  getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)
 }})
 t.after(()=>{delete globalThis.sessionStorage})
 const network=t.mock.method(globalThis,'fetch',()=>{throw new Error('offline')})
 let ask=await load('first')
 const begin=await (await ask({op:'create',practice:true,games:3,seconds:15,targetSeconds:20})).json()
 assert.match(begin.token,/^practice:/)
 assert.equal(begin.room.practice,true)
 assert.equal(begin.room.players.length,4)
 assert.equal(begin.room.seconds,15)
 assert.equal(begin.room.targetSeconds,20)
 assert.equal(begin.room.games,3)
 const session={code:begin.room.code,token:begin.token}
 const send=(op,body={})=>ask({...session,op,...body})
 assert.equal((await send('poll',{token:'ordinary-token'})).status,401)
 const card=await (await send('play',{game:1,round:1,move:{card:'blunt'}})).json()
 assert.equal(card.room.phase,'target')
 ask=await load('reload')
 const restored=await (await send('poll')).json()
 assert.equal(restored.room.mine.card,'blunt')
 const target=restored.room.players.find(p=>p.bot).id
 const aim=await (await send('target',{game:1,round:1,target})).json()
 assert.equal(aim.room.phase,'target')
 assert.equal(aim.room.until-now,20000)
 now+=19999
 ask=await load('aim-reload')
 const live=await (await send('poll')).json()
 assert.equal(live.room.phase,'target')
 const mine=live.room.publicMoves[begin.room.me]
 assert.equal(mine.targets?.[0]??mine.target,target)
 now++
 const flip=await (await send('poll')).json()
 assert.equal(flip.room.phase,'reveal')
 const move=flip.room.history[0].moves[begin.room.me]
 assert.equal(move.card,'blunt')
 assert.equal(move.targets?.[0]??move.target,target)
 assert.equal((await send('leave')).status,200)
 assert.equal(saved.size,0)
 ask=await load('again')
 assert.equal((await send('poll')).status,404)
 assert.equal(network.mock.callCount(),0)
})

test('when session storage is unavailable, practice stays in memory and rejects multiplayer creation',async()=>{
 const ask=await load('memory')
 assert.equal((await ask({op:'create'})).status,403)
 const {room,token}=await (await ask({op:'create',practice:true})).json()
 const poll=await ask({code:room.code,token,op:'poll',version:room.version})
 assert.equal((await poll.json()).unchanged,true)
})
