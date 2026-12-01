const assert=require('node:assert/strict');
const path=require('node:path');
const os=require('node:os');
let playwright;
try { playwright=require('playwright'); }
catch { playwright=require(path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')); }

const base=process.env.GAME_URL||'http://127.0.0.1:8774/';
(async()=>{
  const browser=await playwright.chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE});
  const errors=[];
  try{
    const page=await browser.newPage({viewport:{width:1280,height:800}});
    page.on('pageerror',error=>errors.push(error.message));
    page.on('response',response=>{if(response.status()>=400)errors.push(response.status()+' '+response.url());});
    await page.goto(base+'visual-assets/');
    await page.waitForFunction(()=>document.body.dataset.ready==='true');
    const animationNames=await page.locator('#animSelect option').evaluateAll(options=>options.map(option=>option.value));
    assert.ok(animationNames.includes('qiliang_follow_jump'),'asset page exposes Qiliang follow-jump motion');
    assert.equal(await page.getByRole('link',{name:'角色修订图集 PNG'}).count(),1);
    await page.waitForFunction(()=>document.querySelector('#anim').getContext('2d').getImageData(100,20,180,260).data.some(Boolean));
    const atlas=await page.evaluate(()=>YuCharacterArt);
    const followerJump=atlas.animations.qiliang_follow_jump;
    const expectedFrames=followerJump.frames;
    assert.equal(new Set(expectedFrames).size,12);
    const walks=Object.entries(atlas.animations).filter(([id])=>id.endsWith('_walk')&&!id.startsWith('azhao_'));
    assert.equal(walks.length,10);
    for(const [id,action] of walks){
      assert.ok(animationNames.includes(id));
      assert.equal(new Set(action.frames).size,action.frames.length);
      assert.ok(action.frames.length>=11);
    }
    assert.equal(await page.locator('#grid canvas[aria-label="七两·腾空屈膝"]').count(),0);
    await page.selectOption('#animSelect','ferryman_walk');
    await page.locator('#animFrame').evaluate(input=>{input.value='3';input.dispatchEvent(new Event('input'));});
    await page.waitForFunction(()=>document.querySelector('#animPose').textContent==='3 / 13 · 周叔·第一步承重');
    assert.equal(await page.locator('#animToggle').textContent(),'播放');
    assert.equal(await page.locator('canvas[aria-label="阿照·闪避"]').count(),0);
    const azhao=Object.entries(atlas.animations).filter(([id])=>id.startsWith('azhao_'));
    assert.equal(azhao.length,13);
    for(const [id,action] of azhao){
      assert.ok(animationNames.includes(id));
      assert.equal(new Set(action.frames).size,action.frames.length);
      assert.ok(action.frames.length>=(id.endsWith('_idle')?8:11));
      assert.equal(action.durationMs.length,action.frames.length);
    }
    await page.selectOption('#animSelect','boat_hand_walk');
    assert.equal(await page.locator('#frameStrip button').count(),11);
    await page.waitForFunction(() => [...document.querySelectorAll('#frameStrip canvas')].every(canvas =>
      canvas.getContext('2d').getImageData(0,0,canvas.width,90).data.some(Boolean)));
    await page.locator('#frameStrip button').last().click();
    await page.waitForFunction(()=>document.querySelector('#animPose').textContent.includes('11 / 11 · 船工'));
    await page.waitForTimeout(100);
    const [download]=await Promise.all([
      page.waitForEvent('download'),
      page.locator('#animDownload').click(),
    ]);
    assert.ok(download.suggestedFilename().endsWith('.png'));
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
    await page.setViewportSize({width:1280,height:800});

    await page.addInitScript(()=>{
      window.__qiliangFrames=[];
      window.__npcFrames={};
      window.__azhaoFrames=[];
      window.__landingDust=0;
      window.__waterParticles=0;
      const draw=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(...args){
        const image=args[0];
        if(args.length===9&&image instanceof HTMLImageElement&&image.src.includes('/river_town_cast.')){
          const frame=window.YuCharacterArt.frames.find(frame=>frame.rect[0]===args[1]&&frame.rect[1]===args[2]&&frame.rect[2]===args[3]&&frame.rect[3]===args[4]);
          if(frame?.id.startsWith('qiliang_'))window.__qiliangFrames.push({id:frame.id,y:this.getTransform().f});
          if(frame?.id.startsWith('ferryman_walk_'))window.__npcFrames[frame.id]=true;
          if(frame?.id.startsWith('azhao_'))window.__azhaoFrames.push(frame.id);
        }
        return draw.apply(this,args);
      };
      const fill=CanvasRenderingContext2D.prototype.fillRect;
      CanvasRenderingContext2D.prototype.fillRect=function(...args){
        if(this.fillStyle==='#c5ad7e'&&args[3]===1)window.__landingDust++;
        if(this.fillStyle==='#98d7cd'&&args[2]===3&&args[3]===3)window.__waterParticles++;
        return fill.apply(this,args);
      };
    });
    await page.goto(base+'index.html');
    await page.waitForFunction(()=>!document.getElementById('start').disabled);
    await page.locator('#start').click();
    await page.locator('#game').focus();
    await page.waitForFunction(()=>window.__qiliangFrames.some(frame=>frame.id==='qiliang_stand'));
    await page.keyboard.down('Space');
    await page.waitForFunction(()=>window.__qiliangFrames.some(frame=>frame.id==='qiliang_jump_apex'));
    await page.keyboard.up('Space');
    await page.waitForFunction(()=>window.__qiliangFrames.some(frame=>frame.id==='qiliang_land')&&window.__landingDust>0);
    await page.waitForFunction(()=>window.__qiliangFrames.some(frame=>frame.id==='qiliang_jump_recover'));
    const frames=await page.evaluate(()=>window.__qiliangFrames);
    const seen=frames.filter((frame,index)=>index===0||frame.id!==frames[index-1].id).map(frame=>frame.id);
    assert.deepEqual(seen.filter(id=>followerJump.keyFrames.includes(id)),followerJump.keyFrames);
    assert.ok(seen.filter(id=>id.endsWith('_between')).length>=3);
    const initialY=frames.find(frame=>frame.id==='qiliang_stand').y;
    assert.ok(frames.some(frame=>frame.id==='qiliang_jump_apex'&&frame.y<initialY-24));
    assert.ok(frames.some(frame=>frame.id==='qiliang_land'&&Math.abs(frame.y-initialY)<1));
    assert.equal(await page.evaluate(()=>window.__waterParticles),0);
    await page.waitForFunction(()=>Object.keys(window.__npcFrames).length>=4);
    const playerJump=atlas.animations.azhao_carry_jump.keyFrames;
    for(const index of [1,2,3,4,5,6,7]){
      assert.ok((await page.evaluate(()=>window.__azhaoFrames)).includes(playerJump[index]));
    }
    assert.ok((await page.evaluate(()=>window.__azhaoFrames))
      .filter(id=>id.startsWith('azhao_carry_jump')&&id.endsWith('_between')).length>=3);
    await page.keyboard.press('KeyJ');
    const attack=atlas.animations.azhao_carry_attack.frames;
    await page.waitForFunction(last=>window.__azhaoFrames.includes(last),attack.at(-1));
    const playerAttack=await page.evaluate(()=>window.__azhaoFrames.filter(id=>id.startsWith('azhao_carry_attack_cel_')));
    assert.deepEqual([...new Set(playerAttack)],attack);
    assert.deepEqual(errors,[]);
    console.log(JSON.stringify({passed:true,jumpPhases:expectedFrames,walks:walks.length,landingDust:true,assetPage:true,errors:0}));
  }finally{
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
