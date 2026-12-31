/* DOM-contract smoke tests, not a browser or layout engine. */
"use strict";
const {test}=require("node:test"), assert=require("node:assert/strict"), vm=require("node:vm"), fs=require("node:fs"), path=require("node:path");
const C=require("../js/data-cleaner.js"), A=require("../js/analysis.js");
const base=path.join(__dirname,"..");
const sample=fs.readFileSync(path.join(base,"data/filings.json"),"utf8");
class Element{
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.style={};this.className="";this._text="";this.hidden=false;this.open=false;this.value="";this.handlers={};this.classList={toggle:()=>{}};}
  set textContent(v){this._text=String(v);this.children=[];}
  get textContent(){return this._text+this.children.map(c=>c.textContent).join(" ");}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this._text="";this.children=nodes;}
  setAttribute(key,value){this.attrs[key]=String(value);}
  addEventListener(key,fn){this.handlers[key]=fn;}
  focus(){}
  click(){return this.handlers.click?.();}
}
const walk=(n,predicate)=>[...(predicate(n)?[n]:[]),...n.children.flatMap(c=>walk(c,predicate))];
function harness(){
  const ids=Object.fromEntries(["dashboard","source","status","file-input","paste-input","paste-panel","paste-toggle","upload","reset","cancel-paste","analyse"].map(id=>[id,new Element("div")]));
  ids["paste-panel"].hidden=true;
  const document={createElement:tag=>new Element(tag),createElementNS:(_,tag)=>new Element(tag),getElementById:id=>ids[id]||walk(ids.dashboard,n=>n.id===id)[0]};
  const context=vm.createContext({Analysis:A,DataCleaner:C,document,fetch:async()=>({ok:true,text:async()=>sample})});
  for(const f of ["ui.js"]) vm.runInContext(fs.readFileSync(path.join(base,"js",f),"utf8"),context);
  return {ids,context};
}
test("sample renders two charts, isolated unverified marks, 3 revenue segments and collapsed audit",()=>{
  const {ids,context}=harness(), data=C.clean(C.parseInput(sample));
  context.UI.render(data,A.analyse(data));
  const d=ids.dashboard;
  assert.equal(walk(d,n=>n.tag==="svg").length,2);
  assert.equal(walk(d,n=>n.attrs["data-unverified"]==="true").length,2);
  const trend=walk(d,n=>n.attrs.class==="trend")[0];
  assert.equal((trend.attrs.d.match(/ M /g)||[]).length,3);
  assert.equal(walk(d,n=>n.id==="audit")[0].open,false);
  assert.match(d.textContent,/S1190/);assert.match(d.textContent,/Possibility only/);
  assert.match(d.textContent,/₹11\.246 Cr/);assert.match(d.textContent,/₹1\.023 Cr/);
  assert.equal(walk(d,n=>n.className.startsWith("year-row")).length,9);
});
test("empty and malformed record content renders safely",()=>{
  const {ids,context}=harness();
  const d=C.clean({company:"<script>alert(1)</script>",filings:[]});
  context.UI.render(d,A.analyse(d));
  assert.match(ids.dashboard.textContent,/No filings supplied/);
  assert.match(ids.dashboard.textContent,/<script>alert\(1\)<\/script>/);
  assert.equal(walk(ids.dashboard,n=>n.tag==="script").length,0);
});
test("controller routes sample, paste, invalid input, upload and reset",async()=>{
  const {ids,context}=harness();
  vm.runInContext(fs.readFileSync(path.join(base,"js/app.js"),"utf8"),context);
  await new Promise(r=>setImmediate(r));
  assert.match(ids.source.textContent,/Sample/);
  ids["paste-toggle"].click();
  assert.equal(ids["paste-panel"].hidden,false);
  ids["paste-input"].value='{"company":"Pasted","filings":[]}';
  ids.analyse.click();
  assert.match(ids.dashboard.textContent,/Pasted/);
  assert.equal(ids["paste-panel"].hidden,true);
  ids["paste-input"].value="{";
  ids.analyse.click();
  assert.match(ids.status.textContent,/Invalid JSON/);
  assert.match(ids.status.textContent,/Previous data is still displayed/);
  assert.match(ids.dashboard.textContent,/Pasted/);
  ids["file-input"].files=[{name:"large.json",size:C.MAX_BYTES+1}];
  await ids["file-input"].handlers.change();
  assert.match(ids.status.textContent,/512 KiB/);
  ids["file-input"].files=[{name:"new.json",size:50,text:async()=>'{"company":"Uploaded","filings":[]}'}];
  await ids["file-input"].handlers.change();
  assert.match(ids.dashboard.textContent,/Uploaded/);
  await ids.reset.click();
  assert.match(ids.dashboard.textContent,/Tarangini Packaging/);
});

test("timeline displays all filing events in reported date order inside each FY",()=>{
  const {ids,context}=harness(), data=C.clean(C.parseInput(sample));
  context.UI.render(data,A.analyse(data));
  const years=walk(ids.dashboard,n=>n.className.startsWith("year-row"));
  const refs=year=>walk(year,n=>n.className==="event-date").map(n=>n.textContent.match(/S\d{4}/)?.[0]);
  assert.deepEqual(refs(years[0]),["S1001","S1014","S1015"]);
  assert.deepEqual(refs(years[3]),["S1190","S1102","S1129"]);
  assert.deepEqual(refs(years[5]),["S1166","S1171"]);
  for(const row of years){
    const dates=walk(row,n=>n.className==="event-date").map(n=>Date.parse(n.textContent.split(" · ")[0]));
    assert.deepEqual(dates,[...dates].sort((a,b)=>a-b));
  }
});
test("rendered fixes, unique filings label and verification-first consolidated audit",()=>{
  const {ids,context}=harness(), data=C.clean(C.parseInput(sample));
  context.UI.render(data,A.analyse(data));
  const d=ids.dashboard;
  assert.match(d.textContent,/18 unique filings/);
  assert.doesNotMatch(d.textContent,/canonical records/);
  const warningPanel=walk(d,n=>n.className==="panel warning-panel")[0];
  assert.match(warningPanel.textContent,/What we fixed:.*duplicate S1081 counted once; units converted to lakh; revised S1171 used instead of S1166/);
  const audit=walk(d,n=>n.id==="audit")[0];
  const items=walk(audit,n=>n.className==="audit-item");
  assert.equal(items.length,13);
  assert.ok(items.slice(0,3).every(n=>n.textContent.includes("Needs verification")));
  assert.ok(items.slice(3).every(n=>!n.textContent.includes("Needs verification")));
  assert.equal(items.filter(n=>n.textContent.includes("Events grouped by filing date")).length,1);
});

test("timeline flags only records needing verification and preserves comparison IDs in audit",()=>{
  const {ids,context}=harness(), data=C.clean(C.parseInput(sample));
  context.UI.render(data,A.analyse(data));
  const timeline=walk(ids.dashboard,n=>n.className==="panel timeline-section")[0];
  const tagged=walk(timeline,n=>n.className==="event-date" && n.textContent.includes("Needs verification")).map(n=>n.textContent.match(/S\d{4}/)[0]);
  assert.deepEqual(tagged.sort(),["S1102","S1190","S1239"]);
  const audit=walk(ids.dashboard,n=>n.id==="audit")[0];
  const findings=walk(audit,n=>n.className==="audit-item");
  const dateWarning=findings.find(n=>n.textContent.includes("Filing date looks out of ID sequence"));
  const outlierWarning=findings.find(n=>n.textContent.includes("Unverified financial figures"));
  for (const id of ["S1190","S1171","S1204"]) assert.ok(dateWarning.textContent.includes(id));
  for (const id of ["S1239","S1204","S1266"]) assert.ok(outlierWarning.textContent.includes(id));
});
