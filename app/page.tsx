"use client"
import { upgradeBackdrop } from "../components/GameImage"
import {useCallback, useEffect, useRef, useState, type FormEvent} from "react"
import { BookOpen, Gamepad2, KeyRound, Pencil, Volume2, VolumeX, LogOut, History, Check, Users, Copy, Trophy, RefreshCw, Shuffle, UserRound } from "lucide-react"
import {Face, Guide, RecordBook, Dialog, names, RoomIcon} from "../components/Details"
import {sound,unlock,audioSetting} from "../lib/audio"
import type { RoomAction, View } from "../lib/room"
import {clipReceipt, retainClip} from "../lib/recording"
import { Lobby, Arena } from "../components/Table"

import {practice} from '../lib/practice'
import {Practice, Scores} from '../components/Series'
import {Reactions} from '../components/Social'
import {Home,Settings} from '../components/Home'
import {Tutorial} from '../components/Tutorial'
import {Reward} from '../components/Modes'
import {unlockMusic, restMusic} from '../lib/music'
type Panel = 'multi'|'settings'|'tutorial'|'quit'|'scores'|'practice'|'guide'|'profile'|'join'|'exit'|'log'|'atlas'|'heroes'|'invite'|''
type Session = {code:string,token:string}
type Result = {room?:View,token?:string,now:number,error?:string,unchanged?:boolean}
function cached(key:string){try{return localStorage.getItem('sl-'+key)||''}catch{return ''}}
function save(key:string,value:string){try{localStorage.setItem('sl-'+key,value)}catch{}}
function tabSave(value:string){try{sessionStorage.setItem('sl-tab',value)}catch{}}

export default function Page(){
 const [room,setRoom]=useState<View|null>(null)
 const [panel,show]=useState<Panel>('')
 const [avatar,setAvatar]=useState(0), [name,setName]=useState(names[0])
 const [a,setA]=useState(0),[n,setN]=useState('')
 const [code,setCode]=useState('')
 const [voice,setVoice]=useState(true)
 const [ms,setMs]=useState(0)
 const [busy,setBusy]=useState(false),[broken,setBroken]=useState(false)
 const [err,setError]=useState(''),[toast,setToast]=useState('')
 const [recover,setRecover]=useState(false)
 const [copied,setCopied]=useState(false)
 const current=useRef<View|null>(null),session=useRef<Session|null>(null)
 const lock=useRef(false),offset=useRef(0),started=useRef(false),epoch=useRef(0)
 const sequence=useRef(0)
 const clearTimer=useRef<ReturnType<typeof setTimeout>|null>(null)
 const notify=useCallback((s:string)=>{setToast(s);if(clearTimer.current)clearTimeout(clearTimer.current);clearTimer.current=setTimeout(()=>setToast(''),2450)},[])
 const open=(s:Panel)=>{setError('');show(s)}
 const close=()=>open('')
 function forget(){
   epoch.current++;current.current=null;session.current=null;setRoom(null);setMs(0);setBroken(false);setRecover(false);tabSave('');show('');setError('');setCode('')
   if(location.hash)history.replaceState(null,'',location.pathname+location.search)
 }
 const ask=useCallback(async (action:RoomAction)=>{
  const polling=action.op==='poll', joining=['create','join'].includes(action.op)
  const aux=['emote','chat','draft','target','configure','skill'].includes(action.op)
  if(!polling&&!aux&&lock.current)return
  if(!joining&&!session.current)return
  if(!polling&&!aux){setBusy(true);lock.current=true;setError('')}
  const e=epoch.current,start=Date.now()
  try{
   const data:RoomAction=joining?action:{...session.current,...action,...clipReceipt(current.current),...(polling?{version:current.current?.version}:{}),...(['draft','play','target','skill'].includes(action.op)?{game:current.current?.game}:{})}
   if(['draft','target','configure','skill'].includes(action.op))data.seq=sequence.current=Math.max(start,sequence.current+1)
   const abort=new AbortController()
   const timeout=setTimeout(()=>abort.abort(),polling&&!current.current?3500:joining?7000:6000)
   let response:Response,result:Result
   try{
    const local=data.practice===true||data.token?.startsWith('practice:')
    response=local ? await practice(data) : await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:abort.signal})
    result=await response.json()
   }finally{clearTimeout(timeout)}
   if(e!==epoch.current)return
   if(!response.ok||result.error){
    if(action.op==='leave'){forget();return}
    if(!joining&&[401,404].includes(response.status)){forget();notify(result.error||"房间已结束");return}
    if(polling)throw Error()
    const message=result.error||'操作失败，请重试'
    if(action.practice)show('');setError(message);notify(message);return
   }
   if(action.op==='leave'){forget();sound('tap');return}
   const duration=Math.max(1,Date.now()-start)
   if(!current.current||polling)setMs(prev=>!current.current||!prev?duration:Math.round(prev*.7+duration*.3))
   if(result.unchanged){setBroken(false);return}
   const r=result.room!
   if(!r)throw Error()
   if(current.current&&current.current.version>r.version)return
   if(result.token){session.current={code:r.code,token:result.token};tabSave(JSON.stringify(session.current));if(location.hash)history.replaceState(null,'',location.pathname+location.search)}
   offset.current=result.now-(start+Date.now())/2
   setBroken(false);setRecover(false)
   const prev=current.current
   if(prev?.version===r.version)return
   if(r.rps?.show&&!prev?.rps?.show)sound(r.rps.show.winner===r.me?'coin':'hit')
   if(prev?.phase!==r.phase||r.round!==prev?.round){
    if(r.phase==='lobby')sound('coin')
    if(r.phase==='pick')sound(r.round===1?'go':'deal')
    if(r.phase==='target'||r.phase==='rps')sound('deal')
    if(r.phase==='reward')sound('coin')
    if(r.phase==='reveal')sound(r.history[0]?.kills?.[r.me]?'coin':'hit')
    if(r.phase==='over')sound((r.game===r.games?r.mvps:r.winners)?.includes(r.me)?'win':'out')
    if(!prev||r.phase==='reward'||r.phase==='target'||r.phase==='rps'||r.phase==='lobby'||prev.phase==='lobby'||r.phase==='over'||prev.phase==='over')show('')
   }else if(r.players.length>(prev?.players.length||0))sound('coin')
   retainClip(r,prev)
   current.current=r;setRoom(r)
  }catch{
   if(e!==epoch.current)return
   if(polling){setBroken(true);return}
   if(action.op==='leave'){forget();return}
   if(action.practice)show('');const message=joining?'联机超时。可切换网络重试，或先试单人练习。':'连接暂时中断，请重试';setError(message);notify(message)
  }finally{if(!polling&&!aux){lock.current=false;setBusy(false)}}
 },[notify])
 useEffect(()=>{
   if(started.current)return;started.current=true
   const v=cached('muted')!=='yes';setVoice(v);audioSetting(v)
   const stored=Number(cached('face'))
   const face=names[stored]?stored:0
   let nick=cached('name')
   if(!cached('roster')){
    if(nick===['少龙','铁头','兔工头','焊工仔','大力','小黄帽'][face]){nick=names[face];save('name',nick)}
    save('roster','2')
   }
   setAvatar(face);setName(nick||names[face])
   const invitation=location.hash.match(/^#(?:room=)?(\d{6})$/)?.[1]
   try{
    const saved=JSON.parse(sessionStorage.getItem('sl-tab')||'null')
    if(typeof saved?.token==='string'&&saved.token&&(!invitation||saved.code===invitation&&!saved.token.startsWith('practice:'))){session.current=saved;setRecover(true);return}
   }catch{}
   if(invitation){setCode(invitation);show('join')}
 },[])
 useEffect(()=>{
   if(!window.gameLite && room?.code)upgradeBackdrop("table")
 },[room?.code])
 const roomCode=room?.code
 useEffect(()=>{
   if(!roomCode&&!recover)return
   let done=false,timer:ReturnType<typeof setTimeout>
   const poll=async()=>{
    if(done)return
    if(!lock.current)await ask({op:'poll'})
    if(done)return
    const r=current.current
    let ms=!r?1300:r.phase==='lobby'||r.phase==='over'?950:r.phase==='reveal'?620:r.phase==='target'?170:r.phase==='rps'||r.phase==='reward'||r.seconds===5?285:480
    if(document.hidden)ms=r&&r.phase!=='over'&&r.phase!=='lobby'?1000:5500
    if(r?.until&&!document.hidden)ms=Math.max(155, Math.min(ms,r.until-Date.now()-offset.current+60))
    timer=setTimeout(poll,ms)
   }
   function wake(){if(!document.hidden&&!lock.current)void ask({op:'poll'})}
   document.addEventListener('visibilitychange',wake)
   timer=setTimeout(poll,recover?0:520)
   return ()=>{done=true;clearTimeout(timer);document.removeEventListener('visibilitychange',wake)}
 },[roomCode,ask,recover])
 function join(event:FormEvent){
  event.preventDefault();if(code.length!==6){setError('请输入 6 位数字口令');return}
  void ask({op:'join',name,avatar,code})
 }
 function profile(){setA(avatar);setN(name);open('profile')}
 function family(x:number){if(names[a]===n||!n.trim())setN(names[x]);setA(x)}
 function update(e:FormEvent){e.preventDefault();const value=n.trim()||names[a];setAvatar(a);setName(value);save('face',String(a));save('name',value);close();sound('coin')}
 function volume(){unlock();audioSetting(!voice);save('muted',voice?'yes':'no');setVoice(!voice);if(!voice)sound('coin')}
 function copy(link=false){
  const r=current.current;if(!r)return
  const invite=location.origin+location.pathname+'?v=21#room='+r.code
  const txt=link?'来玩《赌博：少龙工程队传奇》！房间口令 '+r.code+'  '+invite:r.code
  navigator.clipboard?.writeText(txt).then(()=>{sound('coin');setCopied(true);notify(link?'邀请已复制，发给朋友吧！':'口令已复制');setTimeout(()=>setCopied(false),2200)}).catch(()=>open('invite'))
  if(!navigator.clipboard)open('invite')
 }
 const play=room&&room.phase!=='lobby'
 function quit(){
   restMusic()
   if(window.opener || history.length===1)window.close()
   open('quit')
 }
 if(!room&&panel==='tutorial')return <Tutorial close={close} play={()=>open('practice')} avatar={avatar} name={name} voice={voice} volume={volume}/>
 if(!room&&panel==='quit')return <main className="quit-page"><h1>已退出游戏</h1><p>可以关闭这个标签页了</p><button className="action gold" onClick={()=>{unlockMusic();close()}}>返回首页</button></main>
 return <Reactions r={room} ask={ask} offset={offset}><main className={room?'game '+room.phase+' mode-'+room.mode+(room.mode==='night'&&room.round%3===0&&play?' haunt':''):'home'} onKeyDownCapture={()=>{unlock();unlockMusic()}} onPointerDownCapture={e=>{unlock();unlockMusic();if((e.target as Element).closest('button'))sound()}}>
  <header>
   {!room?<button onClick={profile} className="identity" aria-label={'编辑角色和昵称，'+name}>
     <span className="portrait"><Face n={avatar}/></span><span className="identity-name">{name}</span><Pencil size={18} strokeWidth={3}/>
   </button>:<div className="line"><button className="orb" onClick={()=>open('exit')} aria-label="离开房间"><LogOut className="leave"/></button>
    {room.practice?<span className="minor"><Gamepad2/>单人练习</span>:<button className="minor" onClick={()=>copy()} aria-label="复制口令"><span>口令</span> {room.code} {copied?<Check/>:<Copy/>}</button>}
    {play&&<button className="orb rank-button" title="本场积分" aria-label="本场积分" onClick={()=>open('scores')}><Trophy/></button>}</div>}
   <div className="tools">
    {play&&<button className="orb" title="回合战报" aria-label="回合战报" onClick={()=>open('log')}><History/></button>}
    <button className="orb handbook" onClick={()=>open('guide')} aria-label="玩法指南"><BookOpen/><span>玩法指南</span></button>
    <button className="orb" onClick={volume} title={voice?'关闭音效':'开启音效'} aria-label={voice?'关闭音效':'开启音效'}>{voice?<Volume2/>:<VolumeX/>}</button>
   </div>
  </header>
  {!room?<><Home heroes={()=>open('heroes')} single={()=>open('practice')} multi={()=>open('multi')} learn={()=>open('tutorial')} settings={()=>open('settings')} quit={quit} atlas={()=>open('atlas')}/>
   {recover&&<div className="reconnect">{broken?'暂时连不上牌桌':'正在回到牌桌…'} <button onClick={forget}>返回大厅</button></div>}
  </>:room.phase==='lobby'?<Lobby key={room.host} ms={ms} room={room} ask={ask} busy={busy} copy={copy} copied={copied}/>:room.phase==='reward'?<Reward key={room.reward?.id} r={room} ask={ask} busy={busy} offset={offset}/>:<Arena key={room.game+'-'+room.round} room={room} ask={ask} busy={busy} offset={offset} notify={notify} panel={open}/>}
  {broken&&room&&<div className="reconnect"><RefreshCw/> 正在重连…</div>}
  {panel==='multi'&&<Dialog title="多人游戏" icon={<Users/>} close={close}>
   <div className="match-launch"><p>2–6 人同桌，分享六位口令即可加入</p>
    <button className="action gold full" onClick={()=>ask({op:'create',name,avatar,games:3})} disabled={busy||recover}><RoomIcon/>{busy?'正在建房…':'创建房间'}</button>
    <button className="action blue full" onClick={()=>open('join')} disabled={busy||recover}><RoomIcon join/>口令加入</button>
    {err&&<p className="error" role="alert">{err}</p>}
   </div>
  </Dialog>}
  {panel==='settings'&&<Settings close={close} volume={volume} voice={voice}/>}
  {panel==='practice'&&<Practice avatar={avatar} ask={a=>ask({name:name===names[avatar]?names[a.avatar??avatar]:name,avatar,...a})} busy={busy} close={close}/>}
  {panel==='scores'&&room&&<Scores r={room} close={close}/>}
  {panel==='profile'&&<Dialog title="选择角色" icon={<UserRound/>} close={close}>
    <form onSubmit={update}><div className="faces">{names.map((label,i)=><button key={label} className={i===a?'chosen':''} type="button" onClick={()=>family(i)} aria-label={label} aria-pressed={i===a}><Face n={i}/><span>{label}</span>{i===a&&<Check/>}</button>)}</div>
    <label className="field">你的昵称 <small>最多 8 个字</small></label>
    <div className="edit"><input aria-label="你的昵称" placeholder={names[a]} value={n} maxLength={8} onChange={e=>setN(e.target.value)}/><button type="button" className="orb" title="随机昵称" onClick={()=>setN(['包工头','拌灰大师','王大锤','砌墙高手','抹灰战神','铁柱','钢筋侠','砖家'][Math.floor(Math.random()*8)])}><Shuffle/></button></div>
    <button className="action full gold">保存角色</button></form>
  </Dialog>}
  {panel==='join'&&<Dialog title="口令加入" icon={<KeyRound/>} close={close}>
   <form onSubmit={join} className="joinform">
    <label htmlFor="room-key">输入朋友发来的 6 位房间口令</label>
    <input className="digits" id="room-key" type="text" autoFocus inputMode="numeric" autoComplete="off" placeholder="000000" value={code} onChange={e=>{setCode(e.target.value.normalize('NFKC').replace(/\D/g,'').slice(0,6));setError('')}}/>
    {err&&<p role="alert" className="error">{err}</p>}
    <button className="action full blue" disabled={busy||code.length!==6}>{busy?'正在加入…':'加入房间'}</button>
   </form>
  </Dialog>}
  {panel==='invite'&&room&&<Dialog title="分享口令" close={close}><p>把口令或下方链接发给朋友</p><strong className="pass">{room.code}</strong><input readOnly onFocus={e=>e.target.select()} value={location.origin+location.pathname+'?v=21#room='+room.code}/></Dialog>}
  {panel==='exit'&&room&&<Dialog title="离开房间？" close={close}><p className="prompt">{room.practice?'本次练习会结束。':play&&(room.phase!=='over'||room.game<room.games)?'离开后，电脑将接管你的座位直到整场比赛结束。':'离开后将释放你的座位。'}</p><div className="row"><button className="action cream" onClick={close}>留下</button><button className="action red" disabled={busy} onClick={()=>ask({op:'leave'})}>离开房间</button></div></Dialog>}
  {(panel==='guide'||panel==='atlas'||panel==='heroes')&&<Guide mode={room?.mode} close={close} initial={panel==='heroes'?'heroes':panel==='atlas'?'econ':'rules'}/>}
  {panel==='log'&&room&&<RecordBook room={room} close={close}/>}
  {toast&&(!panel||panel==='exit')&&<div className="toast" role="status">{toast}</div>}
 </main></Reactions>
}
