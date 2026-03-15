import { createReadStream } from 'fs';
import { Transform } from 'stream';
import { pipeline } from 'stream/promises';
import { parseArgs } from '../utils/argParser.js';
import { resolvePath } from '../utils/pathResolver.js';
import { INVALID_INPUT, OPERATION_FAILED } from '../utils/constants.js';

const createCountTransform = () => {
    let lines = 0;
    let words = 0;
    let characters = 0;
    let leftover = '';

    const transform = new Transform({
        transform(chunk, encoding, callback) {
            try {
                const text = leftover + chunk.toString('utf-8');
                const lines_arr = text.split('\n');

                leftover = lines_arr.pop();

                for (const line of lines_arr) {
                    const hasCR = line.endsWith('\r');
                    const cleanLine = hasCR ? line.slice(0, -1) : line;
                    lines++;
                    characters += [...cleanLine].length + (hasCR ? 2 : 1);
                    const wordMatches = cleanLine.match(/\S+/g);
                    if (wordMatches) {
                        words += wordMatches.length;
                    }
                }

                callback();
            } catch (err) {
                callback(err);
            }
        },

        flush(callback) {
            try {
                if (leftover.length > 0) {
                    const hasCR = leftover.endsWith('\r');
                    const cleanLine = hasCR ? leftover.slice(0, -1) : leftover;
                    lines++;
                    characters += [...cleanLine].length + (hasCR ? 1 : 0);
                    const wordMatches = cleanLine.match(/\S+/g);
                    if (wordMatches) {
                        words += wordMatches.length;
                    }
                }

                this.push(JSON.stringify({ lines, words, characters }));
                callback();
            } catch (err) {
                callback(err);
            }
        },
    });

    return transform;
};

export const count = async (args, state) => {
    const parsed = parseArgs(args);

    if (!parsed.input) {
        throw new Error(INVALID_INPUT);
    }

    const inputPath = resolvePath(parsed.input, state.cwd);

    let result;

    try {
        const readable = createReadStream(inputPath);
        const countTransform = createCountTransform();

        const chunks = [];
        countTransform.on('data', (chunk) => chunks.push(chunk));

        await pipeline(readable, countTransform);

        result = JSON.parse(Buffer.concat(chunks).toString());
    } catch {
        throw new Error(OPERATION_FAILED);
    }

    console.log(`Lines: ${result.lines}`);
    console.log(`Words: ${result.words}`);
    console.log(`Characters: ${result.characters}`);

    console.log('File successfully counted!');
};