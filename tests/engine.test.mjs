import {test} from 'node:test'
import assert from 'node:assert/strict'
import {applyReward, botMove, cards, creditKill, finishRound, invalid, player, resolve} from '../lib/engine.ts'

const make = (ids='ab', energy=5) => Array.from(ids, (id,index) => ({...player(id,id,index),energy}))
const move = (card,target) => target ? {card,target} : {card}
const duel = (a,b,ps=make(),round=3) => {
  const attack = (card,other) => move(card,cards.find(c=>c.id === card).aim === 'one' ? other : undefined)
  return resolve(ps,round,{a:attack(a,'b'),b:attack(b,'a')})
}
const hp = result => result.players.map(p=>p.hp)
const all = (list,c='duck') => Object.fromEntries(list.filter(p=>p.hp>0).map(p=>[p.id,move(c)]))

test('25 gestures, exact prices, group counts, starting state and legal targets',()=>{
  assert.equal(new Set(cards.map(c=>c.id)).size,25)
  assert.deepEqual(cards.map(c=>c.cost),[0,0,0,1,.5,0,2,1.5,2.5,1,1.5,1,1,3,3,1,5,0,0,1,0,0,0,1,1])
  assert.deepEqual(['econ','atk','def','skill'].map(g=>cards.filter(c=>c.group===g).length),[3,14,3,5])
  const ps = make('abc',0)
  const [p,b,c] = ps
  assert.deepEqual(p,player('a','a',0))
  assert.ok(invalid(ps,p.id,1,move('gun','b')))
  assert.ok(invalid(ps,p.id,1,move('constructor','b')))
  assert.ok(invalid(ps,p.id,1,move('blunt','a')))
  assert.ok(invalid(ps,p.id,1,move('blunt')))
  assert.equal(invalid(ps,p.id,1,move('blunt'),true),'')
  assert.ok(invalid(ps,p.id,1,move('charge','b')))
  assert.ok(invalid(ps,p.id,2,move('armor')))
  assert.equal(invalid(ps,p.id,3,move('armor')),'')
  p.energy = 1
  assert.ok(invalid(ps,p.id,1,move('revive'),true))
  c.hp = 0
  b.team = p.team
  assert.ok(invalid(ps,p.id,1,move('gun','b')))
  assert.ok(invalid(ps,p.id,1,move('gun','c')))
  assert.ok(invalid(ps,c.id,1,move('duck')))
  assert.equal(invalid(ps,p.id,1,move('revive','c')),'')
  assert.ok(invalid(ps,p.id,1,move('revive','b')))
  assert.throws(()=>resolve(ps,1,{}))
})

test('the opening round bans clip and loan, including previews, but both unlock on turn two',()=>{
  const ps=make('ab',0)
  for(const m of [move('loan'),move('clip','b')]){
    assert.ok(invalid(ps,'a',1,m))
    assert.ok(invalid(ps,'a',1,move(m.card),true))
    assert.throws(()=>resolve(ps,1,{a:m,b:move('charge')}))
    assert.equal(invalid(ps,'a',2,m),'')
    assert.equal(invalid(ps,'a',2,move(m.card),true),'')
  }
  assert.deepEqual(hp(duel('clip','charge',ps,2)),[1,.5])
})

test('two knives cancel one gun, odd knives leave half damage and extra knives still hit',()=>{
  for(const [card,opponent,health] of [
    ['knife','gun',[.5,1]],['triple','dual',[.5,1]],['combo','dual',[.5,1]],
    ['triple','gun',[1,0]],['triple','combo',[1,1]]
  ]) {
    assert.deepEqual(hp(duel(card,opponent)),health,card+' / '+opponent)
    assert.deepEqual(hp(duel(opponent,card)),[...health].reverse(),opponent+' / '+card)
  }
})

test('mutual weapon clashes cancel in pairs, unrelated attacks do not',()=>{
  for (const kind of ['gun','knife','long','blunt','dual','triple','combo','duoCombo']) assert.deepEqual(hp(duel(kind,kind)),[1,1])
  for (const [a,b,health] of [
    ['gun','long',[1,.5]],['gun','blunt',[1,0]],['knife','blunt',[1,0]],
    ['blunt','charge',[1,.75]],['blunt','laser',[.5,1]],['combo','gun',[1,0]],
    ['triple','knife',[1,0]],['four','blunt',[.75,0]],['four','charge',[1,0]]
  ]) assert.deepEqual(hp(duel(a,b)),health,a+' / '+b)
  const r = resolve(make('abc'),3,{a:move('gun','b'),b:move('knife','c'),c:move('charge')})
  assert.deepEqual(hp(r),[1,0,0])
  assert.deepEqual(r.winners,['a'])
  assert.deepEqual(hp(resolve(make('abc'),3,{a:move('four','b'),b:move('knife','c'),c:move('charge')})),[1,1,0])
})

test('armor absorbs once, while lethal counters ignore all mitigation',()=>{
  const r = resolve(make('abcd',0),3,{a:move('armor'),b:move('blunt','a'),c:move('blunt','a'),d:move('blunt','a')})
  assert.deepEqual(hp(r),[.75,1,1,1])
  assert.equal(r.players[0].energy,.5)
  assert.deepEqual(hp(duel('long','duck')),[1,.5])
  for (const [a,b] of [['long','armor'],['laser','duck'],['knife','reflect'],['combo','reflect'],['duoCombo','reflect'],['triple','reflect']]) {
    const ps=make()
    ps[1].drone=true
    assert.deepEqual(hp(duel(a,b,ps)),[1,0])
  }
})

test('duck, shield, tank, nuke and simultaneous resolution',()=>{
  for (const c of ['gun','knife','blunt','combo','four','triple']) assert.deepEqual(hp(duel(c,'duck')),[1,1])
  for (const c of ['gun','knife','blunt','dual','combo','duoCombo','four','triple','long','laser','shock']) {
    assert.deepEqual(hp(duel(c,'shield')),[1,1])
  }
  assert.deepEqual(hp(duel('cannon','shield')),[1,0])
  assert.deepEqual(hp(resolve(make('abcd'),3,{a:move('tank'),b:move('shield'),c:move('armor'),d:move('charge')})),[1,0,.5,0])
  assert.deepEqual(duel('cannon','cannon').winners,[])
  const r = duel('nuke','shield')
  assert.deepEqual(hp(r),[0,0])
  assert.deepEqual(r.winners,[])
  assert.equal(r.players[0].energy,1) // one opponent, no self credit
})

test('reflection goes off next round once per shooter and can be shielded',()=>{
  const r = resolve(make('abc'),3,{a:move('gun','b'),b:move('reflect'),c:move('dual','b')})
  assert.deepEqual(hp(r),[1,1,1])
  assert.deepEqual(r.players[1].bounce,['a','c'])
  const r2=resolve(r.players,4,{a:move('shield'),b:move('charge'),c:move('duck')})
  assert.deepEqual(hp(r2),[1,1,0])
  assert.deepEqual(r2.players[1].bounce,[])
  assert.deepEqual(hp(duel('laser','reflect')),[1,.5])
})

test('shock forces only the following turn, even after damage mitigation. Headset cancels it',()=>{
  const ps=make()
  ps[1].energy=0
  const r=duel('shock','charge',ps)
  assert.deepEqual(hp(r),[1,.5])
  assert.equal(r.players[1].shocked,true)
  assert.ok(invalid(r.players,'b',4,move('duck')))
  assert.equal(invalid(r.players,'b',4,move('blunt','a')),'')
  assert.equal(duel('duck','blunt',r.players,4).players[1].shocked,false)
  assert.equal(duel('shock','armor').players[1].shocked,true)
  for(const c of ['laser','shock','hook','clip']) {
    const x=duel(c,'headset')
    assert.deepEqual(hp(x),[1,1])
    assert.equal(x.players[1].shocked,false)
    assert.equal(x.players[0].energy,5-cards.find(k=>k.id===c).cost)
  }
})

test('loan starts immediately, credits 2 then spends new income against debt before granting surplus',()=>{
  assert.deepEqual(hp(duel('loan','blunt')),[0,1])
  let p=duel('loan','charge',make('ab',0),2).players
  assert.deepEqual([p[0].energy,p[0].debt,p[0].due],[2,2,3])
  assert.ok(invalid(p,'a',3,move('loan')))
  p=duel('charge','duck',p,3).players
  assert.deepEqual([p[0].energy,p[0].debt,p[0].due],[2,1,2])
  p=duel('armor','blunt',p,4).players
  assert.deepEqual([p[0].energy,p[0].debt,p[0].due,p[0].hp],[2,.5,1,1])
  p=duel('charge','duck',p,5).players
  assert.deepEqual([p[0].energy,p[0].debt,p[0].due,p[0].hp],[2.5,0,0,1])
})

test('unpaid debt expires after 3 later turns, unless the borrower has already won',()=>{
  let p=duel('loan','charge',make('ab',0),2).players
  p=duel('duck','charge',p,3).players
  p=duel('duck','charge',p,4).players
  assert.equal(p[0].due,1)
  assert.deepEqual(duel('duck','duck',p,5).winners,['b'])
  const final=duel('gun','charge',p,5)
  assert.deepEqual(final.pending,[{player:'a',victim:'b'}])
  assert.equal(final.winners,null)
  final.players[0].energy++
  assert.deepEqual(finishRound(final.players,[]),['a'])
})

test('clip and hook apply to the chosen player, including a third-party interception',()=>{
  const r=duel('clip','charge',make('ab',0))
  assert.deepEqual(hp(r),[1,.5])
  assert.deepEqual(r.players.map(p=>p.energy),[.5,1])
  for(const [c,energy] of [['knife',.5],['triple',1.5],['blunt',.25],['long',1],['four',1],['combo',.5],['duoCombo',.5]]) {
    const x=resolve(make('abc'),3,{a:move('hook','b'),b:move(c,'c'),c:move('charge')})
    assert.equal(x.players[0].energy,5+energy)
    assert.equal(x.players[2].hp,['combo','duoCombo'].includes(c)?0:1)
  }
})

test('drone requires manual activation on attack and defends automatically otherwise',()=>{
  const armed=duel('drone','blunt').players
  assert.equal(armed[0].drone,true)
  assert.equal(armed[0].hp,.75)
  assert.ok(invalid(armed,'a',4,move('drone')))
  assert.equal(duel('duck','gun',armed).players[0].drone,true)
  assert.deepEqual(hp(duel('blunt','charge',armed)),[.75,.75])
  assert.equal(duel('blunt','duck',armed).players[0].drone,true)
  const fired=resolve(armed,4,{a:{card:'blunt',target:'b',drone:true},b:move('charge')})
  assert.equal(fired.players[0].drone,false)
  assert.deepEqual(hp(fired),[.75,0])
  assert.ok(invalid(armed,'a',4,{card:'duck',drone:true}))
  assert.deepEqual(hp(duel('charge','laser',armed)),[0,1])
  const p=duel('reflect','laser',armed).players
  assert.equal(p[0].drone,false)
  assert.equal(p[0].hp,.75)
  assert.deepEqual(hp(duel('reflect','laser',p)),[.25,1])
  assert.deepEqual(hp(duel('armor','gun',armed)),[.75,1])
})

test('revival joins teams, restores a fresh player, cannot target allies, shares victory',()=>{
  const ps=make('abc')
  ps[2].hp=0
  const r=resolve(ps,3,{a:move('revive','c'),b:move('duck')})
  assert.deepEqual(r.players[2],{...player('c','c',2),team:'a'})
  assert.ok(invalid(r.players,'a',4,move('knife','c')))
  const r2=resolve(r.players,4,{a:move('gun','b'),b:move('gun','c'),c:move('charge')})
  assert.deepEqual(hp(r2),[1,0,0])
  assert.deepEqual(r2.winners,['a','c'])
  const contested=resolve(ps,3,{a:move('revive','c'),b:move('revive','c')})
  assert.deepEqual(contested.players,ps)
})

test('all 576 card pairs are deterministic, do not mutate input and are independent of seat order',()=>{
  for(const left of cards) for(const right of cards) {
    const ps=make('abcd')
    ps[2].hp=ps[3].hp=0
    const initial=structuredClone(ps)
    const to=(c,live,dead)=>move(c.id,c.aim==='one'?live:c.aim==='dead'?dead:undefined)
    const moves={a:to(left,'b','c'),b:to(right,'a','d')}
    const first=resolve(ps,3,moves)
    const reverse=resolve([...ps].reverse(),3,moves)
    assert.deepEqual(first.players,reverse.players.reverse(),left.name+' '+right.name)
    assert.deepEqual(first.winners?.sort(),reverse.winners?.sort())
    assert.deepEqual(ps,initial)
    assert.ok(first.players.every(p=>p.hp>=0&&p.hp<=1&&p.energy>=0&&Number.isInteger(p.hp*4)))
  }
})

test('bots choose legal cards in both low-energy and constrained states',()=>{
  for (const n of [2,3,4,5,6]) {
    let ps=make('abcdef'.slice(0,n),0)
    ps[0].shocked=true
    for(let round=1;round<=30;round++) {
      const moves=all(ps)
      for(const id of Object.keys(moves)) {
        moves[id]=botMove(ps,id,round)
        assert.equal(invalid(ps,id,round,moves[id]),'')
      }
      const r=resolve(ps,round,moves)
      // Reproduce the room's reward phase before asking bots to play again.
      // A pending contest defers the victory check even with one team left.
      for (const {victim,contenders} of r.contests) {
        const winner=contenders[0]
        creditKill(r.players.find(p=>p.id===winner),r.players.find(p=>p.id===victim),
          moves[winner],r.kills,r.logs,r.pending)
      }
      for (const reward of r.pending)applyReward(r.players.find(p=>p.id===reward.player),'pay')
      if (r.winners!==null || ((r.pending.length||r.contests.length)&&finishRound(r.players,r.logs)!==null)) break
      ps=r.players
    }
  }
})

test('laser kills on the borrowing turn but later debt never makes blunt an instant kill',()=>{
  const ps=make('ab',1)
  assert.deepEqual(hp(duel('loan','laser',ps,2)),[0,1])
  ps[0].hp=.5
  let state=duel('loan','charge',ps,2)
  assert.deepEqual(state.kills,{})
  assert.deepEqual([state.players[0].hp,state.players[0].debt,state.players[0].due],[.5,2,3])
  state=duel('charge','blunt',state.players,3)
  assert.deepEqual([state.players[0].hp,state.players[0].debt,state.players[0].due],[.25,1,2])
  state=duel('charge','charge',state.players,4)
  assert.deepEqual([state.players[0].hp,state.players[0].debt,state.players[0].due],[.25,0,0])
  assert.deepEqual(state.kills,{})
  assert.equal(state.winners,null)
  assert.deepEqual(duel('charge','blunt',state.players,5).kills,{b:1})
})

test('all modes treat the same incoming damage equally whether in debt or debt-free',()=>{
  for(const mode of ['classic','hero','full','night','chaos']){
    for(const card of ['blunt','long','shock','gun','knife']){
      const ps=[player('a','甲',0,false,mode),player('b','乙',2,false,mode)]
      ps[1].energy=2
      const plain=duel('headset',card,ps,5)
      Object.assign(ps[0],{debt:2,due:3})
      const borrowed=duel('headset',card,ps,5)
      assert.deepEqual(hp(borrowed),hp(plain))
      assert.deepEqual(borrowed.kills,plain.kills)
    }
  }
})

test('long blade instantly kills a new borrower but only deals half a heart on later repayments',()=>{
  const fresh=duel('long','loan',make('ab',1),2)
  assert.deepEqual(hp(fresh),[1,0])
  assert.deepEqual(fresh.kills,{a:1})
  assert.equal(fresh.players[0].energy,1)
  const borrowed=duel('charge','loan',make('ab',0),2)
  const repayment=duel('long','charge',borrowed.players,3)
  assert.deepEqual(hp(repayment),[1,.5])
  assert.equal(repayment.players[1].debt,1)
  assert.deepEqual(repayment.kills,{})
})

test('a stored drone blocks normal shock damage but cannot prevent a fresh loan execution',()=>{
  const ps=make('ab',3)
  ps[0].hp=.5
  ps[0].drone=true
  const stunned=duel('charge','shock',ps)
  assert.deepEqual(hp(stunned),[.5,1])
  assert.equal(stunned.players[0].shocked,true)
  assert.match(stunned.logs.join(' '),/巡飞弹抵挡了 0.5 伤害，剩余伤害 0/)
  const borrowed=duel('loan','shock',ps)
  assert.deepEqual(hp(borrowed),[0,1])
  assert.match(borrowed.logs.join(' '),/借债当回合被命中.*巡飞弹挡不住秒杀/)
  assert.ok(!borrowed.logs.some(line=>line.includes('下回合只能攻击')))
  assert.match(duel('blunt','shock',ps).logs.join(' '),/巡飞弹不防御/)
  ps[0].drone=false
  assert.match(duel('drone','shock',ps).logs.join(' '),/刚挂巡飞弹/)
  ps[0].drone=true
  ps[1].drone=true
  const boosted=resolve(ps,4,{a:move('charge'),b:{...move('shock','a'),drone:true}})
  assert.match(boosted.logs.join(' '),/巡飞弹抵挡了 0.5 伤害，剩余伤害 1/)
  Object.assign(ps[0],{debt:2,due:3})
  assert.deepEqual(hp(duel('charge','shock',ps)),[.5,1])
})

test('drone flight snapshots use one destination per player and mark only shots that added damage',()=>{
  const ps=make('abcd')
  ps[0].drone=true
  const launch=(targets,defense)=>resolve(ps,4,{
    a:{card:'duoCombo',targets,drone:true},b:move(defense),c:move('duck'),d:move('charge')
  })
  const focus=launch(['b','b','b'],'charge')
  assert.deepEqual(focus.droneShots,[{player:'a',targets:['b'],boosted:['b']}])
  assert.ok(focus.logs.some(msg=>msg.includes('伤害 4')))
  assert.deepEqual(launch(['b','c','d'],'charge').droneShots,[{player:'a',targets:['b','c','d'],boosted:['b','d']}])
  assert.deepEqual(launch(['b','b','d'],'duck').droneShots,[{player:'a',targets:['b','d'],boosted:['d']}])
  assert.deepEqual(launch(['b','c','b'],'shield').droneShots,[{player:'a',targets:['b','c'],boosted:[]}])
  assert.equal(ps[0].drone,true)
})

test('clashes keep flight destinations but passive defense, jamming and nuclear rounds have no launches',()=>{
  const ps=make()
  ps[0].drone=ps[1].drone=true
  const clash=resolve(ps,4,{a:{card:'knife',target:'b',drone:true},b:{card:'shock',target:'a',drone:true}})
  assert.deepEqual(clash.droneShots,[{player:'a',targets:['b'],boosted:[]},{player:'b',targets:['a'],boosted:[]}])
  assert.deepEqual(hp(clash),[1,1])
  const passive=duel('charge','shock',ps)
  assert.equal(passive.players[0].drone,false)
  const attack={card:'gun',target:'b',drone:true}
  const jam=resolve(ps.map(p=>({...p,mode:'full'})),4,{a:attack,b:move('jam','a')})
  const nuke=resolve(ps,4,{a:attack,b:move('nuke')})
  for(const r of [passive,jam,nuke,duel('blunt','charge',ps)])assert.equal('droneShots' in r,false)
})

test('clip distinguishes repayment from a fresh loan, and cannot collect from a debtor who ducks',()=>{
  const ps=make('ab',0)
  Object.assign(ps[1],{debt:2,due:3})
  const pay=duel('clip','charge',ps)
  assert.deepEqual(hp(pay),[1,.5])
  assert.deepEqual(pay.players.map(p=>[p.energy,p.debt]),[[.5,0],[0,1]])
  assert.deepEqual(pay.kills,{})
  const duck=duel('clip','duck',ps)
  assert.deepEqual(duck.players.map(p=>[p.hp,p.energy]),[[1,0],[1,0]])
  ps[1].drone=true
  const protectedPay=duel('clip','charge',ps)
  assert.deepEqual(protectedPay.players.map(p=>[p.hp,p.energy,p.drone]),[[1,.5,false],[1,0,false]])
})

test('clip on armored charge pays without damage, armor consumption or a claim on another kill',()=>{
  const ps=make('abc',1)
  const table=card=>resolve(ps,3,{a:move('clip','b'),b:move('armor'),c:move(card,'b')})
  const both=table('clip')
  assert.deepEqual(both.players.map(p=>[p.hp,p.energy]),[[1,1.5],[1,1.5],[1,1.5]])
  const shot=table('gun')
  assert.deepEqual(hp(shot),[1,.5,1])
  const blade=table('long')
  assert.equal(blade.players[0].energy,1.5)
  assert.deepEqual(blade.kills,{c:1})
  assert.deepEqual(blade.contests,[])
})

test('a clip executes fresh loans even with a drone and 2 HP, while jamming stops the clip',()=>{
  const ps=make('abc',1).map(p=>({...p,mode:'full',hp:2}))
  ps[1].drone=true
  const turns={a:move('clip','b'),b:move('loan'),c:move('charge')}
  const r=resolve(ps,3,turns)
  assert.deepEqual(hp(r),[2,0,2])
  assert.equal(r.players[0].energy,3)
  assert.deepEqual(r.kills,{a:1})
  const jammed=resolve(ps,3,{...turns,c:move('jam','a')})
  assert.deepEqual(hp(jammed),[2,2,2])
  assert.equal(jammed.players[0].energy,1)
  assert.deepEqual(jammed.kills,{})
})
