import { test } from "node:test";
import assert from "node:assert/strict";
import { DROPPED_NOTE, TRANSCRIPT_MAX_BYTES, Transcript } from "../site/client/transcript.ts";

const bytes = (s: string) => new TextEncoder().encode(s);

test("the transcript is the output as plain text", () => {
  const t = new Transcript();
  t.add(bytes("\x1b[?2004h\x1b[01;32mseed@VM\x1b[00m:~$ "));
  t.add(bytes("ls\r\nfile\r\n"));
  assert.equal(t.text(), "seed@VM:~$ ls\nfile\n");
});

test("it keeps the last 2 MB and says that earlier output was dropped", () => {
  const t = new Transcript();
  const chunk = new Uint8Array(1024 * 1024).fill(0x61);
  t.add(chunk);
  t.add(chunk);
  assert.ok(!t.text().startsWith(DROPPED_NOTE));
  t.add(bytes("END"));
  assert.equal(t.bytes, TRANSCRIPT_MAX_BYTES);
  const text = t.text();
  assert.ok(text.startsWith(DROPPED_NOTE));
  assert.ok(text.endsWith("aEND"));
});

test("it copies what it is given, because a stream may reuse its buffer", () => {
  const t = new Transcript();
  const buf = bytes("abc");
  t.add(buf);
  buf.fill(0x7a);
  assert.equal(t.text(), "abc");
});
