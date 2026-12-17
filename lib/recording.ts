import type {RoomAction, View} from './room'

// Acknowledge only a payload received by this tab. Reconnecting tabs should
// never prevent another participant from hearing a new recording.
export function clipReceipt(view: View | null): Pick<RoomAction, 'heard'> {
  const id=view?.sounds?.find(e=>e.clip)?.id
  return id ? {heard:id} : {}
}

// Carry the received bytes across compact snapshots of the same event. This
// also covers batched React renders between receiving a cue and playing it.
export function retainClip(next: View, previous: View | null) {
  if (previous?.code!==next.code || previous.me!==next.me) return
  const prior=previous.sounds?.find(e=>e.clip)
  if (!prior) return
  const event=next.sounds?.find(e=>e.id===prior.id)
  if (event && !event.clip) event.clip=prior.clip
}
