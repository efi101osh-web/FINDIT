// Load the testing tools.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
// Load the report screen.
import ReportScreen from '../src/screens/ReportScreen';
// Load the edit-report screen.
import EditReportScreen from '../src/screens/EditReportScreen';
// Load the report functions.
import * as itemsApi from '../src/api/itemsApi';
// Load the error type.
import { ApiError } from '../src/api/ApiError';
// Load the pretend store.
import { allRecords } from './fakes/store';
// Load the date helper.
import { daysBeforeIso } from '../src/utils/itemValidation';
// Load the fake navigation helper.
import { makeNavigation } from './helpers/navigation';

// A helper that chooses an option from a pick-list.
const choose = async (selectName, optionName) => {
  await fireEvent.press(screen.getByRole('button', { name: selectName }));
  await fireEvent.press(screen.getByRole('button', { name: optionName }));
};

// A helper that fills in a complete lost report.
async function fillLostForm() {
  await fireEvent.changeText(screen.getByLabelText('Item name'), '  Red folding umbrella ');
  await choose('Category: not chosen', 'Other');
  await choose('Colour: not chosen', 'Red');
  await fireEvent.changeText(screen.getByLabelText('Description'), 'A red folding umbrella with a wooden handle.');
  await choose(/Where do you think you lost it\?: not chosen/, 'Library');
  await fireEvent.changeText(screen.getByLabelText('More about the place'), 'Reading room, first floor');
  await fireEvent.press(screen.getByRole('button', { name: 'Yesterday' }));
}

// Show the report screen with chosen parameters.
const showReport = async (params) => {
  // Make a fake navigation object.
  const navigation = makeNavigation();
  await render(<ReportScreen navigation={navigation} route={{ params }} />);
  await waitFor(() => expect(screen.getByLabelText('Item name')).toBeOnTheScreen());
  return navigation;
};

// Put every replaced function back after each test.
afterEach(() => jest.restoreAllMocks());

// Tests for making a report.
describe('Report screen: making a report', () => {
  // Check that it no longer says preview: the report is saved on the server.
  test('says nothing about a preview any more: the report is saved on the server', async () => {
    await showReport();
    expect(screen.queryByText(/Preview/)).toBeNull();
    expect(screen.queryByText(/kept on this phone only/)).toBeNull();
  });

  // Check that a complete lost report is saved with cleaned values, then opened.
  test('a complete lost report is saved with the cleaned-up values, then opened', async () => {
    const navigation = await showReport();
    await fillLostForm();
    await fireEvent.press(screen.getByRole('button', { name: 'Submit report' }));
    await waitFor(() => expect(navigation.navigate).toHaveBeenCalled());

    const saved = allRecords()[0];
    expect(saved).toMatchObject({
      reportType: 'LOST', title: 'Red folding umbrella', category: 'OTHER', colour: 'RED', generalLocation: 'LIBRARY',
      locationDetail: 'Reading room, first floor', approximateTime: 'UNKNOWN', status: 'OPEN', isMine: true,
    });
    expect(saved.dateOccurred.slice(0, 10)).toBe(daysBeforeIso(1));
    expect(navigation.navigate).toHaveBeenCalledWith('ItemDetails', { id: saved.id });
  });

  // Check that after saving the form is empty again.
  test('after saving, the form is empty again for the next report', async () => {
    await showReport();
    await fillLostForm();
    await fireEvent.press(screen.getByRole('button', { name: 'Submit report' }));
    await waitFor(() => expect(screen.getByLabelText('Item name').props.value).toBe(''));
  });

  // Check that a found report chosen from Home starts on found and keeps the office details.
  test('a found report chosen from the Home button starts on "found", and keeps the office details', async () => {
    const navigation = await showReport({ reportType: 'FOUND' });
    expect(screen.getByRole('button', { name: /Where did you find it\?/ })).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Item name'), 'Blue water flask');
    await choose('Category: not chosen', 'Other');
    await choose('Colour: not chosen', 'Blue');
    await fireEvent.changeText(screen.getByLabelText('Description'), 'A blue steel water flask with a dent.');
    await choose(/Where did you find it\?: not chosen/, 'Halls of residence (male)');
    await choose('Which hall?: not chosen', 'Winslow');
    await fireEvent.press(screen.getByRole('button', { name: 'Today' }));
    await fireEvent(screen.getByLabelText('I handed it to an authorised office'), 'valueChange', true);
    await fireEvent.changeText(screen.getByLabelText('Where is it kept? (optional)'), 'Security Office, shelf B');
    await fireEvent.press(screen.getByRole('button', { name: 'Submit report' }));
    await waitFor(() => expect(navigation.navigate).toHaveBeenCalled());
    expect(allRecords()[0]).toMatchObject({ reportType: 'FOUND', handedToOffice: true, privateStorageLocation: 'Security Office, shelf B', locationDetail: 'Winslow' });
  });

  // Check that an incomplete form is not sent and says what is missing.
  test('an incomplete form is not sent, and says what is missing', async () => {
    const navigation = await showReport();
    const before = allRecords().length;
    await fireEvent.changeText(screen.getByLabelText('Item name'), 'ab');
    await fireEvent.press(screen.getByRole('button', { name: 'Submit report' }));
    expect(screen.getByText('Item name must be at least 3 characters.')).toBeOnTheScreen();
    expect(screen.getByText('Choose a category.')).toBeOnTheScreen();
    expect(screen.getByText('Please fix the highlighted boxes.')).toBeOnTheScreen();
    expect(allRecords()).toHaveLength(before);
    expect(navigation.navigate).not.toHaveBeenCalled();
  });

  // Check that typing in a box clears its message.
  test('typing in a box clears its message', async () => {
    await showReport();
    await fireEvent.press(screen.getByRole('button', { name: 'Submit report' }));
    expect(screen.getByText('Choose a category.')).toBeOnTheScreen();
    await choose('Category: not chosen', 'Keys');
    expect(screen.queryByText('Choose a category.')).toBeNull();
    expect(screen.getByText('Choose a colour.')).toBeOnTheScreen();
  });

  // Check that when the server refuses, its message and the fields it names are shown and nothing is lost.
  test('when the server refuses, its message and the fields it names are shown, and nothing is lost', async () => {
    jest.spyOn(itemsApi, 'createItem').mockRejectedValue(new ApiError('Some fields are invalid.', { status: 400, code: 'VALIDATION_ERROR', details: [{ field: 'title', message: 'Item name contains characters that are not allowed.' }] }));
    const navigation = await showReport();
    await fillLostForm();
    await fireEvent.press(screen.getByRole('button', { name: 'Submit report' }));
    await waitFor(() => expect(screen.getByText('Some fields are invalid.')).toBeOnTheScreen());
    expect(screen.getByText('Item name contains characters that are not allowed.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Item name').props.value).toBe('  Red folding umbrella '); // what was typed is still there
    expect(navigation.navigate).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Submit report' })).not.toBeDisabled(); // can try again
  });

  // Check that a network failure is shown in words.
  test('a network failure is shown in words', async () => {
    jest.spyOn(itemsApi, 'createItem').mockRejectedValue(new Error('Could not reach the server.'));
    await showReport();
    await fillLostForm();
    await fireEvent.press(screen.getByRole('button', { name: 'Submit report' }));
    await waitFor(() => expect(screen.getByText('Could not reach the server.')).toBeOnTheScreen());
  });
});

// Tests for the edit screen.
describe('Edit screen', () => {
  // A helper that shows the edit screen for a report.
  const showEdit = async (id) => {
    const navigation = makeNavigation();
    await render(<EditReportScreen navigation={navigation} route={{ params: { id } }} />);
    await waitFor(() => expect(screen.getByLabelText('Item name')).toBeOnTheScreen());
    return navigation;
  };

  // Check that it opens with the report's own values, including the private ones.
  test('opens with the report\'s own values, including the private ones', async () => {
    await showEdit('s1');
    expect(screen.getByLabelText('Item name').props.value).toBe('Black wireless headphones');
    expect(screen.getByLabelText('Brand (optional)').props.value).toBe('Sony');
    expect(screen.getByLabelText('Private details (optional)').props.value).toContain('Small scratch');
    expect(screen.getByRole('button', { name: 'Category: Electronics' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Where do you think you lost it\?: Library/ })).toBeOnTheScreen();
    expect(screen.getByLabelText('More about the place').props.value).toBe('Main library, second floor');
  });

  // Check that a lost report cannot be turned into a found one.
  test('cannot change a lost report into a found one', async () => {
    await showEdit('s1');
    expect(screen.queryByRole('button', { name: 'I found something' })).toBeNull();
  });

  // Check that saving sends only what changed, then goes back.
  test('saving sends only what changed, then goes back', async () => {
    const spy = jest.spyOn(itemsApi, 'updateItem');
    const navigation = await showEdit('s1');
    await fireEvent.changeText(screen.getByLabelText('Item name'), 'Black Sony headphones');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledWith('s1', { title: 'Black Sony headphones' });
    expect(allRecords().find((record) => record.id === 's1').title).toBe('Black Sony headphones');
  });

  // Check that emptying an optional box removes it.
  test('emptying an optional box removes it', async () => {
    const spy = jest.spyOn(itemsApi, 'updateItem');
    const navigation = await showEdit('s1');
    await fireEvent.changeText(screen.getByLabelText('Brand (optional)'), '');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledWith('s1', { brand: null });
  });

  // Check that moving to another zone asks for the new detail and drops the old one.
  test('moving to another zone asks for the new detail and drops the old one', async () => {
    const spy = jest.spyOn(itemsApi, 'updateItem');
    const navigation = await showEdit('s1');
    await choose(/Where do you think you lost it\?: Library/, 'Halls of residence (male)');
    expect(screen.queryByLabelText('More about the place')).toBeNull(); // the library note is gone
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(screen.getByText('Choose one. Which hall?')).toBeOnTheScreen(); // a hall must be chosen
    await choose('Which hall?: not chosen', 'Welch');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
    expect(spy).toHaveBeenCalledWith('s1', { generalLocation: 'MALE_HALLS', locationDetail: 'Welch' });
  });

  // Check that saving with nothing changed says so and sends nothing.
  test('saving with nothing changed says so and sends nothing', async () => {
    const spy = jest.spyOn(itemsApi, 'updateItem');
    const navigation = await showEdit('s1');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(screen.getByText('Nothing has changed yet.')).toBeOnTheScreen();
    expect(spy).not.toHaveBeenCalled();
    expect(navigation.goBack).not.toHaveBeenCalled();
  });

  // Check that a mistake is shown and not sent.
  test('a mistake is shown and not sent', async () => {
    const spy = jest.spyOn(itemsApi, 'updateItem');
    await showEdit('s1');
    await fireEvent.changeText(screen.getByLabelText('Item name'), 'ab');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(screen.getByText('Item name must be at least 3 characters.')).toBeOnTheScreen();
    expect(spy).not.toHaveBeenCalled();
  });

  // Check that a report being handled cannot be saved and the server's reason is shown.
  test('a report that is being handled cannot be saved: the server\'s reason is shown', async () => {
    const navigation = await showEdit('s5');
    await fireEvent.changeText(screen.getByLabelText('Item name'), 'Student ID card (blue holder)');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(screen.getByText('This report can no longer be edited.')).toBeOnTheScreen());
    expect(navigation.goBack).not.toHaveBeenCalled();
  });

  // Check that a report that cannot be loaded shows an error with a retry.
  test('a report that cannot be loaded shows an error with a retry', async () => {
    const spy = jest.spyOn(itemsApi, 'getItem').mockRejectedValueOnce(new Error('Could not reach the server.'));
    const navigation = makeNavigation();
    await render(<EditReportScreen navigation={navigation} route={{ params: { id: 's1' } }} />);
    await waitFor(() => expect(screen.getByText('Could not reach the server.')).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByLabelText('Item name')).toBeOnTheScreen());
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
