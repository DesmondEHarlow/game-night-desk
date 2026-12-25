/* The only things the page may ask the program for. */
"use strict";
const { contextBridge, ipcRenderer: r } = require("electron");
const ask = n => (...a) => r.invoke(n, ...a);
contextBridge.exposeInMainWorld("desk", {
  load: ask("load"), saveNotes: ask("notes"), savePeople: ask("people"), saveMusic: ask("saveMusic"), saveGame: ask("saveGame"), music: ask("music"), pickMusic: ask("pickMusic"), savePdf: ask("pdf"), openPdf: ask("openPdf"), saveState: ask("state"), copy: ask("copy"), full: ask("full"), window: ask("window"), awake: ask("awake"), flushed: ask("flushed"), showNotes: ask("folder"), facts: ask("facts"), level: ask("level"), soft: ask("soft"), install: ask("install"), findBook: ask("find"), moreBooks: ask("more"), addMore: ask("addMore"), hideMore: ask("hideMore"), engine: ask("engine"), readPdf: ask("readPdf"), pickBook: ask("pick"), useBook: ask("use"),
  onFlush: f => r.on("flush", () => f()), onGraphics: f => r.on("graphics", () => f())
});
