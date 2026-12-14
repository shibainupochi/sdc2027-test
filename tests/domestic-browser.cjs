const {chromium}=require('playwright'),fs=require('fs'),assert=require('assert');
(async()=>{
const b=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
try{
for(const [width,fee] of [[375,48000],[1366,60000],[320,48000]]){
const p=await b.newPage({viewport:{width,height:850}});let saved,errors=[];
p.on('pageerror',e=>errors.push(e.message));
await p.route('**/*',r=>{
 const u=new URL(r.request().url()),path=u.pathname;
 if(path.endsWith('submit.php')){
 if(r.request().method()==='POST'){
 const data=r.request().postDataJSON();assert.equal(data.expectedFee,fee);assert(!('hotel' in data));
 saved={application:data,submitted:'2026-12-15T11:00:00+09:00',receipt:'SDC27-0123456789ABCDEF',fee};
 return r.fulfill({json:saved});}
 return r.fulfill({json:{saved,open:true,fee,key:'key',token:'token'}});}
 const file='.'+path+(path.endsWith('/')?'index.html':'');
 return fs.existsSync(file)?r.fulfill({path:file}):r.abort();
});
for(const [path,buttonCount] of [['news.html',1],['',3]]){
 await p.goto('https://example.test/ja/'+path);
 assert.equal(await p.getByRole('link',{name:'チーム登録',exact:true,includeHidden:true}).count(),buttonCount);
 const rows=p.locator('.news-item');
 assert.equal(await rows.first().locator('time').getAttribute('datetime'),'2026-12-14');
 const columns=await rows.evaluateAll(items=>items.map(item=>
  [item.querySelector('time'),item.querySelector('time + span')].map(cell=>cell.getBoundingClientRect().left)));
 assert.deepEqual(columns[0],columns[1],`NEWS column alignment at ${width}px`);
}
assert.equal(await p.locator('a[href="./entry/"]').count(),4);
await p.locator('.hero a').click({timeout:3000});
await p.selectOption('#category','senior');await p.fill('#team','大阪TEST');await p.fill('#representative','試験 太郎');await p.fill('#contact','test@example.org');
assert.equal(await p.locator('#hotel').count(),0);
await p.selectOption('#steerer','undecided');await p.check('[name=ack]');
for(const id of ['form','review','receipt']){
 if(id==='review') await p.click('form button');
 if(id==='receipt') await p.click('#send');
 await p.waitForSelector('#'+id,{timeout:3000});
 if(id==='form'){
  assert((await p.innerText('.card')).trimStart().startsWith('チーム情報'));
  assert(!/48,000|60,000/.test(await p.innerText('.card')));
  const rates=await p.innerText('.intro .notice');
  assert(rates.includes('48,000円') && rates.includes('60,000円'));
 }else{
  assert((await p.innerText('#'+id)).includes(fee.toLocaleString('ja-JP')+'円'));
 }
 const contentWidth=await p.evaluate(()=>document.documentElement.scrollWidth);
 assert(contentWidth<=width,`${id} overflows at ${width}px (${contentWidth}px)`);
}
assert((await p.innerText('#copy')).includes(fee.toLocaleString('ja-JP')));
await p.reload();await p.waitForSelector('#receipt',{timeout:3000});assert.deepEqual(errors,[]);
}
}finally{await b.close()}
})();
