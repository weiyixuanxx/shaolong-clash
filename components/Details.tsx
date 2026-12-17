"use client"
import {Liwen} from "./Liwen"
import { GameImage } from "./GameImage"
import {useState, type ReactNode, useRef, useEffect} from 'react'
import { X, ShieldCheck, Zap, BadgeDollarSign, Swords, BookOpen, History, Layers, Users, Heart, Scale } from 'lucide-react'
import { cards, allCards, cardsFor, slots, modes, characterNames, player, skillText, activeSkill, eventText, type Mode, type Card } from '../lib/engine'
import type {View} from '../lib/room'
import CardArt from './CardArt'

export const groups = {
  econ: {title:'经济', icon:BadgeDollarSign}, atk: {title:'攻击', icon:Swords},
  def: {title:'防御',icon:ShieldCheck}, skill:{title:'功能',icon:Zap}
}
export const suits = Object.keys(groups) as Card["group"][]
export const cardFor = (id:string,mode:Mode='classic')=>cardsFor(mode).find(c=>c.id===id)??allCards().find(c=>c.id===id)!
export { characterNames as names } from '../lib/engine'
export function Face({n}:{n:number}){
  if(n===6)return <Liwen/>
  return <GameImage className="face" src={'/p'+n+'.webp'} alt="" draggable={false} />
}
export function RoomIcon({join=false}:{join?:boolean}){
  return <svg className="room-icon" viewBox="0 0 90 88" fill="none" stroke="#191527" strokeWidth="4.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden>
   {join?<g transform="rotate(8 45 45)">
    <path d="M29 43C21 17 56 1 72 21C90 44 68 66 48 59L28 81L11 79L8 66Z" fill="#eb7e13"/>
    <path d="M28 39C20 12 56 -3 72 17C90 40 68 62 48 55L40 63L34 62L32 70L25 71L24 77L10 75L8 62Z" fill="#ffd12c"/>
    <path d="M34 26Q43 7 60 15M15 63L34 44" stroke="#fff9bd" strokeWidth="5"/>
    <circle cx="56" cy="29" r="9" fill="#69dbff"/>
    <path d="M18 17L19 5M10 21L4 16" stroke="#fff"/>
   </g>:<g transform="rotate(-13 46 45)">
    <rect x="10" y="13" width="47" height="62" rx="7" fill="#ff6152" transform="rotate(-8 30 48)"/>
    <rect x="24" y="9" width="48" height="62" rx="7" fill="#8adfff" transform="rotate(8 50 46)"/>
    <rect x="32" y="14" width="48" height="62" rx="7" fill="#fffdf0" transform="rotate(22 55 45)"/>
    <path d="M48 25L59 26L58 39L71 40L70 51L57 50L56 63L45 62L46 49L33 48L34 37L47 38Z" strokeWidth="3.5" fill="#ff5542"/>
   </g>}
  </svg>
}
export function Dialog({title,close,children,icon,large=false}:{title:string,close:()=>void,children:ReactNode,icon?:ReactNode,large?:boolean}){
  const el=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const node=el.current!;node.showModal();node.querySelector<HTMLInputElement>("input.digits")?.focus();return()=>node.close()},[])
  return <dialog ref={el} className={'panel '+(large?'wide':'')} onClick={e=>{if(e.target===el.current)close()}} onCancel={close} aria-label={title}>
   <div className="paper">
   <div className="panelhead"><h2>{icon}{title}</h2><button aria-label="关闭" className="orb close" onClick={close}><X/></button></div>
   <div className="panelinner">{children}</div>
   </div>
  </dialog>
}
export function Tabs({group,change,intro=false,deck=cards}:{deck?:Card[],group:string,change:(x:Card['group'])=>void,intro?:boolean}){
 return <div className="tabs">{suits.map(s=>{const {title,icon:Icon}=groups[s];return <button key={s} className={s+(s===group?' on':'')} aria-pressed={s===group} onClick={()=>change(s)}><Icon />{title}{intro&&<small>{deck.filter(c=>c.group===s).length}</small>}</button>})}</div>
}
const guideSections=[
 ['rules','快速入门',BookOpen],
 ['cards','卡牌图鉴',Layers],
 ['heroes','英雄图鉴',Users],
 ['extra','结算细则',Scale],
] as const
type Section = typeof guideSections[number][0]

// Keep the skill names, effects and health in sync with hero selection.
const heroNotes:Record<string,string>={
 黄龙:'先扣出牌费用，再算普通收入。对手结算后不足 0.5 点，收取失败，本局还能再用。',
 少龙:'先算对拼，再把剩余的攻击伤害乘 1.5。例如，钝刀命中时的伤害从 0.25 变成 0.375。巡飞弹仍额外加 1。',
 教授:'第一回合用免费的耳机，就能攒够下回合出小刀的 0.5 点。即使没挡住任何效果也能拿到。',
 枪王:'选卡时可预设假牌，明牌后也能发动。对手看到假牌和对应的指向线。假牌亮出后不可更换，结算时揭晓真牌。',
 领袖:'满血时吃下 1 点伤害，还剩 0.5 生命。被队友复活时恢复到 1.5 生命，但秒杀依然有效。',
 主席:'首次趴下或反弹都能拿到 0.5 点。即使没人攻击你，奖励也照发。',
 力文:'复活后保留原队伍，恢复 1 生命，点数清零。3 回合内还清 0.5 点或获胜，受伤按正常规则扣血。击杀方仍能领奖。'
}
function HeroAtlas({hero,select}:{hero:number,select:(index:number)=>void}){
 const name=characterNames[hero]
 const p=player('guide',name,hero,false,'hero')
 const active=!!activeSkill(p)
 const [skill,summary]=skillText(p).replace('（主动，每局一次）','').split(' · ')
 return <div className="catalog atlas-heroes" aria-label="英雄图鉴">
  <div className="atlas-roster" role="group" aria-label="查看英雄技能">
   {characterNames.map((label,i)=><button type="button" key={label} aria-pressed={hero===i} onClick={()=>select(i)}><Face n={i}/>{label}</button>)}
  </div>
  <div className="atlas-profile" aria-live="polite" aria-atomic="true">
   <div className="atlas-poster">
    <Face key={hero} n={hero}/>
    <div>
     <div className="atlas-name"><h3>{name}</h3><span><Heart fill="currentColor" aria-hidden="true"/>{p.hp} 生命</span></div>
     <div className="atlas-move"><b>{skill}</b><span>{active?'主动 · 每局一次':'被动'}</span></div>
     <p>{summary}</p>
    </div>
   </div>
   <p className="atlas-note">{active&&'选卡或明牌时，点自己左侧的技能按钮，不占用出牌。'}{heroNotes[name]}</p>
  </div>
  <p className="atlas-caption">技能仅在英雄版生效。同桌英雄不能重复，每局结算后可换英雄。</p>
 </div>
}
export function Guide({close,initial='rules',mode='classic'}:{close:()=>void,initial?:string,mode?:Mode}){
 const [tab,setTab]=useState<Section>(guideSections.find(([key])=>key===initial)?.[0]??'cards')
 const [group,changeGroup]=useState<Card['group']>(suits.find(s=>s===initial)??'econ')
 const [hero,chooseHero]=useState(0)
 const [edition,setEdition]=useState<Mode>(mode)
 const deck=cardsFor(edition)
 const options=<div className="guide-mode" role="group" aria-label="查看模式规则">{(Object.keys(modes) as Mode[]).map(m=><button key={m} aria-pressed={edition===m} onClick={()=>setEdition(m)}>{modes[m].name}</button>)}</div>
 return <Dialog title="玩法指南" icon={<BookOpen/>} close={close} large>
  <div className="guidetabs atlas-sections" role="group" aria-label="指南栏目">
   {guideSections.map(([key,title,Icon])=><button key={key} className={tab===key?'on':''} aria-pressed={tab===key} onClick={()=>setTab(key)}><Icon aria-hidden="true"/>{title}</button>)}
  </div>
  {tab==='rules'?<div className="manual" key="rules">
    {options}
    <div className="banner">{modes[edition].desc}</div>
    {edition==='hero'&&<button className="atlas-link" onClick={()=>setTab('heroes')}><Users size={18}/>查看七位英雄的技能</button>}
    {edition==='chaos'&&<p>{[1,2,3,4].map(t=><span key={t}>第 {t} 回合　{eventText('chaos',t)}<br/></span>)}每 4 回合循环一次。</p>}
    {edition==='night'&&<p>索命回合只能安全地出攻击牌和功能牌。点数不够时也能出钝刀。</p>}
    <h3>存活到最后的队伍获胜</h3>
    <p>2–6 人同桌。每颗红心代表 1 点生命，每个金色闪电代表 1 点能量，半颗代表 0.5 点。每人开局 0 点。第 1 回合不能出夹子和借债，第 3 回合才可用铁甲上膛。</p>
    <h3>一起上桌</h3>
    <p>创建房间，分享 6 位口令。朋友在多人游戏里输入口令即可入座。房主可选 1、3、5、7、9 局，选卡和选目标分别可设 5～60 秒或不限时，也可以添加电脑玩家。</p>
    <h3>每回合只打一个手势</h3>
    <p>① 暗中选卡。两条时间滑杆可分别设置 5～60 秒，拖到最右端即为不限时。限时选卡会在时间到时打出最后点选的可用牌，不限时需手动锁定。电击后下回合只能选攻击牌。</p>
    <p>② 公开选目标。全桌亮牌，每人一种颜色的指向线。点头像指定目标，结算前随时可改。点「自动选人」可按明牌补齐空位，倒计时结束时也会自动补齐。不限时选人要等全桌确认，改选后需重新确认。</p>
    <p>双枪、单枪刀、双枪刀、三刀、四钝刀和完全版的双闪电、回声波能拆开选人。把自己角色旁的图标拖到目标头像上，或者先点图标再点头像。每个图标都能单独改选，也可以集中指向一人。</p>
    <h3>每击杀一名对手，获得 1 点</h3>
    <p>③ 结算。单人击杀直接领奖。多人合力击杀同一人，猜拳胜者独得 1 点，平手重猜。欠债者可选择一次清债或拿 +1 点。两条滑杆都选不限时时，猜拳和还债也不限时。</p>
    <h3>积分与 MVP</h3>
    <p>胜方每人加 3 分，平局每人加 1 分，负方 0 分。每局重置生命和手势点数，积分累计到整场结束。点击奖杯可随时查看排名。</p>
    <p>总分最高者获得 MVP。同分先比胜局数，再比获胜时的累计剩余生命，仍相同就并列。</p>
    <h3>表情与嘲讽</h3>
    <p>选卡或结算时，点对手头像就能连续扔鸡蛋。选目标时，先按 E 或点笑脸，选「扔鸡蛋」，再点头像。再点同一人暂停，点其他人换目标。点叉号或按 Esc 退出。鸡蛋全桌可见，不耗点、不扣血，不改变武器目标。</p>
    <p>按 E 或点角色右下方的笑脸，给全桌发表情、嘲讽短句或播放搞怪音效。点「来源与导入」可试听原声，或选取录音的前 4 秒发给同桌。设置中可单独调节语音和音乐音量。按 T 打字，回车发送。出局后仍可交流，支持连发。</p>
    <h3>第一局怎么打？</h3>
    <div className="learncards">{['charge','gun','duck'].map(id=><div key={id}><div className={'sample '+cardFor(id).group}><CardArt id={id}/></div>{cardFor(id).name}</div>)}</div>
    <p>初始 0 点。先用「上膛」攒 1 点，下一回合就能「开枪」。「趴下」可以躲开一枪，同回合两枪集火就会被击杀。「反弹」会在下回合反击。</p>
    <p>生命降至 0 即出局，仍可观战或被复活。点数只用于本局出牌，没有充值和兑换。</p>
    <button className="action gold full" onClick={()=>setTab('cards')}>查看卡牌图鉴</button>
   </div>:tab==='extra'?<div className="manual" key="extra">
    <h3>多人对拼</h3>
    <p>所有人同时行动，被淘汰者本回合已锁定的牌仍然生效。只有互相攻击的两人才对拼。先用枪抵枪、刀抵刀，再用两把刀抵一枪。只有一把刀时抵 0.5 伤害。用来抵消的刀不再造成伤害，剩余的刀正常命中。</p>
    <p><b>两枪破趴下</b>。同一回合内，双枪或双枪刀的两把枪集中指向一个人，或多人合计至少两枪指向同一个人，都能击杀趴下的目标。双枪分开时，每个目标各算一枪。单枪刀只算一枪。</p>
    <p><b>三刀对双枪</b>，两把刀抵掉一枪，第三把刀抵掉半枪。三刀方掉 0.5 生命，双枪方无伤。</p>
    <p><b>枪对电击</b>。一枪和一发电击互相瞄准，电击方掉 0.5 生命，开枪方不掉血，下回合也不限攻。双闪电两束都对准同一枪时，双方伤害抵消。枪刀组合先用刀抵电击，再算枪伤。</p>
    <p><b>刀对电击</b>。互相瞄准时，一把小刀或长刀抵消一发电击，这一对都不造成伤害，也不限制下回合。钝刀和被钩走的刀不能抵消电击。双闪电按两发算，组合牌剩下的武器照常生效。</p>
    <p><b>双枪刀</b>消耗 2.5 点，两把枪和一把小刀各自选人。两枪可以一起打趴下，小刀同时打另一个出反弹的人。</p>
    <p><b>单枪刀对双枪</b>，先各抵掉一枪，小刀再抵半枪。单枪刀方掉 0.5 生命，双枪方无伤。</p>
    <p><b>激光炮对拼</b>时，双方互相瞄准的攻击先抵消，只结算差额。激光炮的 0.5 对上一枪的 1，激光方掉半颗心，开枪方无伤。其他人打来的攻击单独计算。激光炮仍可秒杀趴下和上膛。</p>
    <p><b>钝刀</b>挡不住其他武器，被枪命中即死。钝刀能秒杀当回合出借债的人。四钝刀集中命中同一个出铁甲上膛或钝刀的人时，直接秒杀。出钝刀的人仍会打出这一刀。其他情况下，四钝刀只对没出攻击牌的人造成伤害。长刀能命中趴下，秒杀铁甲上膛和借债。</p>
    <h3>夹子</h3>
    <p>夹中普通上膛或还债上膛，对方受 0.5 伤害。夹中铁甲上膛，对方不掉血。这三种情况你都获得 0.5 唐。夹中借债，对方直接出局，你获得 1 唐。击杀奖励另算，单独击杀再得 1 唐，多人合击只为这额外的 1 唐猜拳。</p>
    <h3>击杀与猜拳</h3>
    <p>每名出局的对手只产生 1 点奖励。反弹、夹子和群攻也算。队友伤害不计。因欠债超期出局不发击杀奖励。</p>
    <p>同回合对同一名出局者造成有效伤害的人一起猜拳。石头胜剪刀，剪刀胜布，布胜石头。计时局需在 5 秒内暗选，超时自动随机出拳。出拳相同或三种拳都出现时重猜。出现两种拳时，胜者继续，直到只剩一人得奖。</p>
    <h3>借债与还债</h3>
    <p>借债立即获得 2 点。仅在打出借债的当回合，任何攻击命中都会直接出局，包括电击、分出的单把钝刀、反弹和夹子。巡飞弹挡不住这次秒杀，被钩走的刀不算命中。以后仍欠债时正常扣血。从下一回合起，新获得的点数自动还债，你有 3 回合还清 2 点或获胜，逾期出局。单人击杀或合击猜拳获胜后，选「全部还清」或「点数 +1」。即使欠 2 点，一次也能全部还清，欠款不足 1 点时余下的奖励入账。超时自动清债。</p>
    <h3>护盾与反击</h3>
    <p>反弹会在下回合对每位开枪者各造成 1 点伤害，超防能挡。电击命中后，即使被减伤仍会限制下回合。耳机能完全免疫。钩子能截走目标打向别人的刀，单枪刀和双枪刀只勾掉刀，枪仍生效。每把钝刀 +0.25 点，小刀 +0.5 点，长刀 +1 点。三刀合计 +1.5 点，四钝刀合计 +1 点。</p>
    <p>巡飞弹挂好后下回合起生效，只能用一次。选好攻击牌，点「发射巡飞弹」再锁定。每个命中的目标增伤 1，多次命中同一人只加一次。锁定前再点可以取消，不发射就保留。出攻击牌时没有防御效果。出其他牌时自动抵消最多 0.5 点普通伤害，无法挡住秒杀。例如，已挂弹时上膛被普通电击命中，生命不变，下回合仍只能攻击。</p>
    <h3>复活与胜负</h3>
    <p>复活者以满生命和 0 点数加入救援者队伍，下一回合开始行动。完全版 2 生命，英雄版领袖 1.5 生命，其他情况 1 生命。复活不会重置已用的英雄技能。多人同时救同一人会失败并退还费用。除能量包外不能单独瞄准队友，坦克会波及队友。核弹淘汰所有人，包括自己。英雄版力文若还有复活机会，可以再次起身。全员出局为平局。</p>
   </div>:tab==='heroes'?<HeroAtlas hero={hero} select={chooseHero}/>:<>
    <div className="atlas-decks" role="group" aria-label="选择牌组">
     <button aria-pressed={edition!=='full'} onClick={()=>setEdition(mode==='full'?'classic':mode)}>基础牌组 · {cards.length} 张</button>
     <button aria-pressed={edition==='full'} onClick={()=>setEdition('full')}>完全版 · {cardsFor('full').length} 张</button>
    </div>
    <Tabs deck={deck} intro group={group} change={changeGroup}/>
    <div key={edition+group} className="catalog atlas-cards">{deck.filter(c=>c.group===group).map(c=><div key={c.id} className="entry">
    <div className={'sample '+c.group}><CardArt id={c.id}/></div>
    <div><b>{c.name}</b><span className="price">{c.cost?c.cost+' 点':'免费'}</span> {slots(c.id).length>1&&<span className="price">可拆 {slots(c.id).length} 份</span>}<p>{c.desc}</p></div>
   </div>)}</div></>}
 </Dialog>
}
export function RecordBook({room:r,close}:{room:View,close:()=>void}){
 const nickname=(id:string)=>r.players.find(p=>p.id===id)?.name||'已离桌'
 return <Dialog title="回合战报"  icon={<History/>} close={close} large>
  <div className="manual">{!r.history.length&&<p>首轮翻牌后，这里会记录每个人的手势和战果。</p>}
  {r.history.map(h=><section className="log" key={h.round}><h3>第 {h.round} 回合</h3>
  {Object.entries(h.moves).map(([id,m])=>{
    const c=cardFor(m.card), labels=slots(c.id)
    const targets=m.targets?.length?m.targets:m.target?[m.target]:[]
    const summary=targets.length?targets.map((t,i)=>(targets.length>1?labels[i]+' → ':'对 ')+nickname(t)).join(' · '):c.aim==='all'?(c.id==='pulse'?'全体对手':c.id==='tank'?'其他所有人':'全体'):''
    return <div key={id} className="logrow"><b>{nickname(id)}</b><span className={'badge '+c.group}>{c.name}{m.drone?' + 巡飞弹':''}</span><span className="log-targets">{summary}</span></div>
  })}
  {h.logs.map((l,i)=><p key={i}>{l}</p>)}</section>)}</div>
 </Dialog>
}
