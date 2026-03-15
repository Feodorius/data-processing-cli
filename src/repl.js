import { navigate } from './navigation.js';
import { csvToJson } from './commands/csvToJson.js';
import { jsonToCsv } from './commands/jsonToCsv.js';
import { count } from './commands/count.js';
import { hash } from './commands/hash.js';
import { hashCompare } from './commands/hashCompare.js';
import { encrypt } from './commands/encrypt.js';
import { decrypt } from './commands/decrypt.js';
import { logStats } from './commands/logStats.js';
import { INVALID_INPUT } from './utils/constants.js';

const printCwd = (state) => {
    console.log(`You are currently in ${state.cwd}`);
};

const parseLine = (line) => {
    const tokens = [];
    let current = '';
    let inQuotes = false;
    let quoteChar = '';

    for (const char of line) {
        if (inQuotes) {
            if (char === quoteChar) {
                inQuotes = false;
            } else {
                current += char;
            }
        } else if (char === '"' || char === "'") {
            inQuotes = true;
            quoteChar = char;
        } else if (char === ' ') {
            if (current) {
                tokens.push(current);
                current = '';
            }
        } else {
            current += char;
        }
    }

    if (current) {
        tokens.push(current);
    }

    return tokens;
};

const COMMANDS = {
    up: (args, state) => navigate('up', args, state),
    cd: (args, state) => navigate('cd', args, state),
    ls: (args, state) => navigate('ls', args, state),

    'csv-to-json': (args, state) => csvToJson(args, state),
    'json-to-csv': (args, state) => jsonToCsv(args, state),
    count: (args, state) => count(args, state),
    hash: (args, state) => hash(args, state),
    'hash-compare': (args, state) => hashCompare(args, state),
    encrypt: (args, state) => encrypt(args, state),
    decrypt: (args, state) => decrypt(args, state),
    'log-stats': (args, state) => logStats(args, state),
};

export const handleCommand = async (line, state) => {
    const tokens = parseLine(line);

    if (!tokens.length) {
        console.log(INVALID_INPUT);
        return;
    }

    const [command, ...args] = tokens;
    const handler = COMMANDS[command];

    if (!handler) {
        console.log(INVALID_INPUT);
        return;
    }

    try {
        await handler(args, state);
        printCwd(state);
    } catch (err) {
        if (err.message === INVALID_INPUT) {
            console.log(INVALID_INPUT);
        } else {
            console.log('Operation failed');
        }
    }
};