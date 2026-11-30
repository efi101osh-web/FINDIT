import { get } from './client';

/** Asks the server if it is alive (and whether its database is connected). */
export async function checkConnection() {
  const { data } = await get('/health', { auth: false });
  return data; // { status, database, uptimeSeconds, time }
}
