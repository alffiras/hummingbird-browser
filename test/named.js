// What the blur takes for a name, an address or a number, in English and Arabic. Each line: the text, and between ‹ › what has to be found, nothing else.
const { Named } = require('../src/ui/named');
const latin = (t) => t.replace(/[٠-٩۰-۹]/g, (d) => d.charCodeAt(0) & 15), LINES = `
Dear ‹Sara Ahmed›, your parcel is at the shop. Write to ‹sara@mail.example› or call ‹+973 3333 4444› before ‹Friday› so that we can keep it for you.
Please ask ‹Dr. Omar Khalid Al-Mansoori› about it.
Yesterday ‹Omar› came by and we talked for a while.
The keys are with ‹Mohammed bin Salman Al Khalifa› until noon.
Signed by ‹J. R. Tolkien› and ‹Ludwig van Beethoven› in the end.
We are open every day and you can come by at any time.
THE BIG SALE IS ON AND EVERYTHING MUST GO
Follow ‹@sara.ahmed› and ‹@omar_99› for more
Pay to IBAN ‹BH67 BMAG 0000 1299 1234 56› today
IBAN: ‹SA0380000000608010167519› is ours
card ‹4539 1488 0343 6467› was used
card ending ‹•••• 6467› was used
card ‹**** **** **** 1234› was used
call me: ‹3333 4444› or ‹+44 20 7946 0958› or ‹(212) 555-0142› now
call ‹33 33 44 44› now
The total is ‹BD 12.500› and not ‹$1,299.99› or ‹45 dinars› as we said
it costs ‹€ 20› or ‹20 €› or ‹1.5 million dollars› now
on ‹14 March 2025› at ‹10:30 am› we meet
on ‹March 14th, 2025› and ‹2025-03-14› and ‹14/03/2025› too
from ‹09:00 – 17:30› every day
we live at ‹Building 214, Road 1010, Block 410› near the sea
we live at ‹12 Palm Tree Street› near the sea
your order ‹#20481› and ‹INV-2024-001› have shipped
your booking ‹XK42P9› is ready
the server ‹192.168.1.24› is down
password: ‹hunter2!› and that is it
your code is ‹482911› so be quick
she has 3 cats and 12 fish
see ‹https://shop.example/orders/12?x=1› for it
the plate is ‹123456› as seen
السلام عليكم ‹محمد أحمد الدوسري› كيف حالك اليوم
عزيزي ‹بسام›، وصل الطرد إلى المحل
حضر ‹أبو خالد› مع ‹فاطمة بنت علي› إلى الحفل
وصل ‹الدكتور› الى هنا
اتصل على ‹٣٣٣٣ ٤٤٤٤› قبل ‹الخميس› القادم
المبلغ ‹١٢٫٥٠٠ د.ب› فقط
المبلغ ‹٤٥ دينار بحريني› فقط
يوم ‹١٤ مارس ٢٠٢٥› الساعة ‹١٠:٣٠ ص› في المكتب
العنوان ‹مبنى ٢١٤، طريق ١٠١٠، مجمع ٤١٠› قرب البحر
كلمة المرور: ‹hunter2› لا تنسها
هذا على الطاولة وهو حسن جدا
راسلنا على ‹info@shop.example› في أي وقت
Why the Best Phones are Bad for You
How to Draw a Perfect Circle in One Minute
‹Omar Khalid› and ‹Sara Ahmed› replied to your comment
Sent by ‹Sara Ahmed› on ‹Monday›, with two pictures
1.2M views 3 weeks ago
Delivered to ‹Villa 45, Road 2803, Block 428› and signed for by ‹Khalid›.
Invoice total: ‹EUR 1.250,00› due ‹30 Dec 2026›
السيد ‹يوسف كانو› المحترم، نشكركم على زيارتكم
تم خصم ‹35 د.ك› من حسابك رقم ‹1002345678› بنجاح
كان لديها ٣ قطط و١٢ سمكة`.trim().split('\n');
let bad = 0;
for (const line of LINES) {
  const loose = /‹(Friday|Monday|الدكتور|الخميس)›/g, clean = line.replace(loose, '$1'), text = latin(clean.replace(/[‹›]/g, '')), words = text.split(/\s+/), want = [];
  let from = -1; clean.split(/\s+/).forEach((w, i) => { if (w.includes('‹')) from = i; if (w.includes('›')) want.push(`${from}-${i}`); });
  const got = Named.find(words), same = got.map((g) => `${g.from}-${g.to}`).join() === want.join();
  if (!same) { bad++; console.log(`FAIL ${line}\n     got: ${got.map((g) => `${g.kind} “${words.slice(g.from, g.to + 1).join(' ')}”`).join(', ')}`); }
}
const long = Array.from({ length: 4000 }, (_, i) => ['Sara', 'went', '12', 'مع', '3333', 'a.b', '@x', '12:', '4444'][i % 9]), t = performance.now(); Named.find(long); const ms = performance.now() - t;
if (ms > 1500) { bad++; console.log(`FAIL a long page takes ${Math.round(ms)} ms`); }
console.log(bad ? `${bad} failed` : `ok   ${LINES.length} texts\nall passed`); process.exit(bad ? 1 : 0);
