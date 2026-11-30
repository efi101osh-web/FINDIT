import {
  validateName, validateEmail, validateNewPassword, validateExistingPassword, validateLogin, validateRegister,
  validatePhone, validateProfile, validateChangePassword, buildProfileChanges,
} from '../src/utils/validation';
import { describeWithBackend, fromBackend } from './helpers/backend';

describe('name', () => {
  test('2 to 80 characters after trimming', () => {
    expect(validateName('A')).toBe('Name must be at least 2 characters.');
    expect(validateName('  A  ')).toBe('Name must be at least 2 characters.');
    expect(validateName('')).toBe('Name must be at least 2 characters.');
    expect(validateName(undefined)).toBe('Name must be at least 2 characters.');
    expect(validateName('Al')).toBeNull();
    expect(validateName('x'.repeat(80))).toBeNull();
    expect(validateName('x'.repeat(81))).toBe('Name must be at most 80 characters.');
  });
});

describe('email', () => {
  test('accepts ordinary addresses, with stray spaces', () => {
    for (const ok of ['amina@example.com', '  amina@example.com  ', 'a.b+c@babcock.edu.ng', 'AMINA@EXAMPLE.COM']) expect([ok, validateEmail(ok)]).toEqual([ok, null]);
  });
  test('refuses what is clearly not an address', () => {
    for (const bad of ['', '   ', 'amina', 'amina@', '@example.com', 'amina@example', 'amina example@x.com', 'a@b.c']) {
      expect([bad, typeof validateEmail(bad)]).toEqual([bad, 'string']);
    }
    expect(validateEmail('')).toBe('Enter your email address.');
    expect(validateEmail('amina@')).toBe('Enter a valid email address.');
  });
  test('refuses an address over 254 characters', () => {
    expect(validateEmail(`${'a'.repeat(250)}@example.com`)).toBe('Enter a valid email address.');
  });
});

describe('new password (sign-up)', () => {
  test('needs 8 characters, a letter and a number', () => {
    expect(validateNewPassword('Sunrise2026')).toBeNull();
    expect(validateNewPassword('short1')).toBe('Password must be at least 8 characters.');
    expect(validateNewPassword('12345678')).toBe('Password must contain at least one letter.');
    expect(validateNewPassword('abcdefgh')).toBe('Password must contain at least one number.');
    expect(validateNewPassword('')).toBe('Password must be at least 8 characters.');
  });
  test('the limit is 72 BYTES, not characters (the server hashes only the first 72 bytes)', () => {
    expect(validateNewPassword(`a1${'x'.repeat(70)}`)).toBeNull(); // 72 bytes
    expect(validateNewPassword(`a1${'x'.repeat(71)}`)).toBe('Password is too long (72 bytes at most).');
    expect(validateNewPassword(`a1${'é'.repeat(36)}`)).toBe('Password is too long (72 bytes at most).'); // 2 + 36x2 = 74 bytes, only 38 characters
  });
});

describe('existing password (log in)', () => {
  test('has no strength rules, only "not empty" and a sane size', () => {
    expect(validateExistingPassword('x')).toBeNull();
    expect(validateExistingPassword('')).toBe('Enter your password.');
    expect(validateExistingPassword('x'.repeat(200))).toBeNull();
    expect(validateExistingPassword('x'.repeat(201))).toBe('Password is too long.');
  });
});

describe('whole forms', () => {
  test('a good login form has no errors, a bad one lists each field', () => {
    expect(validateLogin({ email: 'a@example.com', password: 'whatever' })).toEqual({});
    expect(validateLogin({ email: '', password: '' })).toEqual({ email: 'Enter your email address.', password: 'Enter your password.' });
  });
  test('a registration form is checked field by field', () => {
    expect(validateRegister({ fullName: 'Amina Yusuf', email: 'a@example.com', password: 'Sunrise2026' })).toEqual({});
    expect(validateRegister({ fullName: 'A', email: 'nope', password: 'abc' })).toEqual({
      fullName: 'Name must be at least 2 characters.',
      email: 'Enter a valid email address.',
      password: 'Password must be at least 8 characters.',
    });
  });
});

describeWithBackend('the app never blocks something the SERVER would accept (and agrees on the obvious refusals)', () => {
  let fields;
  beforeAll(() => {
    fields = fromBackend('src/validators/fields.js');
  });

  const emails = ['amina@example.com', ' Amina@Example.COM ', 'a.b+c@babcock.edu.ng', 'x@y.co', '', 'amina', 'amina@', '@example.com', 'a b@example.com', 'amina@example', `${'a'.repeat(250)}@example.com`];
  const passwords = ['Sunrise2026', 'short1', '12345678', 'abcdefgh', '', `a1${'x'.repeat(70)}`, `a1${'x'.repeat(71)}`, `a1${'é'.repeat(36)}`, 'Pass word 1', 'ÄÖÜß1234a'];
  const names = ['A', 'Al', '  Amina Yusuf  ', 'x'.repeat(80), 'x'.repeat(81), '', 'Bad\u0000Name'];

  test('emails', () => {
    for (const value of emails) {
      const server = fields.email.safeParse(value).success;
      const app = validateEmail(value) === null;
      if (server) expect([value, 'app accepts', app]).toEqual([value, 'app accepts', true]); // never stricter than the server
    }
    for (const bad of ['', 'amina', 'amina@', '@example.com', 'amina@example']) {
      expect([bad, fields.email.safeParse(bad).success, validateEmail(bad) === null]).toEqual([bad, false, false]);
    }
  });

  test('new passwords: the app and the server give the same yes or no', () => {
    for (const value of passwords) {
      expect([value, validateNewPassword(value) === null]).toEqual([value, fields.newPassword.safeParse(value).success]);
    }
  });

  test('names', () => {
    for (const value of names) {
      const server = fields.fullName.safeParse(value).success;
      if (server) expect([value, validateName(value)]).toEqual([value, null]);
    }
    for (const bad of ['A', 'x'.repeat(81), '']) expect([bad, validateName(bad) === null]).toEqual([bad, false]);
  });
});

describe('the profile', () => {
  test('a phone number is optional, but must look like one', () => {
    expect(validatePhone('')).toBeNull();
    expect(validatePhone('   ')).toBeNull();
    expect(validatePhone('+234 801 234 5678')).toBeNull();
    expect(validatePhone('(0801) 234-5678')).toBeNull();
    for (const bad of ['abc', '12345', '1'.repeat(21), '0801 234 5678 ext 5']) expect([bad, validatePhone(bad)]).toEqual([bad, 'Enter a phone number of 7 to 20 digits (you may use + - ( ) and spaces).']);
  });
  test('the profile form checks the name and the phone number', () => {
    expect(validateProfile({ fullName: 'Amina Yusuf', phoneNumber: '' })).toEqual({});
    expect(validateProfile({ fullName: 'A', phoneNumber: 'abc' })).toEqual({ fullName: 'Name must be at least 2 characters.', phoneNumber: 'Enter a phone number of 7 to 20 digits (you may use + - ( ) and spaces).' });
  });
  test('changing the password: every mistake has its own message', () => {
    expect(validateChangePassword({ currentPassword: 'Sunrise2026', newPassword: 'Moonrise2027', confirm: 'Moonrise2027' })).toEqual({});
    expect(validateChangePassword({ currentPassword: '', newPassword: 'x', confirm: 'y' })).toEqual({ currentPassword: 'Enter your password.', newPassword: 'Password must be at least 8 characters.', confirm: 'The two new passwords do not match.' });
    expect(validateChangePassword({ currentPassword: 'Sunrise2026', newPassword: 'Sunrise2026', confirm: 'Sunrise2026' })).toEqual({ newPassword: 'The new password must be different from the current one.' });
  });
  test('only what changed is sent, and an emptied phone number becomes null', () => {
    const user = { fullName: 'Amina Yusuf', phoneNumber: '+234 801 234 5678', contactPreference: 'IN_APP' };
    expect(buildProfileChanges(user, { fullName: 'Amina Yusuf', phoneNumber: '+234 801 234 5678', contactPreference: 'IN_APP' })).toEqual({});
    expect(buildProfileChanges(user, { fullName: '  Amina Y ', phoneNumber: '+234 801 234 5678', contactPreference: 'IN_APP' })).toEqual({ fullName: 'Amina Y' });
    expect(buildProfileChanges(user, { fullName: 'Amina Yusuf', phoneNumber: '', contactPreference: 'EMAIL' })).toEqual({ phoneNumber: null, contactPreference: 'EMAIL' });
    expect(buildProfileChanges({ fullName: 'A B', phoneNumber: null, contactPreference: 'IN_APP' }, { fullName: 'A B', phoneNumber: '0801 234 5678', contactPreference: 'IN_APP' })).toEqual({ phoneNumber: '0801 234 5678' });
  });
});

describeWithBackend('the profile and password rules agree with the SERVER', () => {
  let schemas;
  beforeAll(() => {
    schemas = fromBackend('src/validators/userValidators.js');
  });
  test('names and phone numbers: the form never blocks what the server accepts, and agrees on obvious mistakes', () => {
    const cases = [
      { fullName: 'Amina Yusuf', phoneNumber: '+234 801 234 5678' }, { fullName: 'Al', phoneNumber: '' }, { fullName: 'A', phoneNumber: '' },
      { fullName: 'x'.repeat(80), phoneNumber: '12345678' }, { fullName: 'x'.repeat(81), phoneNumber: '' }, { fullName: 'Amina', phoneNumber: 'abc' },
      { fullName: 'Amina', phoneNumber: '123456' }, { fullName: 'Amina', phoneNumber: '1'.repeat(21) }, { fullName: 'Amina', phoneNumber: '(0801) 234-5678' },
    ];
    for (const form of cases) {
      const body = { fullName: form.fullName, ...(form.phoneNumber.trim() ? { phoneNumber: form.phoneNumber } : {}) };
      const server = schemas.updateProfileSchema.safeParse(body).success;
      const app = Object.keys(validateProfile(form)).length === 0;
      expect([JSON.stringify(form), app]).toEqual([JSON.stringify(form), server]);
    }
  });
  test('changing the password: the form and the server give the same yes or no', () => {
    const cases = [
      ['Sunrise2026', 'Moonrise2027'], ['Sunrise2026', 'Sunrise2026'], ['Sunrise2026', 'short1'], ['Sunrise2026', '12345678'],
      ['Sunrise2026', 'abcdefgh'], ['', 'Moonrise2027'], ['Sunrise2026', `a1${'x'.repeat(71)}`], ['Sunrise2026', `a1${'x'.repeat(70)}`],
    ];
    for (const [currentPassword, newPassword] of cases) {
      const server = schemas.changePasswordSchema.safeParse({ currentPassword, newPassword }).success;
      const app = Object.keys(validateChangePassword({ currentPassword, newPassword, confirm: newPassword })).length === 0;
      expect([currentPassword, newPassword, app]).toEqual([currentPassword, newPassword, server]);
    }
  });
});
