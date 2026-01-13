import pool from '../config/db.js';
import logger from '../utils/logger.js';
import NodeRSA from 'node-rsa';

const generateRSAKeyPair = () => {
    const key = new NodeRSA({ b: 2048 });
    return {
        publicKey: key.exportKey('public'),
        privateKey: key.exportKey('private'),
    };
};

const generateKeysForExistingUsers = async () => {
    try {
        const { rows: users } = await pool.query(`SELECT id FROM users WHERE public_key IS NULL OR private_key IS NULL`);
        for (const user of users) {
            const { publicKey, privateKey } = generateRSAKeyPair();
            await pool.query(
                `UPDATE users SET public_key = $1, private_key = $2 WHERE id = $3`,
                [publicKey, privateKey, user.id]
            );
            logger.info(`Generated RSA key pair for user: ${user.id}`);
        }
        logger.info('Finished generating RSA keys for existing users');
    } catch (error) {
        logger.error(`Error generating RSA keys: ${error.message}`);
    } finally {
        await pool.end();
    }
};

generateKeysForExistingUsers();