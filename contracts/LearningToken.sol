// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;

import { ERC20 } from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract LearningToken is ERC20 {
    constructor(string memory tokenName, string memory tokenSymbol, uint256 initialSupply)
        ERC20(tokenName, tokenSymbol)
    {
        _mint(msg.sender, initialSupply);
    }
}
