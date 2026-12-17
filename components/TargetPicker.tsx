"use client"
import {CheckCircle2,Crosshair,Eye,Sparkles} from 'lucide-react'
import {gunsAimedAt} from '../lib/engine'
import type {View,RoomAction} from '../lib/room'
import {cardFor} from './Details'

type Props={autoAim:()=>void,ask:(x:RoomAction)=>void,hasTargets:boolean,r:View,targets:string[]}

// Lessons use the coach for instructions and confirmation instead of this strip.
export function TargetPicker({r,autoAim,hasTargets,targets,ask}:Props){
 const me=r.players.find(p=>p.id===r.me)
 const card=r.mine&&cardFor(r.mine.card)
 const dead=!me||me.hp<=0
 const shots=card?.id==='duck'?gunsAimedAt(r.publicMoves??{},r.me):0
 const remaining=targets.filter(id=>!id).length
 const confirmed=r.ready.includes(r.me)
 const untimed=!dead&&!me.bot&&r.targetSeconds===0
 const Icon=dead?Eye:hasTargets&&remaining?Crosshair:CheckCircle2
 const waiting=r.players.filter(p=>p.hp>0&&!p.bot&&!r.ready.includes(p.id))
 const instruction=confirmed&&!dead&&untimed?(waiting.length?'等待'+(waiting.length===1?waiting[0].name:waiting.length+' 人')+'确认':'已确认')+(hasTargets?' · 改选将撤回确认':'')
   :dead?'出局观战 · 仍可聊天和发表情'
   :!hasTargets?shots>=2?shots+' 枪集火 · 趴下危险！':shots===1?'一枪指向你，可躲开':card?.aim==='all'?'全体生效，自动瞄准':'无需选人'
   :remaining?card?.aim==='dead'?'将图标拖到出局玩家头像，或点图标再点头像':'拖到头像，或点图标再点头像'
   :'已选好，仍可拖动或点击改选'
 return <div className={'tp-box'+(hasTargets?' tp-action':' tp-wait')+(untimed?' tp-unlimited':'')}>
   <span role="status" className={'tp-hint'+(shots>=2?' duck-danger':'')}>
    <Icon/><span>{instruction}{remaining>0&&targets.length>1?' · 还剩 '+remaining+' 个':''}</span>
   </span>
   {hasTargets&&<button type="button" className="auto-aim" title={remaining?'只补齐未选择的目标，已选的保持不变':'按当前明牌重新选人，之后仍可拖动'} onClick={autoAim}><Sparkles/>自动选人</button>}
   {untimed&&<button type="button" className="aim-confirm" aria-pressed={confirmed} disabled={!confirmed&&hasTargets&&remaining>0}
     onClick={()=>ask({op:'target',round:r.round,targets,confirm:!confirmed})}>
     {confirmed?'取消确认':hasTargets?'确认目标':'确认结算'}
   </button>}
 </div>
}
