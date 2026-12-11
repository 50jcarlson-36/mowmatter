import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
const root = resolve(import.meta.dirname, "../..");
// Canonical sources are copied only because each service deploys independently.
const copies = [
  ...[
    "galloway-spring-lawn-v1.jpg",
    "galloway-spring-edge-v1.jpg",
    "regional-southeast-v1.jpg",
    "regional-southwest-v1.jpg",
    "regional-northwest-v1.jpg",
    "regional-coastal-west-v1.jpg",
    "regional-mountain-plains-v1.jpg",
    "regional-tropical-v1.jpg",
  ].flatMap((name) => [
    ["web/dist/assets/launch/" + name, "office/dist/assets/launch/" + name],
    ["web/dist/assets/launch/" + name, "assets/launch/" + name],
  ]),
  ["web/dist/brand-icon.png", "office/dist/brand-icon.png"],
  ["web/dist/brand-icon.png", "brand-icon.png"],
  ["web/dist/launch-view.mjs", "office/dist/launch-view.mjs"],
  ["web/dist/spring.css", "office/dist/launch-preview.css"],
  ...["spring.html", "spring.css", "spring.mjs", "launch-view.mjs"].map(
    (name) => ["web/dist/" + name, name],
  ),
  ...[
    "index.html",
    "partners.html",
    "partners.css",
    "additional-services.html",
    "additional-services.css",
    "crew-app.html",
    "lawn-care.html",
    "customer-progress.css",
    "style.css",
    "route-comparison.css",
    "route-comparison.js",
  ].map((name) => ["web/dist/" + name, name]),
  ...[
    "access.js",
    "early-access.html",
    "signup-complete.html",
    "request-received.html",
    "signup-measurement.js",
    "privacy-controls.js",
    "capture.js",
    "homeowner.js",
    "legal.js",
    "privacy.html",
    "sms.html",
    "cookies.html",
    "terms.html",
    "contact.html",
    "legal.css",
  ].map((name) => ["web/dist/" + name, name]),
  ["web/dist/route-comparison.css", "office/dist/route-comparison.css"],
  ["api/pricing/quote-engine.mjs", "office/dist/pricing-engine.mjs"],
  ["office/dist/mm-client.js", "web/dist/yard-auth.js"],
  ["office/dist/services-preview.css", "web/dist/yard-insights.css"],
  ...[
    "yard-auth.js",
    "yard-insights.html",
    "yard-insights.mjs",
    "yard-insights.css",
  ].map((name) => ["web/dist/" + name, name]),
];
const sync = process.argv.includes("--sync");
for (const [source, target] of copies) {
  const canonical = await readFile(resolve(root, source));
  if (sync) {
    await mkdir(dirname(resolve(root, target)), { recursive: true });
    await writeFile(resolve(root, target), canonical);
  } else if (!canonical.equals(await readFile(resolve(root, target)))) {
    throw Error(
      `Generated asset drift: ${target}; run npm run sync:assets in api`,
    );
  }
}
console.log(
  sync
    ? "Deployment assets synchronized"
    : "Deployment assets match canonical sources",
);
