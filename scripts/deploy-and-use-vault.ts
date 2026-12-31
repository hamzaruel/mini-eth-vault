import { network } from "hardhat";

const { ethers } = await network.create();
const [depositor] = await ethers.getSigners();

const vault = await ethers.deployContract("MiniVault");
await vault.waitForDeployment();

const depositAmount = ethers.parseEther("1");
const withdrawAmount = ethers.parseEther("0.25");

console.log("MiniVault deployed at:", await vault.getAddress());
console.log("Using local account:", depositor.address);

const depositTx = await vault.deposit({ value: depositAmount });
await depositTx.wait();
console.log("Deposited:", ethers.formatEther(depositAmount), "ETH");

const balanceBeforeWithdraw = await vault.balances(depositor.address);
console.log("Recorded balance before withdraw:", ethers.formatEther(balanceBeforeWithdraw), "ETH");

const withdrawTx = await vault.withdraw(withdrawAmount);
await withdrawTx.wait();

const balanceAfterWithdraw = await vault.balances(depositor.address);
console.log("Withdrew:", ethers.formatEther(withdrawAmount), "ETH");
console.log("Recorded balance after withdraw:", ethers.formatEther(balanceAfterWithdraw), "ETH");
