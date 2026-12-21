/**
 * Command-line access to the local expense tracker (same data as /expense-tracker).
 *
 *   npx tsx scripts/expense.ts scan [--from YYYY-MM-DD] [--to YYYY-MM-DD]
 *   npx tsx scripts/expense.ts reprocess   # re-read downloaded PDFs after a parser change
 *   npx tsx scripts/expense.ts summary
 *
 * Without dates, scan covers the last 30 days. Unlocked statement text is
 * written to .data/expense/text/ for writing bank-specific parsers.
 */
import { ExpenseService } from '../server/expense/service';

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}

const day = (d: Date) => d.toISOString().slice(0, 10);

async function main() {
  try {
    process.loadEnvFile('.env');
  } catch {
    // No .env: scan will explain what is missing.
  }
  const service = new ExpenseService(process.cwd(), process.env);
  const command = process.argv[2] ?? 'summary';

  if (command === 'scan') {
    const to = arg('to') ?? day(new Date());
    const from = arg('from') ?? day(new Date(Date.now() - 30 * 86_400_000));
    console.log(`Scanning mail from ${from} to ${to}...`);
    await service.scan(from, to);
  } else if (command === 'reprocess') {
    await service.reprocess();
  } else if (command !== 'summary') {
    console.error(`Unknown command "${command}". Use scan, reprocess or summary.`);
    process.exit(1);
  }

  const state = await service.state();
  console.log('\nSenders');
  for (const s of state.sources) {
    console.log(
      `  ${s.enabled ? 'on ' : 'off'}  ${s.name} <${s.address}>  ${s.kind}  ` +
        `${s.statementCount} PDF(s)  password: ${s.hasPassword ? 'saved' : 'none'}`,
    );
  }
  console.log('\nStatements');
  for (const st of state.statements) {
    console.log(
      `  ${st.id}  ${st.receivedAt.slice(0, 10)}  ${st.status.padEnd(15)} ` +
        `${String(st.transactionCount).padStart(4)} txns  ${st.parser ?? '-'}  ${st.filename}`,
    );
    if (st.status === 'parsed' || st.status === 'no_transactions') {
      console.log(
        `      out ${st.moneyOut.toFixed(2)}  in ${st.moneyIn.toFixed(2)}  ` +
          (st.check
            ? `${st.check.ok ? 'OK' : 'MISMATCH'}: ${st.check.message}`
            : 'no totals to check'),
      );
    }
  }
  console.log(`\n${state.transactions.length} transactions in total.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
