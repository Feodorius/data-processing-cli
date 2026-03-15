import { createWriteStream } from 'fs';
import { readFile, mkdir } from 'fs/promises';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { dirname } from 'path';
import { parseArgs } from '../utils/argParser.js';
import { resolvePath } from '../utils/pathResolver.js';
import { INVALID_INPUT, OPERATION_FAILED } from '../utils/constants.js';

const arrayToCsvReadable = (data) => {
    const headers = Object.keys(data[0]);
    const lines = [];

    lines.push(headers.join(','));

    for (const obj of data) {
        const row = headers.map((h) => obj[h] ?? '').join(',');
        lines.push(row);
    }

    return Readable.from(lines.join('\n'));
};

export const jsonToCsv = async (args, state) => {
    const parsed = parseArgs(args);

    if (!parsed.input || !parsed.output) {
        throw new Error(INVALID_INPUT);
    }

    const inputPath = resolvePath(parsed.input, state.cwd);
    const outputPath = resolvePath(parsed.output, state.cwd);

    let data;
    try {
        const content = await readFile(inputPath, 'utf-8');
        data = JSON.parse(content);
    } catch {
        throw new Error(OPERATION_FAILED);
    }

    if (!Array.isArray(data) || data.length === 0) {
        throw new Error(OPERATION_FAILED);
    }

    if (typeof data[0] !== 'object' || data[0] === null) {
        throw new Error(OPERATION_FAILED);
    }

    await mkdir(dirname(outputPath), { recursive: true });

    try {
        const readable = arrayToCsvReadable(data);
        const writable = createWriteStream(outputPath);

        await pipeline(readable, writable);
    } catch {
        throw new Error(OPERATION_FAILED);
    }

    console.log('JSON successfully converted to CSV!');
};