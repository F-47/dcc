export const IS_DESKTOP = process.argv.includes('--desktop');
export const IS_APP = IS_DESKTOP || process.argv.includes('--app');
// Its terminal belongs to the user, while the desktop app's output goes to a log file.
export const IS_BROWSER_APP = IS_APP && !IS_DESKTOP;
