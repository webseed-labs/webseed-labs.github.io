// A lab's film (videos/README.md): what the build reads from its MP4.

/** An MP4's length in seconds, from its movie header (mvhd). */
export function mp4Seconds(data: Uint8Array, name: string): number {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  for (let i = 4; i + 32 <= data.length; i++) {
    // "mvhd", then its version: 0 has 32-bit times, 1 has 64-bit ones.
    if (data[i] !== 0x6d || data[i + 1] !== 0x76 || data[i + 2] !== 0x68 || data[i + 3] !== 0x64) continue;
    const v1 = data[i + 4] === 1;
    const scale = view.getUint32(i + (v1 ? 24 : 16));
    const duration = v1 ? Number(view.getBigUint64(i + 28)) : view.getUint32(i + 20);
    if (scale > 0) return duration / scale;
  }
  throw new Error(`${name}: no movie header`);
}
