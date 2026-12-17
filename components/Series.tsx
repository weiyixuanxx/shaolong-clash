"use client"
import { GameImage } from "./GameImage"
import {useContext, useState, useEffect, type CSSProperties} from "react"
import { Crosshair, Clock3, Infinity as InfinityIcon, Crown, Trophy, X, RefreshCw, Wifi, Gamepad2 } from 'lucide-react'
import type {View,RoomAction,Score} from '../lib/room'
import {Face, Dialog} from './Details'
import {Reaction,Context,ReactionsButton} from './Social'
import {HeroPicker} from './Heroes'
import {ModePicker} from './Modes'
import type {Mode} from '../lib/engine'

type Send=(a:RoomAction)=>void
type Settings={games:number,seconds:number,targetSeconds:number,onGames:(n:number)=>void,onSeconds:(n:number)=>void,onTargetSeconds:(n:number)=>void}
const noLimit=61
const clockPosition=(n:number)=>(n-5)/(noLimit-5)*100+'%'

function TimeSlider({label,Icon,value,change}:{label:string,Icon:typeof Clock3,value:number,change:(n:number)=>void}){
 const [lastTimed,saveTime]=useState(value||5)
 const [preview,previewTime]=useState<number|null>(null)
 const shown=preview??value
 const position=shown||noLimit
 const text=shown?shown+' 秒':'不限时'
 function commit(next:number){
  if(next>0)saveTime(next)
  if(next!==value)change(next)
 }
 // Update the thumb locally while dragging. Only send the final setting to the room.
 function finish(){
  if(preview===null)return
  previewTime(null)
  commit(preview)
 }
 return <div className="match-clock">
  <div className="clock-caption"><b><Icon/>{label}</b><span>{text}</span></div>
  <div className="clock-scale">
   <input type="range" aria-label={label} aria-valuetext={text} min={5} max={noLimit} step={1}
    value={position} style={{'--fill':clockPosition(position)} as CSSProperties}
    onPointerDown={()=>previewTime(value)} onPointerUp={finish} onPointerCancel={finish} onBlur={finish}
    onChange={e=>{
     const next=e.currentTarget.valueAsNumber
     const seconds=next===noLimit?0:next
     if(preview===null)commit(seconds)
     else previewTime(seconds)
    }}/>
   <div className="clock-ticks" aria-hidden="true">{[5,15,30,45,60].map(n=>
    <span key={n} style={{left:clockPosition(n)}}>{n}</span>
   )}</div>
  </div>
  <button className="clock-infinity" type="button" aria-label={label+'不限时'} aria-pressed={!shown}
   title={shown?'切换到不限时':'恢复 '+lastTimed+' 秒'} onClick={()=>commit(value?0:lastTimed)}>
   <InfinityIcon aria-hidden="true"/>不限时
  </button>
 </div>
}

export function MatchOptions({games,seconds,targetSeconds,onGames,onSeconds,onTargetSeconds}:Settings){
 return <div className="options">
  <div className="choose-time" role="group" aria-label="总局数">
   <b><Trophy/>总局数</b>
   <div>{[1,3,5,7,9].map(k=><button type="button" key={k} onClick={()=>onGames(k)} className={k===games?'marked':''} aria-pressed={k===games}>{k} 局</button>)}</div>
  </div>
  <TimeSlider label="选卡时间" Icon={Clock3} value={seconds} change={onSeconds}/>
  <TimeSlider label="选目标时间" Icon={Crosshair} value={targetSeconds} change={onTargetSeconds}/>
 </div>
}
export function Practice({ask,busy,close,avatar}:{ask:Send,busy:boolean,close:()=>void,avatar:number}){
 const [hero,choose]=useState(avatar)
 const [mode,setMode]=useState<Mode>('classic')
 const [cached,setCached]=useState(false)
 useEffect(()=>{
  if(!('serviceWorker' in navigator)||!('caches' in window))return
  const build=document.querySelector<HTMLMetaElement>('meta[name="sl-version"]')?.content
  if(!build)return
  let active=true
  navigator.serviceWorker.ready.then(()=>caches.match('/play?build='+build,{cacheName:'sl-web-'+build})).then(resp=>{
   if(active&&resp)setCached(true)
  }).catch(()=>{})
  return ()=>{active=false}
 },[])
 const [games,g]=useState(1),[seconds,s]=useState(5),[targetSeconds,t]=useState(5)
 return <Dialog title="单人游戏" icon={<Gamepad2/>} close={close}>
  <div className="training"><p>{cached?'网页已缓存 · 可离线练习':'和 3 名电脑玩家同桌 · 练习无需联网'}</p><ModePicker mode={mode} change={setMode}/>{mode==='hero'&&<HeroPicker value={hero} change={choose} busy={busy}/>}<MatchOptions {...{seconds,games,targetSeconds}} onTargetSeconds={t} onSeconds={s} onGames={g}/>
  <p className="practice-note">每局胜 3 分 · 平 1 分 · 负 0 分</p>
  <button className="action gold full" disabled={busy} onClick={()=>ask({op:'create',practice:true,games,seconds,targetSeconds,mode,avatar:mode==='hero'?hero:avatar})}>开始练习</button></div>
 </Dialog>
}

function compare(a:Score,b:Score){return b.points-a.points||b.wins-a.wins||b.hp-a.hp}
function Ranking({r}:{r:View}){
 const ordered=[...r.players].sort((a,b)=>compare(r.scores[a.id],r.scores[b.id]))
 return <div className="standings" role="table" aria-label="积分排名">
  <div role="row" className="standing sthead"><b>排名</b><span>玩家</span><span>胜 / 平 / 负</span><span>胜局余血</span><span>总分</span></div>
  {ordered.map((p,i)=>{
    const s=r.scores[p.id]
    const rank=1+ordered.findIndex(other=>compare(s,r.scores[other.id])===0)
    return <div key={p.id} role="row" style={{'--num':i} as CSSProperties} className={'standing '+(rank===1?'toprank ':'')+(p.id===r.me?'yourrank':'')}>
     <b>{rank===1?<Crown size={21} fill="#ffca13" aria-label="第一名"/>:rank}</b>
     <span className="racer"><Face n={p.avatar}/><strong>{p.name}</strong>{p.id===r.me&&<em>我</em>}</span>
     <span>{s.wins} / {s.draws} / {r.results.length-s.wins-s.draws}</span>
     <span>{s.hp}</span>
     <span className="points">{s.points}</span>
    </div>
  })}
 </div>
}
function MatchList({r}:{r:View}){
 return <div className="recap">{r.results.length===0?<p>第 1 局结束后会在此记录战果。</p>:r.results.map(x=><div key={x.game}><span>第 {x.game} 局</span><b>{x.winners.length?(x.winnerNames??r.players.filter(p=>x.winners.includes(p.id)).map(p=>p.name)).join('、')+' 获胜':'平局'}</b><span>{x.rounds} 回合</span></div>)}</div>
}
function StatTabs({r}:{r:View}){
 const [tab,setTab]=useState(0)
 return <>
  <div className="switchstats">{['积分榜','每局战果','计分规则'].map((x,i)=><button key={x} onClick={()=>setTab(i)} className={tab===i?'chosen':''} aria-pressed={tab===i}>{x}</button>)}</div>
  {tab===0?<Ranking r={r}/>:tab===1?<MatchList r={r}/>:<div className="scoreguide">
   <b>胜 +3　平 +1　负 +0</b>
   <p>同队获胜，每人都加 3 分。每局恢复满血{r.mode==='hero'?'（领袖 1.5，其他英雄 1）':r.mode==='full'?'（2 点）':'（1 点）'}，手势点数清零。积分只在本场累计。{r.mode==='hero'&&'每局结算时可以换英雄，积分随玩家保留。'}</p>
   <p>打满约定局数后，总分最高者成为 MVP。同分时先比胜局数，再比所有获胜局结束时的剩余生命之和，仍相同就并列 MVP。</p>
  </div>}
 </>
}

export function Scores({r,close}:{r:View,close:()=>void}){
 return <Dialog title={'本场积分 · 第 '+r.game+' / '+r.games+' 局'} icon={<Trophy/>} close={close} large>
  <div className="stats-inner"><StatTabs r={r}/><p className="statnote">每局胜 3 分 · 平 1 分 · 负 0 分</p></div>
 </Dialog>
}

export function FinalBoard({r,ask,busy,close,log,leave}:{r:View,ask:Send,busy:boolean,close:()=>void,log:()=>void,leave:()=>void}){
 const [stop,setStop]=useState(false)
 const {events}=useContext(Context)
 const final=r.game===r.games,host=r.host===r.me
 const stars=r.players.filter(p=>(final?r.mvps:r.winners||[]).includes(p.id))
 const head=stars.map(p=>p.name).join('、')
 const s=stars[0]&&r.scores[stars[0].id]
 const victory=final?r.mvps.includes(r.me):r.winners?.includes(r.me)
 const nextLineup=r.players.map(p=>({...p,avatar:r.nextHeroes?.[p.id]??p.avatar}))
 const lastNames=r.players.filter(p=>r.winners?.includes(p.id)).map(p=>p.name).join('、')
 return <div className={'endshade '+(final?'matchfinal':'intermission')}>
  {(final||victory)&&<div className="confetti">{Array.from({length:44},(_,i)=><i key={i} style={{left:((i*23)%100)+'%',animationDelay:-(i%13)*.32+'s',background:['#ffce31','#ff595c','#21dfba','#fff6cf'][i%4]}}/>)}</div>}
  <div className="standwrap">
   <div className="medals">
    <div className="podium">
     {final?<GameImage className="bigmvp" src="/mvp.webp" alt={stars.length>1?'并列 MVP':'全场 MVP'}/>:<h2>{!head?'本局平局':victory?'本局获胜！':'本局结束'}</h2>}
     {!!stars.length&&<div className="champions">{stars.map(p=><Face key={p.id} n={p.avatar}/>)}</div>}
     <div className="champname">{final&&stars.length>1&&'并列 MVP · '}{head||'全员出局'}</div>
     <p>{final&&s?s.points+' 积分  ·  '+s.wins+' 胜  ·  '+s.draws+' 平':'第 '+r.game+' / '+r.games+' 局  ·  '+r.round+' 回合'}</p>
    </div>
    <div className="leaderboard">
     <div className="scoretitle"><b><Trophy/>{final?'全场结算':'局间结算'}</b><span>{final?'共 '+r.games+' 局':'第 '+r.game+' / '+r.games+' 局'}</span><button aria-label="查看牌桌" className="orb close" onClick={close}><X/></button></div>
     <div className="roundresult">{lastNames?'本局 '+lastNames+' 获胜':'本局平局'}<em>我 +{r.scores[r.me].last} 分</em></div>
     <StatTabs r={r}/>
     {r.mode==='hero'&&<HeroPicker after={final?'下场':'下局'} value={nextLineup.find(p=>p.id===r.me)!.avatar} players={nextLineup}
       busy={busy} change={avatar=>ask({op:'hero',avatar,game:r.game})}/>}
     <div className="replay">
       <ReactionsButton small/>
       {host?<button className="action gold" disabled={busy} onClick={()=>ask(final?{op:'start',seconds:r.seconds,targetSeconds:r.targetSeconds,games:r.games}:{op:'next',game:r.game})}>{final?<RefreshCw/>:<Gamepad2/>}{final?'再来一场':'开始第 '+(r.game+1)+' 局'}</button>:<p>等待房主{final?'再开一场':'开始下一局'}<span className="dots"/></p>}
     </div>
     <div className="resultlinks"><button onClick={log}>本局战报</button>{host&&!r.practice&&<button disabled={busy} onClick={()=>final?ask({op:'lobby'}):setStop(true)}>{final?'返回房间':'结束本场'}</button>}<button onClick={leave}>离开</button></div>
    </div>
    <div className="endbubbles">{events.map(e=><div key={e.id}>{r.players.find(p=>p.id===e.player)?.name}<Reaction kind={e.kind}/></div>)}</div>
   </div>
  </div>
  {stop&&<Dialog title="提前结束本场？" close={()=>setStop(false)}><p className="prompt">还有 {r.games-r.game} 局未完成。返回房间将清空本场积分。</p><div className="row"><button className="action cream" onClick={()=>setStop(false)}>继续比赛</button><button className="action red" onClick={()=>ask({op:'lobby'})}>确认结束</button></div></Dialog>}
 </div>
}
export function Latency({ms}:{ms:number}){
 return <span className={'latency '+(ms>450?'slow':'')} title="本机到牌桌最近几次请求的平均往返时间"><Wifi/>{ms?ms+' ms':'测速中'}</span>
}
