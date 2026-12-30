export const SSH_COMMAND = 'core.sshCommand';
export const IDENTITY_KEYS = ['user.name', 'user.email'];

const LOGIN_KEY = /^credential\..+\.(helper|username)$/;

export function loginKeys(origin: string) {
  return [`credential.${origin}.helper`, `credential.${origin}.username`];
}

// Names as `git config --list` prints them, where section and key are lower case.
export function listedAccountKeys(origins: string[], hasSshRemote: boolean) {
  return [
    ...IDENTITY_KEYS,
    ...origins.flatMap(loginKeys),
    ...(hasSshRemote ? [SSH_COMMAND.toLowerCase()] : []),
  ];
}

// The repository's own config holds the backup, so a copied repository could plant any key in it.
// Only the keys DevEye writes are put back.
export function isAccountConfigKey(key: string) {
  const name = key.toLowerCase();

  return (
    IDENTITY_KEYS.includes(name) ||
    name === SSH_COMMAND.toLowerCase() ||
    LOGIN_KEY.test(name)
  );
}
