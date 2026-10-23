const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {Game}=require('../src/chapter.js');
let playwright;
try { playwright=require('playwright'); }
catch { playwright=require(path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')); }
const base=process.env.GAME_URL||'http://127.0.0.1:8774/'+encodeURIComponent(path.basename(path.resolve(__dirname,'..')))+'/';
const docs=path.resolve(__dirname,'../docs');
const key='yudeng_chapter1_game_v4';
function browserPath(){
  if(process.env.BROWSER_EXECUTABLE)return process.env.BROWSER_EXECUTABLE;
  const cache=path.join(process.env.LOCALAPPDATA||'', 'ms-playwright');
  if(fs.existsSync(cache)){
    for(const dir of fs.readdirSync(cache).filter(v=>/^chromium-\d+$/.test(v)).sort((a,b)=>Number(b.split('-')[1])-Number(a.split('-')[1]))){
      const candidate=path.join(cache,dir,'chrome-win64/chrome.exe');if(fs.existsSync(candidate))return candidate;
    }
  }
  return undefined;
}
const results=[],errors=[];
async function pageFor(browser,options={},saved=null,denyStorage=false){
  const context=await browser.newContext(options);
  await context.addInitScript(({key,saved,deny})=>{
    if(saved)localStorage.setItem(key,JSON.stringify(saved));
    localStorage.setItem('yudeng_sound','off');
    if(deny)Storage.prototype.setItem=function(){throw new DOMException('Storage disabled','QuotaExceededError');};
  },{key,saved,deny:denyStorage});
  const page=await context.newPage();
  page.on('pageerror',e=>errors.push('page: '+e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text());});
  page.on('requestfailed',r=>{if(!r.failure().errorText.includes('ERR_ABORTED'))errors.push('request: '+r.url()+' '+r.failure().errorText);});
  page.on('response',r=>{if(r.status()>=400)errors.push('HTTP '+r.status()+': '+r.url());});
  return {context,page};
}
async function ready(page){await page.goto(base+'index.html');await page.locator('#start').waitFor();await page.waitForFunction(()=>!document.getElementById('start').disabled);}
async function visible(page,selector){await page.locator(selector).waitFor({state:'visible'});}
async function assertNoOverflow(page){assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'horizontal overflow');}
async function tapHold(page,selector,ms=320){const box=await page.locator(selector).boundingBox();assert.ok(box,selector+' visible');await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.waitForTimeout(ms);await page.mouse.up();}
(async()=>{
  const browser=await playwright.chromium.launch({headless:true,executablePath:browserPath()});
  try {
    const desktop=await pageFor(browser,{viewport:{width:1280,height:800}}),p=desktop.page;
    await ready(p);await assertNoOverflow(p);await p.locator('#start').click();await visible(p,'#game-screen');
    await p.locator('#journal-btn').click();await p.locator('#map-tab').click();
    assert.equal(await p.locator('.map-room').count(),14);assert.equal(await p.locator('[aria-current="location"] strong').textContent(),'渡口');assert.match(await p.locator('#map-summary').textContent(),/1 \/ 14/);
    await p.locator('#map-tab').press('End');assert.equal(await p.locator('#controls-tab').getAttribute('aria-selected'),'true');
    await p.locator('#controls-tab').press('Home');assert.equal(await p.locator('#clues-tab').getAttribute('aria-selected'),'true');
    await p.locator('#close-journal').focus();await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement.id),'clues-tab');
    await p.locator('#map-tab').click();const closeBox=await p.locator('#close-journal').boundingBox();assert.ok(closeBox.y+closeBox.height<=800,'journal close remains visible');await p.screenshot({path:path.join(docs,'试玩_20261014_桌面.png')});
    await p.locator('#close-journal').click();await p.locator('#pause-btn').click();assert.match(await p.locator('#save-status').textContent(),/已保存.*入口/);
    await p.locator('#to-title').click();assert.match(await p.locator('#save-summary').textContent(),/渡口/);
    const before=await p.evaluate(key=>localStorage.getItem(key),key);
    await p.locator('#start').click();await visible(p,'#restart-confirmation');assert.equal(await p.evaluate(()=>document.activeElement.id),'restart-cancel');
    await p.locator('#restart-cancel').click();assert.equal(await p.evaluate(key=>localStorage.getItem(key),key),before);assert.equal(await p.evaluate(()=>document.activeElement.id),'start');
    await p.locator('#start').click();await p.keyboard.press('Escape');assert.equal(await p.locator('#restart-confirmation').evaluate(el=>el.open),false);
    await p.locator('#start').click();await p.locator('#restart-confirm').click();await visible(p,'#game-screen');
    assert.equal(JSON.parse(await p.evaluate(key=>localStorage.getItem(key),key)).room,'ferry');
    results.push('desktop: map, keyboard tabs, modal focus, saved summary, cancel/Escape/reset');
    console.log(results.at(-1));await desktop.context.close();

    const old={...new Game().snapshot(),room:'workshop',seconds:420,flags:{heard_witness:true},visitedRooms:undefined,experiment:{core:'old',channel:'flow',observed:17},evidenceDraft:{order:'bad',theory:'river'}};
    const legacy=await pageFor(browser,{viewport:{width:1280,height:800}},old);await ready(legacy.page);
    assert.match(await legacy.page.locator('#save-summary').textContent(),/修灯坊.*7 分钟.*旧存档/);
    await legacy.page.locator('#continue').click();await visible(legacy.page,'#game-screen');await legacy.page.locator('#journal-btn').click();await legacy.page.locator('#map-tab').click();
    assert.match(await legacy.page.locator('#map-summary').textContent(),/1 \/ 14.*修灯坊/);
    const renewed=JSON.parse(await legacy.page.evaluate(key=>localStorage.getItem(key),key));assert.ok(renewed.savedAt);assert.deepEqual(renewed.experiment.observed,[]);assert.deepEqual(renewed.evidenceDraft.order,[]);
    results.push('legacy: malformed optional arrays, saved time and room restoration');console.log(results.at(-1));await legacy.context.close();

    const denied=await pageFor(browser,{viewport:{width:1280,height:800}},null,true);await ready(denied.page);await denied.page.locator('#start').click();await denied.page.locator('#pause-btn').click();
    assert.match(await denied.page.locator('#save-status').textContent(),/未能保存/);results.push('storage failure: play continues with an explicit save status');console.log(results.at(-1));await denied.context.close();

    for(const [name,viewport] of [['竖屏',{width:390,height:844}],['横屏',{width:844,height:390}]]){
      const phone=await pageFor(browser,{viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1}),m=phone.page;
      await ready(m);await assertNoOverflow(m);await m.locator('#start').tap();await visible(m,'#game-screen');
      for(const action of ['up','down','reset','left','right','jump','interact']){
        const b=m.locator('#touch-controls [data-action="'+action+'"]');assert.ok(await b.isVisible(),action);
        const r=await b.boundingBox();assert.ok(r.x>=0&&r.y>=0&&r.x+r.width<=viewport.width+1&&r.y+r.height<=viewport.height+1,action+' in '+name);
      }
      await tapHold(m,'#touch-controls [data-action="right"]');assert.equal(await m.locator('#touch-controls .held').count(),0);
      await m.screenshot({path:path.join(docs,'试玩_20261014_'+name+'.png')});
      await m.locator('#journal-btn').tap();await m.locator('#map-tab').tap();await assertNoOverflow(m);await m.locator('#close-journal').tap();
      await m.locator('#pause-btn').tap();await m.locator('#setting-large-text').check();await m.locator('#resume').tap();
      await m.goto(base+encodeURIComponent('机关练习.html'));await m.waitForFunction(()=>document.getElementById('result').textContent.includes('选择一个机关'));await m.locator('#practice-shade').tap();
      await m.locator('#practice-touch [data-action="interact"]').tap();await m.waitForFunction(()=>model.shadeControl!==null);
      const shadeBefore=await m.evaluate(()=>model.shadeX);await tapHold(m,'#practice-touch [data-action="right"]',600);
      const shadeAfter=await m.evaluate(()=>model.shadeX);assert.ok(shadeAfter>shadeBefore+12,'winch hold advances shade');await m.waitForTimeout(220);const stopped=await m.evaluate(()=>model.shadeX);await m.waitForTimeout(250);assert.ok(Math.abs(await m.evaluate(()=>model.shadeX)-stopped)<2,'released winch stays stopped');
      // Exercise a real touch cancel after a pointer was captured on the button.
      const session=await phone.context.newCDPSession(m),buttonBox=await m.locator('#practice-touch [data-action="left"]').boundingBox();
      await session.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:buttonBox.x+20,y:buttonBox.y+20,id:1}]});
      await m.waitForTimeout(100);assert.equal(await m.locator('#practice-touch .held').count(),1);
      await session.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});assert.equal(await m.locator('#practice-touch .held').count(),0);assert.equal(await m.evaluate(()=>!!model.held.left),false);
      await m.locator('#practice-pipes').tap();await visible(m,'#puzzle');const rotations=await m.evaluate(()=>model.pipeRotations.slice());
      await m.locator('#pipe-direction').tap();assert.equal(await m.locator('#pipe-direction').getAttribute('aria-pressed'),'true');await m.locator('[data-pipe="0"]').tap();assert.equal(await m.evaluate(()=>model.pipeRotations[0]),(rotations[0]+3)%4);
      await m.locator('#undo-puzzle').tap();assert.deepEqual(await m.evaluate(()=>model.pipeRotations),rotations);
      await m.locator('#close-puzzle').tap();await m.locator('#practice-evidence').tap();assert.match(await m.locator('#puzzle-title').textContent(),/修灯案/);
      await m.locator('#close-puzzle').tap();await m.locator('#practice-sluice').tap();assert.match(await m.locator('#puzzle-title').textContent(),/闸|压/);
      await m.locator('#close-puzzle').focus();await m.keyboard.press('Tab');assert.ok(await m.evaluate(()=>document.getElementById('puzzle').contains(document.activeElement)),'practice modal keeps focus');
      results.push(name+': responsive game, full touch controls, held winch/release/cancel, all four practices');console.log(results.at(-1));await phone.context.close();
    }
    const preview=await pageFor(browser,{viewport:{width:1280,height:800}});await preview.page.goto(base+encodeURIComponent('美术预览.html'));await preview.page.waitForFunction(()=>document.querySelectorAll('#maps button').length===14);await preview.page.locator('#scene').selectOption('sluice');await preview.page.locator('#pose').selectOption('climb');await preview.page.locator('#form').click();
    await preview.page.goto(base+encodeURIComponent('开始游戏.html'));assert.equal(await preview.page.locator('.card a').count(),3);results.push('art preview and packaged launcher');await preview.context.close();
    assert.deepEqual(errors,[],'browser console, page and network errors');
    fs.writeFileSync(path.join(docs,'browser_report.json'),JSON.stringify({date:'2026-10-14',browser:'Chromium',passed:true,checks:results,errors},null,2)+'\n');
    console.log(JSON.stringify({passed:true,groups:results.length,errors}));
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
