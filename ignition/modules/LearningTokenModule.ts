import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("LearningTokenModule", (m) => {
  const initialSupply = 100_000n * 10n ** 18n;
  const learningToken = m.contract("LearningToken", [
    "Learning Token",
    "LEARN",
    initialSupply,
  ]);

  return { learningToken };
});
