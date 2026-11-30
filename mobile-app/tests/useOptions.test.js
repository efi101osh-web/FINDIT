import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import ReportScreen from '../src/screens/ReportScreen';
import SearchScreen from '../src/screens/SearchScreen';
import { makeNavigation } from './helpers/navigation';

// The lists the forms need (places, categories, colours) come from the server.
// If they cannot be loaded, there is a way to try again.

test('the Report form shows an error with "Try again" when the lists cannot be loaded, and works after retrying', async () => {
  fakeServer.behaviour.offline = true;
  await render(<ReportScreen navigation={makeNavigation()} route={{ params: {} }} />);
  await waitFor(() => expect(screen.getByText(/Could not reach the server/)).toBeOnTheScreen());
  expect(screen.queryByLabelText('Item name')).toBeNull();

  fakeServer.behaviour.offline = false; // the connection comes back
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(screen.getByLabelText('Item name')).toBeOnTheScreen());
  expect(screen.queryByText(/Could not reach the server/)).toBeNull();
});

test('retrying while still offline shows the error again, not a blank screen', async () => {
  fakeServer.behaviour.offline = true;
  await render(<ReportScreen navigation={makeNavigation()} route={{ params: {} }} />);
  await waitFor(() => expect(screen.getByText(/Could not reach the server/)).toBeOnTheScreen());
  await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(screen.getByText(/Could not reach the server/)).toBeOnTheScreen());
  expect(screen.getByRole('button', { name: 'Try again' })).toBeOnTheScreen();
});

test('the lists are fetched once and remembered: opening another screen does not ask the server again', async () => {
  await render(<SearchScreen navigation={makeNavigation()} />);
  await waitFor(() => expect(screen.getByText('8 reports')).toBeOnTheScreen());
  const optionRequests = () => fakeServer.requests.filter((request) => request.path === '/meta/options').length;
  expect(optionRequests()).toBe(1);
  await screen.unmount();
  await render(<ReportScreen navigation={makeNavigation()} route={{ params: {} }} />);
  await waitFor(() => expect(screen.getByLabelText('Item name')).toBeOnTheScreen());
  expect(optionRequests()).toBe(1);
});
