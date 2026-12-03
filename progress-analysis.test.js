'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {analyze,render,createLoader}=require('./src/client/core/progress-analysis');
const now=Date.parse('2026-12-03T12:00:00+08:00');
const exams=[{examVersion:'paper',questions:[
  {id:'1',legacyIds:['old'],name:'旧题',difficulty:'入门'},
  {id:'2',name:'<img onerror="bad">',difficulty:'普及'},
  {id:'3',name:'第三题',difficulty:'普及+/提高-'},
  {id:'99',name:'暂无数据',judgeable:false}
]},{examVersion:'practice',questions:[{id:'1',name:'重复练习',difficulty:'入门'}]}];

test('analysis deduplicates questions, aliases and submission IDs while keeping best accepted status',()=>{
  const accepted={id:'s1',problemId:'old',verdict:'Accepted',createdAt:'2026-12-02T16:30:00Z'};
  const model=analyze({exams:{paper:{statuses:{old:'accepted',2:'wrong',3:'partial',99:'wrong'},submissions:[accepted,
    {id:'s2',problemId:'1',verdict:'WrongAnswer',createdAt:'2026-12-02T10:00:00Z'},
    {id:'s3',problemId:'2',verdict:'CompilationError',createdAt:'2026-12-01T16:01:00Z'},
    {id:'s4',problemId:'3',status:'partial',createdAt:'invalid'}]},practice:{statuses:{1:'wrong'},submissions:[{...accepted,problemId:'1'}]}}},exams,now);
  assert.equal(model.attempted,3);assert.equal(model.solved,1);assert.equal(model.completion,33);
  assert.equal(model.submissions,4);assert.equal(model.submissionRate,25);
  assert.equal(model.activeDays,2);assert.equal(model.recentSubmissions,3);
  assert.equal(model.days.at(-1).date,'2026-12-03');assert.equal(model.days.at(-1).accepted,1);
  assert.equal(model.days.at(-2).submissions,2);assert.deepEqual(model.backlog.map(p=>p.id),['2','3']);
  assert.equal(model.distribution.find(d=>d.rating==='入门').solved,1);
  const html=render(model);assert.ok(html.includes('&lt;img'));assert.ok(!html.includes('<img onerror'));
  assert.ok(!html.includes('暂无数据'));assert.match(html,/data-progress-exam="paper" data-progress-index="1"/);
});

test('empty records have finite metrics and unknown historical problems remain visible',()=>{
  const empty=analyze({},exams,now);
  assert.equal(empty.attempted,0);assert.equal(empty.submissions,0);assert.equal(empty.completion,0);
  assert.equal(empty.days.length,14);assert.ok(!render(empty).includes('NaN'));assert.match(render(empty),/还没有/);
  const historic=analyze({exams:{gone:{statuses:{'archived-id':'accepted'},submissions:[]}}},exams,now);
  assert.equal(historic.solved,1);assert.equal(historic.distribution[0].rating,'待定');
});

test('date bucketing uses Beijing midnight and ignores invalid or future timestamps in trends',()=>{
  const model=analyze({exams:{paper:{submissions:[
    {id:'before',problemId:'1',createdAt:'2026-12-02T15:59:59Z'},
    {id:'after',problemId:'1',createdAt:'2026-12-02T16:00:00Z'},
    {id:'future',problemId:'1',createdAt:'2026-12-04T16:00:00Z'},
    {id:'invalid',problemId:'1',createdAt:'not a date'}]}}},exams,now);
  assert.equal(model.days.at(-2).submissions,1);assert.equal(model.days.at(-1).submissions,1);
  assert.equal(model.recentSubmissions,2);
});

test('loading cannot paint a previous account, a closed dialog or an older refresh',async()=>{
  let owner='first';const pending=[],states=[];
  const loader=createLoader({user:()=>owner,exams:()=>exams,now:()=>now,paint:s=>states.push(s),request:()=>new Promise(resolve=>pending.push(resolve))});
  const old=loader.load();owner='second';loader.clear();const fresh=loader.load();
  pending[1]({exams:{paper:{statuses:{2:'accepted'}}}});await fresh;
  pending[0]({exams:{paper:{statuses:{1:'accepted',2:'accepted',3:'accepted'}}}});await old;
  assert.equal(states.at(-1).phase,'ready');assert.equal(states.at(-1).model.solved,1);
  const closed=loader.load();loader.clear();pending[2]({exams:{}});await closed;assert.equal(states.at(-1).phase,'closed');
  const previous=loader.load(),latest=loader.load();pending[4]({exams:{paper:{statuses:{1:'accepted'}}}});await latest;
  pending[3]({exams:{}});await previous;assert.equal(states.at(-1).model.solved,1);
});

test('signed-out state makes no request and unavailable storage is an error, never fake zero progress',async()=>{
  let owner,requests=0;const states=[];
  const loader=createLoader({user:()=>owner,exams:()=>[],paint:s=>states.push(s),request:async()=>{requests++;return{available:false,exams:{}};}});
  await loader.load();assert.equal(requests,0);assert.equal(states.at(-1).phase,'signedOut');
  owner='current';await loader.load();assert.equal(states.at(-1).phase,'error');assert.ok(!states.at(-1).model);
});
