import { parentPort, workerData } from 'node:worker_threads';
import { readOpencodeSkillUses } from './skill-uses.js';
import { readOpencodeTokens } from './tokens.js';

const READERS = { skills: readOpencodeSkillUses, tokens: readOpencodeTokens };

export type TOpencodeRead = { kind: keyof typeof READERS; path: string };

const { kind, path } = workerData as TOpencodeRead;

parentPort?.postMessage(READERS[kind](path));
