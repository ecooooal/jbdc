const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const { withUniwindConfig } = require("uniwind/metro");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// drizzle-kit ships migrations as .sql; babel inlines them as strings.
config.resolver.sourceExts.push("sql");

// whisper.rn imports safe-buffer, which requires Node's "buffer". React Native
// has no Node built-ins, and safe-buffer declares no dependency to supply one,
// so point Metro at the browser implementation. Remove once whisper.rn stops
// importing safe-buffer.
config.resolver.extraNodeModules = {
  ...config.resolver.extraNodeModules,
  buffer: path.dirname(require.resolve("buffer/")),
};

module.exports = withUniwindConfig(config, {
  // relative path to your global.css file (from previous step)
  cssEntryFile: "./src/global.css",
  // (optional) path where we gonna auto-generate typings
  // defaults to project's root
  dtsFile: "./src/uniwind-types.d.ts",
});
