import tokenArtifact from "./learning-token-abi.json";
import { getAddress, type Abi } from "viem";

export const learningTokenAddress = getAddress(import.meta.env.VITE_LEARN_TOKEN_ADDRESS);
export const learningTokenAbi: Abi = tokenArtifact as Abi;
