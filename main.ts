// Log Secret Redactor: mask API keys, emails and card numbers, in that
// order, leaving every other byte untouched.
//
// The file is read and written as latin1, so one character is one byte:
// the patterns only name ASCII, valid UTF-8 multi-byte sequences contain
// no ASCII bytes, and they pass through unchanged with no transcode.
//
// Pass 1 (keys) and pass 3 (cards) are the brief's regexes: V8's native
// search handles them in a few milliseconds on a megabyte log. Pass 2
// (emails) is not: the email regex backtracks over every long
// alphanumeric run that turns out to hold no '@' (hex ids, base64, SQL),
// which costs ~65 ms of the ~73 ms naive total on the practice log.
// So emails are scanned anchored at each '@' instead: expand left over
// the local-part class, expand right over the domain class, then take
// the rightmost dot that still has two letters after it. That is exactly
// the leftmost, greediest match the regex would take for that '@', and
// matches are resumed after their end just like replace with /g.
const fs = require('fs');

// Character classes for the email pass, one bit each:
// 1 = local part [A-Za-z0-9._%+-], 2 = domain [A-Za-z0-9.-], 4 = letter.
const T = new Uint8Array(256);
for (let c = 48; c <= 57; c++) T[c] = 3;
for (let c = 65; c <= 90; c++) T[c] = 7;
for (let c = 97; c <= 122; c++) T[c] = 7;
T[46] = 3; // .
T[45] = 3; // -
T[95] = 1; // _
T[37] = 1; // %
T[43] = 1; // +

function redactEmails(s) {
  const n = s.length;
  let pos = 0; // search resumes here (end of the previous match)
  let last = 0; // output is copied from here
  let out = '';
  for (;;) {
    const a = s.indexOf('@', pos);
    if (a < 0) break;
    // Local part: maximal run of local-class chars ending at the '@',
    // never reaching back before pos. Empty means no match at this '@'.
    let L = a;
    while (L > pos && (T[s.charCodeAt(L - 1)] & 1)) L--;
    if (L === a) { pos = a + 1; continue; }
    // Domain run: maximal run of domain-class chars after the '@'.
    let R = a + 1;
    while (R < n && (T[s.charCodeAt(R)] & 2)) R++;
    // The regex's greedy domain backtracks to the rightmost dot with at
    // least two letters after it (and at least one domain char before
    // it); the match then ends after the full letter run past that dot.
    let e = -1;
    for (let d = R - 1; d >= a + 2; d--) {
      if (s.charCodeAt(d) === 46 && d + 2 < R &&
          (T[s.charCodeAt(d + 1)] & 4) && (T[s.charCodeAt(d + 2)] & 4)) {
        e = d + 3;
        while (e < R && (T[s.charCodeAt(e)] & 4)) e++;
        break;
      }
    }
    if (e < 0) { pos = a + 1; continue; }
    out += s.slice(last, L) + '[EMAIL]';
    last = e;
    pos = e;
  }
  return last ? out + s.slice(last) : s;
}

// One test per run: the only file in /input is <id>.in, answer <id>.out.
const name = fs.readdirSync('/input')[0];
let text = fs.readFileSync('/input/' + name, 'latin1');
text = text.replace(/(?:mfk|sk|pk)_[A-Za-z0-9_-]{12,}/g, '[KEY]');
text = redactEmails(text);
text = text.replace(/\b(?:\d{4}[- ]?){3}\d{4}\b/g, '[CARD]');
fs.writeFileSync('/output/' + name.slice(0, -3) + '.out', text, 'latin1');
process.exit(0);
