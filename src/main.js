import { createInterface } from 'readline';
import { homedir } from 'os';
import { handleCommand } from './repl.js';

export const state = {
    cwd: homedir(),
};

const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
});

const printCwd = () => {
    console.log(`You are currently in ${state.cwd}`);
};

const prompt = () => {
    rl.question('> ', async (input) => {
        const trimmed = input.trim();

        if (trimmed === '.exit') {
            shutdown();
            return;
        }

        if (trimmed) {
            await handleCommand(trimmed, state);
        }

        prompt();
    });
};

const shutdown = () => {
    console.log('Thank you for using Data Processing CLI!');
    rl.close();
    process.exit(0);
};

rl.on('SIGINT', () => {
    shutdown();
});

console.log('Welcome to Data Processing CLI!');
printCwd();
prompt();