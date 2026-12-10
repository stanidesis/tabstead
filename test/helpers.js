import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

// Starts a throwaway server with one user ("tester").
// Pass `dir` to reuse an existing database, `password` to change the account's.
export async function startServer({ dir: existingDir, password = "correct horse battery" } = {}) {
  const dir = existingDir || fs.mkdtempSync(path.join(os.tmpdir(), "tabstead-test-"));
  const port = await freePort();
  const child = spawn(process.execPath, [path.join(ROOT, "server", "server.js")], {
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1", TABSTEAD_DB: path.join(dir, "test.db"), TABSTEAD_USER: "tester", TABSTEAD_PASSWORD: password },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise((resolve, reject) => {
    child.stdout.on("data", (chunk) => String(chunk).includes("Tabstead server on") && resolve());
    child.once("exit", (code) => reject(new Error("server exited early with code " + code)));
  });

  const url = `http://127.0.0.1:${port}`;
  const request = async (method, route, body, token) => {
    const res = await fetch(url + route, {
      method,
      headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };

  return {
    url,
    password,
    post: (route, body, token) => request("POST", route, body, token),
    get: (route, token) => request("GET", route, undefined, token),
    dir,
    // keep: leave the database on disk so another server can open it.
    stop: async ({ keep = false } = {}) => {
      const exited = new Promise((resolve) => child.once("exit", resolve));
      child.kill();
      await exited;
      if (!keep) fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}
