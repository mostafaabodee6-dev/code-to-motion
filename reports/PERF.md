# Lighthouse before / after (local Worker, no CDN compression, simulated throttling)

Measured 2026-12-01 on the same machine. Byte sizes are uncompressed (production adds Brotli/gzip).

| Page | Device | Perf before → after | A11y | SEO | LCP s | CLS | KB |
|---|---|---|---|---|---|---|---|
| // | desktop | 100 → 100 | 100 → 100 | 100 → 100 | 0.54 → 0.53 | 0.016 → 0.028 | 2252 → 2300 |
| /explore// | desktop | 89 → 100 | 100 → 100 | 100 → 100 | 2.27 → 0.41 | 0.009 → 0.021 | 6632 → 7558 |
| /i/01/skill/skills/pdf/skill/md// | desktop | 100 → 99 | 97 → 100 | 100 → 100 | 0.44 → 0.41 | 0.042 → 0.071 | 2228 → 2242 |
| /prompts// | desktop | 99 → 100 | 100 → 100 | 100 → 100 | 0.9 → 0.41 | 0.017 → 0.02 | 3058 → 3196 |
| /skills// | desktop | — → 100 | — → 100 | — → 100 | — → 0.41 | — → 0.006 | — → 4185 |
| // | mobile | 76 → 74 | 100 → 100 | 100 → 100 | 5.67 → 6.55 | 0.042 → 0.042 | 2265 → 2312 |
| /explore// | mobile | 98 → 98 | 100 → 100 | 100 → 100 | 1.8 → 1.96 | 0.008 → 0 | 6632 → 7558 |
| /i/01/skill/skills/pdf/skill/md// | mobile | 97 → 97 | 100 → 100 | 100 → 100 | 1.95 → 1.96 | 0.004 → 0.001 | 2228 → 2242 |
| /prompts// | mobile | 98 → 89 | 100 → 100 | 100 → 100 | 1.8 → 1.96 | 0.007 → 0.187 | 3058 → 3196 |
| /skills// | mobile | — → 98 | — → 100 | — → 100 | — → 1.96 | — → 0.003 | — → 4198 |

CI budgets (desktop, best of two runs) from tests/perf.py on 2026-12-01: home 86, explore 87, skills 86, item page 93; accessibility 100 and SEO 100 on all four; CLS ≤ 0.1.
