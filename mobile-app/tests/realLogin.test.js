// Load the pretend phone storage.
import * as SecureStore from 'expo-secure-store';
// Load the testing tools.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
// Load the whole app.
import App from '../App';

// The whole app with its REAL login code, against the pretend server.

// Wait until the Welcome screen shows.
const welcome = () => waitFor(() => expect(screen.getByText('Find. Report. Reclaim.')).toBeOnTheScreen());
// Wait until the Home screen shows.
const home = () => waitFor(() => expect(screen.getByText('Hi, Amina')).toBeOnTheScreen());

// Log in through the real screens.
async function logInThroughTheScreens() {
  await welcome();
  await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
  await waitFor(() => expect(screen.getByText('Welcome back')).toBeOnTheScreen());
  await fireEvent.changeText(screen.getByLabelText('Email'), 'amina.yusuf@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'Sunrise2026');
  await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
  await home();
}

// Check that logging in through the screens saves the login on the phone.
test('logging in through the screens saves the login on the phone', async () => {
  await render(<App />);
  await logInThroughTheScreens();
  expect(SecureStore.__box.get('findit.token')).toMatch(/^token-/);
});

// Check that a wrong password is explained in the server's words and the person stays on the Login screen.
test('a wrong password is explained in the server\'s words, and the person stays on the Login screen', async () => {
  await render(<App />);
  await welcome();
  await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
  await fireEvent.changeText(screen.getByLabelText('Email'), 'amina.yusuf@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'WrongPass1');
  await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
  await waitFor(() => expect(screen.getByText('Incorrect email or password.')).toBeOnTheScreen());
  expect(screen.getByRole('alert')).toBeOnTheScreen();
  expect(SecureStore.__box.size).toBe(0);
});

// Check that signing up creates the account, signs in and saves the login.
test('signing up creates the account on the server, signs in, and saves the login', async () => {
  await render(<App />);
  await welcome();
  await fireEvent.press(screen.getByRole('button', { name: 'Create an account' }));
  await fireEvent.changeText(screen.getByLabelText('Full name'), 'Tunde Bello');
  await fireEvent.changeText(screen.getByLabelText('Email'), 'tunde@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'Sunrise2026');
  await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
  await waitFor(() => expect(screen.getByText('Hi, Tunde')).toBeOnTheScreen());
  expect(fakeServer.users.map((user) => user.email)).toContain('tunde@example.com');
  expect(SecureStore.__box.get('findit.token')).toBeDefined();
});

// Check that signing up with a used email shows the server's message.
test('signing up with an email that is already used shows the server\'s message', async () => {
  await render(<App />);
  await welcome();
  await fireEvent.press(screen.getByRole('button', { name: 'Create an account' }));
  await fireEvent.changeText(screen.getByLabelText('Full name'), 'Amina Again');
  await fireEvent.changeText(screen.getByLabelText('Email'), 'amina.yusuf@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'Sunrise2026');
  await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
  await waitFor(() => expect(screen.getByText('An account with this email already exists.')).toBeOnTheScreen());
});

// Check that when the server cannot be reached, logging in says so plainly.
test('when the server cannot be reached, logging in says so plainly', async () => {
  fakeServer.behaviour.offline = true;
  await render(<App />);
  await welcome();
  await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
  await fireEvent.changeText(screen.getByLabelText('Email'), 'amina.yusuf@example.com');
  await fireEvent.changeText(screen.getByLabelText('Password'), 'Sunrise2026');
  await fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
  await waitFor(() => expect(screen.getByText(/Could not reach the server/)).toBeOnTheScreen());
});

// Check that opening the app with a saved login goes straight to Home.
test('opening the app with a saved login goes straight to Home, with no login screen', async () => {
  SecureStore.__box.set('findit.token', 'test-token');
  await render(<App />);
  await home();
  expect(screen.queryByText('Find. Report. Reclaim.')).toBeNull();
});

// Check that opening the app with an expired saved login shows Welcome and forgets it.
test('opening the app with an EXPIRED saved login shows Welcome, and the old login is forgotten', async () => {
  SecureStore.__box.set('findit.token', 'old-expired-token');
  await render(<App />);
  await welcome();
  expect(SecureStore.__box.has('findit.token')).toBe(false);
});

// Check that opening the app while the server is off shows Welcome and keeps the saved login.
test('opening the app when the server is off shows Welcome (not a stuck loading screen) and keeps the saved login', async () => {
  SecureStore.__box.set('findit.token', 'test-token');
  fakeServer.behaviour.offline = true;
  await render(<App />);
  await welcome();
  expect(SecureStore.__box.get('findit.token')).toBe('test-token');
});

// Check that if the login expires while using the app, the next request signs the person out.
test('if the login expires while using the app, the next request signs the person out to Welcome', async () => {
  SecureStore.__box.set('findit.token', 'test-token');
  await render(<App />);
  await home();
  await waitFor(() => expect(screen.getByText('Black wireless headphones')).toBeOnTheScreen());
  fakeServer.expireAllTokens();
  await act(async () => {
    screen.getByTestId('items-list').props.refreshControl.props.onRefresh();
  });
  await welcome();
  expect(SecureStore.__box.has('findit.token')).toBe(false);
});

// Check that logging out forgets the saved login.
test('logging out forgets the saved login', async () => {
  await render(<App />);
  await logInThroughTheScreens();
  await fireEvent.press(screen.getByLabelText('Profile, tab, 5 of 5'));
  await fireEvent.press(await screen.findByRole('button', { name: 'Log out' }));
  await welcome();
  expect(SecureStore.__box.has('findit.token')).toBe(false);
});
