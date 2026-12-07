export interface DialogueChoice {
  label: string;
  nextId?: string;
  action?: string;
}

export interface DialogueLine {
  speaker: string;
  portrait: string;
  text: string;
  choices?: DialogueChoice[];
}

export interface DialogueSequence {
  id: string;
  lines: DialogueLine[];
  onComplete?: string;
}

export const NPC_PORTRAITS: Record<string, { emoji: string; color: string; name: string; role: string; description: string; village: string }> = {
  // Haven Village
  friend: { emoji: '>', color: 'hsl(180, 30%, 50%)', name: 'Kai', role: "Father's First Mate", description: 'Crewed for your father twenty years. Never once went east with him.', village: 'haven' },
  mechanic: { emoji: '#', color: 'hsl(40, 50%, 50%)', name: 'Old Mara', role: 'Shipwright', description: 'Built your boat with your father. Patched it after every east run.', village: 'haven' },
  harbormaster: { emoji: '@', color: 'hsl(0, 35%, 45%)', name: 'Harbormaster', role: 'Keeper of the Dock', description: "Keeps the ledgers, the dock, and your father's sealed papers.", village: 'haven' },
  // Salt Cove
  fisher: { emoji: '~', color: 'hsl(200, 30%, 45%)', name: 'Old Ren', role: 'Fisher', description: 'Fishes nothing lately. Only bones.', village: 'salt_cove' },
  saltwidow: { emoji: '+', color: 'hsl(280, 15%, 45%)', name: 'Maren', role: 'The Widow', description: 'Waits at the end of the dock with a lantern, every night for twenty years.', village: 'salt_cove' },
  // Grey Harbor
  trader: { emoji: '$', color: 'hsl(100, 25%, 40%)', name: 'Naveen', role: 'Trader', description: 'Sold your father more lamp oil than the whole coast burns.', village: 'grey_harbor' },
  dockhand: { emoji: '|', color: 'hsl(30, 20%, 45%)', name: 'Bram', role: 'Dockhand', description: 'Hears everything. Says little.', village: 'grey_harbor' },
  // Mistford
  bellkeeper: { emoji: '&', color: 'hsl(220, 25%, 50%)', name: 'Bellkeeper', role: 'Keeper of Bells', description: 'Rings the fog bell. Or something rings it.', village: 'mistford' },
  child: { emoji: '.', color: 'hsl(45, 30%, 60%)', name: 'Nia', role: 'Child', description: 'Draws what the fog shows her. Usually before it happens.', village: 'mistford' },
  // Ashenreach
  stranger: { emoji: '?', color: 'hsl(0, 40%, 40%)', name: 'The Stranger', role: 'Keeper of the Light', description: 'A scarred man who tends a dying lamp at the edge of the world.', village: 'ashenreach' },
  // Generic archetypes for founded outposts (see outposts.ts) — no single
  // named village, since the same archetype id can end up staffing many
  // different outposts. Their dialogue leans on the {village} placeholder
  // instead of being hand-written per place.
  outpost_keeper: { emoji: '=', color: 'hsl(160, 25%, 45%)', name: 'The Keeper', role: 'Outpost Keeper', description: 'Watches over this new stretch of coast.', village: 'outpost' },
  outpost_trader: { emoji: '$', color: 'hsl(90, 25%, 42%)', name: 'A Trader', role: 'Trader', description: 'Set up shop the moment the ink dried on the charter.', village: 'outpost' },
  outpost_lookout: { emoji: '^', color: 'hsl(200, 25%, 48%)', name: 'The Lookout', role: 'Lookout', description: "Keeps watch from the highest point around.", village: 'outpost' },
};

export const DIALOGUES: Record<string, DialogueSequence> = {
  // ================= ACT 1 — first meetings =================
  intro: {
    id: 'intro',
    lines: [
      { speaker: 'narrator', portrait: '~', text: "Haven. Fog on the water, a lantern on every post. The dock smells of tar and old rope." },
      { speaker: 'friend', portrait: '>', text: "{name}. You came. I wasn't sure you would, after the funeral." },
      { speaker: 'friend', portrait: '>', text: "Kai. I crewed for your father twenty years. You won't remember me — you were knee-high and mostly asleep." },
      { speaker: 'friend', portrait: '>', text: "His routes are falling apart without him. Traders lost in the fog. Lanterns going dark. And the dark sails getting bolder." },
      { speaker: 'friend', portrait: '>', text: "Ask me anything. I've got nowhere to be.",
        choices: [
          { label: "Tell me about my father.", nextId: 'intro_father' },
          { label: "What are the dark sails?", nextId: 'intro_sails' },
          { label: "How do I get started?", nextId: 'intro_board' },
          { label: "I'm ready. Let's go." },
        ],
       },
    ],
  },
  intro_father: {
    id: 'intro_father',
    lines: [
      { speaker: 'friend', portrait: '>', text: "Edran was the most careful captain on this coast. Never late, never lost, never said where he went on the long runs." },
      { speaker: 'friend', portrait: '>', text: "Once a month he'd fill the hold with lamp oil and sail east alone. Back in three days, salt to the eyebrows, and he'd sleep for one." },
      { speaker: 'friend', portrait: '>', text: "Then this winter the Mistford bell rang thirteen times in one night. He sailed straight out into the dark." },
      { speaker: 'friend', portrait: '>', text: "The tide brought his boat home two days later. Sails trimmed, lantern still lit. Nobody aboard.",
        choices: [
          { label: "What are the dark sails?", nextId: 'intro_sails' },
          { label: "How do I get started?", nextId: 'intro_board' },
          { label: "I'm ready. Let's go." },
        ],
       },
    ],
  },
  intro_sails: {
    id: 'intro_sails',
    lines: [
      { speaker: 'friend', portrait: '>', text: "Black canvas, nobody at the helm. We call them wake-ships. They follow a moving boat's wake like gulls follow a trawler." },
      { speaker: 'friend', portrait: '>', text: "They'll ram you if they can catch you — take three hits and you're swimming home. But none of them will come near lantern light. Every port is safe." },
      { speaker: 'friend', portrait: '>', text: "Your bow cannon sinks one in two shots. Catch a gust-in-a-jar and you can ram them under." },
      { speaker: 'friend', portrait: '>', text: "Your father knew what they were. He took it with him.",
        choices: [
          { label: "Tell me about my father.", nextId: 'intro_father' },
          { label: "How do I get started?", nextId: 'intro_board' },
          { label: "I'm ready. Let's go." },
        ],
       },
    ],
  },
  intro_board: {
    id: 'intro_board',
    lines: [
      { speaker: 'friend', portrait: '>', text: "The posting board's by the dock — walk up and press E. Every job you take puts a heading on your compass." },
      { speaker: 'friend', portrait: '>', text: "Then walk to the end of the pier to set sail. Dock at any port by pressing E when its name shows up." },
      { speaker: 'friend', portrait: '>', text: "Scoop up salvage on the way. Old Mara turns coin into a faster, tougher boat. And if the sea gets rough, come home — that's what the lanterns are for.",
        choices: [
          { label: "Tell me about my father.", nextId: 'intro_father' },
          { label: "What are the dark sails?", nextId: 'intro_sails' },
          { label: "I'm ready. Let's go." },
        ],
       },
    ],
  },
  mechanic_first: {
    id: 'mechanic_first',
    lines: [
      { speaker: 'mechanic', portrait: '#', text: "So you're Edran's. Same scowl. That {outfit} coat won't keep the spray off, mind." },
      { speaker: 'mechanic', portrait: '#', text: "I built that boat with your father. Keel's sound. The sails are older than you are." },
      { speaker: 'mechanic', portrait: '#', text: "Bring me coin from salvage and I'll make her faster, prettier, tougher. Shop's at my bench." },
      { speaker: 'mechanic', portrait: '#', text: "...And bring her back in one piece. I've patched enough of this family's boats." },
    ],
  },
  harbormaster_first: {
    id: 'harbormaster_first',
    lines: [
      { speaker: 'harbormaster', portrait: '@', text: "You'll be Edran's. I keep the dock, the ledgers and, it turns out, your father's secrets." },
      { speaker: 'harbormaster', portrait: '@', text: "He left papers with me. Sealed, with instructions written on the outside." },
      { speaker: 'father', portrait: '✎', text: "\"Give these to my child only after they have sailed every one of my routes. Not one day before.\"" },
      { speaker: 'harbormaster', portrait: '@', text: "So: Salt Cove, Grey Harbor, Mistford, and home again. Then we'll talk." },
      { speaker: 'harbormaster', portrait: '@', text: "Whatever else the board says — don't sail east. Not yet." },
    ],
  },
  fisher_first: {
    id: 'fisher_first',
    lines: [
      { speaker: 'fisher', portrait: '~', text: "Supplies from Haven, on Edran's boat, with someone new at the helm. Well. Life goes on, I'm told." },
      { speaker: 'fisher', portrait: '~', text: "Nets come up empty now. Or with things that shouldn't be in nets. Lantern glass. A ship's bell, green with age." },
      { speaker: 'fisher', portrait: '~', text: "The dark sails come closer every night. We keep the dock lamps lit and the children indoors." },
      { speaker: 'fisher', portrait: '~', text: "Grey Harbor still trades. Take my catch to Naveen — what's left of it. It's on the board." },
    ],
  },
  saltwidow_first: {
    id: 'saltwidow_first',
    lines: [
      { speaker: 'narrator', portrait: '~', text: "A woman sits at the very end of the dock, an unlit lantern in her lap." },
      { speaker: 'saltwidow', portrait: '+', text: "..." },
      { speaker: 'saltwidow', portrait: '+', text: "You look like him. Edran. That {hair} hair — and you stand like you're braced for weather." },
      { speaker: 'saltwidow', portrait: '+', text: "He came every year on the anniversary. Brought oil for my lantern. Never once stayed for tea." },
      { speaker: 'saltwidow', portrait: '+', text: "This year he didn't come. The lights are going out.",
        choices: [
          { label: "Who are you waiting for?", nextId: 'saltwidow_ask' },
          { label: "I'm sorry for your loss." },
        ],
       },
    ],
  },
  saltwidow_ask: {
    id: 'saltwidow_ask',
    lines: [
      { speaker: 'saltwidow', portrait: '+', text: "My husband. Corin. Best pilot this coast ever had. He found a warm current running east — the Ember Run, he called it." },
      { speaker: 'saltwidow', portrait: '+', text: "Eight ships followed him through the fog to try it. Lanterns on every mast. People still call them the Lantern Convoy." },
      { speaker: 'saltwidow', portrait: '+', text: "None came home. Not the ships, not Corin. Your father was the one who told me." },
      { speaker: 'saltwidow', portrait: '+', text: "Twenty years, and I still keep a lantern ready. In case he needs to find the dock in the dark." },
    ],
  },
  trader_first: {
    id: 'trader_first',
    lines: [
      { speaker: 'trader', portrait: '$', text: "Ren's catch? Smells like bad news and low tide. I'll take it." },
      { speaker: 'trader', portrait: '$', text: "So you're the new captain on Edran's route. He bought more lamp oil off me than the whole coast burns. Paid in silver. Never said why." },
      { speaker: 'trader', portrait: '$', text: "I've bells and oil bound for Mistford. Nobody wants that run — the fog's thick, and the dark sails love fog." },
      { speaker: 'trader', portrait: '$', text: "You'll take it, though. You've the same look he had." },
    ],
  },
  dockhand_first: {
    id: 'dockhand_first',
    lines: [
      { speaker: 'dockhand', portrait: '|', text: "Nice {accent} trim on that coat, {name}. Didn't peg you for particular." },
      { speaker: 'dockhand', portrait: '|', text: "You hear things on a dock. Ships going east don't come back. Ships coming from the east have no crew." },
      { speaker: 'dockhand', portrait: '|', text: "Your father sealed something out there. Now it's leaking. That's not a rumour. That's the tide tables." },
    ],
  },
  bellkeeper_first: {
    id: 'bellkeeper_first',
    lines: [
      { speaker: 'bellkeeper', portrait: '&', text: "Oil, and new bell-rope. Bless you. The old rope's been pulling itself." },
      { speaker: 'bellkeeper', portrait: '&', text: "The fog bell rings when a dark sail passes under the fog. One ring each. I keep count." },
      { speaker: 'bellkeeper', portrait: '&', text: "Thirteen rang the night your father went out. I'd never heard thirteen before. I've not slept well since." },
      { speaker: 'bellkeeper', portrait: '&', text: "Mind the little one down by the water. She'll have something for you. She always does." },
    ],
  },
  child_first: {
    id: 'child_first',
    lines: [
      { speaker: 'child', portrait: '.', text: "You're the sailor. I drew you before you got here. See? {outfit} coat. I got it right." },
      { speaker: 'child', portrait: '.', text: "I draw what the fog shows me. Mum says that's not a thing. It is a thing." },
      { speaker: 'child', portrait: '.', text: "This one's for the Harbormaster in Haven. A black island, with a light on top. The light was on, in my dream." },
      { speaker: 'child', portrait: '.', text: "Don't go there yet. But you will." },
    ],
  },
  stranger_first: {
    id: 'stranger_first',
    lines: [
      { speaker: 'narrator', portrait: '~', text: "Ashenreach. Black rock, white ash. A lighthouse leans over the harbor, its lamp guttering like a candle in a draught." },
      { speaker: 'stranger', portrait: '?', text: "..." },
      { speaker: 'stranger', portrait: '?', text: "You came. He said you would. Edran's child, on Edran's boat." },
      { speaker: 'stranger', portrait: '?', text: "That lamp is the seal. Twenty years it's held the Deadwake down, and twenty years your father carried the oil to feed it." },
      { speaker: 'stranger', portrait: '?', text: "He's gone, and it's starving. When it goes out, everything drowned out there wakes at once." },
      { speaker: 'stranger', portrait: '?', text: "You'll have to choose what happens then. Not tonight. Sail home. Talk to the people who knew him." },
      { speaker: 'stranger', portrait: '?', text: "When you're ready to answer, the Harbormaster will post it. I'll be here. I'm always here." },
    ],
  },
  map_returned: {
    id: 'map_returned',
    lines: [
      { speaker: 'harbormaster', portrait: '@', text: "Back from Mistford — and that's the little one's drawing? Let me see it." },
      { speaker: 'harbormaster', portrait: '@', text: "...Ashenreach. The black rock past the eastern shoals. She's drawn the old lighthouse. Lit." },
      { speaker: 'harbormaster', portrait: '@', text: "Nobody's seen that light from here in twenty years. Nobody but your father." },
      { speaker: 'harbormaster', portrait: '@', text: "You've sailed his whole route. So. The papers." },
      { speaker: 'father', portrait: '✎', text: "\"The dark sails are the Lantern Convoy, twenty years drowned. Eight ships. Your mother sailed the third.\"" },
      { speaker: 'father', portrait: '✎', text: "\"I could not bring them home. So I keep them under, with the Light at Ashenreach and the oil I carry east. Someone has to tend it. Someone does.\"" },
      { speaker: 'harbormaster', portrait: '@', text: "Ilse. Your mother's name was Ilse. He never said it aloud — not once in twenty years." },
      { speaker: 'harbormaster', portrait: '@', text: "I'll put the eastern run on the board. Go when you're ready, and go with a whole hull." },
    ],
  },
  delivery_complete: {
    id: 'delivery_complete',
    lines: [
      { speaker: 'trader', portrait: '$', text: "You made it back. Cargo intact." },
      { speaker: 'trader', portrait: '$', text: "Coin as promised. And a word of warning — the routes are still shifting." },
    ],
  },

  // ================= ACT 2 — after the delivery loop (return_haven done) =================
  friend_later: {
    id: 'friend_later',
    lines: [
      { speaker: 'friend', portrait: '>', text: "Salt Cove, Grey Harbor, Mistford and home. You sailed the whole loop, same as he used to." },
      { speaker: 'friend', portrait: '>', text: "Twenty years I crewed for him and he never once took me on the long run east. Said it was 'his watch'." },
      { speaker: 'friend', portrait: '>', text: "Whatever's out there, it isn't staying under. The wake-ships come in packs now." },
    ],
  },
  mechanic_later: {
    id: 'mechanic_later',
    lines: [
      { speaker: 'mechanic', portrait: '#', text: "Hull's holding. Good. You'll want her tight where you're headed." },
      { speaker: 'mechanic', portrait: '#', text: "I patched his boat after every east run. The planks came back warm. Underwater shouldn't be warm." },
      { speaker: 'mechanic', portrait: '#', text: "There's a scorch on the bow you won't find in any shipwright's book. Lamp oil. He kept a lantern burning on the prow, day and night, out there." },
    ],
  },
  harbormaster_later: {
    id: 'harbormaster_later',
    lines: [
      { speaker: 'harbormaster', portrait: '@', text: "The eastern run's on the board. Ashenreach. I won't stop you." },
      { speaker: 'harbormaster', portrait: '@', text: "He went every month for twenty years and came back every time — until he didn't. Be smarter than both of us. Go with a full hull." },
    ],
  },
  fisher_later: {
    id: 'fisher_later',
    lines: [
      { speaker: 'fisher', portrait: '~', text: "Nets came up with ash yesterday. Ash, out here, over open water." },
      { speaker: 'fisher', portrait: '~', text: "And a lantern. Convoy brass. Still warm." },
      { speaker: 'fisher', portrait: '~', text: "Wind's bringing it from the east. Whatever your father kept burning out there is going out." },
    ],
  },
  saltwidow_later: {
    id: 'saltwidow_later',
    lines: [
      { speaker: 'saltwidow', portrait: '+', text: "My Corin went east with the convoy, before your father sealed the route." },
      { speaker: 'saltwidow', portrait: '+', text: "He didn't come back wrong. He didn't come back at all. There's a difference, and I've had twenty years to learn it." },
      { speaker: 'saltwidow', portrait: '+', text: "If you go east — and you will, you've his face — look for a man with a scar through his left eyebrow. Just... tell me, if you see one." },
    ],
  },
  trader_later: {
    id: 'trader_later',
    lines: [
      { speaker: 'trader', portrait: '$', text: "Business is bad. Nobody buys when the sea's creaking at the seams." },
      { speaker: 'trader', portrait: '$', text: "Something for free: your father's last oil order was double the usual. Like he knew whatever he was feeding out there had got hungry." },
      { speaker: 'trader', portrait: '$', text: "Go see what's out there, captain. A closed question is worse for trade than a bad answer." },
    ],
  },
  dockhand_later: {
    id: 'dockhand_later',
    lines: [
      { speaker: 'dockhand', portrait: '|', text: "Heard the Harbormaster gave you a paper. Heard it had your father's hand on it." },
      { speaker: 'dockhand', portrait: '|', text: "I don't listen at doors on purpose. It just happens." },
      { speaker: 'dockhand', portrait: '|', text: "Ship came in last night with a green sail and nobody aboard. Turned for the east the moment it saw our lamps. Go careful." },
    ],
  },
  bellkeeper_later: {
    id: 'bellkeeper_later',
    lines: [
      { speaker: 'bellkeeper', portrait: '&', text: "The bell rang thirteen times last night. Second time in my life." },
      { speaker: 'bellkeeper', portrait: '&', text: "Thirteen means the light out east is going low. I don't know who taught me that. Your father, I think, and I forgot I knew." },
    ],
  },
  child_later: {
    id: 'child_later',
    lines: [
      { speaker: 'child', portrait: '.', text: "I drew the black island again. The light on top is smaller in the new one." },
      { speaker: 'child', portrait: '.', text: "There's a man in the lighthouse. He's been there so long the fog knows his name." },
    ],
  },

  // ================= ACT 3 — after Ashenreach is first visited (east_forbidden done) =================
  friend_later2: {
    id: 'friend_later2',
    lines: [
      { speaker: 'friend', portrait: '>', text: "You went. I can see it on you — that place leaves ash in your hair." },
      { speaker: 'friend', portrait: '>', text: "I was meant to crew the third ship in that convoy, {name}. Your mother's. A fever kept me ashore. I've never known whether to be grateful." },
      { speaker: 'friend', portrait: '>', text: "Whatever you decide out there, I won't pretend I know better. Just come back after." },
    ],
  },
  mechanic_later2: {
    id: 'mechanic_later2',
    lines: [
      { speaker: 'mechanic', portrait: '#', text: "Brought her back in one piece. Barely. That place fights you even when it isn't trying." },
      { speaker: 'mechanic', portrait: '#', text: "I'll have her ready whenever you go back to finish it. Whatever 'finish' turns out to mean." },
    ],
  },
  harbormaster_later2: {
    id: 'harbormaster_later2',
    lines: [
      { speaker: 'harbormaster', portrait: '@', text: "So you met him. The one who keeps the Light." },
      { speaker: 'harbormaster', portrait: '@', text: "Your father met him first, twenty years back. Came home with his hands burnt and his mouth shut, and sealed the route next morning." },
      { speaker: 'harbormaster', portrait: '@', text: "The last posting's on the board. There's no undoing it once it's done." },
    ],
  },
  fisher_later2: {
    id: 'fisher_later2',
    lines: [
      { speaker: 'fisher', portrait: '~', text: "Nets are still now. Not empty — still. Like the whole sea is holding its breath." },
      { speaker: 'fisher', portrait: '~', text: "Whatever you do out there, do it soon." },
    ],
  },
  saltwidow_later2: {
    id: 'saltwidow_later2',
    lines: [
      { speaker: 'saltwidow', portrait: '+', text: "You went and came back. That's more than my husband managed." },
      { speaker: 'narrator', portrait: '~', text: "She looks at you for a long moment." },
      { speaker: 'saltwidow', portrait: '+', text: "You saw something. I won't ask. If it's something I should know, you'll tell me when it's time." },
      { speaker: 'saltwidow', portrait: '+', text: "I'll keep the lantern ready either way." },
    ],
  },
  trader_later2: {
    id: 'trader_later2',
    lines: [
      { speaker: 'trader', portrait: '$', text: "Ashenreach and back. That's a story that'll outsell any cargo I've got." },
      { speaker: 'trader', portrait: '$', text: "Whatever's coming, captain — the villages are with you. For what that's worth." },
    ],
  },
  dockhand_later2: {
    id: 'dockhand_later2',
    lines: [
      { speaker: 'dockhand', portrait: '|', text: "You're quieter since you went east. Everyone is, after." },
      { speaker: 'dockhand', portrait: '|', text: "The green sail came back. Sat off the harbor all night, just outside the lamplight. Like it was waiting to be asked in." },
    ],
  },
  bellkeeper_later2: {
    id: 'bellkeeper_later2',
    lines: [
      { speaker: 'bellkeeper', portrait: '&', text: "The bell stopped the day you went east. Hasn't rung since." },
      { speaker: 'bellkeeper', portrait: '&', text: "I don't know if that's relief, or the quiet before something worse." },
    ],
  },
  child_later2: {
    id: 'child_later2',
    lines: [
      { speaker: 'child', portrait: '.', text: "The black island has a little boat next to it now. That's you." },
      { speaker: 'child', portrait: '.', text: "I haven't drawn what happens after. I'm waiting to see. I left room for a lot of boats, though." },
    ],
  },

  // ================= FINALE — Ashenreach, the choice =================
  stranger_finale: {
    id: 'stranger_finale',
    lines: [
      { speaker: 'narrator', portrait: '~', text: "The lamp at Ashenreach is a single blue flame now. Below the harbor, something vast turns over in its sleep." },
      { speaker: 'stranger', portrait: '?', text: "You came back. Good. It doesn't get easier with waiting." },
      { speaker: 'stranger', portrait: '?', text: "Before you answer — you've earned some questions. Ask.",
        choices: [
          { label: "Did my father die out here?", nextId: 'finale_father' },
          { label: "You're Corin. Maren is still waiting for you.", nextId: 'finale_corin' },
          { label: "What are the dark sails, really?", nextId: 'finale_sails' },
          { label: "No more questions.", nextId: 'finale_choice' },
        ],
       },
    ],
  },
  finale_father: {
    id: 'finale_father',
    lines: [
      { speaker: 'stranger', portrait: '?', text: "He came the night the bell rang thirteen. The lamp was failing and the tide was climbing the rock." },
      { speaker: 'stranger', portrait: '?', text: "He went up the tower in that storm and poured every drop he'd brought straight into the well. The flame took. A wave took him off the gallery a breath later." },
      { speaker: 'stranger', portrait: '?', text: "He bought this light one more season with his life. It's nearly spent.",
        choices: [
          { label: "You're Corin. Maren is still waiting for you.", nextId: 'finale_corin' },
          { label: "What are the dark sails, really?", nextId: 'finale_sails' },
          { label: "No more questions.", nextId: 'finale_choice' },
        ],
       },
    ],
  },
  finale_corin: {
    id: 'finale_corin',
    lines: [
      { speaker: 'narrator', portrait: '~', text: "He touches the scar through his left eyebrow, as if he'd forgotten it was there." },
      { speaker: 'stranger', portrait: '?', text: "...Maren. She still keeps the lantern?" },
      { speaker: 'stranger', portrait: '?', text: "I led them into the Ember Run. Eight ships, because I swore the current was safe. When they went down, I stayed to keep the Light. It was the only thing left I could do right." },
      { speaker: 'stranger', portrait: '?', text: "Edran never told her. I begged him not to. Better a widow than a wife waiting on a man who can't come home.",
        choices: [
          { label: "Did my father die out here?", nextId: 'finale_father' },
          { label: "What are the dark sails, really?", nextId: 'finale_sails' },
          { label: "No more questions.", nextId: 'finale_choice' },
        ],
       },
    ],
  },
  finale_sails: {
    id: 'finale_sails',
    lines: [
      { speaker: 'stranger', portrait: '?', text: "The Lantern Convoy. The Deadwake won't let drowned ships rest, so they sail — and they follow wakes, because a wake is the shape of a way home." },
      { speaker: 'stranger', portrait: '?', text: "They ram because they're desperate, not cruel. Lantern light turns them because your father and I hung every lamp as a ward. Not here. Not you." },
      { speaker: 'stranger', portrait: '?', text: "Your mother's ship has a green sail. It's been circling Haven for twenty years.",
        choices: [
          { label: "Did my father die out here?", nextId: 'finale_father' },
          { label: "You're Corin. Maren is still waiting for you.", nextId: 'finale_corin' },
          { label: "No more questions.", nextId: 'finale_choice' },
        ],
       },
    ],
  },
  finale_choice: {
    id: 'finale_choice',
    lines: [
      { speaker: 'stranger', portrait: '?', text: "The Light is going out, {name}, whatever either of us wants. All that's left is what we do when it does." },
      { speaker: 'stranger', portrait: '?', text: "So. What do we do?",
        choices: [
          { label: "Relight it. Carry the oil and keep the secret — like he did.", action: 'ending_seal' },
          { label: "Let it go out. Light every harbor in welcome, and lead them home.", action: 'ending_break' },
          { label: "Walk away. This was never mine to carry.", action: 'ending_flee' },
        ],
       },
    ],
  },

  // ================= OUTPOSTS — generic, reused across every founded outpost =================
  outpost_keeper_first: {
    id: 'outpost_keeper_first',
    lines: [
      { speaker: 'outpost_keeper', portrait: '=', text: "Captain {name}. Word of your empire reaches even {village}." },
      { speaker: 'outpost_keeper', portrait: '=', text: "We're new here, but the board's open and the goods post is stocked. Same as anywhere." },
    ],
  },
  outpost_keeper_later: {
    id: 'outpost_keeper_later',
    lines: [
      { speaker: 'outpost_keeper', portrait: '=', text: "{village}'s holding steady. Routes through here are busier every week." },
    ],
  },
  outpost_keeper_later2: {
    id: 'outpost_keeper_later2',
    lines: [
      { speaker: 'outpost_keeper', portrait: '=', text: "Whatever's happening out east, it hasn't reached us yet. Small mercies." },
    ],
  },
  outpost_trader_first: {
    id: 'outpost_trader_first',
    lines: [
      { speaker: 'outpost_trader', portrait: '$', text: "First captain to dock at {village} in person. Good for business, that." },
      { speaker: 'outpost_trader', portrait: '$', text: "Cargo moves through here now. Your cargo, if you keep at it." },
    ],
  },
  outpost_trader_later: {
    id: 'outpost_trader_later',
    lines: [
      { speaker: 'outpost_trader', portrait: '$', text: "That {outfit} coat's seen some miles since I last saw you." },
    ],
  },
  outpost_trader_later2: {
    id: 'outpost_trader_later2',
    lines: [
      { speaker: 'outpost_trader', portrait: '$', text: "An empire built on trade routes. Your father would've charged you docking fees." },
    ],
  },
  outpost_lookout_first: {
    id: 'outpost_lookout_first',
    lines: [
      { speaker: 'outpost_lookout', portrait: '^', text: "I saw your sail before you saw the shore, {name}. Good instincts, claiming this spot." },
    ],
  },
  outpost_lookout_later: {
    id: 'outpost_lookout_later',
    lines: [
      { speaker: 'outpost_lookout', portrait: '^', text: "Quiet watch from up here. {village}'s lucky so far." },
    ],
  },
  outpost_lookout_later2: {
    id: 'outpost_lookout_later2',
    lines: [
      { speaker: 'outpost_lookout', portrait: '^', text: "Whatever you decided out east, {name} — it hasn't shown up on my watch. Yet." },
    ],
  },
};

export interface Ending {
  title: string;
  lines: string[];
}

export const ENDINGS: Record<string, Ending> = {
  ending_seal: {
    title: 'THE LIGHT HOLDS',
    lines: [
      "You climb the tower together and pour the oil into the well. The blue flame turns gold, then white. Below the harbor, the turning stops.",
      "Corin stays. He was always going to. He asks you not to tell Maren, and you hear yourself agree in your father's voice.",
      "Every month now you fill the hold with lamp oil and sail east alone. Naveen stops asking. Kai stops offering to come.",
      "The ash stops falling. The Mistford bell stays silent. Haven never learns what it owes you.",
      "Some captains are remembered for what they found. You'll be the one nobody remembers — the one who kept the light on.",
    ],
  },
  ending_break: {
    title: 'THE CONVOY COMES HOME',
    lines: [
      "You let the flame go out. Corin doesn't stop you. He looks like a man setting down something he has carried for twenty years.",
      "You sail west under full canvas with every lantern lit, and the Deadwake rises behind you: eight dark ships, following your wake.",
      "In every port the lamps are turned to face the sea — not a ward now, but a welcome. In Mistford the bell rings eight times, then never again.",
      "One by one the convoy slips into Haven and settles at its old moorings, quiet as sleep. The last one in has a green sail.",
      "Corin steps off your deck at Salt Cove. Maren's lantern is already lit. In Mistford, Nia draws a new picture: an open sea, full of little boats.",
    ],
  },
  ending_flee: {
    title: 'A DOOR LEFT SHUT',
    lines: [
      "You look at the guttering lamp and at Corin's tired face, and you turn the boat around without answering.",
      "\"That's an answer too,\" he calls after you. He isn't wrong.",
      "The Light dies a week later. The wake-ships hunt in packs now, and every port burns its lanterns day and night.",
      "You keep your father's routes, carrying oil to every harbor but the one that needed it most. Trade holds. People live. It isn't nothing.",
      "Some nights a green sail waits at the edge of Haven's lamplight. You choose, every time, not to look too long.",
    ],
  },
};

// ---------------------------------------------------------------------------
// Father's log — one page found at each port on first discovery (and kept in
// the log book on the pause menu). Together they tell the story the father
// never did; the Ashenreach page is deliberately the last piece.
// ---------------------------------------------------------------------------
export interface LogPage {
  id: string;
  place: string;
  title: string;
  lines: string[];
}

export const FATHERS_LOG: Record<string, LogPage> = {
  haven: {
    id: 'haven',
    place: 'Haven',
    title: 'The first page',
    lines: [
      "For my child, when they're old enough to hold a tiller and a secret.",
      "Every port on this chart keeps a lantern lit through the night because I asked it to. Some think it's superstition. Let them.",
      "The lanterns are not there to help ships find their way. They are there to tell something else to keep away.",
      "If I'm not here to say it: don't let them go out.",
      "— E.",
    ],
  },
  salt_cove: {
    id: 'salt_cove',
    place: 'Salt Cove',
    title: 'The anniversary',
    lines: [
      "Took oil to Maren again. She thanked me. I can't remember a year she didn't.",
      "Ren pulled a lantern up in his nets today — convoy brass, still warm. I told him it was old salvage. He knew I was lying. He let me.",
      "Every year I tell Maren nothing. It is the cruellest thing I do, and I do it on purpose.",
    ],
  },
  grey_harbor: {
    id: 'grey_harbor',
    place: 'Grey Harbor',
    title: 'Forty casks',
    lines: [
      "Bought forty casks off Naveen. Bought them off his mother before him. Neither of them ever asked where the oil goes.",
      "Forty casks a month keeps the Light fed. At thirty it gutters. At twenty, the Mistford bell starts counting.",
      "If the oil ever stops, these routes are not about coin any more. Remember that.",
    ],
  },
  mistford: {
    id: 'mistford',
    place: 'Mistford',
    title: 'The bell',
    lines: [
      "The bell rings once for every dark sail that passes beneath the fog. The Bellkeeper thinks it's haunted. It's only honest.",
      "Thirteen rings means the Light is failing. If you ever hear thirteen, I am already on my way east.",
      "The little girl here drew my boat today, under full sail, with no one at the helm. I've told no one that, either.",
    ],
  },
  ashenreach: {
    id: 'ashenreach',
    place: 'Ashenreach',
    title: 'The last page',
    lines: [
      "If you're reading this here, you came anyway. Good. I never could forbid you anything.",
      "The keeper in the tower owes this coast a debt he can never pay, and he pays it anyway, every night. Hear him out before you judge him. I did.",
      "Your mother's sail was green. She dyed it herself so I could find her in any harbor. I never could find her, after.",
      "I chose to keep them under. I have never known if I was right. Whatever you choose, choose it awake.",
      "— E.",
    ],
  },
};
