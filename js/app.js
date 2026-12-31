/* Input controller: file/paste/sample all follow the same pipeline. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const file = $("file-input"), paste = $("paste-input");
  let displayed = false, request = 0;
  function status(message, ok=false) {
    const node=$("status");
    node.textContent=message;
    node.classList.toggle("ok",ok);
    node.hidden=!message;
  }
  function fail(error) {
    status((error?.message || "Could not process input.")+(displayed?" Previous data is still displayed.":""));
    if(!displayed) UI.empty("No company data loaded","Upload or paste a valid JSON object, or reset to the sample.");
  }
  function load(text, source) {
    try {
      const original=DataCleaner.parseInput(text);
      const cleaned=DataCleaner.clean(original);
      const result=Analysis.analyse(cleaned);
      UI.render(cleaned,result);
      $("source").textContent=source;
      displayed=true;
      status("");
      return true;
    } catch(error) { fail(error); return false; }
  }
  function setPaste(open) {
    $("paste-panel").hidden=!open;
    $("paste-toggle").setAttribute("aria-expanded",String(open));
    if(open) paste.focus();
  }
  async function sample() {
    const token=++request;
    setPaste(false);paste.value="";file.value="";
    try{
      const response=await fetch("./data/filings.json",{cache:"no-store"});
      if(!response.ok)throw Error("Could not load the bundled sample.");
      const text=await response.text();
      if(token===request)load(text,"Sample · filings.json");
    }catch(_){if(token===request)fail(Error("Could not load the bundled sample. Serve the folder over HTTP (or upload data/filings.json manually)."));}
  }
  $("upload").addEventListener("click",()=>file.click());
  file.addEventListener("change",async()=>{
    const selected=file.files[0];file.value="";
    if(!selected)return;
    const token=++request;
    if(selected.size>DataCleaner.MAX_BYTES){fail(Error("Input exceeds 512 KiB. Choose a smaller JSON file."));return;}
    try{
      const text=await selected.text();
      if(token===request && load(text,"Uploaded · "+selected.name))setPaste(false);
    }catch(_){if(token===request)fail(Error("Could not read the selected file."));}
  });
  $("paste-toggle").addEventListener("click",()=>setPaste($("paste-panel").hidden));
  $("cancel-paste").addEventListener("click",()=>{setPaste(false);$("paste-toggle").focus();});
  $("analyse").addEventListener("click",()=>{++request;if(load(paste.value,"Pasted JSON")){setPaste(false);$("paste-toggle").focus();}});
  $("reset").addEventListener("click",sample);
  sample();
})();
