// Load React Native's alert tool.
import { Alert } from 'react-native';
// Load the testing tools.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
// Load the details screen.
import ItemDetailsScreen from '../src/screens/ItemDetailsScreen';
// Load the report functions.
import * as itemsApi from '../src/api/itemsApi';
// Load the error type.
import { ApiError } from '../src/api/ApiError';
// Load the fake navigation helpers.
import { fire, makeNavigation } from './helpers/navigation';

// Show the details screen for a report id.
const show = async (id) => {
  // Make a fake navigation object.
  const navigation = makeNavigation();
  await render(<ItemDetailsScreen navigation={navigation} route={{ params: { id } }} />);
  return navigation;
};
// Wait until the report's title shows as a heading.
const ready = (title) => waitFor(() => expect(screen.getByRole('header', { name: title })).toBeOnTheScreen());

// Put every replaced function back after each test.
afterEach(() => jest.restoreAllMocks());

// Check that a loading message shows first, then the report.
test('shows a loading message first, then the report', async () => {
  // Will hold the function that lets the pretend answer through.
  let finish;
  // Remember the real function.
  const real = itemsApi.getItem;
  jest.spyOn(itemsApi, 'getItem').mockImplementationOnce(() => new Promise((resolve) => { finish = () => resolve(real('s2')); }));
  await show('s2');
  expect(screen.getByText('Loading the report…')).toBeOnTheScreen();
  await act(async () => finish());
  await ready('Set of keys on a red lanyard');
  expect(screen.queryByText('Loading the report…')).toBeNull();
});

// Tests for someone else's found report (the public view).
describe('someone else\'s found report (the public view)', () => {
  // The fake navigation, kept so that the tests can see where a tap goes.
  let navigation;
  // Open the report before each test.
  beforeEach(async () => {
    navigation = await show('s2');
    await ready('Set of keys on a red lanyard');
  });

  // Check that it shows the public facts in plain words.
  test('shows the public facts in plain words', () => {
    expect(screen.getByLabelText('Category: Keys')).toBeOnTheScreen();
    expect(screen.getByLabelText('Colour: Red')).toBeOnTheScreen();
    expect(screen.getByLabelText(/Where it was found: Winslow \(Halls of residence \(male\)\)/)).toBeOnTheScreen();
    expect(screen.getByLabelText(/When it was found: .*Morning/)).toBeOnTheScreen();
    expect(screen.getByText('Three keys on a red lanyard, found on a bench outside.')).toBeOnTheScreen();
    expect(screen.getByText('This item was handed to an authorised office.')).toBeOnTheScreen();
    expect(screen.getByText('Found')).toBeOnTheScreen();
    expect(screen.getByText('Open')).toBeOnTheScreen();
  });

  // Check that it shows nothing private and no edit or close buttons.
  test('shows NOTHING private, and no edit or close buttons', () => {
    expect(screen.queryByText(/Only you and administrators can see this/)).toBeNull();
    expect(screen.queryByText('Private details')).toBeNull();
    expect(screen.queryByText('Where it is kept')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit report' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Close report' })).toBeNull();
    expect(screen.queryByText('Your report')).toBeNull();
  });

  // Check that a found item that is waiting offers a This is mine button, and that it opens the claim form.
  test('offers a "This is mine" button that opens the claim form for this report', () => {
    // The explanation is there.
    expect(screen.getByText(/Is this yours\? Tell us why and give a private proof/)).toBeOnTheScreen();
    // The old "later update" wording is gone.
    expect(screen.queryByText(/opens in a later update/)).toBeNull();
    // Tap the button.
    fireEvent.press(screen.getByRole('button', { name: 'This is mine' }));
    // It opens the claim screen with this report's id and name.
    expect(navigation.navigate).toHaveBeenCalledWith('Claim', { foundItemId: 's2', title: 'Set of keys on a red lanyard' });
  });
});

// Tests for a found report that has already been approved for someone.
describe('a found report that is already claimed', () => {
  // Check that it can no longer be claimed.
  test('has no This is mine button and says it was already claimed', async () => {
    // Open the approved watch.
    await show('s7');
    await ready('Silver wrist watch');
    // The button is gone.
    expect(screen.queryByRole('button', { name: 'This is mine' })).toBeNull();
    // The reason is shown.
    expect(screen.getByText('This item has already been claimed.')).toBeOnTheScreen();
  });
});

// Tests for someone else's lost report.
describe('someone else\'s lost report', () => {
  // Check that it has no found-only notices.
  test('has no found-only notices at all', async () => {
    await show('s4');
    await ready('Grey zip-up hoodie');
    expect(screen.queryByText(/authorised office/)).toBeNull();
    expect(screen.queryByText(/Is this yours/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'This is mine' })).toBeNull();
    expect(screen.getByLabelText(/Where it was lost: Queen Esther/)).toBeOnTheScreen();
  });
});

// Tests for my own report.
describe('my own report', () => {
  // Check that it shows my private details, and Edit and Close.
  test('shows my private details, and Edit and Close', async () => {
    const navigation = await show('s1');
    await ready('Black wireless headphones');
    expect(screen.getByText('Your report')).toBeOnTheScreen();
    expect(screen.getByText('Only you and administrators can see this')).toBeOnTheScreen();
    expect(screen.getByText('Small scratch on the left earcup; blue sticker inside the case.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Brand: Sony')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Edit report' }));
    expect(navigation.navigate).toHaveBeenCalledWith('EditReport', { id: 's1' });
  });

  // Check that I cannot claim my own found report.
  test('my own found report has no This is mine button', async () => {
    // Make a found report that belongs to me.
    const mine = await itemsApi.createItem({
      reportType: 'FOUND', title: 'Umbrella I found', category: 'OTHER', colour: 'BLACK', description: 'A black umbrella found in the lobby.',
      generalLocation: 'LIBRARY', dateOccurred: new Date().toISOString().slice(0, 10), approximateTime: 'UNKNOWN',
    });
    // Open it.
    await show(mine.id);
    await ready('Umbrella I found');
    // There is nothing to claim, and no "already claimed" note either.
    expect(screen.queryByRole('button', { name: 'This is mine' })).toBeNull();
    expect(screen.queryByText(/Is this yours/)).toBeNull();
    expect(screen.queryByText('This item has already been claimed.')).toBeNull();
  });

  // Check that a report being handled can be neither edited nor closed, and says why.
  test('a report that is being handled can be neither edited nor closed, and says why', async () => {
    await show('s5');
    await ready('Student ID card');
    expect(screen.getByText('Under verification')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Edit report' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Close report' })).toBeNull();
    expect(screen.getByText(/This report is being handled/)).toBeOnTheScreen();
  });

  // Check that closing asks first and "Keep it open" does nothing.
  test('closing asks first; "Keep it open" does nothing', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await show('s1');
    await ready('Black wireless headphones');
    await fireEvent.press(screen.getByRole('button', { name: 'Close report' }));
    expect(alert).toHaveBeenCalledTimes(1);
    const [title, message, buttons] = alert.mock.calls[0];
    expect(title).toBe('Close this report?');
    expect(message).toMatch(/disappear from the public list/);
    expect(buttons.map((button) => button.text)).toEqual(['Keep it open', 'Close report']);
    expect(buttons[0].style).toBe('cancel');
    expect(buttons[1].style).toBe('destructive');
    expect(screen.getByText('Open')).toBeOnTheScreen(); // nothing happened yet
  });

  // Check that confirming closes it, the buttons go and the closing is recorded.
  test('confirming closes it: the status changes, the buttons go, and the closing is recorded', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await show('s1');
    await ready('Black wireless headphones');
    await fireEvent.press(screen.getByRole('button', { name: 'Close report' }));
    await act(async () => alert.mock.calls[0][2][1].onPress());
    await waitFor(() => expect(screen.getByText('Closed')).toBeOnTheScreen()); // the status badge
    expect(screen.getByText('Closed on')).toBeOnTheScreen(); // the private note says when
    expect(screen.queryByRole('button', { name: 'Edit report' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Close report' })).toBeNull();
  });

  // Check that if closing fails the reason is shown and the report stays open.
  test('if closing fails, the reason is shown and the report stays open', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.spyOn(itemsApi, 'closeItem').mockRejectedValue(new ApiError('This report cannot be closed in its current state.', { status: 409, code: 'INVALID_STATE_TRANSITION' }));
    await show('s1');
    await ready('Black wireless headphones');
    await fireEvent.press(screen.getByRole('button', { name: 'Close report' }));
    await act(async () => alert.mock.calls[0][2][1].onPress());
    await waitFor(() => expect(screen.getByText('This report cannot be closed in its current state.')).toBeOnTheScreen());
    expect(screen.getByRole('button', { name: 'Close report' })).not.toBeDisabled();
  });

  // Check that coming back from the edit screen shows the changes.
  test('coming back from the edit screen shows the changes', async () => {
    const navigation = await show('s1');
    await ready('Black wireless headphones');
    await itemsApi.updateItem('s1', { title: 'Black Sony headphones' });
    await act(async () => fire(navigation, 'focus'));
    await waitFor(() => expect(screen.getByRole('header', { name: 'Black Sony headphones' })).toBeOnTheScreen());
  });
});

// Tests for when the report cannot be shown.
describe('when it cannot be shown', () => {
  // Check that an unknown or closed report gives a clear message and a way back.
  test('an unknown or closed report: a clear message, and a way back', async () => {
    const navigation = await show('nope');
    await waitFor(() => expect(screen.getByText('This report is not available')).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: 'Go back' }));
    expect(navigation.goBack).toHaveBeenCalled();
  });

  // Check that a network failure shows the message and Try again.
  test('a network failure: the message and Try again', async () => {
    jest.spyOn(itemsApi, 'getItem').mockRejectedValueOnce(new Error('Could not reach the server.'));
    await show('s2');
    await waitFor(() => expect(screen.getByText('Could not reach the server.')).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await ready('Set of keys on a red lanyard');
  });
});
