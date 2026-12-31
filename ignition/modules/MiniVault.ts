import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

export default buildModule("MiniVaultModule", (m) => {
  const miniVault = m.contract("MiniVault");

  return { miniVault };
});
