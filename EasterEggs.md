# Easter eggs

The device screen's OS (`0.6.x`) hides its jokes in plain sight: every
control works as you'd expect, and something more sits behind it. Each one
is added here once it's built, with the release it shipped in and where it
lives in the code.

Spoilers, obviously.

The quoted lines under each egg are the visitor's: they make up the list
the locked file opens to (the CTF, below), so every egg needs at least one,
saying where it is, what to do and what comes of it. After changing them run
`npm run ctf-seal` (the unit test fails when the sealed list is stale).

## Menu bar

### Battery (0.6.3, `components/mac/MenuBar.jsx`, `status.js`)

- **The visitor's own battery.** The level is theirs, read through the
  browser's Battery Status API (Chrome-family browsers; elsewhere it shows
  full).
  > **It's your battery** The level up there is your own device's, where the browser shares it. Elsewhere it stays full.
- **Overclock.** Seven quick clicks on the battery take it to **101%**,
  gold and gently pulsing; the menu adds "Overclocked. Please don't tell
  Apple." (or the host it runs on, e.g. "…don't tell Vercel."). Seven more
  put it back.
  > **Overclock it** Tap the battery seven times, quickly. It climbs to 101%, turns gold and asks you not to tell anyone. Seven more taps bring it back.
- **Remarks**, a status line under Power Source, at certain levels:
  > **It has opinions** Open the battery's menu at 42%, at 5% or less, at exactly 1%, or when it's full. Each gets its own remark.

  | Level | Remark |
  |---|---|
  | 42% | Don't panic. |
  | 1% | One percent. Living dangerously. |
  | 5% or below | Running on fumes and good intentions. |
  | 100%, charging | Fully charged. Unlike the developer. |
  | 100% | Full. For now. |
  | Charging | Charging. |

- **Power Source** names where the site is really running, worked out in
  `next.config.mjs` at build: the host (Vercel, Netlify, Cloudflare Pages,
  Render, Railway, Fly.io, AWS Amplify, GitHub Actions), else the machine
  itself ("MacBook Pro" when built on one).
  > **Where it's plugged in** Power Source in the same menu names the place really running this site.
- **Reduce Motion** is the energy mode in place of Low Power, and it really
  stills the OS (`components/mac/motionStore.js`): the wallpaper eases to a
  stop, the dock stops magnifying, slides and bounces become fades. The
  battery turns yellow while it's on, as in Low Power Mode.
  > **The energy mode is real** Turn on Reduce Motion there. The wallpaper glides to a stop, the dock stops swelling, and the battery turns yellow.
- **On the Duo** (`0.6.30`) the battery is its status ring, and the
  same seven quick taps overclock it: the ring turns gold. It's green while
  the visitor's device charges, yellow with Reduce Motion, red when low.
  > **The ring, on the phone** On the folding phone the battery is the ring under the clock. The same seven taps turn it gold.

## Control Centre

### Sound (0.6.4, `components/mac/ControlCentre.jsx`)

- **Up to eleven.** Push the Sound slider against its end twice and its
  level reads **110%** in shimmering gold, on the Dynamic Island too. Turn it
  down and it's gone.
  > **Up to eleven** Push the Sound slider against its end twice. It goes to 110%, in shimmering gold.
- **The networks are the scene's own:** Wi-Fi joins "Meadow", Bluetooth is
  paired with the "Desk Lamp".
  > **You're on Meadow** The Wi-Fi is the field outside, and Bluetooth starts out paired with the desk lamp.

### Wi-Fi and Bluetooth menus (0.6.5, `components/mac/connections.js`)

Click a Wi-Fi or Bluetooth card past its icon and it grows into its menu.

- **Other networks in range:** "Pool House", "Firefly Guest", "Birdsong
  5G" and, as every block of flats has, "FBI Surveillance Van". Any of
  them can be joined.
  > **The neighbours' Wi-Fi** Tap the Wi-Fi card beside its icon: Pool House, Birdsong 5G, a guest network with a password, and, as on every street, FBI Surveillance Van.
- **Things on the desk to pair with:** the Desk Lamp, the Tea Mug, the
  Reading Glasses, and "The Developer's Headphones", which never connect:
  "In use. Always."
  > **Pair with the desk** In the Bluetooth card: the lamp, the mug, the reading glasses, and The Developer's Headphones, which are in use. Always.

## Dynamic Island (0.6.49, `components/mac/DynamicIsland.jsx`)

- **The Tea Mug as a speaker:** once it's paired (the CTF's key 2), the
  Now Playing card's output picker lists it, and choosing it plays the
  music as if from inside a mug: muffled and hollow (Web Audio).
  > **Play it through the mug** One for later: the island has no music yet. When it does, pair the Tea Mug and pick it as the output, and it'll sound like the inside of a mug.

## Spotlight (0.6.71, `components/mac/spotlightAsk.js`)

- **Ask it who it is** ("are you Siri", "are you an AI"): "No, just a search
  field with good manners." "Hey Siri" is told it has the wrong laptop.
  > **Ask who it is** Type "are you Siri" or "are you an AI". It has good manners about it. "Hey Siri" gets a different answer.
- **"The meaning of life"**: 42, with a nod to the battery's remark there.
  > **The meaning of life** Ask for it. The battery agrees, at the right level.
- **"sudo …"**, "make me a sandwich" and the pod bay doors go to the
  Terminal, where the rest of that joke lives.
  > **The wrong window** Try sudo, "make me a sandwich" or the pod bay doors. It knows who to send you to.
- **"Easter eggs"**: owns up to there being some. **"Birthday"** points at
  the Terminal's calendar.
  > **Ask about the eggs** It admits there are some. Ask about a birthday and it points you at a calendar.

## About (`components/mac/AboutApp.jsx`)

- **The AbG seal is a coin:** click it and it flips. "Heads: interview."
  "Tails: also interview."
  > **Flip the seal** Click the round AbG seal on the résumé. Heads or tails, the answer is much the same.

## Notes (`components/mac/NotesApp.jsx`)

- **42 words:** the line under a note of your own counts its words, and at
  exactly 42 says "42 words. That's the answer, so stop there."
  > **Write 42 words** Start a note of your own in Notes and stop at exactly 42 words. The word count approves.
- **"Hire Abhinav":** a note that says so gets "Good note. It works better
  as an email." and a button that opens Mail.
  > **Make a note to hire Abhinav** Write "hire Abhinav" in a note of your own. The laptop suggests a better place for it.
- **Deleting the dev log:** its notes have a delete button too. "Deleted.
  That's how this site started, too." Again: "Again? It only comes back."
  It does, once Notes is closed and opened (or by Put it back).
  > **Delete the dev log** Open "How the versions work" in Notes and press delete. The laptop takes it well.

## Settings (`components/mac/SettingsApp.jsx`)

- **Wi-Fi, off:** "You're still online, but don't tell the laptop."
  > **Turn off the Wi-Fi** You stay online. Just don't tell the laptop.
- **Developer mode:** seven taps on the version in About This Device. "You
  are now a developer. My condolences."
  > **Become a developer** In About This Device, tap the version seven times. Condolences follow.
- **The same networks and devices** as Control Centre's menus, with the
  same secrets behind two of them; and the battery's remarks and overclock.
  > **Same secrets, second door** The networks, the devices and the battery's tricks all work from Settings too.

## Terminal (0.6.41, `components/mac/TerminalApp.jsx`)

Not in `help`, on purpose.

- **`sudo` anything:** not in the sudoers file; the incident is reported to
  the desk lamp. `sudo rm -rf /`: the house on the hill took weeks.
  > **sudo** Try sudo with anything. The incident is reported to the desk lamp. sudo rm -rf / gets a firmer no.
- **`ls ~/secrets`:** permission denied, and sudo won't help.
  > **ls secrets** Permission denied, until you find the four keys. You did, so look again.
- **`cat EasterEggs.md`:** the list stays with the developer, with a hint
  toward the battery.
  > **cat EasterEggs.md** It used to tell you to go away, with a hint. Now it's this list.
- **`ls -a`:** a `.lamp-was-here`.
  > **ls -a** Shows the hidden files. Something was here: .lamp-was-here
- **`lights` / `theme`:** really switches the site between day and night.
  > **lights** Switches the whole site between day and night, sky included. theme does the same.
- **`date` on 5 September:** the owner's birthday.
  > **date, on the right day** Run it on 5 September. On any other day, cal september says why.
- **`fortune`:** a true line about the site, or a hint at another egg.
  > **fortune** A true line about this site, or a hint at another egg. Run it a few times.
- **`weather`:** the scene's, by day or night. **`ping`:** the desk
  answers. **`touch grass`:** it's just outside the laptop.
  > **weather** The forecast for the hills outside, by day or by night.
  > **ping** The desk answers, and the lamp never drops a packet.
  > **touch grass** It's just outside the laptop.
- **`lampsay` / `cowsay`:** a desk lamp says it.
  > **lampsay** Like cowsay, but the lamp says it. Give it something to say.
- **`coffee` / `tea`, `brew install`:** the mug on the desk is full.
  > **coffee, tea, brew install** The mug on the desk is already full. Coffee by day, tea by night.
- **`vim`, `:q`, `rm`, `ssh`, `shutdown`, `hack`, `make me a sandwich`,
  `git blame`, `npm`, `xyzzy`, `42`, `konami`:** a line each.
  > **vim, then :q** There's no editor to get stuck in, and you're free anyway.
  > **hack** Get into the mainframe. It takes about a second.
  > **The rest** Each has a line of its own: rm, ssh, shutdown, make me a sandwich, git blame, npm, xyzzy, 42 and konami.

## The locked file: a CTF (0.6.46, `components/mac/ctfStore.js`)

`EasterEggs.md` and `secrets/` are locked in the Finder and the Terminal
until four keys are found, each from a different corner of the OS, each
stage's clue leading to the next:

1. **The battery**, overclocked: a line that reads better backwards
   (`rev`).
2. **The Terminal's** `.lamp-was-here`: a line in base64 (`base64 -d`).
3. **Control Centre**: a guest network's password, then a device's PIN
   (the developer's birthday, which `cal september` in the Terminal marks).
4. **The scene to night**, three times, by any switch (Control Centre's
   Dark Mode turns the sky too, `lights`, the lamp, the sun); the clue says so.

Then `unlock <four keys>` in the Terminal, or the four keys in the Finder's
locked item, opens the list of eggs, `secrets/you-got-in.txt` and the time
taken from the first key. `keys` shows progress and `keys --reset` starts
over. Each clue also posts a card in Notification Centre, so every stage
works on the Duo.

The answers aren't in the source: every stage is AES-GCM ciphertext
(`components/mac/ctfSealed.js`) under a key derived (PBKDF2) from the
answer before it, so reading the code shows no later stage without
solving the one before. The plaintext lives only in the gitignored
`scripts/ctf/plain.json`; `npm run ctf-seal` reseals after an edit, and
the reward's list is rebuilt from this file then. Progress stays in the
visitor's browser (`localStorage`); nothing is sent anywhere.

