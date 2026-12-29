// Minimal MP4 writer: one H.264 track (constant frame rate) and one AAC-LC track, index first. Runs in the browser, no dependencies.
const u8 = (...a) => new Uint8Array(a), u16 = (n) => u8(n >> 8 & 255, n & 255), u32 = (n) => u8(n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255), str = (s) => new TextEncoder().encode(s);
const cat = (a) => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
const box = (type, ...a) => { const b = cat(a); return cat([u32(b.length + 8), str(type), b]); }, full = (type, v, flags, ...a) => box(type, u32(v * 0x1000000 + flags), ...a);
const table = (list) => cat([u32(list.length), ...list]), MATRIX = cat([65536, 0, 0, 0, 65536, 0, 0, 0, 0x40000000].map(u32)), MOVIE = 48000;
const runs = (v) => { const o = []; for (const x of v) o.length && o.at(-1)[1] === x ? o.at(-1)[0]++ : o.push([1, x]); return table(o.map(([n, x]) => cat([u32(n), u32(x)]))); };

/** ADTS file -> { packets, asc, rate, channels } */
export function parseAdts(b) {
  const packets = []; let p = 0, asc, rate, channels;
  while (p + 7 <= b.length) {
    if (b[p] !== 255 || (b[p + 1] & 0xf0) !== 0xf0) throw new Error("bad ADTS sync at " + p);
    const len = (b[p + 3] & 3) << 11 | b[p + 4] << 3 | b[p + 5] >> 5, head = b[p + 1] & 1 ? 7 : 9;
    if (!asc) { const obj = (b[p + 2] >> 6) + 1, fi = b[p + 2] >> 2 & 15; channels = (b[p + 2] & 1) << 2 | b[p + 3] >> 6; rate = [96000, 88200, 64000, 48000, 44100, 32000, 24000][fi]; asc = u8(obj << 3 | fi >> 1, (fi & 1) << 7 | channels << 3); }
    packets.push(b.subarray(p + head, p + len)); p += len;
  }
  return { packets, asc, rate, channels };
}
/** video: { chunks:[{data,key,frame}], avcC, w, h, fps }, audio: parseAdts result cut to [from, to] seconds of the soundtrack */
export function writeMp4(video, audio, from, to) {
  const n = video.chunks.length, TS = video.fps * 256, dur = Math.round((n / video.fps) * MOVIE);
  const lag = Math.max(...video.chunks.map((c, i) => i - c.frame)); // 0 unless the encoder reorders frames
  const s0 = Math.round(from * audio.rate), first = Math.floor(s0 / 1024), last = Math.min(audio.packets.length, Math.ceil((Math.round(to * audio.rate) + 1024) / 1024)), ap = audio.packets.slice(first, last);
  const skip = 1024 + s0 - first * 1024; // 1024 = encoder priming
  const samples = [video.chunks.map((c) => c.data), ap], per = [video.fps / 2, Math.round(audio.rate / 1024 / 2)], order = [], chunkAt = [[], []];
  for (let i = 0; i * per[0] < n || i * per[1] < ap.length; i++) for (const k of [0, 1]) { const g = samples[k].slice(i * per[k], (i + 1) * per[k]); if (g.length) order.push([k, g]); }
  const ftyp = box("ftyp", str("isom"), u32(512), str("isomiso2avc1mp41"));
  const stsc = (total, p) => { const l = [cat([u32(1), u32(p), u32(1)])], r = total % p; if (r && total > p) l.push(cat([u32(Math.floor(total / p) + 1), u32(r), u32(1)])); else if (r) l[0] = cat([u32(1), u32(r), u32(1)]); return full("stsc", 0, 0, table(l)); };
  const trak = (id, vid, ts, mdur, media, entry, extra, k) => box("trak",
    full("tkhd", 0, 3, u32(0), u32(0), u32(id), u32(0), u32(dur), u32(0), u32(0), u16(0), u16(vid ? 0 : 1), u16(vid ? 0 : 256), u16(0), MATRIX, u32(vid ? video.w * 65536 : 0), u32(vid ? video.h * 65536 : 0)),
    box("edts", full("elst", 0, 0, u32(1), u32(dur), u32(media), u32(65536))),
    box("mdia", full("mdhd", 0, 0, u32(0), u32(0), u32(ts), u32(mdur), u16(0x55c4), u16(0)), full("hdlr", 0, 0, u32(0), str(vid ? "vide" : "soun"), u32(0), u32(0), u32(0), str(vid ? "Video\0" : "Sound\0")),
      box("minf", vid ? full("vmhd", 0, 1, u32(0), u32(0)) : full("smhd", 0, 0, u32(0)), box("dinf", full("dref", 0, 0, u32(1), full("url ", 0, 1))),
        box("stbl", full("stsd", 0, 0, u32(1), entry), ...extra, stsc(samples[k].length, per[k]), full("stsz", 0, 0, u32(0), table(samples[k].map((s) => u32(s.length)))), full("stco", 0, 0, table(chunkAt[k].map(u32)))))));
  const avc1 = box("avc1", u32(0), u16(0), u16(1), new Uint8Array(16), u16(video.w), u16(video.h), u32(0x480000), u32(0x480000), u32(0), u16(1), new Uint8Array(32), u16(24), u16(65535), box("avcC", video.avcC), box("colr", str("nclx"), u16(1), u16(1), u16(1), u8(0)), box("pasp", u32(1), u32(1)));
  const br = Math.round(ap.reduce((s, x) => s + x.length, 0) * 8 / (ap.length * 1024 / audio.rate));
  const dcd = cat([u8(4, 15 + audio.asc.length, 0x40, 0x15, 0, 0, 0), u32(br), u32(br), u8(5, audio.asc.length), audio.asc]);
  const mp4a = box("mp4a", u32(0), u16(0), u16(1), u32(0), u32(0), u16(audio.channels), u16(16), u32(0), u16(audio.rate), u16(0), full("esds", 0, 0, u8(3, 3 + dcd.length + 3), u16(2), u8(0), dcd, u8(6, 1, 2)));
  const moov = () => box("moov", full("mvhd", 0, 0, u32(0), u32(0), u32(MOVIE), u32(dur), u32(65536), u16(256), u16(0), u32(0), u32(0), MATRIX, new Uint8Array(24), u32(3)),
    trak(1, true, TS, n * 256, lag * 256, avc1, [full("stts", 0, 0, u32(1), u32(n), u32(256)), ...(lag ? [full("ctts", 0, 0, runs(video.chunks.map((c, i) => (c.frame + lag - i) * 256)))] : []), full("stss", 0, 0, table(video.chunks.flatMap((c, i) => (c.key ? [u32(i + 1)] : []))))], 0),
    trak(2, false, audio.rate, ap.length * 1024, skip, mp4a, [full("stts", 0, 0, u32(1), u32(ap.length), u32(1024))], 1));
  const place = (base) => { let p = base; chunkAt[0].length = chunkAt[1].length = 0; for (const [k, g] of order) { chunkAt[k].push(p); for (const s of g) p += s.length; } return p - base; };
  place(0); const size = place(ftyp.length + moov().length + 8);
  return new Blob([ftyp, moov(), u32(size + 8), str("mdat"), ...order.flatMap(([, g]) => g)], { type: "video/mp4" });
}
