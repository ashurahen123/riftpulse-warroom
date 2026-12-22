/**
 * License Guard — verifies NO proprietary GRID raw feeds or meta CSVs are tracked in git.
 * Mirrors the official check from stl-hackathon-2026-grid-starter/README.md.
 */
import { execSync } from 'node:child_process';

const FORBIDDEN = /\.(zst|jsonl|parquet|sqlite|duckdb)$|stl-hackathon-2026-grid-starter|^meta\/|\.cache\//i;

try {
  const out = execSync('git ls-files', { encoding: 'utf8' });
  const files = out.split(/\r?\n/).filter(Boolean);
  const violations = files.filter((f) => FORBIDDEN.test(f));
  if (violations.length > 0) {
    console.error('[LICENSE BLOCK] Forbidden GRID data files tracked in git:');
    for (const v of violations) console.error('  -', v);
    process.exit(1);
  }
  console.log(`[LICENSE PASS] Verified ${files.length} tracked files — 0 raw GRID data files present.`);
} catch (err) {
  console.error('[LICENSE WARN] git ls-files failed:', err.message);
  process.exit(1);
}
