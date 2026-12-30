const widths=[320,375,768,1024,1440]
const routes=['/','/store','/consultation','/contact','/cart','/login','/register','/forgot-password','/privacy','/terms','/missing','/admin','/profile','/orders','/admin/orders?fixture=admin','/store?offline=1']
const status=document.querySelector('output'),issues=document.querySelector('#issues'),all=document.querySelector('#all')
let tested=0,failed=0,redirects=0,checks=0
const show=()=>{status.textContent=tested+' / '+(routes.length*2*widths.length)+' widths checked · '+failed+' failures · '+redirects+' guest redirects · '+checks+' control rectangles checked'}
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
for(const lang of ['en','ar']){
  for(const route of routes){
    const guest=['/admin','/profile','/orders'].includes(route)
    const admin=route.includes('fixture=admin')
    const path=route.split('?')[0]
    const frame=document.createElement('iframe')
    frame.width='320'
    frame.height='900'
    frame.src=route+(route.includes('?')?'&':'?')+'lang='+lang
    frame.inert=true
    const loaded=new Promise(resolve=>frame.onload=resolve)
    document.body.append(frame)
    await loaded
    const until=Date.now()+3500
    const doc=frame.contentDocument
    const has=selector=>!!doc.querySelector(selector)
    const text=()=>doc.body.innerText
    const ready=()=>has('h1')&&(!guest||frame.contentWindow.location.pathname==='/login')&&(!admin||has('tbody tr'))&&
      (!['/','/store'].includes(route)||/Products are coming soon|منتجاتنا متاحة قريبًا/.test(text()))&&
      (!route.includes('offline')||has('main [role=alert]'))
    while(!ready()&&Date.now()<until)await delay(25)
    await doc.fonts.ready
    if(guest&&frame.contentWindow.location.pathname==='/login')redirects++
    for(const width of widths){
      frame.width=String(width)
      await delay(36)
      const findings=[]
      const el=doc.documentElement
      if(!ready())findings.push('route did not finish')
      if(el.lang!==lang||el.dir!==(lang==='ar'?'rtl':'ltr'))findings.push('lang/dir')
      if(frame.contentWindow.location.pathname!==(guest?'/login':path))findings.push('route')
      if(!admin&&has('a[href^="/admin"]'))findings.push('admin link exposed')
      if(el.scrollWidth>el.clientWidth+1)findings.push('overflow '+el.scrollWidth+' > '+el.clientWidth)
      if(has('a a,a button,button a,button button'))findings.push('nested controls')
      if(has('img:not([alt])'))findings.push('image without alt')
      if(has('input:not([type=hidden]):not([aria-label]):not([aria-labelledby])')&&Array.from(doc.querySelectorAll('input:not([type=hidden]):not([aria-label]):not([aria-labelledby])')).some(i=>!i.labels?.length))findings.push('unlabelled input')
      if(route==='/store'&&has('main input,main select'))findings.push('empty filters')
      if(guest&&!has('input[autocomplete="current-password"]'))findings.push('login form missing')
      if(route==='/register'&&!has('input[autocomplete="new-password"]'))findings.push('new password missing')
      if(!admin&&!has('footer'))findings.push('no footer')
      const raw=text().match(/\b(?:account|auth|shopUI|store|experience|common|footer|nav|admin|login|register|cart|catalog|checkout|storefront|home|contact|orders|consultation)\.[a-zA-Z]\w*|0Results|0\s+النتائج|0\s*[-–]\s*0\s*EGP/)
      if(raw)findings.push('raw '+raw[0])
      const targets=Array.from(doc.querySelectorAll('header a,header button,footer a,footer button,tbody button'))
        .map(e=>({el:e,r:e.getBoundingClientRect()})).filter(x=>x.r.width&&x.r.height&&x.r.right>0&&x.r.left<el.clientWidth&&x.r.bottom>0)
      checks+=targets.length
      for(const [i,{el:e,r}] of targets.entries()){
        const label=(e.getAttribute('aria-label')||e.innerText||'icon').replace(/\s+/g,' ').trim().slice(0,25)
        if(r.left< -1||r.right>el.clientWidth+1)findings.push('clipped '+label)
        if(r.height<43.5||r.width<43.5)findings.push('target '+label+' '+Math.round(r.width)+'x'+Math.round(r.height))
        if(targets.slice(i+1).some(({r:b})=>Math.min(r.right,b.right)-Math.max(r.left,b.left)>1&&Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>1))findings.push('overlap '+label)
      }
      const line=[lang,route,width,findings.join(', ')||'PASS'].join(' ')+'\n'
      all.textContent+=line
      if(findings.length){failed++;issues.textContent+=line}
      tested++
      show()
    }
    frame.remove()
  }
}
status.textContent='DONE · '+status.textContent
