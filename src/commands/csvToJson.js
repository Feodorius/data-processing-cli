import { createReadStream, createWriteStream } from 'fs';
import { mkdir } from 'fs/promises';
import { pipeline } from 'stream/promises';
import { Transform } from 'stream';
import { dirname } from 'path';
import { parseArgs } from '../utils/argParser.js';
import { resolvePath } from '../utils/pathResolver.js';
import { INVALID_INPUT, OPERATION_FAILED } from '../utils/constants.js';

const createCsvToJsonTransform = () => {
    let headers = null;
    let isFirst = true;
    let leftover = '';

    return new Transform({
        readableObjectMode: false,

        transform(chunk, encoding, callback) {
            try {
                const text = leftover + chunk.toString();
                const lines = text.split('\n');

                leftover = lines.pop();

                for (const line of lines) {
                    const trimmed = line.trim();
                    if (!trimmed) continue;

                    if (!headers) {
                        headers = trimmed.split(',');
                        this.push('[\n');
                        continue;
                    }

                    const values = trimmed.split(',');
                    const obj = {};
                    headers.forEach((header, i) => {
                        obj[header] = values[i] ?? '';
                    });

                    const json = JSON.stringify(obj, null, 2)
                        .split('\n')
                        .map((l) => '  ' + l)
                        .join('\n');

                    if (!isFirst) {
                        this.push(',\n');
                    }
                    this.push(json);
                    isFirst = false;
                }

                callback();
            } catch (err) {
                callback(err);
            }
        },

        flush(callback) {
            try {
                if (leftover.trim() && headers) {
                    const values = leftover.trim().split(',');
                    const obj = {};
                    headers.forEach((header, i) => {
                        obj[header] = values[i] ?? '';
                    });

                    const json = JSON.stringify(obj, null, 2)
                        .split('\n')
                        .map((l) => '  ' + l)
                        .join('\n');

                    if (!isFirst) {
                        this.push(',\n');
                    }
                    this.push(json);
                }

                if (headers) {
                    this.push('\n]');
                } else {
                    this.push('[]');
                }

                callback();
            } catch (err) {
                callback(err);
            }
        },
    });
};

export const csvToJson = async (args, state) => {
    const parsed = parseArgs(args);

    if (!parsed.input || !parsed.output) {
        throw new Error(INVALID_INPUT);
    }

    const inputPath = resolvePath(parsed.input, state.cwd);
    const outputPath = resolvePath(parsed.output, state.cwd);

    await mkdir(dirname(outputPath), { recursive: true });

    try {
        const readable = createReadStream(inputPath);
        const transform = createCsvToJsonTransform();
        const writable = createWriteStream(outputPath);

        await pipeline(readable, transform, writable);
    } catch (err) {
        console.error(err);

        throw new Error(OPERATION_FAILED);
    }

    console.log('CSV successfully converted to JSON!');
};