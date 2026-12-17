"use client"
import {useState, useEffect, type RefObject} from 'react'
import {LockKeyhole, Check, Zap} from 'lucide-react'
import {Face} from './Details'
import {DecisionSocial} from './Social'
import type {View, RoomAction, Hand} from '../lib/room'

const labels:Record<Hand,string>={rock:'石头',scissors:'剪刀',paper:'布'}
const signs:Hand[]=['rock','scissors','paper']

function Glove({hand}:{hand:Hand}){
 return <svg viewBox="0 0 106 110" aria-hidden="true" className="rps-glove">
  <g fill="#ffcb39" stroke="#20182e" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
   {hand==='paper'?<>
    <path d="M35 91Q31 80 22 72L8 53C2 44 10 37 17 43L31 55 20 22Q17 10 28 12Q32 12 34 19L42 41 39 13Q38 3 47 3Q53 3 54 12L57 39 60 14C62 3 76 5 75 17L72 44 81 26C85 17 98 22 95 32L86 60Q84 76 74 90Z"/>
    <path d="M32 55Q47 54 49 71M51 52Q67 45 75 54" strokeWidth="3.3" fill="none"/>
    <path d="M26 19L30 31M45 11L47 25M67 14L66 25M87 29L83 38M13 48L23 60" stroke="#fff7a7" fill="none"/>
    <path d="M31 75Q56 92 80 69L72 89H37Z" fill="#ec8b18" stroke="none"/>
   </>:hand==='scissors'?<>
    <path d="M34 92Q16 78 22 55L31 48 18 16Q15 6 24 4Q31 2 34 10L50 44 64 11Q68 2 76 5Q83 8 80 16L68 48Q90 50 85 71L74 92Z"/>
    <path d="M24 12L32 30M70 12L64 27" fill="none" stroke="#fff997"/>
    <path d="M32 75Q55 88 83 67L72 90H36Z" fill="#ec8b18" stroke="none"/>
    <rect x="53" y="42" width="18" height="30" rx="8" transform="rotate(12 62 57)"/>
    <rect x="70" y="49" width="16" height="26" rx="8" transform="rotate(15 78 62)"/>
    <path d="M22 67Q16 44 36 44L51 47C68 51 61 67 50 65L41 63Q49 69 46 76"/>
    <path d="M27 55Q33 47 48 53" fill="none" stroke="#fff8a9"/>
   </>:<>
    <path d="M34 91Q17 79 18 58L19 38 84 32 89 58Q88 80 73 91Z"/>
    <path d="M23 62Q45 87 86 57Q86 79 70 89H35Z" fill="#ed8718" stroke="none"/>
    {[0,1,2,3].map((i)=><g key={i} transform={'translate('+(13+19*i)+' '+[23,15,17,26][i]+')'}>
     <rect width="21" height={i===3?31:37} rx="10"/><path d="M6 12Q6 6 12 6" fill="none" stroke="#fff699"/>
    </g>)}
    <path d="M20 69Q9 46 31 44L53 46C67 48 67 65 53 65L42 64Q50 69 47 75"/>
    <path d="M24 55Q30 48 48 53" stroke="#fff699" fill="none"/>
   </>}
   <rect x="27" y="85" width="53" height="20" rx="8" fill="#5487fc"/>
   <path d="M35 91H70" stroke="#bbfaff" strokeWidth="3"/>
   <path d="M61 96H72" stroke="#284694" strokeWidth="4"/>
  </g>
 </svg>
}

export function Duel({r,ask,busy,offset,lesson=false}:{lesson?:boolean,r:View,ask:(x:RoomAction)=>void,busy:boolean,offset:RefObject<number>}){
 const d=r.rps
 const timed=!lesson&&r.until>0&&!d?.show
 const [now,tick]=useState(()=>Date.now()+offset.current)
 useEffect(()=>{
  if(!timed)return
  const update=()=>tick(Date.now()+offset.current)
  update()
  const timer=setInterval(update,100)
  return ()=>clearInterval(timer)
 },[r.until,offset,timed])
 if(!d)return null
 const {contenders,ready,mine,show}=d
 const left=Math.min(5000,Math.max(0,r.until-now))
 const find=(id:string)=>r.players.find(p=>p.id===id)
 const name=(id:string)=>find(id)?.name??'玩家'
 const compete=contenders.includes(r.me)
 const won=show?.winner
 const draw=show&&show.survivors.length===contenders.length
 const title=won?(won===r.me?'你赢了！':name(won)+' 获胜'):show?(draw?'平手，再来！':'胜者再猜！'):'猜拳夺点'
 const hint=won?(find(won)?.debt&&find(won)?.hp?'赢得 1 点 · 可选择全部清债或收下':'获得 1 个出牌点数'):show?(draw?'全员重新出拳':show.survivors.map(name).join('、')+' 继续猜拳'):!compete?'观战中 · 全员出拳后同时揭晓':mine?'已锁定'+labels[mine]+'，等待揭晓':timed?'点一下出拳 · 超时自动随机出拳':'点一下出拳，全员锁定后同时揭晓'
 return <div className="rps-mask" role="dialog" aria-modal="true" aria-label="猜拳夺点" key={d.id}>
  <div className="rps-card">
   <div className="rps-cause"><span>{name(d.victim)} 出局</span><span>第 {d.attempt} 轮</span><strong><Zap size={17} fill="currentColor"/>+1 点</strong></div>
   <h2 key={show?'done':'choose'}>{title}</h2>
   {!lesson&&!timed&&!show&&<div className="rps-clock">∞ 不限时</div>}
   {timed&&<div className={'rps-clock'+(left<2050?' hurry':'')}><div><i style={{transform:'scaleX('+left/5000+')'}}/></div><b>{Math.ceil(left/1000)} 秒</b></div>}
   <div className="rps-players">{contenders.map(id=>{
    const p=find(id)
    if(!p)return null
    const hand=show?.hands[id]
    const locked=ready.includes(id)
    return <div className={'rps-player'+(show&&!show.survivors.includes(id)?' lost':'')+(won===id?' won':'')} key={id}>
     <div className="rps-portrait"><Face n={p.avatar}/>{id===r.me&&<i>我</i>}</div>
     <b title={p.name}>{p.name}</b>
     {hand?<div className="rps-reveal"><Glove hand={hand}/>{labels[hand]}</div>:<span className={locked?'locked':''}>{locked?<><Check size={14}/>锁定</>:'出拳中'}</span>}
    </div>
   })}</div>
   {!show&&compete&&<div className="rps-deck">
    {signs.map(hand=><button key={hand} type="button" aria-label={labels[hand]} className={'rps-choice '+hand} disabled={busy||!!mine||(timed&&!left)} aria-pressed={hand===mine} onClick={()=>ask({op:'rps',duelId:d.id,hand})}>
     <Glove hand={hand}/><span>{mine===hand&&<LockKeyhole size={17}/>}{labels[hand]}</span>
    </button>)}
   </div>}
   <p role="status">{lesson?(!show?'本局陪练会出剪刀，试试用石头赢下这 1 点。':won===r.me?'石头胜剪刀！这 1 点奖励归你。':draw?'相同的手势是平局。再猜一次。':'剪刀胜布。练习时可以再试一次。'):hint}</p>
   {lesson&&show&&<button className="action gold lesson-claim" onClick={()=>ask({op:'next'})}>{won===r.me?'领取奖励':'再猜一次'}</button>}
   {lesson&&<button className="lesson-back" onClick={()=>ask({op:'leave'})}>退出教程</button>}
   <DecisionSocial r={r}/>
  </div>
 </div>
}
