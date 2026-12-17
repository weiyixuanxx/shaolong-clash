"use client"
import {useState,useEffect,type RefObject} from 'react'
import {HandCoins,Drama,Check,Clock3,Infinity as InfinityIcon,ChevronRight,Lock,Star} from 'lucide-react'
import {activeSkill,characterNames,cardsFor,skillText,skillProblem,player,type Player} from '../lib/engine'
import type {RoomAction,View} from '../lib/room'
import {Energy} from './Vitals'
import {Face,cardFor,Dialog} from './Details'
import CardArt from './CardArt'

export function HeroPicker({value,players=[],change,busy,after}:{after?:string,value:number,players?:Player[],change:(a:number)=>void,busy:boolean}){
 const [open,show]=useState(false)
 const describe=(i:number)=>skillText(player('',characterNames[i],i,false,'hero'))
 return <>
  <button type="button" className="hero-switch" disabled={busy} aria-label={(after?after+'换英雄':'选择英雄')+'，当前'+characterNames[value]} onClick={()=>show(true)}>
   <Face n={value}/><span><b>{after&&after+' · '}{characterNames[value]}</b><small>{describe(value)}</small></span><strong>{after?'换英雄':'选择英雄'}<ChevronRight size={17}/></strong>
  </button>
  {open&&<Dialog title={after?after+'换英雄':'选择英雄'} icon={<Star/>} close={()=>show(false)} large>
   <div className="hero-list">
    {characterNames.map((name,i)=>{
     const current=i===value
     const occupant=players.find(p=>p.avatar===i)
     const taken=!current&&occupant&&!occupant.bot
     return <button type="button" className="hero-option" key={name} disabled={!!taken||busy} aria-pressed={current} aria-label={name} onClick={()=>{if(!current)change(i);show(false)}}>
      <Face n={i}/><span><b>{name}</b><small>{describe(i)}</small></span>
      {current?<Check/>:taken?<Lock/>:<ChevronRight/>}
     </button>
    })}
    {players.length>0&&<p>{after&&after+'生效，本局成绩不变。'}同桌英雄不重复，可以接替电脑的英雄。</p>}
   </div>
  </Dialog>}
 </>
}

type Props={r:View,me:Player,card:string,ask:(a:RoomAction)=>void,offset:RefObject<number>}
function SkillClock({until,offset}:{until:number,offset:RefObject<number>}){
 const [now,tick]=useState(Date.now)
 useEffect(()=>{
  if(!until)return
  const timer=setInterval(()=>tick(Date.now()),100)
  return()=>clearInterval(timer)
 },[until])
 if(!until)return <b className="skill-timer"><InfinityIcon size={17}/>不限时</b>
 return <b className="skill-timer"><Clock3 size={16}/>{Math.max(0,Math.ceil((until-now-offset.current)/1000))} 秒</b>
}

export function HeroAction({r,me,card,ask,offset}:Props){
 const [open,show]=useState(false)
 const skill=activeSkill(me)
 const value=r.skill
 const publicPhase=r.phase==='target'
 const fake=skill==='诈骗'
 const locked=!!value&&fake&&publicPhase
 const caption=fake&&value&&value===card?'需改假牌':value?(fake?'假牌 · '+cardFor(value).name:'目标 · '+r.players.find(t=>t.id===value)?.name):''
 const Icon=fake?Drama:HandCoins
 if(!skill||me.hp<=0||(!publicPhase&&r.phase!=='pick'))return null
 const used=!!me.talentUsed
 function choose(next:string){
   ask({op:'skill',game:r.game,round:r.round,skill:next})
   show(false)
 }
 const foes=r.players.filter(t=>t.hp>0&&t.team!==me.team)
 const valid=cardsFor('hero').filter(c=>!skillProblem(r.players,me,r.round,c.id,card))
 return <>
  <button type="button" className={'hero-action'+(fake?' trick':'')+(value?' armed':'')} aria-label={skill} disabled={used||locked} aria-pressed={!!value} onClick={()=>show(true)}>
   <Icon/><span><b>{skill}</b><small>{used?'本局已用':caption||'本局 1 次'}</small></span>
  </button>
  {open&&!used&&!locked&&<Dialog title={skill} icon={<Icon/>} close={()=>show(false)} large>
   <div className="skill-inner">
    <div className="skill-summary"><span>{publicPhase?'明牌阶段':'选卡阶段'} · {card?'真牌「'+cardFor(card).name+'」':'尚未选卡'}</span><SkillClock until={r.until} offset={offset}/></div>
    <p>{fake?(publicPhase?'选一张假牌立即展示给其他人，生效后不能更换。':'预设假牌，明牌时只有你能看见真牌。假牌不扣点，明牌前可修改。'):'从一名对手收取 0.5 点。按本回合出牌和普通收益后的余额计算，不足则保留技能。'}</p>
    {fake?<div className="decoys">{valid.map(c=>
      <button type="button" key={c.id} className={c.group} aria-pressed={c.id===value} onClick={()=>choose(c.id)} aria-label={'伪装成'+c.name}>
       <CardArt id={c.id}/>{c.name}
      </button>)}
      {!valid.length&&<p>当前没有其他可伪装的牌</p>}
    </div>:<div className="disarm-list">{foes.map(p=>{
      const apparent=r.publicMoves?.[p.id]?.card
      return <button key={p.id} type="button" aria-label={'缴械'+p.name} aria-pressed={p.id===value} onClick={()=>choose(p.id)}>
       <Face n={p.avatar}/><b>{p.name}</b><Energy value={p.energy}/>
       {apparent&&<small>{cardFor(apparent).name}</small>}
      </button>
    })}</div>}
    {value&&<button type="button" className="cancel-talent" onClick={()=>choose('')}>取消{skill}</button>}
    <small>{fake?'结算时揭晓真牌，伤害和费用都按真牌计算。':r.targetSeconds?'不占用手牌，明牌倒计时结束前可以改选。':'不占用手牌，全员确认目标前可以改选。'}
     {publicPhase&&!r.until&&r.ready.includes(me.id)&&' 更改技能后，需要重新确认目标。'}
    </small>
   </div>
  </Dialog>}
 </>
}
