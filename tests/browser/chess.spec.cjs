const {test,expect}=require('@playwright/test')
test('real Stockfish responds; undo, reset and black-side play work without Firebase',async({page})=>{
 const errors=[]; const requests=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('request',r=>requests.push(r.url()))
 await page.goto('/')
 expect(await page.evaluate(()=>crossOriginIsolated)).toBe(true)
 await expect(page.getByRole('heading',{name:"GN / CHESS"})).toBeVisible()
 await page.locator('[data-squareid="e2"]').click()
 await page.locator('[data-squareid="e4"]').click()
 await expect(page.locator('.move-list')).toContainText(/^1\. e4 \S+/,{timeout:30000})
 await page.getByRole('button',{name:'Undo',exact:true}).click()
 await expect(page.locator('.move-list')).toHaveText('No moves yet.')
 await page.getByLabel('Your pieces').selectOption('b')
 await expect(page.locator('.move-list')).toContainText(/^1\. \S+/,{timeout:30000})
 await page.getByLabel('Your pieces').selectOption('w')
 await page.getByRole('button',{name:'New game',exact:true}).click()
 await expect(page.locator('.move-list')).toHaveText('No moves yet.')
 expect(requests.some(url=>/firebaseio|firestore.googleapis/.test(url))).toBe(false)
 expect(errors).toEqual([])
 await page.screenshot({path:'artifacts/desktop.png',fullPage:true})
})
test('mobile layout fits viewport and an invalid invitation does not break local play',async({page})=>{
 await page.setViewportSize({width:390,height:844})
 await page.goto('/?game=invalid')
 await expect(page.getByRole('heading',{name:"GN / CHESS"})).toBeVisible()
 await expect(page.getByRole('link',{name:'Built by Graphicnapkin'})).toHaveAttribute('href','https://graphicnapkin.com')
 await expect(page.locator('body')).not.toContainText(/YOUR NEXT MOVE|Let's play\.|A quiet place|Across the board|The opening is yours/)
 for (const width of [320,390,768,980,1024,1440]) {
  await page.setViewportSize({width,height:900})
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),{message:`Layout fits ${width}px`}).toBe(true)
  const board=await page.locator('[data-squareid="h1"]').boundingBox()
  expect(board.x+board.width).toBeLessThanOrEqual(width)
 }
 await page.setViewportSize({width:390,height:844})
 await expect.poll(()=>page.locator('[data-squareid="h1"]').evaluate(el=>el.getBoundingClientRect().width)).toBeCloseTo((390-64)/8,0)
 await page.screenshot({path:'artifacts/mobile.png',fullPage:true})
})

test('keyboard moves, refresh recovery and pawn underpromotion work',async({page})=>{
 await page.goto('/')
 await page.getByLabel('Enter a move').fill('e4')
 await page.getByRole('button',{name:'Move',exact:true}).click()
 await expect(page.locator('.move-list')).toContainText(/^1\. e4 \S+/,{timeout:30000})
 const history=await page.locator('.move-list').textContent()
 await page.reload()
 await expect(page.locator('.move-list')).toHaveText(history)
 await page.evaluate(()=>sessionStorage.setItem('gnap-chess-local-v1','[SetUp "1"]\n[FEN "7k/P7/8/8/8/8/8/7K w - - 0 1"]\n\n*'))
 await page.reload()
 await page.locator('[data-squareid="a7"]').click()
 await page.locator('[data-squareid="a8"]').click()
 await page.getByRole('button',{name:'Knight',exact:true}).click()
 await expect(page.locator('.move-list')).toContainText('a8=N')
 await expect(page.getByRole('dialog',{name:'Draw',exact:true})).toBeVisible()
 await page.getByRole('button',{name:'Review board',exact:true}).click()
 await expect(page.getByRole('status')).toHaveText('Draw')
})

// Themes are preferences: switching them must preserve the current game.
test('board themes update squares, survive reload, and support keyboard selection',async({page})=>{
 await page.goto('/')
 await page.getByLabel('Enter a move').fill('e4')
 await page.getByRole('button',{name:'Move',exact:true}).click()
 await expect(page.locator('.move-list')).toContainText(/^1\. e4 \S+/,{timeout:30000})
 const history=await page.locator('.move-list').textContent()
 for (const [name,dark] of [['Sand','rgb(181, 164, 139)'],['Forest','rgb(130, 148, 122)'],['Ocean','rgb(132, 153, 172)'],['Walnut','rgb(176, 132, 99)'],['Plum','rgb(170, 147, 178)']]) {
  await page.getByRole('radio',{name,exact:true}).check()
  await expect(page.getByRole('radio',{name,exact:true})).toBeChecked()
  await expect(page.locator('[data-squareid="a3"]')).toHaveCSS('background-color',dark)
  await expect(page.locator('.move-list')).toHaveText(history)
 }
 await page.reload()
 await expect(page.getByRole('radio',{name:'Plum',exact:true})).toBeChecked()
 await expect(page.locator('.move-list')).toHaveText(history)
 await page.getByRole('radio',{name:'Plum',exact:true}).focus()
 await page.keyboard.press('ArrowLeft')
 await expect(page.getByRole('radio',{name:'Walnut',exact:true})).toBeChecked()
 await page.evaluate(()=>localStorage.setItem('gnap-board-theme','invalid-theme'))
 await page.reload()
 await expect(page.getByRole('radio',{name:'Sand',exact:true})).toBeChecked()
})

test('provider buttons render local logos and the interface font loads',async({page})=>{
 await page.goto('/')
 await page.evaluate(()=>document.fonts.ready)
 expect(await page.evaluate(()=>Array.from(document.fonts).some(font=>font.family.includes('DM Sans') && font.status==='loaded'))).toBe(true)
 for(const name of ['Continue with Google','Continue with GitHub']) {
  const button=page.getByRole('button',{name,exact:true})
  await expect(button).toBeVisible()
  await expect(button.locator('img')).toBeVisible()
  await expect.poll(()=>button.locator('img').evaluate(img=>img.complete && img.naturalWidth>0)).toBe(true)
 }
 await page.screenshot({path:'artifacts/desktop.png',fullPage:true})
})

test('piece styles preserve games, persist, and render complete captured pieces',async({page})=>{
 const {Chess}=require('chess.js')
 const game=new Chess()
 for(const move of ['e2e4','d7d5','e4d5','d8d5','b1c3','d5e5','f1e2','e5e2','c3e2','b8c6'])game.move(move)
 await page.goto('/')
 await page.evaluate(pgn=>sessionStorage.setItem('gnap-chess-local-v1',pgn),game.pgn())
 await page.reload()
 const history=await page.locator('.move-list').textContent()
 await expect(page.locator('.captured-piece')).toHaveCount(4)
 await expect(page.getByRole('img',{name:'White bishop',exact:true})).toBeVisible()
 await expect(page.getByRole('img',{name:'Black queen',exact:true})).toBeVisible()
 const icons=page.locator('.captured-piece svg')
 await expect(icons).toHaveCount(4)
 for(const icon of await icons.all()) {
  await expect(icon).toHaveAttribute('viewBox','0 0 45 45')
  const bounds=await icon.boundingBox()
  expect(bounds.width).toBe(28);expect(bounds.height).toBe(28)
  expect(await icon.evaluate(svg=>{const b=svg.getBBox();return b.x>=0 && b.y>=0 && b.x+b.width<=45 && b.y+b.height<=45})).toBe(true)
 }
 await page.locator('.board-panel').screenshot({path:'artifacts/captures-classic.png'})
 for(const name of ['Chessnut','Spatial']) {
  await page.getByRole('radio',{name,exact:true}).check()
  await expect(page.locator('.move-list')).toHaveText(history)
  await expect(page.locator('.board img')).toHaveCount(28)
  for(const img of await page.locator('.board img, .captured-piece img').all()) {
   await expect(img).toHaveAttribute('src',new RegExp(`/pieces/${name.toLowerCase()}/`))
   await expect.poll(()=>img.evaluate(el=>el.complete && el.naturalWidth>0)).toBe(true)
  }
  await page.locator('.board-panel').screenshot({path:`artifacts/captures-${name.toLowerCase()}.png`})
 }
 await page.reload()
 await expect(page.getByRole('radio',{name:'Spatial',exact:true})).toBeChecked()
 await expect(page.locator('.move-list')).toHaveText(history)
 await page.getByRole('radio',{name:'Spatial',exact:true}).focus()
 await page.keyboard.press('ArrowLeft')
 await expect(page.getByRole('radio',{name:'Chessnut',exact:true})).toBeChecked()
 await page.getByRole('button',{name:'New game',exact:true}).click()
 await expect(page.locator('.captured-piece')).toHaveCount(0)
 await page.locator('[data-squareid="e2"]').dragTo(page.locator('[data-squareid="e4"]'))
 await expect(page.locator('.move-list')).toContainText(/^1\. e4 \S+/,{timeout:30000})
 await page.evaluate(()=>localStorage.setItem('gnap-piece-style','invalid'))
 await page.reload()
 await expect(page.getByRole('radio',{name:'Classic',exact:true})).toBeChecked()
})

test('checkmate dialog identifies winners, traps focus and supports review and restart',async({page})=>{
 const {Chess}=require('chess.js');const game=new Chess()
 ;['f3','e5','g4','Qh4#'].forEach(move=>game.move(move))
 await page.goto('/')
 await page.evaluate(pgn=>{sessionStorage.setItem('gnap-chess-local-v1',pgn);sessionStorage.setItem('gnap-color','w')},game.pgn())
 await page.reload()
 const dialog=page.getByRole('dialog',{name:'Checkmate',exact:true})
 await expect(dialog).toBeVisible()
 await expect(dialog).toContainText('Stockfish won')
 await expect(dialog).toContainText('Black wins by checkmate.')
 await expect(page.getByRole('button',{name:'Review board',exact:true})).toBeFocused()
 for(let i=0;i<4;i++) {await page.keyboard.press('Tab');expect(await dialog.evaluate(el=>el.contains(document.activeElement))).toBe(true)}
 await page.screenshot({path:'artifacts/checkmate-desktop.png',fullPage:false})
 await page.keyboard.press('Escape')
 await expect(dialog).not.toBeVisible()
 await expect(page.getByRole('status')).toContainText('Stockfish won')
 await page.getByRole('button',{name:'View result',exact:true}).click()
 await expect(dialog).toBeVisible()
 await page.getByRole('button',{name:'Review board',exact:true}).click()
 await page.evaluate(()=>sessionStorage.setItem('gnap-color','b'))
 await page.setViewportSize({width:390,height:844})
 await page.reload()
 await expect(dialog).toContainText('You won!')
 const bounds=await dialog.boundingBox();expect(bounds.x).toBeGreaterThanOrEqual(0);expect(bounds.x+bounds.width).toBeLessThanOrEqual(390)
 await page.screenshot({path:'artifacts/checkmate-mobile.png'})
 await dialog.getByRole('button',{name:'New game',exact:true}).click()
 await expect(dialog).not.toBeVisible()
 await expect(page.locator('.move-list')).toContainText(/^1\. \S+/,{timeout:30000})
})

test('signed-in online players see results from their assigned seat',async({browser})=>{
 const roomId='11111111-1111-4111-8111-111111111111'
 for(const [userId,outcome] of [['white-user','Your opponent won'],['black-user','You won!']]) {
  const context=await browser.newContext()
  await context.route('https://*.supabase.co/**',async route=>{
   const game={id:roomId,white_id:'white-user',black_id:'black-user',moves:['f2f3','e7e5','g2g4','d8h4'],fen:'',version:4,status:'finished',result:'0-1',expires_at:'2099-01-01T00:00:00Z'}
   const url=route.request().url()
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(url.includes('/functions/')?{game}:url.includes('/rest/')?game:{})})
  })
  await context.routeWebSocket('wss://*.supabase.co/**',socket=>socket.close())
  await context.addInitScript(id=>{
   const user={id,aud:'authenticated',email:'test@example.invalid',app_metadata:{provider:'github'},user_metadata:{full_name:'Test Player'},created_at:'2026-01-01T00:00:00Z'}
   const token=btoa(JSON.stringify({alg:'HS256',typ:'JWT'}))+'.'+btoa(JSON.stringify({sub:id,exp:4070908800}))+'.test'
   const session=JSON.stringify({access_token:token,refresh_token:'test-only',expires_at:4070908800,expires_in:3600,token_type:'bearer',user})
   const original=Storage.prototype.getItem
   Storage.prototype.getItem=function(key){return key.startsWith('sb-')&&key.endsWith('-auth-token')?session:original.call(this,key)}
  },userId)
  const page=await context.newPage();await page.goto('/?game='+roomId)
  await page.getByRole('button',{name:'Join / resume invited game',exact:true}).click()
  const dialog=page.getByRole('dialog',{name:'Checkmate',exact:true})
  await expect(dialog).toBeVisible();await expect(dialog).toContainText(outcome)
  await expect(dialog).toContainText('Black wins by checkmate.')
  await context.close()
 }
})

test('move review navigates an active game without changing play, captures, or saved history',async({page})=>{
 const {Chess}=require('chess.js')
 const game=new Chess()
 for(const move of ['e4','d5','exd5','Qxd5'])game.move(move)
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 await page.setViewportSize({width:382,height:580})
 await page.goto('/')
 await page.evaluate(pgn=>sessionStorage.setItem('gnap-chess-local-v1',pgn),game.pgn())
 await page.reload()
 const review=page.getByRole('region',{name:'Review moves'})
 const square=name=>page.locator(`[data-squareid="${name}"] svg`)
 await expect(page.locator('.captured-piece')).toHaveCount(2)
 await review.getByRole('button',{name:'Previous move'}).click()
 await expect(review).toContainText('Move 2 · White · exd5')
 await expect(page.locator('.captured-piece')).toHaveCount(1)
 await expect(page.getByRole('status')).toHaveText('Board review · Read only')
 await page.getByLabel('Enter a move').fill('Nc3')
 await expect(page.getByRole('button',{name:'Move',exact:true})).toBeDisabled()
 await review.focus()
 await page.keyboard.press('Home')
 await expect(review).toContainText('Starting position')
 await expect(page.locator('.captured-piece')).toHaveCount(0)
 await expect(square('e2')).toHaveCount(1)
 await expect(square('e4')).toHaveCount(0)
 await page.keyboard.press('ArrowRight')
 await expect(review).toContainText('Move 1 · White · e4')
 await expect(square('e4')).toHaveCount(1)
 await page.screenshot({path:'artifacts/review-mobile.png',fullPage:true})
 await page.keyboard.press('End')
 await expect(review).toContainText('Latest position')
 await expect(page.getByRole('status')).toHaveText('White to move')
 await expect(page.locator('.captured-piece')).toHaveCount(2)
 expect(await page.evaluate(()=>sessionStorage.getItem('gnap-chess-local-v1'))).toBe(game.pgn())
 await page.getByRole('button',{name:'Move',exact:true}).click()
 await expect(page.locator('.move-list')).toContainText('3. Nc3')
 expect(errors).toEqual([])
})

test('result review goes to the actual custom starting position and reset exits review',async({page})=>{
 const {Chess}=require('chess.js')
 const game=new Chess('7k/P7/8/8/8/8/8/7K w - - 0 23')
 game.move('a8=N')
 await page.goto('/')
 await page.evaluate(pgn=>sessionStorage.setItem('gnap-chess-local-v1',pgn),game.pgn())
 await page.reload()
 await page.getByRole('button',{name:'Review board',exact:true}).click()
 const review=page.getByRole('region',{name:'Review moves'})
 await review.getByRole('button',{name:'Starting position'}).click()
 await expect(review).toContainText('Starting position')
 await expect(page.locator('[data-squareid="a7"] svg')).toHaveCount(1)
 await expect(page.locator('[data-squareid="a8"] svg')).toHaveCount(0)
 await review.getByRole('button',{name:'Return to latest'}).click()
 await expect(page.locator('[data-squareid="a7"] svg')).toHaveCount(0)
 await expect(page.locator('[data-squareid="a8"] svg')).toHaveCount(1)
 await review.getByRole('button',{name:'Starting position'}).click()
 await page.getByRole('button',{name:'New game',exact:true}).click()
 await expect(review).toContainText('Available after the first move')
 await expect(page.getByRole('status')).toHaveText('White to move')
})

test('OAuth callback returns to a root invitation and preserves it on reload',async({page})=>{
 const roomId='11111111-1111-4111-8111-111111111111'
 const base=await page.request.get('/')
 const site=new URL(base.url()).origin
 const rootInvite=site+'/?game='+roomId
 const game={id:roomId,white_id:'tester',black_id:null,moves:[],fen:'',version:0,status:'waiting',result:null,expires_at:'2099-01-01T00:00:00Z'}
 const user={id:'tester',aud:'authenticated',email:'test@example.invalid',app_metadata:{provider:'github'},user_metadata:{full_name:'Test Player'},created_at:'2026-01-01T00:00:00Z'}
 const token=btoa(JSON.stringify({alg:'HS256',typ:'JWT'}))+'.'+btoa(JSON.stringify({sub:user.id,exp:4070908800}))+'.test'
 let redirectTarget, callbackBody, joinCount=0
 await page.route('https://*.supabase.co/**',async route=>{
  const url=new URL(route.request().url())
  if(url.pathname==='/auth/v1/authorize') {
   redirectTarget=url.searchParams.get('redirect_to')
   const callback=redirectTarget+'&code=mock-code'
   await route.fulfill({contentType:'text/html',headers:{'cross-origin-resource-policy':'cross-origin'},body:'<!doctype html><script>location.replace('+JSON.stringify(callback)+')</script>'})
  } else if(url.pathname==='/auth/v1/token') {
   callbackBody=route.request().postDataJSON()
   await route.fulfill({json:{access_token:token,refresh_token:'test-only',expires_at:4070908800,expires_in:3600,token_type:'bearer',user}})
  } else if(url.pathname.startsWith('/functions/')) {
   joinCount++
   expect(route.request().postDataJSON()).toEqual({action:'join',id:roomId})
   await route.fulfill({json:{game}})
  } else if(url.pathname.startsWith('/rest/')) {
   await route.fulfill({json:game})
  } else await route.fulfill({json:user})
 })
 await page.routeWebSocket('wss://*.supabase.co/**',socket=>socket.close())
 await page.goto(rootInvite)
 await page.getByRole('button',{name:'Continue with GitHub'}).click()
 const join=page.getByRole('button',{name:'Join / resume invited game'})
 await expect(join).toBeVisible()
 expect(redirectTarget).toBe(rootInvite)
 expect(callbackBody.auth_code).toBe('mock-code')
 expect(callbackBody.code_verifier).toBeTruthy()
 await expect(page).toHaveURL(rootInvite)
 await join.click()
 await expect(page.getByRole('status')).toHaveText('Waiting for your friend')
 await page.reload()
 await expect(join).toBeVisible()
 expect(joinCount).toBe(1)
 await expect(page).toHaveURL(rootInvite)
})

test('unsupported paths remain non-games, including when index HTML is served as fallback',async({page})=>{
 await page.route('**/not-a-game?game=invalid',async route=>{
  const response=await route.fetch({url:new URL('/',route.request().url()).href})
  await route.fulfill({response})
 })
 await page.goto('/not-a-game?game=invalid')
 await page.locator('script[src="/main.bundle.js"]').waitFor({state:'attached'})
 await page.waitForLoadState('load')
 await expect(page.locator('#root')).toBeEmpty()
 const response=await page.request.get('/actual-missing-path')
 expect(response.status()).toBe(404)
})

test('promotion traps focus, Escape leaves the move unplayed, and keyboard retry promotes',async({page})=>{
 await page.setViewportSize({width:382,height:580})
 await page.goto('/')
 const start='[SetUp "1"]\n[FEN "7k/P7/8/8/8/8/8/7K w - - 0 1"]\n\n*'
 await page.evaluate(pgn=>sessionStorage.setItem('gnap-chess-local-v1',pgn),start)
 await page.reload()
 const open=async()=>{
  await page.locator('[data-squareid="a7"]').click()
  await page.locator('[data-squareid="a8"]').click()
 }
 await open()
 const dialog=page.getByRole('dialog',{name:'Promote pawn'})
 const queen=dialog.getByRole('button',{name:'Queen'})
 const cancel=dialog.getByRole('button',{name:'Cancel move'})
 await expect(queen).toBeFocused()
 expect(await dialog.evaluate(el=>el.matches(':modal'))).toBe(true)
 await page.keyboard.press('Shift+Tab')
 await expect(cancel).toBeFocused()
 await page.keyboard.press('Tab')
 await expect(queen).toBeFocused()
 await page.keyboard.press('Escape')
 await expect(dialog).toHaveCount(0)
 await expect(page.getByRole('group',{name:'Chess board'})).toBeFocused()
 await expect(page.locator('.move-list')).toHaveText('No moves yet.')
 expect(await page.evaluate(()=>sessionStorage.getItem('gnap-chess-local-v1'))).toBe(start)
 await open()
 await cancel.click()
 await expect(page.locator('.move-list')).toHaveText('No moves yet.')
 await open()
 await page.screenshot({path:'artifacts/promotion-mobile.png'})
 await page.keyboard.press('Tab')
 await page.keyboard.press('Tab')
 await page.keyboard.press('Tab')
 await expect(dialog.getByRole('button',{name:'Knight'})).toBeFocused()
 await page.keyboard.press('Enter')
 await expect(page.locator('.move-list')).toContainText('a8=N')
})

test('returning from a friend game and signing out preserve the saved computer game',async({browser})=>{
 const {Chess}=require('chess.js');const game=new Chess()
 ;['e4','e5','Nf3','Nc6'].forEach(move=>game.move(move))
 const roomId='11111111-1111-4111-8111-111111111111'
 let onlineGame={id:roomId,white_id:'tester',black_id:null,moves:[],fen:'',version:0,status:'waiting',result:null,expires_at:'2099-01-01T00:00:00Z'}
 const user={id:'tester',aud:'authenticated',email:'test@example.invalid',app_metadata:{provider:'github'},user_metadata:{full_name:'Test Player'},created_at:'2026-01-01T00:00:00Z'}
 const token=btoa(JSON.stringify({alg:'HS256',typ:'JWT'}))+'.'+btoa(JSON.stringify({sub:user.id,exp:4070908800}))+'.test'
 const session=JSON.stringify({access_token:token,refresh_token:'test-only',expires_at:4070908800,expires_in:3600,token_type:'bearer',user})
 const context=await browser.newContext({viewport:{width:382,height:580}})
 await context.route('https://*.supabase.co/**',async route=>{
  const url=route.request().url()
  if(url.includes('/auth/v1/logout')) return route.fulfill({status:204})
  return route.fulfill({json:url.includes('/functions/')?{game:onlineGame}:url.includes('/rest/')?onlineGame:{user}})
 })
 await context.routeWebSocket('wss://*.supabase.co/**',s=>s.close())
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/')
 await page.evaluate(({pgn,session})=>{
  sessionStorage.setItem('gnap-chess-local-v1',pgn)
  localStorage.setItem('sb-test-project-auth-token',session)
 },{pgn:game.pgn(),session})
 await page.reload()
 const history='1. e4 e5 2. Nf3 Nc6'
 await expect(page.locator('.move-list')).toHaveText(history)
 await page.getByRole('button',{name:'Invite a friend'}).click()
 await expect(page.getByRole('status')).toHaveText('Waiting for your friend')
 await page.getByRole('button',{name:'Play the computer',exact:true}).click()
 await expect(page.locator('.move-list')).toHaveText(history)
 expect(await page.evaluate(()=>sessionStorage.getItem('gnap-chess-local-v1'))).toBe(game.pgn())
 // The result dialog is another route back to the independent computer game.
 onlineGame={...onlineGame,black_id:'friend',moves:['f2f3','e7e5','g2g4','d8h4'],version:4,status:'finished',result:'0-1'}
 await page.getByRole('button',{name:'Invite a friend'}).click()
 const result=page.getByRole('dialog',{name:'Checkmate'})
 await expect(result).toBeVisible()
 await result.getByRole('button',{name:'Play the computer'}).click()
 await expect(page.locator('.move-list')).toHaveText(history)
 onlineGame={...onlineGame,black_id:null,moves:[],version:0,status:'waiting',result:null}
 await page.getByRole('button',{name:'Invite a friend'}).click()
 await expect(page.getByRole('status')).toHaveText('Waiting for your friend')
 await page.getByRole('button',{name:'Sign out',exact:true}).click()
 await expect(page.getByRole('button',{name:'Continue with GitHub'})).toBeVisible()
 await expect(page.locator('.move-list')).toHaveText(history)
 await page.reload()
 await expect(page.locator('.move-list')).toHaveText(history)
 await page.getByLabel('Enter a move').fill('Bb5')
 await page.getByRole('button',{name:'Move',exact:true}).click()
 await expect(page.locator('.move-list')).toContainText(/^1\. e4 e5 2\. Nf3 Nc6 3\. Bb5 \S+/,{timeout:30000})
 // An explicit fresh game must still clear the session.
 await page.getByRole('button',{name:'New game',exact:true}).click()
 await expect(page.locator('.move-list')).toHaveText('No moves yet.')
 await page.reload()
 await expect(page.locator('.move-list')).toHaveText('No moves yet.')
 expect(errors).toEqual([])
 await context.close()
})

test('saved terminal games stay terminal even when it is Stockfish’s turn',async({page})=>{
 const {Chess}=require('chess.js');const repetition=new Chess(),mate=new Chess()
 // White causes the third occurrence. A FEN alone cannot detect repetition.
 ;['e4','e5','Nf3','Nc6','Bb5','Nb8','Bf1','Nc6','Bb5','Nb8','Bf1'].forEach(move=>repetition.move(move))
 ;['e4','e5','Bc4','Nc6','Qh5','Nf6','Qxf7#'].forEach(move=>mate.move(move))
 const stalemate=new Chess('7k/5K2/6Q1/8/8/8/8/8 b - - 0 1')
 expect(repetition.isThreefoldRepetition()).toBe(true)
 expect(new Chess(repetition.fen()).isGameOver()).toBe(false)
 await page.goto('/')
 const engineRequests=[];const errors=[]
 page.on('request',request=>{if(request.url().includes('/stockfish/'))engineRequests.push(request.url())})
 page.on('pageerror',e=>errors.push(e.message))
 for (const [game,title,reason,status,viewport] of [
  [repetition,'Draw','The same position occurred three times.','Draw',{width:669,height:867}],
  [mate,'Checkmate','White wins by checkmate.','Checkmate · You won',{width:382,height:580}],
  [stalemate,'Draw','Stalemate. No legal moves remain.','Draw',{width:669,height:867}]
 ]) {
  expect(game.turn()).toBe('b');expect(game.isGameOver()).toBe(true)
  await page.setViewportSize(viewport)
  await page.evaluate(pgn=>{sessionStorage.setItem('gnap-chess-local-v1',pgn);sessionStorage.setItem('gnap-color','w')},game.pgn())
  await page.reload()
  await expect(page.getByRole('dialog',{name:title})).toBeVisible()
  await expect(page.getByRole('dialog',{name:title})).toContainText(reason)
  // Allow the time in which the real engine previously replied.
  await page.getByRole('button',{name:'Review board'}).click()
  await page.waitForTimeout(1000)
  await expect(page.getByRole('status')).toHaveText(status)
  expect(engineRequests).toEqual([])
  expect(await page.evaluate(()=>sessionStorage.getItem('gnap-chess-local-v1'))).toBe(game.pgn())
 }
 await page.getByRole('button',{name:'New game',exact:true}).click()
 await page.getByLabel('Enter a move').fill('e4')
 await page.getByRole('button',{name:'Move',exact:true}).click()
 await expect(page.locator('.move-list')).toContainText(/^1\. e4 \S+/,{timeout:30000})
 expect(engineRequests.some(url=>url.endsWith('/stockfish.js'))).toBe(true)
 expect(errors).toEqual([])
})

test('online snapshot recovery clears only the current connection error',async({browser})=>{
 const {Chess}=require('chess.js');const localGame=new Chess()
 ;['e4','e5','Nf3','Nc6'].forEach(move=>localGame.move(move))
 const roomId='11111111-1111-4111-8111-111111111111'
 let snapshot={id:roomId,white_id:'tester',black_id:'friend',moves:[],fen:'',version:0,status:'active',result:null,expires_at:'2099-01-01T00:00:00Z'}
 const user={id:'tester',aud:'authenticated',email:'test@example.invalid',app_metadata:{provider:'github'},user_metadata:{full_name:'Test Player'},created_at:'2026-01-01T00:00:00Z'}
 const token=btoa(JSON.stringify({alg:'HS256',typ:'JWT'}))+'.'+btoa(JSON.stringify({sub:user.id,exp:4070908800}))+'.test'
 const session=JSON.stringify({access_token:token,refresh_token:'test-only',expires_at:4070908800,expires_in:3600,token_type:'bearer',user})
 const context=await browser.newContext({viewport:{width:382,height:580}})
 let requestCount=0;let completed=0;const plans=[]
 await context.route('https://*.supabase.co/**',async route=>{
  const url=route.request().url()
  if(url.includes('/functions/')) {
   if(route.request().postDataJSON().action==='move') return route.fulfill({status:409,json:{error:'Move rejected; retry.'}})
   return route.fulfill({json:{game:snapshot}})
  }
  if(url.includes('/rest/')) {
   requestCount++
   const plan=plans.shift() || (()=>({json:snapshot}))
   const response=await plan();await route.fulfill(response);completed++;return
  }
  return route.fulfill({json:{user}})
 })
 await context.routeWebSocket('wss://*.supabase.co/**',s=>s.close())
 const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/')
 await page.evaluate(({pgn,session})=>{sessionStorage.setItem('gnap-chess-local-v1',pgn);localStorage.setItem('sb-test-project-auth-token',session)},{pgn:localGame.pgn(),session})
 await page.reload()
 const unavailable='This game is unavailable or you have not joined it.'
 const fail=()=>({status:500,json:{message:'synthetic snapshot error'}})
 const refresh=()=>page.evaluate(()=>window.dispatchEvent(new Event('online')))
 const alert=page.getByRole('alert')
 plans.push(fail)
 await page.getByRole('button',{name:'Invite a friend'}).click()
 await expect(alert).toHaveText(unavailable)
 snapshot={...snapshot,moves:['e2e4','e7e5'],version:2}
 await refresh()
 await expect(page.locator('.move-list')).toHaveText('1. e4 e5')
 await expect(alert).toHaveCount(0)
 // Hold the old failure while a new, successful read updates the board.
 let releaseOld;const old=new Promise(resolve=>{releaseOld=resolve})
 const before=requestCount
 plans.push(()=>old,()=>({json:snapshot}))
 await refresh();await expect.poll(()=>requestCount).toBe(before+1)
 snapshot={...snapshot,moves:['e2e4','e7e5','g1f3','b8c6'],version:4}
 await refresh();await expect(page.locator('.move-list')).toHaveText('1. e4 e5 2. Nf3 Nc6')
 releaseOld(fail());await expect.poll(()=>completed).toBe(before+2)
 await page.waitForTimeout(100)
 await expect(alert).toHaveCount(0)
 // A genuine latest failure is still visible and preserves the last confirmed board.
 plans.push(fail);await refresh();await expect(alert).toHaveText(unavailable)
 await expect(page.locator('.move-list')).toHaveText('1. e4 e5 2. Nf3 Nc6')
 await refresh();await expect(alert).toHaveCount(0)
 // A rejected move is not a snapshot error and must survive a successful refresh.
 await page.getByLabel('Enter a move').fill('Bb5')
 await page.getByRole('button',{name:'Move',exact:true}).click()
 await expect(alert).toHaveText('Move rejected; retry.')
 const movesRequestCount=requestCount
 await refresh();await expect.poll(()=>completed).toBeGreaterThan(movesRequestCount)
 await expect(alert).toHaveText('Move rejected; retry.')
 await page.setViewportSize({width:669,height:867})
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 await page.getByRole('button',{name:'Play the computer',exact:true}).click()
 await expect(page.locator('.move-list')).toHaveText('1. e4 e5 2. Nf3 Nc6')
 expect(await page.evaluate(()=>sessionStorage.getItem('gnap-chess-local-v1'))).toBe(localGame.pgn())
 expect(errors).toEqual([])
 await context.close()
})

test('failed engine load can retry the same saved position without losing moves',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 let fail=true, requests=0
 await page.route('**/stockfish/stockfish.js',async route=>{
  requests++
  if(fail) {fail=false;return route.abort()}
  return route.continue()
 })
 await page.setViewportSize({width:382,height:580})
 await page.goto('/')
 await page.getByLabel('Enter a move').fill('e4')
 await page.getByRole('button',{name:'Move',exact:true}).click()
 await expect(page.getByRole('alert')).toContainText('The chess engine failed to load')
 await expect(page.locator('.move-list')).toHaveText('1. e4')
 const saved=await page.evaluate(()=>sessionStorage.getItem('gnap-chess-local-v1'))
 expect(saved).toContain('e4')
 await expect(page.getByRole('button',{name:'Retry engine'})).toBeVisible()
 await page.setViewportSize({width:669,height:867})
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
 await page.getByRole('button',{name:'Retry engine'}).click()
 await expect(page.locator('.move-list')).toContainText(/^1\. e4 \S+/,{timeout:30000})
 await expect(page.getByRole('alert')).toHaveCount(0)
 await expect(page.getByRole('button',{name:'Retry engine'})).toHaveCount(0)
 // WebKit can request the same worker script again for its WASM threads.
 expect(requests).toBeGreaterThanOrEqual(2)
 const current=await page.locator('.move-list').textContent()
 await page.reload()
 await expect(page.locator('.move-list')).toHaveText(current)
 expect(errors).toEqual([])
})

test('engine timeout permits retry without allowing the obsolete worker to move',async({page})=>{
 // Shorten only the app's 30s watchdog, leave other timers unchanged.
 await page.addInitScript(()=>{
  const original=window.setTimeout
  window.setTimeout=function(fn,delay,...args){return original.call(this,fn,delay===30000&&!window.__retryEngineTimeout?250:delay,...args)}
 })
 let requests=0
 await page.route('**/stockfish/stockfish.js',async route=>{
  requests++
  if(requests===1) return route.fulfill({contentType:'text/javascript',body:`self.onmessage=()=>setTimeout(()=>self.postMessage('bestmove d7d5'),1000)`,headers:{'Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Opener-Policy':'same-origin'}})
  return route.continue()
 })
 await page.setViewportSize({width:382,height:580})
 await page.goto('/')
 await page.getByLabel('Enter a move').fill('e4')
 await page.getByRole('button',{name:'Move',exact:true}).click()
 await expect(page.getByRole('alert')).toContainText('The engine took too long')
 await page.evaluate(()=>window.__retryEngineTimeout=true)
 await expect(page.locator('.move-list')).toHaveText('1. e4')
 await page.getByRole('button',{name:'Retry engine'}).click()
 await expect(page.locator('.move-list')).toContainText(/^1\. e4 \S+/,{timeout:30000})
 const history=await page.locator('.move-list').textContent()
 await page.waitForTimeout(1100)
 await expect(page.locator('.move-list')).toHaveText(history)
 await expect(page.getByRole('alert')).toHaveCount(0)
 // WebKit can request the same worker script again for its WASM threads.
 expect(requests).toBeGreaterThanOrEqual(2)
})

test('engine retry and reload retain distinct validated histories even when final FEN is identical',async({page})=>{
 const {Chess}=require('chess.js')
 const histories=[
  ['g1f3','g8f6','f3g1','f6g8','g1f3','g8f6','f3g1'],
  ['b1c3','b8c6','g1f3','c6b8','c3b1','g8f6','f3g1'],
 ]
 const games=histories.map(moves=>{const game=new Chess();moves.forEach(move=>game.move(move));return game})
 expect(games[0].fen()).toBe(games[1].fen())
 await page.addInitScript(()=>{
  const Native=Worker;window.uci=[]
  window.Worker=class extends Native {
   constructor(...args){super(...args);this.commands=[];window.uci.push(this.commands)}
   postMessage(message,...args){this.commands.push(message);super.postMessage(message,...args)}
  }
 })
 let allowReply=false, failLoad=false
 await page.route('**/stockfish/stockfish.js',async route=>{
  if(failLoad){failLoad=false;return route.abort()}
  const reply=allowReply?"else if(data.startsWith('go '))self.postMessage('bestmove f6g8')":''
  return route.fulfill({contentType:'text/javascript',headers:{'Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Opener-Policy':'same-origin'},body:
  `self.onmessage=({data})=>{if(data==='uci')self.postMessage('uciok');else if(data==='isready')self.postMessage('readyok');${reply}}`})
 })
 await page.goto('/')
 await page.getByLabel('Difficulty').selectOption('0')
 for(const [i,game] of games.entries()){
  allowReply=false;failLoad=true
  await page.evaluate(pgn=>sessionStorage.setItem('gnap-chess-local-v1',pgn),game.pgn())
  await page.reload()
  await expect(page.getByLabel('Difficulty')).toHaveValue('0')
  await expect(page.getByRole('alert')).toContainText('The chess engine failed to load')
  await page.getByRole('button',{name:'Retry engine'}).click()
  const command='position startpos moves '+histories[i].join(' ')
  await expect.poll(()=>page.evaluate(()=>window.uci.at(-1))).toEqual(['uci','setoption name Skill Level value 0','isready',command,'go depth 8'])
  expect(await page.evaluate(()=>sessionStorage.getItem('gnap-chess-local-v1'))).toBe(game.pgn())
  allowReply=true
  await page.reload()
  await expect.poll(()=>page.evaluate(()=>window.uci.at(-1))).toEqual(['uci','setoption name Skill Level value 0','isready',command,'go depth 8'])
  if(i===0){
   await expect(page.getByRole('dialog',{name:'Draw'})).toContainText('The same position occurred three times.')
   await page.getByRole('button',{name:'Review board'}).click()
   await expect(page.getByRole('status')).toHaveText('Draw')
  } else await expect(page.getByRole('status')).toHaveText('White to move')
  const expected=new Chess();histories[i].forEach(m=>expected.move(m));expected.move('f6g8')
  expect(await page.evaluate(()=>sessionStorage.getItem('gnap-chess-local-v1'))).toBe(expected.pgn())
 }
})

test('engine receives custom setup and promotion suffix; invalid stored difficulty defaults safely',async({page})=>{
 const {Chess}=require('chess.js')
 const setup='7k/P7/8/8/8/8/8/7K w - - 0 23'
 const game=new Chess(setup);game.move('a8=Q+')
 await page.addInitScript(()=>{
  const Native=Worker;window.uci=[]
  window.Worker=class extends Native {
   constructor(...args){super(...args);this.commands=[];window.uci.push(this.commands)}
   postMessage(message,...args){this.commands.push(message);super.postMessage(message,...args)}
  }
 })
 await page.route('**/stockfish/stockfish.js',route=>route.fulfill({contentType:'text/javascript',headers:{'Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Opener-Policy':'same-origin'},body:`self.onmessage=({data})=>{if(data==='uci')self.postMessage('uciok');else if(data==='isready')self.postMessage('readyok')}`}))
 await page.goto('/')
 await page.evaluate(pgn=>{sessionStorage.setItem('gnap-chess-local-v1',pgn);sessionStorage.setItem('gnap-difficulty','invalid')},game.pgn())
 await page.reload()
 await expect(page.getByLabel('Difficulty')).toHaveValue('5')
 await expect.poll(()=>page.evaluate(()=>window.uci.at(-1))).toEqual(['uci','setoption name Skill Level value 5','isready','position fen '+setup+' moves a7a8q','go depth 8'])
 expect(await page.evaluate(()=>sessionStorage.getItem('gnap-chess-local-v1'))).toBe(game.pgn())
})

test('invalid engine replies offer retry without changing the saved game', async ({page}) => {
 const {Chess}=require('chess.js')
 const expected=new Chess();expected.move('e4')
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 const invalid=['bestmove e2e4','bestmove (none)','bestmove d7d5junk','bestmove d7d5q']
 let attempt=0
 await page.route('**/stockfish/stockfish.js',async route=>{
  const reply=invalid[attempt++]
  if(!reply)return route.continue()
  return route.fulfill({contentType:'text/javascript',headers:{'Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Opener-Policy':'same-origin'},body:
   `self.onmessage=({data})=>{if(data==='uci')self.postMessage('uciok');else if(data==='isready')self.postMessage('readyok');else if(data.startsWith('go '))self.postMessage(${JSON.stringify(reply)})}`})
 })
 await page.setViewportSize({width:382,height:580})
 await page.goto('/')
 await page.getByLabel('Difficulty').selectOption('8')
 await page.getByLabel('Enter a move').fill('e4')
 await page.getByRole('button',{name:'Move',exact:true}).click()
 for(let i=0;i<invalid.length;i++){
  await expect(page.getByRole('alert')).toContainText('The engine returned an invalid move',{timeout:2000})
  await expect(page.locator('.move-list')).toHaveText('1. e4')
  expect(await page.evaluate(()=>sessionStorage.getItem('gnap-chess-local-v1'))).toBe(expected.pgn())
  await expect(page.getByLabel('Difficulty')).toHaveValue('8')
  if(i===0)await page.setViewportSize({width:669,height:867})
  await page.getByRole('button',{name:'Retry engine'}).click()
 }
 await expect(page.locator('.move-list')).toContainText(/^1\. e4 \S+/,{timeout:30000})
 await expect(page.getByRole('alert')).toHaveCount(0)
 await expect(page.getByRole('button',{name:'Retry engine'})).toHaveCount(0)
 const history=await page.locator('.move-list').textContent()
 await page.reload()
 await expect(page.locator('.move-list')).toHaveText(history)
 expect(errors).toEqual([])
})

test('engine retry rejects a missing promotion and accepts a valid underpromotion with ponder',async({page})=>{
 const {Chess}=require('chess.js')
 const setup='7k/8/8/8/8/8/pR6/7K b - - 0 1'
 const game=new Chess(setup), expected=new Chess(setup)
 expected.move('a1=N')
 let attempt=0
 await page.route('**/stockfish/stockfish.js',route=>{
  const reply=attempt++===0?'bestmove a2a1':'bestmove a2a1n ponder b2b3'
  return route.fulfill({contentType:'text/javascript',headers:{'Cross-Origin-Embedder-Policy':'require-corp','Cross-Origin-Opener-Policy':'same-origin'},body:
   `self.onmessage=({data})=>{if(data==='uci')self.postMessage('uciok');else if(data==='isready')self.postMessage('readyok');else if(data.startsWith('go '))self.postMessage(${JSON.stringify(reply)})}`})
 })
 await page.goto('/')
 await page.evaluate(pgn=>sessionStorage.setItem('gnap-chess-local-v1',pgn),game.pgn())
 await page.reload()
 await expect(page.getByRole('alert')).toContainText('The engine returned an invalid move')
 expect(await page.evaluate(()=>sessionStorage.getItem('gnap-chess-local-v1'))).toBe(game.pgn())
 await page.getByRole('button',{name:'Retry engine'}).click()
 await expect(page.getByRole('status')).toHaveText('White to move')
 await expect(page.locator('.move-list')).toContainText('a1=N')
 expect(await page.evaluate(()=>sessionStorage.getItem('gnap-chess-local-v1'))).toBe(expected.pgn())
 await expect(page.getByRole('alert')).toHaveCount(0)
})
