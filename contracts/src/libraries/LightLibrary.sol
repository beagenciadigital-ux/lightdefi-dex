// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ILightFactory} from "../interfaces/ILightFactory.sol";
import {ILightPair} from "../interfaces/ILightPair.sol";

/// @title LightLibrary — ordenação de tokens, endereço do par e cotações
/// @notice Taxa de swap: 0,30% (997/1000), igual ao modelo Uniswap V2.
library LightLibrary {
    /// @notice Hash do init code (creation code) do LightPair.
    /// @dev ATUALIZAR sempre que o LightPair ou as configurações do compilador
    ///      (versão do solc, optimizer, runs, evmVersion) mudarem, senão
    ///      `pairFor` calcula o endereço errado. Como obter: ver README.md.
    ///      O LightRouter NÃO depende deste valor (ele consulta
    ///      `factory.getPair`), então um hash desatualizado não quebra o
    ///      roteador — só afeta quem usar `pairFor` externamente.
    /// @dev Valor abaixo calculado com solc 0.8.20, optimizer 200 runs,
    ///      evmVersion paris (configuração do foundry.toml deste repo).
    bytes32 internal constant INIT_CODE_HASH =
        0x4aefdabe59970e2eafa505cb0dff101e7c0b46be4a8f11be07c8e7153ae8ffed;

    /// @notice Ordena dois tokens (token0 < token1), como no createPair.
    function sortTokens(address tokenA, address tokenB) internal pure returns (address token0, address token1) {
        require(tokenA != tokenB, "LightLibrary: IDENTICAL_ADDRESSES");
        (token0, token1) = tokenA < tokenB ? (tokenA, tokenB) : (tokenB, tokenA);
        require(token0 != address(0), "LightLibrary: ZERO_ADDRESS");
    }

    /// @notice Calcula o endereço do par via CREATE2, sem chamar a factory.
    function pairFor(address factory, address tokenA, address tokenB) internal pure returns (address pair) {
        (address token0, address token1) = sortTokens(tokenA, tokenB);
        pair = address(
            uint160(
                uint256(
                    keccak256(
                        abi.encodePacked(
                            hex"ff", factory, keccak256(abi.encodePacked(token0, token1)), INIT_CODE_HASH
                        )
                    )
                )
            )
        );
    }

    /// @notice Reservas do par já ordenadas na ordem (tokenA, tokenB) pedida.
    function getReserves(address factory, address tokenA, address tokenB)
        internal
        view
        returns (uint256 reserveA, uint256 reserveB)
    {
        (address token0,) = sortTokens(tokenA, tokenB);
        address pair = ILightFactory(factory).getPair(tokenA, tokenB);
        require(pair != address(0), "LightLibrary: PAIR_NOT_FOUND");
        (uint112 reserve0, uint112 reserve1,) = ILightPair(pair).getReserves();
        (reserveA, reserveB) = tokenA == token0 ? (uint256(reserve0), uint256(reserve1)) : (uint256(reserve1), uint256(reserve0));
    }

    /// @notice Quanto de B equivale a `amountA` mantendo a proporção das reservas.
    function quote(uint256 amountA, uint256 reserveA, uint256 reserveB) internal pure returns (uint256 amountB) {
        require(amountA > 0, "LightLibrary: INSUFFICIENT_AMOUNT");
        require(reserveA > 0 && reserveB > 0, "LightLibrary: INSUFFICIENT_LIQUIDITY");
        amountB = (amountA * reserveB) / reserveA;
    }

    /// @notice Saída de um swap com entrada exata (taxa de 0,30%).
    function getAmountOut(uint256 amountIn, uint256 reserveIn, uint256 reserveOut)
        internal
        pure
        returns (uint256 amountOut)
    {
        require(amountIn > 0, "LightLibrary: INSUFFICIENT_INPUT_AMOUNT");
        require(reserveIn > 0 && reserveOut > 0, "LightLibrary: INSUFFICIENT_LIQUIDITY");
        uint256 amountInWithFee = amountIn * 997;
        uint256 numerator = amountInWithFee * reserveOut;
        uint256 denominator = reserveIn * 1000 + amountInWithFee;
        amountOut = numerator / denominator;
    }

    /// @notice Entrada necessária para uma saída exata (taxa de 0,30%).
    function getAmountIn(uint256 amountOut, uint256 reserveIn, uint256 reserveOut)
        internal
        pure
        returns (uint256 amountIn)
    {
        require(amountOut > 0, "LightLibrary: INSUFFICIENT_OUTPUT_AMOUNT");
        require(reserveIn > 0 && reserveOut > 0, "LightLibrary: INSUFFICIENT_LIQUIDITY");
        uint256 numerator = reserveIn * amountOut * 1000;
        uint256 denominator = (reserveOut - amountOut) * 997;
        amountIn = (numerator / denominator) + 1;
    }

    /// @notice Encadeia getAmountOut por todo o caminho (path).
    function getAmountsOut(address factory, uint256 amountIn, address[] memory path)
        internal
        view
        returns (uint256[] memory amounts)
    {
        require(path.length >= 2, "LightLibrary: INVALID_PATH");
        amounts = new uint256[](path.length);
        amounts[0] = amountIn;
        for (uint256 i = 0; i < path.length - 1; i++) {
            (uint256 reserveIn, uint256 reserveOut) = getReserves(factory, path[i], path[i + 1]);
            amounts[i + 1] = getAmountOut(amounts[i], reserveIn, reserveOut);
        }
    }

    /// @notice Encadeia getAmountIn de trás para frente por todo o caminho.
    function getAmountsIn(address factory, uint256 amountOut, address[] memory path)
        internal
        view
        returns (uint256[] memory amounts)
    {
        require(path.length >= 2, "LightLibrary: INVALID_PATH");
        amounts = new uint256[](path.length);
        amounts[amounts.length - 1] = amountOut;
        for (uint256 i = path.length - 1; i > 0; i--) {
            (uint256 reserveIn, uint256 reserveOut) = getReserves(factory, path[i - 1], path[i]);
            amounts[i - 1] = getAmountIn(amounts[i], reserveIn, reserveOut);
        }
    }
}
