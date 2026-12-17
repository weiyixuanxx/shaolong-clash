import {test} from 'node:test'
import assert from 'node:assert/strict'
import {allCards, botMove, cards, cardsFor, eventText, invalid, modes, player, resolve, skillText, slots} from '../lib/engine.ts'

const table=(ids,mode='classic')=>Array.from(ids,(id,i)=>({...player(id,id,i,false,mode),energy:5}))
const hand=(card,...targets)=>({card,targets})
const hp=r=>r.players.map(p=>p.hp)
const fee=r=>r.players.map(p=>p.energy)

test('all aimed slots must be legal. A single legacy target fills the hand',()=>{
  const ps=table('abcd')
  assert.deepEqual(slots('combo'),['枪','刀'])
  assert.deepEqual(slots('duoCombo'),['枪①','枪②','刀'])
  for (const [id,n] of [['dual',2],['combo',2],['triple',3],['four',4],['split',2]]) assert.equal(slots(id).length,n)
  for (const c of allCards()) assert.equal(slots(c.id).length>0,['one','dead'].includes(c.aim))
  for (const bad of [[],['b'],['b','a'],['b','z'],['b','c','d']]) {
    assert.ok(invalid(ps,'a',3,hand('combo',...bad)))
    assert.equal(invalid(ps,'a',3,hand('combo',...bad),true),'')
  }
  assert.equal(invalid(ps,'a',3,{card:'combo',target:'b'}),'')
  const moves={a:hand('triple','b','b','c'),b:hand('gun','a'),c:hand('gun','a'),d:hand('charge')}
  const r=resolve(ps,3,moves)
  assert.deepEqual(hp(r),[.5,1,1,1])
  assert.deepEqual(resolve([...ps].reverse(),3,moves).players.reverse(),r.players)
})

test('a split gun bounces while the other knife kills, and hooks strip only blades',()=>{
  const ps=table('abcd')
  const moves={a:hand('combo','b','c'),b:hand('reflect'),c:hand('reflect'),d:hand('charge')}
  const r=resolve(ps,3,moves)
  assert.deepEqual(hp(r),[1,1,0,1])
  assert.deepEqual(r.players[1].bounce,['a'])
  assert.deepEqual(r.kills,{a:1})
  const hook=resolve(ps,3,{...moves,d:hand('hook','a')})
  assert.deepEqual(hp(hook),[1,1,1,1])
  assert.deepEqual(hook.players[1].bounce,['a'])
  assert.equal(fee(hook)[3],5.5)
  const four=resolve(ps,3,{a:hand('four','b','b','c','d'),b:hand('charge'),c:hand('charge'),d:hand('duck')})
  assert.deepEqual(hp(four),[1,.5,.75,1])
})

test('two overlapping split hands cause a contest per victim, never per projectile',()=>{
  const ps=table('abcd')
  const moves={a:hand('dual','c','d'),b:hand('triple','d','c','c'),c:hand('charge'),d:hand('charge')}
  const r=resolve(ps,3,moves)
  assert.deepEqual(r.contests,[{victim:'c',contenders:['a','b']},{victim:'d',contenders:['a','b']}])
  assert.deepEqual(r.kills,{})
  assert.equal(r.winners,null)
  Object.assign(ps[0],{debt:1,due:1})
  const solo=resolve(ps,3,{...moves,b:hand('duck')})
  assert.deepEqual(solo.pending,[{player:'a',victim:'c'},{player:'a',victim:'d'}])
  assert.deepEqual(solo.kills,{a:2})
  assert.equal(solo.players[0].hp,1)
})

test('five modes separate the classic cards, seven heroes and full-mode expansion',()=>{
  assert.equal(Object.keys(modes).length,5)
  assert.equal(cardsFor('full').length,45)
  assert.equal(new Set(allCards().map(c=>c.id)).size,45)
  for (const mode of ['night','chaos','classic','hero']) {
    const ps=table('ab',mode)
    assert.deepEqual(cardsFor(mode),cards)
    assert.ok(invalid(ps,'a',2,hand('heal')))
    assert.equal(ps[0].hp,1)
  }
  for(const mode of ['classic','full','night','chaos']){
    const ps=table('abcdefg',mode)
    assert.ok(ps.every(p=>p.hp===(mode==='full'?2:1)&&!skillText(p)))
    const r=resolve(ps,3,{a:hand('headset'),b:hand('blunt','a'),c:hand('headset'),d:hand('gun','e'),e:hand('headset'),f:hand('duck'),g:hand('charge')})
    assert.equal(r.players[0].hp,(mode==='full'?2:1)-(mode==='chaos'?.5:.25))
    assert.ok(r.players.every(p=>!p.talentUsed))
  }
  const ps=table('abcdefg','hero')
  assert.equal(new Set(ps.map(skillText)).size,7)
  assert.deepEqual(ps.map(p=>p.hp),[1,1,1,1,1.5,1,1])
  const moves={a:hand('charge'),b:hand('gun','e'),c:hand('headset'),d:hand('gun','g'),e:hand('charge'),f:hand('duck'),g:hand('duck')}
  const r=resolve(ps,3,moves,{a:'d',d:'reflect'})
  assert.deepEqual(hp(r),[1,1,1,1,0,1,1])
  assert.deepEqual(fee(r),[6.5,5,5.5,3.5,6,5.5,5])
  assert.deepEqual(r.players.filter(p=>p.talentUsed).map(p=>p.id),['a','c','d','f'])
})

test('Shaolong multiplies each attack after a clash and before armor, with flat drone bonus',()=>{
  const ps=table('abc','hero')
  const hit=(card,drone=false)=>resolve(ps,3,{a:hand('charge'),b:{...hand(card,'a'),drone},c:hand('duck')})
  assert.equal(hp(hit('blunt'))[0],.625)
  assert.equal(hp(hit('long'))[0],.25)
  ps[1].drone=true
  assert.match(hit('blunt',true).logs.join(' '),/1.375/)
  const split=resolve(ps,3,{a:hand('gun','b'),b:hand('dual','a','c'),c:hand('armor')})
  assert.deepEqual(hp(split),[1,1,0])
})

test('Liwen revives once on lethal damage, owes 0.5, may repay and cannot revive a second time',()=>{
  const ps=table('abcdefg','hero').slice(4)
  const hit={e:hand('gun','g'),f:hand('duck'),g:hand('charge')}
  const one=resolve(ps,3,hit)
  const w=one.players[2]
  assert.deepEqual([w.hp,w.debt,w.energy,w.due,w.talentUsed],[1,.5,0,3,true])
  assert.equal(one.kills.e,1)
  const two=resolve(one.players,4,{...hit,e:hand('duck')})
  assert.deepEqual([two.players[2].energy,two.players[2].debt],[.5,0])
  assert.equal(resolve(two.players,5,hit).players[2].hp,0)
  const grazed=resolve(one.players,4,{...hit,e:hand('blunt','g')}).players[2]
  assert.deepEqual([grazed.hp,grazed.debt,grazed.energy],[.75,0,.5])
  const nuke=resolve(ps,3,{...hit,e:hand('nuke')})
  assert.deepEqual(nuke.winners,['g'])
  assert.equal(nuke.players[2].hp,1)
})

test('hero HP and spent skills survive an external resurrection with no extra life loops',()=>{
  const ps=table('abcdefg','hero').slice(3)
  ps[1].hp=ps[3].hp=0
  ps[3].talentUsed=true
  const r=resolve(ps,2,{d:hand('revive','e'),f:hand('revive','g')})
  assert.deepEqual(hp(r),[1,1.5,1,1])
  assert.equal(r.players[3].talentUsed,true)
})

test('the expanded deck offers distinct economic, attack, defense, and utility effects',()=>{
  const ps=table('abc','full').map(p=>({...p,talentUsed:true}))
  const duel=(a,b,c=hand('headset'))=>resolve(ps,3,{a,b,c})
  const econ=duel(hand('rush'),hand('savings'))
  assert.deepEqual(fee(econ),[6.5,6.25,5])
  assert.deepEqual(hp(econ),[1.5,2,2])
  assert.deepEqual(hp(duel(hand('pulse'),hand('bubble'))),[2,2,1.5])
  assert.deepEqual(hp(duel(hand('combo','b','b'),hand('parry'))),[2,1,2])
  const split=duel(hand('split','b','c'),hand('charge'))
  assert.deepEqual(hp(split),[2,1.5,2])
  assert.deepEqual(split.players.map(p=>p.shocked),[false,true,false])
  ps[0].hp=1
  assert.deepEqual(hp(duel(hand('drain','b'),hand('charge'))),[1.5,1.25,2])
  assert.deepEqual(hp(duel(hand('heal'),hand('charge'))),[2,2,2])
  assert.deepEqual(hp(duel(hand('heal'),hand('jam','a'))),[1,2,2])
  assert.deepEqual(fee(duel(hand('steal','b'),hand('duck'))),[5.5,4,5])
  assert.deepEqual(fee(duel(hand('steal','b'),hand('duck'),hand('steal','b'))),[5,5,5])
  ps[0].drone=true
  assert.deepEqual(hp(duel({...hand('gun','b'),drone:true},hand('jam','a'))),[1,1,2])
  assert.deepEqual(hp(duel(hand('charge'),hand('laser','a'))),[0,2,2])
})

test('night warns, then executes economic or defensive players every third round without false claims',()=>{
  const ps=table('abc','night')
  const moves={a:hand('duck'),b:hand('charge'),c:hand('blunt','b')}
  assert.match(eventText('night',2),/倒计时 1/)
  assert.match(eventText('night',3),/即死/)
  assert.deepEqual(hp(resolve(ps,2,moves)),[1,.75,1])
  for (const round of [3,6,9]) {
    const r=resolve(ps,round,moves)
    assert.deepEqual(hp(r),[0,0,1])
    assert.deepEqual(r.kills,{})
    assert.deepEqual(r.winners,['c'])
    for (let i=0;i<30;i++) { const pick=botMove(ps,'c',round); assert.ok(['atk','skill'].includes(cards.find(c=>c.id===pick.card).group)) }
  }
})

test('four chaos events change actual outcomes, not only labels',()=>{
  const ps=table('ab','chaos')
  const play=round=>resolve(ps,round,{a:hand('blunt','b'),b:hand('charge')})
  assert.equal(new Set([1,2,3,4].map(r=>eventText('chaos',r))).size,4)
  assert.deepEqual(fee(play(1)),[5.5,6.5])
  assert.deepEqual(hp(play(2)),[1,1])
  assert.deepEqual(hp(play(3)),[1,.5])
  ps[0].hp=.25
  assert.deepEqual(hp(play(4)),[.75,1])
  assert.deepEqual(fee(play(5)),[5.5,6.5])
})

test('full-mode rebalance and full revival are isolated to that edition',()=>{
  const costs=mode=>['revive','tank','nuke'].map(id=>cardsFor(mode).find(c=>c.id===id).cost)
  assert.deepEqual(costs('full'),[2,2.5,6])
  assert.deepEqual(costs('classic'),[1,3,5])
  const ps=table('abc','full')
  ps[2].hp=0
  ps[2].talentUsed=true
  assert.ok(invalid(ps,'a',2,hand('nuke')))
  const r=resolve(ps,2,{a:hand('revive','c'),b:hand('duck')})
  assert.equal(r.players[0].energy,3)
  assert.equal(r.players[2].team,'a')
  assert.equal(r.players[2].hp,2)
  assert.equal(r.players[2].talentUsed,true)
})

test('Liwen also revives on debt expiry and bonus damage never leaks into classic play',()=>{
  const ps=table('abcdefg','hero').slice(4)
  Object.assign(ps[2],{debt:.5,due:1})
  const r=resolve(ps,4,{e:hand('duck'),f:hand('duck'),g:hand('duck')})
  assert.deepEqual([r.players[2].hp,r.players[2].debt,r.players[2].due,r.players[2].talentUsed],[1,.5,3,true])
  const clean=table('ab','classic')
  const standard=resolve(clean,3,{a:hand('charge'),b:hand('blunt','a')},{a:'b'})
  assert.equal(standard.players[0].hp,.75)
  assert.deepEqual(fee(standard),[6,5])
})

test('two guns break duck only when aimed at the same player, with one reward per victim',()=>{
  for(const mode of ['classic','full','night','hero','chaos']){
    const ps=table('abc',mode)
    ps[1].drone=true
    const actions={a:hand('dual','b','b'),b:hand('duck'),c:hand('duck')}
    const together=resolve(ps,2,actions)
    assert.equal(together.players[1].hp,0)
    assert.deepEqual(together.kills,{a:1})
    assert.deepEqual(together.contests,[])
    assert.ok(!together.logs.some(l=>l.includes('躲过了双枪')))
    const split=resolve(ps,2,{...actions,a:hand('dual','b','c')})
    assert.deepEqual(hp(split),ps.map(p=>p.hp))
    assert.deepEqual(split.kills,{})
    const one=resolve(ps,2,{...actions,a:hand('combo','b','b')})
    assert.deepEqual(hp(one),ps.map(p=>p.hp))
  }
})

test('two separate shooters can break duck, while unrelated knives do not receive credit',()=>{
  const ps=table('abcd')
  const moves={a:hand('combo','c','c'),b:hand('dual','c','d'),c:hand('duck'),d:hand('knife','c')}
  const r=resolve(ps,3,moves)
  assert.deepEqual(r.contests,[{victim:'c',contenders:['a','b']}])
  const other=resolve(ps,3,{...moves,a:hand('combo','d','c')})
  assert.equal(other.players[2].hp,1)
  assert.ok(!other.contests.some(c=>c.victim==='c'))
  const reflected=resolve(ps,3,{a:hand('gun','c'),b:hand('gun','c'),c:hand('reflect'),d:hand('charge')})
  assert.deepEqual(reflected.players[2].bounce,['a','b'])
  assert.equal(reflected.players[2].hp,1)
})

test('laser clashes subtract only mutually aimed pieces, with no credit for canceled damage',()=>{
  const pair={a:hand('laser','b'),b:hand('gun','a')}
  const ps=table('abc','full')
  assert.deepEqual(hp(resolve(table('ab'),3,pair)),[.5,1])
  assert.deepEqual(hp(resolve(table('ab'),3,{...pair,b:hand('laser','a')})),[1,1])
  for (const card of ['dual','combo']) {
    const moves={...pair,b:hand(card,'a','c'),c:hand('charge')}
    assert.deepEqual(hp(resolve(ps,3,moves)),[1.5,2,1])
    assert.deepEqual(hp(resolve(ps,3,{...moves,b:hand(card,'a','a')})),[.5,2,2])
  }
  const crossfire=resolve(table('abc'),3,{...pair,c:hand('gun','b')})
  assert.deepEqual(hp(crossfire),[.5,0,1])
  assert.deepEqual(crossfire.kills,{c:1})
  assert.deepEqual(crossfire.contests,[])
  assert.deepEqual(hp(resolve(ps,3,{...pair,c:hand('gun','a')})),[.5,2,2])
  assert.deepEqual(hp(resolve(ps,3,{...pair,b:hand('gun','c'),c:hand('charge')})),[2,1.5,1])
})

test('new lethal matchups ignore extra HP and passive drone protection, with a single bounty',()=>{
  for (const [attack,defense] of [['gun','blunt'],['blunt','loan'],['long','loan'],['four','armor']]) {
    const ps=table('ab','full')
    ps[1].drone=true
    const moves={a:{card:attack,target:'b'},b:defense==='blunt'?hand('blunt','a'):hand(defense)}
    const r=resolve(ps,4,moves)
    assert.deepEqual(hp(r),[2,0])
    assert.deepEqual(r.kills,{a:1})
    assert.deepEqual(resolve(ps.slice().reverse(),4,moves).players.reverse(),r.players)
  }
  const shared=resolve(table('abc'),3,{a:hand('blunt','b'),b:hand('loan'),c:hand('blunt','b')})
  assert.deepEqual(shared.contests,[{victim:'b',contenders:['a','c']}])
})

test('armor requires four connected blunt blades, even during double damage',()=>{
  const moves={a:hand('four','b','b','c','b'),b:hand('armor'),c:hand('charge')}
  assert.deepEqual(hp(resolve(table('abc'),3,moves)),[1,.75,.75])
  assert.deepEqual(hp(resolve(table('abc','chaos'),3,{
    a:hand('four','b','c','b','c'),b:hand('armor'),c:hand('armor')
  })),[1,.5,.5])
  for (const [attack,defense,fee] of [['four','armor',1],['blunt','loan',.25],['long','loan',1]]) {
    const r=resolve(table('abc'),3,{a:{card:attack,target:'b'},b:hand(defense),c:hand('hook','a')})
    assert.deepEqual(hp(r),[1,1,1])
    assert.deepEqual(r.kills,{})
    assert.equal(r.players[2].energy,5+fee)
  }
})

test('four blunt blades together kill a blunt wielder without stopping their locked attack',()=>{
  const ps=table('ab','full')
  const moves={a:hand('four','b','b','b','b'),b:hand('blunt','a')}
  const direct=resolve(ps,3,moves)
  assert.deepEqual(hp(direct),[1.75,0])
  assert.deepEqual(direct.kills,{a:1})
  assert.equal(direct.players[0].energy,5)
  assert.deepEqual(resolve(ps.slice().reverse(),3,moves).players.reverse(),direct.players)

  const other=resolve(table('abc'),3,{...moves,b:hand('blunt','c'),c:hand('loan')})
  assert.deepEqual(hp(other),[1,0,0])
  assert.deepEqual(other.kills,{a:1,b:1})

  const split=resolve(table('abc'),3,{...moves,a:hand('four','b','c','b','b'),c:hand('charge')})
  assert.deepEqual(hp(split),[.75,1,.75])
  assert.deepEqual(split.kills,{})
  const hooked=resolve(table('abc'),3,{...moves,c:hand('hook','a')})
  assert.deepEqual(hp(hooked),[.75,1,1])
  assert.deepEqual(hooked.kills,{})
  assert.equal(hooked.players[2].energy,6)

  const shared=resolve(table('abc','full'),3,{...moves,c:hand('gun','b')})
  assert.deepEqual(shared.contests,[{victim:'b',contenders:['a','c']}])
  assert.deepEqual(shared.kills,{})
})

test('two guns and one knife work independently and charge exactly 2.5 in every mode',()=>{
  for (const mode of Object.keys(modes)) {
    const ps=table('abcd',mode)
    const shot=hand('duoCombo','b','b','c')
    ps[0].energy=2
    assert.ok(invalid(ps,'a',4,shot))
    ps[0].energy=2.5
    assert.equal(invalid(ps,'a',4,shot),'')
    assert.ok(invalid(ps,'a',4,hand('duoCombo','b','b')))
    const moves={a:shot,b:hand('duck'),c:hand('reflect'),d:hand('shield')}
    const r=resolve(ps,4,moves)
    assert.equal(r.players[1].hp,0)
    assert.equal(r.players[2].hp,0)
    assert.deepEqual(r.kills,{a:2})
    assert.equal(r.players[0].energy,2)
    const split=resolve(ps,4,{...moves,a:hand('duoCombo','b','c','d')})
    assert.deepEqual(hp(split),ps.map(p=>p.hp))
    assert.deepEqual(split.players[2].bounce,['a'])
    assert.equal(split.players[0].energy,0)
  }
})

test('a hooked two-gun combo retains both shots, and each pair clashes separately',()=>{
  const ps=table('abcd','full')
  const moves={a:hand('duoCombo','b','c','d'),b:hand('laser','a'),c:hand('charge'),d:hand('hook','a')}
  const r=resolve(ps,4,moves)
  assert.deepEqual(hp(r),[2,1.5,1,2])
  assert.equal(r.players[3].energy,5.5)
  const allIn=resolve(ps,4,{...moves,a:{card:'duoCombo',target:'b'},b:hand('dual','a','a'),d:hand('duck')})
  assert.deepEqual(hp(allIn),[2,1,2,2])
  const spread=resolve(ps,4,{...moves,b:hand('charge'),d:hand('charge')})
  assert.deepEqual(hp(spread),[2,1,1,1])
})

test('any connected attack instantly kills a fresh borrower in every mode, before mitigation',()=>{
  for(const mode of Object.keys(modes)){
    const ps=table('ab',mode)
    ps[0].energy=8
    ps[1].drone=true
    for(const card of cardsFor(mode).filter(c=>c.group==='atk')){
      const a=card.aim==='all'?hand(card.id):{card:card.id,target:'b'}
      const r=resolve(ps,2,{a,b:hand('loan')})
      assert.equal(r.players[1].hp,0,mode+' / '+card.id)
      assert.deepEqual(r.kills,{a:1})
      assert.ok(!r.logs.some(line=>line.includes('巡飞弹抵挡了')))
    }
  }
})

test('only actual hits kill on loan, including a single detached blunt blade and a reflected shot',()=>{
  const ps=table('abc','full')
  ps[1].drone=true
  const moves={a:hand('four','b','c','c','c'),b:hand('loan'),c:hand('duck')}
  const hit=resolve(ps,4,moves)
  assert.deepEqual(hp(hit),[2,0,2])
  const removed=resolve(ps,4,{...moves,c:hand('hook','a')})
  assert.deepEqual(hp(removed),[2,2,2])
  assert.equal(removed.players[1].drone,true)
  const shared=resolve(ps,4,{...moves,a:hand('shock','b'),c:hand('laser','b')})
  assert.deepEqual(shared.contests,[{victim:'b',contenders:['a','c']}])
  assert.deepEqual(shared.kills,{})
  ps[0].bounce=['b']
  const reflected=resolve(ps,4,{...moves,a:hand('duck')})
  assert.deepEqual(hp(reflected),[2,0,2])
  assert.deepEqual(reflected.kills,{a:1})
})

test('shock pairs with facing blades before guns and cancels the lock with the last bolt',()=>{
  const ps=table('ab','full')
  for (const [card,shock,a,b,locked] of [
    ['gun','shock',2,1.5,false], ['dual','shock',2,.5,false],
    ['gun','split',2,2,false], ['combo','split',2,1.5,false],
    ['knife','shock',2,2,false], ['long','shock',2,2,false],
    ['combo','shock',2,1,false], ['duoCombo','shock',2,0,false],
    ['triple','shock',2,0,false], ['knife','split',1.5,2,true],
    ['triple','split',2,1,false], ['blunt','shock',1.5,2,true],
    ['four','shock',1.5,2,true]
  ]) {
    const moves={a:{card,target:'b'},b:{card:shock,target:'a'}}
    const r=resolve(ps,3,moves)
    assert.deepEqual(hp(r),[a,b],card+' vs '+shock)
    assert.equal(r.players[0].shocked,locked)
    assert.deepEqual(resolve(ps.slice().reverse(),3,moves).players.reverse(),r.players)
  }
})

test('a hook, a third shooter and independently aimed slots alter only their own shock pair',()=>{
  const ps=table('abc','full')
  const m={a:hand('knife','b'),b:hand('shock','a'),c:hand('hook','a')}
  const hooked=resolve(ps,4,m)
  assert.deepEqual(hp(hooked),[1.5,2,2])
  assert.equal(hooked.players[0].shocked,true)
  const extra=resolve(ps,4,{...m,c:hand('shock','a')})
  assert.deepEqual(hp(extra),[1.5,2,2])
  assert.equal(extra.players[0].shocked,true)
  const separate=resolve(ps,4,{...m,a:hand('combo','b','c'),c:hand('charge')})
  assert.deepEqual(hp(separate),[2,1.5,1])
  assert.equal(separate.players[0].shocked,false)
  const split=resolve(ps,4,{...m,a:hand('combo','c','b'),b:hand('split','a','c'),c:hand('charge')})
  assert.deepEqual(hp(split),[2,2,.5])
  assert.deepEqual(split.players.map(p=>p.shocked),[false,false,true])
  ps[1].drone=true
  const powered=resolve(ps,4,{...m,b:{...m.b,drone:true},c:hand('charge')})
  assert.deepEqual(hp(powered),[2,2,2])
  assert.equal(powered.players[0].shocked,false)
})

test('a facing gun absorbs only the returning shock and only the damage left earns a kill',()=>{
  const ps=table('abc')
  const m={a:hand('gun','b'),b:hand('shock','a'),c:hand('shock','a')}
  const r=resolve(ps,3,m)
  assert.deepEqual(hp(r),[.5,.5,1])
  assert.deepEqual(r.players.map(p=>p.shocked),[true,false,false])
  const other=resolve(ps,3,{...m,b:hand('shock','c'),c:hand('charge')})
  assert.deepEqual(hp(other),[1,0,.5])
  assert.deepEqual(other.players.map(p=>p.shocked),[false,false,true])
  ps[1].hp=.5
  const finish=resolve(ps,3,{...m,c:hand('charge')})
  assert.deepEqual(hp(finish),[1,0,1])
  assert.deepEqual(finish.kills,{a:1})
  assert.equal(finish.players[0].energy,5)
})

test('a hook leaves the gun to counter shock, with drone boost only on surviving hits',()=>{
  const ps=table('abc','full')
  ps[0].drone=ps[1].drone=true
  const r=resolve(ps,3,{a:{...hand('combo','b','b'),drone:true},b:{...hand('shock','a'),drone:true},c:hand('hook','a')})
  assert.deepEqual(hp(r),[2,.5,2])
  assert.equal(r.players[0].shocked,false)
  assert.deepEqual(r.droneShots.map(s=>s.boosted),[['b'],[]])
})
