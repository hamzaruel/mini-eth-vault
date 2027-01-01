# Mini ETH Vault

A small learning project built with Hardhat 3, Solidity, Mocha, and Ethers. Each address has an independent ETH balance in the vault.

## Features

- Deposit a positive amount of ETH with `deposit()`.
- Read a user's recorded amount with `balances(address)`.
- Withdraw a positive amount up to the caller's recorded balance with `withdraw(amount)`.
- Listen for `Deposited` and `Withdrawn` events.

Amounts passed to the contract are in wei. In Ethers, use `ethers.parseEther("1")` to represent 1 ETH.

## Use from Ethers

After the contract has been deployed to a network, connect to its address from a Hardhat script or test:

```ts
const [alice] = await ethers.getSigners();
const vault = await ethers.getContractAt("MiniVault", vaultAddress, alice);

await vault.deposit({ value: ethers.parseEther("1") });
const recordedBalance = await vault.balances(alice.address);
await vault.withdraw(ethers.parseEther("0.25"));
```

The example deposits 1 ETH, reads Alice's recorded balance, then withdraws 0.25 ETH. `withdraw` always acts on the caller's own balance.

## Build and test

```shell
npx hardhat build
npx hardhat test
```

The Mocha tests cover deposits, per-user accounting, events, zero-value rejection, withdrawals, and user balance separation.

## Local node demo

This demo uses only the local Hardhat node and its test accounts. Do not use these example accounts with real funds.

In one terminal, start the local node:

```shell
npx hardhat node --network hardhatMainnet
```

In a second terminal, deploy the vault, deposit 1 ETH, and withdraw 0.25 ETH:

```shell
npx hardhat run --network localhost scripts/deploy-and-use-vault.ts
```

The script prints the local contract address and the recorded balance before and after the withdrawal. The local node must stay running while the script runs.

## Sepolia frontend

The React frontend is in `frontend/`. It connects to the deployed MiniVault contract on Sepolia only. It does not need a private key or seed phrase; the connected wallet approves and signs transactions.

### Set up and run

From the repository root, run `cd frontend`, then `npm install`, then `npm run dev`. Open the local URL printed by Vite.

The frontend reads its public contract settings from `frontend/.env`:

- `VITE_VAULT_ADDRESS`: `0xD0D85C3cadA2291fcEd5441608515a84548B5233`
- `VITE_CHAIN_ID`: `11155111` (Sepolia)
- `VITE_WALLETCONNECT_PROJECT_ID`: optional public WalletConnect project ID; set this to enable QR/mobile wallet connections. Without it, injected browser wallets remain available.

`frontend/.env.example` contains the same non-secret settings as a template. `frontend/.env` and `frontend/node_modules/` are git-ignored.

### Use the vault

1. Open the frontend in a browser with an injected wallet such as MetaMask, or choose WalletConnect to pair a mobile wallet by QR.
2. Set the wallet network to Sepolia and connect it.
3. Check the displayed network, wallet ETH balance, and your recorded vault balance. You can enter another address to inspect its Sepolia balances without connecting it; this is read-only, so transactions require connecting that same address in the wallet.
4. Enter a positive ETH amount and choose **Deposit ETH**. Approve the transaction in the wallet; after Sepolia confirms it, the balances refresh.
5. Enter an amount no greater than your recorded vault balance and choose **Withdraw ETH**. Choose **Max** to fill the full recorded balance. Approve it in the wallet; the balances refresh after confirmation.
6. The page shows validation, wallet, read, and transaction errors, plus wallet approval and confirmation states. Recent transactions sent from this app are listed in the page with their hash and status; this local history is saved in the browser and is not a complete on-chain history.

Before development or build, an npm lifecycle script reads the ABI from `ignition/deployments/chain-11155111/artifacts/MiniVaultModule#MiniVault.json` and writes the ignored `frontend/src/vault-abi.json` file. Do not use this frontend with mainnet; it is configured for Sepolia.

## Security notes and limits

- The contract checks and reduces the caller's recorded balance before sending ETH. If sending ETH fails, the transaction reverts and the balance update is rolled back.
- A recipient contract can run code while receiving ETH. Updating the balance before the external call prevents it from withdrawing the same recorded amount again during a reentrant call.
- ETH forced into the contract outside `deposit()` is not credited to any user's `balances` entry. There is no administrative recovery function.
- The contract has no owner, pause switch, or recovery path. A mistake or unexpected contract behavior can leave funds inaccessible.
- The tests include a malicious receiver that attempts a reentrant withdrawal and a receiver that rejects ETH. They check that another user's balance stays safe and a failed transfer restores the recorded balance.


## Sepolia deployment

MiniVault is deployed and verified on the Sepolia testnet:
[0xD0D85C3cadA2291fcEd5441608515a84548B5233](https://sepolia.etherscan.io/address/0xD0D85C3cadA2291fcEd5441608515a84548B5233)

This is a learning project written with help from Codex. It has not been audited. Testnet use only.
