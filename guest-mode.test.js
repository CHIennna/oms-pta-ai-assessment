'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const {create}=require('./src/client/core/guest-mode');
const {createGuestAccess}=require('./src/server/auth/guest-access');
const storage=()=>{const values=new Map();return {getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};};

test('question-bank updates replace stale placeholders without discarding personal display settings',()=>{
  const guest=create(storage(),crypto.randomUUID);
  guest.saveSettings({examVersion:'sophomore',title:'我的练习',seat:'1',totalScore:0,questions:[{id:'66',missingData:true}]});
  const source={revision:'20261207-recalled-v1',totalScore:100,questions:[{id:'66',name:'统计成绩'}]};
  const updated={...source,...guest.settings('sophomore',source)};
  assert.equal(updated.title,'我的练习');assert.equal(updated.totalScore,100);assert.equal(updated.questions[0].name,'统计成绩');assert.equal(updated.revision,source.revision);
});
function response(){return {headers:{},setHeader(key,value){this.headers[key]=value;},writeHead(status,headers){this.status=status;Object.assign(this.headers,headers);},end(value){this.body=JSON.parse(value);}};}
test('guest identity and local profiles survive refresh and remain separate across browsers',()=>{
  const firstStore=storage(),first=create(firstStore,crypto.randomUUID),second=create(storage(),crypto.randomUUID);
  first.update({nickname:'本机昵称',username:'2026',id:'existing-account',key:second.key,password:'ignored'});
  const refreshed=create(firstStore,crypto.randomUUID);
  assert.equal(refreshed.key,first.key);assert.notEqual(first.key,second.key);
  assert.equal(refreshed.session().user.nickname,'本机昵称');assert.equal(refreshed.session().user.id,'guest:'+first.key);
  assert.equal(refreshed.session().user.password,undefined);assert.equal(refreshed.session().authenticated,true);
  first.saveSettings({examVersion:'a',title:'我的练习',startAt:'2026-12-06T10:00',questions:[{id:'74'}]});
  assert.equal(refreshed.settings('a').title,'我的练习');assert.equal(refreshed.settings('a').customized,true);
  assert.deepEqual(second.settings('a'),{});assert.deepEqual(first.settings('other'),{});
});
test('guest access needs no account and can never address a legacy account identifier',async()=>{
  const access=createGuestAccess(),key=crypto.randomUUID(),other=crypto.randomUUID();
  const req={method:'GET',headers:{host:'localhost','x-oms-guest':key}},res=response();
  const current=access.authorize(req,res);assert.equal(current.user.id,'guest:'+key);
  assert.notEqual(access.authorize({...req,headers:{...req.headers,'x-oms-guest':other}},response()).user.id,current.user.id);
  const malformed=response();assert.equal(access.authorize({...req,headers:{...req.headers,'x-oms-guest':'existing-account'}},malformed),null);assert.equal(malformed.status,400);
  const missing=response();const generated=access.authorize({method:'GET',headers:{host:'localhost'}},missing);
  const cookie=missing.headers['Set-Cookie'].split(';')[0];assert.equal(access.authorize({method:'GET',headers:{host:'localhost',cookie}},response()).user.id,generated.user.id);
  const login=response();await access.handle(req,login,new URL('http://localhost/api/auth/login'));assert.equal(login.status,410);
});
test('cross-origin writes remain blocked while same-origin visitor requests work',()=>{
  const access=createGuestAccess(),headers={host:'localhost','x-oms-guest':crypto.randomUUID(),'x-oms-request':'1',origin:'http://localhost'};
  assert.ok(access.authorize({method:'POST',headers},response()));
  for(const changed of [{origin:'https://unrelated.example'},{'x-oms-request':undefined}]){
    const res=response();assert.equal(access.authorize({method:'POST',headers:{...headers,...changed}},res),null);assert.equal(res.status,403);
  }
});
test('custom timing affects only the supplied practice session, preserving original schedules',()=>{
  const source=fs.readFileSync('server.js','utf8'),start=source.indexOf('function assertExamOpen('),end=source.indexOf('function trustedPayload(',start);
  const exam={startAt:'2027-01-01T10:00:00Z',endAt:'2027-01-01T12:00:00Z'};
  const context={examsByVersion:new Map([['exam',exam]]),examTimestamp:Date.parse};vm.createContext(context);vm.runInContext(source.slice(start,end),context);
  const now=Date.parse('2026-12-06T10:00:00Z');
  assert.throws(()=>context.assertExamOpen('exam',now),/尚未开始/);
  context.assertExamOpen('exam',now,{custom:true,startAt:'2026-12-06T09:00:00Z',endAt:'2026-12-06T11:00:00Z'});
  assert.equal(exam.startAt,'2027-01-01T10:00:00Z');assert.throws(()=>context.assertExamOpen('exam',now),/尚未开始/);
});
test('opening public settings keeps official grading inputs read-only and preserves test data',()=>{
  const source=fs.readFileSync('src/client/judge/judge-machine.js','utf8');
  const start=source.indexOf('  function renderJudgeCases()'),end=source.indexOf('  renderSettings =',start);
  const inputs=[{readOnly:false},{readOnly:false}],row={hidden:false};
  const context={settings:{querySelectorAll:()=>inputs},document:{querySelector:selector=>selector==='#judge-cases'?null:{closest:()=>row}}};
  vm.createContext(context);vm.runInContext(source.slice(start,end),context);context.renderJudgeCases();
  assert.ok(inputs.every(input=>input.readOnly));assert.equal(row.hidden,true);
  assert.ok(!source.includes("question.testCases = (byQuestion[index]"));
});
test('custom duration changes the end time and invalid duration leaves it untouched',()=>{
  const source=fs.readFileSync('src/client/core/pta-clone.js','utf8');
  const start=source.indexOf('function syncCustomDuration()'),end=source.indexOf('form.elements.duration.addEventListener',start);
  const elements={startAt:{value:'2026-12-06T15:00:00Z'},duration:{value:'90'},endAt:{value:'old'}};
  const context={form:{elements},toLocalDateTime:date=>date.toISOString()};vm.createContext(context);vm.runInContext(source.slice(start,end),context);
  context.syncCustomDuration();assert.equal(elements.endAt.value,'2026-12-06T16:30:00.000Z');
  elements.duration.value='invalid';context.syncCustomDuration();assert.equal(elements.endAt.value,'2026-12-06T16:30:00.000Z');
});
test('browser records work without server storage, survive refresh and keep the best score',()=>{
  const saved=storage(),guest=create(saved,crypto.randomUUID),other=create(storage(),crypto.randomUUID);
  const first=guest.draft({examVersion:'exam',problemId:'74',code:'first',language:'C++'});
  guest.draft({examVersion:'exam',problemId:'74',code:'latest',language:'C++'});
  assert.ok(first.draft.updatedAt>0);assert.equal(guest.progress().exams.exam.drafts['74'].code,'latest');
  const good={verdict:'Accepted',passedTests:10,totalTests:10,testCases:[]};
  guest.record('exam','74',good,{score:100,maxScore:100,status:'accepted'});
  guest.record('exam','74',{...good,verdict:'WrongAnswer'},{score:0,maxScore:100,status:'wrong'});
  guest.merge({available:false,exams:{}});
  const refreshed=create(saved,crypto.randomUUID).progress().exams.exam;
  assert.equal(refreshed.submissions.length,2);assert.equal(refreshed.scores['74'],100);assert.equal(refreshed.statuses['74'],'accepted');
  assert.deepEqual(other.progress().exams,{});
  guest.schedule('exam','2026-12-06T10:00:00Z',90);assert.equal(create(saved,crypto.randomUUID).schedules().schedules.exam.endAt,'2026-12-06T11:30:00.000Z');
});
test('server records merge into browser records without duplication or overwriting a newer local draft',()=>{
  const guest=create(storage(),crypto.randomUUID),result={verdict:'Accepted',submission:{id:'one',problemId:'74',createdAt:'2026-12-06T10:00:00Z'}},score={score:100,maxScore:100,status:'accepted'};
  guest.record('exam','74',result,score);guest.draft({examVersion:'exam',problemId:'74',code:'local',updatedAt:200});
  guest.merge({available:true,exams:{exam:{submissions:[result.submission],scores:{74:90,75:100},statuses:{74:'partial',75:'accepted'},drafts:{74:{code:'old',updatedAt:100}}}}});
  const value=guest.progress().exams.exam;assert.equal(value.submissions.length,1);assert.equal(value.scores['74'],100);assert.equal(value.statuses['74'],'accepted');assert.equal(value.statuses['75'],'accepted');assert.equal(value.drafts['74'].code,'local');
});
test('the real submission adapter saves browser progress when the hosted server cannot persist it',async()=>{
  const guest=create(storage(),crypto.randomUUID),source=fs.readFileSync('src/client/core/pta-clone.js','utf8');
  const context={Request,Response,Headers,URL,location:{href:'https://oms.example/#exam-74',origin:'https://oms.example'},
    window:{OMS_GUEST:guest,OMS_JUDGE_SCORE:require('./src/client/judge/judge-score'),fetch:async()=>new Response(JSON.stringify({verdict:'Accepted',progressSaved:false,passedTests:1,totalTests:1,testCases:[{verdict:'Accepted',score:100}]}))},
    config:{examVersion:'exam',questions:[{id:'74',score:100}]},current:0,portalUser:guest.session().user,portalIdentityRevision:1,requirePortalSession:async()=>true};
  vm.createContext(context);vm.runInContext(source.slice(source.indexOf('const portalNativeFetch='),source.indexOf('let fullscreenHintTimer=')),context);
  const response=await context.window.fetch('/api/judge',{method:'POST',body:JSON.stringify({mode:'submit',code:'code'})});
  const result=await response.json();assert.equal(result.verdict,'Accepted');assert.equal(result.progressSaved,true);assert.equal(result.progressStorage,'browser');
  assert.equal(guest.progress().exams.exam.statuses['74'],'accepted');
  await context.window.fetch('/api/judge',{method:'POST',body:JSON.stringify({mode:'sample',code:'code'})});
  assert.equal(guest.progress().exams.exam.submissions.length,1);
});
