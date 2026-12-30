"""Makes src/sight/common.txt, the ordinary English words: what is not among them can be a name (src/main/subject.js).
Run:  python common.py <folder>  with the folder of make.py, which has WordNet in dict/."""
import os, re, sys
from wordfreq import zipf_frequency as z, top_n_list
H=f'{sys.argv[1]}/dict';C=set()
for f in ('noun','verb','adj','adv'):
    for l in open(f'{H}/data.{f}'):
        if l[0]==' ':continue
        p=l.split('|')[0].split();n=int(p[3],16)
        for i in range(n):
            w=re.sub(r'\(.*','',p[4+2*i])
            if re.fullmatch('[a-z]{2,16}',w): C.add(w)
top=[w for w in top_n_list('en',60000) if re.fullmatch('[a-z]{2,16}',w)]
A=[w for w in top if w in C and z(w,'en')>=3.3]
# inflections and function words: frequent words that are a common word with an ending
def base(w):
    for a,b in (('ies','y'),('es',''),('es','e'),('s',''),('ing',''),('ing','e'),('ed',''),('ed','e'),('ied','y'),('er',''),('er','e'),('est',''),('ly','')):
        if w.endswith(a) and (w[:-len(a)]+b) in C: return 1
    return len(w)>4 and w[-1]!=w[-2] and re.sub(r'(.)\1(ing|ed|er)$',r'\1',w) in C
B=[w for w in top if w not in C and z(w,'en')>=3.3 and base(w)]
F='''the to and of is for that you it with this was from my or we an your they me if what has when were who had their which been would she how them its our than him into could these us because where should did got those something am since during mr without against until women anything everything told seen took came went american children everyone oh anyone else whether among myself yourself although media gonna gave himself dr co knew st english british brought themselves became hey upon cannot led itself french met european began whose towards lol wanna wrote etc shall via chinese russian feet unless german gotta pre meant australian biggest indian caught largest shown mrs ran app vs whom everybody americans african http japanese herself nor inc onto easier yours dont spanish toward canadian asian grew im pm taught ya et italian ll ah forgot whenever eu ourselves un jewish scottish ha stood anybody ve chose jr irish multi pc thats fed greek dna korean fought arabic saudi arabian turkish dutch swedish islamic muslim christian
january february march april may june july august september october november december monday tuesday wednesday thursday friday saturday sunday christmas ramadan eid
a i he be as at by on in not no do does don so up out all can will just are have his her but one about more get like new now de la el al
men mens womens kids apps ebook blog login signup online offline wifi bluetooth usb hdmi led lcd oled gb tb mb kg cm mm inch hz mah fps hd uhd diy faq pdf png jpg svg html css api ui ux ai vr ar tv cv seo ceo url
website homepage smartphone earbuds headphones earphones laptop videos photos bookstore gaming gameplay walkthrough unboxing vlog teaser remix lyric lyrics playlist livestream eps ep s vol pt feat ft official pro max ultra mini plus lite xl xs edition remastered deluxe
minimalist parametric architectural architects renders rendering moodboard mockup typography kitchenware skincare haircare activewear sneakers
'''.split()
W=sorted((set(A)|set(B)|set(F)))
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../src/sight/common.txt'),'w',encoding='utf8').write('\n'.join(W)+'\n');print(len(W))
