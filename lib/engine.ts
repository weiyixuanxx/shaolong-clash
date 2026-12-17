/** Shared round rules. All values are in actual points (multiples of 0.125). */
export type Mode = 'classic'|'hero'|'full'|'night'|'chaos'
export const modes:Record<Mode,{name:string,desc:string}> = {
  classic:{name:'经典版',desc:'1 生命 · 25 张牌，攒气、出招、猜拳夺点。'},
  hero:{name:'英雄版',desc:'经典 25 张牌 · 1 点基础生命，七位英雄各有专属技能。'},
  full:{name:'完全版',desc:'2 点生命 · 45 张牌，无英雄技能。复活 2 点，坦克 2.5 点，核弹 6 点。'},
  night:{name:'黄龙之夜',desc:'1 生命 · 每逢第 3、6、9… 回合，打出经济或防御牌立即暴毙。'},
  chaos:{name:'欢乐大乱斗',desc:'1 生命 · 金币雨、棉花糖护体、钝刀狂欢、集体回血轮番上场。'}
}
export type Player = {
  mode?: Mode, talentUsed?: boolean,
  id: string, name: string, avatar: number, bot: boolean, hp: number, energy: number,
  team: string, drone: boolean, debt: number, due: number, shocked: boolean, bounce: string[]
}
export type Move = { card: string, target?: string, targets?: string[], drone?: boolean }
export type Card = {
  id: string, name: string, group: 'econ'|'atk'|'def'|'skill',
  cost: number, minRound?: number, aim: 'none'|'one'|'dead'|'all', desc: string
}
export type Contest = { victim: string, contenders: string[] }
export type PendingReward = {player:string, victim:string}
export type DroneShot = {player:string; targets:string[]; boosted:string[]}
export type Result = { droneShots?: DroneShot[], pending: PendingReward[], players: Player[], logs: string[], winners: string[] | null,
  contests: Contest[], kills: Record<string,number> }

export const characterNames = ['黄龙','少龙','教授','枪王','领袖','主席','力文']

export const cards: Card[] = [
  {id:'charge', name:'上膛', group:'econ', cost:0, aim:'none', desc:'获得 1 点。欠债时优先还债。'},
  {id:'loan', name:'借债', group:'econ', cost:0, aim:'none', minRound:2, desc:'第 2 回合起借 2 点。借债当回合被任何攻击命中即死，夹子也能秒杀，巡飞弹挡不住。3 回合内还清或获胜，击杀可清债。'},
  {id:'armor', name:'铁甲上膛', group:'econ', cost:0, aim:'none', minRound:3, desc:'第 3 回合起可用。抵挡 0.5 伤害，获得 0.5 点。被夹不掉血。长刀或四钝刀集火可秒杀。'},
  {id:'gun', name:'开枪', group:'atk', cost:1, aim:'one', desc:'造成 1 伤害，秒杀钝刀。对拼时一把小刀抵 0.5，两把抵一枪。与电击或激光炮对拼，对方掉 0.5，自己无伤。'},
  {id:'knife', name:'小刀', group:'atk', cost:0.5, aim:'one', desc:'造成 1 伤害，秒杀反弹。对拼时可抵消一发电击，与枪对拼会受伤。'},
  {id:'blunt', name:'钝刀', group:'atk', cost:0, aim:'one', desc:'造成 0.25 伤害，秒杀本回合出借债的人。对拼时无法抵挡其他武器，被枪击中即死，四钝刀集火也能秒杀。'},
  {id:'dual', name:'双枪', group:'atk', cost:2, aim:'one', desc:'共造成 2 伤害。两枪集火击杀趴下。对拼三刀或单枪刀时，双枪方无伤，对方掉 0.5 生命。'},
  {id:'combo', name:'单枪刀', group:'atk', cost:1.5, aim:'one', desc:'一枪加一把小刀，共造成 2 伤害。对拼双枪时自己掉 0.5 生命。'},
  {id:'duoCombo', name:'双枪刀', group:'atk', cost:2.5, aim:'one', desc:'两枪加一把小刀，共造成 3 伤害，可分别选人。两枪集火击杀趴下，小刀秒杀反弹。'},
  {id:'four', name:'四钝刀', group:'atk', cost:1, aim:'one', desc:'目标未出攻击牌时每把造成 0.25 伤害。四把集中命中可秒杀铁甲上膛或钝刀。无法抵挡伤害。'},
  {id:'triple', name:'三刀', group:'atk', cost:1.5, aim:'one', desc:'三把小刀共造成 3 伤害。对拼双枪时自己掉 0.5 生命。'},
  {id:'long', name:'长刀', group:'atk', cost:1, aim:'one', desc:'造成 0.5 伤害，能命中趴下，秒杀铁甲上膛和借债。对拼时可抵消一发电击。'},
  {id:'laser', name:'激光炮', group:'atk', cost:1, aim:'one', desc:'造成 0.5 伤害。与一枪对拼时自己掉 0.5，对方无伤。秒杀趴下和上膛，耳机可免疫。'},
  {id:'cannon', name:'炮', group:'atk', cost:3, aim:'one', desc:'造成 3 伤害，可击穿超防。'},
  {id:'tank', name:'坦克', group:'atk', cost:3, aim:'all', desc:'对除自己外的所有人造成 1 伤害，可击穿超防。'},
  {id:'shock', name:'电击', group:'atk', cost:1, aim:'one', desc:'造成 0.5 伤害，目标下回合只能攻击。对拼时一把小刀或长刀抵消一发电击。对拼一枪时自己掉 0.5。抵消后不限攻，耳机可免疫。'},
  {id:'nuke', name:'核弹', group:'atk', cost:5, aim:'all', desc:'所有人一同出局，包括自己。英雄版力文可触发复活。'},
  {id:'reflect', name:'反弹', group:'def', cost:0, aim:'none', desc:'挡住枪击，下回合对每名开枪者造成 1 伤害。遇小刀即死。'},
  {id:'duck', name:'趴下', group:'def', cost:0, aim:'none', desc:'躲开一枪、小刀和钝刀。同回合被两枪或更多枪集火，直接出局。长刀可命中，激光炮可秒杀。'},
  {id:'shield', name:'超防', group:'def', cost:1, aim:'none', desc:'抵消所有伤害，坦克、炮和核弹除外。'},
  {id:'clip', name:'夹子', group:'skill', cost:0, aim:'one', minRound:2, desc:'第 2 回合起可用。夹上膛或还债，目标受 0.5 伤害。夹铁甲上膛不扣血。以上均得 0.5 唐。夹借债直接击杀，得 1 唐，击杀奖励另算。'},
  {id:'hook', name:'钩子', group:'skill', cost:0, aim:'one', desc:'取消目标全部刀伤。钝刀 +0.25，小刀 +0.5，长刀 +1，三刀 +1.5，四钝刀 +1。单枪刀和双枪刀保留所有枪。'},
  {id:'headset', name:'耳机', group:'skill', cost:0, aim:'none', desc:'免疫夹子、钩子、电击与激光炮。'},
  {id:'revive', name:'六味地黄丸', group:'skill', cost:1, aim:'dead', desc:'复活一名已出局的玩家。对方成为你的队友，共享胜利。'},
  {id:'drone', name:'巡飞弹', group:'skill', cost:1, aim:'none', desc:'下回合起生效，仅一次。出非攻击牌自动抵挡 0.5 伤害，挡不住秒杀。选攻击牌后可点「发射巡飞弹」增伤 1，攻击时不防御。'},
]
// More HP makes cheap full revivals and mass effects especially valuable.
const fullCosts:Record<string,number>={revive:2,nuke:6,tank:2.5}
const fullCards:Card[] = [...cards.map(c=>{
  if(c.id==='shield') return {...c,desc:'抵消所有伤害，破盾锤、坦克、炮和核弹除外。'}
  return c.id in fullCosts?{...c,cost:fullCosts[c.id]}:c
}),
  {id:'rush',name:'加班费',group:'econ',cost:0,aim:'none',desc:'支付 0.5 生命，获得 1.5 点。欠债时或生命不足时不可用。'},
  {id:'savings',name:'存钱罐',group:'econ',cost:0,aim:'none',desc:'手中已有 2 点时获得 1.25 点，否则只获得 0.5 点。'},
  {id:'pulse',name:'脉冲波',group:'atk',cost:1.5,aim:'all',desc:'对全体对手各造成 0.5 伤害，不伤队友。'},
  {id:'drain',name:'吸血牙',group:'atk',cost:1.5,aim:'one',desc:'造成 0.75 伤害。命中且自身存活时回复 0.5 生命。'},
  {id:'split',name:'双闪电',group:'atk',cost:1.5,aim:'one',desc:'两束闪电各造成 0.5 伤害。对拼时一把小刀或长刀抵消一束，一枪可抵消两束。仍有闪电命中时，目标下回合只能攻击。耳机可免疫。'},
  {id:'bubble',name:'泡泡盾',group:'def',cost:0.5,aim:'none',desc:'抵挡总计 1 伤害，不抵挡秒杀。'},
  {id:'parry',name:'格挡',group:'def',cost:0,aim:'none',desc:'挡下所有刀伤，包括长刀、单枪刀和双枪刀的刀。'},
  {id:'heal',name:'急救包',group:'skill',cost:1,aim:'none',desc:'结算时若存活，回复 1 生命，上限 2。'},
  {id:'jam',name:'干扰器',group:'skill',cost:0.5,aim:'one',desc:'清除目标已挂的巡飞弹，取消其本回合除干扰器外的功能牌。'},
  {id:'steal',name:'顺手牵羊',group:'skill',cost:0.5,aim:'one',desc:'目标出牌后还剩至少 1 点时偷走 1 点。多人同时偷一人则都退费。'},
  {id:'overtime',name:'红包',group:'econ',cost:0,minRound:2,aim:'none',desc:'第 2 回合起可用。本回合未受伤获得 1.25 点，受伤只得 0.25 点。'},
  {id:'recycle',name:'旧物回收',group:'econ',cost:0,aim:'none',desc:'回收已挂的巡飞弹换取 2 点。被干扰器清除时回收失败。'},
  {id:'echo',name:'回声波',group:'atk',cost:1.5,aim:'one',desc:'两道声波各造成 0.75 伤害，可分开指向，也可集中攻击。'},
  {id:'meteor',name:'陨石',group:'atk',cost:2.5,aim:'one',desc:'对一人造成 2 伤害，趴下和反弹无效，超防能挡。'},
  {id:'breaker',name:'破盾锤',group:'atk',cost:1.5,aim:'one',desc:'对出防御牌的人造成 2 伤害，能击穿超防。对其余玩家造成 0.5 伤害。'},
  {id:'shell',name:'铁壁',group:'def',cost:0.75,aim:'none',desc:'抵挡总计 2 伤害，无法挡住秒杀。'},
  {id:'umbrella',name:'隔电伞',group:'def',cost:0,aim:'none',desc:'免疫电击、双闪电、激光炮。成功阻挡时获得 0.5 点，每回合限一次。'},
  {id:'mirror',name:'镜像',group:'def',cost:0.5,aim:'none',desc:'抵挡总计 0.75 伤害。成功减伤时获得 1 点，无法挡住秒杀。'},
  {id:'gift',name:'能量包',group:'skill',cost:0.5,aim:'one',desc:'送给另一名存活玩家 0.5 点，可选队友。自己存活则回复 0.75 生命。'},
  {id:'tax',name:'过路费',group:'skill',cost:0,aim:'one',desc:'指定一名对手，若对方出攻击牌，自己获得 1.5 点。'}
]
export function cardsFor(mode:Mode):Card[] { return mode === 'full' ? fullCards : cards }
export function allCards():Card[] { return fullCards }
const deck = new Map(fullCards.map(c => [c.id, c]))
export function slots(cardId:string):string[] {
  switch (cardId) {
    case 'combo': return ['枪','刀']
    case 'duoCombo': return ['枪①','枪②','刀']
    case 'dual': return ['枪①','枪②']
    case 'triple': return ['刀①','刀②','刀③']
    case 'four': return ['钝刀①','钝刀②','钝刀③','钝刀④']
    case 'split': return ['闪电①','闪电②']
    case 'echo': return ['声波①','声波②']
    default: {
      const card = deck.get(cardId)
      return card && (card.aim === 'one' || card.aim === 'dead') ? [card.name] : []
    }
  }
}
function targets(move:Move):string[] {
  return move.targets ?? (move.target ? slots(move.card).map(()=>move.target!) : [])
}
function isGunSlot(card:string,index:number){
  return card==='gun'||card==='dual'||(card==='combo'&&index===0)||(card==='duoCombo'&&index<2)
}
export function gunsAimedAt(moves:Record<string,Move>,id:string){
  let count=0
  for(const move of Object.values(moves)){
    targets(move).forEach((target,i)=>{if(target===id&&isGunSlot(move.card,i))count++})
  }
  return count
}
export function eventText(mode:Mode,round:number):string {
  if (mode === 'night') return round%3 ? '夜袭倒计时 '+(3-round%3)+' 回合 · 届时经济、防御即死' : '黄龙索命！本回合出经济或防御牌即死'
  if (mode === 'chaos') return ['金币雨 · 全员 +0.5 点','棉花糖护体 · 抵挡 0.25 伤害','钝刀狂欢 · 每把钝刀伤害翻倍','集体回血 · 存活者回复 0.5 生命'][(round-1)%4]
  return ''
}
const talents=['缴械 · 收取指定对手 0.5 点','强攻 · 攻击牌伤害 ×1.5','研究 · 首次出功能牌 +0.5 点','诈骗 · 明牌时展示一张假牌','统领 · 额外 0.5 生命，满血 1.5','号令 · 首次出防御牌 +0.5 点','再起 · 首次出局时复活，欠 0.5 点']
export function activeSkill(p:Player) {
  if (p.mode!=='hero') return
  if (p.avatar===0) return '缴械'
  if (p.avatar===3) return '诈骗'
}

export function skillText(p:Player):string {
  return p.mode === 'hero' ? (talents[p.avatar] ?? '') + (p.talentUsed?'（已使用）':activeSkill(p)?'（主动，每局一次）':'') : ''
}

export function maxHealth(mode:Mode,avatar:number) {
  return mode==='full'?2:mode==='hero'&&avatar===4?1.5:1
}

export function player(id:string, name:string, avatar:number, bot=false, mode:Mode='classic'): Player {
  return {id,name,avatar,bot,mode,hp:maxHealth(mode,avatar),energy:0,team:id,drone:false,debt:0,due:0,shocked:false,bounce:[]}
}

export function invalid(ps:Player[], id:string, round:number, move:Move, skipTarget=false):string {
  const p = ps.find(a => a.id === id)
  if (!p || p.hp <= 0) return '已出局，等待队友复活'
  const c = cardsFor(p.mode ?? 'classic').find(c=>c.id===move?.card)
  if (!c) return deck.has(move?.card)?'这张牌仅限完全版':'请选择手势'
  if (move.drone && (!p.drone || c.group !== 'atk')) return '只有攻击时可以主动启动已挂的巡飞弹'
  if (c.id === 'rush' && (p.hp<=0.5 || p.debt)) return '需要超过 0.5 生命且未欠债'
  if (p.shocked && c.group !== 'atk') return '受到电击，本回合只能攻击'
  if (c.id === 'loan' && p.debt > 0) return '请先还清欠债'
  if (c.minRound && round < c.minRound) return c.name + '从第 ' + c.minRound + ' 回合起可用'
  if (c.id === 'drone' && p.drone) return '已有巡飞弹'
  if (c.id === 'recycle' && !p.drone) return '还没有可回收的巡飞弹'
  if (p.energy < c.cost) return '点数不足，还差 ' + (c.cost - p.energy) + ' 点'
  if (c.aim === 'dead' || c.aim === 'one') {
    const dead = c.aim === 'dead'
    const matches = ps.filter(t => dead ? t.hp <= 0 : t.hp > 0 && (c.id==='gift' || t.team !== p.team) && t.id !== id)
    if (!matches.length) return dead ? '暂无可复活的玩家' : '没有可选对手'
    if (!skipTarget) {
      const list=targets(move)
      if (!Array.isArray(list) || list.length !== slots(c.id).length || Array.from(list).some(id=>!matches.some(t => t.id===id))) {
        return dead ? '请选择已出局的玩家' : c.id==='gift'?'请选择另一名存活玩家':'请为每一项选择对手'
      }
    }
  } else if (!skipTarget && (move.target || move.targets?.length)) return '这张牌无需指定目标'
  return ''
}

// A skill is independent of the real card and never changes its cost or legal targets.
export function skillProblem(ps:Player[],p:Player,round:number,value:string,real?:string) {
  const kind=activeSkill(p)
  if (!kind || !p.hp || p.talentUsed) return '本局无法再使用这个技能'
  if (value==='') return ''
  if (kind==='缴械') {
    return ps.some(t=>t.id===value && t.team!==p.team && t.hp>0)?'':'请选择存活的对手'
  }
  if (value===real) return '假牌不能和真牌相同'
  return invalid(ps,p.id,round,{card:value},true)
}

// Merge only those slots aiming at the same player. Counterplay is local to each pair.
type Part = {guns:number, blades:number, loose:number, flat:number}
type Play = {
  p: Player, card: Card, target?: string, parts: Map<string,Part>, jammed:boolean,
  shot?: DroneShot, bonus: number, income: number, damage: number, fatal: boolean, sources: Set<string>, heal:number
}
const hookValue = new Map([['knife',0.5],['triple',1.5],['combo',0.5],['duoCombo',0.5],['long',1],['blunt',0.25],['four',1]])
const hit = new Map([['laser',0.5],['cannon',3],['tank',1],['shock',0.5],['split',0.5],['pulse',0.5],['drain',0.75],['echo',0.75],['meteor',2],['breaker',0.5]])

function attackParts(ps:Player[],p:Player,card:Card,move:Move,round:number) {
  const parts = new Map<string,Part>()
  if (card.group !== 'atk') return parts
  const ids = card.aim === 'all'
    ? ps.filter(t=>t.hp>0 && t.id!==p.id && (card.id!=='pulse' || t.team!==p.team)).map(t=>t.id)
    : targets(move)
  ids.forEach((id,i)=>{
    const part=parts.get(id) ?? {guns:0,blades:0,loose:0,flat:0}
    if (isGunSlot(card.id,i)) part.guns++
    else if (card.id==='blunt' || card.id==='four') part.loose += p.mode==='chaos' && round%4===3 ? 0.5 : 0.25
    else if (hookValue.has(card.id)) part.blades++
    else part.flat += hit.get(card.id) ?? 0
    parts.set(id,part)
  })
  return parts
}

// Only active, mutually aimed pieces count. Blunt blades cannot absorb a laser.
function clashPower(card:string,part:Part) {
  return part.guns + part.blades * (card === 'long' ? 0.5 : 1) + part.flat
}

function weaponDamage(a:Play, b:Play, part:Part): number {
  const counter=b.parts.get(a.p.id)
  if (counter && (a.card.id === 'laser' || b.card.id === 'laser')) {
    return Math.max(0, clashPower(a.card.id,part) - clashPower(b.card.id,counter))
  }
  if (part.flat) return part.flat
  if (part.loose) {
    if (a.card.id === 'four') return b.card.group === 'atk' ? 0 : part.loose
    if (counter && b.card.id !== 'four' && (counter.loose || counter.guns || counter.blades || counter.flat)) return 0
    return part.loose
  }
  const netGuns = part.guns - (counter?.guns ?? 0)
  const netBlades = part.blades - (counter?.blades ?? 0)
  const shots = Math.max(0, netGuns - Math.max(0, -netBlades) * 0.5)
  const knives = Math.max(0, netBlades - Math.max(0, -netGuns) * 2)
  return shots + knives * (a.card.id === 'long' ? 0.5 : 1)
}

// Track actual hits, including delayed effects. A player can earn only one claim per victim.
function strike(source:Player, target:Play, damage:number, fatal=false) {
  target.damage += damage
  target.fatal ||= fatal
  if (source.team !== target.p.team && (damage > 0 || fatal)) target.sources.add(source.id)
}

// A single bounty can cancel the whole balance, even on its due turn.
// A fractional debt still leaves the unused fraction of the reward.
export function applyReward(owner:Player,choice:'pay'|'keep') {
  const paid=choice==='pay'?owner.debt:0
  owner.debt-=paid
  if (!owner.debt) owner.due=0
  owner.energy+=Math.max(0,1-paid)
  const label=paid?'还清全部债务（'+paid+' 点）'+(paid<1?'，余下 '+(1-paid)+' 点入账':''):'点数 +1'
  return owner.name+' 将击杀奖励用于'+label
}

// A contested award and an ordinary kill use the same repayment rule.
export function creditKill(p:Player, victim:Player, move:Move, kills:Record<string,number>, logs:string[], pending?:PendingReward[]) {
  kills[p.id] = (kills[p.id] ?? 0) + 1
  if (pending && p.hp > 0 && p.debt > 0) {
    pending.push({player:p.id,victim:victim.id})
    logs.push(p.name + ' 击杀 ' + victim.name + '，待选择清债或 +1 点')
    return
  }
  if (p.hp>0 && p.debt) {
    logs.push(applyReward(p,'pay'))
    return
  }
  p.energy++
  logs.push(p.name + ' 击杀 ' + victim.name + '，击杀奖励 +1 点')
}

function settleClaims(active:Play[], moves:Record<string,Move>, logs:string[]) {
  const contests:Contest[] = []
  const pending:PendingReward[] = []
  const kills:Record<string,number> = {}
  for (const {p:victim, sources} of active) {
    if (victim.hp > 0 || !sources.size) continue
    const contenders = [...sources].sort()
    if (contenders.length === 1) {
      const killer = active.find(t=>t.p.id===contenders[0])!.p
      creditKill(killer,victim,moves[killer.id],kills,logs,pending)
    } else {
      contests.push({victim:victim.id,contenders})
      logs.push(victim.name + ' 被合力击杀，猜拳决定 1 点奖励归属')
    }
  }
  return {contests,kills,pending}
}

/** Resolve exactly one set of sealed moves. No input mutation, time, or random tie-breakers. */
export function resolve(ps:Player[], round:number, moves:Record<string,Move>, skills:Record<string,string>={}):Result {
  return simulateRound(ps,round,moves,skills,false)
}

function simulateRound(ps:Player[], round:number, moves:Record<string,Move>, skills:Record<string,string>, preview:boolean):Result {
  const players = ps.map(p => ({...p, bounce:[] as string[], shocked:false}))
  const active:Play[] = []
  const logs:string[] = []
  const outcomes:string[] = []
  const rescues = new Map<string, Play[]>()
  for (const p of players) {
    if (p.hp <= 0) continue
    const move = moves[p.id]
    const error = invalid(ps,p.id,round,move,preview)
    if (error) throw new Error(p.name + ' · ' + error)
    const card = cardsFor(p.mode ?? 'classic').find(c=>c.id===move.card)!
    const bonus = Number(p.drone && card.group === 'atk' && move.drone === true)
    p.energy -= card.cost
    active.push({
      p, card, target:targets(move)[0], parts:attackParts(ps,p,card,move,round),
      bonus, income:0, damage:0, fatal:false, sources:new Set(), jammed:false, heal:0
    })
  }
  const plays = new Map(active.map(a => [a.p.id, a]))
  const bluff = active.find(a=>activeSkill(a.p)==='诈骗' && skills[a.p.id] &&
    !skillProblem(ps,a.p,round,skills[a.p.id],a.card.id))
  if (bluff) {
    bluff.p.talentUsed=true
    const fake=deck.get(skills[bluff.p.id])!
    logs.push(bluff.p.name+' 发动诈骗，明牌显示「'+fake.name+'」，实际打出「'+bluff.card.name+'」')
  }
  const nuclear = active.filter(a => a.card.id === 'nuke')
  if (nuclear.length) {
    for (const b of active) {
      for (const a of nuclear) strike(a.p,b,0,true)
      b.p.hp = 0
      b.p.drone = false
    }
    logs.push(nuclear.map(a => a.p.name).join('、') + ' 引爆核弹，全员出局！')
    const claims = settleClaims(active,moves,logs)
    for (const {p} of active) rise(p,logs)
    const winners = claims.contests.length || claims.pending.length ? null : finishRound(players,logs)
    return {players,logs,winners,...claims}
  }

  const stealers = new Map<string,Play[]>()
  for (const a of active) {
    if (a.card.id !== 'jam' || !a.target) continue
    const b=plays.get(a.target!)!
    b.jammed=true
    b.p.drone=false
    b.bonus=0
    logs.push(a.p.name+' 干扰了 '+b.p.name)
  }
  // Resolve theft from the post-cost balances, before any earnings are credited.
  for (const a of active) if (a.card.id==='steal' && !a.jammed && a.target) {
    stealers.set(a.target!,[...(stealers.get(a.target!) ?? []),a])
  }
  const balances = new Map(active.map(a=>[a.p.id,a.p.energy]))
  for (const [id,thieves] of stealers) {
    const target=plays.get(id)!.p
    if (thieves.length>1) {
      for (const thief of thieves) thief.p.energy+=thief.card.cost
      logs.push('多人同时偷取 '+target.name+'，退回点数')
    } else if (balances.get(id)!>=1) {
      target.energy--
      thieves[0].income=1
      logs.push(thieves[0].p.name+' 从 '+target.name+' 偷走 1 点')
    }
  }
  let droneShots: DroneShot[] | undefined
  // Establish every non-attack effect before matching any weapon. Read hooks from the original hand.
  for (const a of active) {
    const p = a.p
    const foe = plays.get(a.target ?? '')
    const name = p.name
    if (a.bonus) {
      // Snapshot distinct destinations before a clash can remove a piece.
      if (!preview) {
        a.shot = {player:p.id, targets:[...a.parts.keys()], boosted:[]}
        droneShots ??= []
        droneShots.push(a.shot)
      }
      p.drone=false
      logs.push(name + ' 启动巡飞弹，攻击伤害 +1')
    }
    if (a.jammed && a.card.group==='skill') continue
    switch (a.card.id) {
      case 'rush': p.hp-=0.5; a.income=1.5; break
      case 'savings': a.income=ps.find(t=>t.id===p.id)!.energy>=2?1.25:0.5; break
      case 'heal': a.heal=1; break
      case 'recycle':
        if (p.drone) {
          p.drone=false
          a.income=2
          logs.push(name+' 回收了巡飞弹')
        } else logs.push(name+' 的回收失败')
        break
      case 'tax':
        if (foe?.card.group==='atk') {
          a.income=1.5
          logs.push(name+' 从过路费获得 1.5 点')
        } else logs.push(name+' 的过路费落空')
        break
      case 'charge': a.income = 1; break
      case 'armor': a.income = 0.5; break
      case 'loan':
        p.energy += 2
        p.debt = 2
        p.due = 3
        logs.push(name + ' 借到 2 点，须在接下来 3 回合还清')
        break
      case 'clip':
        if (foe?.card.id === 'armor') {
          // No hit: preserve armor for incoming weapons and exclude the clip from kill claims.
          a.income = 0.5
          logs.push(name + ' 夹中 ' + foe.p.name + ' 的铁甲上膛，对方不掉血，夹子收益 +0.5 点')
        } else if (foe && (foe.card.id === 'charge' || foe.card.id === 'loan')) {
          // A hit on a fresh loan uses the same fatal-hit and kill-claim path as weapons.
          const loan = foe.card.id === 'loan'
          strike(p,foe,0.5)
          a.income = loan ? 1 : 0.5
          logs.push(name + ' 夹中 ' + foe.p.name + ' 的' + foe.card.name +
            (loan ? '，借债者直接出局' : '，造成 0.5 伤害') + '，夹子收益 +' + a.income + ' 点')
        } else logs.push(name + ' 的夹子落空')
        break
      case 'hook':
        if (foe && hookValue.has(foe.card.id)) {
          for (const part of foe.parts.values()) part.blades=part.loose=0
          a.income = hookValue.get(foe.card.id)!
          logs.push(name + ' 勾走了 ' + foe.p.name + ' 的刀，获得 ' + a.income + ' 点')
        } else logs.push(name + ' 的钩子落空')
        break
      case 'revive':
        if(!a.target)break
        rescues.set(a.target!, [...(rescues.get(a.target!) ?? []), a])
        break
    }
  }

  // Add gifts after all base incomes so that reversing the seating order has no effect.
  for (const a of active) if (a.card.id==='gift' && !a.jammed && a.target) {
    const recipient=plays.get(a.target!)!
    recipient.income+=0.5
    a.heal=0.75
    logs.push(a.p.name+' 给 '+recipient.p.name+' 送出 0.5 点')
  }
  function talent(a:Play,avatar:number) {
    const p=a.p
    if (p.mode!=='hero' || p.talentUsed || p.avatar!==avatar) return false
    logs.push(p.name+' 触发天赋 · '+skillText(p))
    p.talentUsed=true
    return true
  }
  for (const a of active) {
    if (a.p.mode==='chaos' && round%4===1) a.income+=0.5
    if (a.p.mode==='chaos' && round%4===0) a.heal+=0.5
    if (a.card.group==='skill' && talent(a,2)) a.income+=0.5
    if (a.card.group==='def' && talent(a,5)) a.income+=0.5
  }
  for (const prev of ps) {
    if (prev.hp <= 0) continue
    for (const id of prev.bounce) {
      const b = plays.get(id)
      if (!b) continue
      const protectedByShield = b.card.id === 'shield'
      if (!protectedByShield) strike(prev,b,1)
      logs.push(prev.name + ' 的反弹' + (protectedByShield ? '被超防挡下' : '命中 ' + b.p.name + '，造成 1 伤害'))
    }
  }

  // Count the final pieces aimed at each ducking player, regardless of sender.
  // Record every gun owner as a source, but only one bounty per victim.
  for(const b of active){
    if(b.card.id!=='duck')continue
    const guns=gunsAimedAt(moves,b.p.id)
    if(guns<2)continue
    for(const a of active)if(a.parts.get(b.p.id)?.guns)strike(a.p,b,0,true)
    logs.push(b.p.name+' 遭到 '+guns+' 枪集火，趴下被击破')
  }
  // Match intact blades after hooks, before dealing damage or applying shock.
  // Each target has its own pieces. Never pair a shot with a blade aimed elsewhere.
  for (const electric of active) {
    const kind = electric.card.id
    if (kind !== 'shock' && kind !== 'split') continue
    const unit = hit.get(kind)!
    for (const [id,bolts] of electric.parts) {
      const other = plays.get(id)
      const back = other?.parts.get(electric.p.id)
      if (!other || !back || (!back.blades && !back.guns)) continue
      // Pair blades first. A remaining bolt cancels half a point of gun damage
      // on this lane only, before hero multipliers and drone bonuses.
      const count = Math.min(back.blades,bolts.flat / unit)
      if (count) {
        back.blades -= count
        bolts.flat -= count * unit
        logs.push(other.p.name + ' 用 ' + count + ' 把刀抵消了 ' + electric.p.name + ' 的 ' + count + ' 发电击')
      }
      const blocked = Math.min(back.guns,bolts.flat)
      if (blocked) {
        back.guns -= blocked
        bolts.flat -= blocked
        logs.push(other.p.name + ' 的枪与 ' + electric.p.name + ' 的' + electric.card.name + '互相抵消 ' + blocked + ' 伤害')
      }
      if (!back.blades && !back.guns) other.parts.delete(electric.p.id)
      if (!bolts.flat) electric.parts.delete(id)
    }
  }
  const insulated=new Set<Play>()
  for (const a of active) {
    if (a.card.group !== 'atk') continue
    const kind = a.card.id
    for (const b of active) {
      const part=a.parts.get(b.p.id)
      if (!part) continue
      const defense = b.card.id
      const name = b.p.name
      if ((defense === 'headset' || defense === 'umbrella') && (kind === 'laser' || kind === 'shock' || kind === 'split')) {
        if (defense==='umbrella') insulated.add(b)
        logs.push(name + ' 用' + b.card.name + '免疫了' + a.card.name)
        continue
      }
      if (kind === 'shock' || kind === 'split') b.p.shocked = true
      if (defense === 'shield' && kind !== 'breaker' && kind !== 'tank' && kind !== 'cannon') {
        logs.push(name + ' 用超防挡住了' + a.card.name)
        continue
      }
      if (((defense === 'duck' || defense === 'charge') && kind === 'laser') ||
          (defense === 'blunt' && part.guns) ||
          ((defense === 'armor' || defense === 'blunt') && kind === 'four' && part.loose &&
            targets(moves[a.p.id]).filter(id=>id===b.p.id).length === 4) ||
          (defense === 'armor' && kind === 'long' && part.blades) ||
          (defense === 'reflect' && kind !== 'long' && part.blades)) {
        strike(a.p,b,0,true)
        logs.push(a.p.name + ' 用' + a.card.name + '秒杀了 ' + name)
        continue
      }
      if (defense === 'reflect' && part.guns) {
        b.p.bounce.push(a.p.id)
        logs.push(name + ' 挡下枪击，下回合反弹给 ' + a.p.name)
        continue
      }
      if (defense === 'duck' && kind !== 'long' && (part.guns || part.blades || part.loose)) {
        if (!part.guns || gunsAimedAt(moves,b.p.id)<2) logs.push(name + ' 趴下躲过了' + a.card.name)
        continue
      }
      const damage = kind==='breaker' && b.card.group==='def' ? 2 : defense === 'parry' ? part.guns + part.flat : weaponDamage(a,b,part)
      if (damage > 0) {
        const boosted=a.p.mode==='hero' && a.p.avatar===1
        const dealt=damage*(boosted?1.5:1)+a.bonus
        strike(a.p,b,dealt)
        a.shot?.boosted.push(b.p.id)
        if (kind==='drain') a.heal=0.5
        logs.push(a.p.name + ' 的' + a.card.name + '命中 ' + name + '，伤害 ' + dealt + (boosted?'（强攻）':''))
      } else if (kind === 'laser' && b.parts.has(a.p.id)) {
        logs.push(a.p.name + ' 的激光炮被 ' + name + ' 的' + b.card.name + '抵消')
      } else if (part.guns || part.blades || part.loose) {
        logs.push(a.p.name + ' 的' + a.card.name + '未造成伤害')
      }
    }
  }

  // Deduct total mitigation only once, even under focus fire. A newly placed drone is not yet active.
  for (const a of active) {
    const p = a.p
    const name = p.name
    let damage = a.damage
    // Test actual hits after hooks and clashes but before mitigation. Outstanding debt is unrelated.
    const loanHit = a.card.id === 'loan' && damage > 0
    if (loanHit) a.fatal = true
    if (!a.fatal && damage > 0 && a.card.id === 'armor') {
      damage = Math.max(0,damage-0.5)
      logs.push(name + ' 的铁甲抵挡了 ' + (a.damage - damage) + ' 伤害')
    }
    if (insulated.has(a)) a.income+=0.5
    if (!a.fatal && damage>0 && (a.card.id==='shell' || a.card.id==='mirror')) {
      const blocked=Math.min(damage,a.card.id==='shell'?2:0.75)
      damage-=blocked
      if (a.card.id==='mirror') a.income+=1
      logs.push(name+' 用'+a.card.name+' 抵挡了 '+blocked+' 伤害')
    }
    if (!a.fatal && damage>0 && a.card.id==='bubble') damage=Math.max(0,damage-1)
    if (!a.fatal && damage>0 && p.mode==='chaos' && round%4===2) damage=Math.max(0,damage-0.25)
    if (!a.fatal && damage > 0 && p.drone) {
      if (a.card.group === 'atk') {
        logs.push(name + ' 本回合出了攻击牌，巡飞弹不防御')
      } else {
        p.drone = false
        const blocked = Math.min(0.5,damage)
        damage -= blocked
        logs.push(name + ' 的巡飞弹抵挡了 ' + blocked + ' 伤害，剩余伤害 ' + damage)
      }
    }
    if (a.card.id === 'drone' && !a.jammed) {
      logs.push(name + (damage>0 ? ' 本回合刚挂巡飞弹，尚不能抵挡伤害' : ' 挂上巡飞弹，下回合起生效'))
      p.drone = true
    }
    if (a.card.id==='overtime') a.income+=(a.fatal || damage>0)?0.25:1.25
    p.hp = a.fatal ? 0 : Math.max(p.hp - damage, 0)
    if (p.hp>0 && p.mode==='night' && round%3===0 && (a.card.group==='econ' || a.card.group==='def')) {
      p.hp=0
      a.sources.clear()
      logs.push(name+' 被黄龙拖入黑夜，立即暴毙')
    }
    if (p.hp>0 && a.heal) {
      const gain=Math.min(maxHealth(p.mode??'classic',p.avatar)-p.hp,a.heal)
      if (gain>0) logs.push(name+' 回复 '+gain+' 生命')
      p.hp+=gain
    }
    if (p.shocked && p.hp>0) logs.push(name + ' 遭到电击，下回合只能攻击')
    if (loanHit) outcomes.push(name + ' 借债当回合被命中，直接出局' + (p.drone?'（巡飞弹挡不住秒杀）':''))
    else if (p.hp === 0) outcomes.push(name + ' 出局')
    else if (damage > 0) outcomes.push(name + ' 受伤，剩余 ' + p.hp + ' 生命')
    if (p.debt > 0 && a.card.id !== 'loan') {
      p.due--
      const paid = Math.min(a.income,p.debt)
      p.debt -= paid
      a.income -= paid
      if (p.debt === 0) p.due = 0
      if (paid && p.hp > 0) logs.push(name + ' 还债 ' + paid + ' 点，' + (p.debt ? '还欠 ' + p.debt + ' 点' : '已还清'))
    }
    p.energy += a.income
    if (a.income > 0 && p.hp > 0) logs.push(name + ' 获得 ' + a.income + ' 点')
  }

  // Transfer after ordinary income and debt servicing, before kill rewards.
  // Both sides have paid for their real cards, so a theft cannot invalidate a move.
  const collector=active.find(a=>activeSkill(a.p)==='缴械' && skills[a.p.id] &&
    !skillProblem(ps,ps.find(p=>p.id===a.p.id)!,round,skills[a.p.id]))
  if (collector) {
    const p=collector.p, other=plays.get(skills[p.id])!.p
    if (other.energy>=0.5) {
      other.energy-=0.5
      p.talentUsed=true
      const paid=collector.card.id==='loan'?0:Math.min(p.debt,0.5)
      p.debt-=paid
      if (!p.debt) p.due=0
      p.energy+=0.5-paid
      logs.unshift(p.name+' 发动缴械，从 '+other.name+' 收取 0.5 点'+(paid?'，其中 '+paid+' 点用于还债':''))
    } else logs.unshift(other.name+' 不足 0.5 点，'+p.name+' 保留缴械')
  }

  const bonuses:string[] = []
  const claims = settleClaims(active,moves,bonuses)
  for (const {p} of active) rise(p,outcomes)

  // Revival only selects someone down before this round. A simultaneous contest has no order advantage.
  for (const [id, rescuers] of rescues) {
    const target = players.find(p => p.id === id)!
    if (rescuers.length > 1) {
      for (const a of rescuers) a.p.energy += a.card.cost
      logs.push('多人同时复活 ' + target.name + '，复活失败并退回点数')
    } else {
      const ally = rescuers[0].p
      Object.assign(target, player(target.id,target.name,target.avatar,target.bot,target.mode), {team:ally.team})
      outcomes.push(ally.name + ' 复活了 ' + target.name + '，两人结盟')
    }
  }

  // A pending point can repay debt on the final turn. Do not decide survival or MVP yet.
  const winners = claims.contests.length || claims.pending.length ? null : finishRound(players,outcomes)
  const result:Result = {players,logs:[...bonuses,...outcomes,...logs],winners,...claims}
  if (droneShots) result.droneShots = droneShots
  return result
}

// Force a single comeback before the team victory check. A normal elimination
// still pays its bounty. Rejoining through a card does not recharge this talent.
function rise(p:Player,logs:string[]) {
  if (p.hp>0 || p.mode!=='hero' || p.avatar!==6 || p.talentUsed) return
  Object.assign(p,{hp:1,energy:0,drone:false,shocked:false,bounce:[],debt:0.5,due:3,talentUsed:true})
  logs.unshift(p.name+' 触发再起，满血复活，欠 0.5 点，3 回合内还清')
}

export function finishRound(players:Player[], outcomes:string[]) {
  const aliveTeams = () => new Set(players.filter(p => p.hp > 0).map(p => p.team))
  const beforeDebt = aliveTeams()
  for (const p of players) {
    if (p.hp > 0 && p.debt && p.due <= 0 && beforeDebt.size > 1) {
      p.hp = 0
      outcomes.push(p.name + ' 还债超期，出局')
      rise(p,outcomes)
    }
    if (p.hp === 0) {
      p.drone = p.shocked = false
      p.debt = p.due = 0
      p.bounce = []
    }
  }
  const teams = aliveTeams()
  const winners = teams.size > 1 ? null : players.filter(p => teams.has(p.team)).map(p => p.id)
  for (const p of players) {
    p.bounce = p.bounce.filter(id => players.some(t => t.id === id && t.hp > 0))
    if (winners) p.debt = p.due = 0
  }
  return winners
}

/** Weighted strategy uses only the public position before this round. */
export function botMove(ps:Player[], id:string, round:number):Move {
  const me = ps.find(p => p.id === id)
  if (!me || me.hp <= 0) throw new Error('出局玩家无需出牌')
  const foes = ps.filter(p => p.hp > 0 && p.team !== me.team)
  const fallen = ps.filter(p => p.hp <= 0)
  const returning = ps.filter(p => p.hp > 0 && p.bounce.includes(id)).length
  const danger = foes.filter(p => p.energy >= 0.5 || p.drone || p.shocked).length
  const forced = foes.some(p => p.shocked)
  const ready = foes.filter(p => p.energy >= 1).length
  const last = foes.length === 1
  const night = me.mode==='night' && round%3===0
  const urgent = me.debt > 0 && Math.ceil(me.debt) >= me.due
  const due = me.debt > 0 && me.due <= 1
  const needed = me.debt - (me.mode==='chaos' && round%4===1 ? 0.5 : 0)
  const possibleIncome:Record<string,number> = {charge:1,armor:0.5,savings:1.25,overtime:1.25,recycle:2,tax:1.5,hook:1.5,steal:1,mirror:1}
  const fragileSelf = me.hp <= 0.5
  const safe = danger === 0
  // A visible, lethal reflection calls for a guaranteed block, not a weighted guess.
  if (returning && returning>=me.hp && !night && !me.shocked && !due) {
    if (me.energy>=1) return {card:'shield'}
    if (me.mode==='full' && me.energy>=0.5) return {card:me.energy>=0.75?'shell':'bubble'}
    if (returning===1 && me.drone && round>=3) return {card:'armor'}
  }
  const choices:{weight:number,move:Move}[] = []
  const add = (card:string, weight:number, target?:Player) => {
    const group=deck.get(card)?.group
    if (night && (group==='econ' || group==='def')) return
    const move:Move = target ? {card,target:target.id} : {card}
    if (me.drone && group==='atk') move.drone=true
    // On the last debt turn, keep actions that can repay or earn a bounty.
    if (due && group!=='atk' && card!=='clip' && (possibleIncome[card]??0)<needed) return
    if (group==='atk' && (me.drone || night || (due && me.debt>1))) weight*=2
    if (weight > 0 && !invalid(ps,id,round,move)) choices.push({weight,move})
  }
  // Save enough points to threaten an opponent and pay obligations before the deadline.
  add('charge', urgent ? (safe ? 120 : 36) : me.energy < 0.5 ? (safe ? 65 : 20) : safe ? 12 : 3)
  add('armor', urgent && me.debt > 0.5 ? 0 : fragileSelf ? 55 : me.energy < 1 ? 34 : 7)
  add('loan', me.energy < 0.5 && safe && !returning && !fragileSelf ? 9 : 0)
  if (returning) add('shield', 80)
  if (danger && !urgent) {
    const crossfire = ready>=2 || foes.some(t=>t.energy>=2)
    add('duck', crossfire ? 4 : forced && !ready ? 55 : me.energy < 0.5 ? 24 : 10)
    add('reflect', crossfire ? 15 : ready ? 8 : 0)
    add('shield', forced && ready ? 52 : fragileSelf ? 24 : 4)
    add('headset', ready ? 3 : 0)
  }
  add('drone', safe ? 8 : 3)
  if (me.mode==='full') {
    add('rush',me.hp>=1.5 && safe ? 15:0)
    add('savings',me.energy>=2 ? 8:0)
    add('bubble',danger?12:0)
    add('parry',danger?6:0)
    add('heal',me.hp<=1?35:0)
    add('pulse',foes.length>1?30:0)
    add('overtime',safe?26:4)
    add('recycle',me.drone && urgent ? 125 : me.drone && me.energy<0.5 ? 12:0)
    add('shell',danger && !urgent?9:0)
    add('umbrella',ready?6:0)
    add('mirror',danger && !urgent?9:0)
    const ally=ps.find(t=>t.team===me.team && t.id!==id && t.hp>0)
    if (ally && me.hp<=1.25) add('gift',32,ally)
  }
  add('tank', foes.length >= 2 && !ps.some(t => t.team === me.team && t !== me && t.hp > 0) ? 122 : 0)
  for (const p of fallen) add('revive', (safe ? 28 : 13) / fallen.length, p)
  for (const t of foes) {
    const fragile = t.hp <= 0.25 || me.drone
    const weak = fragile || t.hp <= 0.5
    const factor = (fragile ? 1.4 : 1) / foes.length
    const attack = (card:string,score:number) => add(card, factor * score, t)
    if (me.mode==='full') {
      attack('split',12)
      attack('echo',t.hp<=1.5?17:7)
      attack('meteor',t.hp>1.5?42:16)
      attack('breaker',t.energy>=0.5 && !t.shocked?11:3)
      attack('tax',t.shocked?26:t.energy>=1?5:0)
      if (me.hp<=1 && me.energy<1) attack('gift',8)
      attack('drain',me.hp<=1.5 ? 26:4)
      attack('jam',t.drone?18:1)
      attack('steal',t.energy>=2?8:0)
    }
    attack('blunt', fragile ? 27 : me.energy < 0.5 ? 15 : 1)
    attack('knife', t.energy >= 1 ? 8 : 28)
    attack('gun', t.shocked && t.energy<1 ? 42 : t.energy >= 0.5 ? 22 : 10)
    attack('combo', 19)
    attack('duoCombo', foes.length>1 || t.energy>=2 ? 28 : 14)
    attack('dual', 19)
    attack('triple', 20)
    attack('four', t.energy < 0.5 ? 5 : 1)
    attack('long', round >= 3 && (weak || t.energy < 1) ? 14 : 3)
    attack('shock', weak ? 13 : 8)
    attack('laser', !t.shocked && t.energy < 0.5 ? 34 : weak || me.energy >= 1.5 ? 15 : 6)
    attack('cannon', last ? 90 : 45)
    if (!t.shocked && !night) attack('clip', t.energy < 0.5 ? 16 : 1)
    attack('hook', t.shocked && t.energy<1 ? 45 : t.energy===0.5 || t.shocked ? 9 : 1)
  }
  if (!choices.length) throw new Error('没有可用的手势')
  let x = Math.random() * choices.reduce((sum,item) => sum + item.weight,0)
  for (const c of choices) {
    x -= c.weight
    if (x < 0) return c.move
  }
  return choices[0].move
}

// Compare public outcomes using the same rules as settlement. Hidden skill choices
// never enter the preview. Empty public slots contribute no hit until assigned.
export function recommendTargets(ps:Player[], id:string, round:number, shown:Record<string,Move>, fixed:string[]=[]):string[] {
  const me=ps.find(p=>p.id===id), move=shown[id]
  if(!me || me.hp<=0 || !move) return []
  const n=slots(move.card).length
  if(!n)return []
  const legal=ps.filter(p=>!invalid(ps,id,round,{card:move.card,target:p.id})).map(p=>p.id)
  if(!legal.length)return []
  const locked=Array.from({length:n},(_,i)=>legal.includes(fixed[i])?fixed[i]:'')
  if(legal.length===1)return Array(n).fill(legal[0])
  const prior=targets(move)
  const trial={...shown}
  const vector=locked.slice()
  let best:string[]=[], high=-Infinity
  function score(){
    trial[id]={...move,target:vector[0],targets:vector}
    const next=simulateRound(ps,round,trial,{},true)
    const after=next.players.find(t=>t.id===id)!
    const contests=next.contests.filter(c=>c.contenders.includes(id))
    const claims=(next.kills[id]??0)+contests.reduce((sum,c)=>sum+1/c.contenders.length,0)
    let utility=claims*17
    // Survival comes before trading for points. Prefer a clean finish over a shared claim.
    if(after.hp>0){
      utility+=200+after.hp*38+after.energy*9-after.debt*8
      if(after.debt&&after.due<=0&&!next.kills[id]) utility-=contests.length?55:160
    }
    for(const p of next.players){
      if(p.id===id)continue
      if(p.team===me!.team){
        utility+=p.hp>0?46+17*p.hp+3*p.energy:0
      }else if(p.hp>0){
        utility-=25+14*p.hp+2*p.energy+(p.drone?6:0)
        if(p.shocked)utility+=3
        if(p.bounce.includes(id))utility-=42
      }
    }
    for(let i=0;i<n;i++)if(vector[i]===prior[i])utility+=0.02
    if(utility>high){high=utility;best=vector.slice()}
  }
  // Enumerate combinations instead of permutations for identical pieces.
  // At six seats, two interchangeable guns and one knife need at most 15 × 5 trials.
  function search(i:number,start:number){
    if(i===n){score();return}
    // A knife has its own full set of targets, even with either gun fixed.
    if(i>0 && isGunSlot(move.card,i)!==isGunSlot(move.card,i-1)) start=0
    if(locked[i]){search(i+1,start);return}
    for(let j=start;j<legal.length;j++){
      vector[i]=legal[j]
      search(i+1,j)
    }
  }
  if(prior.length===n&&prior.every((t,i)=>legal.includes(t)&&(!locked[i]||locked[i]===t))){
    prior.forEach((t,i)=>vector[i]=t)
    score()
  }
  search(0,0)
  return best
}
