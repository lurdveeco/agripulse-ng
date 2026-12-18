// Reads Vitest's JSON report and writes the pass count to src/data/testResults.json
// for the "Unit tests" badge. Run via: npm run test:record
import { readFileSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'

const report = JSON.parse(readFileSync('.vitest-results.json', 'utf8'))

const files = report.testResults.map((f) => {
  const tests = f.assertionResults ?? []
  return {
    file: basename(f.name),
    passed: tests.filter((t) => t.status === 'passed').length,
    failed: tests.filter((t) => t.status === 'failed').length,
  }
})

const out = {
  passed: report.numPassedTests,
  failed: report.numFailedTests,
  total: report.numTotalTests,
  test_files: files.length,
  ran_at: new Date(report.startTime).toISOString(),
  tool: 'vitest',
  files,
}

writeFileSync('src/data/testResults.json', JSON.stringify(out, null, 2) + '\n')
console.log(`testResults.json: ${out.passed}/${out.total} passed, ${out.failed} failed`)
