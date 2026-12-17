import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cardsFor,invalid,player,resolve,slots} from '../lib/engine.ts'

const table=()=>[...'abcd'].map((id,i)=>({...player(id,id,i,false,'full'),energy:5,talentUsed:true}))
const move=(card,...targets)=>({card,targets})
const idle=move('duck')
function round(ps,a,b=idle,c=idle,d=idle) {
  const moves={a,b,c,d}
  const result=resolve(ps,3,moves)
  const reversed=resolve([...ps].reverse(),3,moves)
  assert.deepEqual(reversed.players.reverse(),result.players)
  return result.players
}

test('the ten new cards are exclusive to the full edition',()=>{
  const added=['overtime','recycle','echo','meteor','breaker','shell','umbrella','mirror','gift','tax']
  const deck=cardsFor('full')
  assert.equal(new Set(deck.map(c=>c.id)).size,45)
  for (const id of added) {
    assert.equal(deck.filter(c=>c.id===id).length,1)
    for (const mode of ['classic','night','chaos','hero']) {
      assert.equal(cardsFor(mode).some(c=>c.id===id),false)
    }
  }
})

test('红包 uses final damage, and 旧物回收 consumes the drone before defense or fails when jammed',()=>{
  const ps=table()
  assert.ok(invalid(ps,'a',1,move('overtime')))
  assert.equal(round(ps,move('overtime'))[0].energy,6.25)
  assert.equal(round(ps,move('overtime'),move('blunt','a'))[0].energy,5.25)
  assert.ok(invalid(ps,'a',3,move('recycle')))
  ps[0].drone=true
  assert.equal(round(ps,move('overtime'),move('blunt','a'))[0].energy,6.25)
  const a=round(ps,move('recycle'),move('blunt','a'))[0]
  assert.deepEqual([a.energy,a.drone,a.hp],[7,false,1.75])
  const jam=round(ps,move('recycle'),move('jam','a'))[0]
  assert.deepEqual([jam.energy,jam.drone],[5,false])
})

test('回声波 splits or stacks, 陨石 punishes a duck, 破盾锤 counters blue cards',()=>{
  const ps=table()
  assert.deepEqual(slots('echo'),['声波①','声波②'])
  const split=round(ps,move('echo','b','c'))
  assert.deepEqual(split.map(p=>p.hp),[2,1.25,1.25,2])
  assert.equal(round(ps,move('echo','b','b'))[1].hp,0.5)
  assert.equal(round(ps,move('meteor','b'))[1].hp,0)
  assert.equal(round(ps,move('meteor','b'),move('shield'))[1].hp,2)
  assert.equal(round(ps,move('breaker','b'),move('shield'))[1].hp,0)
  assert.equal(round(ps,move('breaker','b'),move('charge'))[1].hp,1.5)
})

test('铁壁 and 镜像 cap their reductions once per turn, 隔电伞 prevents shock while earning only once',()=>{
  const ps=table()
  const wall=round(ps,move('shell'),move('meteor','a'),move('knife','a'))[0]
  assert.deepEqual([wall.hp,wall.energy],[1,4.25])
  const mirror=round(ps,move('mirror'),move('shock','a'),move('laser','a'))[0]
  assert.deepEqual([mirror.hp,mirror.energy],[1.75,5.5])
  assert.equal(round(ps,move('mirror'))[0].energy,4.5)
  const umbrella=round(ps,move('umbrella'),move('shock','a'),move('laser','a'),move('split','a','a'))[0]
  assert.deepEqual([umbrella.hp,umbrella.energy,umbrella.shocked],[2,5.5,false])
})

test('能量包 accepts teammate targets, 过路费 rewards reads of attack cards, and both obey jam',()=>{
  const ps=table()
  ps[0].hp=1
  ps[1].team=ps[0].team
  assert.ok(invalid(ps,'a',3,move('gift','a')))
  assert.ok(invalid(ps,'a',3,move('tax','b')))
  const gifts=round(ps,move('gift','b'),move('charge'),move('gift','b'))
  assert.deepEqual(gifts.map(p=>p.energy),[4.5,7,4.5,5])
  assert.equal(gifts[0].hp,1.75)
  const jammed=round(ps,move('gift','b'),idle,move('jam','a'))
  assert.equal(jammed[0].hp,1)
  assert.equal(jammed[1].energy,5)
  assert.equal(round(ps,move('tax','c'),idle,move('gun','d'))[0].energy,6.5)
  assert.equal(round(ps,move('tax','c'),idle,move('gun','d'),move('jam','a'))[0].energy,5)
  assert.equal(round(ps,move('tax','c'))[0].energy,5)
})
