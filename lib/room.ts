import { activeSkill, skillProblem, creditKill, applyReward, finishRound, botMove, recommendTargets, cardsFor, modes, slots, characterNames, invalid, player, resolve } from "./engine";
import {emoteKinds,cues} from "./social";
import type { Contest, DroneShot, Move, Player, Mode, PendingReward } from "./engine";

export type Score = {points: number; wins: number; draws: number; hp: number; last: number};
export type Emote = {id: string; player: string; kind: string; at: number; clip?: string};
export type EggThrow = {id:string; player:string; target:string; at:number};
export type Chat = {id:string; player:string; text:string; at:number};
export type Hand = 'rock' | 'paper' | 'scissors';
type Show = {hands:Record<string,Hand>; survivors:string[]; winner?:string};
type Duel = Contest & {id:string; attempt:number; show?:Show};
export type View = {
  code: string;
  me: string;
  host: string;
  players: Player[];
  mode: Mode;
  chats: Chat[];
  skill?: string;
  draft?: Move;
  publicMoves?: Record<string,Move>;
  reward?: PendingReward & {id:string};
  phase: "reward" | "lobby" | "pick" | "target" | "reveal" | "rps" | "over";
  rps?: Duel & {ready:string[]; mine:Hand|null};
  round: number;
  until: number;
  seconds: number;
  targetSeconds: number;
  games: number;
  game: number;
  scores: Record<string, Score>;
  results: {game: number; winners: string[]; winnerNames?: string[]; rounds: number}[];
  nextHeroes?: Record<string,number>;
  mvps: string[];
  emotes: Emote[];
  sounds?: Emote[];
  eggs?: EggThrow[];
  ready: string[];
  mine: Move | null;
  history: {round: number; moves: Record<string, Move>; logs: string[]; kills?:Record<string,number>; contests?:Contest[]; droneShots?:DroneShot[]}[];
  winners: string[] | null;
  practice: boolean;
  version: number;
};
export type RoomAction = {
  mode?:Mode;
  seq?:number;
  targets?:string[];
  confirm?:boolean;
  text?:string;
  rewardId?:string;
  choice?:'pay'|'keep';
  skill?:string;
  op: "hero" | "skill" | "configure" | "draft" | "reward" | "chat" | "create" | "join" | "poll" | "start" | "play" | "leave" | "addbot" | "remove" | "lobby" | "next" | "emote" | "rps" | "target";
  code?: string;
  token?: string;
  name?: string;
  avatar?: number;
  practice?: boolean;
  round?: number;
  move?: Move;
  target?: string;
  seconds?: number;
  targetSeconds?: number;
  duelId?: string;
  hand?: Hand;
  games?: number;
  game?: number;
  kind?: string;
  clip?: string;
  heard?: string;
  version?: number;
};

type Room = Omit<View, "me" | "ready" | "mine" | "rps" | "draft" | "publicMoves" | "skill"> & {
  recording?: {id:string; version:number};
  skills:Record<string,string>;
  drafts:Record<string,Move>;
  seqs:Record<string,number>;
  pending:PendingReward[];
  duel?: Duel & {choices:Record<string,Hand>};
  queue?: Contest[];
  notes?:string[];
  reconsiderAt?:number;
  confirmed?:string[];
  keys: Record<string, string>;
  seen: Record<string, number>;
  moves: Record<string, Move>;
  departed: string[];
  customNames: string[];
};
type Reply = {now: number; room?: View; token?: string; unchanged?: true};
export class RoomError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

const MAX_SEATS = 6;
const TTL = 8 * 60 * 60 * 1000;
const FLIP = 3300;
const DISCONNECTED = 35000;
function validTimer(seconds:number) {
  return seconds===0 || (Number.isInteger(seconds) && seconds>=5 && seconds<=60);
}

// Zero is a sentinel for an open-ended decision, never a wall-clock timestamp.
function deadline(now:number, seconds:number) {
  return seconds===0 ? 0 : now+seconds*1000;
}

function pendingChoice(room:Room, now:number, humans:Player[], choices:Record<string,unknown>) {
  if (!humans.length) return now < room.until;
  return (!room.until || now < room.until) && humans.some(p=>!choices[p.id]);
}

const GAMES = [1, 3, 5, 7, 9];
const EMOTE_LIFETIME = 6000;
const EGG_LIFETIME = 4000;
const MAX_EGGS = 32;
const SOUND_LIFETIME = 8000;
export const MAX_CLIP_LENGTH = 4 * Math.ceil(4 * 16000 * 2 / 3);

function validateClip(action:RoomAction) {
  if (action.clip===undefined) return;
  if (action.op!=="emote" || typeof action.kind!=="string" || !Object.hasOwn(cues,action.kind)) {
    throw new RoomError("请先选择原声音效");
  }
  const clip=action.clip;
  // Only canonical Base64 of whole mono Int16 frames at 16 kHz. No source URLs or files.
  if (typeof clip==="string" && clip.length>0 && clip.length<=MAX_CLIP_LENGTH && clip.length%4===0) {
    try {
      const frames=atob(clip);
      if (frames.length<=128000 && frames.length%2===0 && btoa(frames)===clip) return;
    } catch { /* Malformed base64. */ }
  }
  throw new RoomError("原声格式错误，最长 4 秒");
}

const OPERATIONS = ["hero", "skill", "configure", "draft", "chat", "reward", "create", "join", "poll", "start", "play", "leave", "addbot", "remove", "lobby", "next", "emote", "target", "rps"];

function randomIndex(length: number) {
  return Math.floor(crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32 * length);
}

async function digest(token: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, "0")).join("");
}

function emptyScore(): Score {
  return {points: 0, wins: 0, draws: 0, hp: 0, last: 0};
}

function standings(a: Score, b: Score) {
  return b.points - a.points || b.wins - a.wins || b.hp - a.hp;
}

function winnerNames(room:Room, winners:string[]) {
  return winners.map(id=>room.players.find(p=>p.id===id)!.name);
}

// Scores and the final reveal are written by the same compare-and-swap.
function scoreGame(room: Room) {
  const winners = room.winners;
  if (winners === null || room.results.length >= room.game) return;
  room.results.push({game: room.game, winners, rounds: room.round,
    ...(room.mode==="hero" ? {winnerNames:winnerNames(room,winners)} : {})});
  for (const p of room.players) {
    const score = room.scores[p.id];
    if (winners.includes(p.id)) {
      score.wins++;
      score.hp += p.hp;
      score.last = 3;
    } else if (!winners.length) {
      score.draws++;
      score.last = 1;
    } else {
      score.last = 0;
    }
    score.points += score.last;
  }
  if (room.game === room.games) {
    const best = Object.values(room.scores).sort(standings)[0];
    room.mvps = room.players.filter(p => standings(room.scores[p.id], best) === 0).map(p => p.id);
  }
}

function resetSeries(room: Room) {
  room.game = 0;
  room.results = [];
  room.mvps = [];
  room.scores = Object.fromEntries(room.players.map(p => [p.id, emptyScore()]));
}

// Existing tables can finish a match started before multi-game support shipped.
function upgrade(room: Room) {
  const old = !room.skills || room.targetSeconds == null || !room.mode || !room.drafts;
  room.mode ??= "classic";
  room.skills ??= {};
  room.drafts ??= {};
  room.seqs ??= {};
  room.pending ??= [];
  room.chats ??= [];
  room.customNames ??= room.players.filter(p=>p.name!==characterNames[p.avatar]).map(p=>p.id);
  for (const p of room.players) p.mode ??= room.mode;
  room.targetSeconds ??= 5;
  if (room.games != null) return old;
  room.games = 1;
  room.emotes = [];
  resetSeries(room);
  if (room.phase !== "lobby") {
    room.game = 1;
    scoreGame(room);
  }
  return true;
}

function emote(room: Room, id: string, kind: string | undefined, now: number) {
  if (!kind || !emoteKinds.includes(kind)) throw new RoomError("请选择已有表情或短句");
  // A seat has one live bubble. Replacing it also retriggers identical stickers.
  room.emotes = room.emotes.filter(e => e.player !== id);
  const event={id: crypto.randomUUID(), player: id, kind, at: now};
  room.emotes.push(event);
  // A follow-up sticker or chat may replace the bubble before the next poll.
  if (Object.hasOwn(cues,kind)) {
    // The soundboard interrupts the previous recording immediately.
    room.sounds=[...(room.sounds??[]).filter(e=>e.id!==room.recording?.id).slice(-11),event];
    delete room.recording;
  }
  return event;
}

function throwEgg(room:Room, id:string, target:string | undefined, now:number) {
  if (room.phase === "lobby") throw new RoomError("请在开局后扔鸡蛋", 409);
  const sender = room.players.find(p => p.id === id)!;
  const opponent = room.players.find(p => p.id === target);
  if (!opponent || opponent.team === sender.team) throw new RoomError("请选择一位对手扔鸡蛋");
  // Independent of the last speech bubble and of each hand's combat targets.
  const eggs = room.eggs ??= [];
  eggs.push({id:crypto.randomUUID(), player:id, target:opponent.id, at:now});
  if (eggs.length > MAX_EGGS) eggs.shift();
}

function chat(room:Room,id:string,value:unknown,now:number) {
  const text=typeof value === "string" ? value.replace(/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/gu," ").trim() : "";
  if (!text.replace(/\p{Cf}/gu,"").trim() || Array.from(text).length>60) throw new RoomError("消息需为 1 至 60 个字");
  room.emotes = room.emotes.filter(e => e.player !== id);
  room.chats.push({id:crypto.randomUUID(),player:id,text,at:now});
  if (room.chats.length>30) room.chats.shift();
}

function validMode(mode:unknown):Mode {
  if (typeof mode!=="string" || !Object.hasOwn(modes,mode)) throw new RoomError("请选择已有的游戏模式");
  return mode as Mode;
}

function seat(room: Room, input: RoomAction, bot = false) {
  if (room.players.length >= MAX_SEATS) throw new RoomError("人已满，换一桌试试", 409);
  const available = characterNames.map((_, i) => i).filter(n => room.players.every(p => p.avatar !== n));
  const avatar = available.includes(input.avatar ?? -1) ? input.avatar! : available[randomIndex(available.length)];
  const raw = typeof input.name === "string" ? input.name.normalize("NFKC")
    .replace(/[\p{Cc}\p{Cf}\p{Cs}]/gu, "").trim().replace(/\s+/gu, " ") : "";
  const defaultName = !raw || raw === characterNames[input.avatar ?? -1];
  const base = Array.from(defaultName ? characterNames[avatar] : raw).slice(0, 8);
  let name = base.join("");
  for (let i = 2; room.players.some(p => p.name === name); i++) {
    name = base.slice(0, 7).join("") + i;
  }
  const p = player(crypto.randomUUID(), name, avatar, bot, room.mode);
  if (!defaultName) room.customNames.push(p.id);
  room.players.push(p);
  room.scores[p.id] = emptyScore();
  return p.id;
}

// Construct the displayed hand on the server. Other seats must never receive the
// real card, number of targets or drone flag during a bluff.
function displayedMoves(room:Room,me:string) {
  const actor=room.players.find(p=>activeSkill(p)==='诈骗' && room.skills[p.id]);
  if (!actor || actor.id===me) return room.moves;
  const mask:Move={card:room.skills[actor.id]};
  const real=room.moves[actor.id];
  const n=slots(mask.card).length;
  if (n) {
    const dead=cardsFor(room.mode).find(c=>c.id===mask.card)!.aim==='dead';
    const valid=room.players.filter(t=>dead?t.hp<=0:t.team!==actor.team && t.hp>0);
    const ids=real.targets??(real.target?[real.target]:[]);
    const aims=Array.from({length:n},(_,i)=>{
      const id=ids[i]||ids[0];
      return valid.find(t=>t.id===id)?.id ?? valid[0]?.id ?? '';
    });
    setAims(mask,aims);
  }
  return {...room.moves,[actor.id]:mask};
}

// Only the owner sees their skill assignment until the reveal.

function view(room: Room, me: string): View {
  const {code, host, phase, players, round, until, seconds, history, winners, practice, version} = room;
  const {games, game, scores, results, mvps, emotes} = room;
  const d = room.duel;
  const rps = d ? {id:d.id,victim:d.victim,attempt:d.attempt,contenders:d.contenders,
    show:d.show,ready:Object.keys(d.choices),mine:d.choices[me]??null} : undefined;
  const ready = phase === 'target' ? room.confirmed??[] : Object.keys(room.moves);
  return {code, me, host, phase, rps, targetSeconds:room.targetSeconds, players, round, until, seconds, history, winners, practice, version,
    games, game, scores, results, nextHeroes:room.nextHeroes, mvps, emotes, sounds:room.sounds, eggs:room.eggs, ready, mode:room.mode, chats:room.chats, reward:room.reward,
    draft:phase==="pick" && !room.moves[me] ? room.drafts[me] : undefined,
    skill:room.skills[me],
    publicMoves:phase==="target" ? displayedMoves(room,me) : undefined, mine: room.moves[me] ?? null};
}

function removePlayer(room: Room, id: string) {
  room.players = room.players.filter(p => p.id !== id);
  delete room.keys[id];
  delete room.seen[id];
  delete room.scores[id];
  room.customNames=room.customNames.filter(seat=>seat!==id);
  room.emotes = room.emotes.filter(e => e.player !== id);
  room.chats = room.chats.filter(e => e.player !== id);
  room.sounds = room.sounds?.filter(e => e.player !== id);
  room.eggs = room.eggs?.filter(e => e.player !== id && e.target !== id);
}

function maintain(room: Room, now: number) {
  let changed = false;
  // A room opened before the rule update may still hold a now-banned opening move.
  if (room.phase === "pick" && room.round === 1) {
    for (const [id, move] of Object.entries(room.moves)) {
      if (invalid(room.players, id, room.round, move, !move.target)) {
        delete room.moves[id];
        changed = true;
      }
    }
  }
  if (room.phase === "lobby") {
    for (const id of Object.keys(room.keys)) {
      if (now - room.seen[id] > 90000) {
        removePlayer(room, id);
        changed = true;
      }
    }
  }
  if (!room.keys[room.host] || now - room.seen[room.host] > DISCONNECTED) {
    const ids = room.players.filter(p => room.keys[p.id]).map(p => p.id);
    const next = ids.find(id => now - room.seen[id] <= DISCONNECTED) ?? ids[0] ?? "";
    if (room.host !== next) {
      room.host = next;
      changed = true;
    }
  }
  return changed;
}

function online(room: Room, p: Player, now: number) {
  return !p.bot && now - room.seen[p.id] <= DISCONNECTED;
}

function pick(room: Room, now: number) {
  delete room.reconsiderAt;
  delete room.confirmed;
  room.phase = "pick";
  room.round++;
  room.skills={};
  room.drafts={};
  room.seqs={};
  room.moves = {};
  // An eliminated human can watch or be resurrected. Don't wait a full timer for bots.
  const human = room.players.some(p => p.hp > 0 && online(room, p, now));
  room.until = human ? deadline(now,room.seconds) : now+1200;
}

function configure(room:Room,input:RoomAction) {
    if (input.mode != null) room.mode = validMode(input.mode);
    if (input.seconds != null && !validTimer(input.seconds)) throw new RoomError("请选择有效的选卡时间");
    if (input.targetSeconds != null && !validTimer(input.targetSeconds)) throw new RoomError("请选择有效的选目标时间");
    if (input.targetSeconds != null) room.targetSeconds=input.targetSeconds;
    if (input.games != null && !GAMES.includes(input.games)) throw new RoomError("请选择有效的总局数");
    if (input.seconds != null) room.seconds = input.seconds;
    if (input.games != null) room.games = input.games;
}

function reset(room: Room, input: RoomAction, now: number) {
  if (room.phase !== "lobby" && room.phase !== "over") throw new RoomError("这一局还没结束", 409);
  if (input.op === "next") {
    if (room.phase !== "over" || room.game >= room.games || (input.game != null && room.game !== input.game)) {
      throw new RoomError("当前无法进入下一局", 409);
    }
    // Older tables have only seat IDs. Snapshot their names before the first swap.
    if (room.mode==="hero" && room.nextHeroes) {
      for (const result of room.results) result.winnerNames ??= winnerNames(room,result.winners);
    }
    room.game++;
    for (const score of Object.values(room.scores)) score.last = 0;
  } else {
    if (input.op === "start" && room.phase === "over" && room.game < room.games) {
      throw new RoomError("本场尚未结束，请进入下一局或回到房间", 409);
    }
    configure(room,input);
    for (const id of room.departed) removePlayer(room, id);
    room.departed = [];
    resetSeries(room);
    if (input.op !== "lobby") room.game = 1;
  }
  room.phase = "lobby";
  resetPlayers(room,room.nextHeroes);
  delete room.nextHeroes;
  room.round = 0;
  room.history = [];
  room.eggs = [];
  room.queue = [];
  room.skills = {};
  room.drafts = {};
  room.seqs = {};
  room.pending = [];
  delete room.reward;
  room.notes = [];
  delete room.duel;
  room.winners = null;
  room.moves = {};
  room.until = 0;
  if (input.op !== "lobby") {
    if (room.players.length < 2) throw new RoomError("再邀一位朋友或添加电脑玩家");
    pick(room, now);
  }
}

function timeOutMove(room: Room, p: Player): Move {
  if (!p.shocked) return {card: "duck"};
  const targets = room.players.filter(o => o.hp > 0 && o.team !== p.team);
  return {card: "blunt", target: targets[randomIndex(targets.length)].id};
}

const HANDS: Hand[] = ["rock","paper","scissors"];
const NAMES = {rock:"石头", paper:"布", scissors:"剪刀"};
const BEATS: Record<Hand,Hand> = {rock:"scissors", scissors:"paper", paper:"rock"};

function nextTurn(room:Room, now:number) {
  if (room.winners === null) pick(room,now);
  else {
    room.phase = "over";
    room.until = 0;
  }
}

function decisionDeadline(room:Room,now:number,human:boolean) {
  if (!human) return now+1000;
  return room.seconds===0 && room.targetSeconds===0 ? 0 : now+5000;
}

function beginDuel(room:Room, contest:Contest, now:number, attempt=1) {
  const {victim,contenders} = contest;
  room.phase = "rps";
  room.duel = {id:crypto.randomUUID(), victim, contenders, attempt, choices:{}};
  const human = room.players.some(p=>contenders.includes(p.id)&&online(room,p,now));
  room.until = decisionDeadline(room,now,human);
}

export function revealHands(contenders:string[],hands:Record<string,Hand>):Show {
  const kinds = new Set(Object.values(hands));
  const survivors = kinds.size === 2 ? contenders.filter(id=>kinds.has(BEATS[hands[id]])) : contenders;
  const winner = survivors.length === 1 ? survivors[0] : undefined;
  return winner ? {hands,survivors,winner} : {hands,survivors};
}

function advanceDuel(room:Room,now:number) {
  const duel = room.duel!;
  const {contenders, choices, show, victim} = duel;
  const history = room.history[0];
  if (show) {
    if (now < room.until) return false;
    if (!show.winner) {
      beginDuel(room,{victim,contenders:show.survivors},now,duel.attempt+1);
    } else {
      delete room.duel;
      const next = room.queue?.shift();
      if (next) beginDuel(room,next,now);
      else nextReward(room,now);
    }
    return true;
  }
  const competitors = room.players.filter(p=>contenders.includes(p.id));
  const humans = competitors.filter(p=>online(room,p,now));
  if (pendingChoice(room,now,humans,choices)) return false;
  // Do not send any hidden choice until everyone is locked or out of time.
  const hands = {...choices};
  const summary = competitors.map(p=>{
    const auto = !hands[p.id];
    if (auto) hands[p.id]=HANDS[randomIndex(3)];
    return p.name + '出' + NAMES[hands[p.id]] + (auto ? '（自动）' : '');
  });
  duel.show = revealHands(contenders,hands);
  const {winner,survivors}=duel.show;
  room.until = now+2000;
  const target = room.players.find(p=>p.id===victim)!;
  const log = '争夺 ' + target.name + ' 的击杀奖励 · 猜拳第 ' + duel.attempt + ' 轮，' + summary.join('、');
  if (winner) {
    const p = room.players.find(p=>p.id===winner)!;
    history.logs.push(log+'，'+p.name+' 获胜');
    creditKill(p,target,history.moves[winner],history.kills??={},history.logs,room.pending);
    if (!room.queue?.length && !room.pending.length) {
      room.winners = finishRound(room.players,history.logs);
      scoreGame(room);
    }
  } else {
    // Bound the amount of log data an indefinitely repeated draw can accumulate.
    if (duel.attempt <= 8) history.logs.push(log + (survivors.length===contenders.length?'，平局重猜':'，胜者继续猜拳'));
  }
  return true;
}

// Winner checks are deferred until all shared kills and outstanding debt choices settle.
function nextReward(room:Room,now:number) {
  const logs=room.history[0].logs;
  while (room.pending.length) {
    const item=room.pending.shift()!;
    const owner=room.players.find(p=>p.id===item.player)!;
    if (owner.debt<=0) {
      owner.energy+=1;
      logs.push(owner.name+' 已还清债务，击杀奖励 +1 点');
      continue;
    }
    room.phase='reward';
    room.reward={...item,id:crypto.randomUUID()};
    room.until=decisionDeadline(room,now,online(room,owner,now));
    return;
  }
  if (room.phase==='reward') {
    room.winners=finishRound(room.players,logs);
    scoreGame(room);
  }
  nextTurn(room,now);
}

function award(room:Room,now:number,choice:'pay'|'keep',automatic=false) {
  const owner=room.players.find(p=>p.id===room.reward!.player)!;
  room.history[0].logs.push(applyReward(owner,choice)+(automatic?'（自动）':''));
  delete room.reward;
  nextReward(room,now);
}

function setAims(m:Move,aims:string[]) {
  if (aims.length>1) m.targets=aims;
  else delete m.targets;
  if (aims[0]) m.target=aims[0];
  else delete m.target;
}

// Bots only see what this particular seat sees (including a displayed bluff).
// Read a single snapshot, then publish all revisions at once.
function planReview(room:Room,now:number,delay=650) {
  if(room.phase!=='target'||room.reconsiderAt||(room.until && room.until-now<delay+650))return;
  if(room.players.some(p=>p.bot&&p.hp>0&&slots(room.moves[p.id]?.card).length))
    room.reconsiderAt=now+delay;
}

function reviewAims(room:Room,now:number){
  if(!room.reconsiderAt||now<room.reconsiderAt||(room.until && room.until-now<650))return false;
  delete room.reconsiderAt;
  const updates:{m:Move;next:string[]}[]=[];
  for(const p of room.players){
    const m=room.moves[p.id];
    if(!p.bot||!m||!slots(m.card).length)continue;
    const next=recommendTargets(room.players,p.id,room.round,displayedMoves(room,p.id));
    if(next.some((id,i)=>id!==(m.targets?.[i]??m.target)))updates.push({m,next});
  }
  for(const {m,next} of updates)setAims(m,next);
  if(updates.length)planReview(room,now,1050);
  return true;
}

function fillAims(room:Room) {
  const updates:{m:Move;next:string[]}[]=[];
  for (const p of room.players) {
    const m=room.moves[p.id];
    if (!m) continue;
    const vector=m.targets ?? slots(m.card).map(()=>m.target??'');
    if (!vector.includes('')) continue;
    const next=recommendTargets(room.players,p.id,room.round,displayedMoves(room,p.id),vector);
    const names=next.flatMap((id,i)=>vector[i]?[]:[room.players.find(t=>t.id===id)!.name]);
    updates.push({m,next});
    (room.notes??=[]).push(p.name+' 未选目标，自动指定 '+names.join('、'));
  }
  for(const {m,next} of updates)setAims(m,next);
}

function reveal(room: Room, now: number) {
  const result = resolve(room.players,room.round,room.moves,room.skills);
  room.skills={};
  room.players = result.players;
  room.history.unshift({round:room.round,moves:room.moves,
    logs:[...result.logs,...(room.notes||[])],kills:result.kills,contests:result.contests,droneShots:result.droneShots});
  room.history.length = Math.min(20,room.history.length);
  room.queue = [...result.contests];
  room.pending = [...result.pending];
  room.winners = result.winners;
  scoreGame(room);
  room.phase = "reveal";
  room.until = now + FLIP;
  room.moves = {};
  room.notes = [];
}

// Timed aims stay editable until the deadline. Untimed ones wait for all online seats.
function advance(room: Room, now: number) {
  if (room.phase === "reward") {
    if (now<room.until || (!room.until && room.players.some(p=>p.id===room.reward?.player && online(room,p,now)))) return false;
    award(room,now,'pay',true);
    return true;
  }
  if (room.phase === "rps") return advanceDuel(room,now);
  if (room.phase === "reveal" && now >= room.until) {
    const contest = room.queue?.shift();
    if (contest) beginDuel(room,contest,now);
    else nextReward(room,now);
    return true;
  }
  if (room.phase === "target") {
    const waiting = room.until ? now < room.until :
      room.players.some(p=>p.hp>0 && online(room,p,now) && !room.confirmed?.includes(p.id));
    if (waiting) return reviewAims(room,now);
    delete room.confirmed;
    delete room.reconsiderAt;
    fillAims(room);
    reveal(room,now);
    return true;
  }
  if (room.phase !== "pick") return false;
  const live = room.players.filter(p=>p.hp>0);
  const humans = live.filter(p=>online(room,p,now));
  if (pendingChoice(room,now,humans,room.moves)) return false;
  room.notes=[];
  for (const p of live) {
    if (!room.moves[p.id]) {
      const draft=room.drafts[p.id];
      if (draft && !invalid(room.players,p.id,room.round,draft,true)) {
        room.moves[p.id]=draft;
      } else if (!online(room,p,now)) {
        room.moves[p.id]=botMove(room.players,p.id,room.round);
        if (!p.bot) room.notes.push(p.name+" 离线，电脑代为出牌");
      } else {
        room.moves[p.id]=timeOutMove(room,p);
        room.notes.push(p.name+" 选卡超时，自动"+(p.shocked?"出钝刀":"趴下"));
      }
    }
  }
  room.drafts={};
  const skillSeqs=Object.fromEntries(Object.entries(room.seqs).filter(([key])=>key.startsWith('skill:')));
  room.seqs=skillSeqs;
  for (const p of live) {
    const type=activeSkill(p),real=room.moves[p.id].card;
    if (!type || p.talentUsed) continue;
    // A player may have changed their real card since preselecting a decoy.
    if (room.skills[p.id] && skillProblem(room.players,p,room.round,room.skills[p.id],real)) delete room.skills[p.id];
    if (!p.bot || room.skills[p.id] || room.round<2) continue;
    if (type==='缴械') {
      const rich=live.filter(t=>t.team!==p.team && t.energy>=0.5).sort((a,b)=>b.energy-a.energy)[0];
      if (rich) room.skills[p.id]=rich.id;
    } else {
      const fake=['charge','reflect','gun','duck','blunt'].find(c=>!skillProblem(room.players,p,room.round,c,real));
      if (fake) room.skills[p.id]=fake;
    }
  }
  if (live.some(p=>slots(room.moves[p.id].card).length || (activeSkill(p) && !p.talentUsed && (online(room,p,now)||room.skills[p.id])))) {
    for (const m of Object.values(room.moves)) {
      if (!m.targets && slots(m.card).length>1) setAims(m,slots(m.card).map(()=>m.target??''));
    }
    room.phase = "target";
    room.until = deadline(now,room.targetSeconds);
    planReview(room,now,800);
  } else reveal(room,now);
  return true;
}

function selectMove(room:Room,id:string,input:RoomAction) {
  const raw=input.move;
  if (!raw || !cardsFor(room.mode).some(c=>c.id===raw.card)) throw new RoomError("请选择手势");
  if (raw.target!=null || raw.targets!=null || input.target!=null || input.targets!=null) throw new RoomError("先锁定卡牌，下一阶段再选目标");
  const move:Move=raw.drone===true?{card:raw.card,drone:true}:{card:raw.card};
  const reason=invalid(room.players,id,room.round,move,true);
  if (reason) throw new RoomError(reason);
  if (room.moves[id]) {
    if (input.op==="draft") return;
    if (room.moves[id].card!==move.card || room.moves[id].drone!==move.drone) throw new RoomError("已经锁定卡牌",409);
    return;
  }
  if (input.op==="draft") room.drafts[id]=move;
  else {room.moves[id]=move; delete room.drafts[id];}
}

function selectSkill(room:Room,id:string,input:RoomAction) {
  const p=room.players.find(t=>t.id===id)!;
  const key='skill:'+id;
  const value=input.skill;
  if (typeof value!=="string" || input.move!=null || input.targets!=null || input.target!=null) throw new RoomError("请选择技能目标或假牌");
  if (input.seq!=null) {
    if (!Number.isSafeInteger(input.seq) || input.seq<0) throw new RoomError("操作序号错误");
    if (input.seq<=(room.seqs[key]??-1)) return;
    room.seqs[key]=input.seq;
  }
  const reason=skillProblem(room.players,p,room.round,value,room.moves[id]?.card??room.drafts[id]?.card);
  if (reason) throw new RoomError(reason);
  if (room.phase==='target' && activeSkill(p)==='诈骗' && room.skills[id] && room.skills[id]!==value) {
    throw new RoomError("本次诈骗已经生效，不能更改假牌",409);
  }
  if (room.confirmed && value!==(room.skills[id]??'')) room.confirmed=room.confirmed.filter(x=>x!==id);
  if (!value) delete room.skills[id];
  else room.skills[id]=value;
}

function selectTargets(room:Room,id:string,input:RoomAction) {
  const move=room.moves[id];
  if (!move) throw new RoomError("当前无法选择目标",409);
  const n=slots(move.card).length;
  if (input.confirm!=null && typeof input.confirm!=="boolean") throw new RoomError("确认状态有误");
  if (input.confirm && room.until) throw new RoomError("限时模式将在倒计时结束后结算",409);
  if (!n && (room.until || input.confirm==null || !Array.isArray(input.targets))) throw new RoomError("当前无需选择目标",409);
  if (input.move!=null || (input.target!=null && input.targets!=null)) throw new RoomError("只需指定目标");
  const aims=input.targets ?? (input.target?Array<string>(n).fill(input.target):[]);
  if (!Array.isArray(aims) || aims.length!==n) throw new RoomError("目标数量有误");
  if (input.confirm && aims.includes("")) throw new RoomError("请先选齐所有目标");
  for (const target of aims) {
    if (target==='') continue;
    if (typeof target!=="string") throw new RoomError("无效的目标");
    const reason=invalid(room.players,id,room.round,{card:move.card,target});
    if (reason) throw new RoomError(reason);
  }
  setAims(move,aims);
  if (!room.until) {
    room.confirmed=(room.confirmed??[]).filter(x=>x!==id);
    if (input.confirm) room.confirmed.push(id);
  }
}

function chooseHero(room:Room,id:string,avatar?:number,game?:number) {
  if (room.mode!=="hero" || (room.phase!=="lobby" && room.phase!=="over")) {
    throw new RoomError("请在英雄版等待室或本局结算时选择英雄",409);
  }
  if ((room.phase==="over" || game!=null) && game!==room.game) throw new RoomError("换角阶段已结束",409);
  if (avatar==null || !Number.isInteger(avatar) || avatar<0 || avatar>=characterNames.length) throw new RoomError("请选择已有英雄");
  // Reserve against the next lineup, leaving the finished game intact for all viewers.
  const next={...room.nextHeroes};
  const selected=(p:Player)=>next[p.id]??p.avatar;
  const previous=selected(room.players.find(p=>p.id===id)!);
  if (previous===avatar) return;
  const occupied=room.players.find(p=>selected(p)===avatar);
  if (occupied && !occupied.bot) throw new RoomError("已被其他玩家选走，请换一位英雄",409);
  next[id]=avatar;
  if (occupied) next[occupied.id]=previous;
  if (room.phase==="over") room.nextHeroes=next;
  else resetPlayers(room,next);
}

function resetPlayers(room:Room,heroes:Record<string,number>={}) {
  const avatar=(p:Player)=>heroes[p.id]??p.avatar;
  // A custom nickname can match the next hero, or force a suffix on a default name.
  const renamed=room.players.filter(p=>p.avatar!==avatar(p) && !room.customNames.includes(p.id));
  const taken=new Set(room.players.filter(p=>!renamed.includes(p)).map(p=>p.name));
  for (const p of renamed) {
    const base=characterNames[avatar(p)];
    let name=base;
    for (let suffix=2;taken.has(name);suffix++) name=base+suffix;
    p.name=name;
    taken.add(name);
  }
  room.players=room.players.map(p=>player(p.id,p.name,avatar(p),p.bot,room.mode));
}

function hostAction(room: Room, id: string, input: RoomAction, now: number) {
  if (room.host !== id) throw new RoomError("仅房主可操作", 403);
  if (input.op === "start" || input.op === "lobby" || input.op === "next") {
    reset(room, input, now);
    return;
  }
  if (room.phase !== "lobby") throw new RoomError("请先返回等待室", 409);
  if (input.op === "configure") {
    if (input.seq!=null && (!Number.isSafeInteger(input.seq) || input.seq<0)) throw new RoomError("操作序号错误");
    if (input.seq!=null && input.seq<=(room.seqs[id]??-1)) return;
    configure(room,input);
    if (input.seq!=null) room.seqs[id]=input.seq;
    resetPlayers(room);
  }
  else if (input.op === "addbot") seat(room, {op: "addbot"}, true);
  else if (input.op === "remove") {
    if (input.target === id || !room.players.some(p => p.id === input.target)) throw new RoomError("请选择其他玩家");
    removePlayer(room, input.target!);
  }
}

// Delete a clip only after its parent snapshot stops referring to it. A failed
// compare-and-swap must leave a concurrent player's recording untouched.
async function saveWithoutClip(db:D1Database, save:D1PreparedStatement, code:string, prior:Room["recording"]) {
  if (!prior) return save.run();
  const purge=db.prepare(`DELETE FROM rooms WHERE code=? AND version=?
    AND NOT EXISTS (SELECT 1 FROM rooms WHERE code=? AND json_extract(state,'$.recording.id')=?)`)
    .bind('clip:'+code,prior.version,code,prior.id);
  const [result]=await db.batch([save,purge]);
  return result;
}

async function createRoom(db: D1Database, input: RoomAction, now: number): Promise<Reply> {
  if (input.games != null && !GAMES.includes(input.games)) throw new RoomError("请选择有效的总局数");
  if (input.seconds != null && !validTimer(input.seconds)) throw new RoomError("请选择有效的选卡时间");
  if (input.targetSeconds != null && !validTimer(input.targetSeconds)) throw new RoomError("请选择有效的选目标时间");
  // Sweep a bounded number of abandoned rooms using the expiry index on every new table.
  await db.prepare("DELETE FROM rooms WHERE code IN (SELECT code FROM rooms WHERE expires <= ? ORDER BY expires LIMIT 64)")
    .bind(now).run();
  const room: Room = {
    code: "", host: "", players: [], phase: "lobby", round: 0, until: 0, seconds: input.seconds ?? 5, targetSeconds: input.targetSeconds ?? 5,
    history: [], winners: null, practice: input.practice === true, version: 1,
    games: input.games ?? 1, game: 0, scores: {}, results: [], mvps: [], emotes: [],
    keys: {}, seen: {}, moves: {}, departed: [], customNames: [],
    mode:validMode(input.mode??"classic"), skills:{}, drafts:{}, seqs:{}, pending:[], chats:[],
  };
  const me = seat(room, input);
  const token = crypto.randomUUID();
  room.keys[me] = await digest(token);
  room.seen[me] = now;
  room.host = me;
  if (room.practice) {
    for (let i = 0; i < 3; i++) seat(room, {op: "addbot"}, true);
    reset(room, input, now);
  }
  for (let tries = 0; tries < 10; tries++) {
    room.code = String(100000 + randomIndex(900000));
    const result = await db.prepare("INSERT OR IGNORE INTO rooms (code, version, state, expires) VALUES (?, ?, ?, ?)")
      .bind(room.code, room.version, JSON.stringify(room), now + TTL).run();
    if (result.meta.changes) return {now, token, room: view(room, me)};
  }
  throw new RoomError("暂时未分配到口令，请稍后重试", 503);
}

export async function handleRoom(db: D1Database, input: RoomAction, clock = Date.now): Promise<Reply> {
  if (!input || !OPERATIONS.includes(input.op)) throw new RoomError("不支持的操作");
  validateClip(input);
  if (input.op === "create") return createRoom(db, input, clock());
  if (typeof input.code !== "string" || !/^\d{6}$/.test(input.code)) throw new RoomError("请输入六位数字口令");
  const key = typeof input.token === "string" && input.token ? await digest(input.token) : "";
  for (let tries = 0; tries < 12; tries++) {
    const now = clock();
    const row = await db.prepare("SELECT state, version FROM rooms WHERE code = ? AND expires > ?")
      .bind(input.code, now).first<{state: string; version: number}>();
    if (!row) throw new RoomError("房间不存在或已过期", 404);
    const room: Room = JSON.parse(row.state);
    const previous = row.version;
    let token = input.token;
    let me = Object.keys(room.keys).find(id => room.keys[id] === key);
    let changed = upgrade(room);
    room.emotes = room.emotes.filter(e => now - e.at < EMOTE_LIFETIME);
    if (room.eggs?.length) {
      const fresh = room.eggs.filter(e => now - e.at < EGG_LIFETIME);
      if (fresh.length !== room.eggs.length) {
        room.eggs = fresh;
        changed = true;
      }
    }
    const priorClip=room.recording;
    room.sounds = room.sounds?.filter(e => now-e.at<SOUND_LIFETIME);
    const heartbeat = me && now - room.seen[me] >= 8000;
    if (me && heartbeat) room.seen[me] = now;
    changed = maintain(room, now) || changed;
    if (!me && input.op === "join") {
      if (room.practice) throw new RoomError("练习桌仅供单人使用", 403);
      if (room.phase !== "lobby") throw new RoomError("这一桌正在对战，请等房主返回等待室", 409);
      me = seat(room, input);
      token = crypto.randomUUID();
      room.keys[me] = await digest(token);
      room.seen[me] = now;
      changed = true;
    }
    if (!me) throw new RoomError("座位已失效，请重新输入口令加入", 401);
    changed = maintain(room, now) || changed;
    const advanced = advance(room, now);
    changed = advanced || changed;

    if (input.op === "leave") {
      if (room.phase === "lobby") removePlayer(room, me);
      else {
        // A locked gesture, a pending reflection or a resurrection target must not disappear.
        room.players.find(p => p.id === me)!.bot = true;
        room.departed.push(me);
        delete room.keys[me];
        delete room.seen[me];
      }
      maintain(room, now);
      if (!room.host) {
        const remove = db.prepare("DELETE FROM rooms WHERE code = ? AND version = ?").bind(room.code, previous);
        const deleted = await saveWithoutClip(db,remove,room.code,priorClip);
        if (deleted.meta.changes) return {now};
        continue;
      }
      advance(room, now);
      changed = true;
    } else if (input.op==="configure" && room.phase!=="lobby" && room.host===me) {
      // The start action already included the final settings, even if it arrived first.
    } else if (input.op === "reward") {
      if (!advanced) {
        const reward=room.reward;
        if (room.phase!=="reward" || !reward || reward.id!==input.rewardId) throw new RoomError("奖励选择已结束",409);
        if (reward.player!==me) throw new RoomError("请等待获奖玩家选择",403);
        if (input.choice!=="pay" && input.choice!=="keep") throw new RoomError("请选择还清欠债或收下点数");
        award(room,now,input.choice);
        changed=true;
      }
    } else if (input.op === "chat") {
      chat(room,me,input.text,now);
      changed=true;
    } else if (input.op === "emote" && input.kind === "egg") {
      if (input.game != null && input.game !== room.game) throw new RoomError("本局已结束", 409);
      throwEgg(room, me, input.target, now);
      changed = true;
    } else if (input.op === "emote") {
      const event=emote(room, me, input.kind, now);
      // The sender plays locally, so a practice table never needs to store PCM.
      if (input.clip && !room.practice) room.recording={id:event.id,version:previous+1};
      changed = true;
    } else if (input.op === "rps") {
      const d=room.duel;
      if (!advanced) {
        if (room.phase!=="rps" || !d || d.show || d.id!==input.duelId) throw new RoomError("本轮猜拳已结束",409);
        if (!d.contenders.includes(me)) throw new RoomError("你不参与这次猜拳",403);
        if (!input.hand || !HANDS.includes(input.hand)) throw new RoomError("请选择石头、剪刀或布");
        if (d.choices[me] && d.choices[me]!==input.hand) throw new RoomError("已经出拳",409);
        d.choices[me]=input.hand;
        advanceDuel(room,now);
        changed=true;
      }
    } else if (input.op==="hero") {
      chooseHero(room,me,input.avatar,input.game);
      changed=true;
    } else if (input.op==="skill") {
      if (input.game!==room.game || input.round!==room.round) throw new RoomError("这回合已结束",409);
      if (room.phase==="pick" || room.phase==="target") {
        selectSkill(room,me,input);
        planReview(room,now);
        changed=true;
      } else if (!advanced) throw new RoomError("技能只能在选卡或选目标时使用",409);
    } else if (input.op === "play" || input.op === "target" || input.op === "draft") {
      if (input.game != null && input.game !== room.game) throw new RoomError("本局已结束", 409);
      if (input.round === room.round && room.phase === (input.op==="target"?"target":"pick")) {
        // Rapid consecutive clicks can arrive out of order. Ignore older drafts/aims.
        const seq=input.seq;
        if (seq!=null && (!Number.isSafeInteger(seq) || seq<0)) throw new RoomError("操作序号错误");
        if (input.op==="play" || seq==null || seq>(room.seqs[me]??-1)) {
          if (input.op==="target") {selectTargets(room,me,input);planReview(room,now);}
          else selectMove(room,me,input);
          if (seq!=null) room.seqs[me]=seq;
          advance(room, now);
          changed = true;
        }
      } else if (!advanced && input.op!=="draft") {
        throw new RoomError("该阶段已结束", 409);
      }
    } else if (input.op !== "poll" && input.op !== "join") {
      hostAction(room, me, input, now);
      changed = true;
    }
    if (room.recording && !room.sounds?.some(e=>e.id===room.recording?.id)) {
      delete room.recording;
      changed=true;
    }
    if (changed || heartbeat) {
      // All writes must be serialized. Only visible changes require a new client snapshot.
      if (changed) room.version++;
      const save = db.prepare("UPDATE rooms SET version = ?, state = ?, expires = ? WHERE code = ? AND version = ?")
        .bind(previous + 1, JSON.stringify(room), now + TTL, room.code, previous);
      // Keep the payload out of the frequently-read game row. A non-numeric key
      // shares its expiry index but can never be used as a room code. The guard
      // prevents a failed compare-and-swap from replacing a newer recording.
      let result;
      if (input.clip && room.recording) {
        const store = db.prepare(`INSERT OR REPLACE INTO rooms (code,version,state,expires)
          SELECT ?,version,?,? FROM rooms
          WHERE code=? AND version=? AND json_extract(state,'$.recording.id')=?`)
          .bind('clip:'+room.code,input.clip,now+SOUND_LIFETIME,room.code,previous+1,room.recording.id);
        [result]=await db.batch([save,store]);
      } else result=await saveWithoutClip(db,save,room.code,room.recording?undefined:priorClip);
      if (!result.meta.changes) continue;
    }
    if (input.op === "leave") return {now};
    if (input.op === "poll" && !changed && input.version === room.version) return {now, unchanged: true};
    const visible=view(room,me);
    const recording=room.recording;
    if (recording && input.op!=="join" && input.heard!==recording.id) {
      const sound=visible.sounds?.find(e=>e.id===recording.id);
      if (sound && sound.player!==me) {
        const payload=await db.prepare("SELECT state FROM rooms WHERE code=? AND version=? AND expires>?")
          .bind('clip:'+room.code,recording.version,now).first<{state:string}>();
        // A rapid follow-up can win the race between the two reads. Never
        // substitute a different clip or the slot's default sound in that case.
        if (payload) sound.clip=payload.state;
        else visible.sounds=visible.sounds?.filter(e=>e.id!==recording.id);
      }
    }
    return {now, room: visible, ...(input.op === "join" ? {token} : {})};
  }
  throw new RoomError("牌桌正在同步，请重试", 409);
}
