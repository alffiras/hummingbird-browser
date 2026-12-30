"""Makes both halves of the model small enough to come with the browser: src/sight/look.onnx and read.onnx.

  pip install torch onnx onnxruntime sentencepiece pillow numpy
  python small.py <folder> look | read        the folder is the one of make.py; about 10 minutes each

Every number gets 4 bits. What one weight loses the next ones make good again (GPTQ), judged by what really goes through the model: a hundred
pictures, or texts. Simply cutting the numbers to 8 bits ruins it, as a few neurons are two hundred times as strong as the rest.
Next to the whole model the results are .99 the same, pictures as well as texts."""
import glob, os, sys, tempfile
import numpy as np, onnx, torch
from onnx import helper, numpy_helper
import model as M

here, (home, half) = os.path.dirname(os.path.abspath(__file__)), sys.argv[1:3]
out, SIZE = os.path.join(here, '../../src/sight', half + '.onnx'), {'look': 32, 'read': 64}[half]

@torch.no_grad()
def seen(net, run):
    """for each layer how its inputs go together"""
    H, hooks = {}, []
    def on(n):
        def f(m, i): x = i[0].reshape(-1, i[0].shape[-1]).float(); H[n] = H.get(n, 0) + x.T @ x
        return f
    for n, m in net.named_modules():
        if isinstance(m, torch.nn.Linear): hooks.append(m.register_forward_pre_hook(on(n)))
    run()
    for h in hooks: h.remove()
    return H

@torch.no_grad()
def fewer(W, H, size, damp=.02):
    """4 bits a weight, in blocks with a size and a zero of their own"""
    W = W.clone().float(); R, C = W.shape; H = H.clone(); d = torch.arange(C); dead = H[d, d] == 0; H[d, d] = torch.where(dead, torch.ones(C), H[d, d]); W[:, dead] = 0
    H[d, d] += damp * H.diag().mean(); U = torch.linalg.cholesky(torch.cholesky_inverse(torch.linalg.cholesky(H)), upper=True)
    n = (C + size - 1) // size; S = torch.zeros(R, n); Z = torch.zeros(R, n, dtype=torch.uint8); Q = torch.zeros(R, C, dtype=torch.uint8); weigh = H.diag()
    for b in range(n):
        a, e = b * size, min(C, (b + 1) * size); X = W[:, a:e]; lo, hi = X.amin(1).clamp(max=0), X.amax(1).clamp(min=0); best, s_, z_ = torch.full((R,), 1e30), torch.ones(R), torch.zeros(R)
        for k in (1, .95, .9, .85, .8, .74):
            s = ((hi - lo) * k / 15).clamp(min=1e-9); z = (-lo * k / s).round().clamp(0, 15); q = (X / s[:, None] + z[:, None]).round().clamp(0, 15)
            off = (((q - z[:, None]) * s[:, None] - X) ** 2 * weigh[a:e]).sum(1); ok = off < best; best, s_, z_ = torch.where(ok, off, best), torch.where(ok, s, s_), torch.where(ok, z, z_)
        S[:, b], Z[:, b] = s_, z_.to(torch.uint8); E = torch.zeros(R, e - a)
        for i in range(a, e):
            w = W[:, i]; q = (w / s_ + z_).round().clamp(0, 15); Q[:, i] = q.to(torch.uint8); off = (w - (q - z_) * s_) / U[i, i]; W[:, i:e] -= off[:, None] * U[i, i:e][None]; E[:, i - a] = off
        W[:, e:] -= E @ U[a:e, e:]
    return Q, S, Z

def nibbles(x): x = x.numpy(); x = np.pad(x, [(0, 0)] * (x.ndim - 1) + [(0, x.shape[-1] % 2)]); return (x[..., ::2] | (x[..., 1::2] << 4)).astype(np.uint8)
def pack(m, T, size):
    g, nodes, gone = m.graph, [], set()
    for n in g.node:
        k = n.name[1:].replace('/MatMul', '').replace('/Gemm', '').replace('/', '.') if n.op_type in ('MatMul', 'Gemm') else None
        if k not in T: nodes.append(n); continue
        (Q, S, Z), a = T[k], n.input[1]; R, C = Q.shape; blocks = S.shape[1]; gone.add(a)
        q = torch.nn.functional.pad(Q, (0, blocks * size - C)).reshape(R, blocks, size)
        for name, v in ((a + '_q', nibbles(q)), (a + '_s', S.numpy().astype(np.float32).reshape(-1)), (a + '_z', nibbles(Z).reshape(-1))): g.initializer.append(numpy_helper.from_array(v, name))
        to = n.output[0] if n.op_type == 'MatMul' else n.output[0] + '_m'
        nodes.append(helper.make_node('MatMulNBits', [n.input[0], a + '_q', a + '_s', a + '_z'], [to], name=n.name + '_4', domain='com.microsoft', K=C, N=R, bits=4, block_size=size, accuracy_level=4))
        if n.op_type == 'Gemm': nodes.append(helper.make_node('Add', [to, n.input[2]], [n.output[0]], name=n.name + '_a'))
    del g.node[:]; g.node.extend(nodes); keep = [i for i in g.initializer if i.name not in gone]; del g.initializer[:]; g.initializer.extend(keep)
    if not any(o.domain == 'com.microsoft' for o in m.opset_import): m.opset_import.append(helper.make_opsetid('com.microsoft', 1))
    return m

look, read = M.load(f'{home}/siglip2_b16_224.npz')
if half == 'look':
    net, files, one, dim = look, (sorted(glob.glob(f'{home}/pictures/**/*.JPEG', recursive=True)) or sorted(glob.glob(f'{home}/pictures/*/*')))[3::9], torch.randn(1, 3, 224, 224), None
    H = seen(net, lambda: M.pics(look, files))
else:
    net, one, dim = read, torch.randn(1, 64, 768), {'x': {0: 'n'}, 'y': {0: 'n'}}
    H = seen(net, lambda: M.words(read, [l.strip() for l in open(f'{home}/texts/texts.txt', encoding='utf8')]))
T = {}
for n, m in net.named_modules():
    if isinstance(m, torch.nn.Linear) and n in H: T[n] = fewer(m.weight.data, H[n], SIZE)
with tempfile.TemporaryDirectory() as tmp:
    torch.onnx.export(net, (one,), f'{tmp}/a.onnx', input_names=['x'], output_names=['y'], opset_version=20, dynamo=False, dynamic_axes=dim)
    onnx.save(pack(onnx.load(f'{tmp}/a.onnx'), T, SIZE), out)
print(out, os.path.getsize(out) / 1e6, 'MB')
