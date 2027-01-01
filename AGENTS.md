# Hardhat + ethers project

## Project layout

```
contracts/        Solidity source files (*.sol) and unit tests (*.t.sol)
test/             TypeScript integration tests and Solidity unit tests (*.sol)
ignition/         Hardhat Ignition deployment modules
scripts/          Standalone scripts run with `hardhat run`
hardhat.config.ts
```

## Working in this project

When writing or modifying tests, configuring `hardhat.config.ts`, or interacting with the network from TypeScript, invoke the **`hardhat`** skill. It covers Solidity and TypeScript testing, how to choose between them, `forge-std` cheatcodes, the `network.create()` API, `networkHelpers`, and the compile-then-typecheck workflow. The skill itself points to the matching `hardhat-toolbox-*` skill for toolbox-specific guidance (signers, contract interaction, assertions).

## Docs

- Hardhat 3 — https://hardhat.org/llms.txt
- ethers.js — https://docs.ethers.org/v6/

## MiniVault frontend workflow

### Frontend rules

- Build the frontend in `frontend/` with React, Vite, TypeScript, wagmi, and viem.
- Target Sepolia only (`chainId` `11155111`) and use `VITE_VAULT_ADDRESS` from the frontend environment.
- Read the contract ABI only from `ignition/deployments/chain-11155111/artifacts/MiniVaultModule#MiniVault.json`.
- Keep `frontend/node_modules/` and `frontend/.env` out of git. Keep `.env.example` tracked.
- Never ask for, read, print, or save a private key or seed phrase. Wallet signing must happen through the user's wallet.
- Keep source code and code comments in English. Explain work in simple Roman Urdu.
- Do not change the Solidity contract, Hardhat tests, or Hardhat config while working on the frontend steps unless the user specifically changes scope.
- Work one step at a time. Stop after a step and wait for the user to say `next` before starting the following step.

### Frontend steps

1. Set up the React + Vite + TypeScript frontend and add wagmi/viem dependencies and Sepolia environment files.
2. Connect and disconnect a wallet.
3. Show the current network and wallet/vault balances.
4. Add the deposit flow.
5. Add the withdraw flow.
6. Handle errors and pending transaction states.
7. Document frontend setup and use in the README.
