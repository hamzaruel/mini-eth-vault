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
const tokenArtifactPath = resolve(
  repositoryRoot,
  "ignition/deployments/chain-11155111/artifacts/LearningTokenModule#LearningToken.json",
);
const tokenOutputPath = resolve(scriptDirectory, "../src/learning-token-abi.json");
const tokenArtifact = JSON.parse(readFileSync(tokenArtifactPath, "utf8"));

if (!Array.isArray(artifact.abi)) {
  throw new Error("MiniVault Ignition artifact does not contain an ABI array.");
}

writeFileSync(outputPath, `${JSON.stringify(artifact.abi, null, 2)}\n`);

if (!Array.isArray(tokenArtifact.abi)) {
  throw new Error("LearningToken Ignition artifact does not contain an ABI array.");
}

writeFileSync(tokenOutputPath, `${JSON.stringify(tokenArtifact.abi, null, 2)}\n`);
