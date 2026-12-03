// Load the request helper.
import { get } from './client';

// The allowed values the server knows (places, categories, colours, ...). No login needed.
export async function getOptions() {
  // Ask the server for the lists of allowed values.
  const { data } = await get('/meta/options', { auth: false });
  // Return them.
  return data;
}
