'use strict';
const { hostOf } = require('./address');

/** Well-known sites, so search can offer them from the first letters, before anything is asked of the internet. */
const LIST = `
YouTube youtube.com|Google google.com|Gmail mail.google.com|Facebook facebook.com|Instagram instagram.com|WhatsApp web.whatsapp.com|X x.com|TikTok tiktok.com|Wikipedia wikipedia.org|ChatGPT chatgpt.com
Claude claude.ai|Reddit reddit.com|LinkedIn linkedin.com|Netflix netflix.com|Amazon amazon.com|Booking.com booking.com|Pinterest pinterest.com|Snapchat snapchat.com|Telegram web.telegram.org|Discord discord.com
Twitch twitch.tv|Spotify open.spotify.com|SoundCloud soundcloud.com|YouTube Music music.youtube.com|Apple apple.com|Apple Music music.apple.com|iCloud icloud.com|Microsoft microsoft.com|Microsoft 365 office.com|Outlook outlook.live.com
Microsoft Teams teams.microsoft.com|OneDrive onedrive.live.com|Bing bing.com|DuckDuckGo duckduckgo.com|Yahoo yahoo.com|Google Maps maps.google.com|Google Drive drive.google.com|Google Docs docs.google.com|Google Sheets sheets.google.com|Google Slides slides.google.com
Google Calendar calendar.google.com|Google Meet meet.google.com|Google Classroom classroom.google.com|Google Photos photos.google.com|Google Translate translate.google.com|Google Scholar scholar.google.com|Google Keep keep.google.com|Google Fonts fonts.google.com|Google Earth earth.google.com|Gemini gemini.google.com
Google News news.google.com|Google Play play.google.com|DeepL deepl.com|Perplexity perplexity.ai|Copilot copilot.microsoft.com|GitHub github.com|GitLab gitlab.com|Stack Overflow stackoverflow.com|MDN Web Docs developer.mozilla.org|npm npmjs.com
CodePen codepen.io|Vercel vercel.com|Netlify netlify.com|Figma figma.com|Canva canva.com|Adobe adobe.com|Behance behance.net|Dribbble dribbble.com|Notion notion.so|Trello trello.com
Slack slack.com|Zoom zoom.us|Miro miro.com|Dropbox dropbox.com|WeTransfer wetransfer.com|Asana asana.com|Todoist todoist.com|Evernote evernote.com|Grammarly grammarly.com|Medium medium.com
Substack substack.com|Quora quora.com|Tumblr tumblr.com|Threads threads.com|Bluesky bsky.app|Messenger messenger.com|Vimeo vimeo.com|Dailymotion dailymotion.com|Disney+ disneyplus.com|Prime Video primevideo.com
HBO Max hbomax.com|Hulu hulu.com|Crunchyroll crunchyroll.com|IMDb imdb.com|Rotten Tomatoes rottentomatoes.com|Letterboxd letterboxd.com|Goodreads goodreads.com|Internet Archive archive.org|Project Gutenberg gutenberg.org|Shahid shahid.mbc.net
Airbnb airbnb.com|Expedia expedia.com|Tripadvisor tripadvisor.com|Agoda agoda.com|Hotels.com hotels.com|Skyscanner skyscanner.com|Kayak kayak.com|Trivago trivago.com|Uber uber.com|Flightradar24 flightradar24.com
eBay ebay.com|AliExpress aliexpress.com|Alibaba alibaba.com|Etsy etsy.com|Walmart walmart.com|Target target.com|Best Buy bestbuy.com|IKEA ikea.com|Noon noon.com|Shein shein.com
Temu temu.com|Nike nike.com|Adidas adidas.com|Zara zara.com|H&M hm.com|Shopify shopify.com|PayPal paypal.com|Wise wise.com|Stripe stripe.com|Craigslist craigslist.org
BBC bbc.com|CNN cnn.com|Al Jazeera aljazeera.com|Al Arabiya alarabiya.net|Reuters reuters.com|The New York Times nytimes.com|The Guardian theguardian.com|The Washington Post washingtonpost.com|Bloomberg bloomberg.com|Forbes forbes.com
ESPN espn.com|FIFA fifa.com|Goal goal.com|FlashScore flashscore.com|SofaScore sofascore.com|National Geographic nationalgeographic.com|NASA nasa.gov|The Verge theverge.com|TechCrunch techcrunch.com|Wired wired.com
Hacker News news.ycombinator.com|Product Hunt producthunt.com|Weather weather.com|AccuWeather accuweather.com|Speedtest speedtest.net|Fast.com fast.com|WolframAlpha wolframalpha.com|Desmos desmos.com|GeoGebra geogebra.org|Khan Academy khanacademy.org
Coursera coursera.org|edX edx.org|Udemy udemy.com|Skillshare skillshare.com|Duolingo duolingo.com|Quizlet quizlet.com|Kahoot kahoot.com|Moodle moodle.org|Canvas instructure.com|Blackboard blackboard.com
ResearchGate researchgate.net|JSTOR jstor.org|ScienceDirect sciencedirect.com|PubMed pubmed.ncbi.nlm.nih.gov|arXiv arxiv.org|Academia academia.edu|Mendeley mendeley.com|Zotero zotero.org|Turnitin turnitin.com|Overleaf overleaf.com
ArchDaily archdaily.com|Dezeen dezeen.com|Rhino 3D rhino3d.com|Food4Rhino food4rhino.com|Autodesk autodesk.com|SketchUp sketchup.com|Blender blender.org|Unsplash unsplash.com|Pexels pexels.com|Freepik freepik.com
Flaticon flaticon.com|Dafont dafont.com|Coolors coolors.co|Awwwards awwwards.com|ArtStation artstation.com|DeviantArt deviantart.com|Sketchfab sketchfab.com|Poly Haven polyhaven.com|Poliigon poliigon.com|Texture Haven texturehaven.com
Steam store.steampowered.com|Epic Games epicgames.com|Xbox xbox.com|PlayStation playstation.com|Nintendo nintendo.com|Roblox roblox.com|Minecraft minecraft.net|Chess.com chess.com|Lichess lichess.org|IGN ign.com
Samsung samsung.com|Tesla tesla.com|BMW bmw.com|Mercedes-Benz mercedes-benz.com|Toyota toyota.com|Dell dell.com|HP hp.com|Lenovo lenovo.com|NVIDIA nvidia.com|Intel intel.com
Indeed indeed.com|Glassdoor glassdoor.com|Upwork upwork.com|Fiverr fiverr.com|Kickstarter kickstarter.com|Patreon patreon.com|TED ted.com|Allrecipes allrecipes.com|Healthline healthline.com|Mayo Clinic mayoclinic.org
`.trim().split(/[|\n]/).map((s) => { const i = s.lastIndexOf(' '); return { name: s.slice(0, i), url: `https://${s.slice(i + 1)}/` }; });

const byHost = new Map(LIST.map((x) => [hostOf(x.url), x]));

/** The best known sites that begin with what was typed. */
function popular(text, n = 4) {
  const t = String(text).trim().toLowerCase().replace(/^www\./, '');
  if (!t) return [];
  const rank = ({ name, url }) => {
    const a = name.toLowerCase(), h = hostOf(url);
    if (a === t || h === t || h.split('.')[0] === t) return 0;
    if (a.startsWith(t) || a.replace(/\s/g, '').startsWith(t) || h.startsWith(t)) return 1;
    return t.length > 2 && a.split(' ').some((w) => w.startsWith(t)) ? 2 : 9;
  };
  return LIST.map((x) => [rank(x), x]).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0]).slice(0, n).map(([r, x]) => ({ ...x, exact: r === 0 }));
}

module.exports = { popular, byHost };
