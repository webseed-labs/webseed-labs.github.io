"""Narration with Microsoft Edge's neural voices (edge-tts), with word boundaries.

Run with the tts venv's Python:  tts.py BATCH.json
BATCH: {"voice": ..., "rate": "+0%", "items": [{"text", "mp3", "json"}]}. For each
item writes the recording and its word boundaries ([{t, d, w}], seconds).
Each item (a sentence) is one continuous recording at 1x.
"""
import asyncio
import json
import os
import sys
import time

import edge_tts


async def synth(text, voice, rate, mp3, js):
    proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
    c = edge_tts.Communicate(text, voice, rate=rate, boundary="WordBoundary", proxy=proxy)
    words = []
    with open(mp3 + ".part", "wb") as f:
        async for ch in c.stream():
            if ch["type"] == "audio":
                f.write(ch["data"])
            elif ch["type"] == "WordBoundary":
                words.append({"t": ch["offset"] / 1e7, "d": ch["duration"] / 1e7, "w": ch["text"]})
    if not words:
        raise RuntimeError("no word boundaries returned")
    os.replace(mp3 + ".part", mp3)
    with open(js, "w") as f:
        json.dump(words, f, indent=0)


def main():
    batch = json.load(open(sys.argv[1]))
    for item in batch["items"]:
        for attempt in range(6):
            try:
                asyncio.run(synth(item["text"], batch["voice"], batch.get("rate", "+0%"), item["mp3"], item["json"]))
                break
            except Exception as e:  # network hiccups: retry with backoff
                print(f"tts attempt {attempt + 1} failed: {e}", file=sys.stderr)
                time.sleep(2 + 3 * attempt)
        else:
            return 1
    print(f"tts: {len(batch['items'])} sentence(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
