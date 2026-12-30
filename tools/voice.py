#!/usr/bin/env python3
"""给一份片单配合成口播：逐句念字幕，按念完的时间定每段秒数，拼成一条声音。

python3 tools/voice.py content/example.json content/demo/voice.m4a [--voice zh-CN-XiaoxiaoNeural] [--rate -18%] [--pitch +0Hz] [--lead .1] [--gap .14] [--tail .16]

要先装 edge-tts（pip install edge-tts）和 ffmpeg。会改写片单里每段的 dur，并把声音路径写进 voice。
默认的语速和停顿是照一条真人口播量出来的：一口气往下说，每秒 4.6 到 4.8 个字，句子之间只停 0.15 到 0.25 秒，几乎没有超过半秒的空白，
音高中位 240 到 250 赫兹。所以句子里的逗号不停顿，段和段之间也只留很短的气口。
带动作的段落不短于动作自己的秒数：差得不多就把这一段念慢一点（最多再慢 14%）填满，还不够才补空白。
"""
import array, json, os, subprocess, sys, tempfile, wave

RATE = 24000
NO_MOVE = {"talk", "talk-cards", "screen-face", "wall-face"}  # 这几种版式不显示动作，秒数只看口播


def main():
    args = sys.argv[1:]
    opt = lambda name, default: args[args.index(name) + 1] if name in args else default
    film_path, out = args[0], args[1]
    voice, rate, pitch = opt("--voice", "zh-CN-XiaoxiaoNeural"), opt("--rate", "-18%"), opt("--pitch", "+0Hz")
    LEAD, GAP, TAIL = float(opt("--lead", .1)), float(opt("--gap", .14)), float(opt("--tail", .16))
    base = 1 + float(rate.rstrip("%")) / 100
    tts = os.environ.get("EDGE_TTS", "edge-tts")
    root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
    durs = json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
        'import {MOVES} from "./engine/moves.js"; console.log(JSON.stringify(Object.fromEntries(MOVES.map((m) => [m.slug, m.dur]))))'], cwd=root))
    text = open(film_path, encoding="utf8").read()
    film = json.loads(text)
    track = array.array("h")
    silence = lambda sec: array.array("h", [0] * round(sec * RATE))

    with tempfile.TemporaryDirectory() as tmp:
        def say(line, n, speed=base):
            mp3, wav = f"{tmp}/{n}.mp3", f"{tmp}/{n}.wav"
            # 逗号不停顿：真人一口气说下来，合成声音遇到逗号会停将近半秒
            spoken = line.replace("，", "").replace(",", "")
            subprocess.run([tts, "--voice", voice, f"--rate={round((speed - 1) * 100):+d}%", f"--pitch={pitch}", "--text", spoken, "--write-media", mp3], check=True, capture_output=True)
            # 去掉句子前后的空白，停顿由这里统一给
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", mp3, "-af",
                "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse",
                "-ar", str(RATE), "-ac", "1", wav], check=True)
            with wave.open(wav) as w:
                a = array.array("h")
                a.frombytes(w.readframes(w.getnframes()))
            return a

        n = 0
        for i, s in enumerate(film["scenes"]):
            caps = s.get("captions") or ([s["caption"]] if s.get("caption") else [])
            least = 2.0 if s.get("layout") in NO_MOVE else durs[s["move"]]
            def build(speed):
                part = array.array("h")
                part.extend(silence(LEAD))
                for j, line in enumerate(caps):
                    if j:
                        part.extend(silence(GAP))
                    part.extend(say(line, f"{i}-{j}", speed))
                part.extend(silence(TAIL))
                return part
            part = build(base)
            rest = LEAD + TAIL + GAP * max(0, len(caps) - 1)
            if caps and len(part) / RATE < least - .15:
                part = build(base * max(.86, (len(part) / RATE - rest) / (least - rest)))
            dur = round(max(len(part) / RATE, least) * 10 + .499) / 10 if caps else s.get("dur", least)
            part.extend(silence(dur - len(part) / RATE))
            track.extend(part[: round(dur * RATE)])
            s["dur"] = dur
            print(f"{i + 1:>3} {dur:>5.1f} 秒  {' / '.join(caps)}")

        raw = f"{tmp}/all.wav"
        with wave.open(raw, "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
            w.writeframes(track.tobytes())
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "48000", "-ac", "2", "-c:a", "aac", "-b:a", "80k", "-movflags", "+faststart", out], check=True)

    # 只改每段的 dur 和片头的 voice，别的排版原样留着
    film["voice"] = os.path.relpath(out, root).replace(os.sep, "/")
    head = [f'  "{k}": {json.dumps(v, ensure_ascii=False)},' for k, v in film.items() if k != "scenes"]
    body = ["    " + json.dumps(s, ensure_ascii=False) + ("," if i < len(film["scenes"]) - 1 else "") for i, s in enumerate(film["scenes"])]
    open(film_path, "w", encoding="utf8").write("\n".join(["{", *head, '  "scenes": [', *body, "  ]", "}"]) + "\n")
    total = sum(s["dur"] for s in film["scenes"])
    print(f"共 {len(film['scenes'])} 段，{total:.1f} 秒（{int(total // 60)}:{total % 60:04.1f}），声音写到 {out}")


main()
