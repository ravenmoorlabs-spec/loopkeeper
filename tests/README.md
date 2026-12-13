# Tests

End-to-end and security tests (Playwright + Chrome).

1. Serve the app: `python3 -m http.server 8765` in the repo root
2. Run: `python3 tests/e2e.py` (or `python3 tests/e2e.py security_` for a subset)

`make_pattern.py` regenerates the sample PDF pattern.
