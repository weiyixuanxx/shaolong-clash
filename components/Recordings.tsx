'use client'
import {useEffect,useRef,useState} from 'react'
import {Volume2,AudioLines,ExternalLink,Upload,Play,Trash2} from 'lucide-react'
import {originals,importRecording} from '../lib/meme'
import {cues} from '../lib/social'
import {playCue,stopCue,unlock} from '../lib/audio'
import type {RoomAction} from '../lib/room'

function loadClips(){
   const saved:Record<string,string>={}
   try{for(const key of Object.keys(cues)){
     const source=localStorage.getItem('sl-original-'+key)
     if(source)saved[key]=source
   }}catch{}
   return saved
}

export function Recordings({ask,remote}:{ask:(a:RoomAction)=>void,remote:string}){
 const [clips,store]=useState<Record<string,string>>(loadClips)
 const [editor,edit]=useState('')
 const [message,report]=useState('')
 const [loading,load]=useState(false)
 const editorBox=useRef<HTMLDivElement>(null)
 useEffect(()=>{if(editor)editorBox.current?.scrollIntoView({block:'nearest'})},[editor])
 function launch(kind:string){
   unlock()
   const clip=clips[kind]
   if(!clip&&!originals[kind].file){
     edit(kind);report('原视频可试听，导入录音后可发给全桌');return
   }
   playCue(kind,clip,report)
   ask({op:'emote',kind,...(clip?{clip}:{})})
 }
 async function replace(kind:string,file:File){
   load(true)
   stopCue()
   report('正在读取录音…')
   try{
     const data=await importRecording(file)
     store(s=>({...s,[kind]:data}))
     try{localStorage.setItem('sl-original-'+kind,data);report('已保存 · 点上方按钮发送原声')}
     catch{report('本次可用，浏览器未保存')}
   }catch(error){report(error instanceof Error?error.message:'录音格式不支持')}
   finally{load(false)}
 }
 function remove(kind:string){
   stopCue()
   try{localStorage.removeItem('sl-original-'+kind)}catch{}
   store(s=>({...s,[kind]:''}))
   report('已移除本地录音')
 }
 return <>
  <strong className="cue-heading"><AudioLines size={18}/>搞怪音效
    <button type="button" aria-expanded={!!editor} onClick={()=>{edit(editor?'':'bing');report('')}}>{editor?'收起':'来源与导入'}</button>
  </strong>
  <div className="cue-grid" role="group" aria-label="搞怪音效">
   {Object.entries(cues).map(([key,title])=><button type="button" aria-label={title} title={clips[key]?'发送我的录音':originals[key].site} key={key} onClick={()=>launch(key)}>
    {clips[key]||originals[key].file?<Volume2 size={16}/>:<Upload size={16}/>}
    {key==='nohuman'?<span><small>玩机器{clips[key]?'':' · 需导入'}</small>没有人类了</span>:title}
   </button>)}
  </div>
  <div className="cue-report" role="status">{message.startsWith('正在')?message:(remote||message||'点按发送给全桌 · 支持连发')}</div>
  {editor&&<div className="cue-editor" ref={editorBox}>
    <div className="cue-tabs">{Object.entries(cues).map(([key,title])=><button type="button" disabled={loading} key={key} aria-pressed={key===editor}
      onClick={()=>{edit(key);stopCue();report('')}}>{key==='nohuman'?'玩机器':title}</button>)}</div>
    <a href={originals[editor].source} target="_blank" rel="noreferrer">{originals[editor].site}<ExternalLink size={14}/></a>
    <div className="cue-tools">
     <label><Upload size={15}/>{clips[editor]?'换录音':'导入录音'}
       <input type="file" disabled={loading} aria-label={'导入'+cues[editor]} accept="audio/*,.mp3,.wav,.m4a,.ogg,.aac" onChange={e=>{
         const file=e.currentTarget.files?.[0];e.currentTarget.value=''
         if(file)void replace(editor,file)
       }}/>
     </label>
     {(clips[editor]||originals[editor].file)&&<button type="button" onClick={()=>{unlock();stopCue();playCue(editor,clips[editor],report)}}><Play size={14}/>试听</button>}
     {clips[editor]&&<button type="button" aria-label="删除录音" onClick={()=>remove(editor)}><Trash2 size={15}/>删除</button>}
    </div>
    <p>仅导入有权分享的音频。前 4 秒保存在本机，点上方音效发送给同桌。</p>
  </div>}
 </>
}
