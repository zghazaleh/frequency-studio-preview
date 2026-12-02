const apiOrigin = document.documentElement.dataset.apiOrigin || "";
const preview = document.documentElement.hasAttribute("data-preview");
const createNuanceConversation = preview ? null : (await import("./nuance-sdk.js")).createNuanceConversation;

import { programme, caseEntry, formats, saved, save } from "./programme.js";
import { openDesk } from "./studio-desk.js";

const $ = selector => document.querySelector(selector);
const shows = $("#shows");
const caseChoice = $("#case-choice");
const casePreferenceKey = "frequency.midnight.case-choice";
const hosts = $("#hosts");
const action = $("#action");
const mute = $("#mute");
const cue = $("#cue");
const status = $("#status");
const video = $("video");
const audio = $("audio");
let catalog;
let current = null;
let desk = null;
let deskShow = null;
let activeDesk = null;
let edition = programme();
let weeklySelected = false;
let editingCaseId = null;
const customCases = saved("case-library", []).map(caseEntry);
const formatChoice = $("#format");
const lastFormat = {};
let displayedFormat = null;

function extraCases() {
  return edition.episode ? [...customCases, edition.episode] : customCases;
}
function describeWeek() {
  $("#week-title").textContent = edition.title;
  $("#week-date").textContent = new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(edition.key+"T00:00:00Z"));
  $("#tune-week").textContent = weeklySelected ? "Selected ✓" : "Tune in ↗";
}
function refreshEdition() {
  if (!catalog || current) return;
  const next=programme();
  if (next.key===edition.key) return;
  if (edition.episode) Array.from(caseChoice.options).find(option=>option.value===edition.episode.id)?.remove();
  edition=next;weeklySelected=false;
  if (edition.episode) caseChoice.add(new Option(edition.title, edition.episode.id));
  describeWeek();updatePoster();
}
window.addEventListener("focus",refreshEdition);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshEdition();});
setInterval(refreshEdition,60000);

function refreshCallback() {
  const question = saved("callback", "");
  $("#return-box").hidden = selectedShowId() !== "open" || !question;
  $("#callback-preview").textContent = question;
  previewOpening();
}
function selectedShowId() {return shows.querySelector(":checked")?.value;}
function displayFormat(id) {
  $("#format-box").hidden = !formats[id];
  if (formats[id] && displayedFormat !== id) {
    $("#format-label").textContent = formats[id].label;
    formatChoice.replaceChildren(...Object.keys(formats[id].choices).map(text=>new Option(text,text)));
    if (lastFormat[id]) formatChoice.value = lastFormat[id];
  }
  $("#open-workbench").hidden=id==="midnight";
  $("#open-workbench").textContent=({pitch:"Open rehearsal notes",bside:"Open dedication sleeve",open:"Open call notebook",stoa:"Open practice journal"})[id]||"";
  if(desk)$("#workbench").hidden=deskShow!==id;
  displayedFormat=id;
  $("#author-link").hidden=id!=="midnight";
  refreshCallback();
}
const studioIntros = {
  midnight: ["Open a case", "Choose a mystery and the host who’ll investigate with you."],
  pitch: ["Set the brief", "Choose who you’re pitching to and who will coach you."],
  bside: ["Make a dedication", "Choose the angle for your interview and a host to guide it."],
  open: ["Take the line", "Choose a conversation format, or return to a saved question."],
  stoa: ["A Stoic conversation", "Choose a practice and a partner to examine it with."]
};
function openingQuestion() {
  const {showId, show, id} = selection();
  const callback = showId === "open" && $("#use-callback").checked && saved("callback", "");
  if (callback) return callback;
  if (weeklySelected && edition.show === showId) return edition.title;
  return show.hosts[id].questions[formatChoice.value];
}
function previewOpening() {
  const quote=$("#opening-quote");
  quote.hidden=selectedShowId()!=="open";
  if(!quote.hidden)quote.textContent="“"+openingQuestion()+"”";
}
formatChoice.addEventListener("change",()=>{
  lastFormat[displayedFormat]=formatChoice.value;
  previewOpening();
});
$("#use-callback").addEventListener("change",previewOpening);


const rotationKey = "frequency.midnight.next-case";
let nextCaseId;
try { nextCaseId = localStorage.getItem(rotationKey); } catch { /* Rotation still works in this tab. */ }

function selectedCase() {
  const cases = catalog.midnight.cases;
  return [...cases,...extraCases()].find(item => item.id === (caseChoice.value || nextCaseId)) || cases[0];
}

function advanceCase(played) {
  const cases = catalog.midnight.cases;
  nextCaseId = cases[(cases.indexOf(played) + 1) % cases.length].id;
  try { localStorage.setItem(rotationKey, nextCaseId); } catch { /* Keep the in-memory selection. */ }
}

window.addEventListener("storage", event => {
  if (event.key !== rotationKey && event.key !== null) return;
  nextCaseId = event.newValue;
  if (catalog && !current) updatePoster();
});

function buildOptions() {
  for (const item of [...catalog.midnight.cases,...extraCases()]) {
    caseChoice.add(new Option(item.title, item.id));
  }
  try {
    const saved = localStorage.getItem(casePreferenceKey);
    if ([...catalog.midnight.cases,...extraCases()].some(item => item.id === saved)) caseChoice.value = saved;
  } catch { /* The picker also works without browser storage. */ }

  for (const [id, show] of Object.entries(catalog)) {
    const label = document.createElement("label");
    label.className = "show-row";
    label.innerHTML = `<input type="radio" name="show" aria-label="${show.title}" value="${id}" ${id === "midnight" ? "checked" : ""}>
      <img class="thumb" src="./${show.image}" alt=""><span class="show-name">${show.title}</span>
      <span class="show-kind">${show.genre}</span><span class="selector" aria-hidden="true"></span>`;
    shows.append(label);
  }
  for (const name of ["Sam", "Mira"]) {
    const id = name.toLowerCase();
    const label = document.createElement("label");
    label.className = "host";
    label.innerHTML = `<input type="radio" name="persona" aria-label="${name}" value="${id}" ${id === "sam" ? "checked" : ""}>
      <img src="./${id}.jpg" alt=""><span>${name}<small>${id === "sam" ? "The analyst" : "The storyteller"}</small></span>`;
    hosts.append(label);
  }
}

function selection() {
  const showId = shows.querySelector(":checked").value;
  const input = hosts.querySelector(":checked");
  return {showId, show: catalog[showId], id: input.value, name: input.getAttribute("aria-label")};
}

function updatePoster() {
  const {show, showId, name} = selection();
  document.body.dataset.studio=showId;
  const [heading,intro]=studioIntros[showId];
  $("#setup h2").textContent=heading;
  $("#setup .lede").textContent=intro;
  displayFormat(showId);
  const next = selectedCase();
  const midnight = catalog.midnight;
  $("#case-picker").hidden = show !== midnight;
  $("#shows input[value=midnight]").closest("label").querySelector("img").src = "./" + next.image;
  $("#edit-case").hidden=!customCases.some(item=>item.id===next.id);
  const art = show === midnight ? next : show;
  $("#cover").src = "./" + art.image;
  $("#title").replaceChildren(art.lines[0]+" ", document.createElement("br"), art.lines[1]);
  $("#genre").textContent = show === midnight && next.authored ? (next.id === edition.episode?.id ? "Midnight Caller · Weekly edition" : "Midnight Caller · Your case") : show === midnight
    ? "Midnight Caller · Case " + (midnight.cases.indexOf(next) + 1) + " of " + midnight.cases.length
    : show.genre;
  $("#description").textContent = art.description;
  document.documentElement.style.setProperty("--accent", show.color);
  action.replaceChildren((preview ? "Preview opening with " : "Start with ") + name, Object.assign(document.createElement("span"), { textContent: "↗" }));
}
shows.addEventListener("change", () => {weeklySelected=false;describeWeek();updatePoster();});
hosts.addEventListener("change", updatePoster);
caseChoice.addEventListener("change", () => {
  weeklySelected=false;describeWeek();
  try { localStorage.setItem(casePreferenceKey, caseChoice.value); } catch { /* Keep the choice for this visit. */ }
  updatePoster();
});

$("#open-workbench").onclick=()=>{
  const {showId,show}=selection();
  if(!desk || deskShow!==showId){
    desk?.dispose();deskShow=showId;
    desk=openDesk({showId,episode:show,format:formatChoice.value,onCallback:refreshCallback});
    desk.end("You can edit and save here. Start a call for the host’s help.");
  }
  $("#workbench").hidden=false; $("#workbench").scrollIntoView({block:"start"});
};
$("#tune-week").addEventListener("click",()=>{
  if(current || !catalog)return;
  shows.querySelector(`input[value="${edition.show}"]`).checked=true;
  if(edition.episode)caseChoice.value=edition.episode.id;
  weeklySelected=true;describeWeek();updatePoster();action.focus();
});
function editCase(item) {
  const form=$("#author-form");
  editingCaseId=item?.id||null;
  form.reset();$("#author-msg").textContent="";
  form.querySelector("h2").textContent=item?"Edit your case":"Write a case";
  if(item) {
    const [one,two,three]=item.clues;
    for(const [field,value] of Object.entries({title:item.title,description:item.description,ending:item.ending,sound:item.sound,one,two,three})) {
      form.elements.namedItem(field).value=value;
    }
  }
  $("#author").showModal();
}
$("#write-case").onclick=()=>editCase(null);
$("#edit-case").onclick=()=>editCase(selectedCase());
$("#close-author").onclick=()=>$("#author").close();
$("#author-form").addEventListener("submit",event=>{
  event.preventDefault();
  const form=event.currentTarget;
  const values=Object.fromEntries([...new FormData(form)].map(([key,v])=>[key,v.trim()]));
  if(Object.values(values).some(v=>!v)){$("#author-msg").textContent="Fill in each field first.";return;}
  const entry=caseEntry({id:editingCaseId||"local-"+crypto.randomUUID(),title:values.title,description:values.description,
    clues:[values.one,values.two,values.three],ending:values.ending,sound:values.sound});
  const library=customCases.filter(item=>item.id!==entry.id);
  library.push(entry);
  try {save("case-library",library);}
  catch {$("#author-msg").textContent="Could not save this case in browser storage.";return;}
  customCases.splice(0,customCases.length,...library);
  const existingOption=Array.from(caseChoice.options).find(option=>option.value===entry.id);
  if(existingOption)existingOption.textContent=entry.title;
  else caseChoice.add(new Option(entry.title,entry.id));
  caseChoice.value=entry.id;caseChoice.dispatchEvent(new Event("change"));
  form.reset();$("#author-msg").textContent="";$("#author").close();action.focus();
});

function switchView(inCall) {
  $(".poster").classList.toggle("in-call",inCall);
  $("#weekly").hidden=inCall;
  $("#setup").hidden = $("#art").hidden = $("#cover").hidden = inCall;
  $("#live").hidden = $("#stage").hidden = !inCall;
}

function reset(call, message) {
  if (current !== call) return;
  current = null;
  activeDesk?.end();activeDesk=null;
  video.srcObject = audio.srcObject = null;
  switchView(false);
  action.disabled = false;
  status.textContent = message;
  updatePoster();
}

async function stop(call) {
  action.disabled = mute.disabled = cue.disabled = $("#ending").disabled = true;
  status.textContent = "Ending call…";
  try {
    await call.disconnect();
    reset(call, "Call ended. Pick another show or try a different host.");
  } catch {
    reset(call, "The connection closed. You can start another session.");
  }
}

async function start() {
  const {showId, show, id, name} = selection();
  const mystery = show.cases ? selectedCase() : null;
  const automatic = !caseChoice.value;
  const episode = mystery || show;
  const weekly = weeklySelected || (mystery && mystery.id===edition.episode?.id) ? edition : null;
  const format = formats[showId] ? formatChoice.value : "";
  const opening = mystery ? "Tell the assigned opening scene in your own style and invite one lead."
    : "Give the caller this opening prompt exactly once: " + openingQuestion();
  const context = [formats[showId]?.choices[format], mystery && weekly?.brief, opening].filter(Boolean);
  const brief=context.join(" ");
  let evidence;
  const settings={brief};
  if(mystery?.authored)settings.case=mystery;
  let presented = false;
  let callerSpoke = false;
  const headers = { "X-Show": showId };
  if (mystery) headers["X-Case"] = mystery.authored ? "authored" : mystery.id;
  const call = createNuanceConversation({
    maxSessionSeconds: apiOrigin ? 120 : undefined,
    mediaDevices: { cameraEnabled: false },
    token: async () => {
      const response = await fetch(apiOrigin + "/api/session/" + id, {
        method: "POST", headers: {...headers,"Content-Type":"application/json"}, body:JSON.stringify(settings)
      });
      if (!response.ok) throw new Error(await response.text());
      const result=await response.json();
      evidence=result.evidence;
      return result.token;
    }
  });
  current = call;
  switchView(true);
  video.poster = "./" + id + ".jpg";
  $("#stage-name").textContent = name;
  $("#air-status").textContent = "Connecting";
  $("#live .kicker").textContent = mystery ? show.title : "Your session";
  $("#ending").hidden = !mystery;
  $("#ending").disabled = true;
  $("#live-title").textContent = episode.title;
  $("#live-detail").textContent = episode.description;
  action.textContent = "End call";
  cue.textContent = show.cue;
  mute.textContent = "Mute mic";
  mute.disabled = cue.disabled = true;
  status.textContent = "Connecting… Allow microphone access if prompted.";

  call.onInterfaceEvent(event => {
    if (current !== call) return;
    if (event.type === "session.input_transcript.done" && event.transcript?.trim()) callerSpoke = true;
    activeDesk?.event(event);
  });
  call.onChange(event => {
    if (call !== current) return;
    switch (event.type) {
      case "speaking-changed":
        if (event.participant === "user" && event.isSpeaking) callerSpoke = true;
        break;
      case "tracks-changed":
        call.avatar.videoTrack?.attach(video);
        call.avatar.audioTrack?.attach(audio);
        break;
      case "state-changed":
        if (event.state === "queued") status.textContent = "Nuance is busy. Waiting for a slot…";
        break;
      case "avatar-preparing":
        status.textContent = name + " is joining…";
        break;
      case "avatar-presented":
        if (presented) break;
        presented = true;
        desk?.dispose();
        deskShow=showId;
        desk=openDesk({showId,episode,evidence,weekly,format,onCallback:refreshCallback,
          speak:async instructions=>{
            if(current!==call)throw Error("Call has ended.");
            if(instructions.length>1800){
              await call.sendInterfaceEvent({type:"session.thinking.append",content:instructions,while_speaking:"finish"});
              instructions="Respond to the full rehearsal comparison request the studio just provided.";
            }
            return call.sendInterfaceEvent({type:"response.create",response:{instructions}});
          }});
        activeDesk=desk;
        if (mystery) {
          if (automatic) advanceCase(mystery);
          $("#ending").disabled = false;
        }
        $("#air-status").textContent = "On air";
        status.textContent = "Connected · Your microphone is on.";
        mute.disabled = cue.disabled = false;
        if (!callerSpoke) call.sendInterfaceEvent({
          type: "response.create",
          response: {instructions: "Begin with this line: " + show.hosts[id].lead + " " + opening + " Then wait."}
        }).catch(() => { if (current === call) status.textContent = "Connected. Say hello to " + name + "."; });
        break;
      case "session-ended":
        reset(call, "Call ended (" + String(event.reason).replaceAll("_", " ") + ").");
        break;
    }
  });

  try {
    await call.connect();
  } catch (error) {
    if (current !== call) return;
    const serviceMessages = {
      credits_spent: "Today’s studio call credits have been used. Please come back after the daily reset.",
      concurrency_limit: "Both hosts share one line. Another caller is on air. Try again in a moment.",
      start_limit: "The studio has reached its hourly session limit. Please try again later."
    };
    const message = serviceMessages[error.code] || (/permission|denied|NotAllowed/i.test(error.name + " " + error.message)
      ? "Allow microphone access in your browser, then start the show again."
      : "Could not start the call. " + (error.message || "Please try again."));
    try { await call.disconnect(); } finally { reset(call, message); }
  }
}

function openSample() {
  const {show, id, name} = selection();
  const scene = show.cases ? selectedCase() : null;
  $("#preview-show").textContent = scene?.title || show.title;
  $("#preview-name").textContent = name;
  $("#preview-line").textContent = show.hosts[id].lead + " " + (scene ? scene.description : openingQuestion());
  $("#host-preview").showModal();
}
$("#sample-opening").addEventListener("click", openSample);
action.addEventListener("click", () => preview ? openSample() : current ? stop(current) : start());
cue.addEventListener("click", () => sendCue(cue, selection().show.cuePrompt));
$("#ending").addEventListener("click", () => sendCue($("#ending"), "The caller wants the solution now. Reveal the assigned case's ending and sign off in character."));

async function sendCue(button, instructions) {
  const call = current;
  if (!call) return;
  button.disabled = true;
  try {
    if(button===cue && activeDesk?.getClue) await activeDesk.getClue();
    else if(button===$("#ending") && activeDesk?.getEnding) await activeDesk.getEnding();
    else await call.sendInterfaceEvent({type: "response.create", response: {instructions}});
    if (current === call) status.textContent = "Cue sent to your host.";
  } catch {
    if (current === call) status.textContent = "That cue didn’t go through. Try again.";
  } finally {
    if (current === call) button.disabled = false;
  }
}

mute.addEventListener("click", async () => {
  const call = current;
  if (!call) return;
  mute.disabled = true;
  try {
    if (call.user.isMuted) await call.user.unmuteAudio();
    else await call.user.muteAudio();
    if (call !== current) return;
    mute.textContent = call.user.isMuted ? "Unmute mic" : "Mute mic";
    status.textContent = call.user.isMuted ? "Your microphone is muted." : "Your microphone is on.";
  } catch {
    if (current === call) status.textContent = "Could not change the microphone. Please try again.";
  } finally {
    if (current === call) mute.disabled = false;
  }
});
window.addEventListener("pagehide", () => { current?.disconnect().catch(() => {}); });

try {
  const response = await fetch("./shows.json");
  if (!response.ok) throw new Error();
  catalog = await response.json();
  $("#sample-opening").hidden = !apiOrigin;
  if (apiOrigin) status.textContent = "Microphone on call · Camera off · Up to 2 minutes";
  if (preview) status.textContent = "Studio preview · Live calls run in the Mac app.";
  buildOptions();
  describeWeek();
  updatePoster();
  action.disabled = false;
} catch {
  status.textContent = "The shows could not load. Refresh to try again.";
}
