import fs from "fs";
import path from "path";
import { execFileSync } from "child_process";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function parseEnv(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const line of fs.readFileSync(filePath, "utf8").split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const i = line.indexOf("=");
    if (i < 0) continue;
    let v = line.slice(i + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    out[line.slice(0, i).trim()] = v;
  }
  return out;
}

const local = parseEnv(path.join(root, ".env.local"));
const pull = parseEnv(path.join(root, ".env.vercel.pull"));
const get = (k) => local[k] || pull[k] || "";

const academy = "https://siteforge-mu-five.vercel.app";
const vault =
  get("NEXT_PUBLIC_APP_URL") || "https://prompt-vault-tan.vercel.app";

const siteforgeVars = {
  NEXT_PUBLIC_SUPABASE_URL: get("NEXT_PUBLIC_SUPABASE_URL"),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: get("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  NEXT_PUBLIC_SITE_URL: academy,
  NEXT_PUBLIC_VAULT_URL: vault,
  NEXT_PUBLIC_ADMIN_EMAILS:
    get("NEXT_PUBLIC_ADMIN_EMAILS") || "wkhn091@gmail.com",
  ADMIN_EMAILS: get("ADMIN_EMAILS") || "wkhn091@gmail.com",
};

const vaultVars = {
  NEXT_PUBLIC_ACADEMY_URL: academy,
};

function addEnv(cwd, name, value, envName) {
  if (!value) {
    console.log("SKIP empty", name);
    return;
  }
  try {
    execFileSync(
      "npx",
      [
        "vercel",
        "env",
        "add",
        name,
        envName,
        "--scope",
        "avishi-iski",
        "--force",
        "--yes",
      ],
      {
        cwd,
        input: `${value}\n`,
        encoding: "utf8",
        stdio: ["pipe", "pipe", "pipe"],
        shell: true,
      },
    );
    console.log("OK", path.basename(cwd === root ? "prompt-vault" : cwd), name, envName);
  } catch (e) {
    const msg = `${e.stderr || e.stdout || e.message || ""}`.slice(0, 400);
    console.log("FAIL", name, envName, msg);
  }
}

const envs = ["production", "preview", "development"];
const siteforgeDir = path.join(root, "siteforge");

for (const [name, value] of Object.entries(siteforgeVars)) {
  for (const env of envs) addEnv(siteforgeDir, name, value, env);
}
for (const [name, value] of Object.entries(vaultVars)) {
  for (const env of envs) addEnv(root, name, value, env);
}

console.log("DONE");
