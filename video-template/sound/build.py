"""Makes one finished soundtrack per video length (1 to 5 points) in site/sound/. Timing matches site/design.js."""
import os, subprocess as sp, sys, tempfile
from pathlib import Path
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, os.environ.get("CINETIC_STUDIO", str(HERE.parent.parent / "skills/cinetic-studio/scripts")))
import stage as st

OPEN, POINT, CLOSE, RATE = 180, 180, 240, 48000
A = lambda n: str(HERE / "source" / n)
pcm = lambda n: np.frombuffer(sp.run(["ffmpeg", "-v", "error", "-i", A(n), "-ac", "1", "-ar", "48000", "-t", "6", "-f", "f32le", "-"], capture_output=True, check=True).stdout, "f4")


def soundtrack(points, out, boom):
    end = OPEN + POINT * points; seconds = (end + CLOSE) / 60; C = st.Cue
    # the quiet opening, then the drums on the first point (49 s in the track), then its own last note two seconds from the end
    bed = st.music_cut(A("neon.mp3"), [(0, 30.0), (OPEN, 49.0), (end, 255.0)], seconds, 60).copy()
    bed[:OPEN * 800] *= 10 ** (2.5 / 20)
    stop = int((end / 60 + 1.95) * RATE); a = stop - 38400; last = bed[a:stop] * np.linspace(0, 1, 38400)[:, None]
    r = np.random.default_rng(1); k = np.arange(int(2.1 * RATE)) / RATE
    for ch in (0, 1):  # the track stops dead, so let that note ring in a soft room under the logo
        ir = np.convolve(r.standard_normal(len(k)), np.ones(14) / 14, "same") * np.exp(-k * 2.3) * np.minimum(k / .02, 1)
        wet = np.fft.irfft(np.fft.rfft(last[:, ch], 1 << 18) * np.fft.rfft(ir, 1 << 18))[:len(bed) - a]
        bed[a:, ch] += (wet * .85 * np.sqrt((last ** 2).mean()) / np.sqrt((wet[38400:52800] ** 2).mean())).astype("f4")
    cues = [C(A("1801.flac"), 14, 329, 0, .93, -20, "The words rise", speed=.8), C(A("1801.flac"), OPEN, 329, 0, .93, -10, "The screen becomes a panel", speed=.7)]
    for i in range(1, points): cues.append(C(A("1800.flac"), OPEN + POINT * i, 381, 0, .84, -11, "The panel crosses", speed=.9))
    for i in range(points): cues.append(C(A("tick_004.ogg"), OPEN + POINT * i + 22, 48, 0, .06, -25, "The panel lands"))
    cues += [C(A("1806.mp3"), end, boom, max(0, boom / 1000 - .05), 2.0, -14, "Colour fills the screen", tail=.9),
             C(A("1801.flac"), end + 32, 329, 0, .93, -14, "The panel closes", speed=.9), C(A("switch_006.ogg"), end + 48, 3, 0, .3, -15, "The logo locks")]
    with tempfile.TemporaryDirectory() as tmp:
        blank, movie = Path(tmp) / "blank.mp4", Path(tmp) / "movie.mp4"
        sp.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", f"color=black:s=64x64:r=60:d={seconds}", "-frames:v", str(end + CLOSE), "-c:v", "libx264", "-pix_fmt", "yuv420p", str(blank)], check=True)
        st.finish(blank, movie, seconds, 60, bed=bed, cues=cues, ducks=[(end, .15, .5, 2.0)], fade=.5, lufs=-14.5)
        sp.run(["ffmpeg", "-v", "error", "-y", "-i", str(movie), "-vn", "-c:a", "copy", "-map_metadata", "-1", "-movflags", "+faststart", str(out)], check=True)


if __name__ == "__main__":
    folder = HERE.parent / "site/sound"; folder.mkdir(exist_ok=True); boom = float(np.abs(pcm("1806.mp3")).argmax() / 48)
    for n in range(1, 6): soundtrack(n, folder / f"{n}.m4a", boom); print(f"{n} point{'s' * (n > 1)}: {(OPEN + POINT * n + CLOSE) / 60:.0f} s")
