import { get } from './client';

// The allowed values the server knows (places, categories, colours, ...). No login needed.
export async function getOptions() {
  const { data } = await get('/meta/options', { auth: false });
  return data;
}
