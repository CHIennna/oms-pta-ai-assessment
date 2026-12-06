'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const {create}=require('./src/client/core/guest-mode');
const {createGuestAccess}=require('./src/server/auth/guest-access');
const storage=()=>{const values=new Map();return {getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};};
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
