import { createConfig, http } from "wagmi";
import { sepolia } from "wagmi/chains";
import { injected } from "wagmi/connectors";

const configuredChainId = Number(import.meta.env.VITE_CHAIN_ID);

if (configuredChainId !== sepolia.id) {
  throw new Error("MiniVault frontend must be configured for Sepolia.");
}

export const wagmiConfig = createConfig({
  chains: [sepolia],
  connectors: [injected()],
  transports: {
    [sepolia.id]: http(),
  },
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
