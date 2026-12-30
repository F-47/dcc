import { uiConfigSchema, type TUiConfig } from '@deveye/shared';
import { parse, printParseErrorCode, type ParseError } from 'jsonc-parser';
import { z } from 'zod';

export type TParsedUiConfig =
  { config: TUiConfig; error: null } | { config: null; error: string };

export function parseUiConfig(text: string): TParsedUiConfig {
  const json = text.replace(/^\uFEFF/, '');
  const errors: ParseError[] = [];
  const value: unknown = parse(json, errors, { allowTrailingComma: true });

  if (errors.length > 0) {
    const { error, offset } = errors[0];
    const line = json.slice(0, offset).split('\n').length;
    return {
      config: null,
      error: `Not valid JSON on line ${line}: ${printParseErrorCode(error)}`,
    };
  }

  const result = uiConfigSchema.safeParse(value);
  return result.success
    ? { config: result.data, error: null }
    : { config: null, error: z.prettifyError(result.error) };
}
