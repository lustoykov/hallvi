// The script reaches the server on SSH's stdin. A stand-in `ssh` runs the
// remote command through a local shell with that stdin, as sshd runs it
// through the login shell, and records its arguments.
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import { runHostCommand } from "../../../src/server/operator-execution";

let bin: string;
const host = {
  address: "203.0.113.7",
  user: "root",
  port: 22,
  privateKeyPath: "/nonexistent/id_ed25519",
  knownHostsPath: "/nonexistent/known-hosts",
};

beforeAll(() => {
  bin = mkdtempSync(join(tmpdir(), "hv-ssh-stand-in-"));
  writeFileSync(
    join(bin, "ssh"),
    `#!/bin/sh\nprintf '%s\\n' "$@" > "${bin}/argv"\nfor last; do :; done\nexec /bin/sh -c "$last"\n`,
  );
  chmodSync(join(bin, "ssh"), 0o755);
  vi.stubEnv("PATH", `${bin}:${process.env.PATH}`);
});

afterAll(() => {
  vi.unstubAllEnvs();
  rmSync(bin, { recursive: true, force: true });
});

it("runs the whole script when a command in it reads stdin", async () => {
  const script =
    "echo before\ncat >/dev/null\nread line || echo eof\necho after";
  const result = await runHostCommand(host, script);
  expect(result.output.trim().split("\n")).toEqual(["before", "eof", "after"]);
  expect(result.exitCode).toBe(0);
  // Still off the command line: the server's process list never shows it.
  expect(readFileSync(join(bin, "argv"), "utf8")).not.toContain("before");
});

it("keeps the script's exit status", async () => {
  const result = await runHostCommand(host, "cat >/dev/null\nexit 7");
  expect(result.exitCode).toBe(7);
});
