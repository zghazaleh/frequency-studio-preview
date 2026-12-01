import { saved, save } from "./programme.js";

const root = document.querySelector("#workbench");
const field = (label, id, limit=600) => `<label>${label}<textarea id="${id}" maxlength="${limit}"></textarea></label>`;
const card = (title, body) => `<article class="bench-card"><h3>${title}</h3>${body}</article>`;
function download(blob, filename) {
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function dedicationCanvas(song, name, message) {
  const c=document.createElement("canvas");
  c.width=1000; c.height=1320;
  const ctx=c.getContext("2d");
  const draw=(text,x,y,font,color)=>{ctx.fillStyle=color;ctx.font=font;ctx.fillText(text,x,y);};
  ctx.fillStyle="#f3ead4";ctx.fillRect(0,0,1000,1320);
  ctx.fillStyle="#503b43";ctx.fillRect(0,0,1000,315);
  for(let r=282;r>50;r-=8){ctx.beginPath();ctx.arc(870,48,r,0,Math.PI*2);ctx.strokeStyle="#96717c";ctx.stroke();}
  draw("FREQUENCY  /  THE B-SIDE",65,95,"bold 28px monospace","#f3ead4");
  draw("Dedication",60,247,"400 115px Hedvig, Georgia, serif","#f7f4e8");
  let y=385;
  function wrap(text,font,lineHeight,color){
    ctx.font=font;ctx.fillStyle=color;
    let line="";
    for(const ch of Array.from(text)){
      if(ch==="\n" || ctx.measureText(line+ch).width>860){
        const cut=line.lastIndexOf(" ");
        if(ch!=="\n" && cut>0){ctx.fillText(line.slice(0,cut),65,y);line=line.slice(cut+1);}
        else{ctx.fillText(line,65,y);line="";}
        y+=lineHeight;
      }
      if(ch!=="\n")line+=ch;
    }
    ctx.fillText(line,65,y);y+=lineHeight+18;
  }
  wrap(song.replace(/\s+/g," ").trim()||"A song to remember","bold 45px DM, sans-serif",56,"#382d30");
  if(name.trim())wrap("For "+name.replace(/\s+/g," ").trim(),"bold 27px DM, sans-serif",38,"#69544f");
  wrap(message.replace(/\s+/g," ").trim(),"34px DM, sans-serif",46,"#382d30");
  return c;
}
async function dedicationPNG(song,name,message) {
  const c=dedicationCanvas(song,name,message);
  const blob=await new Promise(resolve=>c.toBlob(resolve,"image/png"));
  if(!blob)throw Error("Card export failed.");
  download(blob,"frequency-dedication.png");
}

export function openDesk({showId,episode,evidence,weekly,format,speak,onCallback}) {
  const titles={midnight:"Case file",pitch:"Rehearsal notes",bside:"Dedication sleeve",open:"Call notebook",stoa:"Practice journal"};
  const find=id=>root.querySelector("#"+id);
  root.dataset.studio=showId;
  root.hidden=false;
  root.innerHTML='<small class="eyebrow"></small><h2></h2><div class="bench-grid"></div><p class="feedback" role="status"></p>';
  root.querySelector(".eyebrow").textContent=weekly?"Weekly broadcast · "+weekly.key:episode.title;
  root.querySelector("h2").textContent=titles[showId];
  const grid=root.querySelector(".bench-grid");
  const feedback=text=>root.querySelector(".feedback").textContent=text;
  const controller=new AbortController();
  const listeners={signal:controller.signal};
  let live=true,output="",capture=null,skipPartial=false;
  let handleInput=()=>{},handleWords=()=>{};
  function click(id,fn,needsCall=false){
    const button=find(id);
    if(needsCall)button.dataset.live="1";
    button.addEventListener("click",async()=>{
      if(button.disabled || (!live && needsCall))return;
      button.disabled=true;
      try {await fn();}
      catch {if(!controller.signal.aborted)feedback("Couldn’t complete that action. Please try again.");}
      finally{if(!controller.signal.aborted)button.disabled=(needsCall&&!live)||button.dataset.locked==="1";}
    },listeners);
  }
  function lock(id){find(id).dataset.locked="1";find(id).disabled=true;}
  async function requestCopy(prompt,apply){
    if(capture){feedback("Wait for the host to finish the current request.");return false;}
    skipPartial=Boolean(output);
    capture=apply;
    try {await speak(prompt);return true;}catch(e){capture=null;throw e;}
  }
  let getClue=null, getEnding=null;
  if(showId==="midnight" && evidence){
    grid.innerHTML=card("Evidence board",'<p id="count"></p><ol id="exhibits"></ol><p id="sound-label"></p><audio id="sample" controls preload="none"></audio>')+
      card("Witness line",'<p>Choose one witness to interview on this call. Your host plays the part.</p><div id="witnesses"></div>')+
      card("Commit your theory",field("What happened, and why?","theory",550)+'<button id="commit" class="primary">Submit theory</button><p id="verdict"></p>')+
      card("Case result",'<p id="score">Hear the ending when you’re ready to close the case.</p><button id="copy-score" hidden>Copy spoiler-free result</button><p id="history"></p>');
    const seen=new Set();
    let closed=false, committed=false,receivingWitness=false;
    function pin(i){
      if(seen.has(i)||closed)return;
      seen.add(i);
      const li=document.createElement("li"),label=document.createElement("strong");
      label.textContent=evidence.exhibits[i].label;
      const item=evidence.exhibits[i];
      const exhibit=document.createElement("details"), summary=document.createElement("summary");
      summary.append(label);exhibit.append(summary);
      if(item.artifact){
        const sheet=document.createElement("dl");
        sheet.className="artifact";
        for(const [name,value] of item.artifact){
          const key=document.createElement("dt"),val=document.createElement("dd");
          key.textContent=name;val.textContent=value;sheet.append(key,val);
        }
        exhibit.append(sheet);
      }
      const note=document.createElement("p");note.textContent=item.text;exhibit.append(note);
      li.append(exhibit);find("exhibits").append(li);
      find("count").textContent=seen.size+" of "+evidence.exhibits.length+" exhibits pinned";
    }
    find("count").textContent="Investigate by voice or ask for a clue to pin the first exhibit.";
    find("sample").src="./"+evidence.sound+"-clue.wav";
    find("sound-label").textContent=evidence.recording+" · replay the audio";
    const norm=s=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    handleWords=words=>{
      const said=norm(words);
      evidence.exhibits.forEach((e,i)=>{if(e.terms.some(term=>said.includes(norm(term))))pin(i);});
      if(/\bcase closed\b/.test(said))closeCase();
    };
    getClue=async()=>{
      if(closed){feedback("This case is closed.");return;}
      const i=evidence.exhibits.findIndex((_,n)=>!seen.has(n));
      if(i<0){feedback("All exhibits are on the board. Submit your theory or hear the ending.");return;}
      const exhibit=evidence.exhibits[i];
      await speak("Reveal only this exhibit to the caller: "+exhibit.label+". "+exhibit.text);
      if(!controller.signal.aborted)pin(i);
    };
    for(const [i,name] of evidence.witnesses.entries()){
      const b=document.createElement("button");b.id="witness-"+i;b.textContent=name;find("witnesses").append(b);
      click(b.id,async()=>{
        if(receivingWitness||closed)return;
        receivingWitness=true;
        try {await speak("Introduce a brief roleplayed interview with the "+name+". Speak as this witness in first person for the caller's questions. Use only known case facts, avoid disclosing the ending, and return to hosting when dismissed.");}
        catch(e){receivingWitness=false;throw e;}
        if(controller.signal.aborted)return;
        for(const btn of find("witnesses").querySelectorAll("button"))lock(btn.id);
        feedback(name+" joined the conversation.");
      },true);
    }
    const historyKey="weekly-results."+weekly?.key;
    function showHistory(){
      if(!weekly)return;
      const scores=saved(historyKey,[]);
      find("history").textContent=scores.length?"This browser’s weekly attempts · "+scores.map(x=>x+"/3").join(" · "):"";
    }
    showHistory();
    function closeCase(){
      if(closed)return;
      closed=true; lock("commit");find("theory").readOnly=true;
      for(const btn of find("witnesses").querySelectorAll("button"))lock(btn.id);
      find("score").textContent=(weekly?"Frequency weekly · "+weekly.key+" · ":"")+episode.title+" · "+seen.size+"/3 clues · "+(committed?"theory submitted":"ending requested");
      find("copy-score").hidden=false;
      if(weekly){save(historyKey,[...saved(historyKey,[]),seen.size].slice(-15));showHistory();}
    }
    click("copy-score",async()=>{
      const result=find("score").textContent;
      try{await navigator.clipboard.writeText(result);feedback("Result copied.");}
      catch{download(new Blob([result],{type:"text/plain"}),"frequency-result.txt");}
    });
    getEnding=async()=>{
      if(closed){feedback("The case result is on your board.");return;}
      await speak("Reveal the assigned ending now, explain the most telling clue and give the sign-off.");
      if(!controller.signal.aborted)closeCase();
    };
    click("commit",async()=>{
      const theory=find("theory").value.trim();
      if(!theory){find("theory").focus();feedback("Write your theory before submitting it.");return;}
      const accepted=await requestCopy("The caller commits this theory: "+JSON.stringify(theory)+". Compare it to the established solution using two specific exhibits. Explain what fits or is missing, then reveal the ending.",
        words=>{find("verdict").textContent=words;});
      if(accepted && !controller.signal.aborted && !closed){
        committed=true;closeCase();
      }
    },true);
  }
  if(showId==="pitch"){
    grid.innerHTML=card("Two takes",'<p id="audience"></p><div class="two-takes">'+field("First take","first",1600)+field("Second take","second",1600)+'</div><p id="metrics"></p><button id="retake">Record second take</button><button id="compare">Compare takes</button><button id="save-takes">Save rehearsal</button>')+
      card("Coach’s notes",'<p id="coach">Compare your takes to hear what changed. You can also edit either transcript.</p>');
    find("audience").textContent="Audience · "+format+" · Your next spoken turn fills the first take.";
    const previous=saved("rehearsal",{});
    find("first").value=previous.first||"";find("second").value=previous.second||"";
    click("save-takes",()=>{save("rehearsal",{first:find("first").value,second:find("second").value});feedback("Both takes saved in this browser.");});
    let target="first";const turns=new Map();
    function metrics(){
      const words=id=>find(id).value.trim().split(/\s+/).filter(Boolean).length;
      find("metrics").textContent=words("first")+" words in take one · "+words("second")+" in take two";
    }
    handleInput=e=>{
      const id=turns.get(e.replaces_event_id)||target;
      if(!id)return;
      find(id).value=e.transcript.slice(0,1600);
      turns.set(e.event_id,id);target=null;metrics();
    };
    for(const id of ["first","second"])find(id).addEventListener("input",metrics,listeners);
    click("retake",async()=>{
      if(!find("first").value.trim()){feedback("Speak or enter your first take first.");return;}
      await speak("Invite the guest to give a revised pitch now. Listen for the opening claim and a concrete benefit.");
      target="second";feedback("Ready for your second take.");
    },true);
    click("compare",async()=>{
      const a=find("first").value.trim(),b=find("second").value.trim();
      if(!a||!b){feedback("Add both takes to compare them.");return;}
      await requestCopy("Compare these two pitches for "+format+". Quote each opening, name one improvement and one specific next edit. Take one: "+JSON.stringify(a)+". Take two: "+JSON.stringify(b),words=>find("coach").textContent=words);
    },true);
    metrics();
  }
  if(showId==="bside"){
    grid.innerHTML=card("Sleeve notes",'<p id="angle"></p><label>Song or artist<input id="song" maxlength="100"></label><label>Dedicate it to<input id="recipient" maxlength="80"></label>'+field("Your dedication","dedication",350)+'<button id="draft">Draft from our conversation</button>')+
      card("Sleeve preview",'<div id="sleeve-preview" aria-label="Dedication card preview"></div><button class="primary" id="export">Download card · PNG</button><button id="keep">Save draft</button>');
    find("angle").textContent="Interview angle · "+format;
    const draft=saved("dedication",{});
    for(const id of ["song","recipient","dedication"])find(id).value=draft[id]||"";
    const values=()=>Object.fromEntries(["song","recipient","dedication"].map(id=>[id,find(id).value.trim()]));
    function preview(){
      const v=values();find("sleeve-preview").replaceChildren(dedicationCanvas(v.song,v.recipient,v.dedication));
    }
    for(const id of ["song","recipient","dedication"])find(id).addEventListener("input",preview,listeners);
    preview();
    click("draft",()=>requestCopy("Based on this guest's music memory, speak only a short original one-sentence dedication of under 35 words, directly to the recipient. Use one detail the guest gave. Avoid quoting lyrics. Song: "+find("song").value+"; recipient: "+find("recipient").value,words=>{find("dedication").value=words.slice(0,350);preview();feedback("Dedication ready to edit.");}),true);
    click("keep",()=>{save("dedication",values());feedback("Draft saved in this browser.");});
    click("export",async()=>{
      const v=values();if(!v.dedication){feedback("Add a dedication first.");return;}
      await dedicationPNG(v.song,v.recipient,v.dedication);feedback("Dedication card downloaded.");
    });
  }
  if(showId==="stoa"){
    grid.innerHTML=card("The impression",field("What happened, and what did I take it to mean?","impression"))+
      card("My response",field("What will I choose to do?","practice-action")+'<button id="save-practice" class="primary">Save reflection</button>');
    const reflection=saved("stoic-reflection",{});
    find("impression").value=reflection.impression||"";
    find("practice-action").value=reflection.action||"";
    click("save-practice",()=>{
      save("stoic-reflection",{impression:find("impression").value.trim(),action:find("practice-action").value.trim()});
      feedback("Reflection saved in this browser.");
    });
  }
  if(showId==="open"){
    grid.innerHTML=card("Leave a callback",field("A question for your next visit","question",300)+'<button id="suggest">Ask for a follow-up question</button><button id="save-question" class="primary">Save callback</button>')+
      card("One thing to take away",field("Idea or next step","takeaway",400)+'<button id="summarize">Draft a takeaway</button><button id="save-note">Save note</button>');
    find("question").value=saved("callback","");find("takeaway").value=saved("open-note","");
    click("suggest",()=>requestCopy("Give only one short, specific question the caller could return to in a future session, drawn from today's conversation.",words=>find("question").value=words.slice(0,300)),true);
    click("save-question",()=>{const q=find("question").value.trim();save("callback",q);onCallback();feedback(q?"Callback saved for your next Open Line.":"Callback cleared.");});
    click("summarize",()=>requestCopy("In one sentence give the caller a concrete takeaway from what they actually said today. Use first person as a note for the caller.",words=>find("takeaway").value=words.slice(0,400)),true);
    click("save-note",()=>{save("open-note",find("takeaway").value.trim());feedback("Note saved in this browser.");});
  }
  return {
    getClue,getEnding,
    event(e){
      if(!live)return;
      if(e.type==="error"){
        capture=null;skipPartial=false;
        feedback("The host could not complete that request. You can try again or edit your notes.");
      }
      if(e.type==="session.input_transcript.done" && typeof e.transcript==="string")handleInput(e);
      if(e.type==="session.output_transcript.delta"){output+=e.delta||"";handleWords(output);}
      if(e.type==="session.output_audio.done"){
        if(!skipPartial && capture && e.reason==="completed" && output.trim()){capture(output.trim());capture=null;}
        skipPartial=false;output="";
      }
    },
    end(message="Session finished. Your workspace is available until the next call."){
      live=false;capture=null;
      for(const b of root.querySelectorAll("[data-live]"))b.disabled=true;
      root.querySelector("audio")?.pause();
      feedback(message);
    },
    dispose(){controller.abort();root.hidden=true;root.replaceChildren();}
  };
}
