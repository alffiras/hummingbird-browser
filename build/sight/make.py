"""Makes what the browser sees pictures with: src/sight/model.onnx, words.json and words.bin.

Only needed when tags.txt changes; the results are in the repository. It needs
  pip install torch torchvision open_clip_torch onnx onnxruntime onnxscript wordfreq pillow
and a folder with
  TinyCLIP-ViT-40M-32-Text-19M-LAION400M.pt   github.com/wkcn/TinyCLIP-model-zoo, release "checkpoints" (MIT)
  dict/      WordNet 3.1, from the npm package wordnet-db
  pictures/  a thousand different photos: github.com/EliSchwartz/imagenet-sample-images. They only tell how much every word is
             like any picture at all, so that a word counts when a picture is much more like it than others are. None is kept.
Run:  python make.py <folder>

The model turns a picture into 512 numbers, and so it does with words. A picture and a word that belong together point the same way.
Words are turned into numbers here, once, so the browser only needs the half that looks at pictures."""
import glob, json, os, re, struct, sys, tempfile
import numpy as np, torch, open_clip, onnxruntime
from onnxruntime.quantization import quantize_dynamic, QuantType
from PIL import Image
from torchvision import transforms as T
from wordfreq import zipf_frequency

here, home = os.path.dirname(os.path.abspath(__file__)), sys.argv[1]
out = os.path.join(here, '../../src/sight')
os.makedirs(out, exist_ok=True)
SAID = ['a photo of {}', 'a picture of {}', '{}', 'an image of {}, close-up', 'an illustration of {}']
MORE = '''animal animals person people plant plants pet creature nature vehicle art bird old young big small tiny tall round square wooden metallic shiny wet broken empty crowded beautiful ugly scary happy angry crying laughing
naked fat thin strong rich poor red orange yellow green blue purple pink brown black white grey gold silver soft furry fluffy sharp curved striped
dotted transparent dirty clean messy tidy cold hot warm calm romantic spooky strange ancient medieval victorian japanese chinese arabic islamic
european african indian american egyptian greek roman parisian italian moroccan scandinavian tropical urban rural abstract realistic digital animated
blurry foggy cloudy sunny rainy snowy windy light hairy bearded wrinkled masked armed flying floating burning exploding growing'''.split()

# ---------- the tags, and the words people may type ----------
tags, groups = [], {}
for line in open(os.path.join(here, 'tags.txt')):
    if not line.strip() or line[0] == '#': continue
    head, rest = line.split(':', 1)
    g, most = head.split()
    groups[g] = int(most)
    for x in rest.split(','):
        a = [y.strip() for y in x.split('=')]
        tags.append((a[0], a[-1], g))
KINDS = 'adj.all adj.pert adv.all noun.Tops noun.act noun.animal noun.artifact noun.attribute noun.body noun.cognition noun.communication noun.event noun.feeling noun.food noun.group noun.location noun.motive noun.object noun.person noun.phenomenon noun.plant'.split()
SEEN = 'noun.animal noun.artifact noun.body noun.food noun.object noun.person noun.phenomenon noun.plant noun.shape noun.substance noun.event noun.act noun.location noun.group'.split()
KINDS += 'noun.possession noun.process noun.quantity noun.relation noun.shape noun.state noun.substance noun.time'.split()
sets, senses = {}, {}
for line in open(f'{home}/dict/data.noun'):
    if line[0] == ' ': continue
    p = line.split('|')[0].split(); n = int(p[3], 16); q = 4 + 2 * n
    sets[p[0]] = (KINDS[int(p[1])], [p[4 + 2 * i].replace('_', ' ') for i in range(n)], [p[q + 2 + 4 * i] for i in range(int(p[q])) if p[q + 1 + 4 * i] in ('@', '@i')])
for line in open(f'{home}/dict/index.noun'):
    if line[0] == ' ': continue
    p = line.split(); senses[p[0].replace('_', ' ')] = p[-int(p[2]):]
often = lambda w: zipf_frequency(w, 'en')
have = {t[0] for t in tags}
words = sorted({w for w, s in senses.items() if re.fullmatch('[a-z]{3,16}', w) and w not in have and sets[s[0]][0] in SEEN and w in sets[s[0]][1] and often(w) >= 3} | {w for w in MORE if w not in have})

# every tag is found by its other names and by what it is one of: a dog is an animal, a sofa is furniture and a couch
isa = {}
def above(s, deep=0):
    yield s, deep
    if deep < 7:
        for o in sets[s][2]: yield from above(o, deep + 1)
WIDE = {'thing', 'object', 'matter', 'whole', 'unit', 'entity', 'artifact', 'artefact', 'being', 'organism', 'article', 'piece', 'part', 'causal agent', 'cause', 'body', 'form', 'system', 'way', 'set', 'case', 'cover', 'device', 'instrument', 'individual', 'someone', 'somebody', 'mortal', 'soul', 'group', 'event', 'act', 'action', 'substance', 'natural object', 'work', 'product', 'creation', 'area', 'region', 'place', 'location', 'line', 'top', 'support', 'activity', 'human action', 'human activity', 'means', 'property', 'point'}
SEEN_AS = {'building': 'noun.artifact', 'nature': 'noun.object noun.plant noun.phenomenon', 'animal': 'noun.animal', 'food': 'noun.food', 'wear': 'noun.artifact', 'vehicle': 'noun.artifact', 'thing': 'noun.artifact', 'music': 'noun.artifact', 'room': 'noun.artifact', 'place': 'noun.artifact noun.location noun.object', 'people': 'noun.person', 'kind': 'noun.artifact noun.communication'}
ODD = {'doll', 'chess', 'monitor', 'factory', 'balloon', 'vintage', 'mask', 'gate', 'stage', 'cards', 'dates'} # WordNet thinks of something else first
for i, (t, _, g) in enumerate(tags):
    first = next((x for x in (senses.get(t) or [])[:3] if sets[x][0] in SEEN_AS.get(g, '').split()), None)
    if not first or t in ODD: continue
    for o, deep in above(first):
        for w in sets[o][1]:
            w = w.lower()
            if w != t and w not in WIDE and re.fullmatch('[a-z][a-z -]{2,20}', w) and often(w) >= 2.5: isa.setdefault(w, set()).add(i)
isa = {w: sorted(v) for w, v in sorted(isa.items()) if len(v) <= 80}

# ---------- the model ----------
state = torch.load(f'{home}/TinyCLIP-ViT-40M-32-Text-19M-LAION400M.pt', map_location='cpu', weights_only=False)
state = {k.replace('module.', ''): v.float() for k, v in state.get('state_dict', state).items()}
model = open_clip.model.CLIP(512, dict(layers=12, width=512, patch_size=32, image_size=224), dict(context_length=77, vocab_size=49408, width=512, heads=8, layers=6), quick_gelu=False)
model.load_state_dict(state); model.eval()
class Look(torch.nn.Module):
    def __init__(self): super().__init__(); self.eyes = model.visual
    def forward(self, x): return torch.nn.functional.normalize(self.eyes(x), dim=-1)
torch.backends.mha.set_fastpath_enabled(False)
with tempfile.TemporaryDirectory() as tmp:
    torch.onnx.export(Look().eval(), (torch.randn(1, 3, 224, 224),), f'{tmp}/a.onnx', input_names=['x'], output_names=['y'], opset_version=17, dynamo=False)
    quantize_dynamic(f'{tmp}/a.onnx', f'{out}/model.onnx', weight_type=QuantType.QInt8, op_types_to_quantize=['MatMul', 'Gemm'], per_channel=True, reduce_range=True, extra_options={'MatMulConstBOnly': True})

cut = open_clip.get_tokenizer('ViT-B-32')
@torch.no_grad()
def turned(l):
    r = []
    for i in range(0, len(l), 64):
        e = sum(torch.nn.functional.normalize(model.encode_text(cut([s.format(x) for x in l[i:i + 64]])), dim=-1) for s in SAID)
        r.append(torch.nn.functional.normalize(e, dim=-1))
    return torch.cat(r).numpy()
both = turned([t[1] for t in tags] + words)
scale = 127 / np.abs(both).max()
small = np.clip(np.round(both * scale), -127, 127).astype(np.int8)

see = onnxruntime.InferenceSession(f'{out}/model.onnx')
ready = T.Compose([T.Resize(224, interpolation=T.InterpolationMode.BICUBIC), T.CenterCrop(224), T.ToTensor(), T.Normalize((.48145466, .4578275, .40821073), (.26862954, .26130258, .27577711))])
like = np.concatenate([see.run(None, {'x': ready(Image.open(f).convert('RGB'))[None].numpy()})[0] for f in sorted(glob.glob(f'{home}/pictures/**/*.JPEG', recursive=True))]) @ (small.astype(np.float32).T / scale)

# what is ordinary for a word is taken from the pictures it does not fit: half of the thousand are animals, and "animal" still has to count
low, middle = np.percentile(like, [16, 50], axis=0)
low8, low30 = np.percentile(like, [7, 30], axis=0)
common = (middle - low) > 1.25 * (low30 - low8) / 0.95
middle, spread = np.where(common, low30 + 0.52 * (low30 - low8) / 0.95, middle), np.where(common, (low30 - low8) / 0.95, middle - low)
names = list(groups)
json.dump({'groups': [[n, groups[n]] for n in names], 'tags': [[t, names.index(g)] for t, _, g in tags], 'words': words, 'isa': isa}, open(f'{out}/words.json', 'w'), separators=(',', ':'))
with open(f'{out}/words.bin', 'wb') as f:
    f.write(struct.pack('<IIf', len(both), 512, scale)); f.write(middle.astype('<f4').tobytes()); f.write(spread.astype('<f4').tobytes()); f.write(small.tobytes())
print(len(tags), 'tags,', len(words), 'words,', len(isa), 'other names')
print({w: [tags[i][0] for i in isa.get(w, [])] for w in ('animal', 'couch', 'furniture', 'plant', 'vehicle', 'person', 'clothing', 'automobile', 'aircraft')})
