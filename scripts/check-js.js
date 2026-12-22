"use strict";

const path = require("node:path");
const { spawnSync, execFileSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const tracked = execFileSync("git", ["ls-files", "-z", "--", "*.js", "*.mjs", "*.cjs"], { cwd: root });
const files = tracked.toString("utf8").split("\0").filter(Boolean).map((file) => path.join(root, file)).sort();

let failed = false;
for (const file of files) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    failed = true;
    process.stderr.write("\n[syntax error] " + path.relative(root, file) + "\n");
    if (result.stdout) process.stderr.write(result.stdout);
    if (result.stderr) process.stderr.write(result.stderr);
  }
}

if (failed) process.exitCode = 1;
else process.stdout.write("Syntax checked " + files.length + " tracked JavaScript files.\n");

[executed on device: VM-O56WKS39 (c71a344b-81e8-4363-86a1-ec29a29f3279)]