import * as sqlite from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
const database = new sqlite.DatabaseSync(
  join(process.env.DATA_DIR || "data", "club.sqlite"),
  { readOnly: true },
);
const directory = process.env.BACKUP_DIR || "backups";
mkdirSync(directory, { recursive: true });
const destination = join(
  directory,
  "club-" + new Date().toISOString().replace(/[:.]/g, "-") + ".sqlite",
);
// node:sqlite gained backup() after 22.13, the oldest Node this app supports.
// VACUUM INTO writes the same consistent copy while the app keeps running.
if (sqlite.backup) await sqlite.backup(database, destination);
else database.prepare("VACUUM INTO ?").run(destination);
database.close();
console.log("Backup saved to " + destination);
