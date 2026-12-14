import asyncio, json, time
from playwright.async_api import async_playwright
BASE="https://ahmedmohmedaboelezz6-alt.github.io/AlNoorStore-App/index.html"

async def measure(url,label,press=False,sel=".product-card"):
    async with async_playwright() as p:
        b=await p.chromium.launch(args=["--no-sandbox"])
        ctx=await b.new_context(viewport={"width":390,"height":844},device_scale_factor=3,
            user_agent="Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
            is_mobile=True,has_touch=True)
        page=await ctx.new_page(); cdp=await ctx.new_cdp_session(page)
        await cdp.send("Network.enable"); await cdp.send("Network.setCacheDisabled",{"cacheDisabled":True})
        await cdp.send("Network.emulateNetworkConditions",{"offline":False,"latency":400,
            "downloadThroughput":int(400*1024/8),"uploadThroughput":int(400*1024/8)})
        reqs={}
        def on_req(ev):
            reqs[ev["requestId"]]={"url":ev["request"]["url"],"type":ev["type"]}
        def on_fin(ev):
            r=reqs.get(ev["requestId"])
            if r: r["bytes"]=ev.get("encodedDataLength",0)
        cdp.on("Network.requestWillBeSent",on_req); cdp.on("Network.loadingFinished",on_fin)
        t0=time.time()
        try: await page.goto(url,wait_until="commit",timeout=120000)
        except Exception: pass
        usable=-1
        try:
            await page.wait_for_selector(sel,timeout=120000,state="attached"); usable=round((time.time()-t0)*1000)
        except Exception: pass
        m=await page.evaluate("""()=>{const n=performance.getEntriesByType('navigation')[0]||{};
          const fcp=(performance.getEntriesByName('first-contentful-paint')[0]||{}).startTime||null;
          return {fcp:fcp?Math.round(fcp):null,dcl:Math.round(n.domContentLoadedEventEnd||0),load:Math.round(n.loadEventEnd||0)};}""")
        intro=None
        if press:
            try:
                if await page.locator("#noorVIntroBtn").count():
                    t1=time.time(); b4=sum(r.get("bytes",0) for r in reqs.values())
                    await page.locator("#noorVIntroBtn").click()
                    await page.wait_for_function("()=>{const v=document.getElementById('noorVIntroVideo');return v&&v.currentTime>0.2;}",timeout=120000)
                    intro={"pressToPlayMs":round((time.time()-t1)*1000),"bytes":sum(r.get("bytes",0) for r in reqs.values())-b4}
                else: intro={"noIntro":True}
            except Exception as e: intro={"err":str(e)[:60]}
        tot=sum(r.get("bytes",0) for r in reqs.values())
        by={}
        for r in reqs.values():
            k=r.get("type","Other"); by[k]=by.get(k,0)+r.get("bytes",0)
        top=sorted(reqs.values(),key=lambda r:-r.get("bytes",0))[:6]
        await b.close()
        return {"label":label,"fcp":m["fcp"],"dcl":m["dcl"],"load":m["load"],"usableMs":usable,
                "bytes":tot,"requests":len(reqs),"byType":by,
                "top":[{"u":r["url"].split("/")[-1][:48],"b":r.get("bytes",0),"t":r.get("type")} for r in top],"intro":intro}

async def main():
    out=[]
    out.append(await measure(BASE+"?store=main&m=2","main store"))
    out.append(await measure(BASE+"?store=9Q2OIXrELhYVD6LfvooU&m=2&vintro=fast","DOCEN store + intro",press=True,sel="#noorHeroCover"))
    print(json.dumps(out,ensure_ascii=False,indent=1))
asyncio.run(main())
