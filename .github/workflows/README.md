# GitHub Actions Security Flow

LifeSuite uses five focused workflows:

1. **Security Scan** records all Bandit findings and blocks high-severity Python findings.
2. **Secret Leak Detection** scans the current tree for verified secrets, provider-key patterns, and tracked private files.
3. **Code Quality Gate** validates Python and JavaScript syntax, tests, whitespace, and tracked file sizes.
4. **Dependency Security** audits only the dependencies declared by LifeSuite and also runs daily.
5. **Master Gate** enforces the connector-free public boundary, rejects release/signing artifacts, and validates the releasable source.

The workflows intentionally avoid keyword-only password detection, localhost-IP detection, and `file` descriptions containing the word `executable`; those checks produced false positives for ordinary variables, loopback networking, scripts, and image assets.

Configure `main` branch protection to require these checks:

- `Python Security Analysis`
- `Verified Secret Scan`
- `Syntax and Test Gate`
- `Declared Dependency Audit` when dependency files change
- `Level 3 - Release Ready`
