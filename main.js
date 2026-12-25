/* The program around the page: window, files, and where your PDFs are. The page itself (ui/) can only do what preload.js offers it. */
"use strict";
const { app, BrowserWindow, Menu, clipboard, dialog, ipcMain, nativeImage, powerMonitor, powerSaveBlocker, screen, session, shell } = require("electron");
const fs = require("fs"), os = require("os"), path = require("path"), { pathToFileURL } = require("url"), Songs = require("./music.js");
const NAME = "Game Night Desk", mac = process.platform === "darwin", windows = process.platform === "win32";
app.setName(NAME); app.setPath("userData", process.env.DESK_DATA || path.join(app.getPath("appData"), NAME)); if (windows) app.setAppUserModelId("app.gamenightdesk");
const HOME = app.getPath("userData"), at = (...p) => path.join(HOME, ...p); let locked = false;         /* locked: nobody may write into the folder of the app. It says so, a window that never comes would be worse */
try { fs.mkdirSync(HOME, { recursive: true }); fs.writeFileSync(at("try"), ""); fs.rmSync(at("try"), { force: true }) } catch (e) { locked = ["EACCES", "EPERM", "EROFS"].includes(e.code) } if (locked) app.setPath("userData", path.join(os.tmpdir(), NAME + " " + process.pid));

/* ---- files: never half written, and notes always with older copies ---- */
const read = f => { try { return JSON.parse(fs.readFileSync(f, "utf8")) } catch (_) { return null } };
function write(f, text) { const t = f + ".new", h = fs.openSync(t, "w"); try { fs.writeFileSync(h, text); fs.fsyncSync(h) } finally { fs.closeSync(h) } fs.renameSync(t, f) }
const conf = read(at("config.json")) || {}, remember = o => { Object.assign(conf, o); try { write(at("config.json"), JSON.stringify(conf, null, 1)) } catch (_) { } };
const OLD = at("Older copies"), stamp = d => d.toLocaleString("sv-SE").replace(/:/g, "."), KEPT = { notes: n => Array.isArray(n?.tabs) && Array.isArray(n?.marks), characters: n => Array.isArray(n?.list), music: n => Array.isArray(n?.fav) && Array.isArray(n?.off), game: n => Array.isArray(n?.log) }, lastCopy = {};
const olds = k => { try { return fs.readdirSync(OLD).filter(f => f.startsWith(k + " ") && f.endsWith(".json")).sort() } catch (_) { return [] } };
function loadKept(k) {         /* a damaged file is put aside, and the newest good copy is used */
  const F = at(k + ".json"); if (!fs.existsSync(F)) return null; const n = read(F); if (KEPT[k](n)) return n;
  try { fs.mkdirSync(OLD, { recursive: true }); fs.copyFileSync(F, path.join(OLD, `damaged ${k} ${stamp(new Date())}.json`)) } catch (_) { } for (const f of olds(k).reverse()) { const o = read(path.join(OLD, f)); if (KEPT[k](o)) return o } return null;
}
function keep(k, text) {
  if (!KEPT[k](JSON.parse(text))) throw new Error("not " + k); const F = at(k + ".json");
  if (fs.existsSync(F) && Date.now() - (lastCopy[k] || 0) > 10 * 60000) { fs.mkdirSync(OLD, { recursive: true }); fs.copyFileSync(F, path.join(OLD, `${k} ${stamp(new Date())}.json`)); lastCopy[k] = Date.now(); const all = olds(k); for (const f of all.slice(0, Math.max(0, all.length - 40))) fs.unlinkSync(path.join(OLD, f)) } write(F, text); return true;
}
function saveNotes(text, page) { keep("notes", text); if (page) try { const f = copyFile(); fs.mkdirSync(path.dirname(f), { recursive: true }); write(f, page) } catch (_) { } return true }
const MINE = "The reader app writes this copy by itself";
const papers = () => conf.notesDir && fs.existsSync(conf.notesDir) ? conf.notesDir : path.join(app.getPath("documents"), "Game Night Desk notes");
function copyFile() {         /* the copy that can be read without the app; a file of somebody else is left alone */
  const dir = papers(); let f = path.join(dir, "My Notes.html"); try { if (fs.existsSync(f) && !fs.readFileSync(f, "utf8").includes(MINE)) f = path.join(dir, "My Notes (Game Night Desk).html") } catch (_) { } return f;
}

/* ---- a character as a PDF: the page has put its three sheets into #print ---- */
let lastPdf = "";
async function savePdf(name) {
  const n = String(name).replace(/[\\/:*?"<>|\x00-\x1f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Character", dir = conf.pdfDir && fs.existsSync(conf.pdfDir) ? conf.pdfDir : papers(); fs.mkdirSync(dir, { recursive: true });
  const r = await dialog.showSaveDialog(win, { title: "Save the character sheet", defaultPath: path.join(dir, n + ".pdf"), filters: [{ name: "PDF", extensions: ["pdf"] }] }); if (r.canceled || !r.filePath) return null; const f = /\.pdf$/i.test(r.filePath) ? r.filePath : r.filePath + ".pdf";
  fs.writeFileSync(f, await win.webContents.printToPDF({ preferCSSPageSize: true, printBackground: true })); lastPdf = f; remember({ pdfDir: path.dirname(f) }); return { file: path.basename(f) };
}

/* ---- looking through folders. A drive that does not answer (a network drive whose computer is off, a disk that sleeps) must not stop the app: nothing here waits for long, and after five seconds what was found until then counts ---- */
const inTime = (p, ms, other) => Promise.race([Promise.resolve(p).catch(() => other), new Promise(r => setTimeout(r, ms, other))]), SKIP = /^(\.|node_modules$|Windows$|Program Files|\$|System Volume|AppData$|Library$)/i;
const near = () => { let d = path.dirname(process.env.APPIMAGE || process.env.PORTABLE_EXECUTABLE_FILE || process.execPath); if (mac) d = path.resolve(d, "../../.."); return [d, path.dirname(d)] }, own = k => { try { return app.getPath(k) } catch (_) { return null } };
async function drives() {
  if (windows) return (await Promise.all("DEFGHIJKLMNOPQRSTUVWXYZ".split("").map(l => l + ":\\").map(d => inTime(fs.promises.access(d).then(() => d), 1200, null)))).filter(Boolean); const u = os.userInfo().username, out = [];
  for (const r of mac ? ["/Volumes"] : ["/run/media/" + u, "/media/" + u, "/media", "/mnt"]) for (const e of await inTime(fs.promises.readdir(r), 1200, [])) out.push(path.join(r, e)); return out;
}
async function walk(D, see) {         /* D: [folder, how deep]. see(folder, what is in it) is asked for every one, and says true if there is no need to go deeper */
  const seen = new Set(), end = Date.now() + 5000; const look = async (d, deep) => {
    if (!d || Date.now() > end) return; const r = await inTime(fs.promises.realpath(d), 1500, null); if (!r || seen.has(r)) return; seen.add(r); const L = await inTime(fs.promises.readdir(r, { withFileTypes: true }), 1500, []); if (see(r, L) || !deep) return; let n = 0;
    for (const e of L) if ((e.isDirectory() || e.isSymbolicLink()) && !SKIP.test(e.name) && n++ < 300) await look(path.join(r, e.name), deep - 1) }; for (const [d, n] of D) await look(d, n);
}

/* ---- the rulebook: a PDF of the user, found by its name in the usual places or chosen by hand. It stays where it is ---- */
const DATA = path.join(__dirname, "data"), offered = new Set(), device = d => { try { return windows ? path.parse(path.resolve(d)).root.toLowerCase() : fs.statSync(d).dev } catch (_) { return 0 } };
const isPdf = f => { try { const h = fs.openSync(f, "r"), b = Buffer.alloc(5); try { fs.readSync(h, b, 0, 5, 0) } finally { fs.closeSync(h) } return b.toString("latin1") === "%PDF-" } catch (_) { return false } };
const isRules = f => /\.pdf$/i.test(f) && /cyberpunk|^rtg|^cpr/i.test(f) && /^(cyberpunk(red)?)?(core)?(rule)?(book)?(digital)?(edition)?$/.test(plainName(f)) && /red|core|rulebook|cpr/i.test(f);
async function findBook() {
  const out = [], links = []; await walk([...["desktop", "documents", "downloads"].map(k => [own(k), 3]), ...[...near(), ...await drives()].map(d => [d, 1])], (r, L) => { for (const e of L) if (isRules(e.name)) { const f = path.join(r, e.name); if (e.isFile()) { if (isPdf(f)) out.push(f) } else if (e.isSymbolicLink()) links.push(f) } });
  for (const f of links) if (await inTime(fs.promises.stat(f).then(s => s.isFile()), 1500, false) && isPdf(f)) out.push(f);         /* a link to the book counts too */
  out.forEach(f => offered.add(f)); return out.slice(0, 5);
}
async function pickBook() { const r = await dialog.showOpenDialog(win, { title: "Choose your rulebook", properties: ["openFile"], filters: [{ name: "PDF", extensions: ["pdf"] }], defaultPath: app.getPath("documents") }); if (r.canceled || !r.filePaths[0]) return null; offered.add(r.filePaths[0]); return r.filePaths[0] }
const shown = f => ({ file: path.basename(f), path: f, url: pathToFileURL(f).href });
function useBook(f) { if (!offered.has(f)) return { error: "Please choose the file again." }; if (!isPdf(f)) return { error: "That file is not a PDF." }; remember({ pdf: f }); return { ok: true, pdf: shown(f) } }
const book = () => { const f = conf.pdf, here = !!f && fs.existsSync(f); return { dir: DATA, night: true, url: pathToFileURL(DATA + path.sep).href, pdf: here ? shown(f) : null, lost: f && !here ? f : "" } };

/* ---- expansion books as PDF files: looked for in the usual places by their names, or added by hand. Files with other names are never listed., and those the user has taken out: these only come back when they are added by hand ---- */
const plainName = f => path.basename(String(f)).toLowerCase().replace(/\.pdf$/, "").replace(/^rtg[-_ ]*(cpred|cpr|cx|cp)?[-_ ]*(dlc[-_ ]*)?/, "").replace(/[-_ ]*v?\d+(\.\d+)+$/, "").replace(/[^a-z0-9]/g, "");
const MORE_NAMES = /blackchrome|dangergal|interfacered|nightcity2045|streetstories|talesofthered|hopereborn|edgerunnersmission|hotpursuit|toggle.?stemple|elflinesonline|cyberpunkred.*(jumpstart|easymode|expansion|dlc)/, NOT_MORE = /core(rule)?book(digital)?$|cyberpunkredcore|corebook.*digital|^cyberpunkred$|(?<!scream)sheet|atlas|maps?$|token|errata/;
const isMore = (dir, f) => /\.pdf$/i.test(f) && !NOT_MORE.test(plainName(f)) && (/^rtg[-_ ]*(cpr|cpred|cx)[-_ ]/i.test(f) || MORE_NAMES.test(plainName(f)) || /^(cyberpunk.*)?(expansion books?|expansions?|dlcs?)$/i.test(path.basename(dir)));
const moreTitle = f => path.basename(f).replace(/\.pdf$/i, "").replace(/^RTG[-_ ]*(CPRed|CPR|CX|CP)?[-_ ]*(DLC[-_ ]*)?/i, "").replace(/[-_ ]*v?\d+(\.\d+)+$/i, "").replace(/[_-]+/g, " ").replace(/([a-z])([A-Z0-9])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").replace(/(\d)([A-Z][a-z])/g, "$1 $2").replace(/([a-z])ofthe(?= [A-Z])/g, "$1 of the").replace(/([a-z]{3})(?<!o)(of|(?<=[^aio])the|(?<=[^uc][^ouck]s)and)(?= [A-Z])/g, "$1 $2").replace(/\s+/g, " ").trim() || path.basename(f);         /* the last two: small words that hang on the one before, like in "DaysofRain" */
const listed = new Set();
async function findMore(ready, taken) {
  const names = L => new Set((Array.isArray(L) ? L : []).map(plainName)), have = names(ready), gone = names(taken), off = new Set(conf.moreOff || []), out = [], links = [];
  const put = f => { const k = plainName(f); if (have.has(k) || off.has(f)) return; have.add(k); listed.add(f); out.push({ id: "pdf:" + k, file: path.basename(f), path: f, title: moreTitle(f), group: "My own books", about: "", pages: 0, secs: 0, url: pathToFileURL(f).href }) };
  for (const f of conf.more || []) if (await inTime(fs.promises.access(f).then(() => true), 1500, false)) put(f);
  await walk([[conf.pdf && path.dirname(conf.pdf), 1], ...near().map(d => [d, 1]), ...["desktop", "documents", "downloads"].map(k => [own(k), 3]), ...(await drives()).map(d => [d, 1])], (r, L) => { for (const e of L) if (isMore(r, e.name) && !gone.has(plainName(e.name))) e.isFile() ? put(path.join(r, e.name)) : e.isSymbolicLink() && links.push(path.join(r, e.name)) });
  for (const f of links) if (await inTime(fs.promises.stat(f).then(s => s.isFile()), 1500, false)) put(f);         /* a link to a book counts too */
  return out.sort((a, b) => a.title.localeCompare(b.title));
}
async function addMore() {
  const r = await dialog.showOpenDialog(win, { title: "Add expansion books", properties: ["openFile", "multiSelections"], filters: [{ name: "PDF", extensions: ["pdf"] }], defaultPath: app.getPath("desktop") }); if (r.canceled || !r.filePaths.length) return null;
  remember({ more: [...new Set([...(conf.more || []), ...r.filePaths])], moreOff: (conf.moreOff || []).filter(f => !r.filePaths.includes(f)) }); return r.filePaths[0];
}
const hideMore = f => listed.has(f) && remember({ more: (conf.more || []).filter(x => x !== f), moreOff: [...new Set([...(conf.moreOff || []), String(f)])] });

/* ---- the PDF engine (ui/pdf.js), and the PDFs from the list and the rulebook. The page itself can't read files, and gets no other ones ---- */
const engine = () => { const f = (...n) => fs.promises.readFile(path.join(__dirname, "ui", ...n)); return Promise.all([f("pdfium", "pdfium.js"), f("text.js"), f("pdfwork.js"), f("pdfium", "pdfium.wasm")]).then(([a, b, c, d]) => ({ engine: String(a), text: String(b), work: String(c), wasm: Uint8Array.from(d) })) };
const readPdf = f => listed.has(String(f)) || f && f === conf.pdf ? fs.promises.readFile(String(f)).then(b => new Uint8Array(b.buffer, b.byteOffset, b.length)).catch(() => null) : null;

/* ---- the music: a folder of the user. Chosen in the app, or one with "music" in its name beside the notes or beside the rulebook ---- */
const isDir = d => { try { return fs.statSync(d).isDirectory() } catch (_) { return false } }; let looking = null;
async function musicDir() {
  if (conf.music) return isDir(conf.music) ? conf.music : null; const b = conf.pdf && path.dirname(conf.pdf);
  for (const d of new Set([papers(), b && path.dirname(b), b, ...near()].filter(Boolean))) { let L = []; try { L = fs.readdirSync(d) } catch (_) { } for (const n of L) if (/music|soundtrack/i.test(n) && isDir(path.join(d, n)) && await Songs.any(path.join(d, n))) return path.join(d, n) } return null;
}
async function cover(data, name) {         /* a small copy of the picture inside the songs */
  const i = nativeImage.createFromBuffer(data), s = i.getSize(), f = at("Covers", name + ".jpg"); if (i.isEmpty()) throw new Error("no picture"); fs.mkdirSync(at("Covers"), { recursive: true });
  await fs.promises.writeFile(f, (Math.min(s.width, s.height) > 520 ? i.resize({ ...(s.width < s.height ? { width: 520 } : { height: 520 }), quality: "best" }) : i).toJPEG(88)); return f;
}
const music = () => looking ||= (async () => {
  const dir = await musicDir(); if (!dir) return { dir: conf.music || "", missing: !!conf.music, songs: [], albums: [] };
  const old = read(at("songs.json")), r = await Songs.look(dir, old, cover); try { const t = JSON.stringify(r.keep); if (t !== JSON.stringify(old)) write(at("songs.json"), t) } catch (_) { } return { dir, songs: r.songs, albums: r.albums };
})().finally(() => looking = null);
async function pickMusic() {
  const r = await dialog.showOpenDialog(win, { title: "Choose the folder with your music", properties: ["openDirectory"], defaultPath: isDir(conf.music) ? conf.music : app.getPath("music") }); if (r.canceled || !r.filePaths[0]) return null;
  if (!await Songs.any(r.filePaths[0])) return { error: "There are no songs in that folder." }; await looking?.catch(() => { }); remember({ music: r.filePaths[0] }); return music();
}

/* ---- Linux: one file that runs anywhere. If the user wants it, it moves in: app menu, desktop icon, and "Remove" in the menu of the icon ---- */
const ID = "game-night-desk", share = process.env.XDG_DATA_HOME || path.join(os.homedir(), ".local", "share"), LIVES = path.join(share, ID), PROGRAM = path.join(LIVES, NAME + ".AppImage"), ICON = path.join(share, "icons", "hicolor", "512x512", "apps", ID + ".png"), MENU = path.join(share, "applications", ID + ".desktop");
const onDesktop = () => path.join(app.getPath("desktop"), ID + ".desktop"), quoted = f => '"' + f.replace(/(["`$\\])/g, "\\$1").replace(/%/g, "%%") + '"';
async function moveIn(from) {
  await fs.promises.mkdir(LIVES, { recursive: true }); await fs.promises.copyFile(from, PROGRAM + ".new"); await fs.promises.chmod(PROGRAM + ".new", 0o755); await fs.promises.rename(PROGRAM + ".new", PROGRAM); fs.mkdirSync(path.dirname(ICON), { recursive: true }); fs.writeFileSync(ICON, fs.readFileSync(path.join(__dirname, "icon.png"))); fs.mkdirSync(path.dirname(MENU), { recursive: true });
  const t = `[Desktop Entry]\nType=Application\nName=${NAME}\nComment=Characters, dice, fights and tables for your game night\nExec=${quoted(PROGRAM)}\nIcon=${ICON}\nTerminal=false\nCategories=Game;\nStartupWMClass=${ID}\nActions=remove;\n\n[Desktop Action remove]\nName=Remove from this computer\nExec=${quoted(PROGRAM)} --remove\n`; write(MENU, t); fs.chmodSync(MENU, 0o755); if (fs.existsSync(app.getPath("desktop"))) { write(onDesktop(), t); fs.chmodSync(onDesktop(), 0o755) }
}
const sum = f => require("crypto").createHash("sha1").update(fs.readFileSync(f)).digest("hex");
let fresh = null;         /* not installed yet, and the first window comes now: it asks there. {old: there is an older one} */
async function install(yes) { const from = process.env.APPIMAGE; if (!fresh || !from) return {}; fresh = null; if (!yes) { remember({ stay: from }); return {} } try { await moveIn(from); return { ok: true } } catch (e) { return { error: String(e.message) } } }
async function linux() {         /* true: the app starts now */
  const from = process.env.APPIMAGE; if (process.platform !== "linux" || !from) return true; const box = o => dialog.showMessageBox({ title: NAME, noLink: true, cancelId: 1, defaultId: 0, ...o });
  if (process.argv.includes("--remove")) { const r = await box({ type: "question", buttons: ["Remove", "Cancel"], message: `Remove ${NAME} from this computer?`, detail: "Your notes, highlights and characters stay." }); if (r.response === 0) for (const f of [MENU, onDesktop(), ICON, PROGRAM]) fs.rmSync(f, { force: true }); return false }
  if (path.resolve(from) === PROGRAM || conf.stay === from) return true; const old = fs.existsSync(PROGRAM); if (old && fs.statSync(PROGRAM).size === fs.statSync(from).size && sum(PROGRAM) === sum(from)) return true; if (!read(at("state.json"))?.ck) { fresh = { old }; return true }
  const r = await box({ type: "question", buttons: [old ? "Update" : "Install", "Just start it"], message: old ? `Update the installed ${NAME}?` : `Install ${NAME} on this computer?`, detail: "It moves into your home folder and gets an icon in the app menu and on the desktop. Your notes and characters are not touched.", checkboxLabel: "Don’t ask again" });
  if (r.response === 0) try { await moveIn(from) } catch (e) { await box({ type: "error", buttons: ["OK"], message: "Installing did not work.", detail: String(e.message) + "\n\nThe app starts anyway." }) } else if (r.checkboxChecked) remember({ stay: from }); return true;
}

/* ---- what this computer can do (ui/check.js asks, and picks one of three levels) ---- */
function facts() { let free = 0; try { const s = fs.statfsSync(HOME); free = s.bavail * s.bsize } catch (_) { } return { cpu: os.cpus()[0]?.model || "", threads: os.cpus().length, memory: os.totalmem(), free, away: false, install: fresh } }

/* ---- window ---- */
let win = null, saved = false, awake = -1, crashes = 0; if (conf.simple || process.argv.includes("--simple")) app.disableHardwareAcceleration();
function open() {
  const w = conf.window || {}, on = w.width && screen.getAllDisplays().some(d => w.x < d.bounds.x + d.bounds.width - 80 && w.x + w.width > d.bounds.x + 80 && w.y >= d.bounds.y - 10 && w.y < d.bounds.y + d.bounds.height - 60);
  win = new BrowserWindow({ width: w.width || 1500, height: w.height || 940, ...(on ? { x: w.x, y: w.y } : {}), minWidth: 560, minHeight: 480, show: false, backgroundColor: "#0a0c0f", title: NAME, icon: mac ? undefined : path.join(__dirname, "icon.png"), autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, plugins: true, backgroundThrottling: false } });
  if (!process.env.DESK_HIDDEN) { if (w.max !== false) win.maximize(); win.once("ready-to-show", () => win.show()) }          /* maximize() shows the window too */ saved = false;
  win.webContents.on("will-navigate", (e, u) => { if (u !== win.webContents.getURL()) e.preventDefault() }); win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.on("close", e => { if (!win.isDestroyed()) { const b = win.getNormalBounds(); remember({ window: { ...b, max: win.isMaximized() } }) } if (saved) return; e.preventDefault(); win.webContents.send("flush"); setTimeout(shut, 2500) }); win.on("closed", () => win = null);
  win.webContents.on("render-process-gone", (e, d) => { if (d.reason !== "clean-exit" && ++crashes < 4) win?.reload() }); win.loadFile(path.join(__dirname, "ui", "index.html"));
}
const shut = () => { if (!win || saved) return; saved = true; win.close() };
if (locked) app.whenReady().then(async () => { await dialog.showMessageBox({ type: "error", title: NAME, message: "The app may not write into its own folder.", detail: `Your characters and notes could not be saved, so it stops here.\n\nThe folder: ${HOME}\n\nAllow writing in that folder, or start the app as the person it belongs to. Then open the app again.` }); app.exit(1) }); else if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on("second-instance", () => { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus() });
  app.on("child-process-gone", (e, d) => { if (d.type !== "GPU" || d.reason === "clean-exit") return; win?.webContents.send("graphics"); if (++crashes === 3 && !conf.simple) { remember({ simple: true }); app.relaunch(); win?.webContents.send("flush"); setTimeout(() => app.exit(0), 900) } });         /* a graphics driver that keeps failing: start again without it */
  app.on("window-all-closed", () => app.quit());
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(mac ? Menu.buildFromTemplate([{ role: "appMenu" }, { role: "editMenu" }, { role: "windowMenu" }]) : null); const s = session.defaultSession; s.setPermissionRequestHandler((w, p, ok) => ok(false)); s.webRequest.onBeforeRequest({ urls: ["http://*/*", "https://*/*", "ws://*/*", "wss://*/*"] }, (d, go) => go({ cancel: true }));         /* the app never goes online */
    const mine = f => (e, ...a) => { if (e.senderFrame !== win?.webContents.mainFrame) throw new Error("no"); return f(...a) }, on = (n, f) => ipcMain.handle(n, mine(f));
    on("load", () => ({ notes: loadKept("notes"), people: loadKept("characters"), music: loadKept("music"), game: loadKept("game"), state: read(at("state.json")), book: book(), notesFile: copyFile(), version: app.getVersion() })); on("notes", saveNotes); on("people", t => keep("characters", t)); on("saveMusic", t => keep("music", t)); on("saveGame", t => keep("game", t)); on("music", music); on("pickMusic", pickMusic); on("pdf", savePdf); on("openPdf", () => { if (lastPdf) shell.openPath(lastPdf) }); on("copy", t => clipboard.writeText(String(t))); on("full", () => win.setFullScreen(!win.isFullScreen())); on("window", () => { if (win.isFullScreen()) win.setFullScreen(false) });
    on("state", t => { JSON.parse(t); write(at("state.json"), t) }); on("find", findBook); on("more", findMore); on("addMore", addMore); on("hideMore", hideMore); on("engine", engine); on("readPdf", readPdf); on("use", f => useBook(String(f))); on("flushed", shut); on("facts", facts); on("level", n => remember({ level: [0, 1, 2].includes(n) ? n : 2 })); on("soft", () => remember({ simple: true })); on("install", yes => install(!!yes)); on("folder", () => { const f = copyFile(); fs.existsSync(f) ? shell.showItemInFolder(f) : shell.openPath(HOME) });
    on("pick", pickBook);
    on("awake", v => { if (v && awake < 0) awake = powerSaveBlocker.start("prevent-app-suspension"); if (!v && awake >= 0) { powerSaveBlocker.stop(awake); awake = -1 } }); if (!await linux()) return app.quit(); open(); powerMonitor.on("resume", () => win?.webContents.send("graphics")); app.on("activate", () => { if (!win) open() });
  });
}
