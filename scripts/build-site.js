import { mkdir, copyFile } from "node:fs/promises";

// Render's static-site service publishes Build; create it from the root landing page.
await mkdir("Build", { recursive: true });
await copyFile("cardspace-website-draft.html", "Build/index.html");
console.log("Cardspace website ready in Build/index.html");
