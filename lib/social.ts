export const faces: Record<string, string> = {
  down:'倒拇指', up:'点赞', sweat:'流汗黄豆', laugh:'笑哭',
  cry:'大哭', angry:'生气', shock:'震惊', cool:'墨镜',
  heart:'心动', wink:'吐舌', dizzy:'晕了', hush:'闭麦'
}
export const banter: Record<string, string> = {
  weak:'就这？', oops:'大意了！', come:'来打我呀！', miss:'打不着～',
  bye:'下班咯！', plan:'全在计划中', lucky:'运气不错嘛！', six:'你真是个六',
  sweatdrop:'汗流浃背了吧', again:'再来亿局', calm:'这合理吗？', work:'开工啦！'
}
export const cues:Record<string,string>={bing:'冰冰冰',milky:'奶龙大笑',nohuman:'玩机器·没有人类了'}
export const emoteKinds: string[] = [...Object.keys(faces), ...Object.keys(banter),...Object.keys(cues)]

// One poll may contain several throws and previously seen events, including our own.
export function incomingEggs<T extends {id:string,player:string,at:number}>(queue:T[],seen:Set<string>,me:string|undefined,now:number) {
  return queue.filter(e=>e.player!==me && !seen.has(e.id) && now-e.at<4000)
}

// Start immediately. Each target selection owns a single timer, independent of room polling.
export function startEggStream(throwOne:()=>void) {
  throwOne()
  const timer=setInterval(throwOne,250)
  return ()=>clearInterval(timer)
}

// Keep eggs arriving together in one poll visually distinct on the receiving screen.
export function staggerEggs<T extends {player:string;at:number}>(events:T[]) {
  const first=new Map<string,number>()
  return events.map(e=>{
    const start=first.get(e.player)??e.at
    first.set(e.player,start)
    return {...e,delay:Math.min(400,Math.max(0,e.at-start))}
  })
}
