"use client"
import {useLayoutEffect, useRef, useState} from 'react'
import {slots, type Move, type Player} from '../lib/engine'
import {cardFor} from './Details'

// Avatar slots are unique across a table. Local seat order rotates for each viewer.
const colors=['#ffcf32','#57dcff','#de9aff','#ff7695','#71ffa6','#ff964c','#cbeefa']
export const seatColor=(p:Player)=>colors[p.avatar%colors.length]
export function choices(move:Move){
 return slots(move.card).map((_,i)=>move.targets?.[i]??move.target??'')
}
type Props={people:Player[],coords:[number,number][],moves:Record<string,Move>}
type Anchor={x:number,y:number,rx:number,ry:number}
type Layout={w:number,h:number,seats:Anchor[],owner?:string,pieces:Anchor[]}
export function AimLines({people,coords,moves}:Props){
 const svg=useRef<SVGSVGElement>(null)
 const [layout,resize]=useState<Layout|null>(null)
 const self=people[0].id,card=moves[self]?.card
 useLayoutEffect(()=>{
   const canvas=svg.current!,board=canvas.parentElement!
   const seats=Array.from(board.querySelectorAll<HTMLElement>(':scope > .player'))
   const rack=board.querySelector<HTMLElement>('[data-piece-owner]')
   const pieces=Array.from(board.querySelectorAll<HTMLElement>('[data-piece-index]'))
   const measure=()=>{
     const box=canvas.getBoundingClientRect()
     const anchor=(el:HTMLElement)=>{
       const r=el.getBoundingClientRect()
       return {x:r.left+r.width/2-box.left,y:r.top+r.height/2-box.top,rx:r.width/2,ry:r.height/2}
     }
     const origins:Anchor[]=[]
     for(const piece of pieces)origins[Number(piece.dataset.pieceIndex)]=anchor(piece)
     resize({w:box.width,h:box.height,seats:seats.map(anchor),owner:rack?.dataset.pieceOwner,pieces:origins})
   }
   measure()
   const observer=new ResizeObserver(measure)
   for(const el of [board,...seats,...pieces])observer.observe(el)
   window.addEventListener('resize',measure)
   return ()=>{observer.disconnect();window.removeEventListener('resize',measure)}
 },[self,card,people.length])
 const small=!layout||layout.w<=640||layout.h<310
 return <svg ref={svg} className="aim-lines" aria-hidden="true">
  {layout&&layout.w>0&&people.map((from,i)=>{
   const m=moves[from.id]
   if(!m)return null
   const all=cardFor(m.card)?.aim==='all'
   const parts=slots(m.card),targets=choices(m)
   const color=seatColor(from)
   const local=from.id===layout.owner&&layout.pieces.length>0
   const seat=(n:number)=>layout.seats[n]??{x:coords[n][0]*layout.w/100,y:coords[n][1]*layout.h/100,rx:45,ry:55}
   return people.map((to,j)=>{
    if(i===j||!(all?to.hp>0&&(m.card!=='pulse'||to.team!==from.team):targets.includes(to.id)))return null
    const {x:tx,y:ty,rx,ry}=seat(j)
    const indices=parts.map((_,n)=>n).filter(n=>targets[n]===to.id)
    const sub=indices.map(n=>parts[n].replace(/[①②③④]/gu,''))
    const publicTag=m.card==='duoCombo'&&sub.length===3?'双枪+刀':
      sub.length>1&&sub.every(t=>t===sub[0])?sub[0]+'×'+sub.length:sub.join('+')
    // Order by the pieces' positions across the line of approach. This keeps
    // the fan open even when the target is on the far left or far right.
    const {x:sx,y:sy}=seat(i)
    const base=Math.atan2(ty-sy,tx-sx)
    const projected=(n:number)=>{
     const p=layout.pieces[n]??seat(i)
     return (p.y-sy)*Math.cos(base)-(p.x-sx)*Math.sin(base)
    }
    const lanes=local?indices.sort((a,b)=>projected(a)-projected(b)):[-1]
    return lanes.map((slot,lane)=>{
     const {x,y}=layout.pieces[slot]??seat(i)
     const dx=tx-x,dy=ty-y,length=Math.hypot(dx,dy)
     if(length<1)return null
     let cx:number,cy:number
     if(lanes.length>1){
       // A distinct arrival angle gives each piece its own arrowhead.
       const theta=base-(lane-(lanes.length-1)/2)*(small?.44:.36)
       const reach=Math.max(Math.max(rx,ry)+16,length*.55)
       cx=tx-reach*Math.cos(theta)
       cy=ty-reach*Math.sin(theta)
     }else{
       const bend=Math.min(length*.24,small?39:84)*(local&&dx>0?-1:1)
       cx=x+dx/2-dy*bend/length
       cy=y+dy/2+dx*bend/length
     }
     const theta=Math.atan2(ty-cy,tx-cx)
     const ux=Math.cos(theta),uy=Math.sin(theta)
     const stop=Math.min(length*(local?.69:.41),1/Math.hypot(ux/(rx+5),uy/(ry+7)))
     const ex=tx-stop*ux,ey=ty-stop*uy
     const d='M'+x+' '+y+' Q'+cx+' '+cy+' '+ex+' '+ey
     const tag=parts.length<2?'':local?parts[slot]:publicTag
     const tagW=(small?11:13)*tag.length+8
     return <g key={to.id+'-'+slot} data-piece-line={local?slot:undefined} opacity={all ? .83 : 1}>
      <path d={d} fill="none" stroke="#121629" strokeWidth={small?6:9}/>
      <path d={d} fill="none" stroke={color} strokeWidth={small?3.8:6}/>
      <path className="aim-flow" d={d} fill="none" stroke="#ffffffa6" strokeWidth="2" strokeDasharray="5 13"/>
      <path transform={`translate(${ex} ${ey}) rotate(${theta*180/Math.PI}) scale(${small ? .78 : 1})`} d="M3 0 L-14 -10 L-11 0 L-14 10 Z" fill={color} stroke="#121629" strokeWidth="2.4" strokeLinejoin="round"/>
      {tag&&(local||length>rx*2+tagW)&&<g transform={`translate(${(x+2*cx+ex)/4} ${(y+2*cy+ey)/4})`}>
       <rect x={-tagW/2} y="-10" width={tagW} height="20" rx="8" fill="#13192e" stroke={color} strokeWidth="1.6"/>
       <text textAnchor="middle" y="4" fill={color} fontSize={small?11:13} fontWeight="900">{tag}</text>
      </g>}
     </g>
    })
   })
  }).reverse()}
 </svg>
}
