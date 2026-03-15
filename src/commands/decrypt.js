import { createReadStream, createWriteStream } from 'fs';
import { mkdir, unlink } from 'fs/promises';
import { createDecipheriv, scrypt } from 'crypto';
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
const AUTH_TAG_LENGTH = 16;
const HEADER_LENGTH = SALT_LENGTH + IV_LENGTH;

const deriveKey = async (password, salt) => {
    return scryptAsync(password, salt, KEY_LENGTH);
};

const createAuthTagStripper = (onAuthTag) => {
    let buffer = Buffer.alloc(0);

    return new Transform({
        transform(chunk, encoding, callback) {
            try {
                buffer = Buffer.concat([buffer, chunk]);

                if (buffer.length > AUTH_TAG_LENGTH) {
                    const toPass = buffer.subarray(0, buffer.length - AUTH_TAG_LENGTH);
                    buffer = buffer.subarray(buffer.length - AUTH_TAG_LENGTH);
                    this.push(toPass);
                }

                callback();
            } catch (err) {
                callback(err);
            }
        },

        flush(callback) {
            try {
                onAuthTag(buffer);
                callback();
            } catch (err) {
                callback(err);
            }
        },
    });
};

export const decrypt = async (args, state) => {
    const parsed = parseArgs(args);

    if (!parsed.input || !parsed.output || !parsed.password) {
        throw new Error(INVALID_INPUT);
    }

    const inputPath = resolvePath(parsed.input, state.cwd);
    const outputPath = resolvePath(parsed.output, state.cwd);

    await mkdir(dirname(outputPath), { recursive: true });

    try {
        const header = await new Promise((resolve, reject) => {
            const chunks = [];

            const rs = createReadStream(inputPath, { end: HEADER_LENGTH - 1 });

            rs.on('data', (chunk) => chunks.push(chunk));
            rs.on('end', () => resolve(Buffer.concat(chunks)));
            rs.on('error', reject);
        });

        const salt = header.slice(0, SALT_LENGTH);
        const iv = header.slice(SALT_LENGTH, HEADER_LENGTH);
        const key = await deriveKey(parsed.password, salt);

        let authTag;
        const decipher = createDecipheriv(ALGORITHM, key, iv);

        const authTagStripper = createAuthTagStripper((tag) => {
            authTag = tag;
            decipher.setAuthTag(tag);
        });

        const readable = createReadStream(inputPath, { start: HEADER_LENGTH });
        const writable = createWriteStream(outputPath);

        await pipeline(readable, authTagStripper, decipher, writable);
    } catch {
        try {
            await unlink(outputPath);
        } catch (err) {
            console.error('Could not delete output file:', err.message);
        }
        throw new Error(OPERATION_FAILED);
    }

    console.log('File successfully decrypted!');
};