type Prefs = {level:number;enabled:boolean;motion:number}
let prefs:Prefs|undefined
export function musicOptions():Prefs{
 if(prefs)return prefs
 const options={level:24,enabled:true,motion:1}
 if(typeof window==='undefined')return options
 try{
  const saved=JSON.parse(localStorage.getItem('sl-music')||'{}')
  if(typeof saved.enabled==='boolean')options.enabled=saved.enabled
  if(Number.isFinite(saved.level))options.level=Math.max(0,Math.min(100,saved.level))
  if([0,1,2].includes(saved.motion))options.motion=saved.motion
 }catch{}
 return prefs=options
}
export function applyMotion(){
 document.documentElement.dataset.slMotion=String(musicOptions().motion)
}

// Original four-on-the-floor score. Render one beat ahead so fast gameplay
// and network polling never have to drive the timing of individual hits.
export const BPM=142
const SR=24000, TAU=Math.PI*2
const frames=Math.round(SR*60/BPM), beat=frames/SR
const hz=(n:number)=>440*2**((n-69)/12)
const fade=(t:number,span:number)=>Math.min(1,t/.0015,(span-t)/.012)

function sample(span:number,fn:(seconds:number)=>number){
 const data=new Float32Array(Math.floor(SR*span))
 for(let i=0;i<data.length;i++)data[i]=fn(i/SR)
 return data
}

function kit(){
 let seed=91
 const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1
 // A swept sine with a saturated body and a short noisy beater.
 const kick=sample(.31,t=>{
  const phase=TAU*(44*t+1.48*(1-Math.exp(-68*t))+.46*(1-Math.exp(-750*t)))
  const body=Math.sin(phase)+.18*Math.sin(2*phase)
  return Math.tanh(2.1*body+.54*noise()*Math.exp(-480*t))*Math.exp(-8.6*t)*fade(t,.31)
 })
 let low=0,high=0
 const clap=sample(.25,t=>{
  const n=noise()
  low+=.17*(n-low);high+=.79*(n-high)
  const hits=t<.033?Math.exp(-175*(t%.011)):Math.exp(-23*(t-.033))
  const snap=Math.sin(TAU*(172*t+.8*(1-Math.exp(-50*t))))*.45*Math.exp(-45*t)
  return ((high-low)*hits+snap)*fade(t,.25)
 })
 function metal(span:number,decay:number){
  let smooth=0,prev=0
  return sample(span,t=>{
   const bell=Math.sin(TAU*5681*t+3.1*Math.sin(TAU*1341*t))
   const n=noise()*.82+bell*.21
   smooth+=.68*(n-smooth)
   const hp=n-smooth,band=hp-prev
   prev=hp
   return band*fade(t,span)*Math.exp(-decay*t)
  })
 }
 const rise=sample(beat,t=>{
  const n=noise(),x=t/beat
  low+=(.16+.55*x)*(n-low)
  return (n-low)*x*x*fade(t,beat)
 })
 return {kick,clap,hat:metal(.055,67),open:metal(.201,17),crash:metal(.93,4.4),rise}
}

function roll(note:number){
 const f=hz(note),length=beat*.251
 return sample(length,t=>{
  const p=TAU*(t*f+.029*(1-Math.exp(-90*t)))
  const core=Math.sin(p)+.45*Math.sin(2*p)+.23*Math.sin(3*p)
  return Math.tanh(core*1.5)*Math.exp(-8.5*t)*fade(t,length)
 })
}

// Resonant state variable low-pass. The opening cutoff follows the phrase,
// then closes rapidly on each acid note or more slowly on a chord hit.
function synth(notes:number[],cutoff:number){
 const chord=notes.length>1,span=chord?.36:.162,q=chord?.94:.31
 const freqs=notes.map(hz)
 let integrator1=0,integrator2=0
 return sample(span,t=>{
  let saw=0
  for(const f of freqs)saw+=((f*t)%1)*2-1
  const level=Math.exp(-(chord?9:24)*t)
  const g=Math.tan(Math.PI*(190+cutoff*level)/SR)
  const band=(integrator1+g*(saw-integrator2))/(1+g*(g+q))
  const lp=integrator2+g*band
  integrator1=2*band-integrator1;integrator2=2*lp-integrator2
  return Math.tanh(lp*(chord?.64:1.28))*fade(t,span)*Math.exp(-(chord?10:14)*t)
 })
}

const roots=[29,29,29,29,29,29,32,27]
const riff=[
 [0,41,0,53,0,44,0,41,0,0,48,0,41,0,0,51],
 [0,41,0,0,0,53,0,48,0,44,0,41,0,0,48,0],
 [0,41,0,41,0,0,44,0,0,53,0,51,0,48,0,44],
 [0,41,0,0,44,0,0,48,0,0,51,0,0,53,0,0]
]
const voicings=[[53,60,63,68],[49,56,60,65],[51,58,63,67],[48,55,58,63]]

function sequencer(){
 const drums=kit()
 const voices=new Map<string,Float32Array>()
 function cached(id:string,create:()=>Float32Array){
  if(!voices.has(id))voices.set(id,create())
  return voices.get(id)!
 }
 // Stereo overlap-add keeps tails and dotted-eighth echoes across beat and loop boundaries.
 const left=new Float32Array(frames*5),right=new Float32Array(frames*5)
 function mix(hit:Float32Array,when:number,gain:number,pan=0){
  const offset=Math.round(when*frames)
  const l=gain*Math.sqrt(1-pan),r=gain*Math.sqrt(1+pan)
  for(let i=0;i<hit.length;i++){left[offset+i]+=l*hit[i];right[offset+i]+=r*hit[i]}
 }
 function dub(hit:Float32Array,when:number,gain:number,pan:number){
  mix(hit,when,gain,pan)
  mix(hit,when+.75,gain*.29,-.63)
  mix(hit,when+1.5,gain*.14,.63)
 }
 let index=0
 return (c:AudioContext)=>{
  const bar=index>>2,quarter=index%4,section=bar>>3,b=bar%8
  const breakbeat=section===4&&b<4
  const fill=b===7,cut=fill&&quarter===3&&section%2===1
  const lift=section===2||section===5||section===6
  const root=roots[b]
  if(!breakbeat&&!cut)mix(drums.kick,0,.82)
  if(!b&&!quarter&&section!==4)mix(drums.crash,0,.42,.22)
  if(quarter%2&&!breakbeat){
   mix(drums.clap,.008,.6)
   mix(drums.clap,.039,.21,-.42)
   mix(drums.clap,.102,.07,.55)
  }
  if(cut||section===4&&b===3&&quarter===3)mix(drums.rise,0,.65)
  if(!cut){
   mix(drums.open,.5,breakbeat?.135:.34,quarter%2?.21:-.21)
   mix(drums.hat,.269,quarter%2?.14:.22,-.33)
   mix(drums.hat,.767,lift?.3:.18,.3)
   if(lift)mix(drums.hat,0,.13)
  }
  const phrase=bar%4
  const tone=Math.round(2+2*Math.sin(index*Math.PI/16))+(lift?3:0)
  for(let step=0;step<4;step++){
   const i=quarter*4+step
   const at=step*.25+(step%2?.018:0)
   if(step&&!cut&&!breakbeat){
    const pitch=root+(step===3&&(quarter+bar)%3===1?12:0)
    const bass=cached('b'+pitch,()=>roll(pitch))
    mix(bass,at,[0,.22,.48,.32][step])
   }
   const note=riff[phrase][i]
   if(note&&!cut&&(section!==3||b>=4)&&(section!==7||b<6)){
    const pitch=note+(section===6&&i%4===3?12:0)
    const acid=cached('a'+pitch+'-'+tone,()=>synth([pitch],540+tone*448))
    dub(acid,at,i%4===1?.31:.25,.09)
   }
   if((lift||breakbeat||section===1||section===3)&&(i===2||i===11&&b%2||i===14&&b===2)){
    const chord=[0,0,1,2,0,1,2,3][b]
    const stab=cached('s'+chord,()=>synth(voicings[chord],2230))
    dub(stab,at,.31,-.2)
   }
   if(fill&&quarter>=2&&(lift||section===4||section===7)){
    mix(drums.clap,at,.09+.017*(i-8),step%2?.48:-.48)
   }
  }
  index=(index+1)%256
  const out=c.createBuffer(2,frames,SR)
  for(const [channel,signal] of [left,right].entries()){
   const data=out.getChannelData(channel)
   for(let i=0;i<frames;i++)data[i]=.88*Math.tanh(signal[i]*1.23)
   signal.copyWithin(0,frames)
   signal.fill(0,-frames)
  }
  return out
 }
}

let context:AudioContext|undefined,main:GainNode|undefined
let timer:number|undefined,next=0,listening=false,resting=false,ducked=false
let render:ReturnType<typeof sequencer>|undefined
function schedule(){
 const c=context
 if(!c||!main||c.state!=='running')return
 render??=sequencer()
 while(next<c.currentTime+.28){
  const player=c.createBufferSource()
  player.buffer=render(c)
  player.connect(main)
  if(next<c.currentTime+.006)next=c.currentTime+.025
  player.start(next)
  next+=beat
 }
}
function setLevel(){
 if(!context||!main)return
 const t=context.currentTime
 const level=musicOptions().level/100
 main.gain.cancelScheduledValues(t)
 main.gain.setTargetAtTime(level*(ducked?.2:1),t,ducked?.012:.09)
}
export function duckMusic(active:boolean){
 if(ducked===active)return
 ducked=active
 setLevel()
}

export function restMusic(){
 resting=true
 synchronize()
}
function synchronize(){
 const options=musicOptions()
 if(resting||document.hidden||!options.enabled||!options.level){
  if(timer!==undefined){window.clearInterval(timer);timer=undefined}
  if(context&&context.state!=='suspended')void context.suspend().catch(()=>{})
  return
 }
 try{
  const c=context??=new AudioContext()
  if(!main){
   main=c.createGain()
   main.gain.value=0
   main.connect(c.destination)
  }
  setLevel()
  if(c.state!=='running')void c.resume().then(()=>{if(timer!==undefined)schedule()}).catch(()=>{})
  if(timer===undefined){schedule();timer=window.setInterval(schedule,85)}
 }catch{/* Gameplay stays available on devices without Web Audio. */}
}
export function unlockMusic(){
 resting=false
 if(!listening){
  listening=true
  document.addEventListener('visibilitychange',synchronize)
  applyMotion()
 }
 if(timer===undefined||context?.state!=='running')synchronize()
}
export function setMusic(options:Prefs){
 prefs=options
 try{localStorage.setItem('sl-music',JSON.stringify(options))}catch{}
 applyMotion()
 if(!listening)unlockMusic()
 else synchronize()
}
