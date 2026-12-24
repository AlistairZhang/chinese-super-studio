import { readFileSync, writeFileSync } from "fs";

const targetVersion = process.env.npm_package_version;

// 同步 manifest.json 的版本号
const manifest = JSON.parse(readFileSync("manifest.json", "utf8"));
const { minAppVersion } = manifest;
manifest.version = targetVersion;
writeFileSync("manifest.json", JSON.stringify(manifest, null, 2) + "\n");

// 在 versions.json 中登记该版本所需的最低 Obsidian 版本
const versions = JSON.parse(readFileSync("versions.json", "utf8"));
versions[targetVersion] = minAppVersion;
writeFileSync("versions.json", JSON.stringify(versions, null, 2) + "\n");
