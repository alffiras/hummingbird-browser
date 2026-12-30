"""Chooses which of the model's 256,000 word pieces come with the browser, and makes their numbers small: src/sight/pieces.txt and pieces.bin.

  pip install sentencepiece wordfreq numpy
  python pieces.py <folder>        the folder is the one of make.py

Those of the most used words stay (45,000 English, 40,000 Arabic, some thousand of seven other languages), those of our own tags, and
all pieces that are passed through while they are joined. A word that misses its piece is said in smaller ones and is still understood, a little less
well. pieces.txt has one on a line, the one that is joined first at the top; src/main/cutter.js reads both files."""
import glob, os, re, struct, sys
import numpy as np, sentencepiece
from wordfreq import top_n_list

here, home = os.path.dirname(os.path.abspath(__file__)), sys.argv[1]
out = os.path.join(here, '../../src/sight')
sp = sentencepiece.SentencePieceProcessor(model_file=f'{home}/gemma_tokenizer.model'); P = [sp.id_to_piece(i) for i in range(sp.get_piece_size())]; row = {p: i for i, p in enumerate(P)}; first = np.array([sp.get_score(i) for i in range(len(P))])
want = dict.fromkeys(i for f in sorted(glob.glob(f'{here}/tags/*.txt')) for w in sorted(set(re.findall(r'[^\W_]+', open(f, encoding='utf8').read().lower()))) for i in sp.encode('a ' + w)[1:] + sp.encode(w))
want.update(dict.fromkeys(i for w in top_n_list('en', 14000) for i in sp.encode(w)))
for l, n in (('en', 45000), ('ar', 40000), ('fr', 3000), ('de', 3000), ('es', 3000), ('tr', 3000), ('it', 1500), ('pt', 1500), ('id', 1000), ('ur', 1500), ('fa', 1500)): want.update(dict.fromkeys(i for w in top_n_list(l, n) for i in sp.encode('a ' + w)[1:]))

def joined(p):
    """the pieces on the way to this one"""
    a = list(p); all_ = set(a)
    while len(a) > 1:
        l = [(first[row[a[i] + a[i + 1]]], -i) for i in range(len(a) - 1) if row.get(a[i] + a[i + 1], 0) >= 473]
        if not l: break
        i = -max(l)[1]; a[i:i + 2] = [a[i] + a[i + 1]]; all_.add(a[i])
    return all_
keep = {x for i in want if not (sp.is_byte(i) or sp.is_unknown(i) or sp.is_control(i)) for x in joined(P[i]) if x in row}
own = [0, 1] + [row['<0x%02X>' % b] for b in range(256)] # the filling, the end, and the 256 bytes for letters without a piece
order = sorted((i for i in {row[p] for p in keep if '\n' not in p and '\t' not in p} if i not in own), key=lambda i: (-first[i], i))

E = np.load(f'{home}/siglip2_b16_224.npz')['params/txt/Embed_0/embedding'][own + order].astype(np.float32); SIZE = 64
X = E.reshape(len(E), -1, SIZE); lo, hi = np.minimum(X.min(2), 0), np.maximum(X.max(2), 0); best, S, Z = np.full(lo.shape, 1e9), np.ones_like(lo), np.zeros_like(lo)
for k in (1, .93, .86, .8, .74, .68):
    s = np.maximum((hi - lo) * k / 15, 1e-9); z = np.clip(np.round(-lo * k / s), 0, 15); q = np.clip(np.round(X / s[..., None] + z[..., None]), 0, 15)
    off = (((q - z[..., None]) * s[..., None] - X) ** 2).sum(2); ok = off < best; best, S, Z = np.where(ok, off, best), np.where(ok, s, S), np.where(ok, z, Z)
q = np.clip(np.round(X / S[..., None] + Z[..., None]), 0, 15).astype(np.uint8).reshape(len(E), -1); most = S.max()
with open(f'{out}/pieces.bin', 'wb') as f:
    f.write(struct.pack('<IIIf', len(E), E.shape[1], SIZE, most / 4095)); f.write(E[:2].astype('<f4').tobytes()) # the filling and the end are in every text, so they stay as they are
    f.write((np.clip(np.round(S / most * 4095), 1, 4095).astype(np.uint16) | (Z.astype(np.uint16) << 12)).astype('<u2').tobytes()); f.write((q[:, ::2] | (q[:, 1::2] << 4)).tobytes())
open(f'{out}/pieces.txt', 'w', encoding='utf8').write('\n'.join(P[i] for i in order)); print(len(order), 'pieces')
