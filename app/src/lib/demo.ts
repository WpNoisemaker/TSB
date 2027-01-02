// Demo data: Bello Habeeb Adeshina's account, used when Supabase isn't configured yet
// (local preview, or a Vercel preview before the keys are set). Nothing here is sent anywhere.
import type { Bill, Catalog, Coin, Contact, Content, Booking, Envelope, Goal, Message, Mood, Note, PageContent, PageEvent, Pack, Post, Profile, Reply, Rsvp, Story, Task, Therapist, TherapySession, TsbEvent } from './types';

export const DEMO_ID = '00000000-0000-4000-8000-000000000001';
const now = Date.now();
const ago = (h: number) => new Date(now - h * 3600e3).toISOString();
const ahead = (h: number) => new Date(now + h * 3600e3).toISOString();
const day = (d: number) => new Date(now + d * 864e5).toISOString().slice(0, 10);
const tier = (typeof location !== 'undefined' && new URLSearchParams(location.search).get('tier') === 'premium') ? 'premium' : 'pro';

export const demoCatalog: Catalog = {
  tiers: {
    pro: { price: 85000, pack_size: 50, reorder_price: 45000, delivery_days: [7, 9] },
    premium: { price: 450000, pack_size: 25, reorder_price: 280000, delivery_days: [10, 14] },
  },
  upgrade: { credit: 50000, price: 400000 },
  links: { whatsapp: 'https://wa.me/2349039498519', app: 'https://tsbcard.vercel.app' },
};

const profile: Profile = {
  id: DEMO_ID, name: 'Bello Habeeb Adeshina', title: 'Digital Solutions Partner', org: 'The Shina Bello', city: 'Abuja',
  phone: '+2349039498519', tier, email_handle: 'bello', forward_to: 'bello.habeeb@gmail.com', mailbox: null,
  meet_link: 'https://meet.google.com/tsb-bello-card', zoom_link: '',
  hours: { days: [1, 2, 3, 4, 5], start: '09:00', end: '17:00', lengths: [15, 30], platforms: ['meet', 'zoom'] },
  brand: tier === 'premium' ? { bg: '#1F45E6', fg: '#FFFFFF', accent: '#DFFF1C' } : null,
  pseudonym: 'Quiet Falcon 82', notify: { visits: 'daily', emails: true, meetings: true, briefing: true },
  last_claim: day(-1), streak: 6, created_at: ago(24 * 30),
  therapy_minutes: 120, is_therapist: false, vault: null,
};

const page: PageContent = {
  bio: 'I help businesses with digital solutions and technology gifts that people remember. Always glad to meet founders, leaders and partners.',
  services: ['Digital solutions', 'Technology gifts', 'Websites and apps for growing businesses'],
  portfolio: [{ title: 'The Shina Bello', url: 'https://tsbcard.ng' }],
  achievements: [],
  links: { whatsapp: '+2349039498519', phone: '+2349039498519', linkedin: '', website: '' },
  show: { achievements: false },
};

const contacts: Contact[] = [
  { id: 'c1', owner: DEMO_ID, name: 'Kunle Ogunleye', role: 'Partner, Savanna Ventures', email: 'kunle@savanna.vc', phone: '+2348034127781', how_met: { via: 'handed', card_no: 41, place: 'AfroTech Summit, Lagos', at: ago(24 * 9) }, stage: 'meeting', follow_up: day(0), follow_reason: 'Send the deck', notes: 'Interested in technology gifts for their portfolio founders. Send the deck before Friday.', source: 'handed', created_at: ago(24 * 9) },
  { id: 'c2', owner: DEMO_ID, name: 'Amara Mensah', role: 'Mensah Foods', email: 'amara@mensahfoods.com', phone: '', how_met: { via: 'scan', card_no: 38, place: 'Wuse II, Abuja', at: ago(2) }, stage: 'new', follow_up: day(0), follow_reason: 'Wants help with a launch', notes: '', source: 'page', created_at: ago(2) },
  { id: 'c3', owner: DEMO_ID, name: 'Dayo Eze', role: 'Founder, Kola Labs', email: 'dayo@kolalabs.ng', phone: '+2348091112233', how_met: { via: 'scan', card_no: 33, place: 'Garki, Abuja', at: ago(26) }, stage: 'new', follow_up: null, follow_reason: '', notes: '', source: 'page', created_at: ago(26) },
  { id: 'c4', owner: DEMO_ID, name: 'Ngozi Okafor', role: 'CEO, Lumen', email: '', phone: '', how_met: { via: 'exchange', place: 'Founders’ Breakfast', at: ago(24 * 4) }, stage: 'warm', follow_up: day(2), follow_reason: 'Intro to their ops lead', notes: '', source: 'exchange', created_at: ago(24 * 4) },
  { id: 'c5', owner: DEMO_ID, name: 'Chidi Nnamdi', role: 'Parent, Year 4', email: 'chidi.n@gmail.com', phone: '', how_met: { via: 'handed', card_no: 21, place: 'School open day', at: ago(24 * 12) }, stage: 'client', follow_up: null, follow_reason: '', notes: '', source: 'handed', created_at: ago(24 * 12) },
  { id: 'c6', owner: DEMO_ID, name: 'Ifeoma Bassey', role: 'Founder, Kola', email: 'ifeoma@kola.africa', phone: '', how_met: { via: 'handed', card_no: 17, place: 'Abuja Tech Week', at: ago(24 * 16) }, stage: 'partner', follow_up: null, follow_reason: '', notes: '', source: 'handed', created_at: ago(24 * 16) },
];

const messages: Message[] = [
  { id: 'm1', contact_id: 'c2', direction: 'in', from_name: 'Amara Mensah', from_email: 'amara@mensahfoods.com', to_email: 'bello@tsbcard.ng', subject: 'Help planning our Abuja launch', body: 'Hello Bello,\n\nWe met briefly at the Wuse market fair and you gave me your card. We’re opening our Abuja office in January and would love your help with the launch gifts and the website.\n\nIs there a morning in the next two weeks that suits you?\n\nWarm regards,\nAmara', source: 'page', read_at: null, created_at: ago(2) },
  { id: 'm2', contact_id: 'c1', direction: 'in', from_name: 'Kunle Ogunleye', from_email: 'kunle@savanna.vc', to_email: '', subject: 'Booked: Thu, 10:00', body: '30 minutes on Google Meet.\n\nLooking forward to hearing about the gift boxes.', source: 'booking', read_at: ago(20), created_at: ago(22) },
  { id: 'm3', contact_id: 'c5', direction: 'in', from_name: 'Chidi Nnamdi', from_email: 'chidi.n@gmail.com', to_email: 'bello@tsbcard.ng', subject: 'Thank you for the time at the open day', body: 'Could you send the price list for the branded tablets?', source: 'mail', read_at: ago(40), created_at: ago(48) },
];

const bookings: Booking[] = [
  { id: 'b1', guest_name: 'Kunle Ogunleye', guest_email: 'kunle@savanna.vc', note: 'Gift boxes for portfolio founders', starts_at: ahead(20), minutes: 30, platform: 'meet', meeting_url: 'https://meet.google.com/tsb-bello-card' },
  { id: 'b2', guest_name: 'Amara Mensah', guest_email: 'amara@mensahfoods.com', note: '', starts_at: ahead(48), minutes: 15, platform: 'zoom' },
];

const tasks: Task[] = [
  { id: 't1', title: 'Send the deck to Kunle', due: day(0), at: '10:00', done: false, remind_at: null, private: false, repeat: '', created_at: ago(5) },
  { id: 't2', title: 'Reply to 2 emails from your page', due: day(0), at: '16:00', done: false, remind_at: null, private: false, repeat: '', created_at: ago(5) },
  { id: 't3', title: 'Morning pages', due: day(0), at: '07:00', done: true, remind_at: null, private: false, repeat: 'daily', created_at: ago(5) },
  { id: 't4', title: 'Call the bank about the business account', due: day(1), at: '11:00', done: false, remind_at: null, private: false, repeat: '', created_at: ago(5) },
  { id: 't5', title: 'Doctor’s appointment', due: day(2), at: '09:30', done: false, remind_at: null, private: true, repeat: '', created_at: ago(5) },
];

const tsbEvents: TsbEvent[] = [
  { id: 'e1', token: 'demo', title: 'Founders’ breakfast, Abuja', starts_at: ahead(24 * 9 + 2), place: 'Transcorp Hilton, Maitama', details: 'Breakfast for 20 founders. Bring a card or two.', created_at: ago(48) },
];
const rsvps: Rsvp[] = [
  { id: 'v1', event_id: 'e1', name: 'Ngozi Okafor', email: 'ngozi@lumen.ng', answer: 'yes', created_at: ago(30) },
  { id: 'v2', event_id: 'e1', name: 'Dayo Eze', email: 'dayo@kolalabs.ng', answer: 'maybe', created_at: ago(20) },
  { id: 'v3', event_id: 'e1', name: 'Tobi Salami', email: '', answer: 'yes', created_at: ago(6) },
];

const content: Content[] = [
  { id: 1, kind: 'lesson', title: 'Pricing your services without flinching', summary: 'Three ways to set a price and say it out loud.', image_url: '', audio_url: '', link: '', partner: '', meta: { minutes: 12, chapters: [{ t: 'Why we under-price', at: 0 }, { t: 'Anchor high', at: 180 }, { t: 'Saying the number', at: 420 }, { t: 'When they push back', at: 600 }] }, created_at: ago(30) },
  { id: 2, kind: 'lesson', title: 'The two-minute introduction', summary: 'Who you help, how, and one proof.', image_url: '', audio_url: '', link: '', partner: '', meta: { minutes: 8, chapters: [{ t: 'Who you help', at: 0 }, { t: 'The proof', at: 240 }] }, created_at: ago(80) },
  { id: 3, kind: 'story', title: 'The Supplier', summary: 'A Kano textile trader, a Lagos buyer and a deal that almost went wrong. Eight episodes.', image_url: '', audio_url: '', link: '', partner: '', meta: {}, created_at: ago(60) },
  { id: 4, kind: 'role', title: 'Head of Partnerships', summary: 'Grow brand partnerships across West Africa.', image_url: '', audio_url: '', link: 'https://tsbcard.ng', partner: '', meta: { org: 'Lumen', place: 'Lagos · Hybrid', type: 'Full time' }, created_at: ago(10) },
  { id: 5, kind: 'role', title: 'Fractional CFO', summary: 'Two days a week for a Series A company.', image_url: '', audio_url: '', link: 'https://tsbcard.ng', partner: '', meta: { org: 'Kola Labs', place: 'Abuja', type: 'Part time' }, created_at: ago(30) },
  { id: 6, kind: 'ad', title: 'Business accounts that open in a day', summary: 'Open a business account from your phone, with a relationship manager in Abuja.', image_url: '', audio_url: '', link: 'https://tsbcard.ng', partner: 'Partner bank', meta: { why: 'You’re on TSB Pro. Pro shows up to two labelled partner messages in Business news. Premium has none.' }, created_at: ago(5) },
  { id: 21, kind: 'news', title: 'Sample: news your team posts shows up here', summary: 'Posts from Admin → Content → News sit among the headlines the app fetches by itself.', body: 'This is a sample post.\n\nThe owner, admins and the Content team write these in Admin → Content → News. A post can hold the whole article, or just a headline that links to the source.\n\nPin a post to keep it at the top.', image_url: '', audio_url: '', link: '', partner: '', meta: { topic: 'Nigeria' }, created_at: ago(1) },
  // The same five as at the end of supabase/schema.sql.
  ...([
    ["Founders", "The $200 payment company", "Shola Akinlade and Ezra Olubi's company had processed just $200 in the month it faced Silicon Valley's Y Combinator. Five years later, Stripe agreed to buy it. How Paystack became the first Nigerian company in the programme, and what the $200 really proved. Narrated with an AI voice.", "paystack-200-dollars", 139, "https://www.ycombinator.com/blog/helping-african-businesses-get-paid-shola-akinlade-of-paystack/"],
    ["Innovation", "The wrong use that built M-Pesa", "M-Pesa started as a way to repay small loans by phone. Then customers in one Kenyan town began using it for something else, and the team was smart enough to follow them. Narrated with an AI voice.", "mpesa-wrong-use", 126, "https://www.vodafone.com/news/digital-society/m-pesa-created"],
    ["Strategy", "The $50 million no", "In 2000, Netflix offered to sell itself to Blockbuster for $50 million. Ten years later, Blockbuster filed for bankruptcy. What happened in that room in Dallas, including the part Blockbuster's boss disputes. Narrated with an AI voice.", "netflix-50-million-no", 124, "https://sports.yahoo.com/blockbuster-ceo-struggled-not-laugh-191553438.html"],
    ["Turnarounds", "How LEGO nearly disappeared", "By 2003, LEGO's sales were down 30% in a year and it was about $800 million in debt. Jewellery, clothes and theme parks had nearly sunk it. The comeback started with doing less. Narrated with an AI voice.", "lego-nearly-disappeared", 123, "https://www.theguardian.com/lifeandstyle/2017/jun/04/how-lego-clicked-the-super-brand-that-reinvented-itself"],
    ["Hustle", "The cereal that saved Airbnb", "Seven investors, zero yeses, and a growing credit card bill. So in 2008 Airbnb's founders started selling $40 boxes of cereal. It kept them alive, and it got them their first big yes. Narrated with an AI voice.", "airbnb-cereal", 126, "https://www.cnbc.com/2023/04/18/airbnb-ceo-says-he-wooed-first-investors-with-boxes-of-cereal.html"]
  ] as [string, string, string, string, number, string][])
    .map(([topic, title, summary, file, seconds, link], i): Content => ({ id: 11 + i, kind: 'video', title, summary, image_url: `/stories/${file}.jpg`, video_url: `/stories/${file}.mp4`, audio_url: '', link, partner: '', meta: { topic, seconds }, created_at: ago(2 + i * 20) })),
];
const episodes = [1, 2, 3, 4].map((n) => ({ id: 30 + n, story_id: 3, n, title: ['The order', 'Silence from Kano', 'The second invoice', 'Market day'][n - 1], body: [
  'The order came in on a Tuesday: four hundred metres of indigo adire, due in three weeks. Halima read it twice before she called her cousin.',
  'For nine days, nothing. Then a voice note at 2am: the dye house had lost power and the cloth was still white.',
  'The second invoice was higher than the first, and the Lagos buyer had already paid a deposit.',
  'Halima took the night bus to Kano with a cooler of zobo and a plan.',
][n - 1] }));

const moods: Mood[] = [3, 4, 2, 4, 5, 3, 4].map((score, i) => ({ day: day(i - 6), score }));
const envelopes: Envelope[] = [
  { id: 'n1', name: 'Transport', budget: 60000, spent: 41000 },
  { id: 'n2', name: 'Eating out', budget: 40000, spent: 46500 },
  { id: 'n3', name: 'Data and airtime', budget: 15000, spent: 6000 },
];
const goals: Goal[] = [{ id: 'g1', name: 'New laptop', target: 1200000, saved: 450000 }];
const bills: Bill[] = [
  { id: 'l1', name: 'Office rent', amount: 250000, due_day: 28, paid_month: '' },
  { id: 'l2', name: 'Internet', amount: 25000, due_day: 5, paid_month: day(0).slice(0, 7) },
];
const therapists: Therapist[] = [
  { id: 'th1', name: 'Dr Funmi Adebayo', credentials: 'Clinical psychologist · MDCN registered', bio: 'Stress, burnout and work-life decisions for founders and leaders.', slots: [{ day: 2, start: '18:00' }, { day: 4, start: '18:00' }, { day: 6, start: '10:00' }], dates: [{ date: day(5), start: '14:00' }], days_off: [day(8)] },
  { id: 'th2', name: 'Ibrahim Musa, MSc', credentials: 'Counselling psychologist', bio: 'Anxiety, relationships and grief. English and Hausa.', slots: [{ day: 1, start: '19:00' }, { day: 3, start: '19:00' }] },
];
const sessions: TherapySession[] = [{ id: 's1', client: DEMO_ID, therapist: 'th1', starts_at: ago(24 * 6), minutes: 50, status: 'booked' }];
const therapyMessages = [
  { id: 1, session_id: 's1', sender: 'th1', body: 'Good evening. How has the week been since we last spoke?', created_at: ago(24 * 6) },
  { id: 2, session_id: 's1', sender: DEMO_ID, body: 'Busy. Better at switching off after 8pm, though.', created_at: ago(24 * 6 - 0.1) },
];

const districts = ['Wuse II, Abuja', 'Wuse II, Abuja', 'Garki, Abuja', 'Maitama, Abuja', 'Victoria Island, Lagos', 'Ikeja, Lagos', 'GRA, Port Harcourt'];
const events: PageEvent[] = [];
let n = 1;
for (let d = 0; d < 30; d++) {
  const views = d < 7 ? [4, 6, 2, 9, 5, 3, 4][d] : 2 + (d % 4);
  for (let i = 0; i < views; i++) events.push({ id: n++, type: 'page_view', district: districts[(d + i) % districts.length], created_at: ago(d * 24 + i * 2 + 1) });
  if (d % 2 === 0) events.push({ id: n++, type: 'save_clicked', district: districts[d % districts.length], created_at: ago(d * 24 + 3) });
  if (d % 5 === 0) events.push({ id: n++, type: 'email_sent', district: districts[d % districts.length], created_at: ago(d * 24 + 4) });
  if (d % 9 === 0) events.push({ id: n++, type: 'meeting_booked', district: districts[d % districts.length], created_at: ago(d * 24 + 5) });
  if (d % 6 === 0) events.push({ id: n++, type: 'details_sent', district: districts[d % districts.length], created_at: ago(d * 24 + 6) });
}

const packs: Pack[] = [{
  id: 'p1', tier, size: tier === 'premium' ? 25 : 50, status: 'active', finish: tier === 'premium' ? 'colour' : 'black', layout: 'horizontal',
  printed: { name: profile.name, title: profile.title, org: profile.org, city: profile.city }, woo_order: '4821',
  created_at: ago(24 * 40), activated_at: ago(24 * 30), opened: tier === 'premium' ? 19 : 41,
}];

const notifications: Note[] = [
  { id: 1, kind: 'email', text: 'Amara Mensah emailed you from your page.', link: '/inbox', read_at: null, created_at: ago(2) },
  { id: 2, kind: 'booking', text: 'Kunle Ogunleye booked 30 minutes on Thursday at 10:00.', link: '/meetings', read_at: null, created_at: ago(22) },
  { id: 3, kind: 'visits', text: 'Your page was opened 9 times yesterday.', link: '/card/insights', read_at: ago(20), created_at: ago(24) },
  { id: 4, kind: 'details', text: 'Dayo Eze sent you their details after scanning your card.', link: '/network', read_at: ago(20), created_at: ago(26) },
  { id: 5, kind: 'private', text: 'You have a reminder.', link: '', read_at: ago(30), created_at: ago(32) },
];

const coins: Coin[] = [
  { id: 1, amount: tier === 'premium' ? 1000 : 100, reason: `Welcome to TSB ${tier === 'premium' ? 'Premium' : 'Pro'}`, created_at: ago(24 * 30) },
  ...Array.from({ length: 6 }, (_, i) => ({ id: 2 + i, amount: tier === 'premium' ? 20 : 10, reason: 'Daily streak', created_at: ago(24 * (i + 1)) })),
  { id: 9, amount: 5, reason: 'Community post', created_at: ago(30) },
];

const posts: Post[] = [
  { id: 'q1', room: 'Leadership', title: 'How do you tell a co-founder they’re the bottleneck?', body: 'We’ve been friends for twelve years. The company has outgrown how we make decisions and I don’t know how to start the conversation.', created_at: ago(3), author_name: 'Amber Heron 14', author_tier: 'premium', as_pseudonym: true, mine: false, reply_count: 2, saved: false },
  { id: 'q2', room: 'Hiring', title: 'First senior hire: pay above market or offer equity?', body: 'Series A in Lagos, 22 people. Need a CFO who has done a raise before.', created_at: ago(5), author_name: 'Ngozi Okafor', author_tier: 'pro', as_pseudonym: false, mine: false, reply_count: 1, saved: false },
  { id: 'q3', room: 'Work-life', title: 'Anyone actually kept a no-email Sunday?', body: 'Three weeks in. Revenue didn’t fall over. My head feels lighter.', created_at: ago(30), author_name: 'Quiet Falcon 82', author_tier: tier, as_pseudonym: true, mine: true, reply_count: 0, saved: false },
];
const replies: Reply[] = [
  { id: 'r1', post_id: 'q1', body: 'Start with what the company needs next year, not with them. It takes the sting out.', created_at: ago(2), author_name: 'Kestrel 31', author_tier: 'pro', mine: false },
  { id: 'r2', post_id: 'q1', body: 'Get an outside chair for one session. Worth every naira.', created_at: ago(1), author_name: 'Tobi Salami', author_tier: 'premium', mine: false },
  { id: 'r3', post_id: 'q2', body: 'Equity plus a fair salary. Senior people here want both.', created_at: ago(4), author_name: 'Calm Delta 57', author_tier: 'pro', mine: false },
];

export const demoStories: Story[] = [
  { id: 101, date: ago(4), link: '', title: 'Five follow-ups that win the second meeting', excerpt: 'The card gets you remembered. The follow-up gets you the work.', image: '', category: 'Briefing', corner: false, minutes: 3, html: '<p>Most deals are won in the 48 hours after you meet someone. Here are five follow-ups that work, and when to send each one.</p><h2>1. The same-day thank you</h2><p>One line, sent the same evening: where you met and one thing they said.</p><h2>2. The useful link</h2><p>Within a week, send something they can use.</p><h2>3. The meeting ask</h2><p>Give two times, not an open question. Your TSB page lets them book straight into your calendar.</p>' },
  { id: 102, date: ago(8), link: '', title: 'Abuja’s new co-working towers are filling faster than Lagos', excerpt: 'Occupancy in the capital passed 80% this quarter.', image: '', category: 'Property', corner: false, minutes: 3, html: '<p>Occupancy in Abuja’s newest co-working towers passed 80% this quarter, ahead of Lagos for the first time.</p>' },
  { id: 103, date: ago(12), link: '', title: 'What currency swings mean for importers this quarter', excerpt: 'Three things to plan for before January.', image: '', category: 'Markets', corner: false, minutes: 5, html: '<p>Three things to plan for before January: pricing, stock and supplier terms.</p>' },
  { id: 104, date: ago(50), link: '', title: 'The Corner: Bello Habeeb Adeshina', excerpt: 'Digital Solutions Partner at The Shina Bello, on gifts people remember.', image: '', category: 'The Corner', corner: true, minutes: 4, html: '<p>Every Sunday we profile one cardholder. This week: Bello Habeeb Adeshina, Digital Solutions Partner at The Shina Bello in Abuja.</p>' },
];

export const demoStore: Record<string, Record<string, unknown>[]> = {
  profiles: [profile], pages: [{ owner: DEMO_ID, content: page }], contacts, messages, bookings, tasks,
  notifications, coins, page_events: events, my_packs: packs, community_posts: posts, community_replies: replies,
  saved_posts: [], shares: [], reports: [], posts: [], replies: [],
  events: tsbEvents, rsvps, content, episodes, unlocks: [], content_likes: [], content_saves: [], moods, journal: [], envelopes, goals, bills,
  therapists, therapy_sessions: sessions, therapy_messages: therapyMessages, connections: [], push_subs: [],
} as unknown as Record<string, Record<string, unknown>[]>;
