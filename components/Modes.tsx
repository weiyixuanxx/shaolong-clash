"use client"
import {useEffect,useState,type RefObject} from 'react'
import {Swords,Crown,Medal,Ghost,PartyPopper,Zap,HandCoins,Hourglass} from 'lucide-react'
import {modes,type Mode} from '../lib/engine'
import type {RoomAction, View} from '../lib/room'
import {Face} from './Details'
import {DecisionSocial} from './Social'

const icons={classic:Swords,hero:Medal,full:Crown,night:Ghost,chaos:PartyPopper}
export function ModePicker({mode,change}:{mode:Mode,change:(m:Mode)=>void}){
 return <div className="rules-picker" role="group" aria-label="游戏模式">
  <div className="rule-cards">{(Object.keys(modes) as Mode[]).map(id=>{
    const Icon=icons[id]
    return <button key={id} className={'rule-'+id} type="button" aria-pressed={id===mode} onClick={()=>change(id)}>
      <Icon/><b>{modes[id].name}</b>
    </button>
  })}</div>
  <div className="rule-caption" aria-live="polite">{mode==='night'||mode==='chaos'?<strong>特殊模式</strong>:null}{modes[mode].desc}</div>
 </div>
}

export function Reward({r,ask,busy,offset,lesson=false}:{lesson?:boolean,r:View,ask:(a:RoomAction)=>void,busy:boolean,offset:RefObject<number>}){
 const timed=!lesson&&r.until>0
 const [left,setLeft]=useState(()=>Math.max(0,r.until-Date.now()-offset.current))
 useEffect(()=>{
  if(!timed)return
  const tick=()=>setLeft(Math.max(0,r.until-Date.now()-offset.current))
  tick()
  const t=setInterval(tick,90)
  return ()=>clearInterval(t)
 },[r.until,offset,timed])
 const reward=r.reward
 if(!reward)return null
 const owner=r.players.find(p=>p.id===reward.player)!,victim=r.players.find(p=>p.id===reward.victim)!
 const me=owner.id===r.me
 const pay=owner.debt
 const contested=r.history[0].contests?.some(c=>c.victim===victim.id)
 const decide=(choice:'pay'|'keep')=>ask({op:'reward',rewardId:reward.id,choice})
 const hint=timed?(me?'超时自动还清全部欠债':'奖励由击杀者分配，超时自动清债'):(me?'选择一项奖励后继续对战':'击杀者作出选择后继续对战')
 const urgent=!owner.due&&new Set(r.players.filter(p=>p.hp>0).map(p=>p.team)).size>1
 return <div className="rps-mask pay-mask" role="dialog" aria-label="击杀奖励" aria-modal="true">
  <section className="rps-card">
   <div className="rps-cause"><span>{contested?'猜拳获胜':'单人击杀'}</span><span>{victim.name} 出局</span><strong><Zap fill="currentColor" size={17}/>+1 点</strong></div>
   <h2>{me?'一次清债，还是攒点？':'等待 '+owner.name+' 选择'}</h2>
   {!lesson&&!timed&&<div className="rps-clock">∞ 不限时</div>}
   {timed&&<div className={'rps-clock'+(left<2050?' hurry':'')}><div><i style={{transform:'scaleX('+left/5000+')'}}/></div><b>{Math.ceil(left/1000)} 秒</b></div>}
   <div className="pay-owner"><div className="rps-portrait"><Face n={owner.avatar}/></div>
    <div><b>{owner.name}</b><span>欠债 {owner.debt} 点　持有 {owner.energy} 点</span>
     <span className={urgent?'urgent':''}><Hourglass size={15}/>{urgent?'本回合未还清就出局':owner.due?'剩余 '+owner.due+' 回合':'本局胜负即将揭晓'}</span>
    </div>
   </div>
   {me&&<div className="pay-choices">
    <button className="action blue" disabled={busy||(timed&&!left)} onClick={()=>decide('pay')}><HandCoins/><b>全部还清</b><small>{pay<1?'清债 '+pay+'，余下 '+(1-pay)+' 点':'免除全部 '+pay+' 点欠债'}</small></button>
    <button className="action gold" disabled={busy||(timed&&!left)} onClick={()=>decide('keep')}><Zap fill="currentColor"/><b>点数 +1</b><small>持有 {owner.energy+1} 点</small></button>
   </div>}
   {lesson?<><p>{contested?'你可以一次还清所有欠债，也可以保留债务，收下 1 点。':'消灭全部对手也能解除债务。这次两项任选其一。'}</p>
    <button className="lesson-back" onClick={()=>ask({op:'leave'})}>退出教程</button></>:<p>{hint}</p>}
   <DecisionSocial r={r}/>
  </section>
 </div>
}

// Keep the centre and all clickable seats clear. No images need to load for these effects.
export function RoundArt({mode,round}:{mode:Mode,round:number}){
 if(mode==='night')return <div className="night-sigil" aria-hidden>
  <svg viewBox="0 0 600 176">
   {[false,true].map(side=><g key={String(side)} transform={side?'translate(600 0) scale(-1 1)':undefined}>
    <path fill="#150c21" d="M288 140Q236 65 192 73L109 36L136 65Q80 50 40 12L66 66L4 57Q61 123 147 128L126 145L180 136Q225 161 288 140Z"/>
    <path fill="#ff5f39" d="M80 74Q161 79 251 135Q141 144 80 74"/>
    <path fill="#ffe966" d="M101 89Q164 92 238 131Q154 130 101 89"/>
    <path d="M174 87L185 110L181 143L165 108Z" fill="#1c0b22"/>
    <path d="M83 27L153 68M122 8L146 42L198 70M294 142L244 44L203 10L236 61Z" stroke="currentColor" fill="none" strokeWidth="4"/>
    <path fill="currentColor" d="M234 96L202 22L199 54L148 19L171 58Z"/>
   </g>)}
  </svg>
 </div>
 if(mode!=='chaos')return null
 const kind=(round-1)%4
 return <div key={round} className={'party-rain rain-'+kind} aria-hidden>
   {Array.from({length:14},(_,n)=><i key={n} style={{left:(n*37+9)%97+'%',animationDelay:-n*.86+'s',animationDuration:3+n%4*.54+'s'}}>{['⚡','☁','✦','♥'][kind]}</i>)}
 </div>
}
