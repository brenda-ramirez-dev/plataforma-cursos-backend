'use strict';

const { ethers } = require('ethers');

const ABI = [
  'function registerCertificate(bytes32 certificateHash, string calldata verificationCode) external',
  'function isRegistered(bytes32 certificateHash) external view returns (bool)',
  'function certificateCode(bytes32 certificateHash) external view returns (string)',
];

function readConfigurationPresent() {
  return Boolean(process.env.BLOCKCHAIN_RPC_URL && process.env.CERTIFICATE_CONTRACT_ADDRESS);
}

function writeConfigurationPresent() {
  return readConfigurationPresent() && Boolean(process.env.BLOCKCHAIN_PRIVATE_KEY);
}

function getReadOnlyContract() {
  if (!readConfigurationPresent()) {
    throw new Error('Configura BLOCKCHAIN_RPC_URL y CERTIFICATE_CONTRACT_ADDRESS para consultar la red.');
  }
  const provider = new ethers.JsonRpcProvider(process.env.BLOCKCHAIN_RPC_URL);
  return new ethers.Contract(process.env.CERTIFICATE_CONTRACT_ADDRESS, ABI, provider);
}

function getWritableContract() {
  if (!writeConfigurationPresent()) {
    throw new Error('Configura BLOCKCHAIN_RPC_URL, BLOCKCHAIN_PRIVATE_KEY y CERTIFICATE_CONTRACT_ADDRESS para registrar certificados.');
  }
  const provider = new ethers.JsonRpcProvider(process.env.BLOCKCHAIN_RPC_URL);
  const wallet = new ethers.Wallet(process.env.BLOCKCHAIN_PRIVATE_KEY, provider);
  return new ethers.Contract(process.env.CERTIFICATE_CONTRACT_ADDRESS, ABI, wallet);
}

async function registerHash(hexHash, verificationCode) {
  if (!/^[a-f0-9]{64}$/i.test(hexHash)) throw new Error('El hash SHA-256 no tiene un formato válido.');
  const contract = getWritableContract();
  const tx = await contract.registerCertificate(`0x${hexHash}`, verificationCode);
  const receipt = await tx.wait();
  if (!receipt || receipt.status !== 1) throw new Error('La transacción blockchain no fue confirmada.');
  return {
    transactionHash: receipt.hash,
    network: process.env.BLOCKCHAIN_NETWORK || 'EVM testnet',
  };
}

async function verifyHash(hexHash, expectedCode) {
  if (!/^[a-f0-9]{64}$/i.test(hexHash)) return false;
  const contract = getReadOnlyContract();
  const bytes32 = `0x${hexHash}`;
  const registered = await contract.isRegistered(bytes32);
  if (!registered) return false;
  return (await contract.certificateCode(bytes32)) === expectedCode;
}

module.exports = {
  readConfigurationPresent,
  writeConfigurationPresent,
  registerHash,
  verifyHash,
};
