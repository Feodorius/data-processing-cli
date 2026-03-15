import { workerData, parentPort } from 'worker_threads';
import { createReadStream } from 'fs';

const { filePath, start, end } = workerData;

const processChunk = async () => {
    const stats = {
        total: 0,
        levels: {},
        status: { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 },
        paths: {},
        responseTimeSum: 0,
    };

    const readable = createReadStream(filePath, {
        start,
        end,
        encoding: 'utf-8',
    });

    let leftover = '';

    const parseLine = (line) => {
        const trimmed = line.trim();
        if (!trimmed) return;

        const parts = trimmed.split(' ');
        if (parts.length < 7) return;

        const [, level, , statusCode, responseTimeMs, , path] = parts;

        stats.total++;

        stats.levels[level] = (stats.levels[level] || 0) + 1;

        const code = parseInt(statusCode, 10);
        if (code >= 200 && code < 300) stats.status['2xx']++;
        else if (code >= 300 && code < 400) stats.status['3xx']++;
        else if (code >= 400 && code < 500) stats.status['4xx']++;
        else if (code >= 500 && code < 600) stats.status['5xx']++;

        stats.paths[path] = (stats.paths[path] || 0) + 1;

        const responseTime = parseFloat(responseTimeMs);
        if (!isNaN(responseTime)) {
            stats.responseTimeSum += responseTime;
        }
    };

    await new Promise((resolve, reject) => {
        readable.on('data', (chunk) => {
            const text = leftover + chunk;
            const lines = text.split('\n');
            leftover = lines.pop();

            for (const line of lines) {
                parseLine(line);
            }
        });

        readable.on('end', () => {
            if (leftover) {
                parseLine(leftover);
            }
            resolve();
        });

        readable.on('error', reject);
    });

    return stats;
};

processChunk()
    .then((stats) => parentPort.postMessage(stats))
    .catch((err) => parentPort.postMessage({ error: err.message }));