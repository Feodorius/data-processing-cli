import { writeFile, mkdir } from 'fs/promises';
import { dirname, basename } from 'path';
import { parseArgs } from '../utils/argParser.js';
import { resolvePath } from '../utils/pathResolver.js';
import { calculateHash, SUPPORTED_ALGORITHMS } from '../utils/hashUtils.js';
import { INVALID_INPUT, OPERATION_FAILED } from '../utils/constants.js';

export const hash = async (args, state) => {
    const parsed = parseArgs(args);

    if (!parsed.input) {
        throw new Error(INVALID_INPUT);
    }

    const algorithm = parsed.algorithm || 'sha256';

    if (!SUPPORTED_ALGORITHMS.includes(algorithm)) {
        throw new Error(OPERATION_FAILED);
    }

    const inputPath = resolvePath(parsed.input, state.cwd);

    let hashValue;
    try {
        hashValue = await calculateHash(inputPath, algorithm);
    } catch {
        throw new Error(OPERATION_FAILED);
    }

    console.log(`${algorithm}: ${hashValue}`);

    if (parsed.save) {
        const inputDir = dirname(inputPath);
        const outputPath = `${inputDir}/${basename(inputPath)}.${algorithm}`;

        try {
            await mkdir(dirname(outputPath), { recursive: true });
            await writeFile(outputPath, hashValue);
        } catch {
            throw new Error(OPERATION_FAILED);
        }
    }

    console.log('Hash successfully calculated!');
};