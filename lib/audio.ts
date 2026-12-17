import {duckMusic} from './music'
import {decodeRecording,CLIP_RATE,originals} from './meme'
let ctx: AudioContext|undefined
let quiet=true
export function audioSetting(on:boolean){quiet=!on;if(!on)stopCue()}
export function unlock(){
 try {
   if(!ctx||ctx.state==='closed'){
     ctx=new AudioContext()
     ctx.onstatechange=()=>{if(ctx?.state==='running')pump()}
   }
   if(ctx.state!=='running')void ctx.resume().then(pump).catch(()=>{})
   else pump()
 }catch{}
}
export function sound(key:'tap'|'hit'|'deal'|'go'|'win'|'out'|'tick'|'coin'='tap'){
 if(quiet||!ctx)return
 const c=ctx
 const tone=(a:number,b:number,dur:number,delay=0,gain=.07,type:OscillatorType='sine')=>{
   const t=c.currentTime+delay, osc=c.createOscillator(),g=c.createGain()
   osc.type=type;osc.frequency.setValueAtTime(a,t);osc.frequency.exponentialRampToValueAtTime(b,t+dur)
   g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(gain,t+.008);g.gain.exponentialRampToValueAtTime(.001,t+dur)
   osc.connect(g);g.connect(c.destination);osc.start(t);osc.stop(t+dur+.01)
 }
 if(key==='tap')tone(610,320,.095)
 if(key==='coin'){tone(990,1140,.11);tone(1440,1470,.2,.07)}
 if(key==='go'){[330,440,660].forEach((n,i)=>tone(n,n*1.1,.19,i*.075,.08,'triangle'))}
 if(key==='deal'){tone(220,55,.21,0,.14);tone(430,870,.115,.08,.06,'triangle')}
 if(key==='hit'){tone(145,32,.42,0,.24);tone(290,49,.18,.02,.085,'sawtooth');tone(1400,730,.18,.11,.035)}
 if(key==='tick')tone(842,730,.105,0,.045,'square')
 if(key==='win')[523,659,784,1047,784,1047].forEach((n,i)=>tone(n,n,.38,i*.112,.12,'triangle'))
 if(key==='out')[392,330,261,196].forEach((n,i)=>tone(n,n*.94,.35,i*.14,.1,'triangle'))
}

// The shell includes both short MP3s. No cross-origin request or fresh media
// permission is needed when an emote arrives from another player.
declare global { interface Window {tableVoices?:Record<string,string>} }
type Report=(message:string)=>void
type Cue={kind:string,clip?:string,report:Report,at:number}
const decoded=new Map<string,Promise<AudioBuffer>>()
type Channel={
 pending:Cue[],playing?:Cue,cancel?:()=>void,expire?:ReturnType<typeof setTimeout>,
 bus?:GainNode,media?:HTMLAudioElement,audible?:boolean
}
const local:Channel={pending:[]},table:Channel={pending:[]}
let level:number|undefined

export function voiceLevel(){
 if(level!==undefined)return level
 try{
   const raw=localStorage.getItem('sl-voice-level')
   if(raw!==null&&Number.isFinite(+raw))return level=Math.min(100,Math.max(0,+raw))
 }catch{}
 return level=90
}
export function setVoiceLevel(n:number){
 level=Math.max(0,Math.min(100,Math.round(n)))
 try{localStorage.setItem('sl-voice-level',String(level))}catch{}
 if(!level)stopCue()
 mixVoices()
}

function fromTrack(c:AudioContext,kind:string){
 let result=decoded.get(kind)
 if(!result){
   result=(async()=>{
     const mp3=window.tableVoices?.[kind]
     let bytes:ArrayBuffer
     if(mp3)bytes=Uint8Array.from(atob(mp3),s=>s.charCodeAt(0)).buffer
     else {
       const response=await fetch(originals[kind].file!)
       if(!response.ok)throw Error()
       bytes=await response.arrayBuffer()
     }
     return c.decodeAudioData(bytes)
   })()
   decoded.set(kind,result)
   result.catch(()=>{decoded.delete(kind)})
 }
 return result
}
function fromImport(c:AudioContext,clip:string){
 const samples=decodeRecording(clip)
 const buffer=c.createBuffer(1,samples.length,CLIP_RATE)
 // Bring quiet uploads up without overdriving the output.
 let peak=0
 for(const x of samples)peak=Math.max(peak,Math.abs(x))
 const scale=Math.min(6,.84/(peak||1))
 const channel=buffer.getChannelData(0)
 for(let i=0;i<samples.length;i++)channel[i]=samples[i]*scale
 return buffer
}
export function warmVoices(){
 if(ctx&&!quiet&&voiceLevel())for(const kind of ['bing','milky'])void fromTrack(ctx,kind).catch(()=>{})
}
function mixVoices(){
 const voice=voiceLevel()/100
 for(const ch of [local,table]){
   const gain=voice*(ch===table&&local.audible?.25:1)
   if(ch.bus&&ctx)ch.bus.gain.setTargetAtTime(gain,ctx.currentTime,.012)
   if(ch.media)ch.media.volume=gain
 }
 duckMusic(!!local.audible||!!table.audible)
}
function clearChannel(ch:Channel){
 clearTimeout(ch.expire)
 for(const request of ch.pending)request.report('')
 ch.pending.length=0
 const {cancel,playing}=ch
 ch.cancel=ch.playing=ch.bus=ch.media=undefined
 ch.audible=false
 cancel?.()
 playing?.report('')
 mixVoices()
}
export function stopCue(){clearChannel(local);clearChannel(table)}

function finish(ch:Channel,request:Cue,ok:boolean){
 if(ch.playing!==request)return
 ch.cancel=ch.playing=ch.bus=ch.media=undefined
 ch.audible=false
 mixVoices()
 request.report(ok?(request.clip?'录音已播完':'已播放 · '+originals[request.kind].site):'无法播放，点按重试或更换录音')
 pump()
}
function started(ch:Channel,request:Cue){
 if(ch.playing!==request)return
 ch.audible=true
 mixVoices()
 request.report(request.clip?'正在播放录音':'正在播放 · '+originals[request.kind].site)
}
function fallback(ch:Channel,request:Cue){
 if(request.clip||typeof Audio==='undefined'){finish(ch,request,false);return}
 const data=window.tableVoices?.[request.kind]
 const player=new Audio(data?'data:audio/mpeg;base64,'+data:originals[request.kind].file!)
 ch.media=player
 player.volume=voiceLevel()/100
 const release=()=>{
   player.onplaying=player.onended=player.onerror=null
   player.pause();player.removeAttribute('src')
 }
 const done=(ok:boolean)=>{if(ch.playing===request){release();finish(ch,request,ok)}}
 ch.cancel=release
 player.onplaying=()=>started(ch,request)
 player.onended=()=>done(true)
 player.onerror=()=>done(false)
 void player.play().catch(()=>done(false))
}
async function startVoice(ch:Channel,request:Cue,c:AudioContext){
 try{
   const buffer=request.clip?fromImport(c,request.clip):await fromTrack(c,request.kind)
   if(ch.playing!==request)return
   const source=c.createBufferSource(),gain=c.createGain()
   source.buffer=buffer
   ch.bus=gain
   gain.gain.value=voiceLevel()/100
   source.connect(gain).connect(c.destination)
   ch.cancel=()=>{source.onended=null;source.stop();gain.disconnect()}
   source.onended=()=>{gain.disconnect();finish(ch,request,true)}
   source.start()
   started(ch,request)
 }catch{if(ch.playing===request)fallback(ch,request)}
}
function pump(){
 if(quiet)return
 for(const ch of [local,table]){
   if(ch.playing||!ch.pending.length)continue
   clearTimeout(ch.expire)
   while(ch.pending.length&&Date.now()-ch.pending[0].at>=8000)ch.pending.shift()!.report('语音已过期，请重新点按')
   if(!ch.pending.length)continue
   const blocked=ctx&&ctx.state!=='running'
   if(blocked&&(ch===table||ch.pending[0].clip)){
     ch.pending[0].report('点一下牌桌，开启语音播放')
     ch.expire=setTimeout(pump,Math.max(100,8001+ch.pending[0].at-Date.now()))
     continue
   }
   ch.playing=ch.pending.shift()!
   if(ctx&&!blocked)void startVoice(ch,ch.playing,ctx)
   else fallback(ch,ch.playing)
 }
}
// Local taps always start now, even during a burst from other players. Only
// received speech is queued, independently of local playback.
export function playCue(kind:string,clip?:string,report:Report=()=>{},origin:'local'|'table'='local'){
 if(quiet){report('音效已关闭，请点右上角扬声器开启');return}
 if(!voiceLevel()){report('语音音量为零，请在设置中调高');return}
 if(!Object.hasOwn(originals,kind)||(!clip&&!originals[kind].file)){report('请先导入录音');return}
 unlock()
 const ch=origin==='table'?table:local
 if(ch===local)clearChannel(local)
 if(ch.pending.length>=3)ch.pending.shift()!.report('')
 if(ch.playing||ch.pending.length)report('已排队 · 等待播放')
 ch.pending.push({kind,clip,report,at:Date.now()})
 pump()
}
