"use client"
import {useEffect,useState} from "react"
import {BookOpen,ChevronsRight,Layers,ShieldUser,LogOut,Music2,Settings as Gear,Volume2,Zap} from "lucide-react"
import {Dialog} from "./Details"
import {GameImage} from "./GameImage"
import {voiceLevel,setVoiceLevel} from "../lib/audio"
import {musicOptions,setMusic,applyMotion,BPM} from "../lib/music"

type Action=()=>void
type Menu={single:Action;multi:Action;learn:Action;settings:Action;quit:Action;atlas:Action;heroes:Action}

const chants=[
 ['班级监察委员会','毛利战舞','类污名化'],
 ['出去','火车拉来石家庄','熊猫小木匠'],
 ['聪明的一休','盗梦空间','喝假酒','班级日志'],
 ['少龙工程队','伞兵','禁止赌博'],
]
function Artwork(){
 return <div className="sl-art" aria-hidden="true">
  <div className="sl-rays"/>
  <div className="sl-type">{Array.from({length:15},(_,i)=>
   <div key={i}><span style={{animationDelay:-(i*9.7)+'s'}}>{Array.from({length:4},(_,copy)=>
    <b key={copy}>{chants[i%chants.length].join('　')}　</b>)}</span></div>)}</div>
  <div className="sl-ink"/>
  <svg className="sl-motionlines" viewBox="0 0 1000 600" preserveAspectRatio="none">
   <path fill="#84faff" d="M0 136l213 100L0 161ZM0 167l130 64L0 175ZM0 372l162-35L0 389ZM0 406l93-35L0 416ZM158 0l92 146L179 0ZM518 0l-77 109L555 0ZM577 0L453 138 585 0ZM1000 99l-139 67 139-43ZM1000 191l-89 22 89-14ZM1000 524L848 458l152 89ZM1000 559l-88-48 88 57ZM62 600l129-156L21 600ZM71 600l98-119-84 119ZM474 600l-61-125 29 125Z"/>
   <path fill="#15249e" d="M0 546l140-126L0 520ZM0 507l102-67L0 498ZM290 0l19 129 7-129ZM405 0l-41 122L389 0ZM0 297l101 8L0 285ZM0 0l145 130L28 0ZM1000 346l-80-6 80 25ZM1000 600l-145-99 113 99ZM520 600l-55-89 71 89Z"/>
  </svg>
 </div>
}

function Star({pos}:{pos:string}){
 return <svg aria-hidden="true" className={'sl-star '+pos} viewBox="0 0 80 88">
  <path fill="#131837" d="M40 0 Q44 38 80 44 Q47 49 40 87 Q35 52 0 44 Q35 36 40 0Z"/>
  <path fill="currentColor" d="M40 16 Q45 39 65 44 Q45 49 40 70 Q35 49 15 44 Q35 38 40 16Z"/>
 </svg>
}

function GameIcon({friends=false}:{friends?:boolean}){
 return <svg viewBox="0 0 80 74" className="sl-icon" fill="none" stroke="#111333" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 {friends?<g transform="rotate(7 40 37)">
  <path fill="#2863da" d="M33 49Q36 32 52 31Q73 31 76 50L76 56Q59 63 33 55Z"/>
  <circle cx="55" cy="22" r="15" fill="#68c9ff"/><path stroke="white" d="M48 18Q49 14 55 14"/>
  <path fill="#e26c0e" d="M4 62Q4 43 27 39Q51 40 53 60L52 66Q27 73 5 66Z"/>
  <path fill="#ffcf1c" stroke="none" d="M7 60Q9 44 27 42Q48 44 50 59Q31 67 7 60"/>
  <circle cx="28" cy="28" r="18" fill="#ffce2a"/><path stroke="#fffcd5" strokeWidth="5" d="M18 24Q20 18 27 18"/>
 </g>:<g transform="rotate(-10 40 37)">
  <path fill="#435589" d="M7 49L28 35L68 40L73 49V58L52 70L9 62Z"/>
  <path fill="#fffce5" d="M7 49L28 34L67 39L73 47L51 59Z"/>
  <path fill="#8594b2" d="M28 27H38V44Q34 48 28 44Z"/>
  <circle fill="#f6413b" cx="33" cy="18" r="15"/>
  <path d="M24 17Q25 11 31 10" stroke="white" strokeWidth="5"/>
  <ellipse fill="#f54255" cx="55" cy="43" rx="7" ry="4"/>
  <path stroke="#b3daff" strokeWidth="3" d="M14 56L36 60"/>
 </g>}
 </svg>
}

export function Home({single,multi,learn,settings,quit,atlas,heroes}:Menu){
 useEffect(()=>{applyMotion()},[])
 return <>
  <Artwork/>
  <section className="sl-main" aria-label="游戏大厅">
   <div className="sl-stack">
   <div className="sl-cover">
    <Star pos="sl-s1"/><Star pos="sl-s2"/><Star pos="sl-s3"/><Star pos="sl-s4"/>
    <div className="sl-pop sl-clap" aria-hidden="true"><span>啪！</span></div>
    <h1><GameImage src="/logo.webp" alt="赌博：少龙工程队传奇" draggable={false} fetchPriority="high"/></h1>
    <div className="sl-pop sl-wave" aria-hidden="true"><span>波波攒！</span></div>
   </div>
    <div className="sl-index">
     <button onClick={atlas}><Layers/>卡牌图鉴</button>
     <button onClick={heroes}><ShieldUser/>英雄图鉴</button>
    </div>
   </div>
   <nav className="sl-menu" aria-label="主菜单">
    <button className="sl-play" onClick={single}><GameIcon/><span>单人游戏</span><ChevronsRight/></button>
    <button className="sl-play sl-team" onClick={multi}><GameIcon friends/><span>多人游戏</span><ChevronsRight/></button>
    <button onClick={learn}><BookOpen/><span>新手教程</span></button>
    <button onClick={settings}><Gear/><span>设置</span></button>
    <button className="sl-quit" onClick={quit}><LogOut/><span>退出游戏</span></button>
   </nav>
  </section>
 </>
}

function Switch({on,toggle,label}:{on:boolean;toggle:Action;label:string}){
 return <button role="switch" aria-checked={on} aria-label={label} className="sl-switch" onClick={toggle}>{on?'开':'关'}<i/></button>
}
export function Settings({close,voice,volume}:{close:Action;voice:boolean;volume:Action}){
 const [options,update]=useState(musicOptions)
 const [voiceGain,setGain]=useState(voiceLevel)
 function change(value:Partial<typeof options>){
   const next={...options,...value}
   setMusic(next)
   update(next)
 }
 return <Dialog title="游戏设置" icon={<Gear/>} close={close}>
  <div className="sl-settings">
   <div><Volume2/>游戏音效<Switch label="游戏音效" on={voice} toggle={volume}/></div>
   <label>语音音量<input aria-label="语音音量" type="range" min="0" max="100" value={voiceGain} onChange={e=>{
    const n=+e.target.value;setVoiceLevel(n);setGain(n)
    if(n&&!voice)volume()
   }}/><b>{voiceGain}%</b></label>
   <div><Music2/><span className="track-name">背景音乐<small>Techno · {BPM} BPM</small></span><Switch label="背景音乐" on={options.enabled} toggle={()=>change({enabled:!options.enabled,level:options.level||24})}/></div>
   <label>音乐音量<input aria-label="音乐音量" type="range" min="0" max="100" value={options.level} onChange={e=>change({level:+e.target.value,enabled:+e.target.value>0})}/><b>{options.level}%</b></label>
   <div><Zap/>动效强度</div>
   <div className="sl-motion">{(['精简','标准','活力'] as const).map((label,i)=><button key={label} aria-pressed={i===options.motion} onClick={()=>change({motion:i})}>{label}</button>)}</div>
  </div>
 </Dialog>
}
