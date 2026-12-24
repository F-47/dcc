export const IS_DESKTOP = process.argv.includes('--desktop');
export const IS_APP = IS_DESKTOP || process.argv.includes('--app');
