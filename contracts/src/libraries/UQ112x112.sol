// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title UQ112x112 — ponto fixo UQ112.112 usado no preço acumulado (TWAP)
/// @notice Faixa: [0, 2^112 - 1]; resolução: 1 / 2^112.
library UQ112x112 {
    uint224 internal constant Q112 = 2 ** 112;

    /// @notice Codifica um uint112 como UQ112x112.
    function encode(uint112 y) internal pure returns (uint224 z) {
        z = uint224(y) * Q112;
    }

    /// @notice Divide um UQ112x112 por um uint112.
    function uqdiv(uint224 x, uint112 y) internal pure returns (uint224 z) {
        z = x / uint224(y);
    }
}
