import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BPM,musicOptions,unlockMusic,restMusic,setMusic,duckMusic} from '../lib/music.ts'

// Run the real stereo renderer, replacing only Web Audio's output device and clock.
test('Techno loop, playback timing, voice ducking, settings and background pause',async t=>{
 const state=new Map()
 const gains=[],beats=[]
 let tick,visibility
 const outputs=[]
 class Output {
  currentTime=0
  state='running'
  constructor(){outputs.push(this)}
  createGain(){return {connect(){},gain:{
   cancelScheduledValues(){},setTargetAtTime:(amplitude,when,rate)=>gains.push({amplitude,when,rate})
  }}}
  createBuffer(n,size,rate){
   const channels=Array.from({length:n},()=>new Float32Array(size))
   return {channels,duration:size/rate,getChannelData:i=>channels[i]}
  }
  createBufferSource(){
   return {connect(){},start(time){beats.push({time,...this.buffer})}}
  }
  async suspend(){this.state='suspended'}
  async resume(){this.state='running'}
 }
 const env={
  AudioContext:Output,
  window:{setInterval(fn){tick=fn;return 1},clearInterval(){tick=undefined}},
  document:{documentElement:{dataset:{}},hidden:false,addEventListener(event,fn){if(event==='visibilitychange')visibility=fn}},
  localStorage:{getItem:k=>state.get(k),setItem:(k,v)=>state.set(k,v)}
 }
 for(const [key,val] of Object.entries(env)){
  const before=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{value:val,configurable:true})
  t.after(()=>{if(before)Object.defineProperty(globalThis,key,before);else delete globalThis[key]})
 }
 duckMusic(true)
 assert.equal(outputs.length,0)
 unlockMusic()
 const context=outputs[0]
 assert.equal(gains.at(-1).amplitude,.24*.2)
 duckMusic(false)
 assert.equal(gains.at(-1).amplitude,.24)
 assert.ok(gains.at(-1).rate>gains[0].rate)
 assert.equal(beats.length,1)
 const length=beats[0].duration
 assert.ok(Math.abs(length-60/BPM)<1/24000)
 for(let i=1;i<262;i++){
  context.currentTime=i*length
  tick()
 }
 assert.equal(beats.length,262)
 let peak=0,power=0,samples=0,stereo=0
 for(const [index,{time,channels}] of beats.entries()){
  assert.ok(Math.abs(time-beats[0].time-length*index)<1e-9)
  assert.equal(channels.length,2)
  const [l,r]=channels
  for(let i=0;i<l.length;i++){
   peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
   power+=l[i]**2+r[i]**2
   stereo+=Math.abs(l[i]-r[i])
   samples+=2
  }
 }
 assert.ok(peak>.5&&peak<.9)
 assert.ok(power/samples>.01&&power/samples<.23)
 assert.ok(stereo/samples>.003)
 assert.deepEqual(beats[5].channels,beats[261].channels)
 setMusic({...musicOptions(),level:55})
 duckMusic(true)
 assert.equal(gains.at(-1).amplitude,.55*.2)
 setMusic({...musicOptions(),level:16})
 assert.equal(gains.at(-1).amplitude,.16*.2)
 assert.equal(JSON.parse(state.get('sl-music')).level,16)
 duckMusic(false)
 assert.equal(gains.at(-1).amplitude,.16)
 env.document.hidden=true;visibility()
 assert.equal(context.state,'suspended')
 assert.equal(tick,undefined)
 env.document.hidden=false;visibility()
 assert.equal(context.state,'running')
 assert.equal(typeof tick,'function')
 restMusic()
 assert.equal(context.state,'suspended')
 unlockMusic()
 assert.equal(context.state,'running')
 setMusic({...musicOptions(),enabled:false})
 assert.equal(context.state,'suspended')
 assert.equal(tick,undefined)
})
