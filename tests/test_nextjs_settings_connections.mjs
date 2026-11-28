import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {chromium,expect as baseExpect} from '@playwright/test';
import {mockAccount,accountModule} from './fixtures/nextjs-account.mjs';
import {checkDirectSignIn,checkFanOut,openMenuBranch} from './fixtures/fan-out-navigation.mjs';
const expect=baseExpect.configure({timeout:30000}),base=process.env.NEXTJS_TEST_URL||'http://127.0.0.1:3010',out=process.env.FAB_REPORT_DIR||'.cache/account-settings-release/local';
assert(['localhost','127.0.0.1','finfolk.com.au'].includes(new URL(base).hostname)||/^[a-f0-9]{24}--finfolk\.netlify\.app$/.test(new URL(base).hostname));
await mkdir(out,{recursive:true});const browser=await chromium.launch();
try{for(const width of [320,390,844,1440]){
 const page=await browser.newPage({viewport:{width,height:width===844?390:900},serviceWorkers:'block',reducedMotion:'reduce'}),errors=[];page.on('pageerror',e=>errors.push(e.message));await mockAccount(page,base);await page.route('**/v1/features',r=>r.fulfill({json:{flags:{buddies:true,events:true},revision:1}}));
 const module=accountModule.replace("window.accountCalls.push({path,options});",`window.accountCalls.push({path,options});if(/^\\/v1\\/me\\/(instagram|tiktok)(?:\\/|$)/.test(path)){const provider=path.split('/')[3],key='fixture:'+provider;if(path.endsWith('/connect')){if(options.body.code!=='ABCD1234')throw Error('Invalid connection code');sessionStorage.setItem(key,'connected');return {};}if(path.endsWith('/disconnect')){if(options.body.connectionId!==provider+'-connection'||options.body.identityVersion!==3)throw Error('Wrong connection identity');sessionStorage.removeItem(key);return {};}return {connected:sessionStorage.getItem(key)==='connected',connectionId:provider+'-connection',identityVersion:3,handle:'alice'};}`);
 await page.route('**/account-client.js',r=>r.fulfill({contentType:'text/javascript',body:module}));
 for(const path of ['/community','/map']){
  await page.goto(base+path,{waitUntil:'domcontentloaded'});const host=page.locator(width<=900?'.ff-mobile-navigation':path==='/map'?'.app-rail':'.profile-rail');await expect(host.locator('.ff-account-mobile-link')).toHaveCount(1);
  if(width<=900)await host.getByRole('button',{name:'Open menu',exact:true}).click();const account=host.getByRole('link',{name:'Account',exact:true});await expect(account).toHaveAttribute('href','/account/settings');await expect(account).not.toHaveAttribute('aria-expanded');await account.click();await page.waitForURL(u=>u.pathname==='/account/settings');await expect(page.locator('#settings-title')).toHaveText('Settings');await expect(page.locator('.settings-groups')).toBeVisible();await expect(page.locator('.ff-pane-account')).toHaveCount(0);
 }
 const calls=await page.evaluate(()=>window.accountCalls);assert(!calls.some(c=>['/v1/me/instagram','/v1/me/tiktok'].includes(c.path)),'Settings overview does not load connection state');
 for(const [provider,label] of [['instagram','Instagram'],['tiktok','TikTok']]){
  await page.locator('.settings-row').filter({hasText:label}).click();await page.waitForURL(u=>u.pathname==='/account/settings/'+provider);await expect(page.locator('#settings-title')).toHaveText(label);await expect(page.getByRole('heading',{name:'Connect '+label,exact:true})).toBeVisible();
  await page.getByLabel('Connection code',{exact:true}).fill('ABCD1234');await page.getByRole('button',{name:'Connect '+label,exact:true}).click();await expect(page.getByRole('button',{name:'Remove link',exact:true})).toBeVisible();await page.getByRole('button',{name:'Remove link',exact:true}).click();await expect(page.getByLabel('Connection code',{exact:true})).toBeVisible();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:out+'/'+provider+'-'+width+'.png',fullPage:true});
  await page.getByRole('link',{name:'Back to Settings',exact:true}).click();await expect(page.locator('.settings-groups')).toBeVisible();
  await page.goto(base+'/account/'+provider,{waitUntil:'domcontentloaded'});await page.waitForURL(u=>u.pathname==='/account/settings/'+provider);await expect(page.locator('#settings-title')).toHaveText(label);await page.getByRole('link',{name:'Back to Settings',exact:true}).click();
 }
 if(width<=900){const host=page.locator('.ff-mobile-navigation');for(const theme of ['yellow','cobalt','navy-light','navy']){
  await page.evaluate(async theme=>(await import('/theme.js')).setTheme(theme),theme);await host.getByRole('button',{name:'Open menu',exact:true}).click();await expect(host.getByRole('link',{name:'Buddies',exact:true})).toBeVisible();await expect(host.getByRole('link',{name:'Events',exact:true})).toBeVisible();await checkFanOut(page,host);
  const colors=await host.locator('.ff-stack-items :is(.ff-nav-item,.ff-avatar-toggle,.ff-context-toggle,.ff-fan-caption,.ff-branch-caption)').evaluateAll(es=>es.map(e=>{const s=getComputedStyle(e);return [s.backgroundColor,s.color]}));assert.equal(new Set(colors.map(JSON.stringify)).size,1,'Every circle and caption uses the same colors: '+theme);
  await page.screenshot({path:out+'/menu-'+theme+'-'+width+'.png'});await page.keyboard.press('Escape');await openMenuBranch(host,'Open page options');const optionColors=await host.locator('.ff-action-fan>.ff-fan-action').evaluateAll(es=>es.map(e=>{const s=getComputedStyle(e);return [s.backgroundColor,s.color]}));assert(optionColors.every(c=>JSON.stringify(c)===JSON.stringify(colors[0])),'Page options share primary colors');await page.keyboard.press('Escape');
 }}
 assert.deepEqual(errors,[]);await page.close();
}
for(const provider of ['instagram','tiktok']){const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block',reducedMotion:'reduce'});await mockAccount(page,base);await page.addInitScript(()=>sessionStorage.setItem('fixture:guest','yes'));await page.goto(base+'/account/settings/'+provider,{waitUntil:'domcontentloaded'});await page.waitForURL(u=>u.pathname==='/map'&&u.searchParams.get('returnTo')==='/account/settings/'+provider);await page.getByRole('button',{name:'Close sign in',exact:true}).click();await page.waitForURL(u=>!u.searchParams.has('signin'));await checkDirectSignIn(page,page.locator('.ff-mobile-navigation'));await page.close();}
console.log('SETTINGS_CONNECTIONS_PASS: Account opens Settings directly; Instagram/TikTok linking, disconnect, redirects, guest return paths, mobile/desktop and uniform menu colors.');
}finally{await browser.close();}
