import {test} from 'node:test'
import assert from 'node:assert/strict'
import {assignTarget,hitTarget,partIcon} from '../lib/aiming.ts'

const zones = [
  {id:'left',left:10,top:20,right:70,bottom:110},
  {id:'right',left:75,top:20,right:135,bottom:110},
  {id:'left',left:180,top:420,right:240,bottom:496},
]

test('each entity uses the art for its own part of the selected card',()=>{
  const cases={
    combo:['gun','knife'], duoCombo:['gun','gun','knife'], dual:['gun','gun'], triple:['knife','knife','knife'],
    four:['blunt','blunt','blunt','blunt'], split:['shock','shock'], echo:['echo','echo'],
    gun:['gun'], hook:['hook'], revive:['revive'], gift:['gift'], laser:['laser'],
  }
  for(const [card,expected] of Object.entries(cases)){
    assert.deepEqual(expected.map((_,slot)=>partIcon(card,slot)),expected,card)
  }
})

test('tap to split the combo, then drag the gun elsewhere without moving the knife',()=>{
  const empty=Object.freeze(['',''])
  const gun=assignTarget(empty,0,'left')
  assert.deepEqual(gun,{targets:['left',''],slot:1})
  const both=assignTarget(Object.freeze(gun.targets),gun.slot,'right')
  assert.deepEqual(both,{targets:['left','right'],slot:1})
  const redirected=assignTarget(Object.freeze(both.targets),0,'right')
  assert.deepEqual(redirected,{targets:['right','right'],slot:0})
  assert.deepEqual(both.targets,['left','right'])
})

test('dragging entities out of order selects the first empty slot and allows focus fire',()=>{
  let picks={targets:['','','',''],slot:0}
  for(const [slot,target,expected] of [[2,'a',0],[0,'a',1],[3,'a',1],[1,'a',1]]){
    picks=assignTarget(picks.targets,slot,target)
    assert.equal(picks.slot,expected)
  }
  assert.deepEqual(picks.targets,['a','a','a','a'])
  assert.deepEqual(assignTarget(picks.targets,2,'b'),{targets:['a','a','b','a'],slot:2})
  assert.deepEqual(assignTarget(['a'],0,'b'),{targets:['b'],slot:0})
})

test('direct hits take priority over the neighboring touch allowance',()=>{
  assert.equal(hitTarget(76,70,zones,12),'right')
  assert.equal(hitTarget(68,70,[...zones].reverse(),12),'left')
  assert.equal(hitTarget(100,70,zones,0),'right')
  assert.equal(hitTarget(20,70,[],12),undefined)
})

test('the touch allowance follows the visible edge, including at corners',()=>{
  assert.equal(hitTarget(8,52,zones,6),'left')
  assert.equal(hitTarget(8,52,zones,0),undefined)
  assert.equal(hitTarget(139,113,zones,6),'right')
  assert.equal(hitTarget(140,115,zones,6),undefined)
  assert.equal(hitTarget(40,230,zones,12),undefined)
})

test('avatar and quick-pick drops resolve to the same player, a miss preserves prior targets',()=>{
  let picks={targets:['',''],slot:0}
  const drag=(slot,x,y)=>{
    const id=hitTarget(x,y,zones,8)
    if(id!==undefined)picks=assignTarget(picks.targets,slot,id)
  }
  drag(1,32,45)
  drag(0,88,42)
  assert.deepEqual(picks,{targets:['right','left'],slot:0})
  drag(1,139,310)
  assert.deepEqual(picks,{targets:['right','left'],slot:0})
  drag(0,211,443)
  assert.deepEqual(picks,{targets:['left','left'],slot:0})
})
