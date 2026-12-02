/** Wrangler + express/iconv-lite: remove browser shims that break Workers startup (issue workers-sdk #9309). */
import fs from "node:fs";
import path from "node:path";

const pkgPath = path.join(process.cwd(), "node_modules", "iconv-lite", "package.json");
if (!fs.existsSync(pkgPath)) process.exit(0);
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
if (!pkg.browser) process.exit(0);
delete pkg.browser;
fs.writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 4)}\n`);
