module.exports = {
  displayName: "app",
  preset: "react-native",
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json", "node"],
  moduleNameMapper: {
    "^uuid$": require.resolve("uuid"),
  },
  setupFiles: ["<rootDir>/jest.setup.js"],
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation)/)",
  ],
  testPathIgnorePatterns: ["/node_modules/", "/src_backup_"],
};
