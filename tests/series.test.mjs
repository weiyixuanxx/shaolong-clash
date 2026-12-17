import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {registerHooks} from 'node:module';
import {DatabaseSync} from 'node:sqlite';

const hooks = registerHooks({
  resolve: (s, ctx, next) => next(['./engine','./social'].includes(s) ? s+'.ts' : s, ctx)
});
const {handleRoom, RoomError} = await import('../lib/room.ts');
hooks.deregister();
const status = n => err => err instanceof RoomError && err.status === n;

async function table(t, size = 2) {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  const dir = new URL('../drizzle/', import.meta.url);
  for (const file of readdirSync(dir).filter(s => s.endsWith('.sql')).sort())
    sqlite.exec(readFileSync(new URL(file, dir), 'utf8'));
  const db = {prepare(sql) {
    const stmt = sqlite.prepare(sql);
    return {bind: (...args) => ({
      first: async () => stmt.get(...args),
      run: async () => ({meta: stmt.run(...args)})
    })};
  }};
  let now = 123456789, code;
  const ids = [], tokens = [];
  async function act(i, op, args = {}) {
    const {room, token} = await handleRoom(db, {op, code, token:tokens[i], ...args}, () => now);
    if (token) {ids[i] = room.me; tokens[i] = token; code = room.code;}
    return room;
  }
  for (let i = 0; i < size; i++) await act(i, i ? 'join' : 'create', {avatar:i});

  // Simultaneous card submissions and simultaneous readers race to commit each transition.
  async function turn(game, round, ...moves) {
    await Promise.all(moves.map((m, i) => m && act(i, 'play', {game, round,
      move:{card:typeof m === 'string' ? m : m[0]}})));
    let before = await act(0, 'poll');
    if (before.phase === 'target') {
      assert.equal(before.until - now,5000);
      await Promise.all(moves.map((m, i) => Array.isArray(m) &&
        act(i,'target',{game,round,target:ids[m[1]]})));
      const aimed = await act(0,'poll');
      assert.equal(aimed.phase,'target');
      assert.equal(aimed.until,before.until);
      now = aimed.until;
      before = await act(0,'poll');
    }
    assert.equal(before.phase, 'reveal');
    now = before.until;
    const views = await Promise.all(ids.map((_, i) => act(i, 'poll')));
    for (const r of views) assert.deepEqual(r.scores, views[0].scores);
    return views[0];
  }
  return {ids, act, turn};
}

test('Series preserves scores, rejects stale moves, settles each game once and ranks tied points by winning HP', async t => {
  const {act, turn, ids:[a,b]} = await table(t);
  for (const games of [0,2,10,'3']) await assert.rejects(act(0,'start',{games}),status(400));
  const start = await act(0,'start',{games:3});
  assert.deepEqual([start.game,start.games],[1,3]);
  await turn(1,1,'charge',['blunt',0]);
  const first = await turn(1,2,['gun',1],'charge');
  assert.equal(first.phase,'over');
  assert.deepEqual(first.scores[a],{points:3,wins:1,draws:0,hp:.75,last:3});
  assert.equal(first.scores[b].points,0);
  assert.deepEqual(first.mvps,[]);
  await assert.rejects(act(1,'next'),status(403));
  await assert.rejects(act(0,'start'),status(409));
  const second = await act(0,'next',{game:1});
  assert.deepEqual([second.game,second.round,second.scores[a].points,second.scores[a].last],[2,1,3,0]);
  assert.ok(second.players.every(p => p.hp === 1 && p.energy === 0));
  await assert.rejects(act(0,'play',{game:1,round:1,move:{card:'duck'}}),status(409));
  assert.deepEqual((await act(1,'poll')).ready,[]);
  await turn(2,1,'charge','charge');
  const tied = await turn(2,2,'charge',['gun',0]);
  assert.deepEqual(tied.scores[b],{points:3,wins:1,draws:0,hp:1,last:3});
  assert.deepEqual(tied.mvps,[]);
  await act(0,'next',{game:2});
  for (let i = 1; i <= 3; i++) await turn(3,i,'charge','charge');
  const final = await turn(3,4,['cannon',1],['cannon',0]);
  assert.deepEqual(final.results,[
    {game:1,rounds:2,winners:[a]}, {game:2,rounds:2,winners:[b]}, {game:3,rounds:4,winners:[]}
  ]);
  assert.deepEqual(final.scores[a],{points:4,wins:1,draws:1,hp:.75,last:1});
  assert.deepEqual(final.scores[b],{points:4,wins:1,draws:1,hp:1,last:1});
  assert.deepEqual(final.mvps,[b]);
  assert.deepEqual((await act(1,'join')).scores,final.scores);
  await assert.rejects(act(0,'next'),status(409));
  const rematch = await act(0,'start',{games:1});
  assert.deepEqual([rematch.game,rematch.games,rematch.results,rematch.mvps],[1,1,[],[]]);
  assert.ok(Object.values(rematch.scores).every(s => s.points === 0));
});

test('Revived teammates both win and share MVP on an exact tie', async t => {
  const {act,turn,ids:[a,b,c]} = await table(t,3);
  await act(0,'start',{games:1});
  await turn(1,1,'charge','charge','charge');
  await turn(1,2,['gun',1],'charge','charge');
  await turn(1,3,'charge',null,['revive',1]);
  const final = await turn(1,4,'charge','charge',['gun',0]);
  assert.deepEqual(new Set(final.mvps),new Set([b,c]));
  assert.deepEqual([a,b,c].map(id => final.scores[id].points),[0,3,3]);
});

test('A departed seat keeps its score under bot control; the new host can continue the series', async t => {
  const {act,turn,ids:[a,b]} = await table(t);
  await act(0,'start',{games:3});
  await turn(1,1,'charge','charge');
  await turn(1,2,['gun',1],'charge');
  await act(0,'leave');
  const second = await act(1,'next');
  assert.equal(second.host,b);
  assert.equal(second.game,2);
  assert.equal(second.players.find(p => p.id === a).bot,true);
  assert.equal(second.scores[a].points,3);
});

test('Returning to the lobby between games clears the unfinished series', async t => {
  const {act,turn} = await table(t);
  await act(0,'start',{games:5});
  await turn(1,1,'charge','charge');
  await turn(1,2,['gun',1],'charge');
  const lobby = await act(0,'lobby');
  assert.deepEqual([lobby.phase,lobby.game,lobby.results,lobby.mvps],['lobby',0,[],[]]);
  assert.ok(Object.values(lobby.scores).every(s => s.points === 0));
});
