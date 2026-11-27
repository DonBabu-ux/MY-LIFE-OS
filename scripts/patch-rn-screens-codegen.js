/**
 * Workaround for react-native-screens 4.x on React Native 0.76.
 *
 * The library declares a Fabric prop as:
 *   accessibilityContainerViewIsModal?: CT.WithDefault<boolean, true>;
 *
 * RN 0.76's TypeScript codegen parser does not resolve the namespace-qualified
 * `CT.WithDefault` form and fails with:
 *   Unknown prop type for "accessibilityContainerViewIsModal": "undefined"
 *
 * A plain boolean is codegen-safe and preserves the runtime default supplied by
 * the native component. This script is idempotent and runs from postinstall.
 */

const fs = require("fs");
const path = require("path");

const target = path.join(
  __dirname,
  "..",
  "node_modules",
  "react-native-screens",
  "src",
  "fabric",
  "FullWindowOverlayNativeComponent.ts",
);

if (!fs.existsSync(target)) {
  process.exit(0);
}

const source = fs.readFileSync(target, "utf8");
const patched = source.replace(
  "accessibilityContainerViewIsModal?: CT.WithDefault<boolean, true>;",
  "accessibilityContainerViewIsModal?: boolean;",
);

if (patched !== source) {
  fs.writeFileSync(target, patched, "utf8");
  console.log("[patch] react-native-screens codegen compatibility applied");
}
