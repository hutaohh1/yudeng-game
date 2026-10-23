const assert=require('node:assert/strict');
const {Game,ROOMS}=require('../src/chapter.js');
const STEP=1/120;
function step(game,seconds){for(let i=0;i<Math.round(seconds/STEP);i++)game.update(STEP);}

// Residents at work should breathe and look around without sliding around their posts.
for(const room of ['workshop','teahouse','lockhouse']){
  const game=new Game();game.enter(room,false);game.player.x=1200;
  const workers=game.npcs.filter(a=>['craftsman','teacher','tea_woman'].includes(a.id));
  const homes=workers.map(a=>a.x);step(game,45);
  assert.deepEqual(workers.map(a=>a.x),homes,room+': workers stay at their posts');
}

// Walking has real pauses, limited acceleration, planted turns, and safe boundaries.
for(const room of ['ferry','bellroof','reedbank']){
  const game=new Game();game.enter(room,false);game.player.x=1200;
  const actor=game.npcs.find(a=>a.id==='ferryman');
  let idle=0,moving=0,turns=0,previousX=actor.x,previousV=0,previousFace=actor.face;
  for(let i=0;i<120/STEP;i++){
    game.update(STEP);
    const speed=(actor.x-previousX)/STEP;
    assert.ok(Number.isFinite(actor.walkPhase),room+': distance-driven gait');
    assert.ok(Math.abs(speed)<=31,room+': unhurried walking speed');
    assert.ok(Math.abs(speed-previousV)<=1.3,room+': gradual starts and stops');
    assert.ok(actor.x>=actor.roamMin-.01&&actor.x<=actor.roamMax+.01,room+': stays on safe ground');
    if(actor.face!==previousFace){turns++;assert.ok(Math.abs(previousV)<.6&&Math.abs(speed)<1.1,room+': stops before turning');}
    if(Math.abs(speed)<.1)idle++;else moving++;
    previousX=actor.x;previousV=speed;previousFace=actor.face;
  }
  assert.ok(idle>1200&&moving>1200,room+': alternates walking and stopping');
  assert.ok(turns>0&&turns<25,room+': occasional deliberate turns');
}

// Hysteresis keeps the conversation target steady when the player is near the boundary.
const near=new Game(),npc=near.npcs.find(a=>a.id==='ferryman');
near.player.x=npc.x-140;step(near,1);
assert.equal(npc.attending,true);const stopped=npc.x;
for(let i=0;i<240;i++){near.player.x=npc.x-(i%2?150:165);near.update(STEP);}
assert.ok(Math.abs(npc.x-stopped)<.1,'no start/stop jitter at the approach boundary');
const facing=npc.face;
for(let i=0;i<240;i++){near.player.x=npc.x+(i%2?8:-8);near.update(STEP);}
assert.equal(npc.face,facing,'small player movements do not flip the actor');
near.player.x=npc.x+100;step(near,.5);assert.equal(npc.face,1,'turns to the player after planting feet');
near.running=false;const frozen=npc.x;step(near,2);assert.equal(npc.x,frozen,'pause stops walking');

// The rooftop rescue walks to the edge, falls under gravity, and lands before counting.
const rescue=new Game();rescue.enter('lowstreet',false);
rescue.flags.elder_helped=true;rescue.flags.child_helped=true;
let airborne=false,landed=false;
for(let i=0;i<900;i++){
  rescue.update(STEP);const child=rescue.npcs.find(a=>a.id==='child');
  if(child.grounded===false)airborne=true;
  if(airborne&&child.grounded&&child.y===610)landed=true;
  assert.ok(child.y<=610,'rescue stays above the street');
}
assert.ok(airborne&&landed,'child descends and lands instead of gliding diagonally');
assert.ok(rescue.flags.elder_arrived&&rescue.flags.child_arrived,'both residents reach the gathering point');
console.log(JSON.stringify({passed:true,groups:5,rooms:Object.keys(ROOMS).length}));
