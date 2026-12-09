# PR Risk Radar: DEVLOG

## 2026-12-09: Shipped v1

**What got built:** a browser tool that scores a GitHub pull request 0–100 from explainable signals, with a reviewer checklist and a shareable link. Pure rules, a Web Worker, 55 tests, CI.

**Why this idea:** AI code review and "risk-based review" are the 2026 trend (Codacy, Qodo, Unblocked and Cortex all ship some form of it). Most are paid, SaaS, or opaque scores. A no-key, local, explainable version fills that gap and is useful to any dev reviewing a PR.

**Ideas weighed:** PR Risk Radar (chosen: clear demand, buildable in one run, differentiated by being local and explainable), Prompt Regression Lab (needs eval design time), Hinglish Meeting Notes, Receipt OCR Ledger (crowded). Scores were judgment calls, not measured.

**Key decision:** every factor is a named rule with points and a detail string. A single opaque "AI score" would be easy to build and impossible to trust. Each point has a reason you can click through.

**Hard bug and fix:** `---`/`+++` lines inside a hunk look exactly like file headers, so a deleted line starting with `-- ` split a file. Fixed by tracking `inHunk` and only reading headers outside hunks. A regression test covers it.

**Second bug:** the test suite shared URL state, so a `#d=` share link from one test loaded the sample into the next. Fixed by resetting the hash in `afterEach`.

**Lesson:** make every score explainable, and test the parser against the awkward cases first (CRLF, renames, plain patches).

**Screenshots:** marketing/slide-01.png to slide-08.png, marketing/pr-risk-radar-carousel.pdf, caption in marketing/caption.txt. Built from the live app with the sample PR. Slides were checked visually and two layout fixes were made (cover wrap, bottom caption overlap).
