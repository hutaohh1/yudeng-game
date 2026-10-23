(function(){
  'use strict';
  const C=typeof module==='object'&&module.exports?require('./core.js'):window.YuCore;
  const Base=C.Game,R=C.ROOMS,F=(x,y,w)=>({x,y,w,h:160}),L=(x,y,w)=>({x,y,w,h:20,oneWay:true,art:'wood_dock'});
  const room=(name,subtitle,spawn,extra={})=>({name,subtitle,bg:'paper_town.png',spawn,checkpoint:spawn,ground:[F(0,590,1280)],platforms:[],posts:[],actors:[],objects:[],interactions:[],...extra});
  R.teahouse=room('雨檐茶铺','第一幕 · 没人愿意收灯',[100,590],{day:true,actors:[{id:'teacher',x:355,y:590},{id:'child',x:665,y:590},{id:'tea_woman',x:930,y:590}],platforms:[L(570,510,140),L(700,430,140),L(850,355,270)],interactions:[{id:'teacher',x:355,y:590,label:'听沈先生说旧河口'},{id:'child',x:665,y:590,label:'问阿绫在找什么'},{id:'tea',x:930,y:590,label:'和茶婆说话'},{id:'kite',x:970,y:355,label:'取下被风挂住的纸鸢'},{id:'exit',x:1190,y:590,label:'穿过茶铺到粮仓街'}]});
  R.workshop=room('修灯坊','第二幕 · 灯为什么暗了',[100,590],{day:true,actors:[{id:'craftsman',x:410,y:590}],interactions:[{id:'craftsman',x:410,y:590,label:'询问陈墨'},{id:'receipt',x:680,y:590,label:'读借石收据'},{id:'test_lamp',x:940,y:590,label:'试验卸下的旧灯芯'},{id:'timeline',x:1090,y:590,label:'推敲五件事与灯衰原因'},{id:'exit',x:1210,y:590,label:'去夜间后院'}]});
  R.lockhouse=room('地下分水室','第三幕 · 让河找回路',[100,610],{ground:[F(0,610,1280)],actors:[{id:'craftsman',x:290,y:610}],interactions:[{id:'pipe_note',x:290,y:610,label:'与陈墨核对水路'},{id:'pipes',x:710,y:610,label:'转动七块分水石'},{id:'exit',x:1210,y:610,label:'沿河道前往河坛'}]});
  R.lowstreet=room('低街雨巷','第四幕 · 钟响之后',[100,610],{ground:[F(0,610,1280)],actors:[{id:'old_man',x:420,y:610},{id:'child',x:850,y:370}],platforms:[L(620,535,140),L(740,455,140),L(830,370,160),L(960,290,210)],interactions:[{id:'old_man',x:420,y:610,label:'扶老严离开积水的屋子'},{id:'child_rescue',x:850,y:370,label:'找到屋顶上的阿绫'},{id:'headcount',x:1110,y:610,label:'在高街路口清点居民'},{id:'exit',x:1210,y:610,label:'登上报信钟楼'}]});
  R.bellroof=room('报信钟楼','把消息送到河上',[100,610],{ground:[F(0,610,1280)],platforms:[L(240,525,155),L(400,440,155),L(560,355,160),L(730,270,530)],actors:[{id:'ferryman',x:1070,y:270}],interactions:[{id:'bell_note',x:160,y:610,label:'读钟楼值守牌'},{id:'bell_home',x:800,y:270,label:'拉屋檐纹钟绳'},{id:'bell_water',x:900,y:270,label:'拉浪纹钟绳'},{id:'bell_high',x:1000,y:270,label:'拉山纹钟绳'},{id:'exit',x:1210,y:270,label:'沿高街返回河坛'}]});
  R.reedbank=room('芦苇外滩','第五幕 · 渡河前的准备',[100,590],{ground:[F(0,590,350),F(930,590,350)],platforms:[L(350,515,150),L(510,440,150),L(680,365,160),L(840,450,150)],actors:[{id:'ferryman',x:200,y:590}],interactions:[{id:'rope',x:760,y:365,label:'取下干燥的闸索'},{id:'watermark',x:1110,y:590,label:'查看滩头水痕石'},{id:'exit',x:1210,y:590,label:'带着闸索继续前进'}]});
  R.ferry.actors.push({id:'boat_hand',x:810,y:590});
  R.courtyard.shade.positions=[230,390,545,705,850];
  R.courtyard.shade.y=445;
  R.courtyard.interactions.push({id:'shade_height',x:195,y:590,label:'握住升降绞盘 · E'});
  R.town.actors.push({id:'porter',x:1040,y:590});
  R.altar.interactions.push({id:'back_choice',x:80,y:590,label:'返回低街确认居民'});
  const originalDay=new Set(['ferry','teahouse','town','workshop','ending']);
  for(const [id,r] of Object.entries(R)){r.day=originalDay.has(id);r.artTheme=id;r.bg=({teahouse:'scene_teahouse.png',workshop:'scene_workshop.png',lockhouse:'scene_lockhouse.png',lowstreet:'scene_lowstreet.png',bellroof:'scene_bellroof.png',reedbank:'scene_reedbank.png',channel:'granary.png',sluice:'granary.png'})[id]||(r.day?'town_day.png':'town_night.png');}
  const STORIES={
    teacher:[['沈先生','镇上说灯芯坏了。可我还记得，扩仓那晚，街上的灯照得很稳。'],['阿照','你确定是扩仓以后？'],['沈先生','陈墨来喝过茶。他说新梁上好，又守了三夜。第四夜，水才进屋。'],['七两','那就把先后记下来，别急着给人定罪。']],
    child:[['阿绫','你是来拿走镇灯的？娘说，灯没了，爹就找不着回家的路。'],['阿照','我还没在收灯令上落笔。你手里的线怎么断了？'],['阿绫','纸鸢挂到茶铺瓦上了。爹给我画的燕子。']],
    tea:[['茶婆','坐下喝一口。穿官衣的人来过，站着问三句就走。'],['阿照','我不是来数你们用了多少灯油。'],['茶婆','那就慢些走。禾婶嘴硬，修仓的钱却是她一家家凑的。别让她一个人背账。']],
    kite:[['阿照','翅尖破了，线还好。回到阿绫身边，交给她吧。']],
    kite_return:[['阿绫','燕子回来了！你等一下。'],['阿绫','这张画给你。爹画过河口：石室在上，井在中间，渡口在下面。'],['七两','留着。小孩的画，有时候比官图还准。']],
    craftsman:[['陈墨','这盏灯我修过四次。每次换芯，都只亮三夜。'],['阿照','如果只坏灯芯，不该每次都一样。'],['陈墨','我也这样想。旧河口的石头被借去垫仓，收据在桌上。'],['陈墨','不是禾婶想堵河。那年涨水，粮都泡了。大家都催着建高仓。']],
    receipt:[['阿照','借石收据：先搬河口刻石，待新梁到镇后再砌墙。'],['七两','原来借石在前，扩仓在后。借条还写着归还，后来就没人提了。']],
    test_lamp:[['陈墨','旧灯芯和一枚新芯都在试灯架上。下面是从旧河口拓来的契纹槽。'],['阿照','只看它现在亮不亮，还分不出是芯还是水路。'],['陈墨','案桌能换芯、封槽。每回只改一样，观察结果再下结论。']],
    timeline_ok:[['阿照','刻石被借走，随后砌仓；墙灰干后下了大雨。第四夜先积水、后灯衰，次晨才换芯。'],['阿照','同一枚芯，通槽能亮，封槽就暗；封槽时换新芯也无效。问题在水路，不在灯芯。'],['七两','这才是能拿给渡婆看的证据。可只拆墙，粮和人怎么办？'],['陈墨','我拿工具去分水室等你。那条旧路得先接回来。']],
    pipe_note:[['陈墨','这些铜轴不是装饰。中井带回水弯反转，上石室带渡口出口顺转，渡口又带入口反转。'],['阿照','所以修好一处，另一处可能会被带偏。'],['陈墨','对。中井还有止回舌，箭头只能随水向下。右上接民居，左下是泥塘；旧契要求七间石室都过水。'],['七两','先看轴，再看水。试水碰到坏接头就停，撤回会把联动一起恢复。']],
    pipes_done:[['陈墨','水路接上了！大闸还没开，这点试水已经能走完。'],['阿照','留下接头记号。等人撤齐，我们才开闸。']],
    old_man:[['老严','我走不快。你们先走，我把床脚垫高就行。'],['阿照','床脚挡不住河。你扶着我，周叔在高街等。'],['老严','门后的鞋，别忘了。是我老伴的。']],
    child_rescue:[['阿绫','我听见钟了。可下面都是水，我不敢跳。'],['阿照','看着我的灯。我带你走屋檐，到了墙边再下去。'],['阿绫','你真的没把镇灯收走。']],
    headcount:[['周叔','老严来了，阿绫也来了。低街最后两户都齐了。'],['阿照','钟楼得再发一遍信号。让河上的人也知道，低街已经空了。']],
    bell_note:[['七两','值守牌画着三件事：先报水情，再报上高处，最后报家家有人接。'],['阿照','浪纹、山纹、屋檐纹。按这个次序，河上就能分清求救和撤离完成。']],
    bell_done:[['周叔','河上回灯了。他们听懂了，低街的人都安全。'],['阿照','这才算撤完。去河坛，和渡婆谈粮仓的事。']],
    rope:[['阿照','闸索还干着。带上它，旧闸的绳子怕是不能用了。'],['七两','这么粗的麻绳，周叔一个人也搬得上来。等回去，别忘了请他吃饭。']],
    watermark:[['阿照','石背还有闸机检修图：左吊臂二寸，右吊臂一寸，两篮合重六砣；两侧重乘臂长应相等。'],['七两','吊篮靠浮箱卸重，检修时水要低；拉闸时却要让浮箱在中线稳住。空水腔和满水腔都拉不动。'],['阿照','把图抄下来。等到闸机旁，不能只照着“先泄水”三个字做。']],
  };
  const PIPES=[{x:0,y:1,type:'elbow',r:2,name:'入口石'},{x:0,y:0,type:'elbow',r:0,name:'上石室'},{x:1,y:0,type:'elbow',r:1,name:'石室出口'},{x:1,y:1,type:'straight',r:0,name:'中井'},{x:1,y:2,type:'elbow',r:2,name:'底槽'},{x:2,y:2,type:'elbow',r:0,name:'回水弯'},{x:2,y:1,type:'elbow',r:3,name:'渡口出口'}];
  // Ports: north=0, east=1, south=2, west=3. Each outlet must meet its neighbour.
  function pipePorts(p,r){return p.type==='straight'?[r%2,(r%2)+2]:[r%4,(r+1)%4];}
  const EVIDENCE=[
    {id:'replace',name:'更换灯芯',source:'陈墨的检修簿',quote:'第一次灯衰的次晨换上新芯；三夜后再次暗下。'},
    {id:'rain',name:'大雨涨水',source:'茶铺雨历',quote:'新仓墙灰干透后才落第一场大雨。第四夜，屋里先积水，镇灯随后变暗。'},
    {id:'borrow',name:'借走刻石',source:'借石收据',quote:'搬走河口刻石时，新梁尚未到镇；石头借去垫新仓。'},
    {id:'dim',name:'镇灯衰弱',source:'沈先生证词',quote:'扩仓后的前三夜灯火平稳，第四夜积水后才灯衰。'},
    {id:'build',name:'砌成新仓',source:'禾婶的账册',quote:'新梁到镇，刻石砌进仓脚；完工当晚挂起镇灯。'}
  ];
  const TIMELINE=['borrow','build','rain','dim','replace'];
  const PIPE_COUPLINGS={1:[{index:6,sign:1}],3:[{index:5,sign:-1}],6:[{index:0,sign:-1}]};
  function freshHydraulics(){return {inletOpen:true,reliefOpen:false,brakeLocked:false,pressure:1,ballast:[0,0,0],stable:0};}
  const NPC_WANDER={ferryman:{radius:44,speed:30,pause:3.4},porter:{radius:38,speed:26,pause:2.8},boat_hand:{radius:34,speed:24,pause:4},child:{radius:52,speed:40,pause:2.4}};
  function npcRandom(a){a.roamSeed=(Math.imul(a.roamSeed,1664525)+1013904223)>>>0;return a.roamSeed/4294967296;}
  function makeNPC(a,i,r){
    const profile=NPC_WANDER[a.id],surface=[...r.ground,...r.platforms].find(s=>Math.abs(s.y-a.y)<1&&a.x>=s.x&&a.x<=s.x+s.w);
    const roamMin=profile&&surface?Math.max(a.x-profile.radius,surface.x+18):a.x;
    const roamMax=profile&&surface?Math.min(a.x+profile.radius,surface.x+surface.w-18):a.x;
    return {...a,home:a.x,walk:0,vx:0,vy:0,grounded:true,walkPhase:i*1.7,face:i%2?-1:1,phase:i*1.7,gesture:0,attending:false,turnTo:0,turnTimer:0,roamState:'idle',roamTarget:a.x,idleTimer:2.5+i*.9,roamSeed:((i+1)*2654435761+Math.round(a.x*17+a.y*31))>>>0,roamMin,roamMax};
  }
  function faceNPC(a,direction,dt){
    if(!direction||direction===a.face){a.turnTo=0;return true;}
    if(a.turnTo!==direction){a.turnTo=direction;a.turnTimer=.2;}
    if(Math.abs(a.vx)>.5)return false;
    a.turnTimer-=dt;
    if(a.turnTimer>0)return false;
    a.face=direction;a.turnTo=0;return true;
  }
  function moveNPC(a,target,speed,dt){
    const dx=target-a.x,ready=speed>0?faceNPC(a,Math.abs(dx)>.5?Math.sign(dx):0,dt):true;
    const desired=ready?Math.sign(dx)*Math.min(speed,Math.abs(dx)*4):0,acceleration=Math.max(100,speed*4);
    a.vx+=Math.max(-acceleration*dt,Math.min(acceleration*dt,desired-a.vx));
    a.x+=a.vx*dt;
    return Math.abs(target-a.x)<.6&&Math.abs(a.vx)<2.5;
  }
  function groundNPC(a,r,dt){
    const surfaces=[...r.ground,...r.platforms],supports=s=>a.x>=s.x+6&&a.x<=s.x+s.w-6;
    if(a.vy===0&&surfaces.some(s=>supports(s)&&Math.abs(s.y-a.y)<.5)){a.grounded=true;return;}
    const oldY=a.y;a.vy=Math.min(900,a.vy+1800*dt);a.y+=a.vy*dt;a.grounded=false;
    const landing=surfaces.filter(s=>supports(s)&&oldY<=s.y+.5&&a.y>=s.y).sort((l,r)=>l.y-r.y)[0];
    if(landing){a.y=landing.y;a.vy=0;a.grounded=true;}
  }
  class Chapter extends Base{
    constructor(saved=null){super(saved);this.pipeRotations=saved&&saved.version===3&&Array.isArray(saved.pipeRotations)&&saved.pipeRotations.length===7?saved.pipeRotations.map(r=>Number.isInteger(r)?((r%4)+4)%4:0):PIPES.map(p=>p.r);this.bellOrder=[];this.timelineOrder=[];this.pipeHistory=[];this.experiment={core:'old',channel:'flow',observed:[]};this.evidenceDraft={order:[],theory:null};this.evidenceHistory=[];if(saved&&saved.puzzleRevision===4){if(saved.experiment){this.experiment={core:saved.experiment.core==='new'?'new':'old',channel:saved.experiment.channel==='blocked'?'blocked':'flow',observed:(Array.isArray(saved.experiment.observed)?saved.experiment.observed:[]).filter(k=>['old:flow','old:blocked','new:flow','new:blocked'].includes(k))};}if(saved.evidenceDraft){this.evidenceDraft={order:[...new Set((Array.isArray(saved.evidenceDraft.order)?saved.evidenceDraft.order:[]).filter(k=>TIMELINE.includes(k)))],theory:['core','river','oil'].includes(saved.evidenceDraft.theory)?saved.evidenceDraft.theory:null};}if(this.room==='sluice'&&saved.hydraulics){const h=saved.hydraulics;this.hydraulics={inletOpen:!!h.inletOpen,reliefOpen:!!h.reliefOpen,brakeLocked:!!h.brakeLocked,pressure:Math.max(0,Math.min(1,Number(h.pressure)||0)),ballast:Array.isArray(h.ballast)&&h.ballast.length===3?h.ballast.map(v=>[0,1,2].includes(v)?v:0):[0,0,0],stable:0};}}}
    snapshot(){return {...super.snapshot(),version:3,puzzleRevision:4,pipeRotations:(this.pipeRotations||PIPES.map(p=>p.r)).slice(),experiment:this.experiment?{...this.experiment,observed:this.experiment.observed.slice()}:null,evidenceDraft:this.evidenceDraft?{...this.evidenceDraft,order:this.evidenceDraft.order.slice()}:null,hydraulics:this.hydraulics?{...this.hydraulics,ballast:this.hydraulics.ballast.slice(),stable:0}:null};}
    enter(id,notify=true){super.enter(id,notify);this.npcs=(R[id].actors||[]).map((a,i)=>makeNPC(a,i,R[id]));this.bellOrder=[];this.hydraulics=freshHydraulics();}
    update(dt){const oldGround=this.player.onGround,oldVy=this.player.vy;super.update(dt);if(!this.running)return;const p=this.player;this.updateHydraulics(dt);p.landingTimer=Math.max(0,(p.landingTimer||0)-dt);
      if(oldGround&&!p.onGround&&p.vy<-200)this.emit('motion',{kind:'jump',x:p.x,y:p.y});
      if(!oldGround&&p.onGround&&oldVy>240){p.landingTimer=.16;this.emit('motion',{kind:'land',x:p.x,y:p.y,strength:Math.min(1,oldVy/850)});}
      for(const a of this.npcs||[]){
        const oldX=a.x;a.gesture=Math.max(0,a.gesture-dt);
        if(this.room==='lowstreet'&&((a.id==='old_man'&&this.flags.elder_helped)||(a.id==='child'&&this.flags.child_helped))){
          const tx=a.id==='old_man'?1120:1170,key=a.id==='old_man'?'elder_arrived':'child_arrived';
          if(this.flags[key]){a.x=tx;a.y=610;a.walk=0;a.vx=0;a.vy=0;a.grounded=true;continue;}
          moveNPC(a,tx,a.id==='child'?140:112,dt);groundNPC(a,R[this.room],dt);
          if(Math.abs(a.x-tx)<.6&&a.grounded&&a.y===610){a.x=tx;a.vx=0;this.flags[key]=true;this.save();}
        }else{
          const dx=p.x-a.x,dy=Math.abs(p.y-a.y);
          a.attending=a.attending?Math.abs(dx)<185&&dy<140:Math.abs(dx)<145&&dy<110;
          const profile=NPC_WANDER[a.id];
          if(a.attending){
            moveNPC(a,a.x,0,dt);a.roamState='idle';a.idleTimer=Math.max(a.idleTimer,1.4);
            if(Math.abs(dx)>20)faceNPC(a,Math.sign(dx),dt);
          }else if(!profile||a.roamMax-a.roamMin<18){
            moveNPC(a,a.home,0,dt);
          }else if(a.roamState==='idle'){
            moveNPC(a,a.x,0,dt);a.idleTimer-=dt;
            if(a.idleTimer<=0){
              let target=a.roamMin+npcRandom(a)*(a.roamMax-a.roamMin);
              if(Math.abs(target-a.x)<18)target=a.x>=a.home?a.roamMin:a.roamMax;
              a.roamTarget=target;a.roamState='walk';
            }
          }else if(moveNPC(a,a.roamTarget,profile.speed,dt)){
            a.roamState='idle';a.idleTimer=profile.pause+npcRandom(a)*3.2;
          }
        }
        a.walk=a.grounded?Math.max(-1,Math.min(1,a.vx/40)):0;
        if(a.grounded)a.walkPhase+=Math.abs(a.x-oldX)/42*Math.PI*2;
      }
    }
    nearby(){if(this.shadeControl){const c=this.shadeControl;return {id:'shade_release',x:c.x,y:c.y,label:c.axis==='height'?'W / S 升降 · E 松手':'A / D 收放拉索 · E 松手'};}const all=(R[this.room].interactions||[]).map(i=>{const aid=i.id==='keeper'?'grain_keeper':i.id==='dupo'?'dupo_idle':i.id==='child_rescue'?'child':i.id;const a=(this.npcs||[]).find(a=>a.id===aid);return a?{...i,x:a.x,y:a.y}:i;});
      // Reuse all base filtering, while moving conversation hit areas with the actor.
      const r=R[this.room],original=r.interactions;r.interactions=all;const n=super.nearby();r.interactions=original;return n;}
    talk(lines,resolve=null){for(const a of this.npcs||[]){a.gesture=2;a.vx=0;a.walk=0;}super.talk(lines,resolve);}
    board(kind){this.clearInput();this.emit('board',{kind});}
    interact(){if(this.shadeControl){this.stopShadeControl();return;}const i=this.nearby();if(!i)return super.interact();const f=this.flags,id=i.id;
      if(this.room==='sluice'&&id==='lever'){
        if(!this.group('gate_machine').human){this.emit('toast',{text:'闸机还被树根缠住。先把灯带到这里。'});return;}
        if(!f.low_street_evacuated||!f.pipes_solved||!f.new_rope){this.emit('toast',{text:'先接通分水石、确认居民撤离，并带来新闸索。'});return;}
        if(this.plan==='safe'&&!f.grain_moved){this.emit('toast',{text:'答应搬走的粮还没到船上。'});return;}
        this.board('sluice');return;
      }
      if(this.room==='courtyard'&&id==='shade_height'){this.beginShadeControl('height');return;}
      if(this.room==='courtyard'&&id==='inspect'){this.talk([['七两','刻字说：低处留光，树梢借阴。两只绞盘分别升降和横移，轨道有五道刻线。'],['阿照','只推到另一边还不够。桥心不能挡，树梢却要留在阴影里。']],'courtyard_inspected');return;}
      if(this.room==='ferry'&&id==='exit'){if(!f.met_ferryman)return super.interact();this.enter('teahouse');return;}
      if(this.room==='town'&&id==='exit'){if(!f.ledger_found)return super.interact();this.talk([['阿照','先把账册带去修灯坊。新墙和坏灯，到底谁在前？'],['禾婶','别忘了看借石的那张收据。名字，我签过。']],'enter_workshop');return;}
      if(this.room==='channel'&&id==='exit'){if(!f.old_contract_found)return super.interact();this.enter('lockhouse');return;}
      if(this.room==='altar'){
        if(id==='back_choice'){this.enter('lowstreet');return;}
        if(id==='bell'&&f.negotiated&&!f.low_street_evacuated){this.talk([['周叔','钟响了，先别动闸。老严走不动，阿绫还在屋顶上。'],['阿照','我去低街。你先领其他人到高处。']],'enter_lowstreet');return;}
        if(id==='exit'&&this.plan){this.enter('reedbank');return;}
      }
      if(this.room==='teahouse'){
        if(id==='teacher')this.talk(STORIES.teacher,'heard_witness');
        else if(id==='tea')this.talk(STORIES.tea,'tea_shared');
        else if(id==='child'){if(f.kite_found&&!f.kite_returned)this.talk(STORIES.kite_return,'kite_returned');else this.talk(STORIES.child,'met_child');}
        else if(id==='kite'){if(f.kite_found)this.emit('toast',{text:'屋檐上已经没有纸鸢了。'});else this.talk(STORIES.kite,'kite_found');}
        else if(id==='exit'){if(!f.heard_witness)this.talk([['七两','沈先生亲眼见过那几夜。先听他讲完。']]);else this.enter('town');}return;
      }
      if(this.room==='workshop'){
        if(['craftsman','receipt','test_lamp'].includes(id))this.talk(STORIES[id],{craftsman:'met_craftsman',receipt:'receipt_read',test_lamp:'lamp_tested'}[id]);
        else if(id==='timeline'){if(!f.receipt_read||!f.lamp_tested||!f.met_craftsman)this.talk([['七两','账册有了，借石收据和旧灯芯也要查。别用猜的给人下结论。']]);else this.board('timeline');}
        else if(id==='exit'){if(!f.timeline_solved)this.emit('toast',{text:'证据还没对上。去右侧的案桌整理先后。'});else this.talk([['陈墨','归山快到了。后院的晒板能留住一块阴影，试着让桥和树各得其所。']],'enter_courtyard');}return;
      }
      if(this.room==='lockhouse'){
        if(id==='pipe_note')this.talk(STORIES.pipe_note,'pipe_note_read');
        else if(id==='pipes')this.board('pipes');
        else if(id==='exit'){if(!f.pipes_solved)this.emit('toast',{text:'分水石还没接通，旧闸开了也到不了河口。'});else this.enter('altar');}return;
      }
      if(this.room==='lowstreet'){
        if(id==='old_man')this.talk(f.elder_helped?[['老严','鞋带好了。我先去高街，你去看看孩子。']]:STORIES.old_man,'elder_helped');
        else if(id==='child_rescue')this.talk(f.child_helped?[['阿绫','我沿你留下的绳子走。高街见。']]:STORIES.child_rescue,'child_helped');
        else if(id==='headcount'){if(!f.elder_helped||!f.child_helped)this.emit('toast',{text:'还有人没到高街。低屋里的老严、屋顶上的阿绫都要确认。'});else if(!f.elder_arrived||!f.child_arrived)this.emit('toast',{text:'他们还在沿撤离路线过来。等两人走到高街路口，再清点。'});else this.talk(STORIES.headcount,'residents_counted');}
        else if(id==='exit'){if(!f.residents_counted)this.emit('toast',{text:'先在高街路口清点居民。'});else this.enter('bellroof');}return;
      }
      if(this.room==='bellroof'){
        if(id==='bell_note')this.talk(STORIES.bell_note,'bell_note_read');
        else if(id.startsWith('bell_')){if(f.bell_signal){this.emit('toast',{text:'撤离完成的信号已经送出。'});return;}this.bellOrder.push(id.replace('bell_',''));this.emit('sound',{id:'quest_complete',volume:.18});this.emit('toast',{text:'已敲：'+this.bellOrder.map(k=>({home:'屋檐',water:'浪',high:'山'})[k]).join(' → ')});if(this.bellOrder.length===3){if(this.bellOrder.join(',')==='water,high,home')this.talk(STORIES.bell_done,'bell_signal');else{this.bellOrder=[];this.emit('toast',{text:'河上没有回灯。这是求救的钟序？看看值守牌，再重敲。'});}}}
        else if(id==='exit'){if(!f.bell_signal)this.emit('toast',{text:'把撤离完成的信号送到河上，再返回河坛。'});else{f.low_street_evacuated=true;this.enter('altar');}}return;
      }
      if(this.room==='reedbank'){
        if(id==='rope')this.talk(STORIES.rope,'new_rope');else if(id==='watermark')this.talk(STORIES.watermark,'watermark_read');
        else if(id==='exit'){if(!f.new_rope)this.emit('toast',{text:'没有新闸索，旧闸拉不起来。芦苇高台上还放着一卷。'});else this.enter(this.plan==='safe'&&!f.grain_moved?'grain':'sluice');}return;
      }
      if(this.room==='ending'&&id==='boat'&&(!f.farewell_keeper||!f.farewell_ferry)){
        this.talk([['禾婶',this.plan==='safe'?'粮袋都干着。你没拿空话劝我拆仓。':'泡坏的粮，我算过了。谢谢你把这笔损失也写进去。'],['周叔','以后水位涨一尺，我就来敲钟。刻石归位，也得有人守。'],['阿照','我下月回来。先写谁看水、谁修灯，再盖印。'],['七两','收灯令作废。修灯的账，才刚开始。']],'ending_townfolk');return;
      }
      super.interact();
    }
    evidenceCheckpoint(){this.evidenceHistory.push(JSON.parse(JSON.stringify({draft:this.evidenceDraft,experiment:this.experiment})));if(this.evidenceHistory.length>60)this.evidenceHistory.shift();}
    setEvidenceOrder(order){this.evidenceCheckpoint();this.evidenceDraft.order=[...new Set(order.filter(k=>TIMELINE.includes(k)))].slice(0,5);this.save();}
    setTheory(theory){if(!['core','river','oil'].includes(theory))return;this.evidenceCheckpoint();this.evidenceDraft.theory=theory;this.save();}
    setExperiment(part,value){if(part==='core'&&!['old','new'].includes(value)||part==='channel'&&!['flow','blocked'].includes(value)||!['core','channel'].includes(part))return;this.evidenceCheckpoint();this.experiment[part]=value;this.save();}
    observeExperiment(){this.evidenceCheckpoint();const e=this.experiment,key=e.core+':'+e.channel;if(!e.observed.includes(key))e.observed.push(key);this.emit('sound',{id:e.channel==='flow'?'lamp_place':'water_splash',volume:.18});this.save();return{steady:e.channel==='flow',text:(e.core==='old'?'旧芯':'新芯')+'＋'+(e.channel==='flow'?'通槽：光稳定。':'封槽：光逐渐暗下。')};}
    undoEvidence(){if(!this.evidenceHistory.length)return;const s=this.evidenceHistory.pop();this.evidenceDraft=s.draft;this.experiment=s.experiment;this.save();}
    resetEvidence(){this.evidenceCheckpoint();this.evidenceDraft={order:[],theory:null};this.experiment={core:'old',channel:'flow',observed:[]};this.save();}
    submitEvidence(){const d=this.evidenceDraft,e=this.experiment;if(d.order.length!==5)return{ok:false,text:'五件事还没有齐。先整理实际发生的经过。'};if(d.order.join(',')!==TIMELINE.join(','))return{ok:false,text:'先后与原始记录有冲突。看看雨历和检修簿，区分灯衰之前与之后发生的事。'};if(!['old:flow','old:blocked','new:blocked'].every(k=>e.observed.includes(k)))return{ok:false,text:'排序只能说明先后，不能证明原因。需要对照：同芯换水路，以及同一封槽下换芯。'};if(d.theory!=='river')return{ok:false,text:d.theory?'这个解释无法同时解释试灯架的对照结果。保留同样的水路，换芯真的有用吗？':'证据已齐。选择一个能解释全部实测结果的原因。'};this.talk(STORIES.timeline_ok,'timeline_solved');return{ok:true,text:'先后和对照试验共同支持了结论。'};}
    // Retained for callers that assemble a sequence; the full inference is always required.
    selectEvidence(code){if(!TIMELINE.includes(code)||this.timelineOrder.includes(code))return null;this.timelineOrder.push(code);if(this.timelineOrder.length===5){this.setEvidenceOrder(this.timelineOrder);this.timelineOrder=[];return this.submitEvidence().ok;}return null;}
    rotatePipe(index,direction=1){if(!Number.isInteger(index)||index<0||index>=7||![1,-1].includes(direction))return;this.pipeHistory.push(this.pipeRotations.slice());if(this.pipeHistory.length>50)this.pipeHistory.shift();const visited=new Set(),turn=(i,d)=>{if(visited.has(i))return;visited.add(i);this.pipeRotations[i]=(this.pipeRotations[i]+d+4)%4;for(const linked of PIPE_COUPLINGS[i]||[])turn(linked.index,d*linked.sign);};turn(index,direction);this.save();}
    undoPipe(){if(this.pipeHistory.length){this.pipeRotations=this.pipeHistory.pop();this.save();}}
    resetPipes(){this.pipeHistory.push(this.pipeRotations.slice());if(this.pipeHistory.length>50)this.pipeHistory.shift();this.pipeRotations=PIPES.map(p=>p.r);this.save();}
    ballastBalance(){const totals=[0,0];this.hydraulics.ballast.forEach((bay,i)=>{if(bay)totals[bay-1]+=i+1;});return{left:totals[0],right:totals[1],leftMoment:totals[0]*2,rightMoment:totals[1],allLoaded:this.hydraulics.ballast.every(Boolean),balanced:totals[0]+totals[1]===6&&totals[0]*2===totals[1]};}
    moveBallast(index,bay){const h=this.hydraulics;if(!Number.isInteger(index)||index<0||index>2||![0,1,2].includes(bay))return{ok:false,text:'吊砣位置无效。'};if(h.pressure>.18||!h.brakeLocked)return{ok:false,text:'吊篮仍承着力。水降到检修线下、制动销锁住，才能换砣。'};h.ballast[index]=bay;h.stable=0;this.emit('sound',{id:'lever_pull',volume:.22});this.save();return{ok:true,text:(index+1)+'砣放到'+['搁架','左吊篮','右吊篮'][bay]+'。两边重量乘吊臂长度，才是作用在轴上的力。'};}
    updateHydraulics(dt){if(this.room!=='sluice'||!this.hydraulics)return;const h=this.hydraulics,elapsed=Math.max(0,Math.min(Number(dt)||0,30));const target=h.inletOpen?(h.reliefOpen?.5:1):(h.reliefOpen?0:h.pressure),rate=h.pressure>target?.24:.24;const previous=h.pressure;h.pressure+=Math.sign(target-h.pressure)*Math.min(Math.abs(target-h.pressure),rate*elapsed);const equilibrium=h.inletOpen&&h.reliefOpen&&h.pressure>=.42&&h.pressure<=.58&&this.ballastBalance().balanced;const enterDelay=previous<.42?(.42-previous)/rate:previous>.58?(previous-.58)/rate:0;h.stable=equilibrium?Math.min(1.5,h.stable+Math.max(0,elapsed-enterDelay)):0;if(h.pressure>.72&&h.brakeLocked){h.brakeLocked=false;this.emit('toast',{text:'水压超过上限，保护簧将制动销弹回。吊篮不会损坏，可重新卸压检修。'});}}
    resetHydraulics(){this.hydraulics=freshHydraulics();this.save();return{ok:true,text:'检修复位：吊砣回到搁架，上游进水、泄压关闭。'};}
    operateSluice(action){const h=this.hydraulics;if(action==='inlet'){h.inletOpen=!h.inletOpen;h.stable=0;this.emit('sound',{id:'lever_pull',volume:.24});this.save();return{ok:true,text:h.inletOpen?'上游来水打开，浮箱开始受水。':'上游已关；关闭两个阀会把现有水量留在闸腔。'};}
      if(action==='relief'){h.reliefOpen=!h.reliefOpen;h.stable=0;this.emit('sound',{id:'water_splash',volume:.22});this.save();return{ok:true,text:h.reliefOpen?'泄压通道打开，观察水柱的最终位置。':'泄压通道关闭，水量会由上游阀决定。'};}
      if(action==='brake'){if(h.brakeLocked){h.brakeLocked=false;this.save();return{ok:true,text:'制动销已拔出，吊篮现在承担闸板。'};}if(h.pressure>.18)return{ok:false,text:'水压高于检修线，制动销无法插入。'};h.brakeLocked=true;this.emit('sound',{id:'lever_pull',volume:.22});this.save();return{ok:true,text:'制动销锁住。可以在卸力状态下重新放置吊砣。'};}
      if(action==='open'){const f=this.flags;if(!f.low_street_evacuated||!f.pipes_solved||!f.new_rope||this.plan==='safe'&&!f.grain_moved)return{ok:false,text:'开闸前须确认居民、旧渠和新闸索；答应搬走的粮也要安置好。'};const balance=this.ballastBalance();if(!balance.allLoaded)return{ok:false,text:'六砣没有全部装上吊篮，闸板重量无人分担。'};if(!balance.balanced)return{ok:false,text:'两侧吊臂受力不等，闸板斜卡在槽里。检查重量和吊臂长度。'};if(!h.inletOpen||!h.reliefOpen||h.pressure<.42||h.pressure>.58)return{ok:false,text:'浮箱没有停在工作刻线之间。积水太少托不起，太多又会顶住闸板。'};if(h.stable<1.5)return{ok:false,text:'水柱还在变化。等浮箱在工作区稳定后再拉。'};if(h.brakeLocked)return{ok:false,text:'制动销还咬住齿轮。配重和水位已经承担闸板，可以解除检修锁。'};this.talk([['阿照','两侧力矩相同，浮箱也稳住了。解锁，拉闸！'],['七两','检修和开闸，原来要用两种水位。把吊臂、配重和阀门的关系一起记进新约。']],'open_sluice');return{ok:true,opened:true,text:'闸板平稳抬起，水流沿旧渠退向河口。'};}return{ok:false,text:'未知操作。'};}
    tracePipes(){let cell=0,entry=3;const path=[],seen=new Set();for(let count=0;count<10;count++){const p=PIPES[cell],ports=pipePorts(p,this.pipeRotations[cell]);if(!ports.includes(entry))return{ok:false,path,reason:'接头朝向对不上：'+p.name};if(cell===3&&entry!==this.pipeRotations[cell])return{ok:false,path,reason:'中井止回舌挡住了水。刻箭必须顺着水流；转半圈虽仍竖直，方向却相反。'};if(seen.has(cell))return{ok:false,path,reason:'水绕回了已经走过的石室。'};seen.add(cell);path.push(cell);const out=ports.find(v=>v!==entry),nx=p.x+[0,1,0,-1][out],ny=p.y+[-1,0,1,0][out];if(nx===3&&ny===1)return{ok:path.length===7,path,reason:path.length===7?'试水已走完全部旧渠。':'水路遗漏了承重柱后的旧渠。'};const next=PIPES.findIndex(q=>q.x===nx&&q.y===ny);if(next<0)return{ok:false,path,reason:nx===2&&ny===0?'水流向民居支渠，已停水。':nx===0&&ny===2?'水流进了泥塘，已停水。':'水从未接好的石缝漏出，已停水。'};entry=(out+2)%4;cell=next;}return{ok:false,path,reason:'水路没有出口。'};}
    testPipes(){const result=this.tracePipes();if(result.ok)this.talk(STORIES.pipes_done,'pipes_solved');else this.emit('toast',{text:result.reason});return result;}
    resolve(code){if(code==='enter_workshop'){this.enter('workshop');return;}if(code==='enter_lowstreet'){this.enter('lowstreet');return;}if(code==='ending_townfolk'){this.flags.farewell_keeper=true;this.flags.farewell_ferry=true;this.save();return;}super.resolve(code);}
    reset(message){super.reset(message);}
    objective(){const f=this.flags;
      const o={teahouse:f.heard_witness?'去粮仓街；也可以替阿绫找回纸鸢':'听沈先生讲扩仓前后的事',workshop:f.timeline_solved?'进入后院，查找原来的河口':'整理五件事，用对照试验确定灯衰原因',lockhouse:f.pipes_solved?'水路已接好，带旧契前往河坛':'转动分水石，把试水导回渡口',lowstreet:!f.elder_helped||!f.child_helped?'找到老严和阿绫，确认他们的撤离路线':!f.residents_counted?'到右侧高街清点居民':'登钟楼，把消息送到河上',bellroof:f.bell_signal?'沿高街返回河坛':'登上钟楼，敲出撤离完成的钟序',reedbank:f.new_rope?'带着新闸索去粮台或旧闸':'沿芦苇高台寻找可用的闸索'};
      if(this.room==='town'&&f.ledger_found)return '把扩仓账册带往修灯坊';return o[this.room]||super.objective();}
    hint(tier=0){if(this.room==='courtyard'){const h=['刻字说低处留光、树梢借阴。E 握住绞盘后，升降轮用 W/S，横移轮用 A/D；E 再次松手。','低板会挡住桥，板太靠近灯也会让整个院子暗下去。先升高，再调整水平位置。','灯挂桥边，195处握住升降轮，按 W 升到顶后松手；250处握住横移轮，用 D 移到第三道刻线后松手，桥亮、树暗。沿古柳登屋顶。'];return h[Math.min(tier,2)];}if(this.room==='sluice'){const hints=['铭文写的是两侧力矩相等，不是两篮一样重。检修线和浮箱工作区各有用途。','先卸压并锁销，六砣全部装篮；重量乘臂长相等。检修结束后，需要有进有出的水把浮箱托在中段。','关闭进水、打开泄压，低于检修线后锁销。2砣放左，1和3砣放右；保持泄压打开，再开进水。等水柱在工作区稳定，拔销拉闸。'];return hints[Math.min(tier,2)];}const a={teahouse:['先听沈先生说那三夜的事。纸鸢是可选支线。','茶铺右侧屋檐上有纸鸢，沿矮台跳上去，再回阿绫身边交还。'],workshop:['先后关系只能排除一部分解释。试灯时一次只改变芯或水路，记录对照结果。','雨历连接完工与灯衰，检修簿记录补救发生的时间。比较旧芯通槽/封槽，再比较封槽下的新旧芯。','顺序是借石、砌仓、大雨、灯衰、换芯。旧芯通槽亮、封槽暗，换新芯仍暗，因此应修复被堵的河契水路。'],lockhouse:['先规划一条经过七石、避开禁口的路。止回箭头和铜轴会限制最后的调整顺序。','先调主动石，最后调被带动的石：中井影响回水弯；上石室影响渡口和入口。中井箭头应向下。','先让中井箭头向下、上石室连下右；再调石室出口连左下、底槽连上右、回水弯连左上、渡口连下右，最后入口连左上。'],lowstreet:['低屋里有人，屋顶上也有人。钟声不能代替确认。','先找左侧老严。右侧台阶可到阿绫的屋顶，之后回到高街路口清点。'],bellroof:['值守牌写的是事情的先后，不是钟绳的位置。','先报水情，再报到高处，最后报家家有人接。','按浪纹 → 山纹 → 屋檐纹敲钟。'],reedbank:['新闸索放在高台上。从左侧码头逐级登上芦苇栈道。','高台每次只升一小段。取闸索后从右侧下滩，可顺路查看水痕石。']}[this.room];return a?a[Math.min(tier,a.length-1)]:super.hint(tier);}
  }
  C.Game=Chapter;C.PIPES=PIPES;C.pipePorts=pipePorts;C.STORIES=STORIES;C.EVIDENCE=EVIDENCE;C.PIPE_COUPLINGS=PIPE_COUPLINGS;
  if(typeof module==='object'&&module.exports)module.exports=C;
})();
