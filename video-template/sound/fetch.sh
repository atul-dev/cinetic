#!/usr/bin/env bash
# Downloads the recordings for the soundtrack. They keep their own licences (see ../CREDITS.md) and stay out of git.
set -euo pipefail
mkdir -p "$(dirname "$0")/source"; cd "$(dirname "$0")/source"
sums() { sha256sum --check --quiet <<'SUMS'
c060619e5870c4140f92e9ad55e5e9cd31fdc2fdb44dab17850a523dd7b0fc88  1806.mp3
3d0cb0662c74a33df9683a5650a862b4d84599affc71ccd060028f816586ff59  neon.mp3
6a7e1d21b2d829e36d9ad7d7cfc55ecb6cc10167f1c838411ea8058e67581687  1800.flac
353e8662a31493403835312d2cbfc229ee4e8af0269fbdb28fad9258f501b4e0  1801.flac
2676ddc4e341ee557b4d1dc8767ef8655540d66fb3ded6a1614080dbc4dc6f18  switch_006.ogg
0253d5f7d8d2afbbc370eac2a4539bb844239f0c98343e516d376b137c06d27c  tick_004.ogg
SUMS
}
if sums 2>/dev/null; then echo "Recordings already here"; exit 0; fi
get() { curl -fsSL --retry 4 --retry-delay 5 -o "$1" "$2"; }
get neon.mp3 https://www.scottbuckley.com.au/library/wp-content/uploads/2019/09/sb_neon.mp3
for n in 1800 1801; do get $n.flac https://bigsoundbank.com/UPLOAD/flac/$n.flac; done
get 1806.mp3 https://bigsoundbank.com/UPLOAD/mp3/1806.mp3
get ui.zip https://opengameart.org/sites/default/files/kenney_interfaceSounds.zip
for n in tick_004 switch_006; do unzip -joq ui.zip "Audio/$n.ogg"; done
rm ui.zip; sums; echo "Recordings downloaded and checked"
