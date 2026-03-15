import { createReadStream, createWriteStream } from 'fs';
import { mkdir } from 'fs/promises';
import { createCipheriv, scrypt, randomBytes } from 'crypto';
import { pipeline } from 'stream/promises';
import { Transform } from 'stream';
import { dirname } from 'path';
import { promisify } from 'util';
import { parseArgs } from '../utils/argParser.js';
import { resolvePath } from '../utils/pathResolver.js';
import { INVALID_INPUT, OPERATION_FAILED } from '../utils/constants.js';

const scryptAsync = promisify(scrypt);

const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;

const deriveKey = async (password, salt) => {
    return scryptAsync(password, salt, KEY_LENGTH);
};

const createAuthTagAppender = (cipher) => {
    return new Transform({
        transform(chunk, encoding, callback) {
            callback(null, chunk);
        },

        flush(callback) {
            try {
                const authTag = cipher.getAuthTag();
                this.push(authTag);
                callback();
            } catch (err) {
                callback(err);
            }
        },
    });
};

export const encrypt = async (args, state) => {
    const parsed = parseArgs(args);

    if (!parsed.input || !parsed.output || !parsed.password) {
        throw new Error(INVALID_INPUT);
    }

    const inputPath = resolvePath(parsed.input, state.cwd);
    const outputPath = resolvePath(parsed.output, state.cwd);

    await mkdir(dirname(outputPath), { recursive: true });

    try {
        const salt = randomBytes(SALT_LENGTH);
        const iv = randomBytes(IV_LENGTH);
        const key = await deriveKey(parsed.password, salt);

        const cipher = createCipheriv(ALGORITHM, key, iv);

        const readable = createReadStream(inputPath);
        const writable = createWriteStream(outputPath);

        const authTagAppender = createAuthTagAppender(cipher);

        await new Promise((resolve, reject) => {
            writable.write(Buffer.concat([salt, iv]), (err) => {
                if (err) reject(err);
                else resolve();
            });
        });

        await pipeline(readable, cipher, authTagAppender, writable);
    } catch {
        throw new Error(OPERATION_FAILED);
    }

    console.log('File successfully encrypted!');
};