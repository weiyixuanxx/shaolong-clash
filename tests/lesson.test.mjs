import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'

async function load(){
  const hooks=registerHooks({
    resolve:(name,ctx,next)=>next(['./engine','./room','./social'].includes(name)?name+'.ts':name,ctx)
  })
  try{return await import('../lib/lesson.ts')}
  finally{hooks.deregister()}
}
const {newLesson,lessonMove}=await load()

// Keep the same sequence a player uses at the table. Never fast-forward a clock.
function table(avatar=0,name='黄龙'){
  let v=newLesson(avatar,name)
  function expect(phase,round){
    assert.equal(v.phase,phase)
    assert.equal(v.round,round)
    assert.equal(v.until,0,'lesson phases must have no deadline')
  }
  function send(op,fields={}){
    v=lessonMove(v,{op,round:v.round,...fields})
    assert.equal(v.until,0)
    return v
  }
  function choose(card){
    const round=v.round
    expect('pick',round)
    send('draft',{move:{card}})
    expect('pick',round)
    send('play',{move:{card}})
    expect('target',round)
    assert.equal(v.mine.card,card)
  }
  function resolve(){
    const round=v.round
    send('next')
    expect('reveal',round)
    assert.equal(v.history[0].round,round)
    send('next')
  }
  function stats(energy,debt,due){
    const p=v.players.find(p=>p.id===v.me)
    assert.deepEqual([p.hp,p.energy,p.debt,p.due],[1,energy,debt,due])
  }
  function open(){
    expect('pick',1)
    stats(0,0,0)
    choose('charge')
    resolve()
    expect('pick',2)
    stats(1,0,0)
    choose('duck')
    resolve()
    expect('pick',3)
    stats(1,0,0)
    choose('loan')
    resolve()
    expect('pick',4)
    stats(3,2,3)
    choose('combo')
  }
  function contest(){
    open()
    send('target',{targets:['a','b']})
    resolve()
    expect('rps',4)
    stats(1.5,2,2)
    assert.equal(v.rps.victim,'a')
    assert.ok(v.rps.contenders.includes(v.me))
  }
  function hand(hand){
    send('rps',{duelId:v.rps.id,hand})
    expect('rps',4)
    assert.equal(v.rps.show.hands[v.me],hand)
    send('next')
  }
  function claim(choice){
    send('reward',{rewardId:v.reward.id,choice})
  }
  return {view:()=>v,expect,send,choose,resolve,stats,open,contest,hand,claim}
}

test('lesson starts a playable local table and cannot time out or skip a required card',t=>{
  let now=Date.now()
  t.mock.method(Date,'now',()=>now)
  const g=table(6,'练习生')
  const v=g.view()
  assert.equal(v.players.length,4)
  assert.equal(v.players.filter(p=>p.bot).length,3)
  assert.equal(v.mode,'classic')
  g.expect('pick',1)
  now+=86400000
  g.send('poll')
  g.send('next')
  g.send('draft',{move:{card:'duck'}})
  g.send('play',{move:{card:'duck'}})
  g.expect('pick',1)
  g.stats(0,0,0)
  g.choose('charge')
  now+=86400000
  g.send('poll')
  g.expect('target',1)
  g.resolve()
  g.expect('pick',2)
})

test('lesson waits for both correct targets, permits changes, then records the real split attack',()=>{
  const g=table()
  g.open()
  for(const targets of [null,['a',''],['b','a'],['a','a']]){
    if(targets)g.send('target',{targets})
    g.send('next')
    g.expect('target',4)
    g.stats(3,2,3)
  }
  g.send('target',{targets:['a','b']})
  g.resolve()
  g.expect('rps',4)
  const v=g.view()
  assert.deepEqual(v.history[0].moves[v.me].targets,['a','b'])
  assert.equal(v.players.find(p=>p.id==='a').hp,0)
  assert.equal(v.players.find(p=>p.id==='b').hp,1)
})

test('lesson retries a draw and a loss without spending more energy or paying duplicate bounties',()=>{
  const g=table()
  g.contest()
  for(const hand of ['scissors','paper']){
    g.hand(hand)
    g.expect('rps',4)
    g.stats(1.5,2,2)
    assert.ok(!g.view().reward)
  }
  g.hand('rock')
  g.expect('reward',4)
  g.stats(1.5,2,2)
  g.claim('keep')
  g.stats(2.5,2,2)
})

for(const choice of ['pay','keep']){
  test('six-round lesson reaches victory with correct debt and rewards after choosing '+choice,()=>{
    const g=table()
    g.contest()
    g.hand('rock')
    g.expect('reward',4)
    assert.equal(g.view().reward.player,g.view().me)
    g.claim(choice)
    g.expect('pick',5)
    if(choice==='pay')g.stats(1.5,0,0)
    else g.stats(2.5,2,2)
    g.choose('charge')
    g.resolve()
    g.expect('pick',6)
    if(choice==='pay')g.stats(2.5,0,0)
    else g.stats(2.5,1,1)
    g.choose('knife')
    g.send('next')
    g.expect('target',6)
    g.send('target',{target:'c'})
    g.resolve()
    if(choice==='keep'){
      g.expect('reward',6)
      assert.equal(g.view().reward.victim,'c')
      g.claim('pay')
    }
    g.expect('over',6)
    g.stats(choice==='pay'?3:2,0,0)
    const v=g.view()
    assert.deepEqual(v.winners,[v.me])
    assert.deepEqual(v.history.map(h=>h.moves[v.me].card),['knife','charge','combo','loan','duck','charge'])
  })
}
