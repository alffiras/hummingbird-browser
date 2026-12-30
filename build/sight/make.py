"""Makes the words the browser gives tags with: src/sight/words.json and words.bin, from the lists in tags/.

Only needed when a list changes; the results are in the repository. The two halves of the model (look.onnx, read.onnx and the pieces) are
made by small.py and pieces.py and stay as they are. It needs
  pip install torch onnxruntime sentencepiece wordfreq pillow numpy
and a folder with
  siglip2_b16_224.npz, gemma_tokenizer.model   Google's SigLIP 2 (Apache 2.0): storage.googleapis.com/big_vision/siglip2 and /gemma_tokenizer.model
  dict/      WordNet 3.1, from the npm package wordnet-db
  pictures/  a thousand different photos: github.com/EliSchwartz/imagenet-sample-images
  texts/     beginnings of Wikipedia articles, one on a line, some English and some Arabic
             The photos and texts only tell how much every tag is like anything at all, so that it counts when a card is much more like it. None is kept.
Run:  python make.py <folder>

The model turns a picture into 768 numbers, and a text too, in a hundred languages. What belongs together points the same way."""
import json, os, re, struct, sys
import numpy as np
import model as M
from wordfreq import zipf_frequency

here, home = os.path.dirname(os.path.abspath(__file__)), sys.argv[1]
out = os.path.join(here, '../../src/sight')
lines = lambda f: [l.rstrip('\n') for l in open(os.path.join(here, 'tags', f + '.txt'), encoding='utf8') if l.strip() and l[0] != '#']
split = lambda s, by=',': [x.strip() for x in s.split(by) if x.strip()]

# ---------- the lists ----------
def groups(f):
    G, T = [], []
    for l in lines(f):
        head, rest = l.split(':', 1); g, few = head.split(); G.append([g, int(few)])
        for x in split(rest):
            t, _, said = (y.strip() for y in x.partition('='))
            if t not in [y[0] for y in T]: T.append((t, len(G) - 1, split(said or t, '|')))
    return G, T
seenG, seen = groups('seen')
topicG, topics = groups('topics')
def upward(f):
    up = {}
    for l in lines(f):
        wide, rest = l.split(':', 1)
        for t in split(rest):
            if wide.strip() not in up.setdefault(t, []): up[t].append(wide.strip())
    return up
least = {}
for l in lines('seen-min'):
    n, rest = l.split(':', 1)
    for t in split(rest):
        for x in ([y[0] for y in seen if seenG[y[1]][0] == t[1:]] if t[0] == '@' else [t]): least[x] = float(n)
names, asks = [], []
for l in lines('names'):
    a, _, ask = l.partition(' ? '); t, _, more = a.partition(' = ')
    names.append([t.strip(), [t.strip(), *split(more)], len(asks) if ask else -1])
    if ask: asks += split(ask, '~')
hints = {l.split(':', 1)[0].strip(): split(l.split(':', 1)[1]) for l in lines('hints')}
sites = {}
for l in lines('sites'):
    for x in l.split(':', 1)[1].split(): k, _, n = x.rstrip('!').partition('='); sites[k] = [l.split(':')[0], '' if x[-1] == '!' else (n or k).replace('_', ' ')]
every_ = open(os.path.join(here, 'tags/names.txt'), encoding='utf8').read().split('\n# places\n')[1]
places = [re.split(r' [=?] ', l)[0].strip() for l in every_.split('\n') if l.strip()]
same = {x: l.split(':')[0] for l in lines('same') for x in split(l.split(':', 1)[1])}
assert not [t for t in hints if t not in [x[0] for x in topics]], [t for t in hints if t not in [x[0] for x in topics]]

# ---------- the words people may type to find a picture ----------
KINDS = 'adj.all adj.pert adv.all noun.Tops noun.act noun.animal noun.artifact noun.attribute noun.body noun.cognition noun.communication noun.event noun.feeling noun.food noun.group noun.location noun.motive noun.object noun.person noun.phenomenon noun.plant noun.possession noun.process noun.quantity noun.relation noun.shape noun.state noun.substance noun.time'.split()
SEEN = 'noun.animal noun.artifact noun.body noun.food noun.object noun.person noun.phenomenon noun.plant noun.shape noun.substance noun.event noun.act noun.location noun.group'.split()
MORE = '''animals person plant plants pet creature vehicle bird old young big small tiny tall round square wooden metallic shiny wet broken empty crowded beautiful ugly scary happy angry crying laughing
naked fat thin strong rich poor red orange yellow green blue purple pink brown black white grey gold silver soft furry fluffy sharp curved striped
dotted transparent dirty clean messy tidy cold hot warm calm romantic spooky strange ancient medieval victorian japanese chinese arabic islamic
european african indian american egyptian greek roman parisian italian moroccan scandinavian tropical urban rural abstract realistic digital animated
blurry foggy cloudy sunny rainy snowy windy light hairy bearded wrinkled masked armed flying floating burning exploding growing'''.split()
sets, senses = {}, {}
for line in open(f'{home}/dict/data.noun'):
    if line[0] == ' ': continue
    p = line.split('|')[0].split(); n = int(p[3], 16); q = 4 + 2 * n
    sets[p[0]] = (KINDS[int(p[1])], [p[4 + 2 * i].replace('_', ' ') for i in range(n)], [p[q + 2 + 4 * i] for i in range(int(p[q])) if p[q + 1 + 4 * i] in ('@', '@i')])
for line in open(f'{home}/dict/index.noun'):
    if line[0] == ' ': continue
    p = line.split(); senses[p[0].replace('_', ' ')] = p[-int(p[2]):]
often = lambda w: zipf_frequency(w, 'en')
have = {t[0] for t in seen}
words = sorted({w for w, s in senses.items() if re.fullmatch('[a-z]{3,16}', w) and w not in have and sets[s[0]][0] in SEEN and w in sets[s[0]][1] and often(w) >= 3.2} | {w for w in MORE if w not in have})

# every tag is found by its other names and by what it is one of: a dog is an animal, a sofa is furniture and a couch
isa = {}
def above(s, deep=0):
    yield s, deep
    if deep < 7:
        for o in sets[s][2]: yield from above(o, deep + 1)
WIDE = {'thing', 'object', 'matter', 'whole', 'unit', 'entity', 'artifact', 'artefact', 'being', 'organism', 'article', 'piece', 'part', 'causal agent', 'cause', 'body', 'form', 'system', 'way', 'set', 'case', 'cover', 'device', 'instrument', 'individual', 'someone', 'somebody', 'mortal', 'soul', 'group', 'event', 'act', 'action', 'substance', 'natural object', 'work', 'product', 'creation', 'area', 'region', 'place', 'location', 'line', 'top', 'support', 'activity', 'human action', 'human activity', 'means', 'property', 'point'}
SEEN_AS = {'building': 'noun.artifact', 'arch': 'noun.artifact', 'nature': 'noun.object noun.plant noun.phenomenon', 'animal': 'noun.animal', 'species': 'noun.animal', 'breed': 'noun.animal', 'more2': 'noun.artifact noun.animal noun.food', 'more': 'noun.artifact noun.food', 'food': 'noun.food', 'wear': 'noun.artifact', 'vehicle': 'noun.artifact', 'thing': 'noun.artifact', 'music': 'noun.artifact', 'room': 'noun.artifact', 'place': 'noun.artifact noun.location noun.object', 'people': 'noun.person', 'kind': 'noun.artifact noun.communication'}
ODD = {'doll', 'chess', 'monitor', 'factory', 'balloon', 'vintage', 'mask', 'gate', 'stage', 'cards', 'dates', 'husky', 'boxer', 'jay', 'nail', 'crane', 'switch'} # WordNet thinks of something else first
tags = [t[0] for t in seen]
for i, (t, g, _) in enumerate(seen):
    first = next((x for x in (senses.get(t) or [])[:3] if sets[x][0] in SEEN_AS.get(seenG[g][0], '').split()), None)
    if not first or t in ODD: continue
    for o, deep in above(first):
        for w in sets[o][1]:
            w = w.lower()
            if w != t and w not in WIDE and re.fullmatch('[a-z][a-z -]{2,20}', w) and often(w) >= 2.5: isa.setdefault(w, set()).add(i)
isa = {w: sorted(v) for w, v in sorted(isa.items()) if len(v) <= 260}

# ---------- numbers ----------
look, read = M.load(f'{home}/siglip2_b16_224.npz')
def said(l, how):
    e = M.words(read, [s.format(x) for x in l for s in how], 96).reshape(len(l), len(how), -1).mean(1)
    return e / np.linalg.norm(e, axis=1, keepdims=True)
PHOTO, ABOUT = ['this is a photo of {}.', 'a photo of {}', '{}'], ['{}', 'an article about {}', '{} - website']
keep = f'{home}/numbers.npz' # so that a change of a few tags doesn't take an hour
old = dict(np.load(keep, allow_pickle=True)['d'].item()) if os.path.exists(keep) else {}
def turned(l, how):
    new = [x for x in dict.fromkeys(l) if (x, '|'.join(how)) not in old]
    for i in range(0, len(new), 480):
        for x, e in zip(new[i:i + 480], said(new[i:i + 480], how)): old[x, '|'.join(how)] = e
        np.savez(keep, d=np.array(old, dtype=object)); print(i, 'of', len(new), flush=True)
    return np.stack([old[x, '|'.join(how)] for x in l])
W = turned([t[2][0] for t in seen], PHOTO)
F = turned(words, ['a photo of {}'])
phrases = [p for t, _, P in topics for p in ([t] + P if P != [t] else [t])]; count = [len([t] + P if P != [t] else [t]) for t, _, P in topics]
P = turned(phrases, ABOUT)
A = turned(asks, ['{}'])

import glob
bg = f'{home}/ordinary.npz'
if not os.path.exists(bg):
    np.savez(bg, pics=M.pics(look, sorted(glob.glob(f'{home}/pictures/**/*.JPEG', recursive=True)) or sorted(glob.glob(f'{home}/pictures/*'))), texts=M.words(read, [l.strip() for l in open(f'{home}/texts/texts.txt', encoding='utf8')]))
bg = np.load(bg)
both = np.concatenate([W, F]); like = bg['pics'] @ both.T
middle = np.percentile(like, 50, axis=0); spread = middle - np.percentile(like, 16, axis=0); spread = np.maximum(spread, np.median(spread) * .7)
at = np.r_[0, np.cumsum(count)]; r = bg['texts'] @ P.T
b = np.stack([r[:, i:j].max(1) for i, j in zip(at, at[1:])], 1); b -= b.mean(1, keepdims=True)
tm, ts = b.mean(0) * .7, b.std(0)

every = np.concatenate([W, F, P, A]); scale = 127 / np.abs(every).max()
json.dump({'groups': seenG, 'tags': [[t, g] + ([least[t]] if t in least else []) for t, g, _ in seen], 'words': words, 'isa': isa, 'wider': upward('parents-seen'),
           'topics': [[t, n] for (t, _, _), n in zip(topics, count)], 'above': upward('parents'), 'hints': hints, 'names': names, 'places': places, 'same': same, 'sites': sites, 'forms': [x.replace('_', ' ') for l in lines('forms') for x in l.split()]}, open(f'{out}/words.json', 'w', encoding='utf8'), separators=(',', ':'), ensure_ascii=False)
with open(f'{out}/words.bin', 'wb') as f:
    f.write(struct.pack('<IIIIIf', len(W), len(F), len(P), len(A), every.shape[1], scale))
    for x in (middle, spread, tm, ts, W.mean(0), P.mean(0)): f.write(x.astype('<f4').tobytes())
    f.write(np.clip(np.round(every * scale), -127, 127).astype(np.int8).tobytes())
print(len(seen), 'tags seen,', len(topics), 'topics,', len(names), 'names,', len(words), 'words,', len(isa), 'other names')
print({w: [tags[i] for i in isa.get(w, [])][:12] for w in ('couch', 'furniture', 'vehicle', 'person', 'clothing', 'automobile', 'aircraft')})
