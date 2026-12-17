import {test} from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync} from 'node:fs'
import {encodeRecording} from '../lib/meme.ts'

const hooks=registerHooks({
 resolve:(name,ctx,next)=>next(['./meme','./music'].includes(name)?name+'.ts':name,ctx)
})
const audio=await import('../lib/audio.ts')
hooks.deregister()

test('local tap is immediate during remote playback, quick repeats never fetch or await previous audio',async t=>{
 const tracks=Object.fromEntries(['bing','milky'].map(id=>[id,readFileSync(new URL('../public/voices/'+id+'.mp3',import.meta.url)).toString('base64')]))
 const streams=[],volumes=[],context=[]
 let decoding=0
 class Output{
   state='running'
   currentTime=0
   constructor(){context.push(this)}
   async decodeAudioData(bytes){decoding++;return {length:bytes.byteLength}}
   createBuffer(n,len){const data=new Float32Array(len);return {getChannelData:()=>data}}
   createBufferSource(){return {connect(g){return g},start(){streams.push(this)},stop(){this.stopped=true}}}
   createGain(){const gain={setTargetAtTime(value){this.value=value}}
     volumes.push(gain);return {gain,connect(){},disconnect(){}}}
   async resume(){this.state='running'}
 }
 const oldWindow=globalThis.window,oldContext=globalThis.AudioContext
 globalThis.window={tableVoices:tracks};globalThis.AudioContext=Output
 t.after(()=>{audio.stopCue();globalThis.window=oldWindow;globalThis.AudioContext=oldContext})
 const fetched=t.mock.method(globalThis,'fetch',()=>{throw Error('no Internet')})
 const run=()=>new Promise(resolve=>setImmediate(resolve))
 audio.audioSetting(true);audio.unlock();audio.warmVoices();await run()
 const reports=[]
 const say=k=>audio.playCue(k,undefined,status=>reports.push(status),'table')
 say('milky');say('bing');await run()
 assert.equal(streams.length,1)
 audio.playCue('bing');await run()
 assert.equal(streams.length,2)
 assert.ok(volumes[0].value<volumes[1].value)
 audio.playCue('milky');await run()
 assert.equal(streams.length,3)
 assert.equal(streams[1].stopped,true)
 assert.equal(streams[0].stopped,undefined)
 streams[2].onended()
 assert.ok(volumes[0].value>.8)
 streams[0].onended();await run()
 assert.equal(streams.length,4)
 assert.match(reports.at(-1),/Myinstants/)
 streams[3].onended()
 assert.equal(decoding,2)
 assert.equal(fetched.mock.callCount(),0)
 const clip=encodeRecording(new Float32Array([0,.1,0,-.3]))
 audio.playCue('nohuman',clip)
 assert.equal(streams.length,5)
 audio.audioSetting(false)
 assert.ok(streams.at(-1).stopped)
 audio.playCue('bing');await run()
 assert.equal(streams.length,5)
 audio.audioSetting(true);context[0].state='suspended'
 say('bing');await run()
 assert.equal(streams.length,6)
 audio.setVoiceLevel(0);audio.playCue('bing');await run()
 assert.equal(streams.length,6)
})
