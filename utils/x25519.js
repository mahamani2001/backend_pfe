// 📁 backend/utils/x25519.js
import nacl from 'tweetnacl';
import { Buffer } from 'buffer';

export function generateX25519KeyPair() {
    const keyPair = nacl.box.keyPair();

    const publicKeyBase64 = Buffer.from(keyPair.publicKey).toString('base64');
    const privateKeyBase64 = Buffer.from(keyPair.secretKey).toString('base64');

    return {
        publicKey: `x25519:${publicKeyBase64}`,
        privateKey: privateKeyBase64
    };
}
