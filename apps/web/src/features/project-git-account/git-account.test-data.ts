import type {
  TGitAccount,
  TGitAccountKey,
  TGitGlobalDefault,
  TRepositoryAccount,
  TRepositoryRemote,
} from "@deveye/shared";

export function createAccount(username: string, overrides: Partial<TGitAccount> = {}): TGitAccount {
  return {
    host: "github.com",
    username,
    name: username[0].toUpperCase() + username.slice(1),
    email: `${username}@example.com`,
    sources: ["GitHub CLI"],
    hasSshKey: true,
    ...overrides,
  };
}

export function keyOf({ host, username }: TGitAccountKey): TGitAccountKey {
  return { host, username };
}

export function createRemote(overrides: Partial<TRepositoryRemote> = {}): TRepositoryRemote {
  return {
    name: "origin",
    protocol: "https",
    host: "github.com",
    urlHost: "github.com",
    auth: "default",
    ...overrides,
  };
}

export function createRepository(overrides: Partial<TRepositoryAccount> = {}): TRepositoryAccount {
  return {
    account: null,
    state: "none",
    name: null,
    email: null,
    isLocal: false,
    hasCustomConfig: false,
    hasCustomLogin: false,
    hasPreviousConfig: false,
    remotes: [createRemote()],
    ...overrides,
  };
}

export function createGlobalDefault(pusher: TGitAccount): TGitGlobalDefault {
  return { name: pusher.name, email: pusher.email, pushers: [keyOf(pusher)] };
}
