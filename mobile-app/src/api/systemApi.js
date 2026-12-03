// Load the request helper.
import { get } from './client';

/** Asks the server if it is alive (and whether its database is connected). */
export async function checkConnection() {
  // Ask the server whether it is alive.
  const { data } = await get('/health', { auth: false });
  // Return the server's answer.
  return data; // { status, database, uptimeSeconds, time }
}
