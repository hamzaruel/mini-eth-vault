import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const repositoryRoot = resolve(scriptDirectory, "../..");
const artifactPath = resolve(
  repositoryRoot,
  "ignition/deployments/chain-11155111/artifacts/MiniVaultModule#MiniVault.json",
);
const outputPath = resolve(scriptDirectory, "../src/vault-abi.json");
const artifact = JSON.parse(readFileSync(artifactPath, "utf8"));

if (!Array.isArray(artifact.abi)) {
  throw new Error("MiniVault Ignition artifact does not contain an ABI array.");
}

writeFileSync(outputPath, `${JSON.stringify(artifact.abi, null, 2)}\n`);
