import assert from 'node:assert/strict';
import {cardData,time,depth,clip} from '../js/finfolk-next/site/web-main/lib/session-card.js';
const data=cardData({dives:Array.from({length:500},(_,i)=>({depthMetres:i%9,durationSeconds:i,restSeconds:120}))});
assert.equal(data.dives.length,500);assert.equal(data.remaining,494);
assert.deepEqual(data.deepest.map(d=>d.number),[9,18,27,36,45,54]);
assert.equal(data.dives[499].restSeconds,null);
assert.deepEqual(cardData({}).deepest,[]);assert.equal(time(null),'—');assert.equal(time(0),'0:00');assert.equal(time(75),'1:15');assert.equal(depth(0),'0 m');assert.equal(depth(null),'—');assert.equal(clip('abcde',4),'abc…');
const mixed=cardData({dives:[{depthMetres:null},{depthMetres:0},{depthMetres:12},{depthMetres:12}]});assert.deepEqual(mixed.deepest.map(d=>d.number),[3,4,2,1]);
console.log('SESSION_CARD_PASS');
