import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

// Node's native TS loader requires the .ts suffix that Vite normally resolves.
const hooks = registerHooks({
  resolve(specifier, ctx, next) {
    return next(["./engine","./social"].includes(specifier) ? specifier+".ts" : specifier, ctx);
  },
});
const { handleRoom, RoomError } = await import("../lib/room.ts");
hooks.deregister();

function table(t) {
  let now = 123456789;
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  const folder = new URL("../drizzle/", import.meta.url);
  for (const file of readdirSync(folder).filter(f => f.endsWith(".sql")).sort()) {
    sqlite.exec(readFileSync(new URL(file, folder), "utf8"));
  }
  // Run the production SQL against the real migration. Yield between DB calls so
  // Promise.all exercises the same stale-version interleavings as concurrent D1 requests.
  const db = {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      return {bind: (...params) => ({
        async first() {
          await Promise.resolve();
          return statement.get(...params) ?? null;
        },
        async run() {
          await Promise.resolve();
          return {meta: statement.run(...params)};
        },
      })};
    },
  };
  return {
    sqlite,
    send: input => handleRoom(db, input, () => now),
    wait: ms => {now += ms;},
  };
}

const member = ({room, token}) => ({code: room.code, token});
const failure = status => err => err instanceof RoomError && err.status === status;

const recipient = move => move.targets?.[0] ?? move.target;

async function submitTarget(send, wait, seat, round, target) {
  const {room} = await send({...seat,op:'poll'});
  if (room.phase === 'reveal') {
    // A server may auto-select the only legal recipient.
    assert.equal(recipient(room.history[0].moves[room.me]),target);
    return room;
  }
  assert.equal(room.phase,'target');
  const aimed = await send({...seat,op:'target',game:1,round,target});
  assert.equal(aimed.room.phase,'target');
  assert.equal(aimed.room.until,room.until);
  wait(room.until-aimed.now);
  return (await send({...seat,op:'poll'})).room;
}

async function pair(t) {
  const game = table(t);
  const host = await game.send({op: "create", name: "甲", avatar: 0});
  const guest = await game.send({op: "join", code: host.room.code, name: "乙", avatar: 1});
  return {...game, host, guest, a: member(host), b: member(guest)};
}

test("Only a seat token can poll or recover a seat. Expiry is enforced and swept.", async t => {
  const {send, a, b, guest, wait, sqlite} = await pair(t);
  assert.match(a.code, /^[1-9][0-9]{5}$/);
  assert.notEqual(a.token, b.token);
  assert.equal(JSON.stringify(guest.room).includes(a.token), false);
  assert.equal(sqlite.prepare("SELECT state FROM rooms").get().state.includes(a.token), false);
  await assert.rejects(send({op:"poll", code:a.code}), failure(401));
  await assert.rejects(send({op:"poll", code:a.code, token:guest.room.me}), failure(401));
  const recovered = await send({op:"join", ...b});
  assert.equal(recovered.token, b.token);
  assert.equal(recovered.room.me, guest.room.me);
  assert.equal(recovered.room.players.length, 2);
  await assert.rejects(send({op:"start", ...b}), failure(403));
  await assert.rejects(send({op:"start", ...a, seconds:1}), failure(400));
  wait(8 * 60 * 60 * 1000 + 1);
  await assert.rejects(send({op:"poll", ...a}), failure(404));
  await send({op:"create"});
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM rooms").get().n, 1);
});

test("Six concurrent seats keep distinct names and avatars, disallow overflow and respect kicks", async t => {
  const {send} = table(t);
  const host = await send({op:"create", name:"同名", avatar:2});
  const a = member(host);
  const seats = await Promise.all(Array.from({length:5}, () => send({op:"join", code:a.code, name:"同名", avatar:2})));
  const {room} = await send({op:"poll", ...a});
  assert.equal(room.players.length, 6);
  for (const field of ["avatar","name","id"]) assert.equal(new Set(room.players.map(p => p[field])).size, 6);
  await assert.rejects(send({op:"join", code:a.code}), failure(409));
  await assert.rejects(send({op:"remove", ...member(seats[2]), target:host.room.me}), failure(403));
  await send({op:"remove", ...a, target:seats[2].room.me});
  await assert.rejects(send({op:"poll", ...member(seats[2])}), failure(401));
  const withBot = await send({op:"addbot", ...a});
  assert.equal(withBot.room.players.filter(p=>p.bot).length, 1);
});

test("An unattended lobby promotes an active player and releases abandoned seats", async t => {
  const {send,a,b,wait,guest} = await pair(t);
  wait(36000);
  assert.equal((await send({op:"poll", ...b})).room.host, guest.room.me);
  wait(55000);
  assert.equal((await send({op:"poll", ...b})).room.players.length, 1);
  await assert.rejects(send({op:"poll", ...a}), failure(401));
  await send({op:"leave", ...b});
  await assert.rejects(send({op:"poll", ...b}), failure(404));
});

test("Round-one clip and loan attempts never lock a seat, both are valid on round two", async t => {
  const {send, guest, a, b, wait} = await pair(t);
  const clip = {card:"clip"};
  const loan = {card:"loan"};
  const play = (seat, round, move) => send({op:"play", ...seat, round, move});
  await send({op:"start", ...a});
  await assert.rejects(play(a,1,clip), failure(400));
  await assert.rejects(play(b,1,loan), failure(400));
  for (const seat of [a,b]) {
    const {room} = await send({op:"poll", ...seat});
    assert.deepEqual(room.ready, []);
    assert.equal(room.mine, null);
  }
  for (const seat of [a,b]) await play(seat,1,{card:"duck"});
  wait(3300);
  const second = await send({op:"poll", ...a});
  assert.equal(second.room.round, 2);
  assert.deepEqual((await play(a,2,clip)).room.mine,clip);
  await play(b,2,loan);
  const room = await submitTarget(send,wait,a,2,guest.room.me);
  assert.equal(room.phase,"reveal");
  assert.equal(room.players[1].hp,0);
  assert.equal(room.players[1].debt,0);
  assert.equal(room.players[1].energy,2);
  assert.equal(room.players[0].energy,2);
  assert.deepEqual(room.winners,[room.players[0].id]);
});

test("A locked choice stays hidden, even after refresh, until simultaneous resolution", async t => {
  const {send, host, guest, a, b, wait} = await pair(t);
  const started = await send({op:"start", ...a, seconds:10});
  assert.equal(started.room.until - started.now, 10000);
  assert.equal(started.room.round, 1);
  await assert.rejects(send({op:"join", code:a.code}), failure(409));
  const play = (args, card, round=1) => send({op:"play", ...args, round, move:{card}});
  await assert.rejects(play(a, "gun", 1), failure(400));
  await play(a, "charge");
  await assert.rejects(play(a,"duck"), failure(409));
  assert.deepEqual((await send({op:"poll", ...a})).room.mine, {card:"charge"});
  const opponent = await send({op:"poll", ...b});
  assert.equal(opponent.room.mine, null);
  assert.deepEqual(opponent.room.ready, [host.room.me]);
  assert.equal(JSON.stringify(opponent).includes("charge"), false);
  assert.equal(opponent.room.history.length, 0);
  const r1 = await play(b, "charge");
  assert.equal(r1.room.phase, "reveal");
  assert.equal(r1.room.until - r1.now, 3300);
  assert.equal(r1.room.history[0].moves[host.room.me].card, "charge");
  assert.deepEqual(r1.room.players.map(p => p.energy), [1,1]);
  wait(3300);
  const next = await send({op:"poll", ...a});
  assert.equal(next.room.round, 2);
  assert.equal(next.room.phase, "pick");
  await assert.rejects(play(a,"charge",1), failure(409));
  await Promise.all([play(a,"gun",2),play(b,"charge",2)]);
  await submitTarget(send,wait,a,2,guest.room.me);
  const r2 = await send({op:"poll", ...a});
  assert.deepEqual(r2.room.winners, [host.room.me]);
  assert.equal(r2.room.history.length, 2);
  wait(3300);
  assert.equal((await send({op:"poll", ...b})).room.phase, "over");
  const replay = await send({op:"start", ...a});
  assert.equal(replay.room.round, 1);
  assert.deepEqual(replay.room.history, []);
  assert.equal(replay.room.seconds, 10);
  assert.deepEqual(replay.room.players.map(p => p.hp), [1,1]);
});

test("Timeout defaults to duck, or a legal attack when shocked. Only one simultaneous poll settles.", async t => {
  const {send, host, guest, a, b, wait} = await pair(t);
  await send({op:"start", ...a, seconds:10});
  await send({op:"play", ...a, round:1, move:{card:"charge"}});
  wait(10000);
  const results = await Promise.all([a,b,a,b].map(user => send({op:"poll", ...user})));
  for (const r of results) {
    assert.equal(r.room.history.length, 1);
    assert.equal(r.room.history[0].moves[guest.room.me].card, "duck");
    assert.equal(r.room.players[0].energy, 1);
  }
  wait(3300);
  await send({op:"poll", ...a});
  await send({op:"play", ...a, round:2, move:{card:"shock"}});
  await send({op:"play", ...b, round:2, move:{card:"charge"}});
  const result = await submitTarget(send,wait,a,2,guest.room.me);
  assert.equal(result.players[1].shocked, true);
  wait(3300);
  await send({op:"poll", ...b});
  wait(10000);
  let r3 = await send({op:"poll", ...a});
  if (r3.room.phase==="target") {
    wait(r3.room.until-r3.now);
    r3 = await send({op:"poll", ...a});
  }
  assert.equal(r3.room.phase,"reveal");
  const last = r3.room.history[0].moves[guest.room.me];
  assert.equal(last.card,"blunt");
  assert.equal(recipient(last),host.room.me);
});

test("The departing host hands over their seat to a bot, and the room to a human", async t => {
  const {send, a, b, guest} = await pair(t);
  await send({op:"start", ...a});
  await send({op:"leave", ...a});
  const current = await send({op:"poll", ...b});
  assert.equal(current.room.host, guest.room.me);
  assert.equal(current.room.players[0].bot, true);
  await assert.rejects(send({op:"poll", ...a}), failure(401));
  await send({op:"leave", ...b});
  await assert.rejects(send({op:"poll", ...b}), failure(404));
});

test("Practice starts at once and reveals bot-only aims for the full target timer", async t => {
  const {send,wait} = table(t);
  const practice = await send({op:"create", practice:true});
  assert.equal(practice.room.players.filter(p => p.bot).length, 3);
  assert.equal(practice.room.phase, "pick");
  await assert.rejects(send({op:"join", code:practice.room.code}), failure(403));
  // Select a targeted move in the bot policy while the only human charges.
  t.mock.method(Math,"random",()=>.99999);
  const aiming = await send({op:"play", ...member(practice), round:1, move:{card:"charge"}});
  assert.equal(aiming.room.phase,"target");
  assert.equal(aiming.room.until-aiming.now,5000);
  for(const bot of aiming.room.players.filter(p=>p.bot)){
    const aim=aiming.room.publicMoves[bot.id];
    assert.ok(aim.card);
    assert.ok(aiming.room.players.some(p=>p.id===recipient(aim)&&p.id!==bot.id));
  }
  wait(4999);
  assert.equal((await send({op:"poll", ...member(practice)})).room.phase,"target");
  wait(1);
  const r = await send({op:"poll", ...member(practice)});
  assert.equal(Object.keys(r.room.history[0].moves).length, 4);
  assert.equal(r.room.phase, "reveal");
});

test("A disconnected opponent is managed until they refresh, a returning user regains their position", async t => {
  const {send, guest, a, b, wait} = await pair(t);
  await send({op:"start", ...a, seconds:30});
  wait(30000);
  await send({op:"poll", ...a});
  wait(3300);
  await send({op:"poll", ...a});
  wait(2000);
  let second = await send({op:"play", ...a, round:2, move:{card:"duck"}});
  if (second.room.phase==="target") {
    wait(second.room.until-second.now);
    second = await send({op:"poll", ...a});
  }
  assert.equal(second.room.phase,"reveal");
  assert.ok(second.room.history[0].logs.some(msg => msg.includes("电脑代为出牌")));
  wait(3300);
  const recovered = await send({op:"poll", ...b});
  assert.equal(recovered.room.me,guest.room.me);
  assert.equal(recovered.room.players[1].bot,false);
  assert.equal(recovered.room.phase,"pick");
  const third = await send({op:"play", ...a, round:3, move:{card:"charge"}});
  assert.equal(third.room.phase,"pick");
  assert.equal(third.room.ready.length,1);
});

test("An exit from a results screen preserves the record, but a fresh lobby frees their seat", async t => {
  const {send, host, guest, a, b, wait} = await pair(t);
  await send({op:"start", ...a});
  for (const seat of [a,b]) await send({op:"play", ...seat, round:1, move:{card:"charge"}});
  wait(3300);
  await send({op:"play", ...a, round:2, move:{card:"gun"}});
  await send({op:"play", ...b, round:2, move:{card:"charge"}});
  await submitTarget(send,wait,a,2,guest.room.me);
  wait(3300);
  await send({op:"leave", ...a});
  const over = await send({op:"poll", ...b});
  assert.deepEqual(over.room.winners, [host.room.me]);
  assert.equal(over.room.players.length,2);
  assert.equal(over.room.host,guest.room.me);
  const lobby = await send({op:"lobby", ...b});
  assert.equal(lobby.room.phase,"lobby");
  assert.equal(lobby.room.players.length,1);
  assert.equal(lobby.room.players[0].hp,1);
  assert.deepEqual(lobby.room.history,[]);
});

test("Seven portraits keep their own default names even after reseating, with manual nicknames preserved", async t => {
  const {send} = table(t);
  const names = ["黄龙","少龙","教授","枪王","领袖","主席","力文"];
  const host = await send({op:"create", avatar:0, name:names[0]});
  const a = member(host);
  await send({op:"join", code:a.code, avatar:0, name:names[0]});
  for(let i=2;i<6;i++) await send({op:"addbot", ...a});
  const {room} = await send({op:"poll", ...a});
  assert.equal(room.players.length,6);
  for(const p of room.players) assert.equal(p.name,names[p.avatar]);
  const custom = await send({op:"create", avatar:1, name:"小王"});
  assert.equal(custom.room.players[0].name,"小王");
});

test("Previously stored opening choices incompatible with current rules are safely unlocked",async t=>{
  const {send,a,b,host,sqlite}=await pair(t);
  await send({op:"start",...a});
  const data = JSON.parse(sqlite.prepare("SELECT state FROM rooms").get().state);
  data.moves[host.room.me]={card:"loan"};
  sqlite.prepare("UPDATE rooms SET state=?").run(JSON.stringify(data));
  const current=await send({op:"poll",...a});
  assert.equal(current.room.mine,null);
  assert.deepEqual(current.room.ready,[]);
  for(const seat of [a,b])await send({op:"play",...seat,round:1,move:{card:"charge"}});
  const result=await send({op:"poll",...b});
  assert.equal(result.room.phase,'reveal');
});

test("The lobby remembers configured game count; a 5-second clock expires at 5000ms", async t=>{
  const {send,wait}=table(t);
  await assert.rejects(send({op:"create",games:4}),failure(400));
  const created=await send({op:"create",games:3});
  const a=member(created);
  assert.equal(created.room.games,3);
  assert.equal(created.room.game,0);
  const joined=await send({op:"join",code:a.code});
  assert.equal(joined.room.games,3);
  await assert.rejects(send({op:"start",...a,seconds:4}),failure(400));
  const start=await send({op:"start",...a,seconds:5});
  assert.equal(start.room.until-start.now,5000);
  assert.equal(start.room.game,1);
  assert.equal(start.room.games,3);
  wait(4999);
  assert.equal((await send({op:"poll",...a})).room.phase,"pick");
  wait(1);
  const r=await send({op:"poll",...a});
  assert.equal(r.room.phase,"reveal");
  assert.equal(r.room.history[0].moves[joined.room.me].card,"duck");
  const practice=await send({op:"create",practice:true,games:7,seconds:5});
  assert.deepEqual([practice.room.games,practice.room.game,practice.room.seconds,practice.room.players.length],[7,1,5,4]);
  assert.equal(Object.keys(practice.room.scores).length,4);
  assert.equal((await send({op:"create",practice:true})).room.games,1);
});

test("Conditional polling omits snapshots on private heartbeats and catches new public state",async t=>{
  const {send,a,b,wait}=await pair(t);
  const {room}=await send({op:"poll",...a});
  const check={op:"poll",...a,version:room.version};
  let now=123456789;
  for (const ms of [0,8000,8000]) {
    wait(ms);
    now+=ms;
    const compact=await send(check);
    assert.deepEqual(compact,{now,unchanged:true});
  }
  await assert.rejects(send({...check,token:"invalid"}),failure(401));
  await send({op:"start",...a,seconds:5});
  const {room:started}=await send(check);
  assert.equal(started.version,room.version+1);
  const {room:locked}=await send({op:"play",...b,game:1,round:1,move:{card:"charge"}});
  const visible=await send({...check,version:started.version});
  assert.equal(visible.room.mine,null);
  assert.equal(visible.room.version,locked.version);
  assert.deepEqual(visible.room.ready,[locked.me]);
  wait(5000);
  const flipped=await send({...check,version:locked.version});
  assert.equal(flipped.room.phase,"reveal");
});

test("Emotes and taunts repeat without cooldown, show the latest per seat, expire and keep gestures private",async t=>{
  const {send,a,b,wait,host,guest}=await pair(t);
  const emit=(args,kind)=>send({op:"emote",...args,kind});
  await assert.rejects(emit(a,"自由文本"),failure(400));
  await assert.rejects(emit({...b,token:"not-this-seat"},"down"),failure(401));
  const bursts=await Promise.all([emit(a,"down"),emit(a,"down"),emit(b,"up")]);
  assert.equal(new Set(bursts.map(r=>r.room.emotes.at(-1).id)).size,3);
  const {room:lobby}=await send({op:"poll",...b});
  assert.equal(lobby.emotes.length,2);
  assert.equal(new Set(lobby.emotes.map(e=>e.id)).size,2);
  assert.equal(lobby.emotes.find(e=>e.player===host.room.me).kind,"down");
  assert.equal(lobby.emotes.find(e=>e.player===guest.room.me).kind,"up");
  await send({op:"start",...a});
  await send({op:"play",...a,game:1,round:1,move:{card:"charge"}});
  const first=await emit(a,"weak");
  const repeat=await emit(a,"weak");
  assert.equal(first.now,repeat.now);
  assert.notEqual(first.room.emotes.at(-1).id,repeat.room.emotes.at(-1).id);
  assert.equal(repeat.room.emotes.length,2);
  assert.equal(repeat.room.emotes.find(e=>e.player===guest.room.me).kind,"up");
  wait(2500);
  const v=await emit(a,"weak");
  assert.equal(v.room.emotes.at(-1).at,v.now);
  const other=await send({op:"poll",...b});
  assert.equal(other.room.emotes.at(-1).kind,"weak");
  assert.equal(other.room.mine,null);
  assert.ok(!JSON.stringify(other).includes("charge"));
  wait(3500);
  assert.deepEqual((await send({op:"poll",...a})).room.emotes.map(e=>e.kind),["weak"]);
  wait(2500);
  assert.deepEqual((await send({op:"poll",...a})).room.emotes,[]);
});

test("A pre-series room finishing its reveal is upgraded and scored exactly once", async t=>{
  const {send,host,guest,a,b,wait,sqlite}=await pair(t);
  await send({op:"start",...a});
  for(const seat of [a,b])await send({op:"play",...seat,round:1,move:{card:"charge"}});
  wait(3300);
  await send({op:"play",...a,round:2,move:{card:"gun"}});
  await send({op:"play",...b,round:2,move:{card:"charge"}});
  await submitTarget(send,wait,a,2,guest.room.me);
  const old=JSON.parse(sqlite.prepare("SELECT state FROM rooms").get().state);
  for(const key of ["game","games","mvps","scores","results","emotes"])delete old[key];
  sqlite.prepare("UPDATE rooms SET state=?").run(JSON.stringify(old));
  wait(3300);
  const versions=await Promise.all([a,b,a,b].map(seat=>send({op:"poll",...seat})));
  for(const {room} of versions){
    assert.deepEqual([room.games,room.game,room.phase,room.mvps,room.emotes],[1,1,"over",[host.room.me],[]]);
    assert.equal(room.scores[host.room.me].points,3);
    assert.equal(room.results.length,1);
  }
});

test('the whole table locks gestures before any target can be selected, then shares a fresh five seconds', async t=>{
  const {a,b,host,guest,send,wait}=await pair(t);
  const third=await send({op:'join',code:a.code,name:'丙',avatar:2});
  const c=member(third);
  const start=await send({...a,op:'start'});
  assert.equal(start.room.until-start.now,5000);
  const pick=(seat,card)=>send({...seat,op:'play',game:1,round:1,move:{card}});
  const aim=(seat,target)=>send({...seat,op:'target',game:1,round:1,target});
  await assert.rejects(send({...a,op:'play',game:1,round:1,move:{card:'blunt',target:guest.room.me}}),RoomError);
  assert.equal((await pick(a,'blunt')).room.phase,'pick');
  await assert.rejects(aim(a,guest.room.me),RoomError);
  assert.equal((await pick(b,'charge')).room.phase,'pick');
  wait(4999);
  const choosing=await pick(c,'duck');
  assert.equal(choosing.room.phase,'target');
  assert.equal(choosing.room.until-choosing.now,5000);
  assert.equal(choosing.room.history.length,0);
  assert.equal(choosing.room.players[1].energy,0);
  await assert.rejects(aim(c,guest.room.me),RoomError);
  await assert.rejects(aim(a,host.room.me),RoomError);
  wait(4999);
  assert.equal((await send({...b,op:'poll'})).room.phase,'target');
  wait(1);
  const views=await Promise.all([a,b,c].map(seat=>send({...seat,op:'poll'})));
  const finalMove=views[0].room.history[0].moves[host.room.me];
  assert.equal(finalMove.card,'blunt');
  assert.ok([guest.room.me,third.room.me].includes(recipient(finalMove)));
  for(const {room} of views){
    assert.equal(room.phase,'reveal');
    assert.equal(room.history.length,1);
    assert.deepEqual(room.history[0].moves[host.room.me],finalMove);
    assert.equal(room.players[1].energy,1);
    assert.equal(room.players[1].hp,recipient(finalMove)===guest.room.me ? .75 : 1);
  }
});

test('card timeout gives a pending attacker a full target phase instead of resolving too early',async t=>{
  const {a,b,guest,send,wait}=await pair(t);
  await send({op:'join',code:a.code,avatar:2});
  await send({...a,op:'start',seconds:15});
  await send({...a,op:'play',game:1,round:1,move:{card:'blunt'}});
  await send({...b,op:'play',game:1,round:1,move:{card:'charge'}});
  wait(15000);
  const choose=await send({...a,op:'poll'});
  assert.equal(choose.room.phase,'target');
  assert.equal(choose.room.until-choose.now,5000);
  await send({...a,op:'target',target:guest.room.me,game:1,round:1});
  wait(5000);
  const flip=await send({...a,op:'poll'});
  assert.equal(flip.room.phase,'reveal');
  assert.equal(flip.room.players[1].hp,.75);
  assert.equal(flip.room.players[1].energy,1);
});

async function rewardTable(t, contested) {
  const {send,a,b,host,guest,wait} = await pair(t);
  const third = await send({op:'join',code:a.code,name:'丙',avatar:2});
  const c = member(third);
  const ids = [host.room.me, guest.room.me, third.room.me];
  const poll = async seat => (await send({...seat, op:'poll'})).room;
  const play = async (seat,round,card) =>
    (await send({...seat,op:'play',round,game:1,move:{card}})).room;
  const aim = async (seat,round,target) =>
    (await send({...seat,op:'target',round,game:1,target})).room;
  const guess = async (seat,duelId,hand) =>
    (await send({...seat,op:'rps',duelId,hand})).room;
  await send({...a,op:'start',seconds:10});
  for(const seat of [a,b,c])await play(seat,1,'charge');
  wait(3300);
  await play(a,2,'gun');
  await play(b,2,contested?'blunt':'duck');
  const selecting = await play(c,2,'charge');
  assert.equal(selecting.phase,'target');
  assert.equal(selecting.players[2].hp,1);
  if(contested){
    const firstTarget = await aim(b,2,ids[2]);
    assert.equal(firstTarget.phase,'target');
    assert.equal(firstTarget.players[2].hp,1);
    assert.equal(firstTarget.history.length,1);
    assert.equal(recipient((await poll(a)).publicMoves[ids[1]]),ids[2]);
  }
  const aimed = await aim(a,2,ids[2]);
  assert.equal(aimed.phase,'target');
  wait(5000);
  const flip = await poll(a);
  assert.equal(flip.phase,'reveal');
  assert.equal(flip.winners,null);
  assert.equal(flip.players[2].hp,0);
  return {a,b,c,ids,wait,poll,play,aim,guess,flip};
}

test('joint kill starts a sealed duel, ties renew it, retries cannot duplicate the winning point',async t=>{
  const {a,b,c,ids,wait,poll,play,guess,flip} = await rewardTable(t,true);
  const balances = room => room.players.slice(0,2).map(p=>p.energy);
  assert.deepEqual(balances(flip),[0,1]);
  wait(3299);
  assert.equal((await poll(b)).phase,'reveal');
  wait(1);
  const opening = await poll(a);
  assert.equal(opening.phase,'rps');
  const first = opening.rps;
  assert.equal(first.victim,ids[2]);
  assert.deepEqual([...first.contenders].sort(),ids.slice(0,2).sort());
  assert.equal(first.mine,null);
  assert.deepEqual(first.ready,[]);
  assert.equal((await guess(a,first.id,'rock')).rps.mine,'rock');
  for(const seat of [b,c]){
    const other = await poll(seat);
    assert.deepEqual(other.rps.ready,[ids[0]]);
    assert.equal(other.rps.mine,null);
    assert.ok(!other.rps.show);
    assert.ok(!JSON.stringify(other).includes('"rock"'));
  }
  const tied = await guess(b,first.id,'rock');
  assert.deepEqual(tied.rps.show.hands,{[ids[0]]:'rock',[ids[1]]:'rock'});
  assert.deepEqual([...tied.rps.show.survivors].sort(),ids.slice(0,2).sort());
  assert.ok(!tied.rps.show.winner);
  assert.deepEqual(balances(tied),[0,1]);
  wait(2000);
  const second = (await poll(b)).rps;
  assert.notEqual(second.id,first.id);
  assert.equal(second.attempt,first.attempt+1);
  assert.deepEqual(second.ready,[]);
  assert.equal(second.mine,null);
  assert.ok(!second.show);
  await Promise.allSettled([guess(a,first.id,'rock')]);
  assert.deepEqual((await poll(b)).rps.ready,[]);
  const hidden = await guess(b,second.id,'scissors');
  assert.equal(hidden.rps.mine,'scissors');
  assert.ok(!JSON.stringify(await poll(a)).includes('"scissors"'));
  // A retried request may be accepted idempotently or rejected as already settled.
  const finish = () => guess(a,second.id,'rock');
  const results = await Promise.allSettled([finish(),finish(),finish()]);
  assert.ok(results.some(r=>r.status==='fulfilled'));
  for(const seat of [a,b,c]){
    const settled = await poll(seat);
    assert.equal(settled.rps.show.winner,ids[0]);
    assert.deepEqual(settled.rps.show.survivors,[ids[0]]);
    assert.deepEqual(balances(settled),[1,1]);
    assert.equal(settled.results.length,0);
  }
  await Promise.allSettled([finish(),guess(b,second.id,'scissors')]);
  assert.deepEqual(balances(await poll(a)),[1,1]);
  wait(2000);
  const next = await poll(b);
  assert.equal(next.phase,'pick');
  assert.equal(next.round,3);
  await Promise.allSettled([finish()]);
  assert.deepEqual(balances(await poll(a)),[1,1]);
  assert.equal((await play(a,3,'gun')).mine.card,'gun');
});

test('uncontested elimination pays immediately and the winner can spend the point on the next turn',async t=>{
  const {a,b,ids,wait,poll,play,aim,flip} = await rewardTable(t,false);
  assert.equal(flip.players[0].energy,1);
  wait(3300);
  const next = await poll(a);
  assert.equal(next.phase,'pick');
  assert.equal(next.round,3);
  assert.equal(next.players[0].energy,1);
  assert.equal((await play(a,3,'gun')).mine.card,'gun');
  const phase = await play(b,3,'charge');
  assert.equal(phase.phase,'target');
  await aim(a,3,ids[1]);
  wait(5000);
  const end = await poll(a);
  assert.deepEqual(end.winners,[ids[0]]);
  assert.equal(end.players[0].energy,1);
});

test('independent card and aim clocks survive a rematch, a room recovery and solo play',async t=>{
  const {a,b,send,wait}=await pair(t);
  for (const targetSeconds of [4,-1,61,5.5,"10"]) {
    await assert.rejects(send({...a,op:"start",targetSeconds}),failure(400));
    await assert.rejects(send({op:"create",practice:true,targetSeconds}),failure(400));
  }
  const s=await send({...a,op:"start",seconds:10,targetSeconds:20});
  assert.equal(s.room.until-s.now,10000);
  await send({...a,op:"play",round:1,move:{card:"blunt"}});
  const aim=await send({...b,op:"play",round:1,move:{card:"charge"}});
  assert.equal(aim.room.phase,"target");
  assert.equal(aim.room.until-aim.now,20000);
  wait(19999);
  const rejoin=await send({...a,op:"join"});
  assert.equal(rejoin.room.phase,"target");
  assert.equal(rejoin.room.mine.card,"blunt");
  wait(1);
  const flip=await send({...b,op:"poll"});
  assert.equal(flip.room.phase,"reveal");
  assert.equal(flip.room.players[1].hp,.75);
  wait(3300);
  const turn=await send({...a,op:"poll"});
  assert.equal(turn.room.until-turn.now,10000);
  await send({...a,op:"play",round:2,move:{card:"charge"}});
  await send({...b,op:"play",round:2,move:{card:"gun"}});
  await send({...b,op:"target",round:2,target:turn.room.me});
  wait(20000);
  assert.equal((await send({...a,op:"poll"})).room.phase,"reveal");
  wait(3300);
  const again=await send({...a,op:"start"});
  assert.deepEqual([again.room.seconds,again.room.targetSeconds],[10,20]);
  const solo=await send({op:"create",practice:true, seconds:30, targetSeconds:15});
  assert.deepEqual([solo.room.seconds,solo.room.targetSeconds],[30,15]);
});

test('three-way target contest keeps only winning hands and never awards by seat order',async t=>{
  const {a,b,send,wait,host,guest}=await pair(t);
  const c=await send({op:'join',code:a.code,avatar:2});
  const d=await send({op:'join',code:a.code,avatar:3});
  const seats=[a,b,member(c),member(d)];
  const poll=async()=> (await send({...a,op:'poll'})).room;
  await send({...a,op:'start'});
  for(const s of seats) await send({...s,op:'play',round:1,move:{card:'charge'}});
  wait(3300);
  for(const [i,s] of seats.entries())await send({...s,op:'play',round:2,move:{card:i===3?'charge':'gun'}});
  for(const s of seats.slice(0,3))await send({...s,op:'target',round:2,target:d.room.me});
  wait(5000);
  assert.equal((await poll()).phase,'reveal');
  wait(3300);
  let duel=(await poll()).rps;
  const cast=(seat,hand)=>send({...seat,op:'rps',hand,duelId:duel.id});
  await assert.rejects(cast(seats[3],'rock'),failure(403));
  await assert.rejects(cast(a,'invalid'),failure(400));
  await cast(a,'rock');
  await assert.rejects(cast(a,'paper'),failure(409));
  await cast(b,'rock');await cast(seats[2],'scissors');
  assert.deepEqual(new Set((await poll()).rps.show.survivors),new Set([host.room.me,guest.room.me]));
  wait(2000);
  duel=(await poll()).rps;
  await assert.rejects(cast(seats[2],'rock'),failure(403));
  await Promise.all([cast(b,'paper'),cast(a,'rock')]);
  const won=await poll();
  assert.equal(won.rps.show.winner,guest.room.me);
  assert.deepEqual(won.players.map(p=>p.energy),[0,1,0,2]);
  assert.deepEqual(won.history[0].kills,{[guest.room.me]:1});
});

test('unsubmitted guesses are generated on the server after five seconds',async t=>{
 const {a,b,wait,poll}=await rewardTable(t,true);
 wait(3300);
 const duel=await poll(a);
 assert.equal(duel.phase,'rps');
 wait(4999);
 assert.equal((await poll(a)).rps.show,undefined);
 wait(1);
 const views=await Promise.all([poll(a),poll(b)]);
 assert.deepEqual(views[0].rps.show,views[1].rps.show);
 assert.equal(Object.keys(views[0].rps.show.hands).length,2);
});

test('drafts stay private and unlocked, survive reload and supply the last valid card at timeout',async t=>{
  const {a,b,host,guest,send,wait}=await pair(t);
  const draft=(card,seq)=>send({...a,op:'draft',game:1,round:1,seq,move:{card}});
  await send({...a,op:'start',seconds:5});
  await draft('duck',1);
  await send({...b,op:'play',game:1,round:1,move:{card:'charge'}});
  wait(4999);
  const selected=await draft('blunt',3);
  assert.equal(selected.room.draft.card,'blunt');
  assert.ok(!selected.room.mine);
  assert.deepEqual(selected.room.ready,[guest.room.me]);
  await Promise.allSettled([draft('duck',2)]);
  await assert.rejects(draft('loan',4),RoomError);
  const own=await send({...a,op:'join'});
  assert.equal(own.room.draft.card,'blunt');
  const peer=await send({...b,op:'poll'});
  assert.ok(!peer.room.draft);
  assert.ok(!JSON.stringify(peer.room).includes('"blunt"'));
  wait(1);
  const open=await send({...b,op:'poll'});
  assert.equal(open.room.phase,'target');
  assert.equal(open.room.until-open.now,5000);
  assert.equal(open.room.publicMoves[host.room.me].card,'blunt');
  assert.equal(open.room.publicMoves[guest.room.me].card,'charge');
  await submitTarget(send,wait,a,1,guest.room.me);
  wait(3300);
  const next=await send({...a,op:'poll'});
  assert.equal(next.room.round,2);
  assert.ok(!next.room.draft);
});

test('all seats see partial and revised split targets and only the final slot assignments count',async t=>{
  const {send,a,b,host,guest,wait}=await pair(t);
  const third=await send({op:'join',code:a.code,avatar:2});
  const c=member(third);
  const [A,B,C]=[host,guest,third].map(s=>s.room.me);
  const poll=async seat=>(await send({...seat,op:'poll'})).room;
  const play=(seat,round,card)=>send({...seat,op:'play',game:1,round,move:{card}});
  const aim=(targets,seq)=>send({...a,op:'target',game:1,round:3,targets,seq});
  await send({...a,op:'start'});
  for(const round of [1,2]){
    for(const seat of [a,b,c])await play(seat,round,'charge');
    wait(3300);
    await poll(a);
  }
  await play(a,3,'combo');
  await play(b,3,'reflect');
  const {room}=await play(c,3,'charge');
  assert.equal(room.phase,'target');
  assert.deepEqual([A,B,C].map(id=>room.publicMoves[id].card),['combo','reflect','charge']);
  await aim([C,''],1);
  assert.deepEqual((await poll(b)).publicMoves[A].targets,[C,'']);
  await aim([C,C],2);
  assert.deepEqual((await poll(c)).publicMoves[A].targets,[C,C]);
  await assert.rejects(aim([A,B],3),RoomError);
  wait(4999);
  await aim([B,C],5);
  await Promise.allSettled([aim([C,B],4)]);
  for(const seat of [a,b,c]){
    const live=await poll(seat);
    assert.equal(live.phase,'target');
    assert.equal(live.until,room.until);
    assert.deepEqual(live.publicMoves[A].targets,[B,C]);
  }
  wait(1);
  const results=await Promise.all([a,b,c].map(poll));
  for(const result of results){
    assert.equal(result.phase,'reveal');
    assert.deepEqual(result.history[0].moves[A].targets,[B,C]);
    assert.deepEqual(result.players.map(p=>p.hp),[1,1,0]);
    assert.deepEqual(result.players[1].bounce,[A]);
  }
});

test('chat is room-local, keeps picks secret, counts code points and allows same-millisecond messages',async t=>{
  const {send,a,b}=await pair(t);
  await send({...a,op:'start'});
  await send({...a,op:'draft',game:1,round:1,move:{card:'blunt'}});
  const chat=(seat,text)=>send({...seat,op:'chat',text});
  await assert.rejects(chat(a,'    \n\t'),RoomError);
  const boundary='😅'.repeat(60);
  await assert.rejects(chat(a,boundary+'!'),RoomError);
  await chat(a,boundary);
  const peer=await chat(b,'看到了');
  assert.ok(!JSON.stringify(peer.room).includes('"blunt"'));
  assert.deepEqual(peer.room.chats.map(x=>x.text),[boundary,'看到了']);
  await chat(a,'再来');
  await chat(a,'再来');
  const latest=await send({...b,op:'poll',version:peer.room.version});
  assert.deepEqual(latest.room.chats.map(x=>x.text),[boundary,'看到了','再来','再来']);
  assert.equal(new Set(latest.room.chats.map(x=>x.id)).size,4);
  assert.ok(latest.room.chats.every(x=>x.at===peer.now));
  assert.deepEqual((await send({op:'create'})).room.chats,[]);
});

test('an eliminated spectator can send consecutive chats and reactions while two players continue',async t=>{
  const {send,a,b,wait}=await pair(t);
  const third=await send({op:'join',code:a.code,avatar:2});
  const spectator=member(third),id=third.room.me;
  const play=(seat,round,card)=>send({...seat,op:'play',game:1,round,move:{card}});
  await send({...a,op:'start'});
  for(const seat of [a,b,spectator])await play(seat,1,'charge');
  wait(3300);
  await send({...a,op:'poll'});
  await play(a,2,'gun');
  await play(b,2,'duck');
  await play(spectator,2,'charge');
  await submitTarget(send,wait,a,2,id);
  wait(3300);
  const {room}=await send({...spectator,op:'poll'});
  assert.equal(room.phase,'pick');
  assert.equal(room.players.find(p=>p.id===id).hp,0);
  assert.equal(room.players.filter(p=>p.hp>0).length,2);
  for(const text of ['我出局了','你们继续'])await send({...spectator,op:'chat',text});
  for(const kind of ['down','sweat'])await send({...spectator,op:'emote',kind});
  const opponent=room.players[0].id;
  await send({...spectator,op:'emote',kind:'egg',target:opponent});
  await send({...a,op:'emote',kind:'egg',target:id});
  for(const seat of [a,b]){
    const {room:live}=await send({...seat,op:'poll'});
    assert.equal(live.phase,'pick');
    assert.deepEqual(live.chats.map(m=>[m.player,m.text]),[[id,'我出局了'],[id,'你们继续']]);
    assert.deepEqual(live.emotes.map(e=>[e.player,e.kind]),[[id,'sweat']]);
    assert.deepEqual(live.eggs.map(e=>[e.player,e.target]),[[id,opponent],[opponent,id]]);
  }
});

test('practice carries the selected variant and uses two starting HP for full mode',async t=>{
  const {send}=table(t);
  for(const mode of ['classic','full','night','chaos']){
    const {room}=await send({op:'create',practice:true,mode});
    assert.equal(room.mode,mode);
    if(mode==='classic'||mode==='full')assert.ok(room.players.every(p=>p.hp===(mode==='full'?2:1)));
  }
});

for(const [route,choice] of [['solo','pay'],['solo','keep'],['rps','pay'],['rps','keep'],['rps','timeout'],['solo','timeout']]){
  test('borrower reward after '+route+' elimination: '+choice,async t=>{
    const {send,a,b,host,wait}=await pair(t);
    const third=await send({op:'join',code:a.code,avatar:2});
    const c=member(third), victim=third.room.me;
    const poll=()=>send({...a,op:'poll'});
    const play=(seat,round,card)=>send({...seat,op:'play',game:1,round,move:{card}});
    await send({...a,op:'start'});
    for(const seat of [a,b,c])await play(seat,1,'charge');
    wait(3300);
    await poll();
    await play(a,2,'loan');
    await play(b,2,'charge');
    await play(c,2,'charge');
    wait(3300);
    assert.equal((await poll()).room.players[0].debt,2);
    await play(a,3,'gun');
    await play(b,3,route==='rps'?'gun':'duck');
    await play(c,3,'charge');
    if(route==='rps')await send({...b,op:'target',game:1,round:3,target:victim});
    const reveal=await submitTarget(send,wait,a,3,victim);
    assert.equal(reveal.phase,'reveal');
    assert.equal(reveal.players[2].hp,0);
    wait(3300);
    if(route==='rps'){
      const {room}=await poll();
      assert.equal(room.phase,'rps');
      const cast=(seat,hand)=>send({...seat,op:'rps',duelId:room.rps.id,hand});
      await cast(a,'rock');
      const won=await cast(b,'scissors');
      assert.equal(won.room.rps.show.winner,host.room.me);
      wait(2000);
    }
    const pending=await poll();
    assert.equal(pending.room.phase,'reward');
    assert.equal(pending.room.until-pending.now,5000);
    const reward=pending.room.reward;
    assert.equal(reward.player,host.room.me);
    assert.equal(reward.victim,victim);
    assert.ok(reward.id);
    const decide=(seat,answer)=>send({...seat,op:'reward',rewardId:reward.id,choice:answer});
    await assert.rejects(decide(b,'keep'),RoomError);
    wait(4999);
    assert.equal((await poll()).room.phase,'reward');
    if(choice==='timeout')wait(1);
    else assert.equal((await decide(a,choice)).room.phase,'pick');
    const {room:next}=await poll();
    assert.equal(next.round,4);
    assert.equal(next.phase,'pick');
    const funds=r=>[r.players[0].energy,r.players[0].debt];
    assert.deepEqual(funds(next),choice==='keep'?[3,2]:[2,0]);
    assert.equal(next.players[0].due,choice==='keep'?2:0);
    await Promise.allSettled([decide(a,'keep'),decide(a,'pay')]);
    assert.deepEqual(funds((await poll()).room),funds(next));
  });
}

test('a stored drone survives an ordinary attack and activates only when selected in the final draft',async t=>{
  const {send,a,b,host,guest,wait}=await pair(t);
  const play=(seat,round,card)=>send({...seat,op:'play',round,game:1,move:{card}});
  const next=async()=>{wait(3300);return (await send({...a,op:'poll'})).room;};
  await send({...a,op:'start'});
  await play(a,1,'charge');
  await play(b,1,'charge');
  await next();
  await play(a,2,'drone');
  await play(b,2,'charge');
  assert.equal((await next()).players[0].drone,true);
  await play(a,3,'blunt');
  await play(b,3,'charge');
  const saved=await submitTarget(send,wait,a,3,guest.room.me);
  assert.equal(saved.players[0].drone,true);
  assert.equal(saved.history[0].droneShots,undefined);
  assert.equal(saved.players[1].hp,.75);
  await next();
  await play(b,4,'charge');
  await send({...a,op:'draft',game:1,round:4,move:{card:'blunt',drone:true}});
  wait(5000);
  const {room}=await send({...b,op:'poll'});
  assert.equal(room.phase,'target');
  assert.equal(room.publicMoves[host.room.me].drone,true);
  const spent=await submitTarget(send,wait,a,4,guest.room.me);
  assert.equal(spent.players[0].drone,false);
  const shots=[{player:host.room.me,targets:[guest.room.me],boosted:[guest.room.me]}];
  assert.deepEqual(spent.history[0].droneShots,shots);
  assert.deepEqual((await send({...b,op:'poll'})).room.history[0].droneShots,shots);
  assert.equal(spent.players[1].hp,0);
});

test('sweat emoji and the new laugh taunt are visible to other seats',async t=>{
  const {send,a,b}=await pair(t);
  await send({...a,op:'emote',kind:'sweat'});
  await send({...b,op:'emote',kind:'milky'});
  const {room}=await send({...a,op:'poll'});
  assert.deepEqual(room.emotes.map(e=>e.kind),['sweat','milky']);
});

test('host config is visible before play and last settings win over delayed updates',async t=>{
  const {send,a,b}=await pair(t);
  const setup={op:'configure',mode:'full',games:5,seconds:15,targetSeconds:20,seq:5};
  await assert.rejects(send({...b,...setup}),failure(403));
  await assert.rejects(send({...a,...setup,mode:'unknown'}),failure(400));
  await send({...a,...setup});
  await send({...a,...setup,mode:'night',seconds:5,seq:4});
  const {room}=await send({...b,op:'poll'});
  assert.deepEqual([room.mode,room.games,room.seconds,room.targetSeconds],['full',5,15,20]);
  assert.ok(room.players.every(p=>p.mode==='full'&&p.hp===2));
  await send({...a,op:'start',mode:'chaos',seconds:10});
  await send({...a,...setup,seq:6});
  const {room:live}=await send({...b,op:'poll'});
  assert.deepEqual([live.phase,live.mode,live.seconds],['pick','chaos',10]);
});

async function talentTable(t) {
  const {send,wait,host,guest,a,b}=await pair(t);
  const gunner=await send({op:'join',code:a.code,avatar:3});
  const c=member(gunner);
  const ids=[host.room.me,guest.room.me,gunner.room.me];
  const poll=async(seat=a,ms=0)=>{wait(ms);return (await send({...seat,op:'poll'})).room;};
  const skill=(seat,round,skill,seq)=>send({...seat,op:'skill',skill,seq,round,game:1});
  const play=async(round,cards)=>{
    for(const [i,seat] of [a,b,c].entries())await send({...seat,op:'play',game:1,round,move:{card:cards[i]}});
    assert.equal((await poll()).phase,'target');
  };
  const {room}=await send({...a,op:'start',mode:'hero'});
  assert.ok(room.players.every(p=>p.hp===1));
  return {send,poll,skill,play,a,b,c,ids};
}

test('disarm can be cancelled, fails after card expenses, and takes half a point from the last target only once',async t=>{
  const {send,poll,skill,play,a,b,c,ids:[A,B,C]}=await talentTable(t);
  await assert.rejects(skill(a,1,A,1),RoomError);
  await assert.rejects(skill(b,1,C,1),RoomError);
  await skill(a,1,B,2);
  await skill(a,1,'',3);
  assert.ok(!(await poll()).skill);
  await play(1,['charge','charge','duck']);
  const funds=r=>r.players.map(p=>p.energy);
  assert.deepEqual(funds(await poll(a,5000)),[1,1,0]);
  await poll(a,3300);
  await play(2,['duck','gun','duck']);
  await send({...b,op:'target',round:2,game:1,target:A});
  await skill(a,2,B,4);
  const miss=await poll(a,5000);
  assert.deepEqual(funds(miss),[1,0,0]);
  assert.ok(!miss.players[0].talentUsed);
  await poll(a,3300);
  await skill(a,3,B,5);
  await play(3,['duck','charge','charge']);
  await skill(a,3,C,7);
  assert.equal((await poll()).skill,C);
  assert.ok(!(await poll(b)).skill);
  assert.ok(!(await poll(c,4999)).players[0].talentUsed);
  const hit=await poll(a,1);
  assert.deepEqual(funds(hit),[1.5,1,0.5]);
  assert.equal(hit.players[0].talentUsed,true);
  assert.match(hit.history[0].logs.join(' '),/缴械/);
  await poll(a,3300);
  await assert.rejects(skill(a,4,B,8),RoomError);
});

test('preselected bluff masks the real card through draft timeout, retargeting and reconnect, then reveals the true hit',async t=>{
  const {send,poll,skill,a,b,c,ids:[A,B,C]}=await talentTable(t);
  await send({...c,op:'draft',round:1,game:1,move:{card:'blunt'}});
  await skill(c,1,'duck',1);
  assert.ok(!(await poll(a)).skill);
  assert.ok(!JSON.stringify(await poll(a)).includes('"blunt"'));
  for(const seat of [a,b])await send({...seat,op:'play',round:1,game:1,move:{card:'charge'}});
  const own=await poll(c,5000);
  assert.equal(own.phase,'target');
  assert.equal(own.mine.card,'blunt');
  assert.equal(own.skill,'duck');
  for(const target of [B,A]){
    await send({...c,op:'target',round:1,game:1,target});
    const {room:peer}=await send({...b,op:'join'});
    assert.equal(peer.publicMoves[C].card,'duck');
    assert.ok(!peer.skill && !peer.players[2].talentUsed);
    assert.ok(!JSON.stringify(peer).includes('"blunt"'));
  }
  const reveal=await poll(a,5000);
  assert.equal(reveal.history[0].moves[C].card,'blunt');
  assert.equal(recipient(reveal.history[0].moves[C]),A);
  assert.equal(reveal.players[0].hp,.75);
  assert.equal(reveal.players[2].talentUsed,true);
  assert.match(reveal.history[0].logs.join(' '),/诈骗/);
  await poll(c,3300);
  await assert.rejects(skill(c,2,'charge',2),RoomError);
});

test('gunner can activate once during public targeting, without changing card costs, or bypassing mode and phase checks',async t=>{
  const {poll,skill,play,a,c,ids:[,,C]}=await talentTable(t);
  await assert.rejects(skill(c,1,'nonexistent',1),RoomError);
  await play(1,['charge','charge','charge']);
  assert.equal((await poll(a)).publicMoves[C].card,'charge');
  await skill(c,1,'duck',2);
  await assert.rejects(skill(c,1,'reflect',3),RoomError);
  assert.equal((await poll(a)).publicMoves[C].card,'duck');
  const reveal=await poll(c,5000);
  assert.equal(reveal.players[2].energy,1);
  assert.equal(reveal.history[0].moves[C].card,'charge');
  await assert.rejects(skill(a,1,C,4),RoomError);
});

test('only hero lobbies allow each human seat to choose a free character, including the leader',async t=>{
  const {send,a,b}=await pair(t);
  const choose=(seat,avatar)=>send({...seat,op:'hero',avatar});
  await assert.rejects(choose(b,4),RoomError);
  await send({...a,op:'configure',mode:'hero'});
  await choose(a,4);
  await assert.rejects(choose(b,4),RoomError);
  assert.deepEqual((await send({...b,op:'poll'})).room.players.map(p=>p.avatar),[4,1]);
  await choose(a,0);
  await choose(b,4);
  await assert.rejects(choose(a,4),RoomError);
  const {room}=await send({...a,op:'start'});
  assert.deepEqual(room.players.map(p=>[p.avatar,p.hp]),[[0,1],[4,1.5]]);
  await assert.rejects(choose(b,2),RoomError);
});

test('selected heroes persist across games, while switching to classic or full disables hero actions',async t=>{
  {
    const {send,a,b,wait,host}=await pair(t);
    await send({...a,op:'configure',mode:'hero',games:3});
    await send({...b,op:'hero',avatar:4});
    await send({...a,op:'start'});
    const after=async ms=>{wait(ms);return (await send({...a,op:'poll'})).room;};
    const play=(seat,round,card)=>send({...seat,op:'play',game:1,round,move:{card}});
    await play(a,1,'charge');
    const first=await play(b,1,'charge');
    if(first.room.phase==='target')await after(5000);
    await after(3300);
    await play(a,2,'charge');
    await play(b,2,'gun');
    await submitTarget(send,wait,b,2,host.room.me);
    assert.equal((await after(3300)).phase,'over');
    const next=await send({...a,op:'next',game:1});
    assert.deepEqual(next.room.players.map(p=>[p.avatar,p.hp]),[[0,1],[4,1.5]]);
  }
  for(const mode of ['classic','full']){
    const game=await pair(t);
    await game.send({...game.a,op:'configure',mode:'hero'});
    await game.send({...game.b,op:'hero',avatar:3});
    await game.send({...game.a,op:'configure',mode});
    await assert.rejects(game.send({...game.b,op:'hero',avatar:4}),RoomError);
    const {room}=await game.send({...game.a,op:'start'});
    assert.equal(room.mode,mode);
    assert.ok(room.players.every(p=>p.hp===(mode==='full'?2:1)));
    for(const [seat,skill] of [[game.a,game.guest.room.me],[game.b,'duck']]){
      await assert.rejects(game.send({...seat,op:'skill',round:1,game:1,skill}),RoomError);
    }
  }
});

async function heroIntermission(t) {
  const {send,wait,sqlite}=table(t);
  const host=await send({op:'create',mode:'hero',avatar:1,games:3});
  const a=member(host);
  const guest=await send({op:'join',code:a.code,name:'小王',avatar:2});
  const b=member(guest);
  const choose=(seat,avatar)=>send({...seat,op:'hero',game:1,avatar});
  const play=(seat,round,card)=>send({...seat,op:'play',game:1,round,move:{card}});
  await send({...a,op:'start'});
  await play(a,1,'charge');
  await play(b,1,'charge');
  wait(3300);
  await send({...a,op:'poll'});
  await play(a,2,'gun');
  await play(b,2,'charge');
  await assert.rejects(choose(a,4),failure(409)); // targeting
  await submitTarget(send,wait,a,2,guest.room.me);
  await assert.rejects(choose(b,4),failure(409)); // reveal
  wait(3300);
  const {room}=await send({...a,op:'poll'});
  assert.equal(room.phase,'over');
  return {send,sqlite,a,b,choose,room};
}

test('next heroes are visible to both seats without changing the finished game or its scoreboard',async t=>{
  const {send,a,b,choose,room}=await heroIntermission(t);
  const [winner,loser]=room.players;
  assert.deepEqual(room.results[0].winnerNames,['少龙']);
  await assert.rejects(send({...a,op:'hero',avatar:4}),failure(409));
  await assert.rejects(send({...a,op:'hero',avatar:4,game:2}),failure(409));
  await assert.rejects(choose(a,loser.avatar),failure(409));
  await choose(a,4);
  await assert.rejects(choose(b,4),failure(409));
  await choose(b,winner.avatar);
  await assert.rejects(choose(a,winner.avatar),failure(409));
  for (const seat of [a,b]) {
    const {room:pending}=await send({...seat,op:'poll'});
    assert.deepEqual(pending.nextHeroes,{[winner.id]:4,[loser.id]:1});
    for (const field of ['players','scores','results','winners','mvps','history']) {
      assert.deepEqual(pending[field],room[field]);
    }
  }
  const {room:next}=await send({...a,op:'next',game:1});
  assert.equal(next.game,2);
  assert.equal(next.nextHeroes,undefined);
  assert.deepEqual(next.players.map(p=>[p.id,p.avatar,p.name,p.hp,p.energy]),
    [[winner.id,4,'领袖',1.5,0],[loser.id,1,'小王',1,0]]);
  assert.deepEqual(next.scores[winner.id],{...room.scores[winner.id],last:0});
  assert.deepEqual(next.results,room.results);
  await assert.rejects(send({...b,op:'hero',avatar:0,game:2}),failure(409));
});

test('concurrent claims for a hero yield one reservation, retained on return to the lobby',async t=>{
  const {send,a,b,choose,room}=await heroIntermission(t);
  const race=await Promise.allSettled([choose(a,0),choose(b,0)]);
  const won=race.findIndex(r=>r.status==='fulfilled');
  assert.ok(won>=0);
  assert.equal(race[1-won].reason.status,409);
  const {room:lobby}=await send({...a,op:'lobby'});
  assert.equal(lobby.phase,'lobby');
  assert.equal(lobby.nextHeroes,undefined);
  assert.equal(lobby.players[won].avatar,0);
  assert.equal(lobby.players[1-won].avatar,room.players[1-won].avatar);
  await assert.rejects(choose(a,4),failure(409));
});

test('old hero results without names keep the original winner after a change',async t=>{
  const {send,sqlite,a,choose}=await heroIntermission(t);
  const saved=JSON.parse(sqlite.prepare('SELECT state FROM rooms').get().state);
  delete saved.results[0].winnerNames;
  delete saved.customNames;
  sqlite.prepare('UPDATE rooms SET state=?').run(JSON.stringify(saved));
  await choose(a,6);
  const {room}=await send({...a,op:'next',game:1});
  assert.equal(room.players[0].name,'力文');
  assert.deepEqual(room.results[0].winnerNames,['少龙']);
});

test('solo MVP can swap with bots before a rematch without altering the final record',async t=>{
  const {send,wait,sqlite}=table(t);
  const host=await send({op:'create',mode:'hero',practice:true,avatar:6});
  const a=member(host);
  const data=JSON.parse(sqlite.prepare('SELECT state FROM rooms').get().state);
  const [me,first,second]=data.players;
  // Prepare a decisive shot against all three random bots, including the leader.
  Object.assign(me,{energy:3,drone:true});
  data.moves=Object.fromEntries(data.players.map(p=>[p.id,p.bot?{card:'charge'}:{card:'tank',drone:true}]));
  Object.assign(data,{phase:'target',round:5,until:host.now+1});
  sqlite.prepare('UPDATE rooms SET state=?').run(JSON.stringify(data));
  wait(1);
  await send({...a,op:'poll'});
  wait(3300);
  const {room:over}=await send({...a,op:'poll'});
  assert.equal(over.phase,'over');
  assert.deepEqual(over.mvps,[me.id]);
  await send({...a,op:'hero',avatar:first.avatar,game:1});
  const {room:pending}=await send({...a,op:'hero',avatar:second.avatar,game:1});
  assert.deepEqual(pending.nextHeroes,{[me.id]:second.avatar,[first.id]:me.avatar,[second.id]:first.avatar});
  for (const field of ['players','mvps','scores','results','history']) assert.deepEqual(pending[field],over[field]);
  const {room:fresh}=await send({...a,op:'start'});
  assert.equal(fresh.phase,'pick');
  assert.equal(fresh.nextHeroes,undefined);
  assert.deepEqual(fresh.players.slice(0,3).map(p=>p.name),[second.name,me.name,first.name]);
  assert.equal(fresh.scores[me.id].points,0);
  assert.deepEqual(fresh.results,[]);
  assert.deepEqual(fresh.mvps,[]);
});

test('a custom nickname stays fixed even when it matches a later hero',async t=>{
  const {send}=table(t);
  const a=member(await send({op:'create',mode:'hero',avatar:0,name:'领袖'}));
  const b=member(await send({op:'join',code:a.code,avatar:4}));
  const select=async (seat,avatar)=>(await send({...seat,op:'hero',avatar})).room.players.map(p=>p.name);
  assert.deepEqual(await select(b,2),['领袖','教授']);
  assert.deepEqual(await select(a,4),['领袖','教授']);
  assert.deepEqual(await select(a,1),['领袖','教授']);
  assert.deepEqual(await select(b,4),['领袖','领袖2']);
});

test('a bot can yield its hero, the six seat cap and default names are preserved',async t=>{
  const {send}=table(t)
  const {room,token}=await send({op:'create',avatar:6,mode:'hero'})
  const a={code:room.code,token}
  const withBot=await send({...a,op:'addbot'})
  const bot=withBot.room.players[1]
  const chosen=await send({...a,op:'hero',avatar:bot.avatar})
  assert.deepEqual(chosen.room.players.map(p=>[p.avatar,p.name]),[[bot.avatar,bot.name],[6,'力文']])
  await assert.rejects(send({...a,op:'hero',avatar:7}),RoomError)
  for(let i=0;i<4;i++)await send({...a,op:'addbot'})
  await assert.rejects(send({...a,op:'addbot'}),RoomError)
})

test('a bot visibly reconsiders a public target, covers incoming fire and honours the shared deadline',async t=>{
  const {send,a,b,sqlite,wait}=await pair(t)
  await send({...a,op:'addbot'})
  const {room,now}=await send({...a,op:'start'})
  const data=JSON.parse(sqlite.prepare('SELECT state FROM rooms').get().state)
  const [A,B,C]=room.players.map(p=>p.id)
  for(const p of data.players)p.energy=2
  Object.assign(data,{phase:'target',round:2,until:now+5000,reconsiderAt:now+800,
    moves:{[A]:{card:'gun'},[B]:{card:'charge'},[C]:{card:'gun',target:B}}})
  sqlite.prepare('UPDATE rooms SET state=?').run(JSON.stringify(data))
  const aim=target=>send({...a,op:'target',game:1,round:2,target})
  const peer=async()=>(await send({...b,op:'poll'})).room
  const change=await aim(C)
  assert.equal(change.room.publicMoves[C].target,B)
  wait(805)
  const aware=await peer()
  assert.equal(aware.publicMoves[C].target,A)
  assert.equal(aware.publicMoves[A].target,C)
  assert.equal(aware.until,now+5000)
  wait(3500)
  await aim(B)
  wait(694)
  const last=await peer()
  assert.equal(last.publicMoves[A].target,B)
  assert.equal(last.publicMoves[C].target,A)
  wait(1)
  const result=await peer()
  assert.equal(result.phase,'reveal')
  assert.deepEqual(result.history[0].moves,last.publicMoves)
})

test('automatic targeting fills empty pieces without changing manual ones or reading a bluff',async t=>{
  const {send,a,b,sqlite,wait}=await pair(t)
  const third=await send({op:'join',code:a.code,avatar:3})
  const {room,now}=await send({...a,op:'start',mode:'hero'})
  const data=JSON.parse(sqlite.prepare('SELECT state FROM rooms').get().state)
  const [A,B,C]=room.players.map(p=>p.id)
  assert.equal(C,third.room.me)
  for(const p of data.players)p.energy=2
  Object.assign(data,{phase:'target',round:2,until:now+5000,skills:{[C]:'duck'},
    moves:{[A]:{card:'combo',target:C,targets:[C,'']},[B]:{card:'charge'},[C]:{card:'reflect'}}})
  sqlite.prepare('UPDATE rooms SET state=?').run(JSON.stringify(data))
  assert.equal((await send({...b,op:'poll'})).room.publicMoves[C].card,'duck')
  wait(5000)
  const result=(await send({...a,op:'poll'})).room
  assert.deepEqual(result.history[0].moves[A].targets,[C,B])
  assert.equal(result.history[0].moves[C].card,'reflect')
})

test('table sound buttons sync once per event and survive bubble replacement without crossing rooms', async t=>{
  const {send,wait,a,b}=await pair(t)
  const kinds=['bing','milky','nohuman','bing']
  for(const kind of kinds)await send({...a,op:'emote',kind})
  await send({...a,op:'chat',text:'刚刚听到了吗？'})
  const read=async()=>(await send({...b,op:'poll'})).room
  const r=await read()
  assert.deepEqual(r.sounds.map(s=>s.kind),kinds)
  assert.equal(new Set(r.sounds.map(s=>s.id)).size,4)
  assert.deepEqual((await read()).sounds,r.sounds)
  assert.equal(r.emotes.length,0)
  assert.equal((await send({op:'create'})).room.sounds?.length??0,0)
  wait(7999)
  assert.deepEqual((await read()).sounds,r.sounds)
  wait(1)
  assert.deepEqual((await read()).sounds,[])
})

test('two separate shooters targeting one ducking seat eliminate it and contest the reward',async t=>{
  const {send,wait,a,b,host,guest}=await pair(t);
  const third=await send({op:'join',code:a.code,avatar:2});
  const c=member(third),victim=third.room.me;
  const play=(seat,round,card)=>send({...seat,op:'play',game:1,round,move:{card}});
  await send({...a,op:'start'});
  for(const seat of [a,b,c])await play(seat,1,'charge');
  wait(3300);
  await send({...a,op:'poll'});
  await play(a,2,'gun');
  await play(b,2,'gun');
  await play(c,2,'duck');
  await send({...b,op:'target',game:1,round:2,target:victim});
  const reveal=await submitTarget(send,wait,a,2,victim);
  assert.equal(reveal.phase,'reveal');
  assert.deepEqual(reveal.players.map(p=>p.hp),[1,1,0]);
  wait(3300);
  for(const seat of [a,b,c]){
    const {room}=await send({...seat,op:'poll'});
    assert.equal(room.phase,'rps');
    assert.deepEqual(new Set(room.rps.contenders),new Set([host.room.me,guest.room.me]));
  }
});

test('slider clocks allow every integer from 5 to 60 and independently disable each phase',async t=>{
  const {a,b,send,wait,guest}=await pair(t);
  for(const seconds of [-1,1,4,5.5,61,'0',true]) {
    await assert.rejects(send({...a,op:'configure',seconds}),failure(400));
    await assert.rejects(send({op:'create',seconds}),failure(400));
  }
  for(let seconds=5;seconds<=60;seconds++){
    const {room}=await send({...a,op:'configure',seconds,targetSeconds:65-seconds});
    assert.deepEqual([room.seconds,room.targetSeconds],[seconds,65-seconds]);
  }
  const pick=await send({...a,op:'start',seconds:0,targetSeconds:17});
  assert.equal(pick.room.until,0);
  await send({...a,op:'draft',round:1,game:1,move:{card:'blunt'}});
  await send({...b,op:'play',round:1,game:1,move:{card:'charge'}});
  wait(25000);
  const fresh=await send({...a,op:'join'});
  assert.equal(fresh.room.phase,'pick');
  assert.equal(fresh.room.draft.card,'blunt');
  const target=await send({...a,op:'play',round:1,game:1,move:{card:'blunt'}});
  assert.equal(target.room.until-target.now,17000);
  await send({...a,op:'target',round:1,game:1,targets:[guest.room.me]});
  wait(17000);
  assert.equal((await send({...b,op:'poll'})).room.phase,'reveal');
});

test('untimed aim waits for every human, supports unready, and discards stale or incomplete confirmations',async t=>{
  const {a,b,host,guest,wait,send}=await pair(t);
  const third=await send({op:'join',code:a.code});
  const c=member(third), [A,B,C]=[host,guest,third].map(r=>r.room.me);
  const play=(seat,round,card)=>send({...seat,op:'play',round,game:1,move:{card}});
  const start=await send({...a,op:'start',seconds:11,targetSeconds:0});
  assert.equal(start.room.until-start.now,11000);
  for(const round of [1,2]){
    for(const seat of [a,b,c])await play(seat,round,'charge');
    wait(3300);
  }
  await play(a,3,'combo');
  await play(b,3,'reflect');
  const {room}=await play(c,3,'charge');
  assert.deepEqual([room.phase,room.until,room.ready],['target',0,[]]);
  const aim=(seat,seq,targets,confirm)=>send({...seat,op:'target',game:1,round:3,seq,targets,confirm});
  await assert.rejects(aim(a,1,[B,''],true),failure(400));
  await assert.rejects(aim(a,1,[B],true),failure(400));
  await assert.rejects(aim(b,1,[C],true),failure(400));
  await assert.rejects(send({...a,op:'target',game:1,round:2,seq:12,targets:[C,B],confirm:true}),failure(409));
  assert.deepEqual((await aim(a,2,[C,B],true)).room.ready,[A]);
  assert.deepEqual((await aim(a,4,[B,C])).room.ready,[]);
  const late=await aim(a,3,[C,B],true);
  assert.deepEqual([late.room.ready,late.room.publicMoves[A].targets],[[],[B,C]]);
  assert.deepEqual((await aim(b,1,[],true)).room.ready,[B]);
  assert.deepEqual((await aim(b,2,[],false)).room.ready,[]);
  await aim(a,5,[B,C],true);
  await aim(c,1,[],true);
  wait(21000);
  const rejoin=await send({...b,op:'join'});
  assert.deepEqual(rejoin.room.ready,[A,C]);
  const result=await aim(b,3,[],true);
  assert.equal(result.room.phase,'reveal');
  assert.deepEqual(result.room.history[0].moves[A].targets,[B,C]);
  assert.equal(result.room.until-result.now,3300);
});

test('untimed contested elimination and debt wait for human input but flip on a short clock',async t=>{
  const {a,b,host,send,wait}=await pair(t);
  const third=await send({op:'join',code:a.code}), victim=third.room.me, c=member(third);
  const poll=async seat=>(await send({...seat,op:'poll'})).room;
  await send({...a,op:'start',seconds:0,targetSeconds:0});
  for(const [i,cards] of [['charge','charge','charge'],['loan','charge','charge'],['gun','gun','charge']].entries()){
    for(const [j,seat] of [a,b,c].entries())await send({...seat,op:'play',game:1,round:i+1,move:{card:cards[j]}});
    if(i===2)for(const seat of [a,b,c])await send({...seat,op:'target',game:1,round:3,targets:seat===c?[]:[victim],confirm:true});
    wait(3300);
  }
  const duel=await poll(a);
  assert.deepEqual([duel.phase,duel.until],['rps',0]);
  const cast=(seat,hand)=>send({...seat,op:'rps',duelId:duel.rps.id,hand});
  await cast(a,'rock');
  wait(15000);
  assert.equal((await poll(b)).rps.show,undefined);
  const won=await cast(b,'scissors');
  assert.equal(won.room.rps.show.winner,host.room.me);
  assert.equal(won.room.until-won.now,2000);
  wait(2000);
  const reward=await poll(a);
  assert.deepEqual([reward.phase,reward.until],['reward',0]);
  wait(65000);
  assert.equal((await poll(a)).reward.id,reward.reward.id);
  const {room}=await send({...a,op:'reward',rewardId:reward.reward.id,choice:'keep'});
  assert.deepEqual([room.phase,room.until,room.players[0].debt],['pick',0,2]);
});

test('untimed practice resumes after suspension and bots never block a confirmation',async t=>{
  const {send,wait}=table(t);
  const solo=await send({op:'create',practice:true,seconds:0,targetSeconds:0}), me=member(solo);
  wait(180000);
  const resumed=await send({...me,op:'join'});
  assert.deepEqual([resumed.room.phase,resumed.room.until],['pick',0]);
  await send({...me,op:'play',round:1,game:1,move:{card:'blunt'}});
  wait(180000);
  const aims=await send({...me,op:'join'});
  assert.deepEqual([aims.room.phase,aims.room.until,aims.room.ready],['target',0,[]]);
  const done=await send({...me,op:'target',game:1,round:1,confirm:true,targets:[solo.room.players[1].id]});
  assert.equal(done.room.phase,'reveal');
});

test('disconnected seats never block an untimed confirmation',async t=>{
  const {a,b,send,wait,guest}=await pair(t);
  await send({...a,op:'start',seconds:0,targetSeconds:0});
  await send({...a,op:'play',round:1,game:1,move:{card:'blunt'}});
  await send({...b,op:'play',round:1,game:1,move:{card:'charge'}});
  await send({...a,op:'target',round:1,game:1,confirm:true,targets:[guest.room.me]});
  wait(36000);
  assert.equal((await send({...a,op:'poll'})).room.phase,'reveal');
});

test('egg bursts survive chat, preserve private drafts and expire through versioned polls',async t=>{
  const {send,a,b,host,guest,wait,sqlite}=await pair(t)
  const target=guest.room.me
  const launch=()=>send({...a,op:'emote',kind:'egg',target})
  await assert.rejects(launch(),failure(409))
  await send({...a,op:'start',seconds:0})
  const old=JSON.parse(sqlite.prepare('SELECT state FROM rooms').get().state)
  delete old.eggs
  sqlite.prepare('UPDATE rooms SET state=?').run(JSON.stringify(old))
  const {room:before}=await send({...a,op:'draft',game:1,round:1,move:{card:'blunt'}})
  await Promise.all([launch(),launch(),launch()])
  await send({...a,op:'chat',text:'接招！'})
  await send({...a,op:'emote',kind:'bing'})
  const {room:r,now}=await send({...b,op:'poll',version:before.version})
  assert.equal(r.eggs.length,3)
  assert.equal(new Set(r.eggs.map(e=>e.id)).size,3)
  assert.ok(r.eggs.every(e=>e.at===now && e.player===host.room.me && e.target===target))
  assert.equal(JSON.stringify(r).includes('blunt'),false)
  assert.equal((await send({...a,op:'poll'})).room.draft.card,'blunt')
  assert.equal(r.chats[0].text,'接招！')
  assert.equal(r.emotes[0].kind,'bing')
  assert.equal(r.sounds[0].kind,'bing')
  assert.equal((await send({op:'create'})).room.eggs?.length??0,0)
  for(let i=0;i<30;i++)await launch()
  wait(3999)
  const {room:latest}=await send({...b,op:'poll'})
  assert.equal(latest.eggs.length,32)
  assert.deepEqual(latest.eggs.slice(0,2),r.eggs.slice(1))
  assert.deepEqual(latest.emotes,r.emotes)
  assert.deepEqual(latest.sounds,r.sounds)
  assert.deepEqual(latest.chats,r.chats)
  wait(1)
  assert.deepEqual((await send({...b,op:'poll',version:latest.version})).room.eggs,[])
})

test('eggs never retarget a weapon, hurt players or let a teammate be targeted',async t=>{
  const {send,a,b,host,guest,sqlite}=await pair(t)
  const third=await send({op:'join',code:a.code,avatar:2})
  const A=host.room.me, B=guest.room.me, C=third.room.me
  const launch=(target,extra={})=>send({...a,op:'emote',kind:'egg',target,...extra})
  await send({...a,op:'start'})
  for (const target of [A,'unknown',null,undefined,[B]]) await assert.rejects(launch(target),failure(400))
  await assert.rejects(launch(B,{game:99}),failure(409))
  await assert.rejects(launch(B,{clip:'AAA='}),failure(400))
  for (const seat of [a,b,member(third)]) await send({...seat,op:'play',game:1,round:1,move:{card:seat===a?'blunt':'charge'}})
  const {room:before}=await send({...a,op:'target',round:1,game:1,target:B})
  const {room:after}=await launch(C)
  assert.equal(after.phase,'target')
  assert.equal(after.eggs[0].target,C)
  assert.equal(recipient(after.mine),B)
  for (const key of ['players','scores','publicMoves','mine','ready','until']) assert.deepEqual(after[key],before[key])
  const state=JSON.parse(sqlite.prepare('SELECT state FROM rooms').get().state)
  state.players[2].team=state.players[0].team
  sqlite.prepare('UPDATE rooms SET state=?').run(JSON.stringify(state))
  await assert.rejects(launch(C),failure(400))
})

test('a rematch or returning to the lobby clears airborne eggs',async t=>{
  const {send,a,guest,sqlite}=await pair(t)
  await send({...a,op:'start',games:3})
  for(const op of ['next','lobby']){
    const {room}=await send({...a,op:'emote',kind:'egg',target:guest.room.me})
    assert.equal(room.eggs.length,1)
    const state=JSON.parse(sqlite.prepare('SELECT state FROM rooms').get().state)
    state.phase='over'
    sqlite.prepare('UPDATE rooms SET state=?').run(JSON.stringify(state))
    assert.deepEqual((await send({...a,op})).room.eggs,[])
  }
})

test('room broadcasts three distinct duoCombo slots and uses their final destinations',async t=>{
  const {send,a,b,host,guest,wait}=await pair(t)
  const third=await send({op:'join',code:a.code,avatar:2})
  const c=member(third)
  const [A,B,C]=[host,guest,third].map(s=>s.room.me)
  const play=(seat,round,card)=>send({...seat,op:'play',game:1,round,move:{card}})
  const poll=async seat=>(await send({...seat,op:'poll'})).room
  await send({...a,op:'start'})
  for(const round of [1,2,3]){
    for(const seat of [a,b,c])await play(seat,round,'charge')
    wait(3300)
    await poll(a)
  }
  await play(a,4,'duoCombo')
  await play(b,4,'reflect')
  await play(c,4,'duck')
  const aim=(targets,seq)=>send({...a,op:'target',game:1,round:4,targets,seq})
  await aim([C,'',B],1)
  assert.deepEqual((await poll(b)).publicMoves[A].targets,[C,'',B])
  await aim([C,B,B],2)
  assert.deepEqual((await poll(c)).publicMoves[A].targets,[C,B,B])
  wait(4999)
  await aim([C,C,B],3)
  wait(1)
  for(const seat of [a,b,c]){
    const r=await poll(seat)
    assert.equal(r.history[0].moves[A].card,'duoCombo')
    assert.deepEqual(r.history[0].moves[A].targets,[C,C,B])
    assert.deepEqual(r.history[0].kills,{[A]:2})
    assert.deepEqual(r.players.map(p=>p.hp),[1,0,0])
    assert.equal(r.players[0].energy,2.5)
  }
})

for (const card of ['charge','loan']) {
  test('stored drone vs shock on '+card+' synchronizes survival and kill credit across both seats',async t=>{
    const {send,a,b,host,guest,wait}=await pair(t)
    const play=(seat,round,card)=>send({...seat,op:'play',game:1,round,move:{card}})
    const poll=async seat=>(await send({...seat,op:'poll'})).room
    const next=async()=>{wait(3300);return poll(a)}
    await send({...a,op:'start'})
    for(const round of [1,2]){
      await play(a,round,'charge')
      await play(b,round,'charge')
      await next()
    }
    await play(a,3,'drone')
    await play(b,3,card==='charge'?'long':'charge')
    if(card==='charge')await submitTarget(send,wait,b,3,host.room.me)
    const before=(await next()).players[0]
    assert.equal(before.drone,true)
    assert.equal(before.hp,card==='charge'?.5:1)
    await play(a,4,card)
    await play(b,4,'shock')
    const result=await submitTarget(send,wait,b,4,host.room.me)
    assert.deepEqual((await poll(a)).players,result.players)
    const victim=result.players[0]
    if(card==='charge'){
      assert.deepEqual([victim.hp,victim.drone,victim.shocked],[.5,false,true])
      assert.deepEqual(result.history[0].kills,{})
      await next()
      await assert.rejects(play(a,5,'charge'),failure(400))
      await play(a,5,'blunt')
    }else{
      assert.equal(victim.hp,0)
      assert.deepEqual(result.history[0].kills,{[guest.room.me]:1})
      assert.deepEqual(result.winners,[guest.room.me])
    }
  })
}

test('mutual knife and shock cancel damage and the following attack lock for both seats',async t=>{
  const {send,a,b,host,guest,wait}=await pair(t)
  const play=(seat,round,card)=>send({...seat,op:'play',game:1,round,move:{card}})
  await send({...a,op:'start'})
  for(const seat of [a,b])await play(seat,1,'charge')
  wait(3300)
  await send({...a,op:'poll'})
  await play(a,2,'knife')
  await play(b,2,'shock')
  await send({...a,op:'target',game:1,round:2,target:guest.room.me})
  const result=await submitTarget(send,wait,b,2,host.room.me)
  assert.deepEqual((await send({...a,op:'poll'})).room.players,result.players)
  assert.deepEqual(result.players.map(p=>[p.hp,p.energy,p.shocked]),[[1,.5,false],[1,0,false]])
  assert.deepEqual(result.history[0].kills,{})
  wait(3300)
  await send({...a,op:'poll'})
  for(const seat of [a,b])await play(seat,3,'charge')
})

for(const [card,victimHP,gain] of [['charge',.5,.5],['loan',0,2],['armor',1,.5]]){
  test('both seats see the correct clip result against '+card,async t=>{
    const {send,a,b,host,guest,wait}=await pair(t)
    const play=(seat,round,card)=>send({...seat,op:'play',game:1,round,move:{card}})
    await send({...a,op:'start'})
    const round=card==='armor'?3:2
    for(let i=1;i<round;i++){
      for(const seat of [a,b])await play(seat,i,'charge')
      wait(3300)
      await send({...a,op:'poll'})
    }
    await play(b,round,card)
    await play(a,round,'clip')
    const result=await submitTarget(send,wait,a,round,guest.room.me)
    const peer=(await send({...b,op:'poll'})).room
    assert.deepEqual(peer.players,result.players)
    // Compare the JSON each client receives, excluding unassigned optional fields.
    assert.equal(JSON.stringify(peer.history),JSON.stringify(result.history))
    assert.equal(result.players[0].energy,round-1+gain)
    assert.equal(result.players[1].hp,victimHP)
    assert.deepEqual(result.history[0].kills,card==='loan'?{[host.room.me]:1}:{})
    assert.match(result.history[0].logs.join(' '),/夹中/)
  })
}

test('gun vs shock is half damage to shock only, with no lock next round for either seat',async t=>{
  const {send,a,b,host,guest,wait}=await pair(t)
  const play=(seat,round,card)=>send({...seat,op:'play',game:1,round,move:{card}})
  await send({...a,op:'start'})
  for(const seat of [a,b])await play(seat,1,'charge')
  wait(3300)
  await send({...a,op:'poll'})
  await play(a,2,'gun')
  await play(b,2,'shock')
  await send({...a,op:'target',game:1,round:2,target:guest.room.me})
  const r=await submitTarget(send,wait,b,2,host.room.me)
  assert.deepEqual((await send({...a,op:'poll'})).room.players,r.players)
  assert.deepEqual(r.players.map(p=>[p.hp,p.shocked]),[[1,false],[.5,false]])
  assert.deepEqual(r.history[0].kills,{})
  wait(3300)
  await send({...a,op:'poll'})
  for(const seat of [a,b])await play(seat,3,'charge')
})
