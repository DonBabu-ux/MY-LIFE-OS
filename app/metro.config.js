const fs = require("fs");
const path = require("path");
const { getDefaultConfig, mergeConfig } = require("@react-native/metro-config");

const workspaceRoot = path.resolve(__dirname, "..");
const projectRoot = __dirname;
const linkedRootModules = path.resolve(workspaceRoot, "node_modules");
const linkedAppModules = path.resolve(projectRoot, "node_modules");
// Local worktrees may symlink node_modules to the primary checkout. Metro must
// watch and resolve the real paths, otherwise generated Babel helpers are missed.
const useLinkedModules =
  fs.existsSync(linkedRootModules) && fs.lstatSync(linkedRootModules).isSymbolicLink();
const rootModules = useLinkedModules ? fs.realpathSync(linkedRootModules) : linkedRootModules;
const appModules =
  useLinkedModules && fs.existsSync(linkedAppModules)
    ? fs.realpathSync(linkedAppModules)
    : linkedAppModules;

const defaultConfig = getDefaultConfig(projectRoot);

const config = {
  watchFolders: useLinkedModules ? [workspaceRoot, rootModules, appModules] : [workspaceRoot],
  resolver: {
    nodeModulesPaths: useLinkedModules
      ? [appModules, rootModules]
      : [
          path.resolve(projectRoot, "node_modules"),
          path.resolve(workspaceRoot, "node_modules")
        ],
    disableHierarchicalLookup: true,
    blockList: [
      // Exclude Gradle build artifacts from Metro file watcher
      /android[/\\]\.gradle\/.*/,
      /android[/\\]app[/\\]build\/.*/,
    ],
    assetExts: [...defaultConfig.resolver.assetExts.filter((ext) => ext !== "svg"), "db", "sqlite"],
    sourceExts: [...defaultConfig.resolver.sourceExts, "svg"]
  },
  transformer: {
    babelTransformerPath: require.resolve("react-native-svg-transformer"),
    getTransformOptions: async () => ({
      transform: {
        experimentalImportSupport: false,
        inlineRequires: true
      }
    })
  }
};

module.exports = mergeConfig(defaultConfig, config);

