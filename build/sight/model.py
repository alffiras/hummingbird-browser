"""SigLIP 2 B/16-224 in PyTorch, from Google's own file: the half that looks at pictures and the half that reads."""
import os
import numpy as np, torch, torch.nn as nn, torch.nn.functional as F, sentencepiece
from PIL import Image

SIDE, LONG = 224, 64

class Attention(nn.Module):
    def __init__(self, d, h): super().__init__(); self.q, self.k, self.v, self.o, self.h = nn.Linear(d, d), nn.Linear(d, d), nn.Linear(d, d), nn.Linear(d, d), h
    def forward(self, x, over=None):
        over = x if over is None else over; B, N, D = x.shape; f = lambda t: t.reshape(B, -1, self.h, D // self.h).transpose(1, 2)
        q, k, v = f(self.q(x)), f(self.k(over)), f(self.v(over))
        return self.o(((q @ k.transpose(-1, -2) * (D // self.h) ** -.5).softmax(-1) @ v).transpose(1, 2).reshape(B, N, D))
class Mlp(nn.Module):
    def __init__(self, d): super().__init__(); self.a, self.b = nn.Linear(d, 4 * d), nn.Linear(4 * d, d)
    def forward(self, x): return self.b(F.gelu(self.a(x), approximate='tanh'))
class Block(nn.Module):
    def __init__(self, d, h): super().__init__(); self.n0, self.at, self.n1, self.m = nn.LayerNorm(d, 1e-6), Attention(d, h), nn.LayerNorm(d, 1e-6), Mlp(d)
    def forward(self, x): x = x + self.at(self.n0(x)); return x + self.m(self.n1(x))
class Look(nn.Module):
    def __init__(self, patch, n, d=768):
        super().__init__(); self.e = nn.Conv2d(3, d, patch, patch); self.pos = nn.Parameter(torch.zeros(1, n, d)); self.b = nn.ModuleList(Block(d, 12) for _ in range(12)); self.n = nn.LayerNorm(d, 1e-6)
        self.probe = nn.Parameter(torch.zeros(1, 1, d)); self.at = Attention(d, 12); self.ln = nn.LayerNorm(d, 1e-6); self.m = Mlp(d)
    def forward(self, x):
        x = self.e(x).flatten(2).transpose(1, 2) + self.pos
        for b in self.b: x = b(x)
        x = self.n(x); y = self.at(self.probe.expand(x.shape[0], -1, -1), x); y = y + self.m(self.ln(y)); return F.normalize(y[:, 0], dim=-1)
class Read(nn.Module):
    """What comes in are the numbers of the pieces of a text (the browser looks them up itself), not the pieces."""
    def __init__(self, n, d=768): super().__init__(); self.e = nn.Embedding(n, d); self.pos = nn.Parameter(torch.zeros(1, LONG, d)); self.b = nn.ModuleList(Block(d, 12) for _ in range(12)); self.n = nn.LayerNorm(d, 1e-6); self.head = nn.Linear(d, d)
    def forward(self, x):
        x = x + self.pos
        for b in self.b: x = b(x)
        return F.normalize(self.head(self.n(x)[:, -1]), dim=-1)

cutter = None
def load(file):
    global cutter
    cutter = sentencepiece.SentencePieceProcessor(model_file=os.path.join(os.path.dirname(file), 'gemma_tokenizer.model')); z = np.load(file); big = {}
    T = lambda k: torch.from_numpy(z['params/' + k].astype(np.float32))
    def norm(m, g, k): m.weight.data, m.bias.data = g(k + '/scale').clone(), g(k + '/bias').clone()
    def line(m, g, k): m.weight.data, m.bias.data = g(k + '/kernel').T.contiguous(), g(k + '/bias').clone()
    def heads(m, g, k):
        for a, b in ((m.q, 'query'), (m.k, 'key'), (m.v, 'value')): w = g(f'{k}/{b}/kernel'); a.weight.data, a.bias.data = w.reshape(w.shape[0], -1).T.contiguous(), g(f'{k}/{b}/bias').reshape(-1).clone()
        w = g(f'{k}/out/kernel'); m.o.weight.data, m.o.bias.data = w.reshape(-1, w.shape[-1]).T.contiguous(), g(f'{k}/out/bias').clone()
    def block(m, i, k): # all twelve lie on top of each other in the file
        def g(p):
            if k + p not in big: big[k + p] = T(k + p)
            return big[k + p][i]
        norm(m.n0, g, '/LayerNorm_0'); norm(m.n1, g, '/LayerNorm_1'); heads(m.at, g, '/MultiHeadDotProductAttention_0'); line(m.m.a, g, '/MlpBlock_0/Dense_0'); line(m.m.b, g, '/MlpBlock_0/Dense_1')
    k, pos = T('img/embedding/kernel'), T('img/pos_embedding'); look = Look(k.shape[0], pos.shape[1])
    look.e.weight.data, look.e.bias.data, look.pos.data, look.probe.data = k.permute(3, 2, 0, 1).contiguous(), T('img/embedding/bias'), pos.reshape(1, -1, 768), T('img/MAPHead_0/probe')
    for i in range(12): block(look.b[i], i, 'img/Transformer/encoderblock')
    norm(look.n, T, 'img/Transformer/encoder_norm'); heads(look.at, T, 'img/MAPHead_0/MultiHeadDotProductAttention_0'); norm(look.ln, T, 'img/MAPHead_0/LayerNorm_0'); line(look.m.a, T, 'img/MAPHead_0/MlpBlock_0/Dense_0'); line(look.m.b, T, 'img/MAPHead_0/MlpBlock_0/Dense_1')
    e = T('txt/Embed_0/embedding'); read = Read(e.shape[0]); read.e.weight.data, read.pos.data = e, T('txt/pos_embedding').reshape(1, LONG, 768)
    for i in range(12): block(read.b[i], i, 'txt/Encoder_0/encoderblock')
    norm(read.n, T, 'txt/Encoder_0/encoder_norm'); line(read.head, T, 'txt/head')
    return look.eval(), read.eval()

def cut(l):
    o = torch.zeros(len(l), LONG, dtype=torch.long)
    for i, s in enumerate(l): t = cutter.encode(s.lower())[:LONG - 1] + [1]; o[i, :len(t)] = torch.tensor(t)
    return o
@torch.no_grad()
def words(read, l, n=64): return torch.cat([read(read.e(cut(l[i:i + n]))) for i in range(0, len(l), n)]).numpy()
def pic(f): return torch.from_numpy(np.asarray(Image.open(f).convert('RGB').resize((SIDE, SIDE), Image.BILINEAR)).copy()).permute(2, 0, 1).float() / 127.5 - 1
@torch.no_grad()
def pics(look, l, n=16): return torch.cat([look(torch.stack([pic(f) for f in l[i:i + n]])) for i in range(0, len(l), n)]).numpy()
