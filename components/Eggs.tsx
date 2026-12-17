'use client'

import {useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject} from 'react'
import type {EggThrow,RoomAction,View} from '../lib/room'
import {incomingEggs,startEggStream,staggerEggs} from '../lib/social'

export function EggIcon(){
 return <svg className="egg-art" viewBox="0 0 64 64" aria-hidden="true">
  <g transform="rotate(22 32 32)">
   <path d="M32 3C20 3 8 26 8 40C8 54 19 61 32 61S56 54 56 40C56 26 44 3 32 3Z" fill="#f2af67" stroke="#151932" strokeWidth="4.5"/>
   <path d="M31 5.4C21 6 10.6 28 10.6 39Q12 52 28 52C43 52 50 40 46 24Q39 5 31 5.4Z" fill="#fff1c6"/>
   <path d="M19 32Q21 22 29 15" fill="none" stroke="white" strokeWidth="7" strokeLinecap="round"/>
   <path d="M30 47l1 .5m5-6h.5M23 43h.5" stroke="#d78f56" strokeWidth="3.6" strokeLinecap="round"/>
  </g>
 </svg>
}
function Splat(){
 return <svg className="egg-splat" viewBox="0 0 120 120" aria-hidden="true">
  <path fill="#fffcdf" stroke="#141b35" strokeWidth="3" strokeLinejoin="round" d="M32 40C17 20 35 15 43 25S54 31 59 16C63 3 79 13 75 26S79 38 91 29C104 19 110 32 99 40S86 55 103 58C119 60 115 73 100 73S88 79 96 88C107 100 95 106 85 98S75 85 72 104C70 119 55 116 54 104S50 82 39 94C20 116 14 96 24 86S33 74 17 73C1 72 2 58 19 56S32 53 20 47C9 42 13 32 23 37Z"/>
  <path d="M32 63Q34 33 65 36Q87 38 88 60Q86 84 60 84Q37 83 32 63Z" fill="#ff9b12" stroke="#922e16" strokeWidth="3"/>
  <ellipse cx="58" cy="55" rx="22" ry="17" fill="#ffcf12"/>
  <path d="M44 54Q47 46 57 45" stroke="#fff8b1" strokeWidth="7" fill="none" strokeLinecap="round"/>
  <path d="M11 19l12 8M88 6l-3 9M103 78l11 4" stroke="#fff469" strokeWidth="5" strokeLinecap="round"/>
 </svg>
}

// Measure each viewer's seats. The same player can sit at a different screen position on every device.
type Toss=EggThrow & {delay?:number}
// Flight passes behind all seats. Impact animates on the target portrait, under its card.
const hitY=.41
function Impact({item}:{item:Toss}){
 return <span className="egg-fx egg-hit" aria-hidden="true"
   style={{top:hitY*100+'%','--lag':(item.delay??0)+'ms'} as CSSProperties}>
   <Splat/>
   <i className="shell-bit"/><i className="shell-bit right"/>
 </span>
}
function Flight({item,phase,expire}:{item:Toss;phase:string;expire:(id:string)=>void}){
 useEffect(()=>{
   const timer=setTimeout(()=>expire(item.id),1600+(item.delay??0))
   return ()=>clearTimeout(timer)
 },[item,expire])
 const ref=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
   const node=ref.current!
   const board=node.closest<HTMLElement>('.board')!
   function locate(){
     const area=board.getBoundingClientRect()
     const faces=Array.from(board.querySelectorAll<HTMLElement>('[data-egg-seat]'))
     const rect=(id:string)=>faces.find(el=>el.dataset.eggSeat===id)?.getBoundingClientRect()
     const start=rect(item.player),end=rect(item.target)
     node.hidden=!start||!end
     if(!start||!end)return
     const x=start.left+start.width*.5,y=start.top+start.height*.53
     const tx=end.left+end.width*.5,ty=end.top+end.height*hitY
     const lift=Math.min(130,Math.hypot(tx-x,ty-y)*.27,Math.max(0,Math.min(y,ty)-area.top)*.68)
     node.style.setProperty('--lag',(item.delay??0)+'ms')
     node.style.left=tx-area.left+'px'
     node.style.top=ty-area.top+'px'
     node.style.setProperty('--ex',x-tx+'px')
     node.style.setProperty('--ey',y-ty+'px')
     node.style.setProperty('--hop',-lift+'px')
     node.style.setProperty('--twist',tx>x?'1turn':'-1turn')
     node.style.setProperty('--hit-size',Math.min(106,Math.max(44,end.width))+'px')
   }
   locate()
   window.addEventListener('resize',locate)
   return ()=>window.removeEventListener('resize',locate)
 },[item,phase])
 return <div ref={ref} className="egg-fx" aria-hidden="true">
    <div className="egg-flight"><div><EggIcon/></div></div>
 </div>
}

export type EggAim={cancel:()=>void;fire:(target:string)=>void;target:string}
export function useEggs(r:View|null,ask:(a:RoomAction)=>void,quiet:boolean,offset:RefObject<number>){
 const [armed,setArmed]=useState(false)
 const [target,setTarget]=useState('')
 const [items,setItems]=useState<Toss[]>([])
 const counter=useRef(0)
 const seen=useRef(new Set<string>())
 const me=r?.me,code=r?.code,game=r?.game
 const team=r?.players.find(p=>p.id===me)?.team
 const available=r?.phase==='pick'||r?.phase==='target'||r?.phase==='reveal'
 const canThrow=available&&!!team&&r.players.some(p=>p.team!==team)
 const valid=canThrow&&r.players.some(p=>p.id===target&&p.team!==team)
 const arm=useCallback((active:boolean)=>{
   setArmed(active)
   if(!active)setTarget('')
 },[])
 const cancel=useCallback(()=>arm(false),[arm])
 const expire=useCallback((id:string)=>setItems(prev=>prev.filter(e=>e.id!==id)),[])
 // Arena remounts each round. Flush old effects before rendering a new board,
 // but keep a running stream aimed at the same opponent within the game.
 const table=code+'-'+game+'-'+me
 const [previous,remember]=useState({table,round:r?.round})
 if(previous.table!==table||previous.round!==r?.round){
   remember({table,round:r?.round})
   setItems([])
 }
 if(armed&&(!canThrow||previous.table!==table))cancel()
 else if(target&&!valid)setTarget('')
 useLayoutEffect(()=>{seen.current.clear()},[table])
 useEffect(()=>{
   if(!armed)return
   function key(e:KeyboardEvent){if(e.key==='Escape')cancel()}
   function outside(e:PointerEvent){
     if(!(e.target as Element).closest('.egg-victim,.egg-prompt'))cancel()
   }
   function visibility(){if(document.hidden)cancel()}
   window.addEventListener('keydown',key)
   window.addEventListener('blur',cancel)
   document.addEventListener('visibilitychange',visibility)
   document.addEventListener('pointerdown',outside,true)
   return ()=>{
     window.removeEventListener('keydown',key)
     window.removeEventListener('blur',cancel)
     document.removeEventListener('visibilitychange',visibility)
     document.removeEventListener('pointerdown',outside,true)
   }
 },[armed,cancel])
 useEffect(()=>{
   const queue=r?.eggs??[]
   // Only the latest poll before paint needs to schedule incoming splashes.
   const frame=requestAnimationFrame(()=>{
     const fresh=incomingEggs(queue,seen.current,me,Date.now()+offset.current)
     seen.current=new Set(queue.map(e=>e.id))
     if(quiet)setItems(prev=>prev.some(item=>item.player!==me)?prev.filter(item=>item.player===me):prev)
     else if(fresh.length&&available)setItems(prev=>[...prev,...staggerEggs(fresh)].slice(-48))
   })
   return ()=>cancelAnimationFrame(frame)
 },[r?.eggs,me,game,code,offset,quiet,available])
 // Neither incoming polls nor each new animation may reset the cadence.
 const send=useRef(ask)
 useLayoutEffect(()=>{send.current=ask},[ask])
 useEffect(()=>{
   if(!armed||!valid||!target||!me)return
   return startEggStream(()=>{
     if(document.hidden)return
     const item={id:'local-'+(++counter.current),player:me,target,at:Date.now()}
     setItems(prev=>[...prev,item].slice(-48))
     if(code!=='lesson')send.current({op:'emote',kind:'egg',target,game})
   })
 },[armed,valid,target,me,code,game])
 function fire(id:string){
   if(!canThrow||!r.players.some(p=>p.id===id&&p.team!==team))return
   setArmed(true)
   setTarget(current=>current===id?'':id)
 }
 return {arm,canThrow,quick:canThrow&&!armed&&code!=='lesson'?fire:undefined,
  aim:armed&&canThrow?{fire,cancel,target}:undefined,
  impacts:(id:string)=>available&&items.filter(item=>item.target===id).map(item=><Impact key={item.id} item={item}/>),
  layer:available&&items.map(item=><Flight key={item.id} item={item} phase={r.phase} expire={expire}/>)}
}
