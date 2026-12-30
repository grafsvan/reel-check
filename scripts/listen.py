"""Speech to words with faster-whisper, on this computer. Prints JSON. Usage: listen.py audio.wav model language|auto"""
import json, sys, wave
sys.stdout.reconfigure(encoding="utf-8")
try:
    import numpy
    from faster_whisper import WhisperModel
except ImportError:
    sys.exit("faster-whisper is not installed. Run: pip install faster-whisper")
audio, size, lang = sys.argv[1:4]
# Read the 16 kHz mono file here: this avoids the PyAV library, whose versions often do not match.
with wave.open(audio) as f:
    sound = numpy.frombuffer(f.readframes(f.getnframes()), numpy.int16).astype(numpy.float32) / 32768
model = WhisperModel(size, device="auto", compute_type="int8")
segments, info = model.transcribe(sound, language=None if lang == "auto" else lang, word_timestamps=True, vad_filter=True)
words = []
for s in segments:
    print(f"  {s.end:.0f} s heard", file=sys.stderr, flush=True)
    words += [{"start": round(w.start, 3), "end": round(w.end, 3), "text": w.word.strip(), "sure": round(w.probability, 2)} for w in s.words]
print(json.dumps({"lang": info.language, "words": words}, ensure_ascii=False))
