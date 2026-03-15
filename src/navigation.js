import { stat, readdir } from 'fs/promises';
import { parse } from 'path';
import { resolvePath } from './utils/pathResolver.js';
import { INVALID_INPUT, OPERATION_FAILED } from './utils/constants.js';

const goUp = (state) => {
    const { root, dir } = parse(state.cwd);

    if (state.cwd === root) {
        return;
    }

    state.cwd = dir;
};

const changeDir = async (args, state) => {
    if (!args.length || !args[0]) {
        throw new Error(INVALID_INPUT);
    }

    const targetPath = resolvePath(args[0], state.cwd);

    let stats;
    try {
        stats = await stat(targetPath);
    } catch {
        throw new Error(OPERATION_FAILED);
    }

    if (!stats.isDirectory()) {
        throw new Error(OPERATION_FAILED);
    }

    state.cwd = targetPath;
};

const listDir = async (state) => {
    let entries;
    try {
        entries = await readdir(state.cwd, { withFileTypes: true });
    } catch {
        throw new Error(OPERATION_FAILED);
    }

    const folders = entries
        .filter((e) => e.isDirectory())
        .map((e) => ({ Name: e.name, Type: 'folder' }))
        .sort((a, b) => a.Name.localeCompare(b.Name));

    const files = entries
        .filter((e) => e.isFile())
        .map((e) => ({ Name: e.name, Type: 'file' }))
        .sort((a, b) => a.Name.localeCompare(b.Name));

    const all = [...folders, ...files];

    if (all.length) {
        const maxNameLength = Math.max(...all.map((e) => e.Name.length));

        for (const entry of all) {
            const paddedName = entry.Name.padEnd(maxNameLength + 2);
            console.log(`${paddedName}${entry.Type}`);
        }
    }
};

export const navigate = async (command, args, state) => {
    switch (command) {
        case 'up':
            goUp(state);
            break;
        case 'cd':
            await changeDir(args, state);
            break;
        case 'ls':
            await listDir(state);
            break;
        default:
            throw new Error(INVALID_INPUT);
    }
};