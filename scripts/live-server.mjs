import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import next from "next";
import pg from "pg";
import { Server } from "socket.io";

const port = Number(process.env.PORT || 3000);
const host = process.env.TOPRANK_LISTEN_HOST || "0.0.0.0";
const app = next({ dev: false, hostname: host, port });
const handle = app.getRequestHandler();
process.env.TOPRANK_LIVE_SECRET = randomBytes(32).toString("hex");
await app.prepare();
function configuredUrl(value, setting) {
  try {
    return new URL(value);
  } catch {
    // A native URL error includes the unparsed input, which can contain credentials.
    throw new Error("Invalid " + setting + " configuration.");
  }
}
const origin = configuredUrl(process.env.APP_URL || "http://localhost:" + port, "APP_URL").origin;
const server = createServer(handle);
const io = new Server(server, {
  transports: ["websocket"], serveClient: false, maxHttpBufferSize: 2048,
  connectTimeout: 6000, perMessageDeflate: false,
  allowRequest(req, done) {
    done(null, req.headers.origin === origin && /(?:^|;\s*)toprank_session=[a-zA-Z0-9_-]{43}(?:;|$)/.test(req.headers.cookie || ""));
  },
});

// Use the same account, session and consent checks as normal pages. Never
// accept room names or account IDs from clients. Only send refresh signals.
async function viewer(cookie) {
  const res = await fetch("http://127.0.0.1:" + port + "/api/live/session", {
    headers: { cookie, "x-toprank-internal": process.env.TOPRANK_LIVE_SECRET },
    signal: AbortSignal.timeout(5000), redirect: "error",
  });
  if (!res.ok) return null;
  return (await res.json()).id;
}
io.use(async (socket, done) => {
  try {
    const id = await viewer(socket.request.headers.cookie);
    if (id) { socket.data.id = id; return done(); }
  } catch { /* The client can still refresh over HTTP. */ }
  done(new Error("Please sign in again."));
});
io.on("connection", socket => {
  socket.join("user/" + socket.data.id);
  socket.onAny(() => socket.disconnect(true));
  const check = setInterval(async () => {
    const user = await viewer(socket.request.headers.cookie).catch(() => null);
    if (user !== socket.data.id) socket.disconnect(true);
  }, 120000);
  socket.on("disconnect", () => clearInterval(check));
});

let stopping = false, listener, reconnect, retry = 1000;
async function listen() {
  if (stopping || !process.env.DATABASE_URL) return;
  let db;
  try {
    const url = new URL(process.env.DATABASE_URL);
    if (!url.searchParams.has("sslmode")) url.searchParams.set("sslmode", "require");
    if (!url.searchParams.has("uselibpqcompat")) url.searchParams.set("uselibpqcompat", "true");
    db = new pg.Client({ connectionString:url.toString(), connectionTimeoutMillis:8000, keepAlive:true });
  } catch {
    process.stderr.write("Live updates could not start. Check the database configuration.\n");
    return;
  }
  listener = db;
  let ended = false;
  function retryLater() {
    if (ended || stopping) return;
    ended = true;
    void db.end().catch(() => {});
    reconnect = setTimeout(listen, retry);
    retry = Math.min(retry*2, 60000);
  }
  db.on("error", retryLater);
  db.on("end", retryLater);
  db.on("notification", ({payload}) => {
    if (payload === "ranking") io.emit("ranking");
    else if (payload?.startsWith("user/")) io.to(payload).emit("inbox");
  });
  try {
    await db.connect();
    await db.query("LISTEN toprank_update");
    retry = 1000;
    io.emit("inbox");
  } catch { retryLater(); }
}
server.listen(port, host, () => void listen());
async function stop() {
  if (stopping) return;
  stopping = true;
  clearTimeout(reconnect);
  setTimeout(() => process.exit(0), 10000).unref();
  await Promise.allSettled([listener?.end(), io.close()]);
  await app.close();
  process.exit(0);
}
process.once("SIGTERM", stop);
process.once("SIGINT", stop);
