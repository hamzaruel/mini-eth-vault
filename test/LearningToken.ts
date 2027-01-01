import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create();

async function deployLearningToken() {
  const [owner, alice, bob] = await ethers.getSigners();
  const initialSupply = ethers.parseEther("1000");
  const token = await ethers.deployContract("LearningToken", [
    "Learning Token",
    "LEARN",
    initialSupply,
  ]);

  return { token, owner, alice, bob, initialSupply };
}

describe("LearningToken ERC-20", function () {
  it("transfers tokens and emits Transfer", async function () {
    const { token, owner, alice } = await networkHelpers.loadFixture(deployLearningToken);
    const amount = ethers.parseEther("25");

    await expect(token.transfer(alice.address, amount))
      .to.emit(token, "Transfer")
      .withArgs(owner.address, alice.address, amount);

    expect(await token.balanceOf(owner.address)).to.equal(ethers.parseEther("975"));
    expect(await token.balanceOf(alice.address)).to.equal(amount);
  });

  it("approves a spender and records the allowance", async function () {
    const { token, owner, alice } = await networkHelpers.loadFixture(deployLearningToken);
    const amount = ethers.parseEther("40");

    await expect(token.approve(alice.address, amount))
      .to.emit(token, "Approval")
      .withArgs(owner.address, alice.address, amount);

    expect(await token.allowance(owner.address, alice.address)).to.equal(amount);
  });

  it("lets an approved spender transferFrom and reduces the remaining allowance", async function () {
    const { token, owner, alice, bob } = await networkHelpers.loadFixture(deployLearningToken);
    const approvedAmount = ethers.parseEther("60");
    const transferAmount = ethers.parseEther("35");

    await token.approve(alice.address, approvedAmount);
    await expect(token.connect(alice).transferFrom(owner.address, bob.address, transferAmount))
      .to.emit(token, "Transfer")
      .withArgs(owner.address, bob.address, transferAmount);

    expect(await token.balanceOf(owner.address)).to.equal(ethers.parseEther("965"));
    expect(await token.balanceOf(bob.address)).to.equal(transferAmount);
    expect(await token.allowance(owner.address, alice.address)).to.equal(
      approvedAmount - transferAmount,
    );
  });

  it("rejects transferFrom when the spender allowance is too small", async function () {
    const { token, owner, alice, bob } = await networkHelpers.loadFixture(deployLearningToken);
    const approvedAmount = ethers.parseEther("10");
    const requestedAmount = ethers.parseEther("11");

    await token.approve(alice.address, approvedAmount);

    await expect(
      token.connect(alice).transferFrom(owner.address, bob.address, requestedAmount),
    )
      .to.be.revertedWithCustomError(token, "ERC20InsufficientAllowance")
      .withArgs(alice.address, approvedAmount, requestedAmount);
  });
});
