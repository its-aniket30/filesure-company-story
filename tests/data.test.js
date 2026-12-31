"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const C = require("../js/data-cleaner.js");
const A = require("../js/analysis.js");
const source = fs.readFileSync(path.join(__dirname,"../data/filings.json"),"utf8");
const sample = () => C.clean(C.parseInput(source));
const account = (id,fy,values={}) => ({id,form:"Accounts",filed:"2025-10-30",financial_year:fy,unit:"lakhs",revenue:10,profit:1,...values});
const clean = rows => C.clean({company:"Test company",filings:rows});
const has = (data,code) => data.issues.some(i=>i.code===code);

test("sample: 19 originals, 18 canonical rows, unchanged input",()=>{
  const raw=C.parseInput(source),snapshot=JSON.stringify(raw),d=C.clean(raw);
  assert.equal(d.raw.length,19);assert.equal(d.records.length,18);
  assert.equal(JSON.stringify(raw),snapshot);
});
test("strict date normalization and duplicate S1081",()=>{
  const d=sample();assert.equal(d.records.filter(r=>r.id==="S1081").length,1);
  assert.equal(d.records.find(r=>r.id==="S1081").date,"2019-10-29");
  assert.deepEqual(d.raw.filter(r=>r.id==="S1081").map(r=>r.filed),["29/10/2019","2019-10-29"]);
  assert.ok(has(d,"duplicate"));assert.ok(has(d,"date-format"));
  assert.equal(C.parseDate("30/02/2024"),null);assert.equal(C.parseDate("29/02/2024"),"2024-02-29");
  assert.equal(C.parseDate("2023-02-29"),null);assert.equal(C.parseDate("2024-13-01"),null);
});
test("rupees and crore conversions; negative profit retained",()=>{
  const d=sample();assert.deepEqual(d.accounts.get(2016).values,{revenue:18.4,profit:-3.1});
  assert.deepEqual(d.accounts.get(2022).values,{revenue:638,profit:54});
  assert.deepEqual(d.accounts.get(2019).values,{revenue:198.3,profit:-22.6});
});
test("unique explicitly revised accounts selected and originals retained",()=>{
  const d=sample();assert.equal(d.accounts.get(2021).id,"S1171");
  assert.deepEqual(d.accounts.get(2021).values,{revenue:412.9,profit:29.8});
  assert.equal(d.records.find(r=>r.id==="S1166").values.revenue,402.9);
  assert.ok(has(d,"revision"));
});
test("missing account year is a null chart gap; annual returns absent for six years",()=>{
  const d=sample();assert.equal(d.accounts.has(2020),false);
  const p=A.analyse(d).points.find(p=>p.year===2020);assert.equal(p.revenue,null);assert.equal(p.profit,null);
  assert.deepEqual(d.missingAnnual,[2018,2019,2020,2021,2023,2024]);
});
test("S1190 date stays unchanged; numeric ID and loan chronology warnings",()=>{
  const d=sample(), r=d.records.find(r=>r.id==="S1190");
  assert.equal(r.date,"2019-06-30");
  assert.ok(d.issues.find(i=>i.code==="id-date").records.every(s=>/S1190|S1171|S1204/.test(s)));
  assert.ok(d.issues.find(i=>i.code==="loan-order").records.some(s=>s.startsWith("S1102")));
});
test("S1239 reported values unverified; hypothesis is separate",()=>{
  const d=sample(), p=A.analyse(d).points.find(p=>p.year===2023);
  assert.equal(p.revenue,8.91);assert.equal(p.profit,0.77);assert.equal(p.unverified,true);
  assert.deepEqual(p.record.hypothesis,{revenue:891,profit:77});
  assert.equal(p.record.raw.unit,"lakhs");
});
test("latest metrics and timeline based on actual records",()=>{
  const a=A.analyse(sample());assert.equal(a.latest.label,"2024–25");assert.equal(a.latest.revenue,1124.6);assert.equal(a.latest.profit,102.3);
  assert.equal(a.timeline.find(p=>p.year===2020).events.length,2);
  assert.equal(a.timeline.find(p=>p.year===2018).events[0].r.id,"S1077");
  assert.ok(!/expansion|setback|collapsed/i.test(a.story));
});
test("invalid JSON, blank input, schema and input size rejected",()=>{
  for(const v of ["","{","[]",'{"filings":5}',"x".repeat(C.MAX_BYTES+1)]) assert.throws(()=>C.parseInput(v));
  assert.throws(()=>C.parseInput("é".repeat(C.MAX_BYTES/2+1)),/512 KiB/);
});
test("empty array and missing company have explicit states",()=>{
  const d=C.clean(C.parseInput('{"filings":[]}'));
  assert.equal(d.company,"Unnamed company");assert.equal(d.records.length,0);
  assert.ok(has(d,"missing-company"));assert.equal(A.analyse(d).latest,null);
});
test("invalid date and malformed record excluded",()=>{
  const d=clean([null, account("A1","2024-25",{filed:"2025-02-30"}), account("A2","2024-25")]);
  assert.equal(d.records.length,1);assert.deepEqual(d.excluded,[0,1]);
});
test("unknown units, invalid numeric types, partial values and legitimate zero",()=>{
  const d=clean([account("A1","2020-21",{unit:"dollars"}), account("A2","2021-22",{revenue:"50"}),account("A3","2022-23",{revenue:0,profit:0}),account("A4","2023-24",{revenue:1e100}),account("A5","2024-25",{unit:["lakhs"]})]);
  assert.equal(d.accounts.get(2020).values.revenue,null);
  assert.deepEqual(d.accounts.get(2021).values,{revenue:null,profit:1});
  assert.deepEqual(d.accounts.get(2022).values,{revenue:0,profit:0});
  assert.equal(d.accounts.get(2023).values.revenue,null);
  assert.equal(d.accounts.get(2024).values.revenue,null);
});
test("same ID with different amounts excluded from analysis",()=>{
  const d=clean([account("A1","2024-25"),account("A1","2024-25",{revenue:15})]);
  assert.equal(d.records.length,0);assert.ok(has(d,"id-conflict"));assert.equal(d.raw.length,2);
});
test("multiple accounts without explicit latest revision produce a gap",()=>{
  const d=clean([account("A1","2024-25",{filed:"2025-09-01"}),account("A2","2024-25")]);
  assert.equal(d.accounts.has(2024),false);assert.ok(has(d,"account-conflict"));
});
test("unknown filing retained and date-derived financial year",()=>{
  const d=clean([{id:"E1",form:"Other filing",filed:"2024-03-31",financial_year:null}]);
  assert.equal(d.records[0].fy,2023);assert.ok(has(d,"unknown-form"));
  assert.equal(A.analyse(d).timeline[0].events[0].text,"Other filing filed.");
});
test("FY parser rejects inconsistent ending year",()=>{
  assert.equal(C.parseFY("2024-25"),2024);assert.equal(C.parseFY("2024-2025"),2024);assert.equal(C.parseFY("2024-26"),null);
});
test("ordinary growth and a missing year are not called outliers",()=>{
  const d=clean([account("A1","2020-21",{revenue:100}),account("A2","2022-23",{revenue:1}),account("A3","2023-24",{revenue:100})]);
  assert.equal(d.accounts.get(2022).unverified,undefined);
});
test("larger permitted input is accepted without batch processing",()=>{
  const rows=Array.from({length:1800},(_,i)=>({id:"F"+i,form:"Other",financial_year:null,filed:"2024-05-01"}));
  const text=JSON.stringify({company:"Large",filings:rows});
  assert.ok(Buffer.byteLength(text)<C.MAX_BYTES);assert.equal(C.clean(C.parseInput(text)).records.length,1800);
});

test("short story includes actual named director changes and important warnings",()=>{
  const a=A.analyse(sample());
  assert.match(a.story,/Arvind Rao left as director/);
  assert.match(a.story,/Farah Khan joined as director/);
  assert.match(a.story,/loan records need checking/);
  assert.match(a.story,/FY 2020–21 are missing/);
  assert.match(a.story,/FY 2023–24 are unverified/);
  assert.ok(a.story.split(/\s+/).length<90);
  const alternate=A.analyse(clean([{id:"D1",form:"Director left",filed:"2024-05-01",name:"Test Person",financial_year:null}]));
  assert.match(alternate.story,/Test Person left as director/);
  assert.doesNotMatch(alternate.story,/Arvind Rao|Farah Khan|FY 2023–24/);
});
test("what we fixed is derived from applied changes, not sample IDs",()=>{
  assert.deepEqual(A.analyse(sample()).fixes,["duplicate S1081 counted once","units converted to lakh","revised S1171 used instead of S1166"]);
  assert.deepEqual(A.analyse(clean([account("X1","2024-25")])).fixes,[]);
  const r=account("X9","2024-25",{unit:"rupees"});
  assert.deepEqual(A.analyse(clean([r,{...r}])).fixes,["duplicate X9 counted once","units converted to lakh"]);
});
test("inferred financial years are consolidated into one audit entry with all references",()=>{
  const inferred=sample().issues.filter(i=>i.code==="inferred-year");
  assert.equal(inferred.length,1);
  assert.equal(inferred[0].records.length,6);
  assert.match(inferred[0].result,/S1001 \(row 1\): FY 2016–17/);
  assert.match(inferred[0].result,/S1190 \(row 15\): FY 2019–20/);
});

test("verification targets are not inferred from comparison references or hardcoded IDs",()=>{
  const d=clean([account("A1","2020-21",{revenue:100}),account("A2","2021-22",{revenue:1}),account("A3","2022-23",{revenue:100})]);
  const outlier=d.issues.find(i=>i.code==="outlier");
  assert.deepEqual(outlier.records,["A2 (row 2)","A1 (row 1)","A3 (row 3)"]);
  assert.deepEqual(outlier.verificationRecords,["A2 (row 2)"]);
  const conflicted=clean([account("X1","2024-25"),account("X2","2024-25")]);
  const conflict=conflicted.issues.find(i=>i.code==="account-conflict");
  assert.deepEqual(conflict.verificationRecords,conflict.records);
});
test("story reports first and later losses, compares first and latest metrics, then director changes and checks",()=>{
  const story=A.analyse(sample()).story;
  const parts=[
    "started in 2016 and reported a ₹3.1 lakh loss in its first year",
    "another ₹22.6 lakh loss in FY 2019–20",
    "In FY 2024–25, it reported ₹1,124.6 lakh revenue and ₹102.3 lakh profit, compared with ₹18.4 lakh revenue and a ₹3.1 lakh loss in the first year",
    "Arvind Rao left as director and Farah Khan joined as director.",
    "The loan records need checking.",
    "Accounts for FY 2020–21 are missing",
    "The figures for FY 2023–24 are unverified."
  ];
  let previous=-1;
  for(const part of parts){const pos=story.indexOf(part);assert.ok(pos>previous, "Missing or out of order: "+part);previous=pos;}
  const other=A.analyse(clean([
    {id:"B0",form:"Incorporation",filed:"2020-06-01",financial_year:null,capital_inr:100000,directors:["Pat"]},
    account("B1","2020-21",{filed:"2021-10-01",revenue:20,profit:-2}),
    account("B2","2021-22",{filed:"2022-10-01",revenue:25,profit:-5}),
    account("B3","2022-23",{filed:"2023-10-01",revenue:40,profit:8})
  ])).story;
  assert.match(other,/started in 2020 and reported a ₹2 lakh loss/);
  assert.match(other,/another ₹5 lakh loss in FY 2021–22/);
  assert.match(other,/₹40 lakh revenue and ₹8 lakh profit, compared with ₹20 lakh revenue and a ₹2 lakh loss/);
  assert.doesNotMatch(other,/1,124.6|Arvind Rao|Farah Khan|loan records need checking/);
});
