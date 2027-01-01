import vaultArtifact from "./vault-abi.json";
import { getAddress, type Abi } from "viem";

export const vaultAddress = getAddress(import.meta.env.VITE_VAULT_ADDRESS);
export const vaultAbi: Abi = vaultArtifact as Abi;
