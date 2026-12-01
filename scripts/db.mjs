// Starts a real PostgreSQL server (embedded binaries) for local development.
// Data persists in ./.pgdata. Usage: npm run db
import EmbeddedPostgres from "embedded-postgres";
import fs from "node:fs";

const dir = "./.pgdata";
const fresh = !fs.existsSync(dir + "/PG_VERSION");
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: "restoflow",
  password: "restoflow",
  port: 5433,
  persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
});
if (fresh) await pg.initialise();
await pg.start();
if (fresh) await pg.createDatabase("restoflow");
console.log("PostgreSQL ready on postgresql://restoflow:restoflow@localhost:5433/restoflow");
const stop = async () => { await pg.stop(); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 1 << 30);
