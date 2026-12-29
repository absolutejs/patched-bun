// Run only against disposable local services. No cloud credentials required.
import assert from "node:assert/strict";
import { RedisClient, S3Client, SQL } from "bun";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const host = "127.0.0.1";
const payload = "héllo".repeat(20000);
const dir = mkdtempSync(join(tmpdir(), "bun-tls-"));
try {
  const key = join(dir, "key.pem");
  const cert = join(dir, "cert.pem");
  execFileSync(
    "openssl",
    [
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      key,
      "-out",
      cert,
      "-days",
      "1",
      "-subj",
      "/CN=localhost",
      "-addext",
      "subjectAltName=IP:127.0.0.1",
    ],
    { stdio: "ignore" },
  );
  const ca = readFileSync(cert);
  using secure = Bun.serve({
    hostname: host,
    port: 0,
    tls: { key: readFileSync(key), cert: ca },
    fetch() {
      return new Response("secure");
    },
  });
  const response = await fetch(secure.url, { tls: { ca } });
  assert.equal(await response.text(), "secure");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
console.log("TLS certificate verification passed");

let uploaded;
const requests = [];
using server = Bun.serve({
  hostname: host,
  port: 0,
  async fetch(request, server) {
    const path = new URL(request.url).pathname;
    if (path === "/socket" && server.upgrade(request)) return;
    if (path === "/stream") {
      return new Response(
        new ReadableStream({
          async start(controller) {
            for (const chunk of ["first", payload, "last"]) {
              controller.enqueue(new TextEncoder().encode(chunk));
              await Bun.sleep(5);
            }
            controller.close();
          },
        }),
      );
    }
    if (
      path === "/fixture/object.txt" &&
      request.headers.get("authorization")?.startsWith("AWS4-HMAC-SHA256 ")
    ) {
      requests.push(request.method);
      if (request.method === "PUT") {
        uploaded = await request.text();
        return new Response(null, { headers: { ETag: '"fixture"' } });
      }
      if (request.method === "GET") return new Response(uploaded);
    }
    return new Response(null, { status: 404 });
  },
  websocket: {
    message(ws, message) {
      ws.send(message);
    },
  },
});
const stream = await fetch(new URL("/stream", server.url));
assert.equal(await stream.text(), "first" + payload + "last");
const socket = new WebSocket("ws://" + host + ":" + server.port + "/socket");
try {
  const echo = await new Promise((resolve, reject) => {
    socket.onopen = () => socket.send("ping");
    socket.onmessage = (event) => resolve(event.data);
    socket.onerror = reject;
    socket.onclose = () => reject(new Error("No echo"));
  });
  assert.equal(echo, "ping");
} finally {
  socket.close();
}
console.log("HTTP streaming and WebSocket echo passed");
const client = new S3Client({
  endpoint: server.url.href,
  bucket: "fixture",
  region: "us-east-1",
  accessKeyId: "fixture",
  secretAccessKey: "fixture",
});
await client.write("object.txt", payload);
assert.equal(uploaded, payload);
assert.equal(await client.file("object.txt").text(), payload);
assert.deepEqual(requests, ["PUT", "GET"]);
console.log("S3 signed PUT and GET passed against local HTTP fixture");

if (process.argv.includes("--databases")) {
  const sql = new SQL("postgres://postgres@postgres:5432/postgres");
  try {
    await sql`CREATE TABLE probe (value text NOT NULL)`;
    await sql.begin(async (tx) => {
      await tx`INSERT INTO probe VALUES (${payload})`;
    });
    await assert.rejects(
      sql.begin(async (tx) => {
        await tx`DELETE FROM probe`;
        throw new Error("rollback");
      }),
      /rollback/,
    );
    const rows = await sql`SELECT value FROM probe`;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].value, payload);
  } finally {
    await sql.close();
  }
  const redis = new RedisClient("redis://redis:6379");
  try {
    await redis.set("probe", payload);
    assert.equal(await redis.get("probe"), payload);
    await redis.del("probe");
    assert.equal(await redis.get("probe"), null);
  } finally {
    redis.close();
  }
  console.log("PostgreSQL commit and rollback and Redis round trip passed");
}
