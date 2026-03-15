import { stat, mkdir, writeFile } from 'fs/promises';
import { Worker } from 'worker_threads';
import { cpus } from 'os';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { parseArgs } from '../utils/argParser.js';
import { resolvePath } from '../utils/pathResolver.js';
import { INVALID_INPUT, OPERATION_FAILED } from '../utils/constants.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const WORKER_PATH = resolve(__dirname, '../workers/logWorker.js');

const runWorker = (filePath, start, end) => {
    return new Promise((resolve, reject) => {
        const worker = new Worker(WORKER_PATH, {
            workerData: { filePath, start, end },
        });

        worker.on('message', (result) => {
            if (result.error) {
                reject(new Error(result.error));
            } else {
                resolve(result);
            }
        });

        worker.on('error', reject);
    });
};

const mergeStats = (partialStats) => {
    const merged = {
        total: 0,
        levels: {},
        status: { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 },
        paths: {},
        responseTimeSum: 0,
    };

    for (const stats of partialStats) {
        merged.total += stats.total;

        for (const [level, count] of Object.entries(stats.levels)) {
            merged.levels[level] = (merged.levels[level] || 0) + count;
        }

        for (const key of Object.keys(merged.status)) {
            merged.status[key] += stats.status[key];
        }

        for (const [path, count] of Object.entries(stats.paths)) {
            merged.paths[path] = (merged.paths[path] || 0) + count;
        }

        merged.responseTimeSum += stats.responseTimeSum;
    }

    return merged;
};

const buildResult = (merged) => {
    const topPaths = Object.entries(merged.paths)
        .map(([path, count]) => ({ path, count }))
        .sort((a, b) => a.path.localeCompare(b.path));

    const avgResponseTimeMs =
        merged.total > 0
            ? Math.round((merged.responseTimeSum / merged.total) * 100) / 100
            : 0;

    return {
        total: merged.total,
        levels: merged.levels,
        status: merged.status,
        topPaths,
        avgResponseTimeMs,
    };
};

const splitFileIntoChunks = async (filePath, numChunks) => {
    const { size } = await stat(filePath);

    if (size === 0) return [];

    const chunkSize = Math.ceil(size / numChunks);
    const chunks = [];

    const { createReadStream } = await import('fs');

    let currentPos = 0;
    let chunkStart = 0;

    await new Promise((resolve, reject) => {
        const readable = createReadStream(filePath, { encoding: 'utf-8' });
        let buffer = '';
        let bufferStart = 0;

        readable.on('data', (chunk) => {
            buffer += chunk;
            const lines = buffer.split('\n');
            buffer = lines.pop();

            for (const line of lines) {
                currentPos = bufferStart + line.length + 1;

                if (currentPos - chunkStart >= chunkSize && chunks.length < numChunks - 1) {
                    chunks.push({ start: chunkStart, end: currentPos - 1 });
                    chunkStart = currentPos;
                }

                bufferStart = currentPos;
            }
        });

        readable.on('end', () => {
            chunks.push({ start: chunkStart, end: size - 1 });
            resolve();
        });

        readable.on('error', reject);
    });

    return chunks;
};

export const logStats = async (args, state) => {
    const parsed = parseArgs(args);

    if (!parsed.input || !parsed.output) {
        throw new Error(INVALID_INPUT);
    }

    const inputPath = resolvePath(parsed.input, state.cwd);
    const outputPath = resolvePath(parsed.output, state.cwd);

    await mkdir(dirname(outputPath), { recursive: true });

    try {
        const numCores = cpus().length;
        const chunks = await splitFileIntoChunks(inputPath, numCores);

        const partialStats = await Promise.all(
            chunks.map(({ start, end }) => runWorker(inputPath, start, end))
        );

        const merged = mergeStats(partialStats);
        const result = buildResult(merged);

        await writeFile(outputPath, JSON.stringify(result, null, 2));
    } catch {
        throw new Error(OPERATION_FAILED);
    }

    console.log('Log stats successfully calculated!');
};