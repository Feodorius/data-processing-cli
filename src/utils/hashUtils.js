import { createReadStream } from 'fs';
import { createHash } from 'crypto';
import { pipeline } from 'stream/promises';

export const SUPPORTED_ALGORITHMS = ['sha256', 'md5', 'sha512'];

export const calculateHash = async (inputPath, algorithm) => {
    const readable = createReadStream(inputPath);
    const hash = createHash(algorithm);

    await pipeline(readable, hash);

    return hash.digest('hex');
};