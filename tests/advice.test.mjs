import {test} from 'node:test'
import assert from 'node:assert/strict'
import {recommendTargets,player} from '../lib/engine.ts'

const table = ids => Array.from(ids,(id,index)=>({...player(id,id,index),energy:3}))
const aim = (ps,moves,fixed=[]) => {
  const before=structuredClone({ps,moves,fixed})
  const result=recommendTargets(ps,'a',3,moves,fixed)
  assert.deepEqual({ps,moves,fixed},before,'a preview must not modify any live state')
  return result
}

test('a gun avoids duck and reflect while a laser seeks a charging opponent',()=>{
  const ps=table('abcd')
  assert.deepEqual(aim(ps,{a:{card:'gun',target:'b'},b:{card:'duck'},c:{card:'reflect'},d:{card:'charge'}}),['d'])
  assert.deepEqual(aim(ps,{a:{card:'laser'},b:{card:'headset'},c:{card:'charge'},d:{card:'armor'}}),['c'])
})

test('a hook can take all three knives, but stopping a lethal incoming knife comes first',()=>{
  const ps=table('abcd')
  const moves={a:{card:'hook'},b:{card:'knife',target:'d'},c:{card:'triple',targets:['d','d','d']},d:{card:'duck'}}
  assert.deepEqual(aim(ps,moves),['c'])
  moves.b.target='a'
  assert.deepEqual(aim(ps,moves),['b'])
})

test('three knives spread lethal hits and preserve a manually assigned slot',()=>{
  const ps=table('abcde')
  const moves={a:{card:'triple',targets:['b','b','b']},b:{card:'duck'},c:{card:'charge'},d:{card:'charge'},e:{card:'charge'}}
  assert.deepEqual(aim(ps,moves).sort(),['c','d','e'])
  const result=aim(ps,moves,['','b',''])
  assert.equal(result[1],'b')
  assert.equal(new Set(result).size,3)
  assert.ok([result[0],result[2]].every(id=>['c','d','e'].includes(id)))
})

test('attacks exclude allies and eliminated seats, while revival can select a fallen player',()=>{
  const ps=table('abcd')
  ps[1].team=ps[0].team
  ps[2].hp=0
  const moves={b:{card:'charge'},d:{card:'duck'}}
  assert.deepEqual(aim(ps,{...moves,a:{card:'gun'}}),['d'])
  assert.deepEqual(aim(ps,{...moves,a:{card:'revive'}}),['c'])
})

test('a changed public attack line makes one of two shots switch to self-defense',()=>{
  const ps=table('abcde').map(p=>({...p,mode:'full',hp:p.id==='d'?2:1}))
  const moves={a:{card:'dual',targets:['b','c']},b:{card:'charge'},c:{card:'charge'},d:{card:'gun',target:'e'},e:{card:'duck'}}
  assert.deepEqual(aim(ps,moves).sort(),['b','c'])
  moves.d.target='a'
  const next=aim(ps,moves)
  assert.ok(next.includes('d'))
  assert.ok(next.includes('b')||next.includes('c'))
})

test('auto aim can focus both guns to break a duck without wasting one on a shield',()=>{
  const ps=table('abc')
  const moves={a:{card:'dual'},b:{card:'duck'},c:{card:'shield'}}
  assert.deepEqual(aim(ps,moves),['b','b'])
})

test('aim previews use the same loan, armor and laser matchups as combat',()=>{
  const ps=table('abc')
  for (const card of ['blunt','long']) assert.deepEqual(aim(ps,{a:{card},b:{card:'charge'},c:{card:'loan'}}),['c'])
  assert.deepEqual(aim(ps,{a:{card:'four'},b:{card:'armor'},c:{card:'duck'}}),['b','b','b','b'])
  assert.deepEqual(aim(ps,{a:{card:'laser'},b:{card:'gun',target:'a'},c:{card:'charge'}}),['b'])
})

test('two guns break duck and the knife can choose an earlier seat for reflect',()=>{
  const ps=table('abc')
  const moves={a:{card:'duoCombo'},b:{card:'reflect'},c:{card:'duck'}}
  for(const fixed of [[],['c','',''],['','c',''],['','','b']]){
    assert.deepEqual(aim(ps,moves,fixed),['c','c','b'])
  }
})
