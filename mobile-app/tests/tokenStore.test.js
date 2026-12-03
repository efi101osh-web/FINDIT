// Load the pretend phone storage.
import * as SecureStore from 'expo-secure-store';
// Load the token helpers.
import { clearToken, readToken, saveToken } from '../src/api/tokenStore';

// Check that a saved token is read back and can be cleared.
test('a saved token is read back, and cleared', async () => {
  expect(await readToken()).toBeNull();
  await saveToken('abc.def.ghi');
  expect(await readToken()).toBe('abc.def.ghi');
  await clearToken();
  expect(await readToken()).toBeNull();
});

// Check that it is kept under one fixed name in secure storage and nowhere else.
test('it is kept under one fixed name, in the phone\'s secure storage and nowhere else', async () => {
  await saveToken('abc.def.ghi');
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('findit.token', 'abc.def.ghi');
  expect([...SecureStore.__box.keys()]).toEqual(['findit.token']);
});

// Check that the storage name is one the phone accepts.
test('the storage name is one the phone accepts (letters, digits, dots, dashes, underscores)', () => {
  expect('findit.token').toMatch(/^[\w.-]+$/);
});

// Check that if storage is unavailable nothing breaks.
test('if storage is unavailable nothing breaks: reading gives nothing, saving and clearing do not throw', async () => {
  SecureStore.getItemAsync.mockRejectedValueOnce(new Error('unavailable'));
  expect(await readToken()).toBeNull();
  SecureStore.setItemAsync.mockRejectedValueOnce(new Error('unavailable'));
  await expect(saveToken('x')).resolves.toBeUndefined();
  SecureStore.deleteItemAsync.mockRejectedValueOnce(new Error('unavailable'));
  await expect(clearToken()).resolves.toBeUndefined();
});
