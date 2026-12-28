from pathlib import Path
from playwright.async_api import async_playwright
import sys, asyncio, platform, importlib.metadata
root=Path(__file__).resolve().parents[1]
save='--capture' in sys.argv
out=root/'evidence'
async def main():
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(channel='chrome',headless=True)
        print('OS kernel',platform.system(),platform.version(),platform.machine())
        print('Chrome',browser.version,'headless; Python',platform.python_version(),'Playwright',importlib.metadata.version('playwright'))
        print('Offline contexts; no linked network assets; real time; each case starts in a fresh browser context.')
        async def run(case):
            touch=case in ['phone','landscape']
            w,h={'phone':(390,844),'landscape':(844,390)}.get(case,(1366,850))
            c=await browser.new_context(offline=True,has_touch=touch,is_mobile=touch,viewport={'width':w,'height':h},device_scale_factor=1)
            p=await c.new_page()
            errors=[]; external=[]
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
            p.on('request',lambda q:external.append(q.url) if q.url.startswith(('http:','https:')) else None)
            await p.goto((root/('starter' if case=='starter' else 'reference')/'index.html').as_uri())
            async def shot(name):
                if save: await p.screenshot(path=out/(name+'.png'),full_page=True)
            async def key(*seq):
                for k in seq: await p.keyboard.press(k)
            async def push(*seq):
                for item in seq:
                    el=p.locator('#'+item)
                    if touch: await el.tap(timeout=5000)
                    else: await el.click(timeout=5000)
            async def cell(x,y):
                r=await p.locator('#field').bounding_box()
                point=[r['x']+r['width']*(x+.5)/20, r['y']+r['height']*(y+.5)/11]
                if touch: await p.touchscreen.tap(*point)
                else: await p.mouse.click(*point)
            async def state():
                return await p.evaluate('Frost.trace(mission())')
            async def until(expr,sec=20):
                await p.wait_for_function('()=>'+expr,timeout=sec*1000,polling=70)
            msg=[]
            try:
                wider=await p.evaluate("document.documentElement.scrollWidth>innerWidth+1")
                assert not wider,'page wider than viewport'
                if case=='starter':
                    await key('1','a','2','b')
                    assert (await p.locator('#count').inner_text()).endswith('2')
                    await push('reset')
                    assert (await p.locator('#count').inner_text()).endswith('0')
                    msg.append('1 A 2 B: 2 records; reset: 0')
                else:
                    await until('window.mission && mission().paused && mission().tick===0',6)
                    await p.wait_for_timeout(180)
                    if case=='win':
                        await shot('start')
                        await push('help','dismiss')
                        await key('ArrowUp','Enter','Shift+a')
                        assert await p.evaluate("mission().units[0].goals.length===2")
                        await key('x','r')
                        await cell(2,4); await cell(7,2)
                        await cell(2,6); await cell(7,8)
                        assert await p.evaluate("mission().orders.length===2")
                        await shot('deploy')
                    elif case=='withdraw':
                        await key('1','a','2','b')
                    elif case=='phone':
                        await push('u0','north','append','south')
                        assert await p.evaluate('mission().units[0].goals.length===2')
                        await push('reset')
                        await cell(2,4);await cell(7,2)
                        await push('u1','south')
                        assert await p.evaluate('mission().orders.length===2')
                        await shot('mobile-plan')
                    elif case=='landscape':
                        await push('u0','north','u1','south')
                        await shot('landscape')
                    if touch: await push('pause')
                    else: await key('Space')
                    if case!='idle':
                        await until('mission().truck.departures===1')
                        if touch:
                            await push('pause','group','escort')
                            await push('pause')
                        else:
                            await key('Space')
                            tick=(await state())['tick']
                            await p.wait_for_timeout(300)
                            assert tick==(await state())['tick']
                            await key('3','f','Space')
                        msg.append('follow@'+str(await p.evaluate('mission().orders.at(-1).tick')))
                    if case=='landscape':
                        assert await p.evaluate('mission().units.every(u=>u.follow)')
                        await push('reset')
                        msg.append('group follow and reset')
                    else:
                        if case=='withdraw':
                            await until('mission().tick>=120')
                            await key('Space')
                            await cell(1,5)
                            msg.append('withdraw@'+str(await p.evaluate('mission().orders.at(-1).tick')))
                            await key('Space')
                        if case=='win':
                            await until('mission().tick>=154')
                            await shot('detour')
                        await until('!!mission().result',120)
                        terminal=await state()
                        result={'idle':'timeout','withdraw':'lost'}.get(case,'win')
                        assert terminal['result']==result,terminal
                        assert await p.locator('#ending').is_visible()
                        msg.append('%s tick %d HP %d'%(result,terminal['tick'],terminal['truck']['hp']))
                        await shot(case)
                        await push('replay')
                        assert (await state())['tick']==0
                        await push('next')
                        assert (await state())['tick']==1
                        assert '(2, 4)' in await p.locator('#loc0').inner_text()
                        assert '(2, 6)' in await p.locator('#loc1').inner_text()
                        await push('prev')
                        assert (await state())['tick']==0
                        if case=='win':
                            await push('play')
                            await until('mission().tick>=155',28)
                            await key('Space')
                            await shot('replay')
                            assert await p.locator('#holds').inner_text() == '北 30/30 南 30/30' or (await p.locator('#holds').inner_text()).count('30/30')==2
                            await key('ArrowLeft','ArrowRight')
                        await p.locator('#seek').press('End')
                        assert (await state())==terminal
                        await push('back','again')
                        assert await p.evaluate('mission().tick===0 && !mission().orders.length && mission().paused && mission().truck.hp===100')
                        msg.append('step +/-1, replay final state equal, fresh reset')
                assert not errors and not external, (errors,external)
                print('PASS',case,('%dx%d'%(w,h)),*msg,'errors=0 external=0',flush=True)
            except Exception:
                print('FAIL',case,errors,external,flush=True)
                if save: await p.screenshot(path='frost-fail-'+case+'.png',full_page=True)
                raise
            finally: await c.close()
        cases=['starter','win','phone','withdraw','idle','landscape']
        if '--short' in sys.argv: cases=['starter','win','phone']
        results=await asyncio.gather(*[run(c) for c in cases],return_exceptions=True)
        await browser.close()
        for e in results:
            if isinstance(e,Exception): raise e
asyncio.run(main())
