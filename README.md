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
