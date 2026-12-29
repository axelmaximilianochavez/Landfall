import assert from 'node:assert/strict';
import { test } from 'node:test';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { formatDuration, formatRelativeTime, formatTripDates } from '../src/lib/date';
import { setFriendAlerts } from '../src/lib/friend-alerts';
import { getT, plural, setLanguage, translatorFor } from '../src/lib/i18n';
import { en } from '../src/lib/i18n/en';
import { es } from '../src/lib/i18n/es';
import { ja } from '../src/lib/i18n/ja';
import { COUNTRIES } from '../src/lib/countries';
import { CURRENCIES, currencyName } from '../src/lib/currencies';
import { countriesByName, countryName } from '../src/lib/phone';
import { planReminders } from '../src/lib/reminders';
import { formatDayLabel } from '../src/lib/timeline';

const [EN, JA, ES] = [translatorFor('en'), translatorFor('ja'), translatorFor('es')];
const valuesIn = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

test('every text keeps its values in every language', () => {
  for (const [name, words] of Object.entries({ en, es, ja })) {
    for (const [key, text] of Object.entries(words)) {
      assert.ok(text.trim(), `${name}: "${key}" is empty`);
      // A key with a note, like 'From (date)', has no values.
      assert.deepEqual(valuesIn(text), valuesIn(key), `${name}: "${key}"`);
    }
  }
});

test('a value is put in as it is, also with a $ or braces', () => {
  assert.equal(EN('Ask {name} for {amount}', { name: '{amount}', amount: '$1' }), 'Ask {amount} for $1');
  assert.equal(ES('Ask {name} for {amount}', { name: 'Ana', amount: '¥500' }), 'Pedir ¥500 a Ana');
});

test('one or many', () => {
  assert.equal(plural(EN, 1, '1 stop', '{n} stops'), '1 stop');
  assert.equal(plural(ES, 3, '1 stop', '{n} stops'), '3 paradas');
  assert.equal(plural(JA, 3, '1 stop', '{n} stops'), '3か所');
});

test('dates read the way each language writes them', () => {
  const trip = ['2027-03-03', '2027-03-14'] as const;
  assert.equal(formatTripDates(EN, ...trip), 'Mar 3 – Mar 14, 2027');
  assert.equal(formatTripDates(ES, ...trip), '3 mar – 14 mar 2027');
  assert.equal(formatTripDates(JA, ...trip), '2027年3月3日 – 3月14日');
  assert.equal(formatTripDates(JA, '2027-12-30', '2028-01-02'), '2027年12月30日 – 2028年1月2日');
  assert.equal(formatTripDates(EN, '2027-12-30', '2028-01-02'), 'Dec 30, 2027 – Jan 2, 2028');

  assert.equal(formatDayLabel(EN, '2027-03-03'), 'WED 3 MAR');
  assert.equal(formatDayLabel(ES, '2027-03-03'), 'MIÉ 3 MAR');
  assert.equal(formatDayLabel(JA, '2027-03-03'), '3月3日(水)');

  const [from, to] = [new Date(2027, 2, 3, 8, 0), new Date(2027, 2, 3, 10, 30)];
  assert.equal(formatDuration(EN, from, to), '2H 30M');
  assert.equal(formatDuration(JA, from, to), '2時間30分');
  assert.equal(formatRelativeTime(ES, from, to), 'hace 2 horas');
});

test('currencies and countries have a name in every language', () => {
  assert.equal(currencyName(JA, 'JPY'), '日本円');
  assert.equal(countryName(ES, 'JP'), 'Japón');
  for (const t of [JA, ES]) {
    for (const { code } of CURRENCIES) assert.notEqual(currencyName(t, code), code);
    for (const { code } of COUNTRIES) assert.notEqual(countryName(t, code), code);
  }
});

test('the country lists are saved in A to Z order, so the phone never sorts them', () => {
  for (const t of [EN, JA, ES]) {
    const codes = countriesByName(t);
    assert.deepEqual([...codes].sort(), COUNTRIES.map((c) => c.code).sort());
    const names = codes.map((code) => countryName(t, code));
    assert.deepEqual(names, [...names].sort(new Intl.Collator(t.language).compare));
  }
});

test('reminders are in the picked language', () => {
  const item = { id: 'i', tripId: 't', kind: 'activity', title: 'Senso-ji', details: null, isAllDay: false } as const;
  const startAt = new Date(2027, 2, 3, 13, 0);
  const plan = (t: typeof EN) => planReminders(t, [{ ...item, startAt }], new Date(2027, 2, 1))[0];
  assert.equal(plan(EN).title, '📍 Senso-ji in 1 hour');
  assert.equal(plan(ES).title, '📍 Senso-ji en 1 hora');
  assert.equal(plan(JA).body, '13:00に着く予定です。そろそろ出発しましょう。');
});

test('a new language is saved, and the server is told', async () => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://server.test';
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test-key';
  let told: unknown;
  globalThis.fetch = async (_url, init) => {
    told = JSON.parse(String(init?.body));
    return new Response(null, { status: 204 });
  };
  setLanguage('ja');
  assert.equal(getT()('Settle up'), '精算');
  assert.equal(await AsyncStorage.getItem('landfall.language.v1'), 'ja');
  await setFriendAlerts(true);
  assert.deepEqual(told, {
    phone_token: 'ExponentPushToken[me]',
    phone_language: 'ja',
    phone_channel: 'friends-landing',
  });
});
