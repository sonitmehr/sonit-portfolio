// Picks the parser for a statement. There is no catch-all: a bank without
// its own parser is reported as "no parser yet" rather than guessed at.
// To add a bank, look at its unlocked text in .data/expense/text/ and add a
// parser to banks.ts.
import { BANK_PARSERS } from './banks';
import type { ParseContext } from './common';

export function pickParser(ctx: ParseContext, text: string) {
  return BANK_PARSERS.find((p) => p.matches(ctx, text)) ?? null;
}

export type { ParseContext, ParseResult, StatementParser, StatementTotals } from './common';
