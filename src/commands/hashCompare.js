import { readFile } from 'fs/promises';
import { parseArgs } from '../utils/argParser.js';
import { resolvePath } from '../utils/pathResolver.js';
import { calculateHash, SUPPORTED_ALGORITHMS } from '../utils/hashUtils.js';
import { INVALID_INPUT, OPERATION_FAILED } from '../utils/constants.js';

export const hashCompare = async (args, state) => {
    const parsed = parseArgs(args);

    if (!parsed.input || !parsed.hash) {
        throw new Error(INVALID_INPUT);
    }

    const algorithm = parsed.algorithm || 'sha256';

    if (!SUPPORTED_ALGORITHMS.includes(algorithm)) {
        throw new Error(OPERATION_FAILED);
    }

    const inputPath = resolvePath(parsed.input, state.cwd);
    const hashPath = resolvePath(parsed.hash, state.cwd);

    let actualHash;
    let expectedHash;

    try {
        actualHash = await calculateHash(inputPath, algorithm);
    } catch {
        throw new Error(OPERATION_FAILED);
    }

    try {
        const content = await readFile(hashPath, 'utf-8');
        expectedHash = content.trim().toLowerCase();
    } catch {
        throw new Error(OPERATION_FAILED);
    }

    if (actualHash.toLowerCase() === expectedHash) {
        console.log('OK');
    } else {
        console.log('MISMATCH');
    }

    console.log('Hash comparison complete!');
};