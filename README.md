# Game Night Desk

**A free reader and game table for use with Cyberpunk RED.** Characters, dice, combat, quick tables, notes, music and your own rulebook PDF, together in one program. It works without the internet, has no ads and no account, and sends nothing anywhere.

> Game Night Desk is unofficial content provided under the Homebrew Content Policy of R. Talsorian Games and is not approved or endorsed by RTG. This content references materials that are the property of R. Talsorian Games and its licensees.

**The rulebook is not included.** You need your own copy to play. If you have it as a PDF, the program opens it at the right page for you.

![A character sheet that fills itself in](docs/characters.png)

| Skills | Combat | Tables |
|---|---|---|
| ![Skills](docs/skills.png) | ![Combat](docs/combat.png) | ![Tables](docs/reference.png) |

## What it can do

- **Characters:** three pages of character sheet to type into. The dice can fill in a whole new character, or a guide takes you through it step by step. Hit Points, Humanity and skill numbers are worked out for you. Save a character as a PDF to print it.
- **Skills:** type what somebody wants to do, like "climb a wall". You see the skill, the number and the chance, and roll with one click.
- **Combat:** pick players and enemies. The program keeps the order, health, armor and bullets, and explains every roll in plain words. You can roll real dice instead and type in the result.
- **Quick tables:** ranges, armor, cover, critical injuries, healing and more, sorted and easy to search. Every table has a button that opens your rulebook at the right page.
- **Your PDFs:** the rulebook has its own place, and every expansion book gets its own tab.
- **Notes and music:** a notepad with as many tabs as you like, and a player for your own songs.

## Install it

Download the file for your computer from the **Releases** page (on the right side of this page on GitHub).

| Your computer | File | What to do |
|---|---|---|
| Windows 10 or 11 | `Game-Night-Desk-Windows.exe` | Double-click it. Windows may warn you, because the program is not from a known company: click **More info**, then **Run anyway**. |
| Mac from late 2020 or newer | `Game-Night-Desk-Mac-Apple-chip.zip` | Open the zip and drag the program into **Applications**. The first time, the Mac refuses to open it: go to **System Settings > Privacy & Security**, scroll down and click **Open Anyway**. |
| Older Mac | `Game-Night-Desk-Mac-Intel.zip` | The same as above. |
| Linux | `Game-Night-Desk-Linux.AppImage` | Double-click it. If nothing happens: right-click it, **Properties > Permissions**, and allow running it as a program. |

## The first start

1. **This computer.** The program looks at your computer and suggests Light, Normal or Full. Press **Next**. You can change it later in the settings.
2. **Your rulebook.** If your PDF is in Documents, Downloads or on the desktop, it is found by itself: press **Use this one**. Otherwise press **Choose the PDF**. No PDF? Press **Later**. Everything else works without it.
3. **Expansion books.** Put the PDFs of other books you own into a folder called `Expansion books` on your desktop, or press **Add a book**. Then press **Start**.
4. A short guide shows you the most important buttons. The **?** button at the top brings it back at any time.

## How to use it

The buttons at the top are the places of the program. The button on the far left opens and closes the list at the side.

### Book

Your rulebook opens here. The list at the side jumps to good places to start and to the most important rules. Page buttons all over the program bring you here too. If they open the wrong page, go to **Settings > Your rulebook** and change how many pages come before page 1.

### Characters

1. Press **New**, give a name and pick a Role, or let the dice decide.
2. **Roll the character** fills in everything at once. **Guide me** goes through it step by step and explains each part. **Empty sheet** is for typing it all yourself.
3. Click any box to change it. Pale numbers are worked out by the program. Type over one to use your own.
4. The printer button at the top saves the sheet as a PDF.

### Game: Rolls, Skills and Combat

- **Rolls:** single dice, damage, critical injuries and Death Saves.
- **Skills:** pick who rolls on the left, then type what they want to do, or choose a skill. Set how hard it is, and roll.
- **Combat:**
  1. Pick the players and press **+** on the enemies. Six ready-made enemies are included, and **Make your own enemy** adds yours.
  2. Press **Start the fight**. The program rolls who goes first.
  3. On a turn, choose an attack and a target. The program rolls, takes the armor off the damage and writes down what happened and why.
  4. Press **Next turn**. **Undo** takes back the last step.
- **App, Players: real, All real:** choose at the top right who rolls. With real dice you type in what the dice show.

### Reference

Short tables, sorted by topic. Click a topic on the left or type a word at the top. **Page** buttons open your rulebook there. Things that belong in the rulebook, such as the full lists of gear, cyberware and programs, are left out on purpose.

### DLC

Your other PDFs, each with a tab of its own, so they never mix with the rulebook. **Take it off the list** hides a book. The file itself is never touched.

### Music and Notes

Choose a folder with your songs under **Music**. A heart makes a song a favorite. **Notes** opens a notepad beside whatever you are doing, and everything is saved by itself.

## Keys

| Key | What it does |
|---|---|
| K, G, R, L, J | Characters, Game, Reference, expansion books, Music. The same key again goes back to the book |
| N | Notes |
| C | The list at the side |
| Ctrl F | Search the tables or your songs |
| T | In a fight: next turn |
| Ctrl Z | In the game: undo |
| + − 0 | Character sheet bigger, smaller, normal |
| Page Up, Page Down | Next page of the sheet |
| D | Dark character sheets |
| P, Shift P | Music on or off, next song |
| F11, F1 | Full screen, the guide |

## Where your things are saved

Everything stays on your computer, and older copies are kept in case something goes wrong.

| System | Folder |
|---|---|
| Windows | `%APPDATA%\Game Night Desk` |
| Mac | `~/Library/Application Support/Game Night Desk` |
| Linux | `~/.config/Game Night Desk` |

A copy of your notes that you can read without the program is in `Documents/Game Night Desk notes`. To move characters and notes to another computer, use **Settings > Take them along > Save a file**, and **Open a file** on the other one. That only adds, it never deletes.

## If something goes wrong

- **My rulebook is not found.** Press **Choose the PDF** and pick it yourself. Its name does not matter then.
- **Page buttons open the wrong page.** Settings > Your rulebook > "The wrong page opens?".
- **It is slow or the window stays black.** Settings > This computer > Light. If you can't get that far, start the program once with `--simple` behind its name.
- **I changed something by accident.** In the game, use Undo. For characters and notes, the folder above has `Older copies`.
- **Something else?** Open an issue here on GitHub. Say what you did, what happened, and whether you use Windows, Mac or Linux. Please don't post pages of the rulebook.

## For people who want to change it

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm start
npm test
npm run dist -- --linux
```

Use `--win` or `--mac` instead of `--linux` for the other systems. There is no build step for the pages: `ui/` is plain HTML, CSS and JavaScript.

| File | What is in it |
|---|---|
| `main.js`, `preload.js` | the program around the pages: window, files, finding your PDFs. It blocks every connection to the internet |
| `music.js` | reads titles and pictures out of your songs |
| `ui/app.js` | start, going from place to place, settings, keys |
| `ui/book.js`, `ui/more.js` | your rulebook and your expansion books |
| `ui/sheet.js`, `ui/maker.js`, `ui/coach.js` | the character sheet, new characters, the step-by-step guide |
| `ui/dice.js`, `ui/game.js`, `ui/fight.js` | the rules of a roll, the places Rolls and Skills, combat |
| `ui/ref.js` | the quick tables |
| `ui/notes.js`, `ui/music.js`, `ui/carry.js` | notepad, music, taking things along |
| `data/` | numbers, tables and the drawing of the character sheet |

## License

The program is free, and it has to stay free: see [LICENSE](LICENSE) for the code and [NOTICE.md](NOTICE.md) for the parts that belong to the game. Cyberpunk RED is by R. Talsorian Games. If you like the game, [buy the rulebook](https://rtalsoriangames.com).
