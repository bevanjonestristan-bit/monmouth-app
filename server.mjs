import { createReadStream, existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const root = import.meta.dirname;
const dataRoot = process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || root;
const databasePath = join(dataRoot, "db.json");
const port = Number.parseInt(process.env.PORT || "5173", 10);
const host = process.env.HOST || "0.0.0.0";
const publicHost = host === "0.0.0.0" ? "127.0.0.1" : host;

const emptyState = {
  currentUserId: null,
  selectedFriendId: null,
  users: [],
  messages: {},
};

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

createServer(async (request, response) => {
  setCorsHeaders(response);

  if (request.method === "OPTIONS") {
    response.writeHead(204);
    response.end();
    return;
  }

  const url = new URL(request.url || "/", `http://${publicHost}:${port}`);

  if (url.pathname === "/api/state" && request.method === "GET") {
    sendJson(response, await readDatabase());
    return;
  }

  if (url.pathname === "/api/state" && request.method === "POST") {
    const nextState = await readJsonBody(request);
    await writeDatabase({
      ...emptyState,
      ...nextState,
      currentUserId: null,
      selectedFriendId: null,
      users: Array.isArray(nextState.users) ? nextState.users : [],
      messages: nextState.messages && typeof nextState.messages === "object" ? nextState.messages : {},
    });
    sendJson(response, { ok: true });
    return;
  }

  const requested = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const filePath = normalize(join(root, requested));

  if (!filePath.startsWith(root) || !existsSync(filePath)) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
    return;
  }

  response.writeHead(200, { "Content-Type": types[extname(filePath)] || "application/octet-stream" });
  createReadStream(filePath).pipe(response);
}).listen(port, host, () => {
  console.log(`The Monmouth App is running at http://${publicHost}:${port}`);
});

async function readDatabase() {
  try {
    const saved = JSON.parse(await readFile(databasePath, "utf-8"));
    return { ...emptyState, ...saved };
  } catch {
    await writeDatabase(emptyState);
    return structuredClone(emptyState);
  }
}

async function writeDatabase(state) {
  await mkdir(dataRoot, { recursive: true });
  await writeFile(databasePath, `${JSON.stringify(state, null, 2)}\n`);
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
    });
    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (error) {
        reject(error);
      }
    });
    request.on("error", reject);
  });
}

function sendJson(response, data) {
  response.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(data));
}

function setCorsHeaders(response) {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
}
