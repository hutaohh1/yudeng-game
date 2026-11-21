(function () {
  'use strict';
  const $=id=>document.getElementById(id), {Game,ROOMS}=window.YuCore, ASSETS=window.YU_ASSETS;
  const canvas=$('game'),ctx=canvas.getContext('2d'),images={},saveKey='yudeng_chapter1_game_v4';
  const portraitCtx=$('portrait').getContext('2d');
  let model=null,playing=false,lastTime=0,accumulator=0,dialog=null,toastTime=0,roomTime=0,particles=[],hintTier=0,audioEnabled=true,currentAmbient=null,ambientNode=null,musicNode=null,objectiveLast='',healthLast=-1,transitionTime=0,questTime=0,saveFailed=false;
  const settings={largeText:false,reducedMotion:window.matchMedia('(prefers-reduced-motion: reduce)').matches,typewriter:true};
  try{audioEnabled=localStorage.getItem('yudeng_sound')!=='off';}catch{}
  try{const stored=JSON.parse(localStorage.getItem('yudeng_chapter1_settings')||'{}');for(const key of Object.keys(settings))if(typeof stored?.[key]==='boolean')settings[key]=stored[key];}catch{}
  const frames=ASSETS.frames;
  const keymap={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'up',ArrowUp:'up',Space:'jump',KeyS:'down',ArrowDown:'down',KeyE:'interact',KeyQ:'recall',KeyJ:'attack',KeyR:'reset'};
  const blocked=()=>$('restart-confirmation').open||['dialogue','choice','journal','pause','ending','puzzle'].some(id=>!$(id).hidden);
  function loadSave(){try{const v=JSON.parse(localStorage.getItem(saveKey));return v&&v.version===3&&Object.hasOwn(ROOMS,v.room)?v:null;}catch{return null;}}
  function progressText(saved){const minutes=Math.floor(Math.max(0,Number(saved.seconds)||0)/60);const stamp=Number.isFinite(saved.savedAt)?new Date(saved.savedAt).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'旧存档';return ROOMS[saved.room].name+' · 巡灯 '+minutes+' 分钟 · '+stamp;}
  function refreshSaveSummary(){const saved=loadSave();$('continue').hidden=!saved;$('save-summary').hidden=!saved;if(saved)$('save-summary').textContent='已记下：'+progressText(saved);}
  function save(snapshot){try{localStorage.setItem(saveKey,JSON.stringify({...snapshot,savedAt:Date.now()}));saveFailed=false;}catch{if(!saveFailed&&playing)showToast('进度暂时无法保存，请保留本页；可在暂停页查看状态。');saveFailed=true;}}
  let restartFocus=null;
  function requestRestart(){const saved=loadSave();if(!saved){start();return;}restartFocus=document.activeElement;if(model)model.clearInput();$('restart-progress').textContent='已有行程：'+progressText(saved);const confirmation = $('restart-confirmation');
    if (typeof confirmation.showModal === 'function') {
      confirmation.showModal();
      $('restart-cancel').focus();
    } else if (window.confirm('重新巡灯会替换当前存档。确认重新开始吗？')) {
      start();
    }}
  function cancelRestart(){$('restart-confirmation').close();if(restartFocus?.isConnected)restartFocus.focus({preventScroll:true});}
  $('restart-cancel').onclick=cancelRestart;
  $('restart-confirm').onclick=()=>{$('restart-confirmation').close();start();};
  $('restart-confirmation').addEventListener('cancel',event=>{event.preventDefault();cancelRestart();});
  function sound(id,volume=.25){if(!audioEnabled)return;const a=ASSETS.audio[id];if(!a)return;const node=new Audio('assets/'+a.file);node.volume=Math.min(.8,volume);node.play().catch(()=>{});}
  function ambient(){
    if(!model||!playing||!audioEnabled){if(ambientNode)ambientNode.pause();if(musicNode)musicNode.pause();return;}
    const id=ROOMS[model.room].day?'amb_river_loop':'amb_night_loop';
    if(currentAmbient!==id){if(ambientNode)ambientNode.pause();ambientNode=new Audio('assets/'+ASSETS.audio[id].file);ambientNode.loop=true;ambientNode.volume=.14;currentAmbient=id;}
    ambientNode.play().catch(()=>{});
    if(!musicNode){musicNode=new Audio('assets/music_river_sketch_loop.wav');musicNode.loop=true;musicNode.volume=.07;}musicNode.play().catch(()=>{});
  }
  function toggleSound(){audioEnabled=!audioEnabled;try{localStorage.setItem('yudeng_sound',audioEnabled?'on':'off');}catch{}syncSound();ambient();}
  function syncSound(){$('title-sound').textContent='声音：'+(audioEnabled?'开启':'关闭');$('sound-btn').textContent=audioEnabled?'声音：开':'声音：关';$('setting-sound').checked=audioEnabled;}
  function applySettings(){document.documentElement.classList.toggle('large-text',!!settings.largeText);document.documentElement.classList.toggle('reduced-motion',!!settings.reducedMotion);window.YU_REDUCED_MOTION=!!settings.reducedMotion;for(const [id,key]of [['setting-large-text','largeText'],['setting-reduced-motion','reducedMotion'],['setting-typewriter','typewriter']])$(id).checked=!!settings[key];try{localStorage.setItem('yudeng_chapter1_settings',JSON.stringify(settings));}catch{}}
  function hideModals(){for(const id of ['dialogue','choice','journal','pause','ending','puzzle'])$(id).hidden=true;dialog=null;document.querySelector('.hud').classList.remove('subdued');}
  function setQuest(open){$('quest-toggle').setAttribute('aria-expanded',String(open));$('objective').hidden=!open;}
  function start(saved=null){hideModals();model=new Game(saved);playing=true;particles=[];hintTier=0;healthLast=-1;objectiveLast='';accumulator=0;lastTime=performance.now();$('title-screen').hidden=true;$('game-screen').hidden=false;canvas.focus();roomIntro();save(model.snapshot());ambient();}
  function title(){if(model){model.clearInput();save(model.snapshot());}playing=false;hideModals();$('title-screen').hidden=false;$('game-screen').hidden=true;refreshSaveSummary();ambient();($('continue').hidden?$('start'):$('continue')).focus({preventScroll:true});}
  function roomIntro(){toastTime=0;$('toast').hidden=true;roomTime=4.5;hintTier=0;transitionTime=settings.reducedMotion?0:.7;const r=ROOMS[model.room];$('room-number').textContent='第一章 · 河镇';$('room-intro-name').textContent=r.name;$('room-subtitle').textContent=r.subtitle;$('room-intro').style.opacity='1';setQuest(true);questTime=8;ambient();}
  function showToast(text){$('toast').textContent=text;$('toast').hidden=false;toastTime=4.6;}
  function showDialogue(lines,resolve){dialog={lines,index:0,resolve,visible:0,elapsed:0,text:''};$('dialogue').hidden=false;model.clearInput();paintLine();sound('ui_confirm',.16);}
  function paintLine(){const [speaker,text]=dialog.lines[dialog.index];dialog.text=text;dialog.elapsed=0;dialog.visible=settings.typewriter&&!settings.reducedMotion?0:text.length;$('speaker').textContent=speaker;$('line').textContent=text.slice(0,dialog.visible);$('dialogue-position').textContent=String(dialog.index+1).padStart(2,'0')+' / '+String(dialog.lines.length).padStart(2,'0');drawPortrait(speaker);setDialogueButton();$('next-line').focus({preventScroll:true});}
  function setDialogueButton(){$('next-line').firstChild.textContent=dialog.visible<dialog.text.length?'显示整句 ':dialog.index===dialog.lines.length-1?'收好这句话 ':'继续 ';}
  function nextLine(){if(!dialog)return;if(dialog.visible<dialog.text.length){dialog.visible=dialog.text.length;$('line').textContent=dialog.text;setDialogueButton();return;}sound('ui_confirm',.13);dialog.index++;if(dialog.index<dialog.lines.length)paintLine();else{const code=dialog.resolve;dialog=null;$('dialogue').hidden=true;model.resolve(code);canvas.focus();}}
  const journalPages=['clues','map','controls'];
  function journalPage(page){for(const name of journalPages){$(name+'-page').hidden=name!==page;$(name+'-tab').setAttribute('aria-selected',String(name===page));$(name+'-tab').tabIndex=name===page?0:-1;}if(page==='map')paintMap();}
  function paintMap(){
    const route=['ferry','teahouse','town','workshop','courtyard','channel','lockhouse','altar','lowstreet','bellroof','reedbank','grain','sluice','ending'];
    const milestones={ferry:['met_ferryman'],teahouse:['heard_witness'],town:['ledger_found'],workshop:['timeline_solved'],courtyard:['wall_tree_solved'],channel:['old_contract_found'],lockhouse:['pipes_solved'],altar:['low_street_evacuated'],lowstreet:['residents_counted'],bellroof:['bell_signal'],reedbank:['new_rope'],grain:['grain_moved'],sluice:['sluice_open'],ending:['chapter_finished']};
    const visited=new Set(model.visitedRooms);$('map-summary').textContent='已走过 '+visited.size+' / '+route.length+' 处地点 · 当前在'+ROOMS[model.room].name;
    $('map-list').replaceChildren();for(const id of route){const current=id===model.room,done=milestones[id].every(flag=>model.flags[flag]),seen=visited.has(id);const row=document.createElement('li');row.className='map-room'+(current?' current':'')+(done?' complete':'');if(current)row.setAttribute('aria-current','location');const status=document.createElement('span');status.className='map-symbol';status.textContent=current?'●':done?'✓':seen?'◌':'○';status.setAttribute('aria-hidden','true');const name=document.createElement('strong');name.textContent=ROOMS[id].name;const detail=document.createElement('span');detail.className='map-status';detail.textContent=(current?'所在 · ':'')+(done?'已办妥':seen?'已到访':'待探访')+(id==='grain'&&model.plan==='fast'?' · 此行绕过':'');row.append(status,name,detail);$('map-list').append(row);}
    $('map-objective').textContent='下一步：'+model.objective();
  }
  function showJournal(){if(!model||!playing||blocked())return;$('journal').hidden=false;model.clearInput();journalPage('clues');const clues=[
    [model.flags.heard_witness,'沈先生的三夜','扩仓后灯还亮了三夜；第四夜，低街进水。'],[model.flags.receipt_read,'借石收据','新梁未到镇时，河口刻石已借去垫仓。'],[model.flags.lamp_tested,'灯芯试验','卸下的灯芯在修灯坊仍能稳定发光。'],[model.flags.timeline_solved,'证据对上了','问题是河契断了，换灯芯不能解决。'],[model.flags.kite_returned,'阿绫的燕子','阿绫拿回了父亲的纸鸢，也送来旧河口画。'],[model.flags.pipes_solved,'接好的旧渠','试水通过石室、中井和底槽，回到渡口；民居支渠未受水。'],[model.flags.residents_counted,'低街人数','老严和阿绫都已到高街，最后两户确认安全。'],[model.flags.bell_signal,'河上回灯','撤离完成的钟序得到河上回应。'],[model.flags.new_rope,'新闸索','外滩带来的干索可代替旧闸的烂绳。'],[model.flags.watermark_read,'外滩水痕','旧水位低于窗沿，河口的警示需要专人值守。'],[model.flags.met_ferryman,'渡口的水','归山时，水进入了原本受镇灯保护的屋舍。'],
    [model.flags.ledger_found,'粮仓扩建账册','新仓的墙压在旧水口上。镇灯衰弱可能与这件事有关。'],
    [model.flags.old_contract_found,'河底的旧契','留水路三丈，夜不侵民居。人与河都需要履行约定。'],
    [model.flags.low_street_evacuated,'低街撤离','周叔已经把低街居民带到高处。开闸不会伤及他们。'],
    [model.plan,'开闸方案',model.plan==='safe'?'先把存粮运走，再开水闸。':'先救镇灯；如实记录粮食损失，后续筹粮。'],
    [model.flags.grain_moved,'撤离船上的粮','过冬的粮食已安全移出危险区。'],
    [model.flags.courtyard_inspected,'晒板刻字','低处留光，树梢借阴。晒板沿轨道移位，可以在灯圈内留下阴影。'],
    [model.flags.channel_inspected,'水路刻图','上游入河龛，两段下游通向河口。封石亮则堵、暗则通，水尺记录涨退。'],
    [model.flags.sluice_inspected,'闸台修缮记录','闸机须近灯稳形；检修梯不随灯光变化。墙脚留有矮道。'],
    [model.flags.ladder_deployed,'固定退路','检修梯已放下，不随灯照变化；梯旁 W / ↑ 上行，S / ↓ 下行。'],
    [model.experiment?.observed?.length,'修灯坊的对照试验','已记录 '+(model.experiment?.observed?.length||0)+' 组观测。芯与水路各有两个状态，改变一项，才能看出影响来自哪里。']];
    $('clue-list').replaceChildren();const recorded=clues.filter(c=>c[0]);for(const [,name,text]of recorded){const d=document.createElement('article');d.className='clue';const strong=document.createElement('strong');strong.textContent=name;const p=document.createElement('p');p.textContent=text;d.append(strong,p);$('clue-list').append(d);}if(!recorded.length){const p=document.createElement('p');p.className='empty-journal';p.textContent='纸页还是空的。先听听渡口的人怎么说。';$('clue-list').append(p);}$('clue-count').textContent=recorded.length+' 条记录';
    $('hint-text').hidden=true;$('hint-text').textContent='';$('more-hint').textContent='要一个方向';$('clues-tab').focus({preventScroll:true});
  }
  function closeJournal(){$('journal').hidden=true;canvas.focus();}
  function pause(){if(!playing||!$('ending').hidden||($('pause').hidden&&blocked()))return;model.clearInput();$('pause').hidden=!$('pause').hidden;if(!$('pause').hidden){save(model.snapshot());$('save-status').textContent=saveFailed?'浏览器未能保存进度，请暂时保留本页。':'已保存：'+progressText(loadSave())+'。从本地点入口继续，线索和机关推演会保留。';$('resume').focus({preventScroll:true});}else canvas.focus();}
  function ending(event){$('ending').hidden=false;model.clearInput();$('ending-copy').textContent=event.plan==='safe'?'低街的人平安，过冬的粮也留了下来。河水重新沿旧路流向下游，渡婆承诺涨水前敲钟。河镇继续亮着自己的灯。':'低街的人平安，镇灯也恢复了稳定。部分存粮被水损毁，阿照把损失如实写进文书；下一次巡灯，还要替这里寻找粮食。';if(model.flags.kite_returned)$('ending-copy').textContent+=' 阿绫把修好的燕子留在渡口，等下一次巡灯。';const minutes=Math.max(1,Math.round(event.seconds/60));$('ending-facts').textContent='河契重订　 /　 '+(event.plan==='safe'?'存粮保全':'先救镇灯')+'　 /　 巡灯 '+minutes+' 分钟';sound('quest_complete',.35);$('ending-title').focus({preventScroll:true});}
  function consume(){for(const e of model.drain()){
    if(e.type==='save')save(e.snapshot);else if(e.type==='toast')showToast(e.text);else if(e.type==='sound')sound(e.id,e.volume);
    else if(e.type==='dialogue')showDialogue(e.lines,e.resolve);else if(e.type==='room')roomIntro();else if(e.type==='choice'){$('choice').hidden=false;model.clearInput();$('choice-safe').focus({preventScroll:true});}
    else if(e.type==='board')showBoard(e.kind);else if(e.type==='motion')particles.push({x:e.x,y:e.y,time:.6,kind:e.kind});else if(e.type==='ending')ending(e);else if(e.type==='particle')particles.push({...e,time:.5});else if(e.type==='switch')particles.push({x:ROOMS[model.room].groups.find(g=>g.id===e.id).anchor[0],y:ROOMS[model.room].groups.find(g=>g.id===e.id).anchor[1],time:.6,kind:'switch'});
  }}
  const puzzleUI=window.YuPuzzles.create({getModel:()=>model,consume,canvas});
  function drawPortrait(speaker){const id={阿照:'azhao_idle_0',七两:'qiliang_idle',周叔:'ferryman',禾婶:'grain_keeper',沈先生:'teacher',阿绫:'child',茶婆:'tea_woman',陈墨:'craftsman',老严:'old_man',渡婆:'dupo_command'}[speaker]||'qiliang_idle';const f=frames['portrait_'+id]||frames[id];if(!f||!images[f.file]){window.Nature.portrait(portraitCtx,speaker,performance.now()/1000);return;}const [sx,sy,w,h]=f.rect,cut=speaker==='七两'?h:h*.68,scale=Math.min(226/w,270/cut);portraitCtx.clearRect(0,0,240,280);portraitCtx.save();const glow=portraitCtx.createRadialGradient(110,135,10,120,180,160);glow.addColorStop(0,'#d5ac6240');glow.addColorStop(1,'#d5ac6200');portraitCtx.fillStyle=glow;portraitCtx.fillRect(0,0,240,280);portraitCtx.drawImage(images[f.file],sx,sy,w,cut,120-w*scale/2,276-cut*scale,w*scale,cut*scale);portraitCtx.restore();}
  function render(time){window.Nature.render(ctx,model,time,images,particles,dialog?dialog.lines[dialog.index][0]:null);}
  function closeBoard(){puzzleUI.close();}
  function showBoard(kind){puzzleUI.show(kind);}
  function setText(id,text){if($(id).textContent!==text)$(id).textContent=text;}
  function updateInteractPrompt(near,isBlocked){
    const el=$('interact-prompt');
    el.hidden=!near||isBlocked||model.flowTimer>0;
    if(el.hidden)return;
    const label=el.querySelector('span'),key=el.querySelector('kbd');
    if(label.textContent!==near.label)label.textContent=near.label;
    const keyLabel=window.matchMedia('(pointer: coarse)').matches?'交互':'E';
    if(key.textContent!==keyLabel)key.textContent=keyLabel;
    // Measure the compact prompt so long labels and edge targets stay in view.
    const width=canvas.clientWidth,height=canvas.clientHeight,halfWidth=el.offsetWidth/2;
    const x=Math.max(8+halfWidth,Math.min(width-8-halfWidth,near.x/canvas.width*width));
    const y=Math.max(8,Math.min(height-8-el.offsetHeight,(near.y-142)/canvas.height*height-el.offsetHeight));
    el.style.left=x+'px';
    el.style.top=y+'px';
  }
  function updateHUD(){const p=model.player,o=model.objective();if(o!==objectiveLast){$('objective').textContent=o;objectiveLast=o;setQuest(true);questTime=8;}setText('room-name',ROOMS[model.room].name);
    setText('lamp-status',model.carryGrain?'双手抱粮 · 灯留岸上':model.lamp?'灯已挂出 · Q 取灯':'灯在手中');
    let state='';if(model.room==='courtyard')state='桥：'+(model.group('courtyard_bridge').human?'石桥':'退去')+'　院墙：'+(model.group('wall_tree').human?'石墙':'古柳');
    else if(model.room==='channel')state='上游：'+(model.group('water_inlet').human?'封':'开')+'　下游一：'+(model.group('water_outlet_a').human?'堵':'通')+'　下游二：'+(model.group('water_outlet_b').human?'堵':'通')+'\n水尺：'+Math.round(model.waterLevel*100)+'%';
    else if(model.room==='sluice')state='院墙：'+(model.group('final_wall').human?'石墙':'古柳')+'　闸机：'+(model.group('gate_machine').human?'齿轮':'树根')+'\n检修梯：'+(model.flags.ladder_deployed?'已放下':'折叠');
    if(model.shadeControl)state+='\n'+(model.shadeControl.axis==='height'?'升降轮':'横移绞盘')+'：'+(model.shadeMoving?'转动中':'停稳');
    $('puzzle-status').hidden=!state;if($('puzzle-status').textContent!==state)$('puzzle-status').textContent=state;
    const controlText=model.shadeControl?(model.shadeControl.axis==='height'?'W / S · 转动升降轮':'A / D · 转动横移绞盘')+'　松方向键停稳　E / Esc 松手锁住':model.player.climbing?'W / S · 沿梯上下　空格 · 离开梯子':'A / D 移动　空格 跳跃　E 交互　H 巡灯册';
    if($('controls-hint').textContent!==controlText)$('controls-hint').textContent=controlText;
    if(p.hp!==healthLast){$('health').replaceChildren();for(let i=0;i<4;i++){const s=document.createElement('span');s.className='heart'+(i>=p.hp?' empty':'');$('health').append(s);}$('health').setAttribute('aria-label','生命值 '+p.hp+'/4');healthLast=p.hp;}
    const near=model.nearby(),isBlocked=blocked();updateInteractPrompt(near,isBlocked);document.querySelector('.hud').classList.toggle('subdued',isBlocked);$('controls-hint').hidden=isBlocked;$('puzzle-status').hidden=!state||isBlocked;
  }
  function tick(now){const dt=Math.min(.05,(now-lastTime)/1000||0);lastTime=now;if(playing&&model){model.running=!blocked();if(model.running){accumulator+=dt;while(accumulator>=1/120){model.update(1/120);accumulator-=1/120;if(model.events.some(e=>['dialogue','choice','ending','board'].includes(e.type)))break;}}else accumulator=0;puzzleUI.tick(dt);consume();toastTime-=dt;if(toastTime<=0)$('toast').hidden=true;roomTime-=dt;transitionTime=Math.max(0,transitionTime-dt);$('scene-veil').style.opacity=String(transitionTime/.7*.75);$('room-intro').style.opacity=roomTime>2&&!blocked()?'1':'0';if(questTime>0&&!blocked()){questTime-=dt;if(questTime<=0&&document.activeElement!==$('quest-toggle'))setQuest(false);}for(const p of particles)p.time-=dt;particles=particles.filter(p=>p.time>0);render(now/1000);updateHUD();}if(dialog){if(dialog.visible<dialog.text.length){dialog.elapsed+=dt;const count=Math.min(dialog.text.length,Math.floor(dialog.elapsed*42));if(count>dialog.visible){dialog.visible=count;$('line').textContent=dialog.text.slice(0,count);setDialogueButton();}}drawPortrait(dialog.lines[dialog.index][0]);}requestAnimationFrame(tick);}
  function trapFocus(e){if(e.code!=='Tab'||!playing)return false;const top=['pause','ending','puzzle','journal','choice','dialogue'].map($).find(el=>!el.hidden);if(!top)return false;const focusables=[...top.querySelectorAll('button:not([disabled]),input:not([disabled]),[tabindex="0"]')].filter(el=>el.getClientRects().length);if(!focusables.length)return false;const first=focusables[0],last=focusables[focusables.length-1];if(e.shiftKey&&(document.activeElement===first||!top.contains(document.activeElement))){e.preventDefault();last.focus();}else if(!e.shiftKey&&(document.activeElement===last||!top.contains(document.activeElement))){e.preventDefault();first.focus();}return true;}
  window.addEventListener('keydown',e=>{
    if($('restart-confirmation').open||!playing||e.ctrlKey||e.metaKey||e.altKey)return;
    if(trapFocus(e))return;
    if(!$('dialogue').hidden){if(['KeyE','Enter','Space'].includes(e.code)){e.preventDefault();if(!e.repeat)nextLine();}return;}
    if(e.code==='Escape'){e.preventDefault();if(e.repeat)return;if(model.shadeControl){model.stopShadeControl();return;}if(!$('puzzle').hidden){closeBoard();return;}if(!$('journal').hidden)closeJournal();else if($('choice').hidden)pause();return;}
    if(e.code==='KeyH'){e.preventDefault();if(e.repeat)return;if(!$('journal').hidden)closeJournal();else if(!blocked())showJournal();return;}
    if(e.code==='KeyM'){if(!e.repeat)toggleSound();return;}if(blocked())return;if(e.code==='Enter'&&document.activeElement===canvas){e.preventDefault();if(!e.repeat)model.press('interact');return;}const action=keymap[e.code];if(action){e.preventDefault();if(!e.repeat)model.press(action);}
  });
  window.addEventListener('keyup',e=>{if(model&&keymap[e.code])model.release(keymap[e.code]);});
  window.addEventListener('blur',()=>{if(model)model.clearInput();if(playing&&!blocked())pause();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&model){model.clearInput();save(model.snapshot());if(playing&&!blocked())pause();}});
  $('start').onclick=requestRestart;$('continue').onclick=()=>start(loadSave());$('next-line').onclick=nextLine;$('journal-btn').onclick=showJournal;$('close-journal').onclick=closeJournal;$('more-hint').onclick=()=>{$('hint-text').hidden=false;$('hint-text').textContent=model.hint(hintTier++);$('more-hint').textContent='再提醒一步';};$('pause-btn').onclick=pause;$('resume').onclick=pause;$('to-title').onclick=title;$('ending-title').onclick=title;$('play-again').onclick=requestRestart;$('title-sound').onclick=toggleSound;$('sound-btn').onclick=toggleSound;$('setting-sound').onchange=toggleSound;
  $('quest-toggle').onclick=()=>{setQuest($('quest-toggle').getAttribute('aria-expanded')!=='true');questTime=0;};
  for(const [index,name]of journalPages.entries()){$(name+'-tab').onclick=()=>journalPage(name);$(name+'-tab').onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.code)){e.preventDefault();e.stopPropagation();const next=e.code==='Home'?journalPages[0]:e.code==='End'?journalPages.at(-1):journalPages[(index+(e.code==='ArrowLeft'?-1:1)+journalPages.length)%journalPages.length];journalPage(next);$(next+'-tab').focus();}};}
  for(const [id,key]of [['setting-large-text','largeText'],['setting-reduced-motion','reducedMotion'],['setting-typewriter','typewriter']])$(id).onchange=e=>{settings[key]=e.target.checked;applySettings();};
  $('choice-safe').onclick=()=>{$('choice').hidden=true;model.choose('safe');consume();canvas.focus();};$('choice-fast').onclick=()=>{$('choice').hidden=true;model.choose('fast');consume();canvas.focus();};
  window.YuControls.bind({root:$('touch-controls'),getModel:()=>model,enabled:()=>!!model&&playing&&!blocked()});
  setInterval(()=>{if(model&&playing)save(model.snapshot());},15000);
  applySettings();syncSound();refreshSaveSummary();$('continue').disabled=true;for(const id of ['choice','ending']){$(id).setAttribute('role','dialog');$(id).setAttribute('aria-modal','true');}
  async function prepareGame() {
    const progressBar = $('load-progress');
    const retry = $('retry-load');
    retry.disabled = true;
    $('load-error').hidden = true;
    $('start').textContent = '正在整理灯具…';
    $('load-caption').textContent = '正在准备游戏素材';
    const pending = ASSETS.images.filter(name => !images[name]);
    let loaded = ASSETS.images.length - pending.length;
    let failed = 0;
    function updateProgress() {
      const percent = Math.round(loaded / ASSETS.images.length * 100);
      progressBar.setAttribute('aria-valuenow', String(percent));
      progressBar.firstElementChild.style.width = percent + '%';
      $('load-caption').textContent = '正在准备游戏素材 · ' + percent + '%';
    }
    updateProgress();
    async function loadBatch() {
      while (pending.length) {
        const name = pending.shift();
        try {
          images[name] = await window.YuImages.gameImage(name);
          loaded++;
          updateProgress();
        } catch (error) {
          failed++;
        }
      }
    }
    // Limit concurrent downloads so the timeout does not include a long browser queue.
    await Promise.all(Array.from({length: Math.min(4, pending.length)}, loadBatch));
    if (failed) {
      $('start').textContent = '素材读取失败';
      $('load-caption').textContent = '部分素材未载入';
      $('load-error-message').textContent = failed + ' 张图片未能载入。检查网络连接后，点击重试加载。';
      $('load-error').hidden = false;
      retry.disabled = false;
      return;
    }
    $('start').disabled = false;
    $('continue').disabled = false;
    $('start').textContent = '启程巡灯';
    progressBar.classList.add('complete');
    $('load-caption').textContent = '进度自动保存在这台设备';
    requestAnimationFrame(tick);
  }
  $('retry-load').onclick = prepareGame;
  prepareGame();
})();
