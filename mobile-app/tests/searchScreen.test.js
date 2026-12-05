// Load the testing tools.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
// Load the search screen and its page size.
import SearchScreen, { PAGE_SIZE } from '../src/screens/SearchScreen';
// Load the my-reports screen.
import MyReportsScreen from '../src/screens/MyReportsScreen';
// Load the report functions.
import * as itemsApi from '../src/api/itemsApi';
// Load the pretend store helper.
import { createRecord } from './fakes/store';
// Load the fake navigation helpers.
import { fire, makeNavigation } from './helpers/navigation';

// Show the search screen.
const showSearch = async () => {
  // Make a fake navigation object.
  const navigation = makeNavigation();
  await render(<SearchScreen navigation={navigation} />);
  await waitFor(() => expect(screen.getByText('8 reports')).toBeOnTheScreen());
  return navigation;
};
// Type text into the search box and press Search.
const searchFor = async (text) => {
  await fireEvent.changeText(screen.getByLabelText('Search lost and found items'), text);
  await fireEvent.press(screen.getByRole('button', { name: 'Search' }));
};
// Choose an option from a pick-list.
const chooseFrom = async (selectName, optionName) => {
  await fireEvent.press(screen.getByRole('button', { name: selectName }));
  await fireEvent.press(screen.getByRole('button', { name: optionName }));
};
// Build an extra example report.
const lost = (n) => ({ reportType: 'LOST', title: `Extra item ${n}`, category: 'OTHER', colour: 'GREY', description: 'Another item for paging.', generalLocation: 'NOT_SURE', dateOccurred: '2026-11-20' });

// Put every replaced function back after each test.
afterEach(() => jest.restoreAllMocks());

// Tests for the Search screen.
describe('Search', () => {
  // Check that it starts with every active report, newest first.
  test('starts with every active report, newest first', async () => {
    await showSearch();
    expect(screen.getByText('Black wireless headphones')).toBeOnTheScreen();
    expect(screen.getByText('Chemistry textbook')).toBeOnTheScreen();
  });

  // Check that a partial word finds the report and the count says how many.
  test('a partial word finds the report, and the count says how many', async () => {
    await showSearch();
    await searchFor('head');
    await waitFor(() => expect(screen.getByText('1 report for "head"')).toBeOnTheScreen());
    expect(screen.getByText('Black wireless headphones')).toBeOnTheScreen();
    expect(screen.queryByText('Chemistry textbook')).toBeNull();
  });

  // Check that several words must all match.
  test('several words must all match', async () => {
    await showSearch();
    await searchFor('black headphones');
    await waitFor(() => expect(screen.getByText('1 report for "black headphones"')).toBeOnTheScreen());
    await searchFor('headphones red');
    await waitFor(() => expect(screen.getByText('No matching reports')).toBeOnTheScreen());
  });

  // Check that searching the place works.
  test('searching the place works (a hall chosen from the list)', async () => {
    await showSearch();
    await searchFor('winslow');
    await waitFor(() => expect(screen.getByText('Set of keys on a red lanyard')).toBeOnTheScreen());
    expect(screen.queryByText('Grey zip-up hoodie')).toBeNull();
  });

  // Check that private details are not found by search.
  test('private details are not found by search', async () => {
    await showSearch();
    await searchFor('earcup');
    await waitFor(() => expect(screen.getByText('No matching reports')).toBeOnTheScreen());
  });

  // Check that a one-letter search is explained and not run.
  test('a one-letter search is explained and not run', async () => {
    const spy = jest.spyOn(itemsApi, 'listItems');
    await showSearch();
    const calls = spy.mock.calls.length;
    await searchFor('a');
    expect(screen.getByText('Type at least 2 letters.')).toBeOnTheScreen();
    expect(spy.mock.calls.length).toBe(calls);
    await fireEvent.changeText(screen.getByLabelText('Search lost and found items'), 'ab');
    expect(screen.queryByText('Type at least 2 letters.')).toBeNull();
  });

  // Check that clearing the search brings everything back.
  test('clearing the search brings everything back', async () => {
    await showSearch();
    await searchFor('head');
    await waitFor(() => expect(screen.getByText('1 report for "head"')).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: 'Clear the search' }));
    await waitFor(() => expect(screen.getByText('8 reports')).toBeOnTheScreen());
    expect(screen.getByLabelText('Search lost and found items').props.value).toBe('');
  });

  // Check that the Lost and Found buttons filter by type.
  test('the Lost and Found buttons filter by type', async () => {
    await showSearch();
    await fireEvent.press(screen.getByRole('button', { name: 'Lost' }));
    await waitFor(() => expect(screen.getByText('4 reports')).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: 'Found' }));
    await waitFor(() => expect(screen.getByText('4 reports')).toBeOnTheScreen());
    expect(screen.queryByText('Chemistry textbook')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'All' }));
    await waitFor(() => expect(screen.getByText('8 reports')).toBeOnTheScreen());
  });

  // Check the extra filters, the count of filters that are on and the way to clear them.
  test('more filters: category, colour and place, with a count of how many are on, and a way to clear them', async () => {
    await showSearch();
    expect(screen.queryByRole('button', { name: 'Category: Any category' })).toBeNull(); // hidden until opened
    await fireEvent.press(screen.getByRole('button', { name: 'More filters' }));
    await chooseFrom('Category: Any category', 'Electronics');
    await waitFor(() => expect(screen.getByText('2 reports')).toBeOnTheScreen());
    await chooseFrom('Colour: Any colour', 'Grey');
    await waitFor(() => expect(screen.getByText('1 report')).toBeOnTheScreen());
    expect(screen.getByText('Scientific calculator')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'More filters, 2 on' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(screen.getByText('8 reports')).toBeOnTheScreen());
  });

  // Check that the place filter lists every zone.
  test('the place filter lists every zone', async () => {
    await showSearch();
    await fireEvent.press(screen.getByRole('button', { name: 'More filters' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Place: Anywhere' }));
    for (const zone of ['Library', 'Halls of residence (male)', 'Church or chapel', 'Gates, roads and parking']) expect(screen.getByRole('button', { name: zone })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Church or chapel' }));
    await waitFor(() => expect(screen.getByText('1 report')).toBeOnTheScreen());
    expect(screen.getByText('Student ID card')).toBeOnTheScreen();
  });

  // Check that the order can be changed.
  test('the order can be changed', async () => {
    await showSearch();
    await fireEvent.press(screen.getByRole('button', { name: 'More filters' }));
    await chooseFrom('Order: Newest reports first', 'Oldest reports first');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Order: Oldest reports first' })).toBeOnTheScreen());
    const first = screen.getByTestId('search-results').props.data[0];
    expect(first.id).toBe('s8');
  });

  // Check that Load more adds the next page and disappears on the last one.
  test('"Load more" adds the next page, and disappears on the last one', async () => {
    for (let n = 1; n <= PAGE_SIZE + 4; n += 1) createRecord(lost(n)); // 8 + 24 = 32 reports
    const navigation = makeNavigation();
    await render(<SearchScreen navigation={navigation} />);
    await waitFor(() => expect(screen.getByText('32 reports')).toBeOnTheScreen());
    expect(screen.getByTestId('search-results').props.data).toHaveLength(PAGE_SIZE);
    await fireEvent.press(screen.getByRole('button', { name: 'Load more' }));
    await waitFor(() => expect(screen.getByTestId('search-results').props.data).toHaveLength(32));
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull();
    const ids = screen.getByTestId('search-results').props.data.map((card) => card.id);
    expect(new Set(ids).size).toBe(32); // nothing repeated
  });

  // Check that a failure is shown with Try again.
  test('a failure is shown with Try again', async () => {
    jest.spyOn(itemsApi, 'listItems').mockRejectedValueOnce(new Error('Could not reach the server.'));
    await render(<SearchScreen navigation={makeNavigation()} />);
    await waitFor(() => expect(screen.getByText('Could not reach the server.')).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByText('8 reports')).toBeOnTheScreen());
  });

  // Check that tapping Search again with the same words looks again (the demo found this gap: a closed report stayed on screen).
  test('tapping Search again with the same words searches again', async () => {
    await showSearch();
    await searchFor('head');
    await waitFor(() => expect(screen.getByText('1 report for "head"')).toBeOnTheScreen());
    // Count the searches so far.
    const spy = jest.spyOn(itemsApi, 'listItems');
    // Tap Search again without changing the words.
    await fireEvent.press(screen.getByRole('button', { name: 'Search' }));
    // A new search was made, with the same words.
    await waitFor(() => expect(spy).toHaveBeenCalledWith(expect.objectContaining({ q: 'head' })));
    await waitFor(() => expect(screen.getByText('1 report for "head"')).toBeOnTheScreen());
  });

  // Check that a slow old search never replaces a newer one.
  test('a slow old search never replaces a newer one', async () => {
    let finishFirst;
    const slow = new Promise((resolve) => {
      finishFirst = resolve;
    });
    const real = itemsApi.listItems;
    jest.spyOn(itemsApi, 'listItems').mockImplementationOnce(() => slow).mockImplementation((query) => real(query));
    await render(<SearchScreen navigation={makeNavigation()} />);
    await searchFor('head');
    await waitFor(() => expect(screen.getByText('1 report for "head"')).toBeOnTheScreen());
    await act(async () => finishFirst({ items: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } }));
    expect(screen.getByText('1 report for "head"')).toBeOnTheScreen(); // the late, empty answer was ignored
  });

  // Check that tapping a result opens it.
  test('tapping a result opens it', async () => {
    const navigation = await showSearch();
    await fireEvent.press(screen.getByRole('button', { name: /Lost: Black wireless headphones/ }));
    expect(navigation.navigate).toHaveBeenCalledWith('ItemDetails', { id: 's1' });
  });
});

// Tests for the My reports screen.
describe('My reports', () => {
  // Show the my-reports screen.
  const showMine = async () => {
    const navigation = makeNavigation();
    await render(<MyReportsScreen navigation={navigation} />);
    await waitFor(() => expect(screen.getByText('Black wireless headphones')).toBeOnTheScreen());
    return navigation;
  };

  // Check that it lists only my reports.
  test('lists only my reports', async () => {
    await showMine();
    expect(screen.getByText('Student ID card')).toBeOnTheScreen();
    expect(screen.queryByText('Set of keys on a red lanyard')).toBeNull(); // someone else's
    expect(screen.getAllByText('Your report')).toHaveLength(2);
  });

  // Check that the pills filter by type and an empty result offers to report something.
  test('the chips filter by type, and an empty result offers to report something', async () => {
    const navigation = await showMine();
    await fireEvent.press(screen.getByRole('button', { name: 'Found' }));
    await waitFor(() => expect(screen.getByText('No reports here yet')).toBeOnTheScreen());
    expect(screen.getByText('You have no found reports.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Report something' }));
    expect(navigation.navigate).toHaveBeenCalledWith('Report');
  });

  // Check that a report I closed stays here, marked Closed.
  test('a report I closed stays here, marked Closed', async () => {
    await itemsApi.closeItem('s1', {});
    await showMine();
    expect(screen.getByText('Closed')).toBeOnTheScreen();
  });

  // Check that a report I just made appears when I come back to the tab.
  test('a report I just made appears when I come back to the tab', async () => {
    const navigation = await showMine();
    createRecord({ ...lost(1), title: 'Brand new report' });
    await act(async () => fire(navigation, 'focus'));
    await waitFor(() => expect(screen.getByText('Brand new report')).toBeOnTheScreen());
  });

  // Check that tapping a report opens it.
  test('tapping a report opens it', async () => {
    const navigation = await showMine();
    await fireEvent.press(screen.getByRole('button', { name: /Lost: Student ID card/ }));
    expect(navigation.navigate).toHaveBeenCalledWith('ItemDetails', { id: 's5' });
  });

  // Check that a failure is shown with Try again.
  test('a failure is shown with Try again', async () => {
    jest.spyOn(itemsApi, 'listMine').mockRejectedValueOnce(new Error('Could not reach the server.'));
    await render(<MyReportsScreen navigation={makeNavigation()} />);
    await waitFor(() => expect(screen.getByText('Could not reach the server.')).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(screen.getByText('Black wireless headphones')).toBeOnTheScreen());
  });
});
