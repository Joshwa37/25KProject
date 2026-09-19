// Unit tests for the shared field validators in src/lib/validation.ts.
//
// These cover the cases the browser's native validation does NOT catch, which is
// the whole reason the module exists: an email with no TLD passes type="email",
// there is no native rule for a URL scheme, a numeric range with a business
// meaning, at-least-one-selected, or an 18+ date of birth.
//
// Run: npx tsx scripts/test_validation.mjs

import { validateFields, required, email, url, phone, integerBetween, numberBetween, moneyPrecision, dateOfBirth, requiredList, minLength } from '../src/lib/validation.ts';
let pass=0, fail=0;
const t=(n,ok,extra='')=>{ok?pass++:fail++; console.log((ok?'[PASS] ':'[FAIL] ')+n+(ok?'':' -> '+extra));};

// email
t('email rejects no-TLD', email()('name@gmail') !== null);
t('email rejects space',  email()('a b@x.com') !== null);
t('email accepts normal', email()('stanley@auteur.film') === null, email()('stanley@auteur.film'));
t('email accepts subdomain+plus', email()('a+b@mail.co.uk') === null, email()('a+b@mail.co.uk'));

// url
t('url rejects bare domain', url('L')('example.com') !== null);
t('url rejects javascript:', url('L')('javascript:alert(1)') !== null);
t('url rejects no-dot host', url('L')('https://localhost') !== null);
t('url accepts https',       url('L')('https://imdb.com/name/nm1') === null, url('L')('https://imdb.com/name/nm1'));

// phone
t('phone rejects letters', phone()('98abc') !== null);
t('phone rejects short',   phone()('123') !== null);
t('phone rejects 16 digits', phone()('1234567890123456') !== null);
t('phone accepts 10 digits', phone()('9876543210') === null, phone()('9876543210'));

// numbers
t('integer rejects decimal', integerBetween('D',1,365)('30.5') !== null);
t('integer rejects 0',       integerBetween('D',1,365)('0') !== null);
t('integer rejects 400',     integerBetween('D',1,365)('400') !== null);
t('integer accepts 30',      integerBetween('D',1,365)('30') === null);
t('money rejects 3 decimals', moneyPrecision('G')('10.123') !== null);
t('money accepts 2 decimals', moneyPrecision('G')('10.12') === null);
t('goal rejects 0',           numberBetween('G',1,1e7)('0') !== null);
t('goal rejects text',        numberBetween('G',1,1e7)('abc') !== null);

// dob
t('dob rejects future', dateOfBirth()('2099-01-01') !== null);
t('dob rejects under-18', dateOfBirth()(new Date(Date.now()-10*365*864e5).toISOString().slice(0,10)) !== null);
t('dob accepts adult', dateOfBirth()('1990-05-05') === null, dateOfBirth()('1990-05-05'));

// lists + runner
t('requiredList rejects empty', requiredList('genre')([]) !== null);
t('requiredList accepts one',   requiredList('genre')(['Drama']) === null);
const errs = validateFields({ a:[required('A')], b:[required('B'), minLength('B',5)] }, { a:'', b:'xy' });
t('runner reports both fields', Object.keys(errs).length === 2, JSON.stringify(errs));
t('runner reports first rule only', errs.b.includes('at least 5'), errs.b);
const clean = validateFields({ a:[required('A')] }, { a:'ok' });
t('runner empty when valid', Object.keys(clean).length === 0);

console.log('\n'+pass+' passed, '+fail+' failed');
process.exit(fail?1:0);
