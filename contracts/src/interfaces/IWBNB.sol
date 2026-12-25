// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {IERC20} from "./IERC20.sol";

/// @title IWBNB — Wrapped BNB na BNB Chain
/// @notice Endereço mainnet: 0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c
interface IWBNB is IERC20 {
    function deposit() external payable;
    function withdraw(uint256 amount) external;
}
