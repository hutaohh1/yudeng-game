(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.YuCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const W = 1280, H = 720;
  const PHYSICS = { speed: 285, acceleration: 3200, brake: 3700, gravity: 2300, jump: 820, fallMultiplier: 1.55, coyote: .11, buffer: .13 };
  const floor = (x, y, w, h = 160) => ({ x, y, w, h });
  const ledge = (x, y, w, art = 'wood_dock') => ({ x, y, w, h: 22, oneWay: true, art });
  const ROOMS = {
    ferry: { name: '渡口', subtitle: '一纸收灯令', bg: 'town_day.png', day: true, spawn: [100, 590], checkpoint: [100,590], ground: [floor(0,590,1280)], platforms: [ledge(700,520,180,'stone_middle')], posts: [],
      actors: [{ id:'ferryman', x:360, y:590, scale:.26 }], objects: [{ id:'town_lamp', x:750, y:520, w:110, h:155 }],
      interactions: [{id:'ferryman', x:360,y:590,label:'与周叔交谈'},{id:'exit',x:1180,y:590,label:'前往镇中'}] },
    town: { name:'河镇 · 粮仓街', subtitle:'被堵住的水口', bg:'town_day.png', day:true, spawn:[100,590], checkpoint:[100,590], ground:[floor(0,590,1280)],
      platforms:[ledge(520,520,130,'stone_steps'),ledge(650,450,140,'wood_dock'),ledge(790,385,260,'wood_dock')], posts:[], actors:[{id:'grain_keeper',x:340,y:590,scale:.24}],
      objects:[{id:'grain_sacks',x:470,y:590,w:95,h:78},{id:'cargo_crate',x:890,y:385,w:70,h:55}],
      interactions:[{id:'keeper',x:340,y:590,label:'与禾婶交谈'},{id:'ledger',x:890,y:385,label:'查看梁上的木匣'},{id:'exit',x:1170,y:590,label:'进入夜间的后院'}] },
    courtyard: { name:'后院 · 归山', subtitle:'第一谜 · 桥与树的两难', bg:'town_night.png', lightRadius:480, spawn:[100,590], checkpoint:[100,590], ground:[floor(0,590,420),floor(700,590,580)],
      platforms:[ledge(930,350,350,'tile_roof')], posts:[{id:'post_courtyard_far',x:40,y:590},{id:'post_courtyard',x:340,y:590}], actors:[], objects:[],
      shade:{positions:[230,545,850],y:315,w:80,h:220,control:[250,590]},
      groups:[{id:'courtyard_bridge',anchor:[560,600],human:'stone_bridge',wild:'water_strip',humanRect:{x:420,y:590,w:280,h:24,oneWay:true},wildPlatforms:[],draw:{x:560,y:625,w:300,h:110}},
        {id:'wall_tree',anchor:[780,440],human:'courtyard_wall',wild:'willow_tree',humanRect:floor(700,300,170,290),wildPlatforms:[ledge(650,520,155,'branch_platform'),ledge(745,440,150,'branch_platform'),ledge(835,360,150,'branch_platform')],draw:{x:800,y:590,w:330,h:340}}],
      interactions:[{id:'shade',x:250,y:590,label:'握住横移绞盘'},{id:'inspect',x:150,y:590,label:'查看晒板旁的刻字'},{id:'exit',x:1160,y:350,label:'沿屋顶进入旧河道'}] },
    channel: { name:'粮仓地下 · 旧河道', subtitle:'第二谜 · 水往哪里走', bg:'granary.png', lightRadius:300, spawn:[105,640],checkpoint:[105,640],ground:[floor(0,640,1280)],
      platforms:[ledge(820,560,120,'rock_ledge'),ledge(925,475,135,'branch_platform'),ledge(1100,555,110,'rock_ledge')],posts:[{id:'post_channel_far',x:40,y:640},{id:'post_channel',x:520,y:640},{id:'post_channel_right',x:1040,y:640}],actors:[],objects:[],
      shade:{positions:[280,620,960],y:290,w:100,h:300,control:[465,640]},
      groups:[{id:'water_inlet',anchor:[350,340],human:'water_seal_closed',wild:'water_seal_open',humanRect:floor(305,300,90,110),wildPlatforms:[],draw:{x:350,y:410,w:125,h:140}},
        {id:'water_outlet_a',anchor:[670,500],human:'water_seal_closed',wild:'water_seal_open',humanRect:floor(615,555,90,85),wildPlatforms:[],draw:{x:670,y:640,w:130,h:145}},
        {id:'water_outlet_b',anchor:[760,535],human:'water_seal_closed',wild:'water_seal_open',humanRect:floor(725,565,70,75),wildPlatforms:[],draw:{x:760,y:640,w:125,h:120}}],
      enemy:{x:1090,y:640,min:960,max:1190},
      interactions:[{id:'inspect',x:240,y:640,label:'查看旧河道刻图'},{id:'shade',x:465,y:640,label:'握住横移绞盘'},{id:'contract',x:640,y:640,label:'查看河龛中的旧契'},{id:'exit',x:1210,y:640,label:'前往河坛'}] },
    altar: { name:'河坛',subtitle:'人和河，都要讲清楚',bg:'town_night.png',spawn:[100,590],checkpoint:[100,590],ground:[floor(0,590,1280)],platforms:[],posts:[],
      actors:[{id:'dupo_idle',x:845,y:590,scale:.31},{id:'ferryman',x:470,y:590,scale:.24}],objects:[{id:'town_lamp',x:260,y:590,w:110,h:170}],
      interactions:[{id:'bell',x:260,y:590,label:'敲响渡口的撤离钟'},{id:'dupo',x:845,y:590,label:'与渡婆商议'},{id:'exit',x:1170,y:590,label:'前往水闸'}] },
    grain: {name:'临河粮台',subtitle:'可选任务 · 把粮带回来',bg:'town_night.png',spawn:[120,590],checkpoint:[120,590],ground:[floor(0,590,450),floor(730,590,550)],platforms:[],posts:[{id:'post_grain',x:335,y:590}],actors:[],
      groups:[{id:'grain_bridge',anchor:[590,585],human:'stone_bridge',wild:'water_strip',humanRect:{x:450,y:590,w:280,h:24,oneWay:true},wildPlatforms:[],draw:{x:590,y:625,w:300,h:110}}],
      objects:[{id:'ferry_boat',x:130,y:600,w:225,h:100}],
      interactions:[{id:'grain',x:990,y:590,label:'搬起过冬的存粮'},{id:'deposit',x:160,y:590,label:'把粮放上撤离船'},{id:'exit',x:60,y:590,label:'返回水闸'}] },
    sluice: {name:'旧水闸',subtitle:'第三谜 · 把退路留下',bg:'granary.png',lightRadius:620,spawn:[110,610],checkpoint:[110,610],ground:[floor(0,610,420),floor(675,610,605)],
      platforms:[ledge(1030,370,250,'wood_dock')],posts:[{id:'post_sluice_left',x:340,y:610},{id:'post_sluice_right',x:760,y:610}],actors:[],objects:[],
      shade:{positions:[250,805,1060],y:285,w:80,h:225,control:[240,610]},
      groups:[{id:'final_bridge',anchor:[545,575],human:'stone_bridge',wild:'water_strip',humanRect:{x:420,y:610,w:255,h:24,oneWay:true},wildPlatforms:[],draw:{x:545,y:645,w:280,h:115}},
        {id:'final_wall',anchor:[905,455],human:'courtyard_wall',wild:'willow_tree',humanRect:floor(840,290,150,220),wildPlatforms:[ledge(805,535,140,'branch_platform'),ledge(885,455,155,'branch_platform'),ledge(975,375,130,'branch_platform')],draw:{x:925,y:610,w:290,h:350},humanDraw:{x:915,y:510,w:150,h:220}},
        {id:'gate_machine',anchor:[1190,335],radius:220,human:'waterwheel',wild:'hanging_roots',humanRect:floor(1160,285,60,60),wildPlatforms:[],draw:{x:1190,y:345,w:86,h:95}}],
      interactions:[{id:'shade',x:240,y:610,label:'握住横移绞盘'},{id:'inspect',x:150,y:610,label:'查看闸台修缮记录'},{id:'ladder',x:1100,y:370,label:'放下折叠梯'},{id:'lever',x:1140,y:370,label:'检查并操作闸机'}] },
    ending: {name:'河镇 · 天将明',subtitle:'河有归路，人有灯火',bg:'town_day.png',day:true,spawn:[130,590],checkpoint:[130,590],ground:[floor(0,590,1280)],platforms:[],posts:[],
      actors:[{id:'dupo_idle',x:840,y:590,scale:.29},{id:'grain_keeper',x:590,y:590,scale:.23},{id:'ferryman',x:1050,y:590,scale:.25}],objects:[{id:'town_lamp',x:375,y:590,w:115,h:175},{id:'ferry_boat',x:1140,y:610,w:240,h:100}],
      interactions:[{id:'ending_dupo',x:840,y:590,label:'与渡婆告别'},{id:'boat',x:1085,y:590,label:'登船 · 完成第一章'}] }
  };
  const HINTS = {
    ferry:['先和渡口的周叔说话，再向右进镇。'],
    town:['禾婶知道粮仓扩建的事。','木匣放在右侧高台，沿三段台阶跳上去。','取得账册后，从右侧灯门进入夜间。'],
    courtyard:['桥和院墙都随灯光变化。先观察晒板旁的刻字。','离岸的灯柱照不到桥；桥边的灯柱又会照到院墙。试着给高处留一片阴影。','把灯挂在桥边灯柱，回到横移绞盘按 E 握住，按 A/D 将板移动到中间刻线，松键停住，再按 E 松手。低处桥心保持亮，高处院墙进入阴影。过桥后沿古柳登屋顶。'],
    channel:['刻图上的箭头标出上游、河龛和两段下游。水尺会告诉你变化。','河龛要露出来，需要上游不再进水，且两段下游都畅通。亮处的封石堵水，暗处恢复水道。','灯挂在中间灯柱，在左侧横移绞盘按 E 握住，按 D 把板移到中间刻线，再按 E 松手。上游留在亮处，下游两段在板后阴影中。等水尺降下，再取旧契。'],
    altar:['带着旧契和渡婆交谈，查明双方违约的地方。','先敲响左侧撤离钟，再回到渡婆身边商议开闸方案。'],
    grain:['搬粮需要空出双手。先把灯挂好。','左侧灯柱能照住中间的桥。','把灯挂在左岸，再过桥抱起右岸粮袋，带回左侧渡船。'],
    sluice:['先查看修缮记录。登台和操作闸机，需要不同的灯位。','登台要让桥亮、树暗；闸机需要近处的光。灯太远时，必须回去取，先留一条固定退路。','灯挂左岸，用横移绞盘把遮光板移到中间刻线，再按 E 松手，沿古柳登台。先放下右侧折叠梯，再返回灯柱取灯；从墙下矮道走到梯旁，按住 W 或 ↑ 攀爬，提灯操作闸机。'],
    ending:['走向右侧渡船，与周叔交谈，完成这一章。']
  };
  const SCRIPT = {
    ferryman:[['周叔','姑娘，渡口今晚不走人。水昨天进了我家灶台。'],['阿照','我先看灯。真要搬，也得先给大家找好落脚的地方。'],['七两','先别签收灯文书。少一页旧契，账可对不上。']],
    keeper:[['禾婶','仓里是全镇过冬的粮。你让我拆墙，总得告诉我往哪儿搬。'],['阿照','墙先不拆。扩建时的图纸，还留着吗？'],['禾婶','右边梁上的木匣。里头还有去年的欠账。']],
    ledger:[['七两','这里画着一道水口。新仓的墙，正好压在它上面。'],['阿照','灯变弱，也许不是因为灯油不够。先去后院看看。']],
    contract:[['阿照','旧契写着：留水路三丈，夜不侵民居。'],['七两','封住水路的账，和突然淹屋的账，都要有人认。']],
    du:[['渡婆','人把河口封了，却怪水找上门。'],['阿照','堵河的人要拆墙。可你明知道会淹屋，也该先说一声。'],['渡婆','说过。河岸边的刻石，早被拿去垫了仓脚。'],['七两','那就换个大家都听得见的法子。别再拿一条街试水。'],['渡婆','先把低街的人带走。我压住上游。余下的，今晚说清。']],
    bell:[['周叔','钟一响，我就带低街的人往高处去。'],['阿照','家家都查一遍。人齐了，再动水闸。'],['周叔','都已经到高台了。现在可以和渡婆商量开闸。']],
    safe:[['阿照','先搬粮，再开闸。给我们一点时间，水路还给你。'],['渡婆','可以。今夜我压住上游。此后涨水，我先敲渡口的钟。']],
    fast:[['阿照','人已撤出，先开旧闸救灯。粮仓的损失，我会如实写进报告。'],['渡婆','我只催水，不催你忘掉这些账。']],
    deposit:[['阿照','粮都到船上了。现在去开闸。'],['七两','搬粮的灯油，也要记上。以后这里的灯，得有人管。']],
    lever:[['阿照','人已经撤走，河道也查清了。开闸！'],['七两','这次写修复完成。该花多少、谁帮了忙，都写上。']],
    farewell:[['渡婆','河口留着，人家就留着。'],['阿照','刻石要放在人人看得见的地方。新的约定，也要让大家知道。']]
  };
  const rect = p => ({ x:p.x-17, y:p.y-86, w:34, h:86 });
  const overlaps = (a,b) => a.x < b.x+b.w && a.x+a.w>b.x && a.y<b.y+b.h && a.y+a.h>b.y;
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const approach = (v,to,by) => v<to?Math.min(to,v+by):Math.max(to,v-by);
  // Segment/rectangle intersection is shared by every light-driven mechanism.
  function rayBlocked(a,b,r){let lo=0,hi=1;for(const [origin,delta,min,max] of [[a.x,b.x-a.x,r.x,r.x+r.w],[a.y,b.y-a.y,r.y,r.y+r.h]]){if(Math.abs(delta)<.0001){if(origin<min||origin>max)return false;}else{let x=(min-origin)/delta,y=(max-origin)/delta;if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>hi)return false;}}return hi>.001&&lo<.999;}

  class Game {
    constructor(saved=null) {
      this.flags={};this.visitedRooms=[];this.room='ferry';this.seconds=0;this.deaths=0;this.events=[];this.running=true;this.held={};this.pressed={};this.jumpBuffer=0;this.coyote=0;this.dropTime=0;this.lamp=null;this.carryGrain=false;this.groupStates={};this.flowTimer=0;this.stepTimer=0;this.plan=null;
      if(saved && saved.version===3 && Object.hasOwn(ROOMS,saved.room)){
        this.flags=saved.flags&&typeof saved.flags==='object'&&!Array.isArray(saved.flags)?Object.fromEntries(Object.entries(saved.flags).filter(([,v])=>typeof v==='boolean')):{};
        this.room=saved.room;this.seconds=Number.isFinite(saved.seconds)?Math.max(0,saved.seconds):0;
        this.deaths=Number.isFinite(saved.deaths)?Math.max(0,Math.floor(saved.deaths)):0;
        this.plan=['safe','fast'].includes(saved.plan)?saved.plan:null;
        this.visitedRooms=Array.isArray(saved.visitedRooms)?[...new Set(saved.visitedRooms.filter(id=>typeof id==='string'&&Object.hasOwn(ROOMS,id)))]:[];
      }
      this.enter(this.room,false);
    }
    emit(type,data={}) {this.events.push({type,...data});}
    drain(){const a=this.events;this.events=[];return a;}
    snapshot(){return {version:3,room:this.room,flags:{...this.flags},visitedRooms:this.visitedRooms.slice(),plan:this.plan,seconds:this.seconds,deaths:this.deaths};}
    save(){this.emit('save',{snapshot:this.snapshot()});}
    enter(id,notify=true){
      if(!Object.hasOwn(ROOMS,id))throw new Error('Unknown room: '+id);
      this.room=id;if(!this.visitedRooms.includes(id))this.visitedRooms.push(id);const r=ROOMS[id];this.player={x:r.spawn[0],y:r.spawn[1],vx:0,vy:0,onGround:true,face:1,hp:4,invincible:0,attack:0,attackHit:false,animationTime:0};
      this.lamp=null;this.carryGrain=false;this.groupStates={};this.held={};this.pressed={};this.jumpBuffer=0;this.coyote=.11;this.flowTimer=0;
      this.shadeIndex=0;this.shadeX=r.shade?r.shade.positions[0]:0;this.shadeY=r.shade?r.shade.y:0;this.shadeVelocity=0;this.shadeLiftVelocity=0;this.shadeControl=null;this.shadeMotion=0;this.shadeSound=0;this.shadeMoving=false;this.waterLevel=.7;this.waterTarget=.7;this.waterNotice='';
      this.enemy=r.enemy&&!this.flags.beast_defeated?{...r.enemy,dir:-1,hp:3,state:'patrol',timer:0,invincible:0,vx:0}:null;
      this.recomputeGroups();if(notify){this.emit('room',{name:r.name});this.save();}
    }
    press(k){if(!this.held[k]){this.pressed[k]=true;if(k==='jump'||k==='up')this.jumpBuffer=PHYSICS.buffer;}this.held[k]=true;}
    release(k){this.held[k]=false;if((k==='jump'||k==='up')&&this.player.vy<0)this.player.vy*=.46;}
    clearInput(){this.held={};this.pressed={};this.stopShadeControl(false);}
    lampPoint(){return this.lamp?{x:this.lamp.x,y:this.lamp.y-145}:{x:this.player.x+this.player.face*18,y:this.player.y-65};}
    group(id){return this.groupStates[id]||{human:false,pending:false};}
    shadeRect(){const s=ROOMS[this.room].shade;return s?{x:this.shadeX-s.w/2,y:this.shadeY,w:s.w,h:s.h}:null;}
    beginShadeControl(axis='horizontal'){
      const s=ROOMS[this.room].shade,p=this.player;if(!s)return;
      const point=axis==='height'?[195,590]:s.control;
      if(!p.onGround||Math.abs(p.y-point[1])>28||Math.abs(p.x-point[0])>65){this.emit('toast',{text:'站到绞盘前，再握住摇柄。'});return;}
      if(this.carryGrain){this.emit('toast',{text:'先放下粮袋，才能转动绞盘。'});return;}
      this.clearInput();this.jumpBuffer=0;this.shadeControl={axis,x:point[0],y:point[1]};p.vx=0;p.face=p.x>point[0]?-1:1;
      this.emit('sound',{id:'lever_pull',volume:.14});this.emit('toast',{text:axis==='height'?'握住升降轮：W / S 升降，E 松手。':'握住横移绞盘：A / D 收放拉索，E 松手。'});
    }
    stopShadeControl(notify=true){if(!this.shadeControl)return;this.shadeControl=null;this.shadeVelocity=0;this.shadeLiftVelocity=0;this.shadeMoving=false;this.jumpBuffer=0;this.player.vx=0;if(notify){this.emit('sound',{id:'lever_pull',volume:.12});this.emit('toast',{text:'棘爪已卡住，木板停在当前位置。'});}}
    updateShade(dt){const s=ROOMS[this.room].shade;if(!s)return;const c=this.shadeControl;
      if(c&&(!this.player.onGround||Math.abs(this.player.x-c.x)>90||Math.abs(this.player.y-c.y)>30))this.stopShadeControl();
      const active=this.shadeControl;
      const axis=active?active.axis:null,dir=axis==='horizontal'?(this.held.right?1:0)-(this.held.left?1:0):0,lift=axis==='height'?(this.held.down?1:0)-(this.held.up?1:0):0;
      this.shadeVelocity=approach(this.shadeVelocity,dir*115,(dir?300:850)*dt);this.shadeLiftVelocity=approach(this.shadeLiftVelocity,lift*65,(lift?190:700)*dt);
      const oldX=this.shadeX,oldY=this.shadeY;this.shadeX=Math.max(s.positions[0],Math.min(s.positions[s.positions.length-1],this.shadeX+this.shadeVelocity*dt));
      if(this.shadeX===s.positions[0]&&this.shadeVelocity<0||this.shadeX===s.positions[s.positions.length-1]&&this.shadeVelocity>0)this.shadeVelocity=0;
      if(this.room==='courtyard'){this.shadeY=Math.max(315,Math.min(445,this.shadeY+this.shadeLiftVelocity*dt));if(this.shadeY===315&&this.shadeLiftVelocity<0||this.shadeY===445&&this.shadeLiftVelocity>0)this.shadeLiftVelocity=0;}
      const moved=Math.abs(this.shadeX-oldX)+Math.abs(this.shadeY-oldY);this.shadeMoving=moved>.0001;this.shadeMotion+=(this.shadeX-oldX)+(this.shadeY-oldY);this.shadeIndex=s.positions.reduce((best,x,i)=>Math.abs(x-this.shadeX)<Math.abs(s.positions[best]-this.shadeX)?i:best,0);
      this.shadeSound-=dt;if(this.shadeMoving&&this.shadeSound<=0){this.emit('sound',{id:'footstep_wood',volume:.065});this.shadeSound=.28;}
    }
    lightRadius(){return ROOMS[this.room].lightRadius||295;}
    lit(anchor,radius=this.lightRadius(),hysteresis=0){const l=this.lampPoint(),s=this.shadeRect();return Math.hypot(l.x-anchor[0],l.y-anchor[1])<radius+hysteresis&&!(s&&rayBlocked(l,{x:anchor[0],y:anchor[1]},s));}
    recomputeGroups(){
      const r=ROOMS[this.room],l=this.lampPoint(),body=rect(this.player);
      for(const g of r.groups||[]){
        const old=this.groupStates[g.id]||{human:r.day===true,pending:false};
        const desired=r.day===true||this.lit(g.anchor,g.radius||this.lightRadius(),old.human?25:0);
        if(desired&&!old.human&&!g.humanRect.oneWay&&overlaps(body,g.humanRect)){old.pending=true;}
        else {if(old.human!==desired)this.emit('switch',{id:g.id,human:desired});old.human=desired;old.pending=false;}
        this.groupStates[g.id]=old;
      }
    }
    solids(){const r=ROOMS[this.room],a=[...r.ground,...r.platforms];for(const g of r.groups||[])a.push(...(this.group(g.id).human?[g.humanRect]:g.wildPlatforms));return a;}
    move(dt){
      const p=this.player,s=this.solids(),last=rect(p),nextX=p.x+p.vx*dt;
      p.x=nextX;let b=rect(p);
      for(const o of s){if(o.oneWay)continue;if(overlaps(b,o)){if(p.vx>0)p.x=o.x-17;else if(p.vx<0)p.x=o.x+o.w+17;p.vx=0;b=rect(p);}}
      p.x=Math.max(20,Math.min(W-20,p.x));const oldY=p.y;p.y+=p.vy*dt;p.onGround=false;b=rect(p);
      for(const o of s){
        if(o.oneWay&&p.climbing)continue;
        if(!(b.x<o.x+o.w&&b.x+b.w>o.x))continue;
        if(p.vy>=0 && oldY<=o.y+.7 && p.y>=o.y && !(o.oneWay&&this.dropTime>0)) {p.y=o.y;p.vy=0;p.onGround=true;b=rect(p);}
        else if(!o.oneWay&&p.vy<0&&oldY-86>=o.y+o.h-.7&&p.y-86<=o.y+o.h){p.y=o.y+o.h+86;p.vy=0;b=rect(p);}
      }
    }
    update(dt){
      if(!this.running)return;
      this.seconds+=dt;const p=this.player;p.animationTime+=dt;p.invincible=Math.max(0,p.invincible-dt);p.attack=Math.max(0,p.attack-dt);this.dropTime=Math.max(0,this.dropTime-dt);
      if(this.flowTimer>0){this.flowTimer-=dt;if(this.flowTimer<=0){this.flags.pact_renewed=true;this.enter('ending');}return;}
      if(this.shadeControl&&(this.pressed.jump||this.pressed.recall||this.pressed.attack))this.stopShadeControl();this.updateShade(dt);
      const direction=this.shadeControl?0:(this.held.right?1:0)-(this.held.left?1:0);if(direction)p.face=direction;
      if(this.shadeControl)this.jumpBuffer=0;
      const speed=this.carryGrain?210:PHYSICS.speed;
      p.vx=approach(p.vx,direction*speed,(direction?PHYSICS.acceleration:PHYSICS.brake)*dt);
      this.coyote=p.onGround?PHYSICS.coyote:Math.max(0,this.coyote-dt);this.jumpBuffer=Math.max(0,this.jumpBuffer-dt);
      if(this.pressed.jump&&this.held.down&&p.onGround){this.dropTime=.25;p.y+=3;this.jumpBuffer=0;this.coyote=0;}
      const onLadder=this.room==='sluice'&&this.flags.ladder_deployed&&Math.abs(p.x-1100)<40&&p.y>=365&&p.y<=612&&!direction&&this.dropTime<=0;
      if(!onLadder)p.climbing=false;
      if(onLadder&&(p.climbing||this.held.up||this.held.down)){p.climbing=true;p.vy=this.held.up?-190:this.held.down?190:0;this.jumpBuffer=0;this.coyote=0;p.onGround=false;if(p.y<=370&&this.held.up){p.y=370;p.vy=0;}if(p.y>=610&&this.held.down){p.climbing=false;p.y=610;p.vy=0;}}
      else{if(this.jumpBuffer>0&&this.coyote>0){p.vy=-PHYSICS.jump;this.jumpBuffer=0;this.coyote=0;p.onGround=false;this.emit('sound',{id:'footstep_wood',volume:.14});}p.vy+=PHYSICS.gravity*(p.vy>0?PHYSICS.fallMultiplier:1)*dt;p.vy=Math.min(p.vy,1150);}
      this.recomputeGroups();this.move(dt);
      if(onLadder&&this.held.up&&p.y<370){p.y=370;p.vy=0;p.onGround=true;}
      if(this.room==='channel')this.updateWater(dt);
      if(this.pressed.attack&&p.attack===0&&!this.carryGrain){p.attack=.36;p.attackHit=false;this.emit('sound',{id:'staff_swing',volume:.3});}
      if(this.pressed.interact)this.interact();if(this.pressed.recall)this.recall();if(this.pressed.reset)this.reset();
      this.updateEnemy(dt);
      if(p.onGround&&Math.abs(p.vx)>90){this.stepTimer-=dt;if(this.stepTimer<=0){this.stepTimer=.29;this.emit('sound',{id:['ferry','town','ending'].includes(this.room)?'footstep_stone':'footstep_wood',volume:.12});}}else this.stepTimer=0;
      if(p.y>H+60)this.reset('落水后回到了安全岸边。');
      this.pressed={};
    }
    updateEnemy(dt){
      const e=this.enemy,p=this.player;if(!e||e.hp<=0)return;e.timer-=dt;e.invincible=Math.max(0,e.invincible-dt);
      if(e.state==='patrol'){
        e.x+=e.dir*66*dt;if(e.x<e.min){e.x=e.min;e.dir=1;}if(e.x>e.max){e.x=e.max;e.dir=-1;}
        if(Math.abs(e.x-p.x)<205 && Math.abs(e.y-p.y)<75){e.state='windup';e.timer=.7;e.dir=p.x<e.x?-1:1;this.emit('toast',{text:'水兽压低身体，准备扑击。可以跳开，也能从上方绕过。'});}
      } else if(e.state==='windup'&&e.timer<=0){e.state='lunge';e.timer=.42;e.vx=e.dir*365;}
      else if(e.state==='lunge'){e.x+=e.vx*dt;e.x=Math.max(820,Math.min(1220,e.x));if(e.timer<=0){e.state='recover';e.timer=1.0;}}
      else if(e.state==='recover'&&e.timer<=0){e.state='patrol';e.timer=0;}
      const er={x:e.x-44,y:e.y-60,w:88,h:60};
      if(p.attack>.06&&p.attack<.28&&!p.attackHit&&e.invincible<=0){const ar={x:p.face>0?p.x:p.x-112,y:p.y-90,w:112,h:90};if(overlaps(ar,er)){e.hp--;p.attackHit=true;e.invincible=.42;e.state='recover';e.timer=1.1;e.x+=p.face*18;this.emit('sound',{id:'staff_hit',volume:.4});this.emit('particle',{x:e.x,y:e.y-40,kind:'hit'});if(e.hp<=0){this.flags.beast_defeated=true;this.emit('toast',{text:'水兽退回了河里。旧水口重新畅通。'});this.save();}}}
      if(e.hp>0&&e.invincible<=0&&p.invincible<=0&&overlaps(rect(p),er)){p.hp--;p.invincible=1.5;p.vx=(p.x<e.x?-1:1)*270;p.vy=-350;this.emit('sound',{id:'water_splash',volume:.35});this.emit('particle',{x:p.x,y:p.y-30,kind:'water'});if(p.hp<=0)this.reset('七两把你拉回了安全岸边。已取得的线索仍然保留。');}
    }
    waterRoute(){return this.group('water_inlet').human&&!this.group('water_outlet_a').human&&!this.group('water_outlet_b').human;}
    updateWater(dt){const inlet=this.group('water_inlet').human,a=this.group('water_outlet_a').human,b=this.group('water_outlet_b').human;this.waterTarget=!inlet?1:(!a&&!b?0:(!a||!b?.4:.7));this.waterLevel=approach(this.waterLevel,this.waterTarget,.24*dt);const state=!inlet?'上游来水：河龛水位上涨。':a&&b?'下游封堵：河龛水排不出去。':a||b?'一段下游仍堵着：水位只降了一半。':'两段下游畅通：河龛正在退水。';if(state!==this.waterNotice){this.waterNotice=state;this.emit('toast',{text:state});}}
    nearby(){
      const r=ROOMS[this.room],body={x:this.player.x,y:this.player.y-42},list=[];
      for(const p of r.posts){if(this.lamp&&this.lamp.id===p.id)list.push({...p,label:'取回灯',kind:'post'});else list.push({...p,label:'挂灯 · 改变光照位置',kind:'post'});}
      for(const i of r.interactions){
        if(i.id==='ledger'&&this.flags.ledger_found)continue;
        if(i.id==='contract'&&this.flags.old_contract_found)continue;
        if(i.id==='grain'&&(this.carryGrain||this.flags.grain_moved))continue;
        if(i.id==='deposit'&&!this.carryGrain)continue;
        if(i.id==='shade')list.push({...i,label:'握住横移绞盘 · E'});
        else if(i.id==='ladder')list.push({...i,label:this.flags.ladder_deployed?'折叠梯已放下 · 梯旁 W / ↑ 攀爬':i.label});
        else list.push(i);
      }
      return list.map(i=>({...i,d:distance(body,{x:i.x,y:i.y-42})})).filter(i=>i.d<100).sort((a,b)=>a.d-b.d)[0]||null;
    }
    talk(lines,resolve=null){this.clearInput();this.emit('dialogue',{lines,resolve});}
    interact(){
      const i=this.nearby();if(!i){this.emit('toast',{text:'靠近人物、灯柱或有微光的物件，再按 E。'});return;}
      if(i.id==='shade'){if(this.shadeControl)this.stopShadeControl();else this.beginShadeControl();return;}
      if(i.id==='inspect'){const messages={courtyard:[['七两','晒板的刻字：低处留光，树梢借阴。三处卡槽，原来不是为了晾衣裳。'],['阿照','灯照到的墙还是墙。桥不能丢，可攀爬的枝条也得留下。']],channel:[['阿照','刻图的箭头从上游进入河龛，再穿过两段下游。'],['七两','亮处封石堵水，暗处旧渠通水。水尺上有涨退痕迹。']],sluice:[['阿照','修缮记录：闸机齿轮须近灯稳形。检修梯不受归山影响，墙脚留有一条矮道。'],['七两','隔得太远，灯也收不回来。该留的退路，别等树消失了才想起。']]};this.talk(messages[this.room],this.room+'_inspected');return;}
      if(i.id==='ladder'){if(!this.flags.ladder_deployed){this.flags.ladder_deployed=true;this.emit('sound',{id:'sluice_open',volume:.3});this.emit('toast',{text:'折叠梯已放下。它不随灯光变化；梯旁按住 W / ↑ 攀爬，S / ↓ 下行。'});this.save();}else this.emit('toast',{text:'检修梯已经放下，可以从地面重新登台。'});return;}
      if(i.kind==='post'){
        if(this.carryGrain){this.emit('toast',{text:'先把粮放上渡船，再收灯。'});return;}
        if(this.lamp&&this.lamp.id===i.id){this.recall();return;}
        if(this.lamp){this.emit('toast',{text:'灯还在另一根灯柱上。先回去取灯，再换位置。'});return;}
        this.lamp={id:i.id,x:i.x,y:i.y};this.recomputeGroups();this.emit('sound',{id:'lantern_hang',volume:.35});this.emit('toast',{text:'灯已挂好。观察光照和阴影；回到灯柱附近可按 Q 取灯。'});this.save();return;
      }
      if(this.room==='ferry'){
        if(i.id==='ferryman')this.talk(this.flags.met_ferryman?[['周叔','粮仓街就在右边。夜里的路，小心些。']]:SCRIPT.ferryman,'met_ferryman');
        else if(this.flags.met_ferryman)this.enter('town');else this.talk([['七两','先听听周叔怎么说。这次巡灯，不能只看文书。']]);
      } else if(this.room==='town'){
        if(i.id==='keeper')this.talk(SCRIPT.keeper,'met_keeper');
        else if(i.id==='ledger'){if(!this.flags.met_keeper)this.talk([['阿照','先问问禾婶，不能乱翻人家的账。']]);else this.talk(SCRIPT.ledger,'ledger_found');}
        else if(i.id==='exit'){if(!this.flags.ledger_found)this.talk([['七两','扩建账册还没找到。右边高台上那个木匣，去看看。']]);else this.talk([['阿照','入夜后，旧路会回来。我们去后院。'],['七两','把灯放在哪里，可得想清楚。']], 'enter_courtyard');}
      } else if(this.room==='courtyard'){this.flags.wall_tree_solved=true;this.enter('channel');}
      else if(this.room==='channel'){
        if(i.id==='contract'){if(!this.waterRoute()||this.waterLevel>.12){this.emit('toast',{text:'河龛仍被水淹着。观察水尺和上下游封石，等水退下。'});return;}this.talk(SCRIPT.contract,'old_contract_found');}
        else if(this.flags.old_contract_found)this.enter('altar');else this.talk([['七两','桥底有一枚红印，像是原来的河契。先带上它。']]);
      } else if(this.room==='altar'){
        if(i.id==='dupo'){
          if(!this.flags.negotiated)this.talk(SCRIPT.du,'negotiated');
          else if(!this.flags.low_street_evacuated)this.talk([['渡婆','先敲钟，让低街的人往高处去。']]);
          else if(!this.plan)this.emit('choice');else this.talk([['渡婆',this.plan==='safe'?'先把粮移走。我会等你们开闸。':'人已撤走，我压住上游。开闸后，记得替镇民筹粮。']]);
        } else if(i.id==='bell'){
          if(!this.flags.negotiated)this.talk([['周叔','渡婆的意思还没问明白。先去河边找她。']]);
          else if(!this.flags.low_street_evacuated)this.talk(SCRIPT.bell,'low_street_evacuated');else this.emit('toast',{text:'低街居民已经撤到高处。'});
        }else if(i.id==='exit'){
          if(!this.plan)this.talk([['七两','先和渡婆商议开闸方案。人和粮，都得有安排。']]);else this.enter(this.plan==='safe'&&!this.flags.grain_moved?'grain':'sluice');
        }
      }else if(this.room==='grain'){
        if(i.id==='grain'){if(!this.lamp){this.emit('toast',{text:'搬粮需要双手。先把灯挂在左岸灯柱上，保住桥。'});return;}this.carryGrain=true;this.emit('toast',{text:'粮已抱起。沿桥回到左侧撤离船，按 E 放下。'});this.emit('sound',{id:'footstep_wood',volume:.3});}
        else if(i.id==='deposit'){this.carryGrain=false;this.talk(SCRIPT.deposit,'grain_moved');}
        else if(i.id==='exit'){if(this.flags.grain_moved)this.enter('sluice');else this.emit('toast',{text:'右岸的粮还没有运上船。'});}
      }else if(this.room==='sluice'){
        if(!this.group('gate_machine').human)this.emit('toast',{text:'闸机被旧树根缠住了，需要近处的灯光恢复齿轮。'});
        else if(!this.flags.low_street_evacuated)this.emit('toast',{text:'低街还有居民，暂时不能开闸。'});
        else if(this.plan==='safe'&&!this.flags.grain_moved)this.emit('toast',{text:'答应搬走的粮还没到船上。'});
        else this.talk(SCRIPT.lever,'open_sluice');
      }else if(this.room==='ending'){
        if(i.id==='ending_dupo')this.talk(SCRIPT.farewell);
        else {this.flags.chapter_finished=true;this.save();this.emit('ending',{plan:this.plan,seconds:this.seconds,deaths:this.deaths});}
      }
    }
    resolve(code){
      if(!code)return;
      if(code==='enter_courtyard'){this.enter('courtyard');return;}
      if(code==='open_sluice'){this.flags.sluice_open=true;this.flags.final_puzzle_solved=true;this.flowTimer=3.0;this.emit('sound',{id:'sluice_open',volume:.65});this.emit('toast',{text:'旧河道畅通。水退向河口，镇灯重新稳定。'});this.save();return;}
      this.flags[code]=true;if(['ledger_found','old_contract_found','grain_moved','low_street_evacuated'].includes(code)){this.emit('sound',{id:'quest_complete',volume:.25});this.emit('toast',{text:this.objective()});}this.save();
    }
    choose(plan){if(!this.flags.low_street_evacuated||!['safe','fast'].includes(plan))return;this.plan=plan;this.talk(SCRIPT[plan]);this.save();}
    recall(){if(this.carryGrain){this.emit('toast',{text:'双手抱着粮，先运到渡船再收灯。'});return;}if(this.lamp){if(Math.hypot(this.player.x-this.lamp.x,this.player.y-this.lamp.y)>160){this.emit('toast',{text:'灯离得太远。回到灯柱附近再按 Q 或 E 取灯。'});return;}this.lamp=null;this.recomputeGroups();this.emit('sound',{id:'lantern_hang',volume:.22});this.emit('toast',{text:'灯已回到手中。'});}else this.emit('toast',{text:'灯在手里。靠近灯柱按 E，可以把它挂出去。'});}
    reset(text='回到了本区域的安全点。线索和任务进度保留。'){
      const r=ROOMS[this.room];this.player.x=r.checkpoint[0];this.player.y=r.checkpoint[1];this.player.vx=0;this.player.vy=0;this.player.hp=4;this.player.invincible=1;this.player.onGround=true;this.lamp=null;this.carryGrain=false;this.groupStates={};this.shadeIndex=0;this.shadeX=r.shade?r.shade.positions[0]:0;this.shadeY=r.shade?r.shade.y:0;this.shadeVelocity=0;this.shadeLiftVelocity=0;this.shadeMoving=false;this.waterLevel=.7;this.waterNotice='';this.clearInput();this.deaths++;this.recomputeGroups();this.emit('toast',{text});this.save();
    }
    objective(){
      if(this.room==='ferry')return this.flags.met_ferryman?'沿右侧道路进入河镇':'与渡口的周叔交谈';
      if(this.room==='town')return !this.flags.met_keeper?'询问禾婶，查明粮仓扩建的情况':!this.flags.ledger_found?'沿台阶登上高处，查看木匣里的账册':'进入右侧后院，等待归山';
      if(this.room==='courtyard')return '穿过后院，到达屋顶上的旧河道入口';
      if(this.room==='channel')return this.flags.old_contract_found?'带着旧契前往右侧河坛':'查清水流走向，找回河龛中的旧契';
      if(this.room==='altar')return !this.flags.negotiated?'带着旧契与渡婆交谈':!this.flags.low_street_evacuated?'敲响左侧撤离钟，让低街居民上高台':!this.plan?'回到渡婆身边，商议开闸方案':'从右侧出发，'+(this.plan==='safe'?'先搬粮，再开闸':'前往旧水闸');
      if(this.room==='grain')return this.flags.grain_moved?'从左侧出口返回水闸':this.carryGrain?'把粮带回左侧渡船':'把灯留在左岸，过桥搬回右岸存粮';
      if(this.room==='sluice')return this.flowTimer>0?'水闸已开，河镇正在恢复':'到达闸台，恢复旧水路';
      return '与镇民告别，登上右侧渡船完成第一章';
    }
    hint(tier=0){const a=HINTS[this.room];return a[Math.min(tier,a.length-1)];}
  }
  return { Game, ROOMS, PHYSICS, W, H, overlaps, rect, rayBlocked };
});
