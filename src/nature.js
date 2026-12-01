(function(){'use strict';let ctx,model,images,frames,particles,speaker;const ROOMS=window.YuCore.ROOMS;
  const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  let lastModel=null,lastPlayer=null,lastDeaths=0,lastTime=0,runPhase=0,climbPhase=0;
  const follower={x:0,groundY:0,face:1,distance:0,samples:[],wasAirborne:false,landing:0};
  function pivot(f){const p=f.pivot||[.5,1];return[p[0]<=1?p[0]*f.rect[2]:p[0],p[1]<=1?p[1]*f.rect[3]:p[1]];}
  function drawFrame(id,x,y,scale=1,flip=false,alpha=1){const f=frames[id];if(!f)return;const [sx,sy,sw,sh]=f.rect,im=images[f.file];if(!im)return;const [px,py]=pivot(f);ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);if(flip)ctx.scale(-1,1);ctx.drawImage(im,sx,sy,sw,sh,-px*scale,-py*scale,sw*scale,sh*scale);ctx.restore();}
  function drawFit(id,x,y,w,h,alpha=1){const f=frames[id];if(!f)return;const [sx,sy,sw,sh]=f.rect;if(!images[f.file])return;ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(images[f.file],sx,sy,sw,sh,x-w/2,y-h,w,h);ctx.restore();}
  function roundRect(x,y,w,h,r=6){
    ctx.beginPath();
    ctx.moveTo(x+r,y);
    ctx.arcTo(x+w,y,x+w,y+h,r);
    ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r);
    ctx.arcTo(x,y,x+w,y,r);
    ctx.closePath();
  }
  function glowing(x,y,color='#e5bc68',radius=24){const g=ctx.createRadialGradient(x,y,0,x,y,radius);g.addColorStop(0,color+'b0');g.addColorStop(1,color+'00');ctx.fillStyle=g;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);}
  function sign(x,y,text){if(!text)return;ctx.save();ctx.font='12px "Microsoft YaHei", sans-serif';ctx.textAlign='center';const w=ctx.measureText(text).width+24;const near=Math.abs(model.player.x-x)<230&&Math.abs(model.player.y-y)<280;ctx.globalAlpha=near?1:.67;ctx.fillStyle='#11272be0';roundRect(x-w/2,y-22,w,28,3);ctx.fill();ctx.strokeStyle='#b3955a55';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#e5d4ac';ctx.fillText(text,x,y-3);ctx.restore();}
  function surfaceMaterial(){return({workshop:'wood',grain:'wood',reedbank:'earth',bellroof:'roof',lowstreet:'wet',channel:'wet',lockhouse:'wet',sluice:'wet'})[model.room]||'stone';}
  // Crop the final repeat instead of stretching a complete texture into every ledge.
  function texturedStrip(id,x,y,w,h,alpha=1){const f=frames[id];if(!f||!images[f.file])return;const [sx,sy,sw,sh]=f.rect,unit=sw/sh*h;ctx.save();ctx.globalAlpha=alpha;for(let a=0;a<w;a+=unit){const dw=Math.min(unit,w-a);ctx.drawImage(images[f.file],sx,sy,sw*dw/unit,sh,x+a,y,dw,h);}ctx.restore();}
  function groundShadow(x,y,w=25,alpha=.3){ctx.save();ctx.fillStyle=`rgba(3,15,18,${alpha})`;ctx.beginPath();ctx.ellipse(x,y+2,w,5,0,0,TAU);ctx.fill();ctx.restore();}
  function platformSupport(o,material){
    const r=ROOMS[model.room],base=r.ground.find(g=>o.x+o.w/2>=g.x&&o.x+o.w/2<=g.x+g.w),floor=base?base.y:710;
    if(material==='root'||material==='rock')return;
    ctx.save();ctx.globalAlpha=.63;ctx.strokeStyle=material==='roof'?'#2d393a':'#3a3327';ctx.lineWidth=8;
    for(const x of [o.x+18,o.x+o.w-18]){ctx.beginPath();ctx.moveTo(x,o.y+18);ctx.lineTo(x,Math.min(floor+20,o.y+175));ctx.stroke();ctx.strokeStyle='#ac95663d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-2,o.y+21);ctx.lineTo(x-2,Math.min(floor+20,o.y+175));ctx.stroke();ctx.strokeStyle=material==='roof'?'#2d393a':'#3a3327';ctx.lineWidth=8;}
    ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(o.x+20,o.y+22);ctx.lineTo(o.x+Math.min(90,o.w*.42),o.y+76);ctx.moveTo(o.x+o.w-20,o.y+22);ctx.lineTo(o.x+o.w-Math.min(90,o.w*.42),o.y+76);ctx.stroke();ctx.restore();
  }
  function drawSurface(o,day){
    const material=surfaceMaterial(),earth=material==='earth',wood=material==='wood',roof=material==='roof';
    ctx.save();ctx.beginPath();ctx.rect(o.x,o.y-1,o.w,Math.max(o.h,20)+1);ctx.clip();ctx.fillStyle=earth?'#353c2d':wood?'#302c26':day?'#3d5148':'#1b323c';ctx.fillRect(o.x,o.y,o.w,o.h);
    const art=frames['terrain_'+material]?'terrain_'+material:earth?'rock_ledge':wood?'wood_dock':roof?'tile_roof':'stone_middle';
    texturedStrip(art,o.x,o.y-2,o.w,earth?96:wood?70:roof?75:108,.94);
    if(wood){ctx.strokeStyle='#ac8b5350';ctx.lineWidth=1;for(let x=o.x+18;x<o.x+o.w;x+=36){ctx.beginPath();ctx.moveTo(x,o.y+2);ctx.lineTo(x+3,o.y+17);ctx.stroke();}ctx.fillStyle='#1c2422';ctx.fillRect(o.x,o.y+47,o.w,9);}
    const shade=ctx.createLinearGradient(0,o.y+36,0,Math.min(740,o.y+150));shade.addColorStop(0,'#0a1e2700');shade.addColorStop(1,'#091c28ed');ctx.fillStyle=shade;ctx.fillRect(o.x,o.y,o.w,o.h);
    // Broken mortar and scattered wet highlights stop long banks reading as one repeated stamp.
    for(let i=0;i<Math.ceil(o.w/75);i++){const x=o.x+i*75+Math.sin(i*8.3)*15;ctx.strokeStyle=earth?'#9f9a674d':day?'#e6d6a543':'#93bdba38';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,o.y+2);ctx.lineTo(x+22+(i%3)*10,o.y+2);ctx.stroke();if(material==='wet'){ctx.fillStyle='#8cc8c211';ctx.beginPath();ctx.ellipse(x+21,o.y+9,18+(i%4)*4,2,0,0,TAU);ctx.fill();}}
    ctx.restore();ctx.strokeStyle=day?'#c5c2978c':'#9eb2a67c';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(o.x,o.y+.5);ctx.lineTo(o.x+o.w,o.y+.5);ctx.stroke();
  }
  function drawPlatform(o,day){let art=o.art||'wood_dock';if(art==='wood_dock'&&['teahouse','bellroof','lowstreet'].includes(model.room))art='tile_roof';if(art==='wood_dock'&&model.room==='reedbank')art='rock_ledge';const material=art==='branch_platform'?'root':art==='rock_ledge'?'rock':art==='tile_roof'?'roof':'wood';platformSupport(o,material);const h=material==='root'?45:material==='rock'?56:material==='roof'?54:44;ctx.save();ctx.beginPath();ctx.rect(o.x-4,o.y-2,o.w+8,h+7);ctx.clip();texturedStrip(frames['terrain_'+material]?'terrain_'+material:art,o.x-4,o.y-2,o.w+8,h,.98);ctx.restore();ctx.strokeStyle=day?'#d8c893ba':'#a2bea691';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(o.x+3,o.y+.5);ctx.lineTo(o.x+o.w-3,o.y+.5);ctx.stroke();}
  function drawWater(x,y,w,depth,time){if(depth<=0||w<=0)return;ctx.save();ctx.beginPath();ctx.rect(x,y,w,depth);ctx.clip();const fill=ctx.createLinearGradient(0,y,0,y+Math.max(1,depth));fill.addColorStop(0,'#376467c7');fill.addColorStop(1,'#092d39f0');ctx.fillStyle=fill;ctx.fillRect(x,y,w,depth);for(let i=0;i<9;i++){ctx.strokeStyle=i===0?'#abc9bd9c':'#719c9440';ctx.lineWidth=i===0?1.5:1;ctx.beginPath();for(let j=0;j<=w;j+=9){const yy=y+i*9+Math.sin(j*.03+time*1.2+i*.7)*(i?1.1:1.9);j===0?ctx.moveTo(x+j,yy):ctx.lineTo(x+j,yy);}ctx.stroke();}const l=model.lampPoint();if(l.x>x-80&&l.x<x+w+80){for(let i=0;i<12;i++){const width=(25+i*4)*(1+Math.sin(time*1.7+i)*.2);ctx.strokeStyle=`rgba(224,191,119,${.14*(1-i/12)})`;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(l.x-width*.5+Math.sin(time+i)*5,y+7+i*6);ctx.lineTo(l.x+width*.5+Math.sin(time+i)*5,y+7+i*6);ctx.stroke();}}ctx.restore();}
  function phaseFrame(action,index,progress){
    const start=action.phaseStarts[index],count=action.phaseStarts[index+1]-start;
    const duration=action.durationMs;
    let total=0;
    for(let i=start;i<start+count;i++)total+=duration[i];
    let remaining=progress*total;
    for(let i=start;i<start+count-1;i++){
      remaining-=duration[i];
      if(remaining<0)return action.frames[i];
    }
    return action.frames[start+count-1];
  }
  function gaitFrame(action,cycles){
    const count=action.keyFrames.length;
    const phase=(cycles%1+1)%1*count;
    const index=Math.floor(phase);
    return phaseFrame(action,index,phase-index);
  }
  function airFrame(action,velocity,limits,first){
    let phase=0;
    while(phase<limits.length-2&&velocity>=limits[phase+1])phase++;
    const from=limits[phase],to=limits[phase+1];
    return phaseFrame(action,first+phase,(velocity-from)/(to-from));
  }
  function actorFrame(){
    const p=model.player,t=p.animationTime,actions=window.YuCharacterArt.animations;
    const state=model.lamp?'azhao_unlit_':'azhao_carry_';
    const jump=actions[state+'jump'];
    if(model.shadeControl)return 'azhao_pull';
    if(p.attack>0){
      const action=actions[state+'attack'];
      const total=action.durationMs.reduce((sum,ms)=>sum+ms,0);
      let elapsed=clamp(1-p.attack/.36,0,1)*total;
      for(let index=0;index<action.frames.length-1;index++){
        elapsed-=action.durationMs[index];
        if(elapsed<0)return action.frames[index];
      }
      return action.frames.at(-1);
    }
    if(p.climbing)return gaitFrame(actions.azhao_climb,climbPhase/actions.azhao_climb.keyFrames.length);
    if(p.landingTimer>.02)return p.landingTimer>.082?phaseFrame(jump,6,(.16-p.landingTimer)/.078):phaseFrame(jump,7,0);
    if(p.invincible>.9){
      const cels=actions.azhao_hurt.frames;
      return cels[clamp(Math.floor((1.5-p.invincible)/.6*(cels.length-1))+1,1,cels.length-1)];
    }
    if(!p.onGround)return airFrame(jump,p.vy,[-820,-525,-400,-160,185,730],1);
    if(Math.abs(p.vx)>45){
      return gaitFrame(actions[model.lamp?'azhao_unlit_walk':'azhao_carry_run'],runPhase);
    }
    return gaitFrame(actions[state+'idle'],t/.96);
  }
  function environment(t,foreground=false){
    const r=ROOMS[model.room],day=r.day,room=model.room,water=['ferry','reedbank','grain','ending','lowstreet'].includes(room);
    ctx.save();
    if(!foreground){
      // Narrow drifting layers keep the painted background legible without moving collision art.
      if(!day){const fog=ctx.createLinearGradient(0,385,0,645);fog.addColorStop(0,'#779fa700');fog.addColorStop(.6,'#6e8f990d');fog.addColorStop(1,'#759faa00');ctx.fillStyle=fog;ctx.fillRect(0,385,1280,260);}
      if(day){ctx.save();ctx.globalCompositeOperation='screen';const sun=ctx.createRadialGradient(1050,90,20,1050,90,700);sun.addColorStop(0,'#e8c68c15');sun.addColorStop(1,'#f4d6a100');ctx.fillStyle=sun;ctx.fillRect(0,0,1280,650);ctx.restore();}
      if(water&&room!=='lowstreet')drawWater(0,677,1280,43,t);
    }else{
      for(let i=0;i<16;i++){const x=(i*197.31+t*(4+i%3)+Math.sin(t*.24+i)*17)%1320-20,y=130+(i*67.3)%440+Math.sin(t*.65+i*1.3)*14;ctx.globalAlpha=(day?.18:.28)*(1+Math.sin(t*.8+i))*.5;ctx.fillStyle=day?'#f1dfb9':'#cddab4';ctx.beginPath();ctx.ellipse(x,y,i%3===0?2:1,i%3===0?.7:1,t*.2,0,TAU);ctx.fill();}
      ctx.globalAlpha=1;
      if(room==='reedbank'||room==='ferry'||room==='grain'||room==='ending'){
        const shift=(model.player.x-640)*-.013;
        for(const side of [0,1])for(let i=0;i<10;i++){const x=side?1275-i*5+shift:i*5+shift,y=720,h=40+(i*23)%82,sway=Math.sin(t*1.2+i*.35)*7;ctx.strokeStyle=i%3?'#162d2cbd':'#52635080';ctx.lineWidth=i%3?2:1;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.sin(i)*12,y-h*.6,x+sway,y-h);ctx.stroke();if(i%2===0){ctx.strokeStyle='#6d715080';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+sway,y-h);ctx.lineTo(x+sway+2,y-h-11);ctx.stroke();}}
      }
    }
    ctx.restore();
  }
  function drawActor(t){const p=model.player,id=actorFrame(),f=frames[id];if(!f)return;
    // A frame's foot pivot remains on the collision surface; running changes stride, never base size.
    const desired=f.displayHeight||(id.includes('land')?106:id.includes('run_')||id.includes('walk_')?121:id.includes('pull')?116:id.includes('jump')||id.includes('fall')?119:126),scale=desired/f.rect[3];
    const alpha=p.invincible>0&&Math.floor(t*10)%2===0?.45:1;const speed=Math.abs(p.vx),ground=p.onGround;
    groundShadow(p.x,p.y,ground?24:17,ground?.35:.14);ctx.save();ctx.translate(p.x,p.y);
    const moving=ground&&speed>45,lean=model.shadeControl&&model.shadeMoving?Math.sin(model.shadeMotion*.065)*.013:moving?clamp(p.vx/285,-1,1)*.018:0;
    ctx.rotate(lean);const land=p.landingTimer>0?Math.sin(p.landingTimer/.16*Math.PI)*.038:0;ctx.scale(1+land,1-land);
    const breath=!f.displayHeight&&!moving&&ground&&!model.shadeControl?Math.sin(t*2)*.27:0;
    drawFrame(id,0,breath,scale,p.face<0,alpha);ctx.restore();
    if(!model.lamp){const l=model.lampPoint();glowing(l.x,l.y,'#f1c573',ground?18:15);}
  }
  function drawFollower(p,time,dt){
    const airborne=!p.onGround&&!p.climbing&&!model.shadeControl;
    const oldX=follower.x,targetX=clamp(p.x-72*p.face,32,1248);
    follower.x+=(targetX-follower.x)*(1-Math.exp(-dt*8));
    const dx=follower.x-oldX,moving=Math.abs(dx)>dt*16;

    // Keep the arc from the physics update and give the companion time to plant before following.
    const samples=follower.samples,followTime=time-.076;
    samples.push({time,y:p.y,vy:p.vy,airborne,grounded:p.onGround});
    while(samples.length>1&&samples[1].time<=followTime)samples.shift();
    const pose=samples[0],next=samples[1]||pose;
    const mix=next.time>pose.time?clamp((followTime-pose.time)/(next.time-pose.time),0,1):0;
    const y=pose.airborne?pose.y+(next.y-pose.y)*mix:pose.y;
    const firstAirborne=pose.airborne&&!follower.wasAirborne;
    if(pose.airborne){
      follower.landing=0;
    }else{
      follower.landing=follower.wasAirborne&&pose.grounded ? .185 : Math.max(0,follower.landing-dt);
      if(pose.grounded)follower.groundY=y;
      if(moving){
        follower.face=Math.sign(dx);
        follower.distance+=Math.abs(dx);
      }else{
        follower.distance=0;
      }
    }
    follower.wasAirborne=pose.airborne;
    const actions=window.YuCharacterArt.animations,jump=actions.qiliang_follow_jump;
    let id='qiliang_stand';
    if(pose.airborne){
      const velocity=next.airborne?pose.vy+mix*(next.vy-pose.vy):pose.vy;
      id=firstAirborne&&velocity<-535?phaseFrame(jump,1,0):airFrame(jump,velocity,[-820,-535,-150,128,720],1);
    }else if(pose.grounded&&airborne&&p.vy<0){
      const launch=samples.find(sample=>sample.airborne);
      id=phaseFrame(jump,0,(time-launch.time)/.076);
    }else if(follower.landing>0){
      id=follower.landing>.085?phaseFrame(jump,5,(.185-follower.landing)/.10):phaseFrame(jump,6,0);
    }else if(moving){
      const gait=actions.qiliang_walk;
      id=gaitFrame(gait,follower.distance/gait.stride);
    }
    const f=frames[id];
    if(!f)return;
    groundShadow(follower.x,pose.airborne?follower.groundY:y,15,pose.airborne?.11:.22);
    drawFrame(id,follower.x,y,(f.displayHeight||97)/f.rect[3],follower.face<0,.94);
  }
  function drawParticles(){
    for(const a of particles){
      ctx.save();
      if(a.kind==='land'){
        const life=Math.max(0,1-(.6-a.time)/.19);
        if(life>0){
          const age=1-life;
          ctx.globalAlpha=life*.64;
          ctx.fillStyle='#c5ad7e';
          for(let i=0;i<6;i++){
            const side=i%2?-1:1;
            ctx.fillRect(a.x+side*(7+i*2+age*(16+i*2)),a.y-2-Math.sin(age*Math.PI)*(2+i%3),3+i%2,1);
          }
        }
      }else{
        const age=1-a.time/.6;
        ctx.globalAlpha=Math.max(0,a.time/.6);
        ctx.fillStyle=a.kind==='water'?'#98d7cd':a.kind==='hit'?'#ebc77c':'#b1d8c1';
        for(let i=0;i<7;i++){
          const angle=i*TAU/7;
          ctx.fillRect(a.x+Math.cos(angle)*age*55,a.y+Math.sin(angle)*age*35,3,3);
        }
      }
      ctx.restore();
    }
  }
  function renderScene(time,dt){
    if(!model)return;const r=ROOMS[model.room],p=model.player;ctx.clearRect(0,0,1280,720);
    const bg=images[r.bg];if(bg){const targetRatio=1280/720,naturalRatio=bg.width/bg.height;let sx=0,sy=0,sw=bg.width,sh=bg.height;if(naturalRatio>targetRatio){sw=bg.height*targetRatio;sx=(bg.width-sw)/2;}else{sh=bg.width/targetRatio;sy=(bg.height-sh)*.4;}ctx.drawImage(bg,sx,sy,sw,sh,-13-(p.x-640)*.013,-7,1306,734);}else{ctx.fillStyle='#193239';ctx.fillRect(0,0,1280,720);}
    ctx.fillStyle=r.day?'#142a352b':'#03182752';ctx.fillRect(0,0,1280,720);const haze=ctx.createLinearGradient(0,200,0,720);haze.addColorStop(0,'#07202a00');haze.addColorStop(1,'#0b202bd0');ctx.fillStyle=haze;ctx.fillRect(0,0,1280,720);environment(time);
    for(const g of r.ground)drawSurface(g,r.day);for(const o of r.platforms)drawPlatform(o,r.day);
    for(const g of r.groups||[]){const state=model.group(g.id),d=state.human&&g.humanDraw?g.humanDraw:g.draw;if(state.human){drawFit(g.human,d.x,d.y,d.w,d.h);if(g.humanRect.oneWay){ctx.strokeStyle='#d7c18b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(g.humanRect.x,g.humanRect.y);ctx.lineTo(g.humanRect.x+g.humanRect.w,g.humanRect.y);ctx.stroke();}}else{if(g.wild==='water_strip'){drawWater(g.humanRect.x,Math.min(640,g.humanRect.y+30),g.humanRect.w,90,time);}else drawFit(g.wild,d.x,d.y,d.w,d.h);for(const o of g.wildPlatforms)drawPlatform(o,false);}
      glowing(g.anchor[0],g.anchor[1],state.human?'#ddb66b':'#8cbdb0',18);ctx.strokeStyle=state.pending?'#e5c68e99':state.human?'#d8b77488':'#8fc6b588';ctx.lineWidth=1;ctx.beginPath();ctx.arc(g.anchor[0],g.anchor[1],6,0,Math.PI*2);ctx.stroke();}
    for(const o of r.objects){groundShadow(o.x,o.y,Math.min(45,o.w*.35),.2);drawFit(o.id,o.x,o.y,o.w,o.h);}
    if(model.room==='town'){glowing(890,330,'#e9cb7f',model.flags.ledger_found?0:26);if(!model.flags.ledger_found)drawFit('old_contract',890,345,48,38);sign(930,220,'账册木匣');}
    if(model.room==='courtyard'){sign(40,375,'离岸灯柱');sign(340,375,'桥边灯柱');sign(1080,290,'屋顶 → 旧河道');drawFit('river_diagram',150,555,110,60);}
    if(model.room==='channel'){
      drawFit('river_diagram',240,590,150,80);drawFit('water_gauge',565,642,35,155);
      const wy=636-model.waterLevel*128;drawWater(570,wy,240,640-wy,time);
      if(!model.flags.old_contract_found){drawFit('old_contract',640,625,66,45,model.waterLevel>.12?.4:1);glowing(640,605,'#edc781',model.waterLevel>.12?8:22);}
      drawWaterFlow(time);sign(1090,385,'高处可绕行');
    }
    if(model.room==='grain'){if(!model.carryGrain&&!model.flags.grain_moved)drawFit('grain_sacks',990,590,110,95);sign(150,425,model.flags.grain_moved?'存粮已上船':'撤离船');sign(990,440,'过冬的粮');}
    if(model.room==='sluice'){sign(340,380,'左岸灯柱');sign(760,380,'河中灯柱');drawFit(model.flags.sluice_open?'sluice_open':'sluice_closed',1235,610,90,230);drawFit('lever',1140,370,65,70);glowing(1140,330,'#e4c485',22);drawFit(model.flags.ladder_deployed?'escape_ladder':'escape_ladder_folded',1100,model.flags.ladder_deployed?610:365,86,model.flags.ladder_deployed?260:100);sign(905,588,'墙脚矮道');}
    if(r.shade)drawShade(time);
    if(model.room==='altar'){sign(260,360,model.flags.low_street_evacuated?'居民已撤离':'渡口撤离钟');}
    for(const post of r.posts){groundShadow(post.x,post.y,22,.34);drawFit('lantern_post',post.x,post.y,78,205);if(model.lamp&&model.lamp.id===post.id){drawFit('lantern_on',post.x+12,post.y-126,28,52);glowing(post.x+12,post.y-148,'#ecc578',62+Math.sin(time*3.1)*2);}else glowing(post.x+6,post.y-155,'#b6be98',13);}
    if(!r.day){const l=model.lampPoint(),radius=model.lightRadius();const light=ctx.createRadialGradient(l.x,l.y,20,l.x,l.y,radius);light.addColorStop(0,'#ffe5a32c');light.addColorStop(.55,'#eac97c0c');light.addColorStop(1,'#e4bf7400');ctx.fillStyle=light;ctx.fillRect(l.x-radius,l.y-radius,radius*2,radius*2);drawShadow(l,radius);if(r.groups&&r.groups.length){ctx.strokeStyle='#efdaa51c';ctx.lineWidth=1;ctx.setLineDash([2,18]);ctx.beginPath();ctx.arc(l.x,l.y,radius,0,TAU);ctx.stroke();ctx.setLineDash([]);}}
    for(const a of model.npcs||[])drawNPC(a,time,speaker);
    if(model.room==='ending'&&model.plan==='fast')drawFit('grain_sacks',605,590,65,50,.45);
    const e=model.enemy;
    if(e&&e.hp>0){
      const {river_beast_attack:attack,river_beast_walk:walk}=window.YuCharacterArt.animations;
      let id;
      if(e.state==='windup')id=phaseFrame(attack,0,1-e.timer/.7);
      else if(e.state==='lunge')id=phaseFrame(attack,1,(1-e.timer/.42)*.85);
      else if(e.state==='recover')id=phaseFrame(attack,2,1-e.timer/(e.invincible>0?1.1:1));
      else id=gaitFrame(walk,time*1.5);
      const frame=frames[id];
      drawFrame(id,e.x,e.y,frame.displayHeight/frame.rect[3],e.dir<0,e.invincible>0?.68:1);
      if(e.state==='windup'){
        ctx.strokeStyle='#d99669';ctx.lineWidth=2;ctx.beginPath();ctx.arc(e.x,e.y-50,35,0,Math.PI*2);ctx.stroke();
      }
      ctx.fillStyle='#071d24';ctx.fillRect(e.x-25,e.y-87,50,4);
      ctx.fillStyle='#92b8a5';ctx.fillRect(e.x-25,e.y-87,50*e.hp/3,4);
    }
    drawFollower(p,time,dt);
    drawExtra(time);drawActor(time);
    if(model.carryGrain)drawFit('grain_sacks',p.x+10*p.face,p.y-30,48,55);
    drawParticles();
    if(model.flowTimer>0)drawWater(0,650-model.flowTimer*8,1280,100,time);environment(time,true);
    const v=ctx.createRadialGradient(640,390,260,640,390,850);v.addColorStop(0,'#03121c00');v.addColorStop(1,'#03121c77');ctx.fillStyle=v;ctx.fillRect(0,0,1280,720);
    const next=r.interactions.find(i=>i.id==='exit'||i.id==='boat');if(next){ctx.fillStyle='#f0cf88';ctx.font='25px serif';ctx.textAlign='center';ctx.fillText(model.room==='grain'?'‹':'›',next.x,next.y-105);}
  }
  function drawShadow(l,radius){const s=model.shadeRect();if(!s||Math.abs(l.x-(s.x+s.w/2))>radius||l.x>=s.x&&l.x<=s.x+s.w)return;const x=l.x<s.x?s.x:s.x+s.w,a={x,y:s.y},b={x,y:s.y+s.h};const extend=p=>{const d=Math.hypot(p.x-l.x,p.y-l.y),v=(radius+180)/d;return{x:l.x+(p.x-l.x)*v,y:l.y+(p.y-l.y)*v};};const aa=extend(a),bb=extend(b);ctx.save();ctx.beginPath();ctx.arc(l.x,l.y,radius+25,0,Math.PI*2);ctx.clip();ctx.fillStyle='#03151c68';ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.lineTo(bb.x,bb.y);ctx.lineTo(aa.x,aa.y);ctx.closePath();ctx.fill();ctx.strokeStyle='#b8cfb538';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(aa.x,aa.y);ctx.moveTo(b.x,b.y);ctx.lineTo(bb.x,bb.y);ctx.stroke();ctx.restore();}
  function wheel(x,y,r,angle){ctx.save();ctx.translate(x,y);ctx.rotate(angle);const metal=ctx.createRadialGradient(-r*.3,-r*.35,1,0,0,r);metal.addColorStop(0,'#617071');metal.addColorStop(.55,'#263c40');metal.addColorStop(1,'#17292e');ctx.fillStyle=metal;ctx.strokeStyle='#ae9664';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.fill();ctx.stroke();ctx.strokeStyle='#615d48';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,r*.73,0,TAU);ctx.stroke();ctx.strokeStyle='#b49d70';for(let a=0;a<TAU;a+=Math.PI/3){ctx.beginPath();ctx.moveTo(Math.cos(a)*r*.2,Math.sin(a)*r*.2);ctx.lineTo(Math.cos(a)*r*.7,Math.sin(a)*r*.7);ctx.stroke();}ctx.fillStyle='#d0b67b';ctx.beginPath();ctx.arc(0,0,Math.max(2,r*.17),0,TAU);ctx.fill();ctx.restore();}
  function drawWinch(x,y,active){groundShadow(x,y,29,.3);drawFit('hoist_winch',x,y,68,79);ctx.save();const angle=model.shadeMotion*.055;wheel(x+10,y-34,14,angle);ctx.translate(x+10,y-34);ctx.rotate(angle);ctx.strokeStyle='#bda376';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(17,0);ctx.stroke();ctx.fillStyle='#604434';ctx.fillRect(14,-4,7,8);ctx.restore();if(active){glowing(x+10,y-34,'#e7c079',19);sign(x,y-100,model.shadeControl.axis==='height'?'W / S 升降 · E 松手':'A / D 移动 · E 松手');}}
  function drawShade(time){const s=ROOMS[model.room].shade,y=model.shadeY+s.h,lo=s.positions[0]-s.w/2-10,hi=s.positions[s.positions.length-1]+s.w/2+10,rail=y+9;
    ctx.save();if(model.room==='courtyard'){ctx.strokeStyle='#243334';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(lo,262);ctx.lineTo(hi,262);ctx.stroke();ctx.strokeStyle='#9a845a77';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(lo,259);ctx.lineTo(hi,259);ctx.stroke();ctx.strokeStyle='#6f69528c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(195,557);ctx.lineTo(195,268);ctx.lineTo(lo,268);ctx.lineTo(lo,rail);ctx.stroke();wheel(195,268,9,-model.shadeY*.065);}
    ctx.strokeStyle='#142629';ctx.lineWidth=9;ctx.beginPath();ctx.moveTo(lo,rail);ctx.lineTo(hi,rail);ctx.stroke();ctx.strokeStyle='#aa9561';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(lo,rail-3);ctx.lineTo(hi,rail-3);ctx.stroke();ctx.strokeStyle='#697877';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(lo,rail+3);ctx.lineTo(hi,rail+3);ctx.stroke();
    for(const x of [lo,hi]){ctx.fillStyle='#6a6143';ctx.fillRect(x-5,rail-16,10,26);if(model.room==='courtyard'){ctx.strokeStyle='#ac96618c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,270);ctx.lineTo(x,rail);ctx.stroke();wheel(x,270,8,model.shadeMotion*.045);}}
    for(let i=0;i<s.positions.length;i++){const x=s.positions[i],near=Math.abs(model.shadeX-x)<10;ctx.fillStyle=near?'#e3bc75':'#617975';ctx.fillRect(x-3,rail+5,6,8);ctx.font='11px serif';ctx.textAlign='center';ctx.fillText(['一','二','三','四','五'][i],x,rail+27);}
    // A visible return loop links the stationary hand winch to the moving carriage.
    ctx.strokeStyle='#8d7b52';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(s.control[0]+10,s.control[1]-32);ctx.lineTo(s.control[0]+10,rail-18);ctx.lineTo(hi,rail-18);ctx.lineTo(hi,rail-8);ctx.lineTo(lo,rail-8);ctx.lineTo(lo,rail-18);ctx.lineTo(model.shadeX,rail-18);ctx.stroke();
    wheel(lo,rail-13,7,model.shadeMotion*.07);wheel(hi,rail-13,7,model.shadeMotion*.07);ctx.restore();
    drawFit('shade_panel',model.shadeX,y,s.w,s.h);ctx.save();ctx.strokeStyle='#101f25aa';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(model.shadeX-s.w*.35,y-5);ctx.lineTo(model.shadeX+s.w*.35,y-5);ctx.stroke();for(const dx of [-s.w*.32,s.w*.32])wheel(model.shadeX+dx,y+1,7,model.shadeMotion/7);ctx.restore();
    drawWinch(s.control[0],s.control[1],model.shadeControl&&model.shadeControl.axis==='horizontal');if(!model.shadeControl)sign(s.control[0],s.control[1]-85,'横移绞盘');
  }
  function drawWaterFlow(time){const states=[model.group('water_inlet').human,model.group('water_outlet_a').human,model.group('water_outlet_b').human];sign(350,265,'上游 · '+(states[0]?'封石':'来水'));sign(670,415,'下游一 · '+(states[1]?'堵':'通'));sign(760,488,'下游二 · '+(states[2]?'堵':'通'));ctx.save();const paths=[[[350,415],[560,460],[640,550]],[[660,550],[670,570],[830,610]],[[640,625],[760,625],[830,625]]];for(let i=0;i<paths.length;i++){const points=paths[i];ctx.strokeStyle=states[i]?'#8ba19855':'#7fc9c9bb';ctx.lineWidth=states[i]?1:3;ctx.setLineDash(states[i]?[3,5]:[10,9]);ctx.lineDashOffset=-time*24;ctx.beginPath();points.forEach(([x,y],n)=>n?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();if(!states[i]){const [x,y]=points[2];ctx.setLineDash([]);ctx.fillStyle='#abd9d2';ctx.beginPath();ctx.moveTo(x+5,y);ctx.lineTo(x-5,y-4);ctx.lineTo(x-5,y+4);ctx.fill();}}ctx.restore();}

  const nameMap={ferryman:'周叔',grain_keeper:'禾婶',teacher:'沈先生',child:'阿绫',tea_woman:'茶婆',craftsman:'陈墨',old_man:'老严',dupo_idle:'渡婆'};
  function drawNPC(a,t,speaking){
    const talking=!!speaking&&speaking===nameMap[a.id],base=a.id==='porter'?'grain_keeper':a.id;
    const gait=window.YuCharacterArt.animations[base+'_walk'];
    const walking=!talking&&Math.abs(a.walk)>.05&&gait;
    const airborne=a.grounded===false&&gait;
    const distance=(a.walkPhase||0)/TAU*42;
    const id=airborne?phaseFrame(gait,3,0):walking?gaitFrame(gait,distance/gait.stride):base;
    const f=frames[id],idle=frames[base];
    if(!f||!idle||!images[f.file])return;
    const height=idle.displayHeight||120,scale=(f.displayHeight||height)/f.rect[3];
    groundShadow(a.x,a.y,height*.17,airborne?.10:.3);
    ctx.save();
    ctx.translate(a.x,a.y);
    if(!walking&&!airborne){
      const breath=Math.sin(t*(talking?3:1.8)+(a.phase||0))*(talking?.006:.003);
      const turn=a.turnTo&&a.turnTimer>0?1-(1-clamp(a.turnTimer/.2,0,1))*.10:1;
      ctx.scale(turn,1+breath);
    }
    drawFrame(id,0,0,scale,a.face<0,.98);
    ctx.restore();
    if(nameMap[a.id]&&Math.abs(model.player.x-a.x)<155&&Math.abs(model.player.y-a.y)<110)sign(a.x,a.y-height-12,nameMap[a.id]);
  }
  function drawExtra(t){const id=model.room,p=model.player;
    if(id==='teahouse'){if(!model.flags.kite_found){drawFit('old_contract',970,348,38,35);ctx.strokeStyle='#b97554';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(970,348);ctx.quadraticCurveTo(985,360+Math.sin(t)*7,967,385);ctx.stroke();}sign(980,280,'屋檐上的纸鸢');for(let i=0;i<3;i++){ctx.strokeStyle='#dfd6bd44';ctx.beginPath();ctx.moveTo(910+i*8,480);ctx.quadraticCurveTo(900+Math.sin(t+i)*7,462,910+i*9,438);ctx.stroke();}}
    if(id==='workshop'){drawFit('old_contract',680,560,58,42);drawFit('lantern_on',940,560,34,67);drawFit('cargo_crate',1090,590,78,62);sign(680,490,'借石收据');sign(940,455,'试灯芯');sign(1090,495,'证据案');}
    if(id==='lockhouse'){drawFit('river_diagram',710,485,350,225);const {PIPES,pipePorts}=window.YuCore;const trace=model.tracePipes();PIPES.forEach((v,i)=>{const x=608+v.x*85,y=290+v.y*85;drawFit('route_stone',x,y+30,82,82);ctx.lineWidth=10;ctx.lineCap='round';ctx.strokeStyle=trace.path.includes(i)?'#79bcca':'#43565c';for(const port of pipePorts(v,model.pipeRotations[i])){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+[0,1,0,-1][port]*27,y+[-1,0,1,0][port]*27);ctx.stroke();}glowing(x,y,'#91c4bc',7);});sign(710,230,'分水石 · 转中井会带动回水弯');}
    if(id==='lowstreet'){drawWater(0,606,1280,100,t);for(let i=0;i<60;i++){const x=(i*131+t*65)%1280,y=(i*53+t*290)%720;ctx.strokeStyle='#adc4ca33';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-7,y+20);ctx.stroke();}sign(1110,505,'高街 · 人数清点');}
    if(id==='bellroof'){for(const [x,label]of [[800,'屋檐'],[900,'浪'],[1000,'山']]){ctx.save();ctx.translate(x,230);ctx.rotate(Math.sin(t*2+x)*.028);drawFit('warning_bell',0,25,70,106);ctx.restore();sign(x,170,label);}sign(160,480,'值守牌');}
    if(id==='reedbank'){if(!model.flags.new_rope)drawFit('ferryman_rope',760,365,50,45);sign(760,280,'干闸索');drawFit('river_diagram',1110,590,90,76);sign(1110,470,'旧水痕');}
    if(id==='courtyard'){drawWinch(195,590,model.shadeControl&&model.shadeControl.axis==='height');if(!model.shadeControl)sign(195,470,'升降绳轮');}
    if(id==='sluice'){drawFit('hydraulic_stand',1165,370,108,93);sign(1180,230,'旧闸传动台');}
  }
  function render(c,m,time,ims,pts,sp){
    ctx=c;model=m;images=ims;frames=window.YU_ASSETS.frames;particles=pts||[];speaker=sp;
    const p=m.player,dt=clamp(time-lastTime,0,.05);
    if(lastModel!==m||lastPlayer!==p||lastDeaths!==m.deaths){
      runPhase=0;climbPhase=0;
      Object.assign(follower,{x:clamp(p.x-72*p.face,32,1248),groundY:p.y,face:p.face,distance:0,samples:[],wasAirborne:false,landing:0});
      lastModel=m;lastPlayer=p;lastDeaths=m.deaths;
    }
    lastTime=time;
    if(p.onGround)runPhase+=dt*Math.abs(p.vx)/(model.lamp?111:142);
    if(p.climbing)climbPhase-=dt*p.vy/17;
    renderScene(time,dt);
  }
  function portrait(c,name,time){const id={阿照:'azhao_idle_0',七两:'qiliang_idle',周叔:'ferryman',禾婶:'grain_keeper',沈先生:'teacher',阿绫:'child',茶婆:'tea_woman',陈墨:'craftsman',老严:'old_man',渡婆:'dupo_command'}[name]||'qiliang_idle';const f=window.YU_ASSETS.frames['portrait_'+id]||window.YU_ASSETS.frames[id];if(!f||!images||!images[f.file])return;const [sx,sy,w,h]=f.rect;c.clearRect(0,0,150,190);c.save();c.beginPath();c.rect(0,0,150,190);c.clip();const halo=c.createRadialGradient(78,85,8,78,85,110);halo.addColorStop(0,'#d4b57421');halo.addColorStop(1,'#d4b57400');c.fillStyle=halo;c.fillRect(0,0,150,190);const portraitAsset=!!window.YU_ASSETS.frames['portrait_'+id],cropH=portraitAsset?h:h*.68,scale=Math.max(136/w,182/cropH);c.translate(75,9+Math.sin(time*1.7)*.35);c.drawImage(images[f.file],sx,sy,w,cropH,-w*scale/2,0,w*scale,cropH*scale);c.restore();}
  function fitting(c,id,x,y,w,h){const f=window.YU_ASSETS.frames[id];if(!f||!images||!images[f.file])return;const [sx,sy,sw,sh]=f.rect;c.drawImage(images[f.file],sx,sy,sw,sh,x,y,w,h);}
  window.Nature={render,portrait,fitting};})();
