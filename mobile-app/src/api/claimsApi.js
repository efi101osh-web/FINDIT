// Load the request helpers.
import { get, patch, post } from './client';

// Claims on found items (documentation/API_CONTRACT.md section 9, prototype build D-051). Each function
// returns what the screens use: one claim, or the list and its paging details.

// Make an id safe to put inside a web address.
const id = (value) => encodeURIComponent(String(value));

/** Send a claim: "this found item is mine", with the reason and the private proof. */
export async function createClaim({ foundItemId, explanation, privateEvidence }) {
  // Ask the server to save the claim.
  const { data } = await post('/claims', { foundItemId, explanation, privateEvidence });
  // Return the claim the server saved.
  return data.claim;
}

/** My claims, newest first. Query: status, page, limit. The proof is never in a list. */
export async function listMyClaims(query = {}) {
  // Ask the server for the logged-in person's own claims.
  const { data, meta } = await get('/claims/mine', { query });
  // Return the claims and the paging details.
  return { claims: data, meta };
}

// Fetch one of my claims in full, with my own explanation and proof.
export async function getMyClaim(claimId) {
  // Ask the server for it.
  const { data } = await get(`/claims/${id(claimId)}`);
  // Return the claim.
  return data.claim;
}

// Take back a claim that is still waiting.
export async function withdrawClaim(claimId) {
  // Ask the server to withdraw it.
  const { data } = await patch(`/claims/${id(claimId)}/withdraw`, {});
  // Return the updated claim.
  return data.claim;
}
