# Contributing

Thanks for helping. Noetivus is licensed under the [Apache License 2.0](LICENSE);
contributions are accepted under the same license.

## Getting started

The report (`scripts/claude-report.js` and `src/claude-*.js`) needs Node.js 18
or newer and no dependencies. The test suite and the experimental server need
Node.js 22.13 or newer:

```sh
npm ci --ignore-scripts
npm test
npm run format:check
```

Open a pull request with a focused change: the problem, the change, tests, and
any limitation it leaves. Never commit credentials, prompts, transcripts or
report files from real sessions; use synthetic fixtures in tests.

## Most useful contributions

1. **Report checks on real sessions.** Run the report and compare its cost
   with Claude Code's own figure (the cost check). Open an issue with the
   anonymized `--share` file if the gap is large or the numbers look wrong,
   plus your `claude --version`.
2. **Before/after comparisons.** Apply one recommendation for a week or two
   and share both files and whether the work went as well. These are the
   evidence the project lacks most.
3. **Transcript format changes.** Claude Code's transcript format is not
   documented. Fixes for new versions are welcome, with a minimal synthetic
   fixture.
4. **Prices.** When Anthropic changes prices, update `src/claude-pricing.js`
   with the source and date.

Discuss larger features in an issue first. Report results as they are,
including ones where a recommendation did not help.
