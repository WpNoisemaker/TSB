export type Tier = 'pro' | 'premium';

export type Profile = {
  id: string; name: string; title: string; org: string; city: string; phone: string; tier: Tier;
  email_handle: string | null; forward_to: string; mailbox: { address: string; host: string; port: number; user: string } | null;
  meet_link: string; zoom_link: string;
  hours: { days: number[]; start: string; end: string; lengths: number[]; platforms: string[] };
  brand: { bg?: string; fg?: string; accent?: string; font?: string } | null;
  pseudonym: string; notify: { visits: 'hourly' | 'daily' | 'off'; emails: boolean; meetings: boolean; briefing: boolean; quiet?: boolean };
  therapy_minutes: number; is_therapist: boolean; vault: { salt: string; iv: string; check: string } | null;
  last_claim: string | null; streak: number; created_at: string; phone_trial_at?: string | null;
};

export type PageContent = {
  bio: string; photo?: string; services: string[]; portfolio: { title: string; url: string }[]; achievements: string[];
  links: { whatsapp?: string; phone?: string; linkedin?: string; website?: string };
  show: Record<string, boolean>;
};

export type Pack = {
  id: string; tier: Tier; size: number; status: string; finish: string; layout: string;
  printed: { name?: string; title?: string; org?: string; city?: string }; woo_order: string | null;
  created_at: string; activated_at: string | null; opened: number;
};

export type Stage = 'new' | 'lead' | 'warm' | 'meeting' | 'client' | 'partner';
export type Contact = {
  id: string; owner: string; name: string; role: string; email: string; phone: string;
  how_met: { via?: 'handed' | 'scan' | 'exchange' | 'manual'; card_no?: number; place?: string; at?: string };
  stage: Stage; follow_up: string | null; follow_reason: string; notes: string;
  source: 'handed' | 'exchange' | 'page' | 'import' | 'manual'; created_at: string;
};

export type Message = {
  id: string; contact_id: string | null; direction: 'in' | 'out'; from_name: string; from_email: string; to_email: string;
  subject: string; body: string; source: 'page' | 'mail' | 'booking'; read_at: string | null; created_at: string;
};

export type Booking = { id: string; guest_name: string; guest_email: string; note: string; starts_at: string; minutes: number; platform: 'meet' | 'zoom'; meeting_url?: string };
export type Task = { id: string; title: string; due: string; at: string | null; done: boolean; remind_at: string | null; private: boolean; repeat: '' | 'daily' | 'weekdays' | 'weekly'; created_at: string };
export type Note = { id: number; kind: string; text: string; link: string; read_at: string | null; created_at: string };
export type Coin = { id: number; amount: number; reason: string; created_at: string };
export type PageEvent = { id: number; type: string; district: string; created_at: string };

export type Post = { id: string; room: string; title: string; body: string; created_at: string; author_name: string; author_tier: Tier; as_pseudonym: boolean; mine: boolean; reply_count: number; saved: boolean };
export type Reply = { id: string; post_id: string; body: string; created_at: string; author_name: string; author_tier: Tier; mine: boolean };

export type Story = { id: number; date: string; link: string; title: string; excerpt: string; image: string; category: string; corner: boolean; minutes: number; html?: string };

export type Catalog = {
  tiers: Record<Tier, { price: number; pack_size: number; reorder_price: number; delivery_days: [number, number] }>;
  upgrade: { credit: number; price: number };
  links: { whatsapp: string; app: string };
  phone?: { price: number; trial_days: number };
};

export type TsbEvent = { id: string; token: string; title: string; starts_at: string; place: string; details: string; created_at: string };
export type Rsvp = { id: string; event_id: string; name: string; email: string; answer: 'yes' | 'no' | 'maybe'; created_at: string };
export type Content = { id: number; kind: 'lesson' | 'story' | 'role' | 'ad'; title: string; summary: string; image_url: string; audio_url: string; link: string; partner: string; meta: { chapters?: { t: string; at: number }[]; org?: string; place?: string; type?: string; minutes?: number; why?: string }; created_at: string };
export type Episode = { id: number; story_id: number; n: number; title: string };
export type Mood = { day: string; score: number };
export type JournalEntry = { id: string; iv: string; body: string; created_at: string };
export type Envelope = { id: string; name: string; budget: number; spent: number };
export type Goal = { id: string; name: string; target: number; saved: number };
export type Bill = { id: string; name: string; amount: number; due_day: number; paid_month: string };
export type Therapist = { id: string; name: string; credentials: string; bio: string; slots: { day: number; start: string }[] };
export type TherapySession = { id: string; client: string; therapist: string; starts_at: string; minutes: number; status: 'booked' | 'cancelled' };
export type TherapyMessage = { id: number; session_id: string; sender: string; body: string; created_at: string };
export type Bundle = { id: string; coins: number; naira: number; popular?: boolean };

// Premium business line.
export type PhoneSettings = {
  greeting: string; greeting_audio: string; hours: { days: number[]; start: string; end: string }; closed_message: string;
  forward: string[]; ring: 'together' | 'order'; record: boolean; voicemail: boolean; queue: boolean; hold_music: string;
  menu: PhoneMenu;
};
/** "Press 1 for sales": played after the greeting during business hours. No key pressed → the normal route. */
export type PhoneMenu = { on: boolean; prompt: string; options: PhoneMenuOption[] };
export type PhoneMenuOption = { key: string; label: string; action: 'ring' | 'voicemail' | 'info'; forward: string[]; text: string };
export type PhoneLine = { id: string; number: string; settings: Partial<PhoneSettings>; assigned_at: string | null; paid_until: string | null; suspended: boolean; insights: PhoneInsights | null };
/** The business line's monthly price: naira from the catalog (Settings → TSB Card), charged in coins. */
export type PhonePlan = { naira: number; coins: number; days: number; trial_days: number };
export type PhoneInsights = { at: string; headline: string; topics: { topic: string; calls: number }[]; actions: string[] };
export type Call = {
  id: string; line_id: string | null; direction: 'in' | 'out'; caller: string; route: string;
  status: 'live' | 'answered' | 'missed' | 'voicemail' | 'closed'; outside_hours: boolean;
  started_at: string; ended_at: string | null; seconds: number; talk_seconds: number; wait_seconds: number; answered_by: string;
  recording_kind: '' | 'call' | 'voicemail'; recording_gone: boolean; transcript: string; transcript_status: '' | 'pending' | 'done' | 'failed' | 'off';
  read_at: string | null; created_at: string; menu_choice?: string;
};
