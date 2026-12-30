import {
  JETBRAINS_GIT_SOURCE,
  MANUAL_GIT_SOURCE,
  type TGitAccount,
  type TGitGlobalIdentity,
  type TGitLoginSource,
} from "@dcc/shared";

export function isGlobalDefault({ name, email }: TGitAccount, globalIdentity?: TGitGlobalIdentity) {
  return Boolean(name && email) && name === globalIdentity?.name && email === globalIdentity?.email?.toLowerCase();
}

export function isAddedManually({ sources }: TGitAccount) {
  return sources.includes(MANUAL_GIT_SOURCE);
}

// The tools DevEye can sign the account out of.
export function findLoginSources({ sources }: TGitAccount) {
  return sources.filter(
    (source): source is TGitLoginSource => source !== MANUAL_GIT_SOURCE && source !== JETBRAINS_GIT_SOURCE,
  );
}
