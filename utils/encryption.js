import crypto from 'crypto';

export const generateAESKey = () => {
    return crypto.randomBytes(32); // Clé AES-256
};

export const encryptAESKey = (aesKey, publicKey) => {
    return crypto.publicEncrypt(
        {
            key: publicKey,
            padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, // ✅ IMPORTANT
            oaepHash: 'sha256',
        },
        aesKey
    ).toString('base64');
};
export function generateRSAKeyPair() {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
        modulusLength: 2048,
        publicKeyEncoding: {
            type: 'spki', // standard public key format
            format: 'pem',
        },
        privateKeyEncoding: {
            type: 'pkcs8', // ✅ requis côté Flutter
            format: 'pem',
        },
    });

    return { publicKey, privateKey };
}
