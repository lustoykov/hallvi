// Hallvi's confinement check and the path Pi's file tools actually open must
// agree on every input: a spelling Pi resolves and Hallvi does not is a way
// out of the workspace. Pi's resolver is not exported, so the test imports
// the file the tools themselves import.
import { resolveToCwd } from "../../../node_modules/@earendil-works/pi-coding-agent/dist/core/tools/path-utils.js";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, sep } from "node:path";
import { afterAll, expect, it } from "vitest";

import {
  confinementProblem,
  piToolPath,
} from "../../../src/server/pi-workspace";

const scratch = realpathSync(mkdtempSync(join(tmpdir(), "hv-confinement-")));
const root = join(scratch, "workspace");
const outside = join(scratch, "hallvi.env");
mkdirSync(join(root, "src"), { recursive: true });
writeFileSync(join(root, "notes.txt"), "inside\n");
writeFileSync(outside, "TOKEN=outside\n");
symlinkSync(outside, join(root, "link-out"));
symlinkSync(scratch, join(root, "dir-out"));
symlinkSync(join(root, "notes.txt"), join(root, "link-in"));

afterAll(() => rmSync(scratch, { recursive: true, force: true }));

/** What the operating system opens for a path: links followed. */
function opened(path: string): string {
  if (existsSync(path)) return realpathSync(path);
  const parent = dirname(path);
  return parent === path ? path : join(opened(parent), basename(path));
}

const cases: Array<[input: string, inside: boolean]> = [
  ["notes.txt", true],
  ["src/../notes.txt", true],
  ["new/file.txt", true],
  ["with space.txt", true],
  [join(root, "notes.txt"), true],
  [outside, false],
  ["/etc/hosts", false],
  ["../hallvi.env", false],
  ["src/../../hallvi.env", false],
  ["~", false],
  ["~/.ssh/id_ed25519", false],
  ["@notes.txt", true],
  ["@../hallvi.env", false],
  ["@~/.ssh/id_ed25519", false],
  [`file://${join(root, "notes.txt")}`, true],
  [`file://${outside}`, false],
  [`@file://${outside}`, false],
  ["file:///etc/passwd", false],
  ["link-in", true],
  ["link-out", false],
  ["dir-out/hallvi.env", false],
];

it.each(cases)("%s: inside %s, as Pi opens it", (input, inside) => {
  expect(piToolPath(root, input)).toBe(resolveToCwd(input, root));
  const target = opened(resolveToCwd(input, root));
  expect(target === root || target.startsWith(root + sep)).toBe(inside);
  expect(confinementProblem(root, input) === null).toBe(inside);
});
