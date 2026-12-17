'use client'
import {createContext, useContext, useState, useEffect, useRef, useLayoutEffect, type ReactNode, type RefObject} from 'react'
import {Eye, EyeOff, MessageCircleMore, SendHorizontal, Volume2, X} from 'lucide-react'
import type {RoomAction, View, Emote} from '../lib/room'
import {faces,banter,cues} from '../lib/social'
import {sound,unlock,playCue,stopCue,warmVoices} from '../lib/audio'
import EmoteArt from './EmoteArt'
import {EggIcon,useEggs,type EggAim} from './Eggs'
import {Recordings} from './Recordings'

type Tab='faces'|'text'
type Chat={id:string,player:string,text:string,at:number}
type SocialState={eggLayer?:ReactNode,eggHits?:(id:string)=>ReactNode,egg?:EggAim,quickEgg?:(id:string)=>void,events:Emote[],messages:Chat[],toggle:(tab?:Tab)=>void,open:Tab|null}
export const Context=createContext<SocialState>({events:[],messages:[],toggle:()=>{},open:null})
export function Reaction({kind}:{kind:string}){
 return faces[kind]?<span className="sticker" role="img" aria-label={faces[kind]}><EmoteArt kind={kind}/></span>:cues[kind]?<b className="cue-spoken"><Volume2 size={16}/>{kind==='nohuman'?'没有人类了！':cues[kind]}</b>:<b>{banter[kind]}</b>
}
export function Bubble({id,flip=false}:{id:string,flip?:boolean}){
 const {events,messages}=useContext(Context)
 const event=events.find(e=>e.player===id),chat=messages.find(e=>e.player===id)
 const spoken=chat&&(!event||event.at<chat.at)?chat:null
 const bubble=useRef<HTMLSpanElement>(null)
 const messageId=spoken?.id??event?.id
 useLayoutEffect(()=>{
   const node=bubble.current,seat=node?.offsetParent
   if(!node||!seat)return
   const board=seat.matches('.player.self')?seat.parentElement:null
   function fit(){
     if(!node||!seat)return
     // Measure the seat and not the animated chat sticker.
     const pos=seat.getBoundingClientRect()
     if(board){
       const table=board.getBoundingClientRect()
       const face=seat.querySelector('.char')!.getBoundingClientRect()
       const badge=seat.querySelector('.who')?.getBoundingClientRect()
       const piece=seat.querySelector('.entity-rack:not([data-parts="1"]) .entity')?.getBoundingClientRect()
       const bottom=table.bottom-10
       const center=face.top+face.height*.55
       let right=Math.min(pos.left,badge?.width?badge.left:pos.left)-16
       const sizeToEdge=()=>{
         node.style.maxWidth='min(24rem,'+Math.max(52,Math.floor(right-8))+'px)'
       }
       // On phones the gap below a side piece is often wider than the gap beside it.
       let below=0
       if(piece){
         const outer=piece.left-16
         if(outer<170){
           sizeToEdge()
           if(piece.bottom+14+node.offsetHeight<=bottom)below=piece.bottom+14
         }
         if(!below)right=Math.min(outer,right)
       }
       sizeToEdge()
       let top=Math.max(below,center-node.offsetHeight/2)
       // Only a long message on a very narrow screen needs a wider line above the pieces.
       const wide=right<180&&node.offsetHeight>Math.min(175,table.height*.72)
       node.toggleAttribute('data-wide',wide)
       if(wide){
         node.style.maxWidth='min(24rem,calc(100vw - 20px))'
         right=Math.max(10+node.offsetWidth,right)
         const pieces=Array.from(seat.querySelectorAll('.entity'),el=>el.getBoundingClientRect().top)
         top=Math.min(pos.top,...pieces)-node.offsetHeight-12
       }
       top=Math.max(table.top+4,Math.min(top,bottom-node.offsetHeight))
       node.style.right=(pos.right-right)+'px'
       node.style.translate='0 '+(top-pos.top)+'px'
       node.style.setProperty('--point',Math.max(16,Math.min(node.offsetHeight-16,center-top))+'px')
       return
     }
     const left=pos.left+node.offsetLeft
     const top=pos.top+node.offsetTop
     const x=Math.max(8-left,Math.min(0,innerWidth-left-node.offsetWidth-8))
     const y=Math.max(4-top,Math.min(0,innerHeight-top-node.offsetHeight-6))
     node.style.translate=x+'px '+y+'px'
   }
   fit()
   const observer=new ResizeObserver(fit)
   observer.observe(node);observer.observe(seat)
   if(board)observer.observe(board)
   window.addEventListener('resize',fit)
   return ()=>{observer.disconnect();window.removeEventListener('resize',fit)}
 },[messageId,flip])
 if(!event&&!spoken)return null
 return <span ref={bubble} aria-live="polite" className={'speech '+(flip?'mirrored ':'')+(spoken?'spoken':'')} key={messageId}>
   {spoken?<span className="speech-text" dir="auto">{spoken.text}</span>:event&&<Reaction kind={event.kind}/>}
 </span>
}
function Smile(){
 return <svg aria-hidden="true" viewBox="0 0 28 28"><circle cx="14" cy="14" r="13" stroke="none" fill="#ffdc46"/><g fill="#181d3e" stroke="none"><ellipse cx="9.5" cy="11" rx="1.7" ry="2.6"/><ellipse cx="18.5" cy="11" rx="1.7" ry="2.6"/></g><path d="M7.5 17Q14 26 20.5 17" fill="none" stroke="#181d3e" strokeWidth="2.6" strokeLinecap="round"/></svg>
}
export function ReactionsButton({small=false}:{small?:boolean}){
 const {toggle}=useContext(Context)
 return <button className={'orb emote-button '+(small?'compact':'')} aria-label="表情与嘲讽" title="表情 E · 聊天 T" onClick={()=>toggle()}><Smile/></button>
}
export function SeatSocial(){
 const {toggle,open}=useContext(Context)
 return <span className="seat-social" onPointerDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
  {(['faces','text'] as const).map(tab=>{
    const label=tab==='faces'?'表情与嘲讽':'房间聊天',shortcut=tab==='faces'?'E':'T'
    return <span className="orb" key={tab} role="button" tabIndex={0} aria-label={label} aria-keyshortcuts={shortcut} aria-expanded={open===tab} title={label+' · '+shortcut}
     onClick={()=>toggle(tab)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();toggle(tab)}}}>
     {tab==='faces'?<Smile/>:<MessageCircleMore/>}
    </span>
  })}
 </span>
}

export function DecisionSocial({r}:{r:View}){
 const {events,messages}=useContext(Context)
 const last=[...events,...messages].sort((a,b)=>b.at-a.at)[0]
 return <div className="decision-social">
  <div role="status">{last?<><b>{r.players.find(p=>p.id===last.player)?.name}</b>
    {'kind' in last?<span key={last.id}><Reaction kind={last.kind}/></span>:<bdi>{last.text}</bdi>}</>:'全桌交流'}</div>
  <SeatSocial/>
 </div>
}

export function Reactions({r,ask,offset,children}:{r:View|null,ask:(a:RoomAction)=>void,offset:RefObject<number>,children:ReactNode}){
 const [open,setOpen]=useState<Tab|null>(null),[quiet,mute]=useState(false)
 const [events,setEvents]=useState<Emote[]>([]),[messages,setMessages]=useState<Chat[]>([])
 const [draft,setDraft]=useState('')
 const input=useRef<HTMLInputElement>(null),panel=useRef<HTMLElement>(null),history=useRef<HTMLDivElement>(null)
 const composing=useRef(false)
 const soundRoom=useRef('')
 const played=useRef(new Set<string>())
 const [remote,signal]=useState('')
 const eggs=useEggs(r,ask,quiet,offset)
 const {arm}=eggs
 const blocked=!r
 const decision=r?.phase==='rps'||r?.phase==='reward'
 function toggle(tab:Tab='faces'){if(!blocked)setOpen(current=>current===tab?null:tab)}
 function toggleMute(){if(!quiet)stopCue();mute(!quiet);try{localStorage.setItem('sl-hide-emotes',quiet?'0':'1')}catch{}}
 useEffect(()=>{try{mute(localStorage.getItem('sl-hide-emotes')==='1')}catch{}},[])
 const phaseGroup=decision?'decision':r?.phase==='over'?'over':r?.phase==='lobby'?'lobby':'match'
 useEffect(()=>{
   setOpen(null);setDraft('');signal('')
   if(r?.me)warmVoices()
   return ()=>stopCue()
 },[r?.code,r?.me])
 useEffect(()=>{
   const room=r?.code+'-'+r?.me
   const sounds=r?.sounds??[]
   const fresh=room===soundRoom.current?sounds.filter(e=>
     !played.current.has(e.id)&&e.player!==r?.me&&Date.now()+offset.current-e.at<8000):[]
   soundRoom.current=room
   played.current=new Set(sounds.map(e=>e.id))
   if(!quiet)for(const item of fresh){
     const sender=r?.players.find(p=>p.id===item.player)?.name
     playCue(item.kind,item.clip,message=>{
       signal(message.includes('已播放')||message.includes('播完')||!message?'':(sender?sender+' · ':'')+message)
     },'table')
   }
 },[r?.sounds,r?.code,r?.me,r?.players,offset,quiet])
 useEffect(()=>{setOpen(o=>o==='text'?o:null)},[phaseGroup])
 useEffect(()=>{
   let timer:ReturnType<typeof setTimeout>
   function update(){
     const now=Date.now()+offset.current
     const seen=new Set<string>()
     function active(item:Chat|Emote){
       if(item.at+4400<=now||seen.has(item.player)||(quiet&&item.player!==r?.me))return false
       seen.add(item.player);return true
     }
     const items=[...(r?.emotes||[]),...(r?.chats||[]).slice().reverse()].sort((a,b)=>b.at-a.at).filter(active)
     setEvents(items.filter((item):item is Emote=>'kind' in item))
     setMessages(items.filter((item):item is Chat=>'text' in item))
     if(items.length)timer=setTimeout(update,Math.max(30,Math.min(...items.map(e=>e.at+4400-now))+10))
   }
   update();return()=>clearTimeout(timer)
 },[r?.emotes,r?.chats,r?.me,quiet,offset])
 useEffect(()=>{
   if(blocked)return
   function wake(){unlock();warmVoices()}
   document.addEventListener('pointerup',wake,{capture:true,once:true})
   function key(e:KeyboardEvent){
     if(e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.repeat||e.isComposing||e.keyCode===229||composing.current||document.querySelector('dialog[open], [aria-modal="true"]:not(.rps-mask)'))return
     if(e.key==='Escape'&&open){e.preventDefault();setOpen(null);return}
     if((e.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable],[role="textbox"]'))return
     const key=e.key.toLowerCase()
     if(key==='e'||key==='t'){arm(false);e.preventDefault();const tab=key==='e'?'faces':'text';setOpen(current=>current===tab?null:tab)}
   }
   window.addEventListener('keydown',key)
   return()=>{window.removeEventListener('keydown',key);document.removeEventListener('pointerup',wake,true)}
 },[blocked,open,arm])
 useLayoutEffect(()=>{
   if(!open||blocked)return
   composing.current=false
   if(open==='text'&&document.activeElement!==input.current)input.current?.focus({preventScroll:true})
   function align(){
     const box=panel.current
     if(!box)return
     const anchor=(document.querySelector('.decision-social .seat-social,.replay .emote-button')||document.querySelector('.seat-social'))?.getBoundingClientRect()
     const vp=window.visualViewport,w=vp?.width??innerWidth,h=vp?.height??innerHeight
     const x=anchor?.left??w/2,y=anchor?.top??h*.8
     const right=(anchor?.right??x)+10
     const self=!decision&&document.querySelector('.board .player.self')
     const topOffset=vp?.offsetTop??0
     const above=self&&w<660&&self.getBoundingClientRect().top-topOffset>185
     const bottom=above?self.getBoundingClientRect().top-topOffset-16:h-12
     box.style.maxHeight=Math.max(110,bottom-10)+'px'
     const toolRight=self?Array.from(self.querySelectorAll('.entity'),icon=>icon.getBoundingClientRect().right+14):[]
     const left=above?(w-box.offsetWidth)/2:self?Math.max(right,...toolRight):
       right+box.offsetWidth+8<w?right:x-box.offsetWidth-12>0?x-box.offsetWidth-12:x-box.offsetWidth/2
     box.style.left=((vp?.offsetLeft??0)+Math.max(8,Math.min(w-box.offsetWidth-8,left)))+'px'
     box.style.top=(topOffset+Math.max(8,Math.min(bottom-box.offsetHeight,y-topOffset-box.offsetHeight+26)))+'px'
   }
   function outside(e:PointerEvent){
     if(!(e.target as HTMLElement)?.closest?.('.social-pop,.seat-social,.emote-button'))setOpen(null)
   }
   align()
   const resize=typeof ResizeObserver==='function'?new ResizeObserver(align):null
   if(panel.current)resize?.observe(panel.current)
   window.visualViewport?.addEventListener('resize',align)
   window.addEventListener('resize',align);document.addEventListener('pointerdown',outside,true)
   return()=>{resize?.disconnect();composing.current=false;window.removeEventListener('resize',align);window.visualViewport?.removeEventListener('resize',align);document.removeEventListener('pointerdown',outside,true)}
 },[open,blocked,decision,r?.phase])
 const latest=r?.chats?.[r.chats.length-1]?.id
 useLayoutEffect(()=>{if(history.current)history.current.scrollTop=history.current.scrollHeight},[open,latest,quiet])
 function send(kind:string){
   unlock()
   sound('coin')
   ask({op:'emote',kind})
 }
 function chat(){
   const text=draft.trim()
   if(!text||composing.current)return
   ask({op:'chat',text});setDraft('');input.current?.focus({preventScroll:true})
 }
 const chats=(r?.chats||[]).filter(m=>!quiet||m.player===r?.me)
 const name=(id:string)=>r?.players.find(p=>p.id===id)?.name??'已离座'
 return <Context.Provider value={{events,messages,toggle,open,egg:eggs.aim,quickEgg:eggs.quick,eggLayer:eggs.layer,eggHits:eggs.impacts}}>{children}
  {r&&!open&&remote.includes('点一下牌桌')&&<button type="button" className="voice-wake" onClick={unlock}><Volume2 size={18}/>点此开启语音</button>}
  {r&&!open&&r.phase==='over'&&messages.length>0&&<div role="status" className="social-toast"><b>{name(messages[0].player)}</b> {messages[0].text}</div>}
  {r&&open&&!blocked&&<section ref={panel} role="dialog" aria-label={open==='faces'?'表情与嘲讽':'房间聊天'} className="emotes social-pop">
    <div className="socialhead">
     <button aria-pressed={open==='faces'} onClick={()=>setOpen('faces')}>表情<kbd>E</kbd></button>
     <button aria-pressed={open==='text'} onClick={()=>setOpen('text')}>聊天<kbd>T</kbd></button>
     <button className="silence" onClick={toggleMute} aria-pressed={quiet}>{quiet?<EyeOff/>:<Eye/>}{quiet?'已屏蔽':'屏蔽他人'}</button>
     <button className="orb close" aria-label="关闭交流" onClick={()=>setOpen(null)}><X/></button>
    </div>
    {open==='faces'?<>
     {eggs.canThrow&&<button className="egg-launch" type="button" aria-label="扔鸡蛋" onClick={()=>{setOpen(null);arm(true)}}>
      <EggIcon/><b>扔鸡蛋</b><span>点头像自动连扔</span><i aria-hidden>›</i>
     </button>}
     <div className="reactgrid">{Object.entries(faces).map(([k,x])=><button key={k} title={x} aria-label={x} onClick={()=>send(k)}><Reaction kind={k}/></button>)}</div>
     <strong>嘲讽</strong>
     <div className="taunts">{Object.entries(banter).map(([k,x])=><button key={k} onClick={()=>send(k)}>{x}</button>)}</div>
     <Recordings ask={ask} remote={remote}/>
    </>:<>
     <div className="chat-list" ref={history} role="log" aria-label="房间消息">
      {chats.length===0?<span>{quiet?'已屏蔽其他人的消息':'还没有人说话，打个招呼吧！'}</span>:chats.map(m=><p key={m.id}><b>{m.player===r.me?'我':name(m.player)}</b> <bdi>{m.text}</bdi></p>)}
     </div>
     <div className="chat-form">
      <input ref={input} value={draft} onChange={e=>setDraft(e.currentTarget.value)} maxLength={60} enterKeyHint="send" placeholder="全桌可见，最多 60 字" aria-label="聊天内容"
       autoComplete="off" onCompositionStart={()=>composing.current=true} onCompositionEnd={()=>composing.current=false}
       onKeyDown={e=>{
        if(e.key!=='Enter')return
        e.stopPropagation()
        if(e.nativeEvent.isComposing||e.keyCode===229||composing.current||e.repeat)return
        e.preventDefault();chat()
       }}/>
      <button type="button" onClick={chat} disabled={!draft.trim()} aria-label="发送消息"><SendHorizontal size={20}/></button>
     </div>
    </>}
   </section>}
 </Context.Provider>
}
