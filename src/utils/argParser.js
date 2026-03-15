export const parseArgs = (args) => {
    const result = {};

    let i = 0;
    while (i < args.length) {
        const token = args[i];

        if (token.startsWith('--')) {
            const key = token.slice(2);

            if (!key) {
                i++;
                continue;
            }

            const next = args[i + 1];

            if (next !== undefined && !next.startsWith('--')) {
                result[key] = next;
                i += 2;
            } else {
                result[key] = true;
                i++;
            }
        } else {
            i++;
        }
    }

    return result;
};