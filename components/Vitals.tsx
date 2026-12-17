"use client"
import {memo, type CSSProperties} from 'react'

// Clip in the viewBox, accounting for the outline on each side. Fractional
// values are intentionally not rounded, including damage in eighths.
function fill(value:number, start:number, end:number, width:number) {
  const cut=value<=0?100:value>=1?0:100*(1-(start+(end-start)*value)/width)
  return {clipPath:'inset(0 '+cut+'% 0 0)'}
}

function Heart({value,half}:{value:number,half:boolean}){
  // The leader has a half-size final socket. It should never look like a
  // two-heart character that has already taken damage.
  const contour='M20 33C16 30 2 22 2 12C2 2 13 -1 20 7'+(half?'Z':'C27 -1 38 2 38 12C38 22 24 30 20 33Z')
  return <svg viewBox={half?'0 0 22 36':'0 0 40 36'} aria-hidden="true" strokeLinejoin="round">
    <path d={contour} fill="#16152b" stroke="#080c1b" strokeWidth="4"/>
    <path d={contour} fill="#311d34" stroke="#da889c" strokeWidth="1.8"/>
    <g className="vt-level" style={fill(value,2,38,half?22:40)}>
      <path d={contour} fill="#c81139" stroke="#ffc3be" strokeWidth="1.8"/>
      <path fill="#ff2938" d={half?'M20 8V28C15 26 3 18 3 11C4 2 14 1 20 8':'M20 8C26 1 36 2 37 11C37 18 25 26 20 28C15 26 3 18 3 11C4 2 14 1 20 8'}/>
      <path d="M5 13Q4 3 13 5Q18 7 20 10L20 14Q13 19 5 13" fill="#ff786b"/>
      <path d="M7 11Q8 7 12 7" stroke="#fff8ee" strokeWidth="3.3" fill="none" strokeLinecap="round"/>
      {!half&&<path d="M26 6Q31 3 34 9" stroke="#ff9583" strokeWidth="2.2" fill="none" strokeLinecap="round"/>}
    </g>
  </svg>
}

const bolt="M13.3 4L6 13H11L9.5 20L18 10.5H13Z"
function Pip({value}:{value:number}){
  return <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="11.75" fill="#070c20"/>
    <circle cx="12" cy="12" r="9.6" fill="#202c44" stroke="#8794b2" strokeWidth="1.6"/>
    <path d={bolt} fill="#697997"/>
    <g className="vt-level" style={fill(value,1.5,22.5,24)}>
      <circle cx="12" cy="12" r="10.5" fill="#f78405"/>
      <circle cx="12" cy="11" r="9.4" fill="#ffcd19" stroke="#ffef6f" strokeWidth="1.3"/>
      <path d="M4 9Q6 3 13 3.7" fill="none" stroke="#fffbd6" strokeWidth="2.4" strokeLinecap="round"/>
      <path d={bolt} fill="#5b2604" stroke="#5b2604" strokeWidth=".65" strokeLinejoin="round"/>
    </g>
  </svg>
}

type EnergyProps={value:number,slots?:number,large?:boolean}
export const Energy=memo(function Energy({value,slots=5,large=false}:EnergyProps){
  // Slots are a guide to common costs, not a cap. Excess coins wrap to a
  // second row without changing the height of an avatar on a busy table.
  const count=Math.max(slots,Math.ceil(value))
  const cols=Math.max(slots,Math.ceil(count/2))
  const label='能量 '+value+' 点'
  return <span className={'vt-energy'+(large?' vt-large':'')+(count>cols?' vt-wrap':'')}
    style={{'--vt-cols':cols} as CSSProperties} role="img" aria-label={label} title={label}>
    {Array.from({length:count},(_,i)=><Pip key={i} value={value-i}/>)}
  </span>
})

type VitalsProps={hp:number,maxHP?:number,energy:number,compact?:boolean}
export const Vitals=memo(function Vitals({hp,maxHP=1,energy,compact=false}:VitalsProps){
  const label='生命 '+hp+' / '+maxHP+'，能量 '+energy+' 点'
  return <span role="img" aria-label={label} title={label} className={'vt-vitals'+(compact?' vt-mini':'')}>
    <span className={'vt-row'+(maxHP>1?' vt-pair':'')} aria-hidden="true">
      <span className="vt-health">
        {Array.from({length:Math.ceil(maxHP)},(_,i)=><Heart key={i} value={hp-i} half={maxHP-i<1}/>)}
      </span>
      <Energy value={energy} slots={maxHP===2?6:5}/>
    </span>
  </span>
})
