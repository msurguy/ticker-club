// Browser stand-in for node:sqlite's DatabaseSync, backed by sql.js (SQLite
// compiled to WebAssembly). Only the demo build uses it: see vite.config.js.
let SQL = null,
  saved = null;
export function provideSqlJs(sqlJs, bytes) {
  SQL = sqlJs;
  saved = bytes;
}
export let current = null;
const clean = (params) => params.map((p) => (p === undefined ? null : p));
export class DatabaseSync {
  constructor() {
    if (!SQL) throw Error("sql.js is not loaded yet.");
    try {
      this.db = saved ? new SQL.Database(saved) : new SQL.Database();
    } catch {
      this.db = new SQL.Database();
    }
    current = this;
  }
  exec(sql) {
    this.db.exec(sql);
  }
  // Statements are prepared per call, so exporting the database (which frees
  // open statements in sql.js) never invalidates one held by the server code.
  prepare(sql) {
    const db = this.db,
      rows = (params, first) => {
        const st = db.prepare(sql);
        try {
          st.bind(clean(params));
          const out = [];
          while (st.step()) {
            out.push(st.getAsObject());
            if (first) break;
          }
          return out;
        } finally {
          st.free();
        }
      };
    return {
      get: (...p) => rows(p, true)[0],
      all: (...p) => rows(p, false),
      run: (...p) => {
        db.run(sql, clean(p));
        return {
          changes: db.getRowsModified(),
          lastInsertRowid: db.exec("SELECT last_insert_rowid()")[0].values[0][0],
        };
      },
    };
  }
  export() {
    return this.db.export();
  }
}
