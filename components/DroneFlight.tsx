'use client'

import {useLayoutEffect,useRef,useState,type CSSProperties} from 'react'
import type {Player} from '../lib/engine'
import {seatColor} from './AimLines'

type Props={
  people:Player[]
  coords:[number,number][]
  shots?:{player:string;targets:string[];boosted:string[]}[]
}

// Draw facing right. The path tangent steers the nose on the way in.
function Rocket(){
  return <svg viewBox="0 0 160 78" className="df-rocket" fill="none" stroke="#121932" strokeWidth="5" strokeLinejoin="round">
    <g className="df-exhaust" stroke="none">
      <path fill="#ff5933" d="M66 19 18 24 36 30 0 39 33 46 13 57 66 56Z"/>
      <path fill="#ffd239" d="M65 25 37 29 46 33 12 39 45 44 33 51 65 49Z"/>
      <path fill="#fffbd3" d="M65 32 31 39 65 46Z"/>
    </g>
    <path fill="#ffcc31" d="M62 30 51 5 72 7 95 28V50L72 71 51 73 62 48Z"/>
    <path fill="#516384" d="M55 27H72V51H55Z"/>
    <path fill="#eaffff" d="M67 20H116Q135 20 156 39 135 58 116 58H67Q61 39 67 20Z"/>
    <path fill="#a6cce4" stroke="none" d="M67 45H141L121 55H69Z"/>
    <path fill="#ff4942" d="M125 21Q143 25 156 39 143 53 125 57Q133 39 125 21Z"/>
    <path d="M135 30 143 35" stroke="#fff9da" strokeWidth="4" strokeLinecap="round"/>
    <path fill="var(--df-ink)" d="M67 20H82L82 58H67Q61 39 67 20Z"/>
    <path fill="#12213d" strokeWidth="3" d="M92 28H116L120 45 97 49 89 39Z"/>
    <path d="M96 34 113 39" stroke="#6dfff4" strokeWidth="5" strokeLinecap="round"/>
    <path d="M63 34H77L93 39 77 44H63Z" fill="#ffcc31" strokeWidth="3.5"/>
  </svg>
}

function Burst(){
  return <svg className="df-burst" viewBox="0 0 124 124" strokeLinejoin="round">
    <path fill="#ff5636" stroke="#1c1935" strokeWidth="4" d="M8 19 42 32 49 6 65 32 98 8 88 41 120 39 97 66 119 92 85 86 83 118 59 92 28 113 34 83 3 84 25 60 5 51 31 45Z"/>
    <path fill="#ffdd25" d="M23 31 53 47 52 23 65 45 89 26 77 52 104 47 81 64 104 82 75 75 78 102 59 81 39 100 46 75 18 80 44 61Z"/>
    <path fill="#fffce2" d="M60 32 68 54 92 62 68 69 61 89 53 69 33 62 53 54Z"/>
  </svg>
}

export function DroneFlight({people,coords,shots=[]}:Props){
  const layer=useRef<HTMLDivElement>(null)
  const [size,resize]=useState({w:0,h:0})
  const active=shots.length>0
  useLayoutEffect(()=>{
    const node=layer.current
    if(!node)return
    const measure=()=>resize({w:node.clientWidth,h:node.clientHeight})
    measure()
    const observer=new ResizeObserver(measure)
    observer.observe(node)
    return ()=>observer.disconnect()
  },[active])
  if(!active)return null
  const {w,h}=size
  const seats=new Map(people.map((p,i)=>[p.id,i]))
  const point=(i:number)=>[w*coords[i][0]/100,h*coords[i][1]/100-Math.min(19,h*.035)]
  const lanes=new Map<string,number>()
  return <div className="df-layer" aria-hidden="true" ref={layer}>
    {w>0&&h>0&&shots.map((shot,order)=>{
      const origin=seats.get(shot.player)
      if(origin===undefined)return null
      const [x,y]=point(origin)
      return [...new Set(shot.targets)].map((target,k)=>{
        const end=seats.get(target)
        if(end===undefined||origin===end)return null
        const [tx,ty]=point(end)
        const dx=tx-x,dy=ty-y
        const bend=Math.min(.36,Math.min(w,h)*.25/Math.max(1,Math.hypot(dx,dy)))
        const cx=Math.min(.9*w,Math.max(.1*w,(x+tx)/2-dy*bend))
        const cy=Math.min(.9*h,Math.max(.1*h,(y+ty)/2+dx*bend))
        const path='M'+x+' '+y+' Q'+cx+' '+cy+' '+tx+' '+ty
        const hit=shot.boosted.includes(target)
        // Fan out the +1 tags if several players hit one opponent.
        const lane=lanes.get(target)??0
        if(hit)lanes.set(target,lane+1)
        const step=Math.max(28,Math.min(51,w*.075))
        const shift=(tx>w/2?-1:1)*step*(1+lane%3)
        const labelX=Math.max(22,Math.min(w-22,tx+shift))
        const labelY=ty+(ty>h/2?-1:1)*Math.floor(lane/3)*step
        // Last of six shooters with five targets lands by 2.34s, before the 3.3s reveal ends.
        const style={
          '--df-ink':seatColor(people[origin]),
          '--df-wait':(1230+order*44+k*42)+'ms',
          '--df-path':'path("'+path+'")',
          '--df-x':x+'px','--df-y':y+'px','--df-tx':tx+'px','--df-ty':ty+'px',
          '--df-angle':Math.atan2(dy,dx)+'rad'
        } as CSSProperties
        return <div className="df-shot" key={shot.player+'-'+target} style={style}>
          <div className="df-carrier"><Rocket/></div>
          <div className={'df-impact'+(hit?'':' df-miss')}>{hit&&<Burst/>}</div>
          {hit&&<b className="df-plus" style={{left:labelX,top:labelY}}>+1</b>}
        </div>
      })
    })}
  </div>
}
