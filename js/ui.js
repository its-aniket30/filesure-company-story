/* Rendering only: use textContent for all supplied data, never HTML interpolation. */
(function (root) {
  "use strict";
  const A = root.Analysis, C = root.DataCleaner;
  const el = (tag, cls, value) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value !== undefined) node.textContent = String(value);
    return node;
  };
  function add(parent, ...children) { parent.append(...children.filter(Boolean)); return parent; }
  const label = (s, cls = "") => el("span", cls, s);
  const heading = (level, value) => el("h" + level, "", value);
  const badge = (name, kind) => label(name, "badge " + kind);
  const revised = r => typeof r.raw.note === "string" && r.raw.note.trim().toLowerCase() === "revised";
  const sourceValue = v => v == null ? "Unavailable" : typeof v === "string" ? v : JSON.stringify(v);
  const stateLabel = { warning: "Needs verification", invalid: "Invalid", handled: "Handled", unavailable: "Unavailable", info: "Information" };
  const S = "http://www.w3.org/2000/svg";
  function svgNode(tag, attrs, content) {
    const n = document.createElementNS(S, tag);
    for (const [k,v] of Object.entries(attrs)) n.setAttribute(k, v);
    if (content !== undefined) n.textContent = content;
    return n;
  }

  function chart(points, metric) {
    const wrap = el("div", "chart-wrap");
    if (!points.some(p => p[metric] !== null)) return add(wrap, el("p", "chart-note", "No usable " + metric + " figures available."));
    const width = Math.max(340, points.length * 31 + 55), height = 207, left = 43, right = 13, top = 22, bottom = 170;
    const values = points.map(p => p[metric]).filter(v => v !== null);
    const maxVal = Math.max(0, ...values), minVal = Math.min(0, ...values);
    const stepGuess = Math.max(1e-12, (maxVal - minVal || 1) / 4);
    const exp = 10 ** Math.floor(Math.log10(stepGuess));
    const scaled = stepGuess/exp;
    const step = (scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10) * exp;
    const low = Math.floor(minVal/step)*step, high = Math.max(step, Math.ceil(maxVal/step)*step);
    const x = i => left + (width-left-right)*(points.length === 1 ? .5 : i/(points.length-1));
    const y = v => bottom - (top === bottom ? 0 : ((v-low)/(high-low))*(bottom-top));
    const svg = svgNode("svg", { viewBox:"0 0 " + width + " " + height, role:"img", "aria-label": (metric === "revenue" ? "Revenue trend" : "Profit and loss") + " by financial year, in lakh rupees. Missing years are gaps; unverified points are excluded from solid trends. Exact values in financial data table." });
    if (points.length > 10) svg.style.minWidth = width + "px";
    for (let v=low, c=0; v<=high+step/100 && c<12; v+=step,c++) {
      const n = Math.abs(v) < step/100 ? 0 : v;
      add(svg, svgNode("line", { x1:left-5, x2:width-right+3, y1:y(n), y2:y(n), class:n===0?"zero":"gridline" }), svgNode("text", { x:left-8, y:y(n)+3, "text-anchor":"end" }, A.number(n)));
    }
    // A gap resets the path at both missing and unverified points.
    if (metric === "revenue") {
      let path = "", connected = false;
      points.forEach((p,i) => {
        if (p[metric] === null || p.unverified) { connected=false; return; }
        path += (connected?" L ":" M ") + x(i) + " " + y(p[metric]);
        connected=true;
      });
      if (path) svg.append(svgNode("path", { class:"trend", d:path }));
    }
    points.forEach((p,i) => {
      const value=p[metric], px=x(i);
      const axisX = svgNode("text", { x:px, y:190, "text-anchor":"middle", fill:p.unverified?"#925a07":"" }, p.label.slice(2));
      svg.append(axisX);
      if (value === null) {
        svg.append(svgNode("line", { x1:px, x2:px, y1:top, y2:bottom, stroke:"#d8e2df", "stroke-dasharray":"3 4" }));
        if (points.length <= 10) svg.append(svgNode("text", {x:px,y:top-5,"text-anchor":"middle",class:"missing-label"}, "Gap"));
        return;
      }
      const exact = "FY " + p.label + ": " + A.lakh(value) + (p.unverified ? " (unverified)" : "");
      let mark;
      if (p.unverified) {
        const yy=y(value);
        mark = svgNode("path", { d:"M "+px+" "+(yy-5)+" L "+(px+5)+" "+yy+" L "+px+" "+(yy+5)+" L "+(px-5)+" "+yy+" Z", class:"point-warning", "data-unverified":"true" });
        if (points.length <= 10) svg.append(svgNode("text", {x:px,y:Math.max(top-5,yy-11),"text-anchor":"middle",class:"warning-label"}, "!"));
      } else if (metric === "profit") {
        const barWidth = Math.min(22, (width-left-right)/Math.max(1,points.length)*.64);
        mark = svgNode("rect", {x:px-barWidth/2,y:Math.min(y(value),y(0)),width:barWidth,height:Math.max(1,Math.abs(y(value)-y(0))),rx:2,fill:value<0?"#b75555":"#278575"});
      } else mark = svgNode("circle",{cx:px,cy:y(value),r:3.8,class:"point"});
      mark.append(svgNode("title",{},exact));
      svg.append(mark);
    });
    wrap.append(svg);
    return wrap;
  }

  function financial(data) {
    const section=el("section","panel financial");
    add(section, add(el("div","section-title"), heading(2,"Financial performance"), label("₹ lakh","badge")), el("p","section-sub","Revenue and profit by financial year. Reported units converted to lakh for comparison."));
    const legend=el("div","legend");
    [["Reported",""],["Loss","loss"],["Unverified","unverified"],["No usable data","missing"]].forEach(([s,k])=> add(legend,add(el("span"),el("i","key "+k),label(s))));
    section.append(legend);
    const grid=el("div","chart-grid");
    for (const metric of ["revenue","profit"]) {
      const card=el("div","chart-card");
      add(card,add(el("div","chart-heading"),heading(3,metric==="revenue"?"Revenue":"Profit / loss"),label("INR lakh")),chart(data.points,metric));
      grid.append(card);
    }
    section.append(grid);
    section.append(el("p","chart-note","Unverified values are shown as isolated diamonds. The revenue line does not connect across them or across missing years. No hypothetical correction is plotted."));
    const details=el("details","details-inline");
    const table=el("table","data-table");
    const head=el("thead"), hr=el("tr");
    ["Financial year","Original revenue / profit","Revenue (lakh)","Profit (lakh)","Source / status"].forEach(s=> {const th=el("th","",s);th.scope="col";hr.append(th);});
    add(head,hr);table.append(head);
    const body=el("tbody");
    for (const p of data.points) {
      const r=p.record;
      const tr=el("tr",p.unverified?"flagged":"");
      const original = r ? sourceValue(r.raw.revenue)+" / "+sourceValue(r.raw.profit)+" "+sourceValue(r.raw.unit) : "—";
      [p.label,original,p.revenue===null?"—":A.number(p.revenue),p.profit===null?"—":A.number(p.profit),r ? r.id+(p.unverified?" · Unverified":revised(r)?" · Revised":""):"No usable accounts"].forEach(s=>tr.append(el("td","",s)));
      body.append(tr);
    }
    table.append(body);add(details,el("summary","","View exact financial figures and source units"),add(el("div","table-scroll"),table));section.append(details);
    return section;
  }
  function warnings(cleaned, data) {
    const panel=el("section","panel warning-panel");
    const title=add(el("div","warning-title"),label("!","warning-icon"),heading(2,"What needs attention"));
    add(panel,add(el("div","section-title"),title,badge(data.warnings.length+" flagged",data.warnings.length?"warning":"handled")));
    const list=el("ul","warning-list");
    // Lead with business-relevant warnings, then data availability.
    const order=["outlier","loan-order","id-date","account-conflict","id-conflict"];
    const sorted=[...data.warnings].sort((a,b)=>(order.indexOf(a.code)<0?99:order.indexOf(a.code))-(order.indexOf(b.code)<0?99:order.indexOf(b.code)));
    const show=sorted.slice(0,4);
    for (const i of show) {
      const item=el("li");
      let explanation=i.reason;
      if (i.code==="outlier") explanation="The reported values are unusually low compared with both adjacent years. They are unverified, not automatically corrected.";
      if (i.code==="id-date") explanation=i.reason+" The reported date is unchanged.";
      add(item,heading(3,i.title),el("p","",explanation),el("p","refs",i.records.map(r=>r.replace(/ \(row \d+\)$/,"")).join(" · ")));
      if (i.code==="outlier") {
        const p=data.points.find(p=>p.record && i.records.includes(p.record.ref) && p.unverified);
        if (p) {
          item.append(el("p","","Reported: "+A.lakh(p.revenue)+" revenue; "+A.lakh(p.profit)+" profit."));
          if (p.record.hypothesis) {const h=p.record.hypothesis;item.append(el("div","hypothesis","Possibility only — if the unit were crores: ₹"+A.number(h.revenue/100)+" crore revenue ("+A.lakh(h.revenue)+"); "+(h.profit===null?"profit unavailable":"₹"+A.number(h.profit/100)+" crore profit ("+A.lakh(h.profit)+")")+". Not applied."));}
        }
      }
      list.append(item);
    }
    const missing=cleaned.issues.filter(i=>i.code==="missing-accounts");
    if (missing.length) add(list,add(el("li"),heading(3,"Account records missing"),el("p","",missing.map(i=>i.title.replace("No available accounts for ","")).join(", ")+". The chart shows gaps, not zero values.")));
    if (cleaned.missingAnnual.length) add(list,add(el("li"),heading(3,"Annual returns unavailable"),el("p","",cleaned.missingAnnual.length+" financial years have no annual-return record in the supplied data. This does not establish non-compliance.")));
    if (!list.children.length) add(list,add(el("li"),el("p","","No major warnings from the implemented checks. This does not verify the filings.")));
    panel.append(list);
    if (data.fixes.length) add(panel,add(el("p","chart-note"),el("strong","","What we fixed: "),label(data.fixes.join("; ")+ ".")));
    const link=el("a","audit-link",sorted.length>show.length?"View remaining warnings and full audit":"View complete data audit");link.href="#audit";link.onclick=()=>{document.getElementById("audit").open=true;};panel.append(link);
    return panel;
  }
  function timeline(data, cleaned) {
    const section=el("section","panel timeline-section");add(section,heading(2,"Year by year"),el("p","section-sub","Accounts follow their stated financial year. Other filings without a stated year follow their filing date (April–March)."));
    const list=el("div","timeline");
    for (const p of data.timeline) {
      const r=p.record, flagged=p.unverified || !r;
      const row=el("article","year-row"+(flagged?" flagged":""));
      const body=el("div","year-body");
      add(body,el("span","year-mobile","FY "+p.label));
      if (!r) body.append(heading(3,p.accountRows.length?"Accounts unresolved":"No available accounts"));
      const ul=el("ul","event-list");
      const eventTextByRecord=new Map(p.events.map(event=>[event.r,event.text]));
      // Keep financial filings in their stated FY; sort all entries within that FY by filed date.
      for (const filing of p.datedRows) {
        const warn=cleaned.issues.some(i=>i.severity==="warning"&&i.verificationRecords.includes(filing.ref));
        const li=add(el("li"),el("span","event-date",A.date(filing.date)+" · "+filing.id+(warn?" · Needs verification":"")));
        if (filing===r) {
          const title=p.unverified?"Accounts reported — unverified":revised(r)?"Revised accounts filed":"Accounts filed";
          const fin=el("div","year-fin");
          add(fin,add(el("span"),label("Revenue "),el("strong","",A.lakh(p.revenue))),add(el("span"),label(p.profit!==null&&p.profit<0?"Loss ":"Profit "),el("strong",p.profit<0?"loss":"",A.lakh(p.profit===null?null:Math.abs(p.profit)))));
          add(li,heading(3,title),fin);
          if (p.unverified) li.append(el("p","year-note","Reported values retained; unit mismatch is a possibility only."));
        } else if (filing.form==="Accounts") {
          li.append(el("span","",r?"Earlier accounts filed · retained in audit.":"Accounts filed · unresolved; see audit."));
        } else li.append(el("span","",eventTextByRecord.get(filing)));
        ul.append(li);
      }
      if (p.datedRows.length) body.append(ul);
      else if (!r) body.append(el("p","section-sub","No usable filing records supplied for this year."));
      add(row,el("div","year-label","FY "+p.label),add(el("div","rail"),el("span","rail-dot")),body);list.append(row);
    }
    section.append(list);return section;
  }
  function audit(cleaned) {
    const details=el("details","panel audit"); details.id="audit";
    const summary=el("summary"); add(summary,add(el("span"),label("Full data audit","audit-summary-title"),label(cleaned.issues.length+" checks & findings · original values and handling","audit-summary-sub")));details.append(summary);
    const list=el("div","audit-list");
    const ordered=[...cleaned.issues].sort((a,b)=>Number(b.severity==="warning")-Number(a.severity==="warning"));
    for(const i of ordered){
      const item=el("article","audit-item");
      add(item,add(el("div","audit-item-head"),heading(3,i.title),badge(stateLabel[i.severity],i.severity)),el("p","refs",i.records.length?i.records.join(" · "):"No specific record ID"),el("p","",i.reason),add(el("p"),el("strong","","Handling: "),label(i.handling)));
      if(i.original!==""||i.result!==""){
        const values=el("div","audit-values");
        add(values,add(el("div","audit-value"),label("Original / reported"),el("pre","",i.original||"Not applicable")),add(el("div","audit-value"),label("Normalized / handling result"),el("pre","",i.result||"Original retained")));
        item.append(values);
      }
      list.append(item);
    }
    if(!cleaned.issues.length)list.append(el("p","section-sub","No issues identified by the implemented checks."));
    details.append(list);
    const raw=el("details","details-inline");add(raw,el("summary","","Original filing records ("+cleaned.raw.length+")"),el("pre","raw-json",JSON.stringify(cleaned.raw,null,2)));details.append(raw);
    return details;
  }

  function render(cleaned,data){
    const dashboard=document.getElementById("dashboard");dashboard.replaceChildren();
    const company=el("div","company-head"), left=el("div");
    add(left,heading(1,cleaned.company),add(el("div","company-meta"),label(cleaned.raw.length+" source filings"),label(cleaned.records.length+" unique filings"),data.incorporation?label("Incorporation filed "+A.date(data.incorporation.date)):null),cleaned.note?el("p","sample-note",cleaned.note):null);
    add(company,left,cleaned.years.length?label("FY "+C.fyLabel(cleaned.years[0])+" to "+C.fyLabel(cleaned.years.at(-1)),"period-chip"):null);
    dashboard.append(company);
    if(!cleaned.records.length){
      add(dashboard,add(el("section","empty-panel"),heading(2,cleaned.raw.length?"No usable filings":"No filings supplied"),el("p","","Upload or paste another company JSON to view its story.")),audit(cleaned));return;
    }
    const story=el("section","panel story");
    add(story,el("span","eyebrow","Company at a glance"),heading(2,"The story in a minute"),el("p","",data.story));
    const metrics=el("div","metric-row");
    for(const metric of ["revenue","profit"]){
      const p=data.latest, value=p?.[metric]??null;
      const caption=metric==="revenue"?"Latest reported revenue":value!==null&&value<0?"Latest reported loss":"Latest reported profit";
      const cls=metric==="profit"?(value<0?"loss":"profit"):"";
      // Use lakh/crore directly to avoid converting normalized values into potentially huge INR.
      const display=value===null?"Unavailable":Math.abs(value)>=100?"₹"+A.number(Math.abs(value)/100)+" Cr":"₹"+A.number(Math.abs(value))+" L";
      add(metrics,add(el("div","metric"+(p?.unverified?" warn":"")),el("small","",caption),el("strong",cls,display),el("small","",p?"FY "+p.label+(p.unverified?" · Unverified":""):"No usable accounts")));
    }
    story.append(metrics);
    add(dashboard,add(el("div","summary-grid"),story,warnings(cleaned,data)),financial(data),timeline(data,cleaned),audit(cleaned));
  }

  function empty(title, explanation) {
    document.getElementById("dashboard").replaceChildren(add(el("section","empty-panel"),heading(1,title),el("p","",explanation)));
  }
  root.UI={render,empty};
})(globalThis);
