// Sets the app version everywhere it lives, so the tag, the installer and the updater agree.
// Usage: npm run version:bump -- 0.1.1
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const next = process.argv[2]?.replace(/^v/, "");

if (next === undefined || !/^\d+\.\d+\.\d+$/.test(next)) {
  console.error("Use: npm run version:bump -- 1.2.3");
  process.exit(1);
}

/** Replaces the first `count` matches of `pattern` in a file, failing if there are fewer. */
function replaceIn(file, pattern, replacement, count = 1) {
  const path = root + file;
  const global = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : pattern.flags + "g");
  let found = 0;
  const text = readFileSync(path, "utf8").replace(global, (...match) => {
    found += 1;
    // Only the first `count` matches change; later ones (e.g. dependency versions) stay as they are.
    return found <= count ? match[0].replace(pattern, replacement) : match[0];
  });
  if (found < count) {
    console.error(`Version not found in ${file}.`);
    process.exit(1);
  }
  writeFileSync(path, text);
  console.log(`  ${file}`);
}

const current = JSON.parse(readFileSync(root + "package.json", "utf8")).version;
console.log(`${current} -> ${next}`);

const json = /"version": "\d+\.\d+\.\d+"/;
replaceIn("package.json", json, `"version": "${next}"`);
// The root project appears twice at the top of the lockfile: the file header and packages[""].
replaceIn("package-lock.json", json, `"version": "${next}"`, 2);
replaceIn("src-tauri/tauri.conf.json", json, `"version": "${next}"`);
replaceIn("src-tauri/Cargo.toml", /^version = "\d+\.\d+\.\d+"/m, `version = "${next}"`);
replaceIn("src-tauri/Cargo.lock", /(name = "dispace"\r?\nversion = )"\d+\.\d+\.\d+"/, `$1"${next}"`);
