// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.28;

import { MiniVault } from "../MiniVault.sol";

contract ReentrantVaultReceiver {
    MiniVault public immutable vault;
    bool public reentryBlocked;

    constructor(MiniVault vaultAddress) {
        vault = vaultAddress;
    }

    function depositAndWithdraw() external payable {
        vault.deposit{ value: msg.value }();
        vault.withdraw(msg.value);
    }

    receive() external payable {
        try vault.withdraw(msg.value) {
            reentryBlocked = false;
        } catch {
            reentryBlocked = true;
        }
    }
}

contract RejectingVaultReceiver {
    MiniVault public immutable vault;

    constructor(MiniVault vaultAddress) {
        vault = vaultAddress;
    }

    function depositToVault() external payable {
        vault.deposit{ value: msg.value }();
    }

    function withdrawFromVault(uint256 amount) external {
        vault.withdraw(amount);
    }

    receive() external payable {
        revert("ETH rejected");
    }
}
