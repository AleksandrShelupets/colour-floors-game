# Post-pipeline checks

The vanilla stack profile declares no post-pipeline checks; the orchestrator ran the project's own commands.

- `node --test` → 90 tests, 90 pass, 0 fail
- `npm run build` → dist/index.html, dist/favicon.svg, dist/assets/app-4TK5M64E.js (42.9 KB), dist/assets/styles-JW7I3LQO.css (5.8 KB)

```json post-checks
[{"command": "node --test", "exit_code": 0}, {"command": "npm run build", "exit_code": 0}]
```
