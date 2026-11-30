// The GitHub Pages demo has no server, so it runs the real server code
// (server/api.mjs) inside the browser. SQLite runs as WebAssembly via sql.js
// and the database is saved to localStorage after every request, so a
// visitor's family, trades and lessons survive a refresh.
import initSqlJs from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import { provideSqlJs, current } from "./sqlite.js";

const DB_KEY = "tc-demo-db",
  SESSION_KEY = "tc-demo-session";

const store = {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key, value) {
    try {
      if (value == null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {}
  },
};
const toBase64 = (bytes) => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const fromBase64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

let ready = null;
function boot() {
  return (ready ??= (async () => {
    const SQL = await initSqlJs({ locateFile: () => wasmUrl });
    let bytes = null;
    try {
      const saved = store.get(DB_KEY);
      if (saved) bytes = fromBase64(saved);
    } catch {}
    provideSqlJs(SQL, bytes);
    return (await import("../../server/api.mjs")).api;
  })());
}
let saveTimer = 0;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      store.set(DB_KEY, toBase64(current.export()));
    } catch {}
  }, 150);
}
export function resetDemo() {
  store.set(DB_KEY, null);
  store.set(SESSION_KEY, null);
  location.hash = "";
  location.reload();
}
export async function demoApi(path, body) {
  const api = await boot(),
    post = body !== undefined,
    token = store.get(SESSION_KEY),
    text = post ? JSON.stringify(body) : "",
    req = {
      url: "/api/" + path,
      method: post ? "POST" : "GET",
      headers: { host: location.host, cookie: token ? "club=" + token : "" },
      async *[Symbol.asyncIterator]() {
        if (text) yield text;
      },
    };
  let status = 200,
    payload = "";
  const res = {
    setHeader(name, value) {
      if (name.toLowerCase() !== "set-cookie") return;
      const match = /^club=([^;]*)/.exec(value);
      store.set(SESSION_KEY, match && !/Max-Age=0/.test(value) ? match[1] : null);
    },
    writeHead(code) {
      status = code;
    },
    end(data = "") {
      payload = data;
    },
  };
  await api(req, res);
  persist();
  const data = JSON.parse(payload || "{}");
  if (status >= 400) throw Error(data.error || "Please try again.");
  return data;
}
