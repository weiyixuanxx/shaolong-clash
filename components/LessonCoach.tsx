"use client"
import {Megaphone,CheckCircle2} from 'lucide-react'
import {aimed,lessonCard,lessonTargets} from '../lib/lesson'
import {groups} from './Details'
import type {View} from '../lib/room'

export function LessonCoach({r,group,slot,next}:{r:View,group:string,slot:number,next:()=>void}){
 const [me,a,b,c]=r.players
 const card=lessonCard(r)
 const right=r.draft?.card===card.id
 const pick=r.phase==='pick'
 const target=r.phase==='target'
 const name=me.debt&&card.id==='charge'?'还债':card.name
 const action=group!==card.group?'先点「'+groups[card.group].title+'」分类':right?'点击「锁定卡牌」':'点选「'+name+'」'
 const ready=aimed(r)
 let title='',text='',button=''
 if(pick){
   title=action
   text=[
    '每人只有 1 点生命。先上膛攒 1 点，下回合就能出攻击牌。',
    c.name+'要对你出小刀。用免费的「趴下」躲开。',
    '这轮没人攻击你。借 2 点，下一轮就能试试组合牌。',
    '你有 3 点。用 1.5 点打出单枪刀，试着分开指定目标。',
    me.debt?'还欠 '+me.debt+' 点。上膛现在显示为「还债」，会自动偿还 1 点。':'刚才的击杀奖励一次还清了 2 点欠债！再上膛，获得 1 点能量。',
    c.name+'准备用反弹。小刀能直接击败使用反弹的对手。'
   ][r.round-1]
   if(right&&r.round===1&&group===card.group)text='选卡时对手看不到你的牌。锁定后，全桌一起亮牌。'
   else if(r.draft&&!right)text='可以改选。这回合要练习「'+name+'」，找到发光的卡牌。'
 }else if(target){
   if(!ready){
     const wanted=lessonTargets(r)
     const index=r.mine?.targets?.[slot]===wanted[slot]?wanted.findIndex((id,i)=>r.mine?.targets?.[i]!==id):slot
     const who=r.players.find(p=>p.id===wanted[index])!.name
     const part=index===0?'枪':'刀'
     title=wanted.length===1?'点选「'+who+'」的头像':index!==slot?'点身旁的「'+part+'」切换目标':'把'+part+'指向「'+who+'」'
     text=wanted.length===1?'拖动小刀到目标头像，或直接点击头像。':'枪给'+a.name+'，刀给'+b.name+'。把图标拖到头像上，或点图标再点头像。'
   }else{
    title=lessonTargets(r).length?'目标已选好':'全桌亮牌了'
    text=[
     '上膛不用选人。先看看大家打出的牌，再结算。',
     '看指向你的那条线。'+c.name+'出了小刀，你已经趴下了。',
     '借债这回合被任何攻击命中就出局，巡飞弹也挡不住。之后正常扣血，3 回合内还清 2 点或获胜。',
     c.name+'也瞄准了'+a.name+'。你们一起命中，就要猜拳争奖励。',
     '这次没人指向你，可以安全还债。'+c.name+'正在攻击'+b.name+'。',
     '对方的反弹能挡枪，挡不住你的小刀。'
    ][r.round-1]
    button='确认结算'
   }
 }else if(r.phase==='reveal'){
   title=['攒到 1 点！','躲开了！','借到 2 点','合力击杀！',me.debt?'还剩 1 点债务':'又攒了 1 点！','单人击杀！'][r.round-1]
   text=[
    '每颗红心代表 1 点生命，每枚金色闪电代表 1 点能量。',
    '趴下还能躲开一枪和钝刀，但同回合两枪集火就会出局。',
    '你现在有 3 点。头像旁会显示欠款和剩余回合数。',
    b.name+'趴下躲过了刀。你和'+c.name+'一起击败了'+a.name+'，猜拳赢的人拿 1 点。',
    (me.debt?'还剩 1 回合，击败最后一人也能过关。':'已经没有欠债，能量增加了 1 点。')+'只剩'+c.name+' 了。',
    r.reward?'这 1 点奖励归你，不用猜拳。选好奖励用途就赢了。':'你独得 1 点奖励，无需猜拳。桌上只有你还活着！'
   ][r.round-1]
   button=r.round===4?'开始猜拳':r.reward?'分配奖励':r.winners?'完成教程':'下一回合'
 }else return null
 const Icon=button?CheckCircle2:Megaphone
 return <section className={'lesson-coach'+(button?' done':'')} aria-label="实战引导">
  <span className="coach-icon"><Icon/></span>
  <div role="status" aria-live="polite"><h2>{title}</h2><p>{text}</p></div>
  {button&&<button key={r.phase} className="action gold" onClick={next}>{button}</button>}
 </section>
}
