// The Monday edition is calculated from calendar dates, so DST never shifts a show.
export function programme(date = new Date()) {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const week = Math.floor((day - Date.UTC(2026, 10, 30)) / 604800000);
  const index = (n, length) => ((n % length) + length) % length;
  const round = Math.floor(week / 4);
  const key = new Date(Date.UTC(2026, 10, 30) + week * 604800000).toISOString().slice(0, 10);
  const show = ["midnight", "pitch", "bside", "open"][index(week, 4)];
  const mysteries = [
    ["The Double Sign-Off","The clock strikes twelve and two stations play the same farewell, one breath apart.",
      "The second signal has the exact same chair squeak.","Only the hillside receiver hears the delay.","An old relay log marks the hillside link as still on.",
      "A forgotten hillside relay is rebroadcasting the first station on its old frequency. The engineer closes the relay feed and midnight has just one goodbye.", "tape"],
    ["The Borrowed Bell","A bell rings inside the studio whenever the town clock falls silent.",
      "The ringing stops when the headphones are unplugged.","There is a microphone cable labelled SQUARE.","A rehearsal schedule lists a bell solo under the clock tower.",
      "A forgotten outside microphone is relaying a street musician rehearsing during the clock's maintenance break. The host gives the musician a live introduction.", "bell"],
    ["The Empty Booth","A teaspoon chimes from an empty interview booth at exactly nine.",
      "The sound is much clearer on the intercom than through the door.","The cable patch says BREAK ROOM.","The baker next door takes tea when the nine o'clock oven timer rings.",
      "During renovations the break-room intercom was patched into the booth. The baker offers the caller the first bun of the day.", "cup"]
  ];
  const themes = {
    pitch: ["Pitch a service that gives neighbors an hour back.","Pitch a product that works during a power cut.","Pitch a tiny luxury for people waiting in line.","Pitch a better first day at a new job."],
    bside: ["Which track reminds you of a kitchen?","Pick a song that outlasted a friendship.","What song belongs to a particular train ride?","Which record did someone hand you at exactly the right moment?"],
    open: ["What would you put in a museum of everyday life?","Which small risk did you take this year?","What would you teach someone in ten minutes?","Which local tradition would you keep alive?"]
  };
  if (show !== "midnight") {
    const title = themes[show][index(round, themes[show].length)];
    return {key, show, title, brief: "This week's broadcast opens with this prompt: " + title};
  }
  const [title, description, a, b, c, ending, sound] = mysteries[index(round, mysteries.length)];
  const episode = caseEntry({id:"weekly-"+key, title, description, clues:[a,b,c], ending, sound});
  return {key, show, title, episode, brief:"This is the weekly mystery. Invite a theory and count the exhibits the guest needed."};
}

export function caseEntry(data) {
  const words = data.title.split(/\s+/);
  const split = Math.ceil(words.length / 2);
  return {...data, authored:true, image:({bell:"ferry.jpg",cup:"hotel.jpg",tape:"tape.jpg"})[data.sound] || "tape.jpg",
    lines:[words.slice(0,split).join(" "), words.slice(split).join(" ")]};
}

export function saved(key, fallback) {
  try { return JSON.parse(localStorage.getItem("frequency."+key)) ?? fallback; }
  catch { return fallback; }
}
export function save(key, value) {
  localStorage.setItem("frequency."+key, JSON.stringify(value));
}

export const formats = {
  stoa: {
    label:"Practice",
    choices:{
      "A troubling moment":"Examine one event and the meaning the caller gave it.",
      "A difficult choice":"Consider the competing duties in one decision, then test a possible action.",
      "Evening review":"Review one choice from today, including what went well and what to practice tomorrow."
    }
  },
  pitch: {
    label:"Pitch audience",
    choices:{
      "First customer":"Play a potential first customer. Ask what changes in your day and if it is worth switching.",
      "Skeptical investor":"Play a skeptical early investor. Ask for evidence of demand and what makes this repeatable.",
      "Team lead":"Play a team lead with one week to spare. Ask for scope, ownership, and a small test."
    }
  },
  bside:{
    label:"Interview angle",
    choices:{
      "A place and a song":"Reconstruct one place the guest remembers when the song plays.",
      "Someone who mattered":"Ask who introduced the song and what the guest wishes they could say to them.",
      "A turning point":"Explore the moment the song's meaning changed. End with a dedication."
    }
  },
  open:{
    label:"Conversation format",
    choices:{
      "Open conversation":"Let the caller set the topic.",
      "Decision desk":"Help the caller name a decision, compare two options, and choose one small experiment.",
      "Story exchange":"Ask for one vivid scene, then help the caller find a memorable closing sentence."
    }
  }
};
