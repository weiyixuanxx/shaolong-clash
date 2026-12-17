// These are the actual recordings, transcoded to mono MP3 at matching loudness.
// Keep attribution separate from playback, which is entirely same-origin.
export const originals:Record<string,{site:string,source:string,file?:string}>={
  bing:{site:'Myinstants',source:'https://www.myinstants.com/en/instant/bing-bing-bing-ding-ding-ding-zhe-ni-bing-wo-wo-liao-bing-24865/',file:'/voices/bing.mp3'},
  milky:{site:'奶龙桌宠 · laugh.mp3',source:'https://github.com/woainiunai/yellow-belly-creature-desktop/blob/main/assets/sounds/laugh.mp3',file:'/voices/milky.mp3'},
  nohuman:{site:'哔哩哔哩 · 原视频',source:'https://www.bilibili.com/video/BV1aw4m1m7T8/'}
}
export const CLIP_RATE=16000
export const CLIP_SAMPLES=CLIP_RATE*4

export function encodeRecording(samples:Float32Array){
 const count=Math.min(CLIP_SAMPLES,samples.length)
 let bytes=''
 let nonzero=false
 for(let i=0;i<count;i++){
   const n=Math.max(-32768,Math.min(32767,Math.round(samples[i]*32768)))
   if(n)nonzero=true
   bytes+=String.fromCharCode(n&255,(n>>>8)&255)
 }
 if(!nonzero)throw Error('录音开头没有声音，请换个片段')
 return btoa(bytes)
}
export function decodeRecording(encoded:string){
 if(encoded.length>Math.ceil(CLIP_SAMPLES*2/3)*4)throw Error('录音过长')
 const raw=atob(encoded)
 if(!raw.length||raw.length%2||raw.length>CLIP_SAMPLES*2)throw Error('无法解码录音')
 const samples=new Float32Array(raw.length/2)
 for(let i=0;i<samples.length;i++){
   const n=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8)
   samples[i]=((n<<16)>>16)/32768
 }
 return samples
}

export async function importRecording(file:File){
 if(!file.size||file.size>8*1024*1024)throw Error('请选用 8 MB 以内的音频')
 const decoder=new OfflineAudioContext(1,1,CLIP_RATE)
 const decoded=await decoder.decodeAudioData(await file.arrayBuffer()).catch(()=>{throw Error('无法读取，请换用 MP3 或 WAV')})
 const count=Math.min(decoded.length,CLIP_SAMPLES)
 const samples=new Float32Array(count)
 for(let c=0;c<decoded.numberOfChannels;c++){
   const channel=decoded.getChannelData(c)
   for(let i=0;i<count;i++)samples[i]+=channel[i]/decoded.numberOfChannels
 }
 return encodeRecording(samples)
}
