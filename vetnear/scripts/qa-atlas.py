"""Local production regression tests. Both submission APIs are intercepted. See docs/RELEASE_NOTES_V1_66_UK.md."""
from playwright.sync_api import sync_playwright,expect
import traceback,os,re,sys
url=('https://127.0.0.1:' if os.getenv('TLS') else 'http://127.0.0.1:')+str(int(os.getenv('PORT','3200'))+(1000 if os.getenv('TLS') else 0))
acc=[];fails=[];errors=[];tel='a[href^="tel:"][data-call-place]'
def page(w,h,red=True,dark=False,js=True,sw=False):
 p=b.new_page(ignore_https_errors=bool(os.getenv("TLS")),viewport=dict(width=w,height=h),has_touch=w<1100,is_mobile=w<700 and engine!='firefox',reduced_motion='reduce' if red else 'no-preference',color_scheme='dark' if dark else 'light',java_script_enabled=js,service_workers='allow' if sw else 'block')
 p.on('pageerror',lambda e:errors.append((engine,p.url,str(e)[:220])))
 p.add_init_script("""window.events64=[];document.addEventListener("animationstart",e=>{if(e.animationName.includes('leaf') ||e.pseudoElement.includes('transition')) window.events64.push([e.animationName,e.pseudoElement])},true);
 document.addEventListener('click',e=>{if(e.target.closest('a[href^="tel:"]')) e.preventDefault()},true);
 Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(ok,no)=>no({code:1,PERMISSION_DENIED:1})}});
 """)
 p.set_default_timeout(9000)
 p.route("**/api/leads**",lambda r:r.fulfill(status=200,json={"ok":True}))
 p.route("https://tile.openstreetmap.org/**",lambda r:r.abort())
 return p
def go(p,path):
 # Let WebKit finish its in-flight prefetch before replacing the entire document.
 if engine=='webkit' and p.url!='about:blank':
  p.wait_for_timeout(900)
  p.wait_for_load_state('networkidle',timeout=16000)
 assert p.goto(url+path,wait_until='domcontentloaded',timeout=28000).ok
 p.wait_for_timeout(1350 if engine=='webkit' else 385);p.evaluate('document.fonts.ready')
def btn(p,t):return p.get_by_role('button',name=t,exact=True)
def fits(p):
 assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'),p.evaluate("""[innerWidth,document.documentElement.scrollWidth, [...document.querySelectorAll('body *')].filter(el=>el.getBoundingClientRect().right>innerWidth+1).map(el=>el.className?.toString().slice(0,65)).slice(0,9)]""")
def snap(p,n):
 if os.getenv("QA_SHOTS"):p.screenshot(path="Q"+n+".png",timeout=8500)
def test(n,f):
 try:f();print('PASS',engine,n);acc.append(n)
 except Exception:
  traceback.print_exc(limit=2);print('FAILED',engine,n);fails.append((engine,n))
  try:snap(b.contexts[-1].pages[-1],'err'+engine+n)
  except:pass
 finally:
  for c in b.contexts:c.close()
def matrix(w,h,dark):
 p=page(w,h,True,dark)
 for path,key in [('/','home'),('/nearby?intent=urgent','urgent'),('/for-partners','partners'),('/add-place','add'),('/nearby','normal'),('/map','map')]:
  go(p,path)
  if key=='urgent':
   # 1.67: on a phone the call bar («Спершу сюди») takes over whenever the first card's button is below the fold.
   card=p.locator(tel).first;expect(card).to_be_attached();c=card.bounding_box()
   bar=p.locator('aside[data-shown] a[data-callbar][data-call-place]')
   # From 640 px up the bar is display:none even while it carries data-shown, so only a visible bar counts.
   shown=bar.count()>0 and bar.first.is_visible()
   a=bar.first if shown else card;expect(a).to_be_visible();q=a.bounding_box()
   print('layout',engine,w,key,'card',round(c['y']),round(c['y']+c['height']),'call',round(q['y']),round(q['y']+q['height']),'bar' if shown else 'card')
   assert q['y']+q['height']<=h-(58 if w<640 else 0)
   # 1.69.1: the copy button must never sit on the words «Що сказати клініці».
   assert not p.evaluate("""()=>{const c=[...document.querySelectorAll('button')].find(x=>/шпаргалк/i.test(x.getAttribute('aria-label')||''));if(!c)return false;const r=document.createRange();r.selectNodeContents(c.parentElement.querySelector('summary strong'));const t=r.getBoundingClientRect(),k=c.getBoundingClientRect();return t.right>k.left&&t.left<k.right&&t.bottom>k.top&&t.top<k.bottom}"""),'copy button covers its heading'
   if shown:assert bar.first.get_attribute('data-call-place')==card.get_attribute('data-call-place')
  if key in ('partners','add'):expect(p.locator('#lookup')).to_be_visible()
  fits(p)
  if engine=='chromium' and w in (320,390,820,1440):snap(p,key+str(w))
def calls():
 p=page(390,844)
 go(p,'/nearby?intent=urgent');first=p.locator(tel).first;expect(first).to_be_visible()
 print(engine,'first y',first.bounding_box()['y']);fits(p);used=[first.get_attribute('href')]
 if engine=='chromium':snap(p,'urgent')
 first.click()
 for i,t in enumerate(['Не відповіли','Зараз не приймуть']):
  expect(btn(p,t)).to_be_visible();fits(p)
  if engine=='chromium' and i==0:snap(p,'answer')
  btn(p,t).click();nt=p.locator('#next-urgent-call a');expect(nt).to_be_visible();p.wait_for_timeout(180);fits(p)
  expect(nt).to_be_in_viewport()
  assert not p.get_by_text("Якщо дзвінок не почався",exact=False).count()
  if engine=='chromium':snap(p,'next'+str(i))
  print('next',i,nt.bounding_box()['y'],p.evaluate('document.activeElement.id'))
  assert nt.get_attribute('href') not in used;used.append(nt.get_attribute('href'));nt.click()
 btn(p,'Кажуть, приймуть').click()
 expect(p.locator('#next-urgent-call')).to_have_count(0)
def partner(existing=True,w=390,h=844):
 p=page(w,h,True,not existing);sent=[]
 def mock(r):
  sent.append(r.request.post_data_json)
  r.fulfill(status=503 if len(sent)==1 else 201,json={'ok':len(sent)!=1,'id':'QA-64'})
 p.route('**/api/partner-interest',mock);p.route('**/api/submissions',mock)
 go(p,'/for-partners');fits(p);btn(p,'Що підготувати').click();expect(btn(p,'Як подати заявку')).to_be_visible();fits(p)
 p.locator('#lookup').fill('Вірменська');found=p.locator('#branch-desk li button').first;expect(found).to_be_visible()
 if existing:
  found.click();expect(p.locator('#interest-phone')).to_be_visible();fits(p)
  p.locator('#interest-phone').fill('+380671234567');p.locator('#interest-email').fill('example@example.org')
  p.locator('#branch-desk input[type=checkbox]').first.check()
  action=btn(p,'Надіслати запит');action.click();expect(p.get_by_text('Не вдалося надіслати запит.',exact=False)).to_be_visible()
  expect(p.locator('#interest-phone')).to_have_value('+380671234567')
 else:
  btn(p,'Додати нову філію').click();expect(p.locator('#name')).to_have_value('');expect(p.locator('#district')).to_have_value('');fits(p)
  btn(p,'Перевірити заявку').click();expect(p.locator('#branch-errors')).to_be_visible()
  p.locator('#name').fill('Тестова філія');p.locator('#district').select_option(index=1)
  p.locator('#address').fill('вул. Тестова, 44');p.locator('#phone').fill('+380671234567')
  btn(p,'Перевірити заявку').click()
  expect(p.locator('#branch-desk input[type=checkbox]')).to_have_count(2);expect(p.locator('#branch-desk')).to_be_in_viewport()
  for checkbox in p.locator('#branch-desk input[type=checkbox]').all():checkbox.check()
  fits(p)
  action=btn(p,'Надіслати на модерацію');action.click();expect(p.locator('#branch-errors')).to_be_visible()
 expect(p.get_by_text('QA-64',exact=False)).to_have_count(0)
 action.click();expect(p.get_by_text('QA-64',exact=False)).to_be_visible();fits(p)
 assert len(sent)==2 and sent[0]==sent[1] and sent[0].get('plan' if existing else 'requestedPlan')=='free'
def more():
 p=page(390,844);go(p,'/nearby')
 cards=p.locator('article[data-cat]');expect(cards).to_have_count(8)  # 1.69: rows, eight at a time
 p.get_by_role('button',name=re.compile('Показати ще')).last.click();expect(cards).to_have_count(16);fits(p)
 indices=cards.evaluate_all("""x=>x.map((e,i)=>e.querySelector('a[href^="/place/"]')?i:-1).filter(i=>i>=0)""")
 print('with profiles',indices)
 ix=indices[-1];cards.nth(ix).locator('summary').first.click()
 anchor=cards.nth(ix).locator('a[href^="/place/"]').first
 href=anchor.get_attribute('href');anchor.click();p.wait_for_url('**/place/**');expect(p.locator('main h1')).to_be_visible()
 if engine=='webkit':p.wait_for_timeout(950)
 p.go_back();p.wait_for_url('**/nearby**');p.wait_for_timeout(460);print('return',cards.count(),p.url)
 expect(p.locator('article a[href="'+href+'"]').first).to_be_visible();fits(p)
def motion(red=False):
 p=page(1366,900,red);go(p,'/');p.locator('header a[href="/for-partners"]:visible').first.click();expect(p.locator('#lookup')).to_be_visible();p.wait_for_timeout(710)
 ev=p.evaluate('window.events64');print('transition',str(ev)[:340])
 assert ('leaf-open' in str(ev)) != red
 p.evaluate('window.events64=[]')
 p.locator('header a[href^="/nearby?intent=urgent"]:visible').first.click();expect(p.locator(tel).first).to_be_visible();p.wait_for_timeout(480)
 print('urgent animations',str(p.evaluate('window.events64'))[:150])
 assert 'leaf-open' not in str(p.evaluate('window.events64'))
def denied():
 p=page(320,568,True,True)
 p.add_init_script("""const base=Storage.prototype.setItem; Storage.prototype.setItem=function(k,v){if(k.includes('call-log'))throw new Error('No space');return base.call(this,k,v)}""")
 client=p.context.new_cdp_session(p);client.send('Network.enable');client.send('Network.emulateNetworkConditions',dict(offline=False,latency=190,downloadThroughput=260000,uploadThroughput=90000))
 go(p,'/nearby?intent=urgent');expect(p.locator(tel).first).to_be_visible(timeout=25000)
 print('slow render',p.evaluate('performance.now()'))
 p.get_by_text('Фільтри',exact=True).first.click();btn(p,'Місце пошуку').click();btn(p,'Визначити моє місце').click()
 expect(p.get_by_text(re.compile('Геолокація недоступна'))).to_be_visible();fits(p)
 p.locator(tel).first.click();btn(p,'Не відповіли').click();nt=p.locator('#next-urgent-call a');expect(nt).to_be_in_viewport();fits(p);p.wait_for_timeout(280);snap(p,'slow')
def book():
 # 1.66: the home page draws Kyiv as a plate from the data and links to the map; the district relief opens there with «Райони».
 p=page(1280,832,False);go(p,'/')
 expect(p.locator('main a[href="/map?city=kyiv"][aria-label*="мапу Києва"]')).to_have_count(1);expect(p.locator('main img:not([src^="/props/"])')).to_have_count(0)  # 1.69: only our own rendered objects
 go(p,'/map?city=kyiv');d=btn(p,'Райони');expect(d).to_be_visible(timeout=15000);d.click();expect(p.locator('dialog .district-map__chip')).to_have_count(10)
 s=p.get_by_label('Нахил рельєфу',exact=True);s.press('End');expect(s).to_have_value('54');btn(p,'Повернути карту північчю догори').click()
 p.keyboard.press("Escape");expect(p.locator('dialog[open]')).to_have_count(0);fits(p)
def offline():
 p=page(390,844,sw=True);go(p,'/')
 # Poll using the browser protocol. No eval inside the page under strict CSP.
 for _ in range(120):
  if p.evaluate("async()=>!!navigator.serviceWorker.controller && !!await caches.match('/offline')"):break
  p.wait_for_timeout(150)
 else: raise AssertionError("offline directory never cached")
 p.context.set_offline(True);p.locator('main a[href="/nearby?intent=urgent"]').first.tap()
 p.wait_for_url('**/offline');expect(p.locator('a[href^="tel:"]').first).to_be_visible();print('offline contacts',p.locator('a[href^="tel:"]').count())
def nojs():
 p=page(320,568,js=False);p.goto(url+'/');p.locator('main a[href="/nearby?intent=urgent"]').first.tap();expect(p.locator('a[href^="tel:"]').first).to_be_visible()
def maptest():
 p=page(390,844);go(p,'/map');btn(p,'Компас, поворот і нахил мапи').tap();btn(p,'Повернути праворуч на 15 градусів').tap()
 s=p.get_by_label('Нахил мапи',exact=True);s.press('End');btn(p,'Повернути північ угору').tap();fits(p)
def shortcuts():
 p=page(390,844)
 go(p,"/")
 box=p.locator("#home-query")
 items=p.locator("#home-options [role=option]")
 box.fill("ВіРМЕН");expect(items.first).to_be_visible()
 assert 0 < items.count() <= 3
 fits(p)
 if engine=="chromium":snap(p,"suggest")
 name=items.first.locator("strong").inner_text()
 items.first.tap()
 p.wait_for_url("**/place/**")
 expect(p.locator("h1").first).to_have_text(name)
 fits(p)
 if engine=="chromium":snap(p,"profile")
 number=p.locator("main a[href^='tel:']").first
 expect(number).to_be_in_viewport()
 assert re.sub(r"\D", "", number.inner_text())==re.sub(r"\D", "", number.get_attribute("href"))
 go(p,"/")
 box.fill("Вірменська");expect(items.first).to_be_visible()
 box.press("ArrowDown");expect(box).to_have_attribute("aria-activedescendant","suggestion-0")
 box.press("Escape");expect(box).to_have_attribute("aria-expanded","false")
 expect(box).to_have_value("Вірменська")
 box.fill("Вірменська 29");expect(items.first).to_be_visible()
 box.press("ArrowDown");box.press("Enter");p.wait_for_url("**/place/**")
 expect(p.locator("main h1")).to_have_text(name)
 expect(p.locator("main a[href^='tel:']").first).to_be_in_viewport()
 go(p,"/")
 box.fill("Вірменська");expect(items.first).to_be_visible();box.press("Enter")
 p.wait_for_url("**/nearby?q=*");expect(p.locator("article[data-cat]").first).to_be_visible();fits(p)
 p.locator("article[data-cat] summary").first.click()
 p.locator("article[data-cat]").first.get_by_role("button",name=re.compile("^На карті")).click()
 expect(p.get_by_role("button",name="Карта",exact=True)).to_have_attribute("aria-pressed","true")
 if engine=="webkit":p.wait_for_timeout(1100)
 p.evaluate("localStorage.setItem('poruch-city','lviv')")
 go(p,"/")
 expect(p.locator("main").first).to_contain_text("Ваше місто: Львів")
 box.fill("Вірменська");expect(box).to_have_attribute("aria-expanded","false")
 expect(items).to_have_count(0)
def short_profile():
 p=page(320,568,True,True);go(p,"/")
 p.locator("#home-query").fill("Вірменська")
 p.locator("#home-options li").first.tap()
 p.wait_for_url("**/place/**")
 p.wait_for_timeout(950)
 p.evaluate("document.fonts.ready")
 number=p.locator("main a[href^='tel:']").first
 q=number.bounding_box()
 print("short profile",engine,q)
 assert q['y']+q['height']<=p.locator(".tabbar").bounding_box()['y']
 fits(p)
def navtest():
 for w,h in [(320,568),(640,900),(700,906),(960,715),(1024,768)]:
  p=page(w,h)
  go(p,"/");fits(p)
  assert p.locator(".site-header").bounding_box()["height"] <= (57 if w<640 else 65)
  if w<640: assert p.locator(".tabbar").bounding_box()["height"] <= 58
  p.locator('button[aria-controls="site-drawer"]').click()
  expect(p.locator("#site-drawer")).to_be_visible()
  p.keyboard.press("Escape")
  expect(p.locator("#site-drawer")).not_to_be_visible()
  p.close()
with sync_playwright() as pw:
 for engine in os.getenv('ENGINES','chromium webkit firefox').split():
  b=getattr(pw,engine).launch(**(dict(args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader']) if engine=='chromium' else {}))
  print(engine,b.version)
  if 'matrix' not in sys.argv:
   for n,f in [('motion',motion),('reduce',lambda:motion(True)),('calls',calls),('existing',partner),('new',lambda:partner(False,320,568)),('more',more),('shortcuts',shortcuts),('nav',navtest),('profile',short_profile)]+([('denied',denied),('offline',offline),('nojs',nojs),('book',book),('map',maptest)] if engine=='chromium' else []):
    if len(sys.argv)<2 or n in sys.argv:test(n,f)
  else:
   for w,h,d in {'chromium':[(320,568,1),(375,667,0),(390,844,0),(412,915,1),(768,1024,0),(820,1180,1),(1024,768,0),(1280,800,1),(1440,900,0)],'webkit':[(375,667,1),(390,844,0),(820,1180,0),(1280,800,1)],'firefox':[(390,844,1),(768,1024,0),(1440,900,0)]}[engine]:test(str(w),lambda:matrix(w,h,d))
  b.close()
print('passed',len(acc),'failed',fails,'errors',len(errors),str(errors)[:400])

if fails or errors: raise SystemExit(1)
