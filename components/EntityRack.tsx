"use client"
import {useRef,useState,useEffect,useLayoutEffect,type PointerEvent as ReactPointerEvent,type CSSProperties} from 'react'
import {createPortal} from 'react-dom'
import {Check} from 'lucide-react'
import {slots,type Player} from '../lib/engine'
import {partIcon,hitTarget,type Zone} from '../lib/aiming'
import {seatColor} from './AimLines'
import PieceArt from './PieceArt'

type Props={
 card:string, me:Player, candidates:Player[], targets:string[], slot:number,
 onSlot:(i:number)=>void, choose:(p:Player,i?:number)=>void
}
type Point={x:number,y:number}
type Press=Point&{pointer:number,index:number,dragging:boolean}
type Preview={from:Point,to:Point,index:number,hover?:string,dragging:boolean}

type Sprite=Point&{size:number}
type Bearings={sprites:Sprite[],faces:Map<string,Point>}

function center(el:HTMLElement):Point{
 const rect=el.getBoundingClientRect()
 return {x:rect.left+rect.width/2,y:rect.top+rect.height/2}
}

// Artwork is drawn on a 100 × 100 viewBox. The mirrored, tilted blaster's
// visual axis is 12 units above the centre. The rounded blade is also offset.
const directions:Record<string,[number,number]>={
 gun:[-156,12],knife:[-45,0],long:[Math.atan2(-44,43)*180/Math.PI,0],blunt:[-45,5/Math.SQRT2]
}
function facing(icon:string,from?:Sprite,to?:Point){
 if(!from||!to||!directions[icon])return 'none'
 const [angle,offset]=directions[icon]
 const dx=to.x-from.x,dy=to.y-from.y,distance=Math.hypot(dx,dy)
 if(distance<6)return 'none'
 const correction=Math.asin(Math.min(.45,offset*from.size/(100*distance)))
 const turn=Math.atan2(dy,dx)-angle*Math.PI/180-correction
 // Matrix interpolation uses the shorter turn across the ±180° boundary.
 const cos=Math.cos(turn),sin=Math.sin(turn)
 return `matrix(${cos},${sin},${-sin},${cos},0,0)`
}

function readZones(root:HTMLElement){
 return Array.from(root.querySelectorAll<HTMLElement>('[data-aim-id]')).flatMap(el=>{
   const {left,top,right,bottom,width,height}=el.getBoundingClientRect()
   return width&&height?[{id:el.dataset.aimId!,left,top,right,bottom}]:[]
 })
}

// Draw above the board. The travelling line is local to the user.
// Only a real drop / tap changes the server's last valid public assignment.
function PointerLine({preview:pv,color,icon,turn}:{preview:Preview,color:string,icon:string,turn:string}){
 const {from,to,hover,dragging}=pv
 const dx=to.x-from.x,dy=to.y-from.y,len=Math.hypot(dx,dy)
 if(len<12)return null
 const bend=Math.min(44,len*.18)*(dx<0?-1:1)
 const cx=(from.x+to.x)/2-dy/len*bend, cy=(from.y+to.y)/2+dx/len*bend
 const angle=Math.atan2(to.y-cy,to.x-cx)
 const cut=hover?Math.min(24,len*.18):0
 const tx=to.x-cut*Math.cos(angle),ty=to.y-cut*Math.sin(angle)
 const path='M'+from.x+' '+from.y+' Q'+cx+' '+cy+' '+tx+' '+ty
 return createPortal(<div className="entity-preview" aria-hidden="true" style={{'--ray':color} as CSSProperties}>
   <svg width="100%" height="100%">
    <path d={path} fill="none" stroke="#11142a" strokeWidth="10" strokeLinecap="round"/>
    <path d={path} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"/>
    <path className="aim-flow" d={path} fill="none" stroke="#fff" strokeWidth="2.5" strokeDasharray="5 12"/>
    <path transform={'translate('+tx+' '+ty+') rotate('+angle*180/Math.PI+')'} d="M4 0 -19 -12 -15 0 -19 12Z" fill={color} stroke="#0a1228" strokeWidth="3.5" strokeLinejoin="round"/>
    {hover&&<circle cx={to.x} cy={to.y} r={20} fill="#1117353d" stroke={color} strokeWidth={3} strokeDasharray="23 8"/>}
   </svg>
   {dragging&&<span style={{left:to.x,top:to.y,'--turn':turn} as CSSProperties}><PieceArt id={icon}/></span>}
 </div>,document.body)
}

export function EntityRack({card,me,candidates,slot,targets,onSlot,choose}:Props){
 const rack=useRef<HTMLDivElement>(null)
 const press=useRef<Press|null>(null)
 const suppressClick=useRef(false)
 const zones=useRef<Zone[]>([])
 const [pv,preview]=useState<Preview|null>(null)
 const parts=slots(card)
 const color=seatColor(me)
 const armed=pv!==null
 const [bearings,setBearings]=useState<Bearings>({sprites:[],faces:new Map()})
 const seats=candidates.map(p=>p.id).join(',')
 useLayoutEffect(()=>{
   const owner=rack.current!,board=owner.closest<HTMLElement>('.board')!
   const arts=Array.from(owner.querySelectorAll<HTMLElement>('.part-art'))
   const players=Array.from(board.querySelectorAll<HTMLElement>('[data-aim-id]'))
   const measure=()=>{
     const faces=new Map<string,Point>()
     for(const button of players){
       const face=button.parentElement?.querySelector<HTMLElement>('.char')
       faces.set(button.dataset.aimId!,center(face??button))
     }
     // Rotation preserves the centre. Use layout sizes so a turned sprite's
     // larger bounding rectangle never feeds back into the calculation.
     const sprites=arts.map(art=>({...center(art),size:Math.min(art.offsetWidth,art.offsetHeight)}))
     setBearings({sprites,faces})
   }
   measure()
   const observer=new ResizeObserver(measure)
   for(const el of [board,owner.parentElement!,...players,...arts])observer.observe(el)
   window.addEventListener('resize',measure)
   return ()=>{observer.disconnect();window.removeEventListener('resize',measure)}
 },[card,seats])
 const turns=parts.map((_,i)=>facing(partIcon(card,i),bearings.sprites[i],
   pv?.index===i?pv.to:bearings.faces.get(targets[i])))
 function clear(){
   press.current=null
   preview(null)
 }
 function setup(index:number,el:HTMLButtonElement){
   onSlot(index)
   const root=el.closest('main')!
   zones.current=readZones(root)
   const box=el.getBoundingClientRect()
   const from={x:box.left+box.width/2,y:box.top+box.height/2}
   const side=Math.sign(from.x-center(rack.current!).x)
   const to=bearings.faces.get(targets[index])??{x:Math.min(innerWidth-18,Math.max(18,from.x+side*65)),y:from.y-Math.min(100,innerHeight*.12)}
   preview({index,from,to,dragging:false})
 }
 function move(x:number,y:number,dragging:boolean,touch:boolean){
   const hover=hitTarget(x,y,zones.current,touch?17:8)
   preview(old=>old?{...old,to:{x,y},dragging,hover}:old)
 }
 function down(e:ReactPointerEvent<HTMLButtonElement>,index:number){
   if(!e.isPrimary||e.button!==0||press.current)return
   suppressClick.current=false
   e.currentTarget.setPointerCapture(e.pointerId)
   press.current={pointer:e.pointerId,index,x:e.clientX,y:e.clientY,dragging:false}
   setup(index,e.currentTarget)
 }
 function drag(e:ReactPointerEvent<HTMLButtonElement>){
   const p=press.current
   if(!p||p.pointer!==e.pointerId)return
   if(!p.dragging&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<6)return
   p.dragging=true
   move(e.clientX,e.clientY,true,e.pointerType!=='mouse')
 }
 function up(e:ReactPointerEvent<HTMLButtonElement>){
   const p=press.current
   if(!p||p.pointer!==e.pointerId)return
   press.current=null
   if(!p.dragging&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<6)return
   suppressClick.current=true
   const id=hitTarget(e.clientX,e.clientY,readZones(e.currentTarget.closest('main')!),e.pointerType==='mouse'?8:17)
   const player=candidates.find(t=>t.id===id)
   if(player)choose(player,p.index)
   clear()
 }
 useEffect(()=>{
   if(!armed)return
   function follow(e:PointerEvent){
     if(press.current||e.pointerType!=='mouse'||e.buttons||rack.current?.contains(e.target as Node))return
     move(e.clientX,e.clientY,false,false)
   }
   function outside(e:Event){if(!rack.current?.contains(e.target as Node))clear()}
   function escape(e:KeyboardEvent){if(e.key==='Escape')clear()}
   window.addEventListener('pointermove',follow)
   window.addEventListener('pointerdown',outside,true)
   window.addEventListener('click',outside,true)
   window.addEventListener('keydown',escape)
   window.addEventListener('blur',clear)
   window.addEventListener('resize',clear)
   return ()=>{
     window.removeEventListener('pointermove',follow)
     window.removeEventListener('pointerdown',outside,true)
     window.removeEventListener('click',outside,true)
     window.removeEventListener('keydown',escape)
     window.removeEventListener('blur',clear)
     window.removeEventListener('resize',clear)
   }
 },[armed])
 useEffect(()=>{
   const hover=pv?.hover,root=rack.current?.closest('main')
   if(!root||!hover)return
   const nodes=Array.from(root.querySelectorAll<HTMLElement>('[data-aim-id]')).filter(el=>el.dataset.aimId===hover)
   nodes.forEach(el=>el.classList.add('drop-lit'))
   return ()=>nodes.forEach(el=>el.classList.remove('drop-lit'))
 },[pv?.hover])
 return <div className="entity-rack" data-card={card} data-piece-owner={me.id} data-parts={parts.length} role="group" aria-label="分配目标" ref={rack} style={{'--ray':color} as CSSProperties}>
  <span id="aim-tip" hidden>把图标拖到桌上玩家的头像，或先点图标再点头像。</span>
  {parts.map((name,i)=>{
    const p=candidates.find(t=>t.id===targets[i])
    const label=name.replace(/[①②③④]/gu,' '+(i+1))
    return <button type="button" key={i} data-piece-index={i} aria-label={label+'，'+(p?'已指向'+p.name:'待选目标')}
     style={{'--dest':p?seatColor(p):'#d7e8ff'} as CSSProperties}
     aria-pressed={i===slot}
     className={'entity'+(p?' assigned':'')+(pv?.index===i?' active':'')+(pv?.index===i&&pv.dragging?' dragging':'')}
     aria-describedby="aim-tip" onPointerDown={e=>down(e,i)} onPointerMove={drag} onPointerUp={up}
     onPointerCancel={clear} onLostPointerCapture={e=>{if(press.current?.pointer===e.pointerId)clear()}}
     onContextMenu={e=>e.preventDefault()} onDragStart={e=>e.preventDefault()}
     onClick={e=>{if(!e.detail||!suppressClick.current&&!pv)setup(i,e.currentTarget);suppressClick.current=false}}>
      <span className="part-art" style={{transform:turns[i]}}><PieceArt id={partIcon(card,i)}/></span>
      <span className="part-text">{p&&<Check/>}<b>{p?.name||name}</b></span>
    </button>
  })}
  {pv&&<PointerLine preview={pv} color={color} icon={partIcon(card,pv.index)} turn={turns[pv.index]}/>}
 </div>
}
