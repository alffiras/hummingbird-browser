"""Makes what the blur of a clip finds things with: the four models in src/spot. The results are in the repository, so this is only for changing them.
It needs
  pip install torch torchvision timm onnx onnxruntime onnxscript numpy
and a folder with
  mobilesam/  a clone of github.com/ChaoningZhang/MobileSAM (Apache 2.0), with its weights/mobile_sam.pt: the outline of whatever is at a point
  lines.onnx  PP-OCRv6_det_small.onnx out of the Python package rapidocr 3.10.1 (Apache 2.0): where lines of text are, in any script
  faces.onnx  onnx/yunet_n_dynamic.onnx of github.com/ShiqiYu/libfacedetection.train (BSD 3-Clause): where faces are
Run:  python make.py <folder>

MobileSAM is cut in two: shape-see looks at a picture once, shape-at answers for a point in it. Large numbers are kept in half their size, which
changes no outline by more than a fraction of a pixel; the runtime makes them whole again while it loads."""
import os, sys
import numpy as np, onnx, onnxruntime, torch
from onnx import TensorProto, helper, numpy_helper

here, home = os.path.dirname(os.path.abspath(__file__)), os.path.abspath(sys.argv[1])
out = os.path.join(here, '../../src/spot')
os.makedirs(out, exist_ok=True)
sys.path.insert(0, f'{home}/mobilesam')
from mobile_sam import sam_model_registry
torch.set_grad_enabled(False)
sam = sam_model_registry['vit_t'](checkpoint=f'{home}/mobilesam/weights/mobile_sam.pt').eval()

class At(torch.nn.Module):
    """Points of one kind: 1 is the thing, 0 is not it, 2 and 3 are the corners of a box, -1 is nothing."""
    def __init__(self):
        super().__init__()
        self.pe, self.md = sam.prompt_encoder, sam.mask_decoder
        self.register_buffer('grid', self.pe.get_dense_pe().clone())
    def forward(self, e, p, l):
        q = self.pe.pe_layer.forward_with_coords(p + 0.5, self.pe.input_image_size)
        off = (l == -1).unsqueeze(-1).to(q.dtype)
        q = q * (1 - off) + off * self.pe.not_a_point_embed.weight
        for i in range(4): q = q + (l == i).unsqueeze(-1).to(q.dtype) * self.pe.point_embeddings[i].weight
        d = self.pe.no_mask_embed.weight.reshape(1, -1, 1, 1).expand(p.shape[0], -1, 64, 64)
        return self.md.predict_masks(image_embeddings=e, image_pe=self.grid, sparse_prompt_embeddings=q, dense_prompt_embeddings=d)

def half(src, to):
    m = onnx.load(src); g = m.graph; casts = []
    for t in list(g.initializer):
        if t.data_type != TensorProto.FLOAT or int(np.prod(t.dims)) < 1024: continue
        a = numpy_helper.to_array(t)
        if np.abs(a).max() > 60000: continue
        g.initializer.remove(t); g.initializer.append(numpy_helper.from_array(a.astype(np.float16), t.name + '_h'))
        casts.append(helper.make_node('Cast', [t.name + '_h'], [t.name], to=TensorProto.FLOAT))
    for n in reversed(casts): g.node.insert(0, n)
    onnx.save(m, to)
    print(os.path.basename(to), os.path.getsize(src) >> 10, 'KB to', os.path.getsize(to) >> 10)

tmp = f'{home}/tmp'; os.makedirs(tmp, exist_ok=True)
x = torch.randn(1, 3, 1024, 1024); e = sam.image_encoder(x); p = torch.tensor([[[500., 400.], [0., 0.]]] * 2); l = torch.tensor([[1., -1.]] * 2)
torch.onnx.export(sam.image_encoder, (x,), f'{tmp}/see.onnx', input_names=['x'], output_names=['e'], opset_version=17, dynamo=False)
torch.onnx.export(At().eval(), (e, p, l), f'{tmp}/at.onnx', input_names=['e', 'p', 'l'], output_names=['m', 'q'], opset_version=17, dynamo=False, dynamic_axes={'p': {0: 'n', 1: 'k'}, 'l': {0: 'n', 1: 'k'}, 'm': {0: 'n'}, 'q': {0: 'n'}})
half(f'{tmp}/see.onnx', f'{out}/shape-see.onnx'); half(f'{tmp}/at.onnx', f'{out}/shape-at.onnx')
half(f'{home}/lines.onnx', f'{out}/lines.onnx'); half(f'{home}/faces.onnx', f'{out}/faces.onnx')
run = lambda f, i: onnxruntime.InferenceSession(f).run(None, i)
a, b = run(f'{tmp}/see.onnx', {'x': x.numpy()})[0], run(f'{out}/shape-see.onnx', {'x': x.numpy()})[0]
print('seen: off by', float(np.abs(a - b).max()), 'of', float(np.abs(a).max()))
