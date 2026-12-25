// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ILightFactory} from "./interfaces/ILightFactory.sol";
import {ILightPair} from "./interfaces/ILightPair.sol";
import {LightPair} from "./LightPair.sol";

/// @title LightFactory — cria e registra os pares do LightDeFi (CREATE2)
/// @notice `feeToSetter` é a única conta que pode ligar/desligar a taxa do
///         protocolo (`feeTo`) e trocar o próprio `feeToSetter`. Com
///         `feeTo == address(0)` (padrão), 100% da taxa de 0,30% fica na pool.
contract LightFactory is ILightFactory {
    address public override feeTo;
    address public override feeToSetter;

    mapping(address => mapping(address => address)) public override getPair;
    address[] public override allPairs;

    constructor(address feeToSetter_) {
        require(feeToSetter_ != address(0), "LightFactory: ZERO_ADDRESS");
        feeToSetter = feeToSetter_;
    }

    function allPairsLength() external view override returns (uint256) {
        return allPairs.length;
    }

    /// @notice Cria o par (tokenA, tokenB) se ainda não existir.
    /// @dev Endereço determinístico via CREATE2 com salt = keccak256(token0, token1).
    function createPair(address tokenA, address tokenB) external override returns (address pair) {
        require(tokenA != tokenB, "LightFactory: IDENTICAL_ADDRESSES");
        (address token0, address token1) = tokenA < tokenB ? (tokenA, tokenB) : (tokenB, tokenA);
        require(token0 != address(0), "LightFactory: ZERO_ADDRESS");
        require(getPair[token0][token1] == address(0), "LightFactory: PAIR_EXISTS");

        bytes memory bytecode = type(LightPair).creationCode;
        bytes32 salt = keccak256(abi.encodePacked(token0, token1));
        assembly {
            pair := create2(0, add(bytecode, 32), mload(bytecode), salt)
        }
        require(pair != address(0), "LightFactory: CREATE2_FAILED");
        ILightPair(pair).initialize(token0, token1);

        getPair[token0][token1] = pair;
        getPair[token1][token0] = pair; // consulta nas duas ordens
        allPairs.push(pair);
        emit PairCreated(token0, token1, pair, allPairs.length - 1);
    }

    function setFeeTo(address newFeeTo) external override {
        require(msg.sender == feeToSetter, "LightFactory: FORBIDDEN");
        feeTo = newFeeTo;
    }

    function setFeeToSetter(address newFeeToSetter) external override {
        require(msg.sender == feeToSetter, "LightFactory: FORBIDDEN");
        require(newFeeToSetter != address(0), "LightFactory: ZERO_ADDRESS");
        feeToSetter = newFeeToSetter;
    }
}
