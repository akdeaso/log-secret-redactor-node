# Fastest Log Secret Redactor: Mask PII & Keys

[![make.fun · u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![rank](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/akdeaso/log-secret-redactor-node/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![reward](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/akdeaso/log-secret-redactor-node/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)

Entry for the [make.fun bounty](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f):
`main.ts` (plain JavaScript, CommonJS) reads the one file in `/input`,
masks API keys, email addresses and card numbers in the brief's order,
and writes `/output/<id>.out` byte-for-byte otherwise unchanged.

## Approach

The file is read and written as latin1, so one character is one byte:
the patterns only name ASCII, and valid UTF-8 multi-byte sequences hold
no ASCII bytes, so they pass through with no transcode in either
direction.

Keys (pass 1) and cards (pass 3) use the brief's regexes directly —
V8's native search handles them in a few milliseconds on a megabyte
log. Emails (pass 2) do not use the regex: it backtracks over every
long alphanumeric run that turns out to hold no `@` (hex ids, base64,
SQL fragments), which was about 65 ms of the 73 ms naive total on the
1.8 MB practice log. Instead the email pass anchors at each `@` with
`indexOf`, expands left over the local-part class and right over the
domain class using a 256-entry class table, and takes the rightmost
dot that still has two letters after it — exactly the leftmost,
greediest match the regex would take for that `@`, resuming after the
match end like `replace` with `/g`. Because the passes run in the
brief's order on successive strings, interactions such as a key inside
an email (`john.[KEY]@corp.com` is no email) and a card glued to an
email (`[EMAIL][CARD]`) fall out naturally.

## Verification

Byte-identical to the brief's three sequential regex replaces on all
four kit examples (including the 1.8 MB practice log) and on 180,066
fuzz cases: alphabet soup, structured token mixes, mutated
keys/emails/cards, and the rules' edge cases (keys inside words and
emails, `a@b.co1`, `a@b.com.x@y.org`, five-group cards, non-ASCII next
to matches, CRLF, empty input, no final newline).

Local medians (Node 24, in-process, 1.8 MB inputs, median of 11 after
warm-up) against the naive three-regex reference: practice log 9.9 ms
vs 71.8–77.8 ms, no-match
log 4.0 vs 26.8 ms, near-miss log 7.8 vs 41.9 ms, dense-match log 9.3
vs 21.3 ms, sparse log 5.5 vs 24.9 ms. End to end as a process on the
practice log, startup included: 165–172 ms vs 245–250 ms.

## Run it

```bash
node main.ts   # reads /input/<id>.in, writes /output/<id>.out
```
