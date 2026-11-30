import * as SecureStore from 'expo-secure-store';
import { clearToken, readToken, saveToken } from '../src/api/tokenStore';

test('a saved token is read back, and cleared', async () => {
  expect(await readToken()).toBeNull();
  await saveToken('abc.def.ghi');
  expect(await readToken()).toBe('abc.def.ghi');
  await clearToken();
  expect(await readToken()).toBeNull();
});

test('it is kept under one fixed name, in the phone\'s secure storage and nowhere else', async () => {
  await saveToken('abc.def.ghi');
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith('findit.token', 'abc.def.ghi');
  expect([...SecureStore.__box.keys()]).toEqual(['findit.token']);
});

test('the storage name is one the phone accepts (letters, digits, dots, dashes, underscores)', () => {
  expect('findit.token').toMatch(/^[\w.-]+$/);
});

test('if storage is unavailable nothing breaks: reading gives nothing, saving and clearing do not throw', async () => {
  SecureStore.getItemAsync.mockRejectedValueOnce(new Error('unavailable'));
  expect(await readToken()).toBeNull();
  SecureStore.setItemAsync.mockRejectedValueOnce(new Error('unavailable'));
  await expect(saveToken('x')).resolves.toBeUndefined();
  SecureStore.deleteItemAsync.mockRejectedValueOnce(new Error('unavailable'));
  await expect(clearToken()).resolves.toBeUndefined();
});
