import { mkdir, copyFile } from "node:fs/promises";

// Keep the public marketing page at / and publish the customer dashboard at /app/.
// The dashboard calls the separate Node API over HTTPS.
await mkdir("Build", { recursive: true });
await copyFile("cardspace-website-draft.html", "Build/index.html");
await mkdir("Build/app", { recursive: true });
for (const file of ["index.html", "app.js", "styles.css"]) {
  await copyFile(`virtual-card-platform/public/${file}`, `Build/app/${file}`);
}
console.log("Cardspace site ready: Build/index.html and Build/app/");
