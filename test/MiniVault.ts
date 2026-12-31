import { expect } from "chai";
import { network } from "hardhat";

const { ethers } = await network.create();

describe("MiniVault deposits", function () {
  async function deployVault() {
    const vault = await ethers.deployContract("MiniVault");
    const [alice, bob] = await ethers.getSigners();

    return { vault, alice, bob };
  }

  it("updates the depositor's balance", async function () {
    const { vault, alice } = await deployVault();
    const amount = ethers.parseEther("1");

    await vault.connect(alice).deposit({ value: amount });

    expect(await vault.balances(alice.address)).to.equal(amount);
  });

  it("adds two deposits from the same user", async function () {
    const { vault, alice } = await deployVault();
    const firstAmount = ethers.parseEther("1");
    const secondAmount = ethers.parseEther("0.5");

    await vault.connect(alice).deposit({ value: firstAmount });
    await vault.connect(alice).deposit({ value: secondAmount });

    expect(await vault.balances(alice.address)).to.equal(firstAmount + secondAmount);
  });

  it("keeps two users' balances separate", async function () {
    const { vault, alice, bob } = await deployVault();
    const aliceAmount = ethers.parseEther("1");
    const bobAmount = ethers.parseEther("2");

    await vault.connect(alice).deposit({ value: aliceAmount });
    await vault.connect(bob).deposit({ value: bobAmount });

    expect(await vault.balances(alice.address)).to.equal(aliceAmount);
    expect(await vault.balances(bob.address)).to.equal(bobAmount);
  });

  it("emits Deposited with the depositor and amount", async function () {
    const { vault, alice } = await deployVault();
    const amount = ethers.parseEther("1");

    await expect(vault.connect(alice).deposit({ value: amount }))
      .to.emit(vault, "Deposited")
      .withArgs(alice.address, amount);
  });

  it("rejects a zero ETH deposit", async function () {
    const { vault, alice } = await deployVault();

    await expect(vault.connect(alice).deposit({ value: 0n })).to.revert(ethers);
  });
});

describe("MiniVault withdrawals", function () {
  async function deployFundedVault() {
    const vault = await ethers.deployContract("MiniVault");
    const [alice, bob] = await ethers.getSigners();
    const amount = ethers.parseEther("2");

    await vault.connect(alice).deposit({ value: amount });

    return { vault, alice, bob, amount };
  }

  it("sends the requested ETH and reduces the user's balance", async function () {
    const { vault, alice } = await deployFundedVault();
    const amount = ethers.parseEther("0.75");

    await expect(vault.connect(alice).withdraw(amount)).to.changeEtherBalance(
      ethers,
      alice,
      amount,
    );

    expect(await vault.balances(alice.address)).to.equal(ethers.parseEther("1.25"));
  });

  it("emits Withdrawn with the withdrawer and amount", async function () {
    const { vault, alice } = await deployFundedVault();
    const amount = ethers.parseEther("1");

    await expect(vault.connect(alice).withdraw(amount))
      .to.emit(vault, "Withdrawn")
      .withArgs(alice.address, amount);
  });

  it("rejects a zero ETH withdrawal", async function () {
    const { vault, alice } = await deployFundedVault();

    await expect(vault.connect(alice).withdraw(0n)).to.revert(ethers);
  });

  it("does not let one user withdraw another user's funds", async function () {
    const { vault, bob } = await deployFundedVault();

    await expect(vault.connect(bob).withdraw(1n)).to.revert(ethers);
  });

  it("blocks a reentrant withdrawal and keeps other users' funds safe", async function () {
    const vault = await ethers.deployContract("MiniVault");
    const [alice] = await ethers.getSigners();
    const attacker = await ethers.deployContract("ReentrantVaultReceiver", [
      await vault.getAddress(),
    ]);
    const aliceAmount = ethers.parseEther("2");
    const attackerAmount = ethers.parseEther("1");

    await vault.connect(alice).deposit({ value: aliceAmount });
    await attacker.depositAndWithdraw({ value: attackerAmount });

    expect(await attacker.reentryBlocked()).to.equal(true);
    expect(await vault.balances(await attacker.getAddress())).to.equal(0n);
    expect(await vault.balances(alice.address)).to.equal(aliceAmount);
    expect(await ethers.provider.getBalance(await vault.getAddress())).to.equal(aliceAmount);
  });

  it("restores the balance when a recipient rejects ETH", async function () {
    const vault = await ethers.deployContract("MiniVault");
    const receiver = await ethers.deployContract("RejectingVaultReceiver", [
      await vault.getAddress(),
    ]);
    const amount = ethers.parseEther("1");

    await receiver.depositToVault({ value: amount });

    await expect(receiver.withdrawFromVault(amount)).to.revert(ethers);

    expect(await vault.balances(await receiver.getAddress())).to.equal(amount);
    expect(await ethers.provider.getBalance(await vault.getAddress())).to.equal(amount);
  });
});
