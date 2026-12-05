// Load React Native's alert tool.
import { Alert } from 'react-native';
// Load the testing tools.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
// Load the claim form screen.
import ClaimScreen from '../src/screens/ClaimScreen';
// Load the my-claims screen.
import MyClaimsScreen from '../src/screens/MyClaimsScreen';
// Load the claim functions (to make claims directly and to replace one with a failure).
import * as claimsApi from '../src/api/claimsApi';
// Load the error type.
import { ApiError } from '../src/api/ApiError';
// Load the fake navigation helpers.
import { fire, makeNavigation } from './helpers/navigation';

// The text the tests type into the two boxes.
const WHY = 'I lost these keys on Tuesday near the bench.';
// The private proof the tests type in.
const PROOF = 'The red tag says F-12 on the back.';
// A valid claim on the found keys (report s2).
const claim = { foundItemId: 's2', explanation: WHY, privateEvidence: PROOF };

// Show the claim form for the found keys.
async function showForm() {
  // Make a fake navigation object.
  const navigation = makeNavigation();
  await render(<ClaimScreen navigation={navigation} route={{ params: { foundItemId: 's2', title: 'Set of keys on a red lanyard' } }} />);
  return navigation;
}
// Show the my-claims screen.
async function showList() {
  // Make a fake navigation object.
  const navigation = makeNavigation();
  await render(<MyClaimsScreen navigation={navigation} />);
  return navigation;
}
// Type into the two boxes.
async function fill(why, proof) {
  await fireEvent.changeText(screen.getByLabelText('Why is this yours?'), why);
  await fireEvent.changeText(screen.getByLabelText('Private proof'), proof);
}
// The claims that were really sent to the pretend server.
const sentClaims = () => fakeServer.requests.filter((request) => request.method === 'POST' && request.path === '/claims');

// Put every replaced function back after each test.
afterEach(() => jest.restoreAllMocks());

// Tests for the claim form.
describe('the claim form', () => {
  // Check what is on the screen before anything is typed.
  test('names the item, says who can read the answers, and has two empty boxes', async () => {
    await showForm();
    expect(screen.getByRole('header', { name: 'Set of keys on a red lanyard' })).toBeOnTheScreen();
    expect(screen.getByText('Only administrators can read your answers')).toBeOnTheScreen();
    expect(screen.getByLabelText('Why is this yours?').props.value).toBe('');
    expect(screen.getByLabelText('Private proof').props.value).toBe('');
    expect(screen.getByRole('button', { name: 'Send claim' })).toBeOnTheScreen();
  });

  // Check that empty boxes are refused on the phone and nothing is sent.
  test('empty boxes show an error under each box and send nothing', async () => {
    await showForm();
    await fireEvent.press(screen.getByRole('button', { name: 'Send claim' }));
    expect(screen.getByText('Enter explanation.')).toBeOnTheScreen();
    expect(screen.getByText('Enter private evidence.')).toBeOnTheScreen();
    expect(sentClaims()).toHaveLength(0);
  });

  // Check that typing in a box clears that box's error.
  test('typing in a box clears that box\'s error', async () => {
    await showForm();
    await fireEvent.press(screen.getByRole('button', { name: 'Send claim' }));
    await fireEvent.changeText(screen.getByLabelText('Why is this yours?'), WHY);
    expect(screen.queryByText('Enter explanation.')).toBeNull();
    expect(screen.getByText('Enter private evidence.')).toBeOnTheScreen();
  });

  // Check that a good form is sent exactly, and the "claim sent" view appears.
  test('a good form is sent with exactly the three fields, then "Claim sent" appears', async () => {
    await showForm();
    await fill(`  ${WHY}  `, PROOF);
    await fireEvent.press(screen.getByRole('button', { name: 'Send claim' }));
    await waitFor(() => expect(screen.getByText('Claim sent')).toBeOnTheScreen());
    expect(sentClaims()).toHaveLength(1);
    expect(sentClaims()[0].body).toEqual({ foundItemId: 's2', explanation: WHY, privateEvidence: PROOF });
    expect(screen.queryByLabelText('Why is this yours?')).toBeNull();
  });

  // Check that the claim-sent view leads to My claims.
  test('"See my claims" replaces the form with the claims list', async () => {
    const navigation = await showForm();
    await fill(WHY, PROOF);
    await fireEvent.press(screen.getByRole('button', { name: 'Send claim' }));
    await waitFor(() => expect(screen.getByText('Claim sent')).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: 'See my claims' }));
    expect(navigation.replace).toHaveBeenCalledWith('MyClaims');
  });

  // Check that the server's refusal is shown and the typing is kept.
  test('a second claim on the same item shows the server\'s message and keeps what was typed', async () => {
    // A first claim already exists.
    await claimsApi.createClaim(claim);
    await showForm();
    await fill(WHY, PROOF);
    await fireEvent.press(screen.getByRole('button', { name: 'Send claim' }));
    await waitFor(() => expect(screen.getByText('You already have a claim on this item.')).toBeOnTheScreen());
    expect(screen.queryByText('Claim sent')).toBeNull();
    expect(screen.getByLabelText('Why is this yours?').props.value).toBe(WHY);
    expect(screen.getByRole('button', { name: 'Send claim' })).not.toBeDisabled();
  });

  // Check that the server's field messages appear under the right boxes.
  test('field messages from the server appear under the right boxes', async () => {
    // Pretend that the server finds a problem the phone did not.
    jest.spyOn(claimsApi, 'createClaim').mockRejectedValue(new ApiError('Some fields are invalid.', { status: 400, code: 'VALIDATION_ERROR', details: [{ field: 'privateEvidence', message: 'Private evidence contains characters that are not allowed.' }] }));
    await showForm();
    await fill(WHY, PROOF);
    await fireEvent.press(screen.getByRole('button', { name: 'Send claim' }));
    await waitFor(() => expect(screen.getByText('Private evidence contains characters that are not allowed.')).toBeOnTheScreen());
    expect(screen.getByText('Some fields are invalid.')).toBeOnTheScreen();
  });

  // Check that a lost connection gives a message and keeps the form.
  test('no connection: a message, and the form stays so the person can try again', async () => {
    fakeServer.behaviour.offline = true;
    await showForm();
    await fill(WHY, PROOF);
    await fireEvent.press(screen.getByRole('button', { name: 'Send claim' }));
    await waitFor(() => expect(screen.getByRole('alert')).toBeOnTheScreen());
    expect(screen.getByLabelText('Why is this yours?').props.value).toBe(WHY);
  });
});

// Tests for the my-claims screen.
describe('my claims', () => {
  // Check the empty state.
  test('with no claims it explains how to make one and offers a way to the Search tab', async () => {
    const navigation = await showList();
    await waitFor(() => expect(screen.getByText('No claims yet')).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: 'Search found items' }));
    expect(navigation.navigate).toHaveBeenCalledWith('Tabs', { screen: 'Search' });
  });

  // Check that a waiting claim shows its item and status but never the proof.
  test('a waiting claim shows the item and "Waiting for review", and never the proof', async () => {
    await claimsApi.createClaim(claim);
    await showList();
    await waitFor(() => expect(screen.getByText('Set of keys on a red lanyard')).toBeOnTheScreen());
    expect(screen.getByText('Waiting for review')).toBeOnTheScreen();
    expect(screen.getByText('An administrator has not decided yet.')).toBeOnTheScreen();
    expect(screen.queryByText(/F-12/)).toBeNull();
    expect(screen.queryByText(WHY)).toBeNull();
  });

  // Check that an approval and its note are shown, and withdrawing is gone.
  test('an approved claim shows the pickup note and no Withdraw button', async () => {
    const saved = await claimsApi.createClaim(claim);
    fakeServer.decideClaim(saved.id, 'APPROVE', 'Collect it from the security office before 4 pm.');
    await showList();
    await waitFor(() => expect(screen.getByText('Approved')).toBeOnTheScreen());
    expect(screen.getByText('Collect it from the security office before 4 pm.')).toBeOnTheScreen();
    expect(screen.getByText('Note from the administrator')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Withdraw claim' })).toBeNull();
  });

  // Check that a rejection and its reason are shown.
  test('a rejected claim shows "Not approved" and the reason', async () => {
    const saved = await claimsApi.createClaim(claim);
    fakeServer.decideClaim(saved.id, 'REJECT', 'The tag number does not match.');
    await showList();
    await waitFor(() => expect(screen.getByText('Not approved')).toBeOnTheScreen());
    expect(screen.getByText('The tag number does not match.')).toBeOnTheScreen();
  });

  // Check that tapping a claim opens the found report.
  test('tapping a claim opens the found report', async () => {
    await claimsApi.createClaim(claim);
    const navigation = await showList();
    await waitFor(() => expect(screen.getByText('Set of keys on a red lanyard')).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: /Claim on Set of keys on a red lanyard/ }));
    expect(navigation.navigate).toHaveBeenCalledWith('ItemDetails', { id: 's2' });
  });

  // Check that withdrawing asks first, and "Keep my claim" does nothing.
  test('withdrawing asks first; "Keep my claim" does nothing', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await claimsApi.createClaim(claim);
    await showList();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Withdraw claim' })).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: 'Withdraw claim' }));
    expect(alert).toHaveBeenCalledTimes(1);
    const [title, , buttons] = alert.mock.calls[0];
    expect(title).toBe('Withdraw this claim?');
    expect(buttons.map((button) => button.text)).toEqual(['Keep my claim', 'Withdraw claim']);
    expect(buttons[0].style).toBe('cancel');
    expect(buttons[1].style).toBe('destructive');
    expect(fakeServer.requests.filter((request) => request.method === 'PATCH')).toHaveLength(0);
    expect(screen.getByText('Waiting for review')).toBeOnTheScreen();
  });

  // Check that confirming withdraws it.
  test('confirming withdraws the claim, and the status changes', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await claimsApi.createClaim(claim);
    await showList();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Withdraw claim' })).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: 'Withdraw claim' }));
    await act(async () => alert.mock.calls[0][2][1].onPress());
    await waitFor(() => expect(screen.getByText('Withdrawn')).toBeOnTheScreen());
    expect(screen.getByText('You withdrew this claim.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Withdraw claim' })).toBeNull();
  });

  // Check that a failed withdrawal shows why and keeps the claim.
  test('if withdrawing fails, the reason is shown and the claim stays', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await claimsApi.createClaim(claim);
    jest.spyOn(claimsApi, 'withdrawClaim').mockRejectedValue(new ApiError('This claim can no longer be withdrawn.', { status: 409, code: 'CONFLICT' }));
    await showList();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Withdraw claim' })).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: 'Withdraw claim' }));
    await act(async () => alert.mock.calls[0][2][1].onPress());
    await waitFor(() => expect(screen.getByText('This claim can no longer be withdrawn.')).toBeOnTheScreen());
    expect(screen.getByRole('button', { name: 'Withdraw claim' })).not.toBeDisabled();
  });

  // Check that coming back to the screen shows a decision made meanwhile.
  test('coming back to the screen shows a decision made in the meantime', async () => {
    const saved = await claimsApi.createClaim(claim);
    const navigation = await showList();
    await waitFor(() => expect(screen.getByText('Waiting for review')).toBeOnTheScreen());
    fakeServer.decideClaim(saved.id, 'APPROVE', 'Come to the office.');
    await act(async () => fire(navigation, 'focus'));
    await waitFor(() => expect(screen.getByText('Approved')).toBeOnTheScreen());
  });

  // Check the error view and Try again.
  test('a network failure shows the message and Try again works', async () => {
    fakeServer.behaviour.offline = true;
    await showList();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen());
    fakeServer.behaviour.offline = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByText('No claims yet')).toBeOnTheScreen());
  });
});
