// The coin economy, as the app shows it. The live numbers come from the coin_rules table in Supabase
// (the one place to tune them); these defaults are the same starting values, used in demo mode and while the table loads.
import { useEffect, useState } from 'react';
import type { Tier } from './types';

export const COIN_DEFAULTS = {
  welcome_pro: 20, welcome_premium: 500,
  monthly_pro: 0, monthly_premium: 200,
  daily_pro: 1, daily_premium: 5,
  post_reward_pro: 1, post_reward_premium: 2, post_reward_cap: 2,
  episode_price_pro: 40, episode_price_premium: 25, free_episodes: 2,
  bundle_1_coins: 200, bundle_1_naira: 1000,
  bundle_2_coins: 1050, bundle_2_naira: 5000,
  bundle_3_coins: 2200, bundle_3_naira: 10000,
  bundle_4_coins: 4500, bundle_4_naira: 20000,
  phone_analytics_coins: 6750, phone_analytics_trial_days: 30, phone_analytics_days: 30,
};
export type CoinRules = typeof COIN_DEFAULTS;

let cache: CoinRules = COIN_DEFAULTS;
let loading: Promise<CoinRules> | null = null;

/** Loads the rules once per app session. */
export function loadCoinRules(): Promise<CoinRules> {
  loading ||= import('./data').then(({ db, DEMO }) => DEMO ? COIN_DEFAULTS
    : db.list<{ key: string; value: number }>('coin_rules').then((rows) => ({ ...COIN_DEFAULTS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) }))
  ).then((r) => (cache = r)).catch(() => cache);
  return loading;
}

/** The numbers for one tier, ready to show. */
export function rulesFor(r: CoinRules, tier: Tier) {
  const p = tier === 'premium';
  return {
    welcome: p ? r.welcome_premium : r.welcome_pro,
    monthly: p ? r.monthly_premium : r.monthly_pro,
    daily: p ? r.daily_premium : r.daily_pro,
    post: p ? r.post_reward_premium : r.post_reward_pro,
    postCap: r.post_reward_cap,
    episode: p ? r.episode_price_premium : r.episode_price_pro,
    freeEpisodes: r.free_episodes,
  };
}

export function useCoinRules(tier: Tier) {
  const [r, setR] = useState(cache);
  useEffect(() => { let on = true; loadCoinRules().then((x) => on && setR(x)); return () => { on = false; }; }, []);
  return { ...rulesFor(r, tier), all: r };
}
