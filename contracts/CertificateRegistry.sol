// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// Registro mínimo de hashes de certificados. Desplegar únicamente en testnet.
contract CertificateRegistry {
    address public immutable owner;
    mapping(bytes32 => bool) private registered;
    mapping(bytes32 => string) private codes;
    event CertificateRegistered(bytes32 indexed certificateHash, string verificationCode, address indexed registrar);

    constructor() { owner = msg.sender; }

    function registerCertificate(bytes32 certificateHash, string calldata verificationCode) external {
        require(msg.sender == owner, "Only owner");
        require(!registered[certificateHash], "Already registered");
        require(bytes(verificationCode).length > 0, "Code required");
        registered[certificateHash] = true;
        codes[certificateHash] = verificationCode;
        emit CertificateRegistered(certificateHash, verificationCode, msg.sender);
    }

    function isRegistered(bytes32 certificateHash) external view returns (bool) { return registered[certificateHash]; }
    function certificateCode(bytes32 certificateHash) external view returns (string memory) { return codes[certificateHash]; }
}
