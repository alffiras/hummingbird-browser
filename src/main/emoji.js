'use strict';
/* Which emojis go with the name of a folder. Names that folders often have are listed here with the four that fit them best; any other is looked for
   word by word among all the emojis Windows can draw (emoji.txt, made by build/emoji/make.js), in English and in Arabic. The file is read
   when a folder is made or changed, and leaves memory a minute later. */
const fs = require('fs');
const path = require('path');

const TOPICS = `
recipe,recipes,cooking,cook,cookbook,kitchen,chef,meal,meals,dinner,lunch,وصفات,وصفه,طبخ,طبخات,مطبخ,اكلات,غداء,عشاء|🍳 🍲 🍕 🥗
food,eat,eating,restaurant,restaurants,snacks,اكل,طعام,مطعم,مطاعم|🍔 🍕 🍜 🍣
breakfast,فطور,افطار|🍳 🥐 🥞 ☕
baking,bakery,cake,cakes,dessert,desserts,sweets,حلا,حلويات,كيك,مخبوزات|🎂 🧁 🍰 🍪
diet,healthy,nutrition,vegan,vegetarian,دايت,رجيم,صحي|🥗 🥦 🍎 🥑
coffee,cafe,cafes,espresso,قهوه,كافيه,مقهى|☕ 🫘 🍩 🥐
university,uni,college,campus,degree,جامعه,الجامعه,كليه|🎓 📚 🏫 ✏️
school,class,classes,course,courses,lesson,lessons,lecture,lectures,مدرسه,دروس,درس,كورس,كورسات,محاضرات,محاضره|🏫 📚 ✏️ 🎒
study,studying,exam,exams,homework,assignment,assignments,learn,learning,education,دراسه,مذاكره,اختبار,اختبارات,واجب,واجبات,تعليم,تعلم|📚 ✏️ 🧠 📝
thesis,research,paper,papers,science,sciences,lab,بحث,ابحاث,علوم,رساله|🔬 📚 📝 🧪
math,maths,mathematics,algebra,statistics,رياضيات,احصاء|📐 🔢 📏 🧮
chemistry,كيمياء|🧪 ⚗️ 🔬 🥼
physics,فيزياء|🧲 ⚛️ 🔭 💡
biology,احياء|🧬 🔬 🌱 🦠
history,تاريخ|🏛️ 📜 🏺 ⏳
language,languages,english,translation,لغه,لغات,انجليزي,ترجمه|💬 📖 🌍 🗣️
work,job,office,business,career,company,عمل,شغل,وظيفه,مكتب,شركه|💼 💻 📊 📎
clients,client,customers,customer,عملاء,عميل|🤝 💼 📞 📇
meeting,meetings,اجتماع,اجتماعات|📅 🤝 💬 📝
project,projects,مشروع,مشاريع|📁 🚀 📌 🛠️
startup,launch,marketing,ads,brand,branding,تسويق,اعلانات|🚀 📣 📈 💡
money,finance,finances,budget,bank,banking,salary,savings,فلوس,مال,ماليه,ميزانيه,بنك,راتب,توفير|💰 💳 🏦 📊
invest,investing,investment,investments,stocks,trading,crypto,bitcoin,استثمار,اسهم,تداول|📈 💹 🪙 💰
bills,bill,invoice,invoices,receipts,tax,taxes,فواتير,فاتوره,ضرائب|🧾 💳 💸 📄
documents,document,docs,papers,files,contracts,contract,مستندات,وثائق,ملفات,عقود|📄 📑 🗂️ 📎
football,soccer,fifa,league,kooora,كوره,قدم,كره,دوري|⚽ 🥅 🏆 👟
sport,sports,رياضه|🏅 ⚽ 🏀 🎾
basketball,nba,سله|🏀 🏆 👟 🏟️
tennis,padel,تنس,بادل|🎾 🏆 👟 🏟️
gym,fitness,workout,workouts,training,exercise,جيم,نادي,تمارين,تمرين,لياقه|🏋️ 💪 👟 ⏱️
running,run,marathon,جري|🏃 👟 ⏱️ 🏅
yoga,meditation,يوغا,تامل|🧘 🌿 🕯️ 🌅
bike,bikes,cycling,bicycle,دراجه,دراجات|🚴 🚲 ⛰️ 🛠️
swimming,swim,pool,سباحه,مسبح|🏊 🌊 🩱 🥽
music,songs,song,playlist,playlists,موسيقى,اغاني,اغنيه|🎧 🎸 🎤 🎶
podcast,podcasts,بودكاست|🎙️ 🎧 📻 💬
quran,islam,islamic,prayer,religion,قران,القران,اسلام,ديني,صلاه,دين|🕌 📖 🤲 🌙
ramadan,eid,رمضان,عيد|🌙 🕌 🏮 🤲
film,films,movie,movies,cinema,افلام,فيلم,سينما|🎬 🍿 🎥 🎞️
series,show,shows,tv,netflix,مسلسلات,مسلسل|📺 🍿 🎬 🛋️
anime,manga,otaku,انمي,مانجا|🌸 🍥 ⚔️ 🐉
video,videos,youtube,editing,montage,فيديو,فيديوهات,مونتاج|🎬 📹 🎞️ ▶️
gaming,games,game,play,playstation,xbox,nintendo,steam,العاب,لعبه,قيمز|🎮 🕹️ 👾 🏆
minecraft,ماينكرافت|⛏️ 🧱 🐷 🌳
books,book,reading,read,library,novels,كتب,كتاب,قراءه,مكتبه,روايات|📚 📖 🔖 ☕
articles,article,news,newspaper,magazine,مقالات,مقال,اخبار|📰 📖 🗞️ ☕
writing,blog,write,story,stories,كتابه,مدونه,قصص|✍️ 📝 🖋️ 📖
ideas,idea,inspiration,inspo,brainstorm,moodboard,افكار,فكره,الهام|💡 ✨ 🎨 🧠
design,designs,designer,ui,ux,figma,تصميم,تصاميم|🎨 📐 🖌️ ✨
graphic,graphics,logo,logos,poster,posters,جرافيك,شعارات|🎨 🖌️ 🖼️ ✏️
art,arts,artist,painting,drawing,draw,illustration,sketch,sketches,فن,فنون,رسم,لوحات|🎨 🖌️ 🖼️ ✏️
photo,photos,photography,camera,pictures,picture,images,pics,صور,صوره,تصوير,كاميرا|📷 🖼️ 📸 🌄
font,fonts,typography,type,خطوط,خط|🔤 ✒️ 🖋️ 📝
color,colors,colour,colours,palette,الوان,لون|🎨 🌈 🖍️ 🖌️
architecture,architect,architects,buildings,building,facade,facades,عماره,معماري,معماريه,مباني,مبنى,واجهات,واجهه|🏛️ 🏢 📐 🏗️
construction,engineering,engineer,site,بناء,هندسه,مقاولات|🏗️ 👷 📐 🧱
plan,plans,drawings,autocad,cad,revit,rhino,blueprint,مخططات,مخطط,اوتوكاد|📐 📏 🗺️ ✏️
interior,interiors,furniture,decor,sofa,ديكور,اثاث,داخلي|🛋️ 🪑 🖼️ 💡
render,renders,rendering,3d,blender,model,models,modeling,رندر,نماذج|🧊 🏛️ 💡 🎨
landscape,landscapes,garden,gardening,plants,plant,حديقه,حدائق,نباتات,زراعه|🌿 🌳 🌷 🪴
home,house,apartment,flat,villa,بيت,منزل,شقه,فيلا|🏠 🛋️ 🔑 🪴
rent,realestate,estate,property,عقار,عقارات,ايجار|🏠 🔑 🏢 📝
moving,نقل|📦 🚚 🏠 🔑
shopping,shop,buy,store,stores,wishlist,wish,cart,amazon,تسوق,شراء,مشتريات,متجر,امنيات|🛍️ 🛒 🎁 💳
groceries,grocery,supermarket,بقاله,مقاضي|🛒 🥦 🥛 🍞
gift,gifts,birthday,birthdays,party,هدايا,هديه,ميلاد,حفله|🎁 🎂 🎈 🎉
wedding,marriage,زواج,زفاف,عرس|💍 💐 👰 🎂
fashion,clothes,outfit,outfits,style,dress,ازياء,ملابس,لبس,موضه|👗 👕 👟 👜
shoes,sneakers,جزم,احذيه|👟 👞 👠 🥾
watch,watches,ساعات,ساعه|⌚ ⏱️ 🕰️ ⏰
beauty,makeup,skincare,skin,hair,مكياج,بشره,جمال,شعر|💄 💅 🧴 ✨
perfume,perfumes,oud,عطور,عطر,عود|🌹 🧴 ✨ 🎁
travel,trip,trips,vacation,holiday,holidays,flight,flights,tourism,سفر,رحله,رحلات,اجازه,عطله,سياحه,طيران|✈️ 🧳 🗺️ 🏝️
hotel,hotels,booking,airbnb,فندق,فنادق,حجوزات|🏨 🛏️ 🧳 🔑
beach,sea,summer,بحر,شاطئ,صيف|🏖️ 🌊 ☀️ 🌴
camping,hiking,nature,outdoors,تخييم,بر,طبيعه,هايكنج|🏕️ ⛰️ 🥾 🔥
map,maps,places,places to go,اماكن,خرائط|🗺️ 📍 🧭 🌍
japan,tokyo,kyoto,osaka,japanese,اليابان,يابان,طوكيو|🏯 🗾 🌸 🍣
korea,korean,seoul,kpop,كوريا,كوري|🌸 🍜 🎤 🏯
china,chinese,الصين,صيني|🐉 🏮 🥟 🐼
italy,italian,rome,milan,venice,ايطاليا,روما|🍕 🍝 🏛️ 🛵
france,french,paris,فرنسا,باريس|🥐 🗼 🥖 🍷
spain,spanish,barcelona,madrid,اسبانيا,برشلونه|💃 🥘 ☀️ ⚽
uk,london,england,british,britain,بريطانيا,لندن|☕ 🎡 ☂️ 👑
germany,german,berlin,المانيا|🥨 🏰 🚗 🌲
usa,america,american,york,امريكا,نيويورك|🗽 🍔 🌉 🚕
turkey,turkish,istanbul,تركيا,اسطنبول|🕌 ☕ 🥙 🧿
egypt,egyptian,cairo,مصر,القاهره|🐫 🏺 ☀️ 🏜️
greece,greek,athens,اليونان|🏛️ 🌊 🫒 ☀️
switzerland,swiss,سويسرا|🏔️ 🧀 🍫 ⛷️
india,indian,الهند|🐘 🍛 🛕 🌶️
saudi,ksa,riyadh,jeddah,السعوديه,سعودي,الرياض,جده|🌴 🐪 🕌 ☕
dubai,uae,emirates,دبي,الامارات|🏙️ 🌴 🐪 ✈️
makkah,mecca,madinah,umrah,hajj,مكه,المدينه,عمره,حج|🕋 🕌 🤲 🌙
car,cars,auto,vehicle,bmw,mercedes,toyota,سيارات,سياره|🚗 🏎️ 🔧 🛞
motorcycle,motorbike,دباب|🏍️ 🛵 🔧 🛣️
code,coding,programming,developer,development,dev,github,software,web,برمجه,كود,مبرمج|💻 👾 ⚙️ 🧩
ai,robot,robots,claude,chatgpt,ذكاء,روبوت|🤖 🧠 ✨ 💻
tech,technology,computer,computers,pc,laptop,gadgets,hardware,تقنيه,كمبيوتر,اجهزه|💻 📱 🖥️ 🔌
phone,phones,mobile,iphone,android,apps,app,جوال,جوالات,تطبيقات|📱 💬 🔋 📞
tools,tool,utilities,resources,ادوات,اداه,مصادر|🛠️ 🔧 🧰 ⚙️
health,medical,doctor,doctors,hospital,medicine,صحه,طب,طبيب,مستشفى|🩺 💊 🏥 ❤️
family,kids,children,baby,mom,dad,عائله,عائلتي,اهل,اطفال,بيبي|👪 🧸 🏠 ❤️
friends,friend,squad,اصدقاء,اصحاب,ربع|👋 🎉 😄 ❤️
love,favorites,favourites,favorite,favourite,best,حب,مفضله,المفضله|❤️ ⭐ 💖 ✨
funny,memes,meme,fun,jokes,ضحك,ميمز,نكت|😂 🤣 🃏 🤡
cat,cats,kitten,قطط,قطه|🐱 🐾 🐈 🧶
dog,dogs,puppy,كلاب,كلب|🐶 🐾 🦴 🐕
animals,animal,pets,pet,حيوانات,حيوان|🐾 🐱 🐶 🦁
horse,horses,خيل,حصان|🐴 🐎 🏇 🌾
space,astronomy,stars,planets,فضاء,نجوم,فلك|🚀 🪐 🌌 🔭
weather,طقس|⛅ ☀️ 🌧️ ❄️
winter,snow,ski,شتاء,ثلج|❄️ ⛄ 🎿 🧣
christmas,كريسماس|🎄 🎅 🎁 ❄️
halloween,horror,scary,رعب|🎃 👻 🕷️ 🦇
magic,fantasy,سحر|🪄 🔮 🐉 🧙
personal,private,me,my,خاص,شخصي|🔒 🙂 ⭐ 📌
important,urgent,مهم,عاجل|⭐ ❗ 📌 🔥
todo,to do,tasks,task,list,lists,goals,goal,plans for,مهام,اهداف,قائمه|✅ 🎯 📝 📌
later,read later,watch later,لاحقا|⏳ 🔖 👀 📌
misc,other,others,random,stuff,things,various,متنوع,متفرقات,اخرى,اشياء|📦 🧩 ✨ 📌
social,social media,instagram,tiktok,twitter,سوشال,انستقرام|💬 📱 ❤️ 📸
email,mail,inbox,بريد,ايميل|✉️ 📥 📬 📎
calendar,events,event,dates,تقويم,مواعيد,مناسبات|📅 ⏰ 🎉 📌
password,passwords,security,امان|🔒 🔑 🛡️ 🔐
law,legal,قانون,محامي|⚖️ 📜 🏛️ ✍️
cv,resume,jobs,application,applications,سيره,وظائف|💼 📄 🤝 🎯
diy,craft,crafts,handmade,اشغال|✂️ 🧵 🎨 🛠️
lego,toys,toy,العاب اطفال|🧱 🧸 🧩 🚗
chess,شطرنج|♟️ 👑 🧠 🏆
flowers,flower,roses,ورد,زهور|🌷 🌹 💐 🌸
night,sleep,نوم,ليل|🌙 😴 ⭐ 🛏️
light,lighting,lights,lamp,lamps,اضاءه,انوار|💡 🕯️ 🔦 ✨
material,materials,concrete,brick,bricks,marble,مواد,خرسانه,طوب|🧱 🏗️ 📐 🎨
wood,woodwork,timber,خشب|🌳 🪓 🛠️ 📐
museum,museums,gallery,galleries,exhibition,متحف,متاحف,معرض|🏛️ 🖼️ 🎨 🏺
barber,barbershop,haircut,حلاق|💈 ✂️ 💇 🧔
dance,dancing,رقص|💃 🕺 🎶 ✨
psychology,mind,mental,نفس,نفسيه|🧠 💭 📖 ❤️
philosophy,فلسفه|🤔 📜 🏛️ 📖
economics,economy,اقتصاد|📈 🏦 💰 🌍
politics,سياسه|🏛️ 📰 🌍 ⚖️
portfolio,cvs,بورتفوليو|💼 🎨 🖼️ ⭐
internship,تدريب|💼 🎓 🤝 🎯
fish,fishing,سمك,صيد|🎣 🐟 🌊 🛶
tea,شاي|🍵 ☕ 🍪 🍃
zelda,mario,pokemon,gta,roblox,fortnite,valorant|🎮 🕹️ 👾 ⚔️
bridge,bridges,جسر,جسور|🌉 🏗️ 🌊 🛣️
train,trains,metro,قطار,مترو|🚆 🚇 🎫 🗺️
sushi,ramen,سوشي|🍣 🍜 🥢 🍱`.trim().split('\n').map((l) => { const [w, e] = l.split('|'); return [w.split(','), e.split(' ')]; });
const ANY = ['⭐', '📌', '💡', '❤️']; // when nothing is written yet, or nothing fits
const NEW = new Set('🫘 🩱 🪙 🪴 🛞 🫒 🪄 🩺'.split(' ')); // from after Windows 10's newest, or too new to be sure of
const STOP = new Set('the a an of for to and in my our with on from new some all things stuff في من على مع الى و'.split(' '));

/** As it is compared: small letters, no marks, one spelling in Arabic, without its "the". */
const fold = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u0640\u064b-\u065f\u0670]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** What a word may also be: without its s, without "ال". */
const forms = (w) => [...new Set([w, /ies$/.test(w) && w.replace(/ies$/, 'y'), /(s|x|ch|sh)es$/.test(w) && w.slice(0, -2), /[^s]s$/.test(w) && w.slice(0, -1), /ing$/.test(w) && w.length > 5 && w.slice(0, -3), /ing$/.test(w) && w.length > 5 && `${w.slice(0, -3)}e`, /^[وبل]?ال.{2}/.test(w) && w.replace(/^[وبل]?ال/, ''), /^لل.{2}/.test(w) && w.slice(2), /.{3}(ات|ين|ون)$/.test(w) && w.slice(0, -2), /.{3}ي$/.test(w) && w.slice(0, -1)].filter(Boolean))];

let book = null, rest = 0;
const TOPIC = new Map();
for (const [l, e] of TOPICS) for (const w of l) for (const f of [fold(w)]) if (f && !TOPIC.has(f)) TOPIC.set(f, e);
function rows() {
  clearTimeout(rest); rest = setTimeout(() => { book = null; }, 60000); rest.unref?.();
  return book ||= fs.readFileSync(path.join(__dirname, 'emoji.txt'), 'utf8').split('\n').map((l, i) => { const [e, n, w, a] = l.split('|'), [first, ...ar] = a.split(',').map(fold); return { e, i, n: fold(n), name: [...new Set([...fold(n).split(' '), first, ...(first || '').split(' ')])].filter(Boolean), w: [...w.split(',').map(fold), ...ar].filter(Boolean) }; });
}
const known = (e) => rows().some((r) => r.e === e || r.e === e.replace(/\ufe0f/g, '')) && !NEW.has(e);

/** How well an emoji goes with one word, 0 for not at all. */
function fit(r, l, half) {
  for (const w of l) if (r.n === w) return 10;
  for (const w of l) if (r.name.includes(w)) return 7;
  for (const w of l) if (r.w.includes(w)) return 5;
  for (const w of l) if (r.w.some((x) => x.includes(' ') && x.split(' ').includes(w))) return 3;
  const w = l[0];
  return half && w.length > 2 && [...r.name, ...r.w].some((x) => x.startsWith(w)) ? 2 : 0;
}
/** All that go with some words, the best first. */
function seek(text) {
  const words = fold(text).split(' ').filter((w) => w && !STOP.has(w)).slice(0, 6).map(forms);
  if (!words.length) return [];
  return rows().map((r) => { const s = words.map((l) => fit(r, l, true)); return { r, s: Math.max(...s) + s.filter(Boolean).length - 1 }; }).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.r.i - b.r.i).map((x) => x.r.e);
}
/** The topic a word means nearly the same as, by the numbers Notes has for words (`tags`, src/main/tags.js): what says nothing here by itself, such as "bauhaus", is still architecture. */
function akin(word, tags) {
  const i = forms(word).map((w) => tags?.row.get(w)).find((x) => x !== undefined);
  if (i === undefined) return [];
  const mean = tags.common ||= (() => { const n = tags.row.size, m = new Float32Array(768); for (let k = 0; k < n * 768; k++) m[k % 768] += tags.all[k] / tags.scale / n; return m; })();
  let best = null, most = 0.37;
  for (const [w, e] of TOPIC) { const k = tags.row.get(w); if (k === undefined || k === i) continue; const v = tags.same(i, k, mean); if (v > most) { most = v; best = e; } }
  return best ? best.filter(known) : [];
}
/** The four a folder with this name is offered. The whole name counts before its words, and every word that says something has a part in them. */
function fits(name, tags) {
  const t = fold(name), words = t.split(' ').filter((w) => w && !STOP.has(w)).slice(0, 6), of = (w) => { for (const f of forms(w)) if (TOPIC.has(f)) return TOPIC.get(f).filter(known); return null; };
  const typed = [...new Intl.Segmenter().segment(String(name))].map((s) => s.segment).filter((s) => /\p{Extended_Pictographic}/u.test(s)); // one that stands in the name itself
  const whole = TOPIC.get(t)?.filter(known), begun = (w) => (w.length > 2 ? [...TOPIC.keys()].find((k) => k.startsWith(w)) : ''), lists = whole ? [whole] : words.map((w) => of(w) || (() => { const found = seek(w).slice(0, 4), k = begun(w); return found.length && !k ? found : k ? TOPIC.get(k).filter(known) : found.length ? found : akin(w, tags); })()).filter((l) => l.length);
  const out = [...typed];
  for (let i = 0; i < 4; i++) for (const l of lists) if (l[i] && !out.includes(l[i])) out.push(l[i]);
  if (out.length && out.length < 4 && words.length) for (const e of seek(words.join(' '))) if (!out.includes(e)) out.push(e);
  if (out.length < 4) for (const e of words.flatMap((w) => akin(w, tags))) if (!out.includes(e)) out.push(e);
  return [...new Set([...out, ...ANY])].slice(0, 4);
}
/** For the plus: every one of them, or those that go with what is typed there. */
const every = (text) => (fold(text) ? seek(text).slice(0, 200) : rows().map((r) => r.e));

module.exports = { fits, every };
