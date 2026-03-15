import { resolve, isAbsolute } from 'path';

export const resolvePath = (inputPath, cwd) => {
    if (isAbsolute(inputPath)) {
        return inputPath;
    }
    return resolve(cwd, inputPath);
};