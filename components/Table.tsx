"use client"
import {useRef, useEffect, useState, useContext, type RefObject, type CSSProperties, type ReactNode} from 'react'
import {Check, Copy, Crosshair, Crown, Drone, History, Lock, Share2, Skull, Sparkles, UserPlus, Users, X, Zap, Bot, ChevronLeft, ChevronRight} from 'lucide-react'
import {assignTarget,partIcon} from '../lib/aiming'
import {Vitals,Energy} from './Vitals'
import {LessonCoach} from './LessonCoach'
import {lessonCard,lessonTargets} from '../lib/lesson'
import {HeroPicker,HeroAction} from './Heroes'
import {ModePicker,RoundArt} from './Modes'
import {maxHealth,modes, activeSkill, characterNames, cardsFor, eventText, skillText, slots, gunsAimedAt, recommendTargets, invalid, type Card, type Move, type Player} from '../lib/engine'
import type {View, RoomAction} from '../lib/room'
import {Face, Tabs, cardFor, Dialog} from './Details'
import CardArt from './CardArt'
import {DroneFlight} from './DroneFlight'
import {sound} from '../lib/audio'
import {EntityRack} from './EntityRack'
import PieceArt from './PieceArt'
import {TargetPicker} from './TargetPicker'
import {Duel} from './Duel'
import {AimLines, choices, seatColor} from './AimLines'
import {SeatSocial,Bubble,Context} from './Social'
import {EggIcon} from './Eggs'
import { MatchOptions, FinalBoard, Latency } from './Series'

type Props={room:View,ask:(x:RoomAction)=>void,busy:boolean}
export function Lobby({room:r,ask,busy,copy,copied,ms}:Props&{ms:number,copy:(link?:boolean)=>void,copied:boolean}){
 const host=r.me===r.host
 const [secs,time]=useState(r.seconds),[targetSeconds,aimTime]=useState(r.targetSeconds),[games,tally]=useState(r.games)
 const [mode,setMode]=useState(r.mode)
 const [kick,setKick]=useState<Player|null>(null)
 function configure(next:Pick<RoomAction,'seconds'|'targetSeconds'|'mode'|'games'>){
  ask({op:'configure',mode,seconds:secs,targetSeconds,games,...next})
 }
 return <div className="waitroom">
  <div className="lobby-box">
   <div className="invitebar"><div><div className="invite-label">房间口令<Latency ms={ms}/></div>
    <button className="codebtn" onClick={()=>copy()} title="复制房间口令">{r.code}{copied?<Check/>:<Copy/>}</button></div>
    <button className="action blue" onClick={()=>copy(true)}><Share2/>邀请好友</button>
   </div>
   <div className="lobbyline"><b><Users/>已入座 {r.players.length} / 6</b>{host&&<button className="botlink" disabled={busy||r.players.length>=6} onClick={()=>ask({op:'addbot'})}><Bot/>添加电脑</button>}</div>
   <div className="seats">
    {Array.from({length:6},(_,i)=>{
     const p=r.players[i]
     return p?<div key={p.id} className={'spot '+(p.id===r.me?'mine':'')}>
      {p.id===r.host?<i className="crown"><Crown fill="#ffc82e"/>房主</i>:p.bot?<i className="bot"><Bot/>电脑</i>:null}
      <Bubble id={p.id} flip={i%3===2}/><Face n={p.avatar}/><strong>{p.name}{p.id===r.me&&<em>我</em>}</strong>
      {p.id===r.me&&<SeatSocial/>}
      {host&&p.id!==r.me&&<button className="cut" onClick={()=>setKick(p)} aria-label={'移出'+p.name}><X/></button>}
     </div>:<button key={i} className="empty" onClick={()=>copy(true)} aria-label="邀请好友"><UserPlus/><span>邀请好友</span></button>
    })}
   </div>
   {host&&<ModePicker mode={mode} change={m=>{setMode(m);configure({mode:m})}}/>}
   {(host?mode:r.mode)==='hero'&&<HeroPicker players={r.players} change={avatar=>ask({op:'hero',avatar})} busy={busy||r.mode!=='hero'} value={r.players.find(p=>p.id===r.me)!.avatar}/>}
   {host?<div className="lobbyfoot"><MatchOptions games={games} seconds={secs} targetSeconds={targetSeconds} onTargetSeconds={v=>{aimTime(v);configure({targetSeconds:v})}} onGames={v=>{tally(v);configure({games:v})}} onSeconds={v=>{time(v);configure({seconds:v})}}/>
    <div className="opengame"><button className="action gold" onClick={()=>ask({op:'start',seconds:secs,targetSeconds,games,mode})} disabled={busy||r.players.length<2}>{r.players.length>1?'开始对战':'等待玩家'}</button>
    <small>胜 +3　平 +1　负 +0</small></div>
   </div>:<div className="waiting"><b>{modes[r.mode].name} · {r.games} 局 · 选卡 {r.seconds?r.seconds+' 秒':'不限时'} · 选目标 {r.targetSeconds?r.targetSeconds+' 秒':'不限时'}</b><br/>等待房主开始对战<span className="dots"/></div>}
  </div>
  {kick&&<Dialog close={()=>setKick(null)} title="移出玩家？"><p className="prompt">将 {kick.name} 移出这张牌桌？</p><div className="row"><button className="action cream" onClick={()=>setKick(null)}>取消</button><button className="action red" disabled={busy} onClick={()=>{ask({op:'remove',target:kick.id});setKick(null)}}>确认移出</button></div></Dialog>}
 </div>
}
function Timer({r,offset}:{r:View,offset:RefObject<number>}){
 const targeting=r.phase==='target'
 const pending=targeting&&!!r.mine&&choices(r.mine).includes('')
 const ticking=((!r.mine&&r.phase==='pick')||pending)&&!!r.players.find(p=>p.id===r.me)?.hp
 const untimed=(targeting||r.phase==='pick')&&!r.until
 const limit=targeting?r.targetSeconds*1000:r.phase==='reveal'?3300:r.seconds*1000
 const [left,set]=useState(()=>Math.max(0,r.until-Date.now()-offset.current))
 useEffect(()=>{
  if(!r.until)return
  let tick=0
  function update(){const ms=Math.max(0,r.until-Date.now()-offset.current);set(ms)
    const i=Math.ceil(ms/1000)
    if(i>0&&i<=3&&tick!==i&&ticking){sound('tick');tick=i}
  }
  update();const id=setInterval(update,100);return()=>clearInterval(id)
 },[r.until,ticking,offset])
 return <div className={'roundclock '+(untimed?'untimed':(r.phase==='pick'||targeting)&&left<4100?'hurry':'')}>
   <span><small>{r.game}/{r.games} 局 · 第 {r.round} 回合</small>{targeting?'选目标':r.phase==='pick'?'选卡':'结算'}</span><b>{untimed?'不限时':r.phase==='pick'||targeting?Math.ceil(left/1000)+'s':r.phase==='over'?'结束':'翻牌'}</b>
   <div><i style={{transform:'scaleX('+(untimed?1:Math.min(1,left/(limit||3300)))+')'}}/></div>
 </div>
}

type Position=[number,number]
const positions:Record<number,Position[]>={
 2:[[50,82],[50,18]],
 3:[[50,82],[24,28],[76,28]],
 4:[[50,82],[16,48],[50,18],[84,48]],
 5:[[50,82],[14,60],[29,21],[71,21],[86,60]],
 6:[[50,82],[15,67],[19,27],[50,17],[81,27],[85,67]]
}
function Artwork({c}:{c:Card}){
 return <div className={'sample '+c.group}><CardArt id={c.id}/></div>
}
function Motion({people,r,coords}:{people:Player[],r:View,coords:Position[]}){
 const history=r.history[0]
 if(!history)return null
 return <div className="motion" aria-hidden>{people.map((p,i)=>{
   const m=history.moves[p.id]
   if(!m)return null
   const c=cardFor(m.card)
   const destinations=c.aim==='all'?people.filter(q=>q.id!==p.id&&history.moves[q.id]&&(m.card!=='pulse'||q.team!==p.team)).map(q=>q.id):choices(m)
   return destinations.map((id,part)=>{
    const j=people.findIndex(t=>t.id===id)
    if(j<0)return null
    return <div key={i+'x'+part} className={'flight '+c.group} style={{'--fromX':coords[i][0]+'%','--fromY':coords[i][1]+'%','--toX':coords[j][0]+'%','--toY':coords[j][1]+'%','--delay':(i*.065+part*.105)+'s'} as CSSProperties}>
      <div className="roundart"><PieceArt id={partIcon(m.card,part)}/></div><i/>
    </div>
   })
 })}</div>
}
function PlayerSpot({p,r,selected,eligible,point,choose,delta,rose,focus,pieces,breach}:{pieces?:ReactNode,breach:boolean,focus?:boolean,p:Player,r:View,selected:boolean,eligible:boolean,point:Position,choose:()=>void,delta:number,rose:boolean}){
 const reveal=r.phase==='reveal',show=r.phase==='target'
 const m=reveal?r.history[0]?.moves[p.id]:show?r.publicMoves?.[p.id]||(r.me===p.id?r.mine:null):null
 const mine=p.id===r.me, dead=p.hp<=0
 const confirmed=show&&!r.targetSeconds&&r.ready.includes(p.id)&&!p.bot
 const me=r.players.find(x=>x.id===r.me)!
 const {egg,quickEgg,eggHits}=useContext(Context)
 const throwing=egg?.target===p.id
 const victim=!!egg&&p.team!==me.team
 const statuses=[r.mode==='hero'&&p.name!==characterNames[p.avatar]?characterNames[p.avatar]:'',p.debt?'还债 '+p.debt+' · '+p.due+'回合':'',p.shocked?'仅攻击':'',p.drone?'巡飞弹':'',p.bounce.length?'将反弹':'',r.players.some(x=>x.bounce.includes(p.id))?'被反弹':'',p.team===me.team&&!mine?'队友':''].filter(Boolean)
 const card=m?cardFor(m.card):null
 const names=m?[...new Set(choices(m))].map(id=>r.players.find(t=>t.id===id)?.name).filter(Boolean).join('、'):''
 return <div className={'player '+(dead?'dead ':'')+(mine?'self ':'')+(selected?'target ':'')+(eligible?'aimable ':'')+(reveal&&delta<0?'ouch ':'')+(focus?'lesson-aim ':'')+(victim?'egg-victim ':'')+(throwing?'egg-locked':'')}
   style={{left:point[0]+'%',top:point[1]+'%','--seat':seatColor(p)} as CSSProperties}>
   <button type="button" className="player-hit" data-aim-id={eligible&&!egg?p.id:undefined} title={p.name+' · 生命 '+p.hp+' · 能量 '+p.energy} onClick={egg?()=>victim?egg.fire(p.id):egg.cancel():choose} aria-label={(throwing?'暂停扔鸡蛋给':victim?'扔鸡蛋给':eligible?'选择目标':'')+p.name+'，生命 '+p.hp+'，点数 '+p.energy+(card?'，'+card.name:'')} aria-pressed={victim?throwing:selected}/>
   <Bubble id={p.id} flip={point[0]>62}/><span className="char" data-egg-seat={p.id}><Face n={p.avatar}/>{eggHits?.(p.id)}{victim&&<i className="egg-marker"><EggIcon/></i>}
   {quickEgg&&p.team!==me.team&&r.phase!=='target'&&<button type="button" className="egg-quick" aria-label={'连续扔鸡蛋给'+p.name} title="点头像连续扔鸡蛋" onClick={()=>quickEgg(p.id)}/>}{dead&&<i className="ko">出局</i>}
   {(confirmed||r.phase==='pick'&&r.ready.includes(p.id))&&!dead&&<span className="ready" title={confirmed?'已确认':'已锁定'}><Check/></span>}
   {eligible&&!egg&&!confirmed&&<span className="aim"><Crosshair/></span>}
   {mine&&<b className="who">我</b>}{!mine&&p.bot&&<i className="chipbot"><Bot/></i>}
   {mine&&r.phase!=='rps'&&r.phase!=='reward'&&<SeatSocial/>}
   </span>
   <span className="info"><strong>{p.name}</strong><Vitals hp={p.hp} energy={p.energy} maxHP={maxHealth(r.mode,p.avatar)}/></span>
   {pieces}
   {statuses.length>0&&<span className="states">{statuses.join(' · ')}</span>}
   {show&&card&&<span className={'public-card '+card.group+(breach?' breached':'')}>{card.name}{breach&&' · 破防'}{m?.drone&&<Drone size={15}/>}</span>}
   {reveal&&card&&<span className={'stamp '+card.group+' '+(point[0]>70?'flip':'')}>
     <span><CardArt id={card.id}/></span><b>{card.name}</b>{names&&<small>对 {names}</small>}
   </span>}
   {reveal&&(delta!==0||rose)&&<b className={'amount '+(rose||delta>0?'healed':'')}>{rose?'再起！':delta>0?(delta===p.hp?'复活！':'+'+delta):delta}</b>}
 </div>
}

type ArenaProps=Props&{lesson?:boolean,offset:RefObject<number>,notify:(s:string)=>void,panel:(s:'log'|'exit'|'atlas')=>void}
export function Arena({room:r,ask,busy,offset,notify,panel,lesson=false}:ArenaProps){
 const me=r.players.find(p=>p.id===r.me)!,idx=r.players.indexOf(me)
 const people=r.players.slice(idx).concat(r.players.slice(0,idx))
 const coords=positions[people.length].map(([x,y],i):Position=>
   r.phase==='target'&&people.length>=5&&i>0&&y>=60?[x,56]:[x,y])
 const {egg,eggLayer}=useContext(Context)
 const goal=lesson?lessonCard(r):undefined
 const danger=r.mode==='night'&&r.round%3===0
 const [group,setGroup]=useState<Card['group']>(()=>lesson?'econ':r.draft?cardFor(r.draft.card,r.mode).group:
   me.shocked||danger||me.energy>=.5&&!me.debt?'atk':'econ')
 const [local,setLocal]=useState<Move|null>(null)
 const [aim,setAim]=useState<{slot:number,targets:string[]}|null>(null)
 const [peek,setPeek]=useState(''),[end,showEnd]=useState(true)
 // Arena is keyed by game and round. Freeze the initial values for reveal animations.
 const [prev]=useState(r.players)
 const rail=useRef<HTMLDivElement>(null)
 const reveal=r.phase==='reveal',over=r.phase==='over',picking=r.phase==='pick'&&me.hp>0&&!r.mine
 const move=r.mine||local||r.draft
 const selected=move?.card||''
 const chosen=cardFor(selected,r.mode)
 const wants=chosen&&slots(selected).length>0
 const targeting=r.phase==='target'
 const canTarget=targeting&&me.hp>0&&r.mine&&wants
 const targets=aim?.targets||(r.mine?choices(r.mine):[])
 const slot=aim?.slot??Math.max(0,targets.indexOf(''))
 const focus=lesson&&targeting&&lessonTargets(r)[slot]!==targets[slot]?lessonTargets(r)[slot]:undefined
 const visibleMoves={...r.publicMoves}
 if(r.mine&&targeting)visibleMoves[me.id]={...r.mine,targets,target:targets[0]}
 const reason=selected?invalid(r.players,me.id,r.round,{card:selected},true):''
 const won=r.winners?.includes(r.me)
 const hand=cardsFor(r.mode).filter(c=>c.group===group)
 const special=r.mode==='hero'?(activeSkill(me)?'':skillText(me)):eventText(r.mode,r.round)
 const pub=r.history[0]
 const reward=pub?.kills?.[me.id]||0
 const contested=pub?.contests?.some(c=>c.contenders.includes(me.id))
 const defenseLog=pub?.logs.find(line=>line.startsWith(me.name+' ')&&/借债当回合被命中|巡飞弹抵挡了|巡飞弹不防御|刚挂巡飞弹/.test(line))
 const talentLog=pub?.logs.find(line=>/发动诈骗|触发再起|发动缴械|保留缴械/.test(line))
 const survivors=r.players.filter(p=>p.hp>0)
 const ready=r.ready.length,real=survivors.filter(p=>!p.bot).length

 useEffect(()=>{
   const row=rail.current
   if(!row)return
   const focus=row.querySelector<HTMLElement>('.lesson-pick')
   row.scrollTo({left:focus?focus.offsetLeft-row.offsetLeft+(focus.offsetWidth-row.clientWidth)/2:0})
 },[group,r.round,lesson])
 function pickGroup(g:Card['group']){
   if(!picking)return
   if(me.shocked&&g!=='atk'){notify('受到电击，本回合只能出攻击牌');return}
   setPeek('');setGroup(g)
 }
 function draft(card:string,drone:boolean){
   const move={card,drone}
   setLocal(move);setPeek('')
   ask({op:'draft',move,round:r.round})
   sound('deal')
 }
 function pick(c:Card){
   if(!picking)return
   const problem=invalid(r.players,me.id,r.round,{card:c.id},true)
   if(problem){setPeek(c.name+' · '+problem);return}
   draft(c.id,!!(me.drone&&move?.drone&&c.group==='atk'))
 }
 function launch(){
   if(!picking||busy||!me.drone)return
   if(chosen?.group!=='atk'){
     pickGroup('atk')
     setPeek('先选攻击牌，再点发射巡飞弹')
     return
   }
   draft(selected,!move?.drone)
 }
 function submit(){
   if(!picking||busy)return
   if(!chosen||reason){notify(reason||'先选择一张手势牌');return}
   sound('go');ask({op:'play',move:{card:selected,drone:!!move?.drone},round:r.round})
 }
 function eligible(p:Player){
   return !!canTarget&&!invalid(r.players,me.id,r.round,{card:selected,target:p.id})
 }
 function autoAim(){
   if(!canTarget||!r.mine||lesson)return
   const fixed=targets.includes('')?targets:[]
   const next=recommendTargets(r.players,me.id,r.round,visibleMoves,fixed)
   if(!next.length)return
   setAim({targets:next,slot})
   ask({op:'target',round:r.round,targets:next})
   sound('go')
 }
 function clickPlayer(p:Player,index=slot){
   if(!canTarget){notify(p.name+' · '+p.hp+' 生命 · '+p.energy+' 点'+(r.mode==='hero'?' · '+characterNames[p.avatar]+' · '+skillText(p):''));return}
   if(!eligible(p)){notify(chosen.aim==='dead'?'请选择已出局的玩家':chosen.id==='gift'?'请选择另一名存活玩家':'请选择存活的对手');return}
   const selection=assignTarget(targets,index,p.id)
   setAim(selection)
   const next=selection.targets
   if(next.length===1)ask({op:'target',round:r.round,target:p.id})
   else ask({op:'target',round:r.round,targets:next})
   sound('go')
 }
 const candidates=people.filter(eligible)
 const pieces=canTarget&&candidates.length>0&&<EntityRack key={r.game+'-'+r.round+'-'+selected}
   card={selected} me={me} candidates={candidates} choose={clickPlayer} targets={targets} slot={slot}
   onSlot={slot=>setAim({slot,targets})}/>
 const detail=peek||(!chosen&&(me.shocked?'受到电击，本回合只能攻击':me.debt?'还债 '+me.debt+' 点 · 还剩 '+me.due+' 回合':r.players.some(p=>p.bounce.includes(me.id))?'反弹即将命中，可用超防':null))
 const winNames=people.filter(p=>r.winners?.includes(p.id)).map(p=>p.name)
 return <>
  {!lesson&&r.phase!=='rps'&&<Timer key={r.phase+r.round} r={r} offset={offset}/>}
  <section className={'board n'+people.length}>
   <div className="cloth"/>
   {r.phase==='pick'&&<RoundArt mode={r.mode} round={r.round}/>}
   {r.mode==='hero'&&<HeroAction key={r.round} r={r} me={me} card={selected} ask={ask} offset={offset}/>}
   {targeting&&<AimLines people={people} coords={coords} moves={visibleMoves}/>}
   {eggLayer}
   {egg&&<div className="egg-prompt">
    <EggIcon/><span role="status">{egg.target?<><b>连扔中</b> · 再点暂停</>:'点头像连续扔鸡蛋'}</span>
    <button type="button" onClick={egg.cancel} title="退出连扔 · Esc" aria-label="取消扔鸡蛋"><X size={17}/></button>
   </div>}
   {!egg&&!targeting&&<div className="centerstage" key={r.phase+r.round}>
    {reveal?<><b className={'boom '+(reward?'bonus-pop':'')}>{reward?(me.debt?'待分配 +'+reward:'击杀 +'+reward+' 点'):'亮牌！'}</b>
       <span>{contested?'即将猜拳夺点':pub?.contests?.length?'多人击杀 · 即将猜拳':reward&&me.debt?'即将选择清债或收下点数':survivors.length+' 人存活'}</span></>:
     over&&lesson?<strong>你赢了！</strong>:over?<button className="action gold" onClick={()=>showEnd(true)}>{r.game===r.games?'全场结算':'本局结果'}</button>:
     lesson&&(r.phase==='rps'||r.phase==='reward')?null:r.mine?<><strong>已锁定</strong><span>选卡 · {ready}/{real}</span></>:
     me.hp===0?<><strong>观战中</strong><span>等待复活</span></>:
     chosen?<><strong>{chosen.id==='charge'&&me.debt?'还债':chosen.name}</strong><span>{lesson?selected===goal?.id?'等待锁定':'可重新选牌':!r.until?'选好后锁定卡牌':wants?'自动出牌 · 再选人':'到时自动出牌'}</span></>:
     <><strong>选择卡牌</strong><span>{survivors.length} 人存活</span></>}
    {r.phase==='pick'&&special&&<small className={'mode-message'+(danger?' danger':'')}>{special}</small>}
   </div>}
   {people.map((p,i)=><PlayerSpot key={p.id} pieces={i===0?pieces:null}
    breach={targeting&&visibleMoves[p.id]?.card==='duck'&&gunsAimedAt(visibleMoves,p.id)>=2}
    focus={p.id===focus} point={coords[i]} p={p} r={r} selected={targeting&&targets.includes(p.id)} eligible={eligible(p)} choose={()=>clickPlayer(p)} rose={r.mode==='hero'&&p.avatar===6&&!!p.talentUsed&&!prev.find(x=>x.id===p.id)?.talentUsed} delta={p.hp-(prev.find(x=>x.id===p.id)?.hp??p.hp)}/>)}
   {reveal&&<Motion people={people} r={r} coords={coords}/>}
   {reveal&&pub?.droneShots?.length?<DroneFlight people={people} coords={coords} shots={pub.droneShots}/>:null}
  </section>
  {lesson&&<LessonCoach r={r} slot={slot} group={group} next={()=>ask({op:'next',round:r.round})}/>}
  {(!lesson||(!over&&!targeting))&&<section className="tray" data-guide={goal&&group!==goal.group?goal.group:undefined}>
   {lesson&&r.phase==='reward'?<div className="outcome">击杀奖励</div>:r.phase==='rps'?<div className="outcome">猜拳夺点</div>:targeting?<TargetPicker r={r} ask={ask} hasTargets={!!pieces} autoAim={autoAim} targets={targets}/>:picking?<div className="selector">
    <div className="traytop"><div className="account"><Energy value={me.energy} large slots={r.mode==='full'?6:5}/></div><Tabs group={group} change={pickGroup}/><button className="helpbtn" onClick={()=>panel('atlas')}><Sparkles/>图鉴</button></div>
    <div className="railbox">
     {hand.length>5&&<button className="scrollbtn" aria-label="向前翻牌" onClick={()=>rail.current?.scrollBy({left: -rail.current.clientWidth*.8,behavior:'smooth'})}><ChevronLeft/></button>}
     <div className="hand" ref={rail} key={group}>{hand.map((c,i)=>{
       const problem=invalid(r.players,me.id,r.round,{card:c.id},true)
       const closed=r.round<(c.minRound??1)
       return <button key={c.id} disabled={closed} aria-pressed={selected===c.id} aria-label={(me.debt&&c.id==='charge'?'还债':c.name)+'，'+c.cost+' 点'+(closed?'，'+problem:'')} title={c.desc+(problem?' · '+problem:'')} style={{'--i':i} as CSSProperties} className={'card '+c.group+(selected===c.id?' selected':'')+(problem?' blocked':'')+(goal?.id===c.id&&selected!==c.id?' lesson-pick':'')} onClick={()=>pick(c)}>
        <span className="cost"><Zap fill="#ffdb40"/>{c.cost}</span><span className="picture"><CardArt id={c.id}/></span>
        {closed&&<span className="round-gate">第 {c.minRound} 回合开放</span>}
        <strong>{me.debt&&c.id==='charge'?'还债':c.name}</strong>
       </button>})}</div>
     {hand.length>5&&<button className="scrollbtn" aria-label="向后翻牌" onClick={()=>rail.current?.scrollBy({left:rail.current.clientWidth*.8,behavior:'smooth'})}><ChevronRight/></button>}
    </div>
    <div className="controls"><div className="hint" aria-live="polite">
     {detail&&<em>{detail}</em>}
     {lesson&&!chosen?<span>{!detail&&(goal?.desc)}</span>:chosen?<span>{!peek&&<b>{chosen.name} · </b>}{chosen.desc}</span>:<span>{r.round===1&&(group==='econ'||group==='skill')?'首回合禁用夹子和借债。可先上膛攒 1 点。':group==='atk'?'点牌即选，下阶段点头像选人':group==='def'?'预测对手的进攻，选择防御手势':group==='skill'?'选择一张功能牌，查看效果':'点牌即选，到时自动打出最后一张选中的牌。'}</span>}
    </div>
    {me.drone&&<button type="button" className="drone-launch" data-ready={chosen?.group==='atk'} disabled={busy}
      aria-pressed={!!move?.drone} onClick={launch} title="选好攻击牌后发射，每个命中的目标增伤 1。锁定前可取消。">
     <CardArt id="drone"/><span><b>{move?.drone?'已备发 +1':'发射巡飞弹'}</b>
     <small>{move?.drone?'点击取消':chosen?.group==='atk'?'命中 +1':'先选攻击牌'}</small></span>
    </button>}
    <button className="action gold lock" disabled={busy||!selected||!!reason||!!goal&&selected!==goal.id} onClick={submit}><Lock/>锁定卡牌</button></div>
   </div>:<div className="outcome">
    {reveal&&pub?<><div className="resultlist">{people.map(p=>{const m=pub.moves[p.id];if(!m)return null
      const c=cardFor(m.card),names=[...new Set(choices(m))].map(id=>people.find(x=>x.id===id)?.name).filter(Boolean).join('、');return <div className="resultitem" key={p.id}><Artwork c={c}/><b>{p.name}</b><span>{c.name}{names?' · '+names:''}</span></div>
    })}</div><button className="logshort" onClick={()=>panel('log')}><strong>{defenseLog||talentLog||pub.logs[0]||'本回合无人受伤'}</strong><span><History/>战报</span></button></>:over?<><h2>{won?'本局获胜！':winNames.length?'本局结束':'平局'}</h2><div className="row"><button className="action cream" onClick={()=>panel('log')}>战报</button><button className="action gold" onClick={()=>showEnd(true)}>查看结果</button></div></>:r.mine?<><Artwork c={chosen}/><h2>{chosen.name}{move?.drone?' + 巡飞弹':''} 已锁定</h2><p>等待全桌选卡<span className="dots"/></p></>:<><Skull size={40}/><h2>你已出局</h2><p>观战时仍可发言（T）、发表情（E），也能被六味地黄丸复活。</p><button className="action cream" onClick={()=>panel('log')}>查看战报</button></>}
   </div>}
  </section>}
  {!lesson&&r.phase==='rps'&&<Duel r={r} ask={ask} busy={busy} offset={offset}/>}
  {!lesson&&over&&end&&<FinalBoard r={r} busy={busy} ask={ask} close={()=>showEnd(false)} leave={()=>panel('exit')} log={()=>panel('log')}/>}
 </>
}
