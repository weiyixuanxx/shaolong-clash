import {test} from 'node:test'
import assert from 'node:assert/strict'
import {player, resolve, creditKill, applyReward, finishRound} from '../lib/engine.ts'

const table = ids => Array.from(ids,(id,i)=>({...player(id,id,i),energy:5}))
const play = (card,target) => target ? {card,target} : {card}
const energy = r => Object.fromEntries(r.players.map(p=>[p.id,p.energy]))

test('a kill grants one spendable point, regardless of damage or number of blades',()=>{
  for(const [card,defense,expected] of [
    ['gun','charge',5], ['knife','reflect',5.5], ['long','armor',5],
    ['laser','duck',5], ['triple','charge',4.5], ['cannon','shield',3],
  ]){
    const r=resolve(table('ab'),3,{a:play(card,'b'),b:play(defense)})
    assert.equal(r.players[1].hp,0,card)
    assert.equal(energy(r).a,expected,card)
  }
})

test('nonlethal, dodged, blocked and fully absorbed damage yield no bonus',()=>{
  for(const [card,defense] of [['shock','charge'],['gun','duck'],['gun','shield'],['gun','armor']]){
    const ps=table('ab')
    if(defense==='armor')ps[1].drone=true
    const r=resolve(ps,3,{a:play(card,'b'),b:play(defense)})
    assert.ok(r.players[1].hp>0)
    assert.equal(energy(r).a,4)
  }
})

test('clip keeps its normal income, drone damage can secure a kill',()=>{
  const ps=table('abcd')
  ps[1].hp=.5
  ps[2].drone=true
  const r=resolve(ps,3,{a:play('clip','b'),b:play('charge'),c:{...play('blunt','d'),drone:true},d:play('charge')})
  assert.equal(energy(r).a,6.5)
  assert.equal(energy(r).c,6)
})

test('clipping a new loan pays one point for the clip and one for the sole kill',()=>{
  const ps=table('ab')
  ps[0].energy=0
  ps[1].drone=true
  const r=resolve(ps,2,{a:play('clip','b'),b:play('loan')})
  assert.equal(r.players[1].hp,0)
  assert.equal(energy(r).a,2)
  assert.deepEqual(r.kills,{a:1})
  assert.deepEqual(r.contests,[])
  assert.deepEqual(r.winners,['a'])
})

test('each clip on a new loan earns its own point before the single kill contest',()=>{
  for(const second of ['clip','blunt']){
    const r=resolve(table('abc'),2,{a:play('clip','c'),b:play(second,'c'),c:play('loan')})
    assert.equal(r.players[2].hp,0)
    assert.equal(energy(r).a,6)
    assert.equal(energy(r).b,second==='clip'?6:5)
    assert.deepEqual(r.kills,{})
    assert.deepEqual(r.contests,[{victim:'c',contenders:['a','b']}])
    creditKill(r.players[1],r.players[2],play(second,'c'),r.kills,r.logs,r.pending)
    assert.equal(energy(r).a,6)
    assert.equal(energy(r).b,second==='clip'?7:6)
    assert.deepEqual(r.kills,{b:1})
  }
})

test('clip income pays debt before the separate kill reward offers pay or keep',()=>{
  const ps=table('abc')
  Object.assign(ps[0],{debt:2,due:2})
  const r=resolve(ps,4,{a:play('clip','b'),b:play('loan'),c:play('duck')})
  const p=r.players[0]
  assert.deepEqual([p.energy,p.debt,p.due],[5,1,1])
  assert.deepEqual(r.pending,[{player:'a',victim:'b'}])
  const keep={...p}
  applyReward(keep,'keep')
  assert.deepEqual([keep.energy,keep.debt],[6,1])
  applyReward(p,'pay')
  assert.deepEqual([p.energy,p.debt,p.due],[5,0,0])
})

test('a delayed reflection credits its owner once even with a simultaneous direct hit',()=>{
  const r=resolve(table('abc'),3,{a:play('reflect'),b:play('gun','a'),c:play('charge')})
  assert.equal(energy(r).a,5)
  for(const [move,expected] of [[play('charge'),7],[play('gun','b'),5]]){
    const next=resolve(r.players,4,{a:move,b:play('charge'),c:play('charge')})
    assert.equal(energy(next).a,expected)
    assert.equal(next.players[1].hp,0)
  }
})

test('tank and nuke pay per enemy eliminated, excluding self, team and previous deaths',()=>{
  const ps=table('abcde')
  ps[1].team='a'
  ps[4].hp=0
  for(const [card,expected] of [['tank',4],['nuke',2]]){
    const r=resolve(ps,3,{a:play(card),b:play('charge'),c:play('charge'),d:play('charge')})
    assert.equal(energy(r).a,expected)
    assert.deepEqual(r.winners,card==='tank'?['a','b']:[])
  }
})

test('any simultaneous lethal contributions reserve one point for a contest, regardless of strength or seats',()=>{
  const ps=table('abc')
  for(const [left,right,defense,a,b] of [
    ['gun','blunt','charge',4,5],
    ['laser','cannon','duck',4,2],
    ['shock','long','charge',4,4],
  ]){
    for(const seats of [ps,[...ps].reverse()]){
      const r=resolve(seats,3,{a:play(left,'c'),b:play(right,'c'),c:play(defense)})
      assert.equal(energy(r).a,a)
      assert.equal(energy(r).b,b)
      assert.equal(r.players.find(p=>p.id==='c').hp,0)
      assert.equal(r.contests.length,1)
      assert.equal(r.contests[0].victim,'c')
      assert.deepEqual([...r.contests[0].contenders].sort(),['a','b'])
    }
  }
})

test('reflection and an ordinary hit can contest a kill, while a dodged attack cannot',()=>{
  const one=resolve(table('abcd'),3,{
    a:play('reflect'), b:play('gun','a'), c:play('charge'), d:play('charge')
  })
  const two=resolve(one.players,4,{
    a:play('charge'), b:play('duck'), c:play('long','b'), d:play('gun','b')
  })
  assert.deepEqual(energy(two),{a:6,b:4,c:5,d:5})
  assert.equal(two.contests.length,1)
  assert.equal(two.contests[0].victim,'b')
  assert.deepEqual([...two.contests[0].contenders].sort(),['a','c'])
})

test('nonlethal focus and attacks entirely blocked by shield never produce a contest',()=>{
  const ps=table('abc')
  for(const defense of ['charge','shield']){
    const r=resolve(ps,3,{a:play('blunt','c'),b:play('blunt','c'),c:play(defense)})
    assert.ok(r.players[2].hp>0)
    assert.deepEqual(r.contests,[])
  }
})

test('kill income waits for player choice before the deadline',()=>{
  const ps=table('abc')
  Object.assign(ps[0],{debt:.5,due:1})
  const r=resolve(ps,4,{a:play('gun','b'),b:play('charge'),c:play('charge')})
  assert.equal(r.players[0].hp,1)
  assert.equal(r.players[0].debt,.5)
  assert.equal(energy(r).a,4)
  assert.deepEqual(r.kills,{a:1})
  assert.deepEqual(r.pending,[{player:'a',victim:'b'}])
  assert.equal(r.winners,null)
  const pay=structuredClone(r.players)
  pay[0].debt=0
  assert.equal(finishRound(pay,[]),null)
  r.players[0].energy++
  assert.deepEqual(finishRound(r.players,[]),['c'])
})

test('loan expiry pays nobody, but lethal damage to a debtor earns a kill',()=>{
  const ps=table('abc')
  Object.assign(ps[1],{debt:1,due:1})
  for(const [attack,expected] of [['gun',4],['long',4],['laser',5]]){
    const r=resolve(ps,4,{a:play(attack,'b'),b:play('duck'),c:play('duck')})
    assert.equal(r.players[1].hp,0)
    assert.equal(energy(r).a,expected)
  }
})

test('simultaneous eliminations pay both attackers without breaking a draw',()=>{
  const r=resolve(table('ab'),3,{a:play('cannon','b'),b:play('cannon','a')})
  assert.deepEqual(energy(r),{a:3,b:3})
  assert.deepEqual(r.winners,[])
})


test('winning a contested kill only queues one choice for a surviving debtor',()=>{
  const ps=table('abc')
  Object.assign(ps[0],{debt:1,due:2})
  const r=resolve(ps,4,{a:play('gun','c'),b:play('tank'),c:play('charge')})
  assert.deepEqual(r.contests,[{victim:'c',contenders:['a','b']}])
  assert.equal(r.players[0].hp,0)
  assert.equal(r.pending.length,0)
  const won=resolve(ps,4,{a:play('gun','c'),b:play('blunt','c'),c:play('charge')})
  creditKill(won.players[0],won.players[2],play('gun','c'),won.kills,won.logs,won.pending)
  assert.deepEqual(won.kills,{a:1})
  assert.deepEqual(won.pending,[{player:'a',victim:'c'}])
  assert.equal(energy(won).a,4)
  assert.equal(won.players[0].debt,1)
})

test('one reward clears every outstanding debt, with no extra charge on the last turn',()=>{
  for (const debt of [.25,.5,1,1.5,2]){
    const ps=table('abc')
    const p=ps[0]
    p.due=0;p.debt=debt
    const log=applyReward(p,'pay')
    assert.deepEqual([p.energy,p.debt,p.due],[5+Math.max(0,1-debt),0,0])
    assert.ok(log.includes('还清全部债务'))
    finishRound(ps,[])
    assert.equal(p.hp,1)
  }
})
