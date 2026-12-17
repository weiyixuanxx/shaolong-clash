"use client"
import {useEffect,useRef,useState} from 'react'
import {BookOpen,GraduationCap,History,LogOut,RotateCcw,Trophy,Volume2,VolumeX} from 'lucide-react'
import {lessonCount,lessonMove,lessonTitle,newLesson} from '../lib/lesson'
import {sound,unlock} from '../lib/audio'
import {unlockMusic} from '../lib/music'
import type {RoomAction} from '../lib/room'
import {Arena} from './Table'
import {Dialog,Guide,RecordBook} from './Details'
import {Reactions} from './Social'
import {upgradeBackdrop} from './GameImage'
import {Reward} from './Modes'
import {Duel} from './Duel'

type Props={avatar:number,name:string,voice:boolean,volume:()=>void,close:()=>void,play:()=>void}
type Panel='exit'|'atlas'|'log'|'restart'|''
export function Tutorial({avatar,name,voice,volume,close,play}:Props){
 const [session,reset]=useState(0)
 const [r,setRoom]=useState(()=>newLesson(avatar,name))
 const [panel,open]=useState<Panel>('')
 const [toast,announce]=useState('')
 const offset=useRef(0)
 const dismiss=()=>open('')
 const end=r.phase==='over'
 const duel=r.phase==='rps'||r.phase==='reward'
 useEffect(()=>{upgradeBackdrop('table');sound('go')},[])
 useEffect(()=>{
  if(!toast)return
  const id=setTimeout(()=>announce(''),2200)
  return ()=>clearTimeout(id)
 },[toast])
 useEffect(()=>{
  if(end)sound('win')
  else if(r.phase==='reward'||r.rps?.show?.winner===r.me)sound('coin')
  else if(r.phase==='reveal')sound(r.round===1||r.round===3?'coin':'hit')
  else if(r.phase==='pick')sound('deal')
 },[r.phase,r.rps?.show,r.round,r.me,end])
 function restart(){
  dismiss()
  announce('')
  reset(id=>id+1)
  setRoom(newLesson(avatar,name))
 }
 function ask(a:RoomAction){
   if(a.op==='emote'||a.op==='chat'){
     const event={player:r.me,at:Date.now(),id:crypto.randomUUID()}
     if(a.kind)setRoom({...r,emotes:[{...event,kind:a.kind}]})
     if(a.text)setRoom({...r,emotes:[],chats:[...r.chats.slice(-29),{...event,text:a.text}]})
     return
   }
   if(a.op==='leave'){open('exit');return}
   announce('')
   setRoom(lessonMove(r,a))
 }
 return <Reactions key={session} r={r} ask={ask} offset={offset}><main className={'game academy mode-classic '+r.phase} onKeyDownCapture={()=>{unlock();unlockMusic()}} onPointerDownCapture={e=>{unlock();unlockMusic();if((e.target as Element).closest('button'))sound()}}>
  <header>
   <div className="line">
    <button className="orb" aria-label="退出教程" onClick={()=>open('exit')}><LogOut className="leave"/></button>
    <div className="minor"><GraduationCap/>新手教程</div>
   </div>
   <div className="lesson-progress" aria-label={'教学进度 '+r.round+' / '+lessonCount}>
    <div><span>{r.round} / {lessonCount}</span><b>{lessonTitle(r)}</b><span>不限时</span></div>
    <div aria-hidden>{Array.from({length:lessonCount},(_,i)=><i className={i<r.round?'filled':''} key={i}/>)}</div>
   </div>
   <div className="tools">
    <button className="orb" title="重新教学" aria-label="重新教学" onClick={()=>open('restart')}><RotateCcw/></button>
    <button className="orb" title="回合战报" aria-label="回合战报" onClick={()=>open('log')}><History/></button>
    <button className="orb" title="卡牌图鉴" aria-label="卡牌图鉴" onClick={()=>open('atlas')}><BookOpen/></button>
    <button className="orb lesson-sound" onClick={volume} aria-label={voice?'关闭音效':'开启音效'}>{voice?<Volume2/>:<VolumeX/>}</button>
   </div>
  </header>
  <div inert={duel}><Arena key={r.round} room={r} lesson ask={ask} busy={false} offset={offset} notify={announce} panel={open}/></div>
  {duel&&<>{r.phase==='rps'?<Duel lesson r={r} ask={ask} busy={false} offset={offset}/>:<Reward lesson r={r} ask={ask} busy={false} offset={offset}/>}</>}
  {end&&<section className="lesson-finish">
   <h2><Trophy/>教学通关！</h2>
   <p>你在第 6 回合赢得了胜利！正式对局有倒计时，时间到会自动打出最后选中的牌。</p>
   <div className="row"><button className="action cream" onClick={close}>返回大厅</button><button className="action gold" onClick={play}>单人游戏</button></div>
   <button className="lesson-repeat" onClick={restart}><RotateCcw size={16}/>再练一遍</button>
  </section>}
  {(panel==='restart'||panel==='exit')&&<Dialog title={panel==='exit'?'退出教程？':'重新开始教程？'} close={dismiss}>
   <p className="prompt">本局教学进度会清空，不影响正式对局和积分。</p>
   <div className="row"><button className="action cream" onClick={dismiss}>继续练习</button><button className="action gold" onClick={panel==='exit'?close:restart}>{panel==='exit'?'返回大厅':'重新开始'}</button></div>
  </Dialog>}
  {panel==='atlas'&&<Guide initial="econ" close={dismiss}/>}
  {panel==='log'&&<RecordBook room={r} close={dismiss}/>}
  {toast&&!panel&&<div className="toast" role="status">{toast}</div>}
 </main></Reactions>
}
