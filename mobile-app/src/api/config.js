import Constants from 'expo-constants';

// WHERE THE SERVER IS. The app talks to the FINDIT backend over the network.
//
// 1. If EXPO_PUBLIC_API_URL is set (in mobile-app/.env.local), that exact address is used.
//    It is public by design: it ends up inside the app, so it must never hold a secret.
// 2. Otherwise the app takes the address of the computer that is serving it to Expo Go
//    (your laptop) and uses port 4000, where the backend listens. That works when the backend and
//    Expo run on the same laptop and the phone can reach the laptop.
// 3. As a last resort: http://localhost:4000 (only useful in tests and on an emulator).

export const SERVER_PORT = 4000;

const withoutTrailingSlash = (address) => address.replace(/\/+$/, '');

// `process.env.EXPO_PUBLIC_API_URL` must be written exactly like this for Expo to fill it in.
export function getApiUrl({ fixed = process.env.EXPO_PUBLIC_API_URL, constants = Constants } = {}) {
  if (fixed && String(fixed).trim()) return withoutTrailingSlash(String(fixed).trim());
  const hostUri = (constants && ((constants.expoConfig && constants.expoConfig.hostUri) || (constants.expoGoConfig && constants.expoGoConfig.debuggerHost))) || '';
  const host = String(hostUri).split(':')[0];
  return `http://${host || 'localhost'}:${SERVER_PORT}/api/v1`;
}

/** True when Expo is serving through a tunnel: its address then cannot reach the backend's port. */
export function isTunnelHost(constants = Constants) {
  const hostUri = (constants && constants.expoConfig && constants.expoConfig.hostUri) || '';
  return /\.exp\.direct|ngrok/i.test(String(hostUri));
}
