// Load the pretend phone storage.
import * as SecureStore from 'expo-secure-store';
// Load React Native's alert tool.
import { Alert } from 'react-native';
// Load the testing tools.
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
// Load the login state provider and its hook.
import { AuthProvider, useAuth } from '../src/context/AuthContext';
// Load the profile screen.
import ProfileScreen from '../src/screens/ProfileScreen';
// Load the edit-profile screen.
import EditProfileScreen from '../src/screens/EditProfileScreen';
// Load the change-password screen.
import ChangePasswordScreen from '../src/screens/ChangePasswordScreen';
// Load the fake navigation helper.
import { makeNavigation } from './helpers/navigation';

// Shows a screen only once the person is signed in (using the saved test login).
function SignedIn({ children }) {
  // Read the login status.
  const { status } = useAuth();
  return status === 'signedIn' ? children : null;
}
// Show a screen while signed in.
async function show(Screen) {
  SecureStore.__box.set('findit.token', 'test-token');
  // Make a fake navigation object.
  const navigation = makeNavigation();
  await render(
    <AuthProvider>
      <SignedIn>
        <Screen navigation={navigation} />
      </SignedIn>
    </AuthProvider>
  );
  return navigation;
}
// The PATCH requests the pretend server received.
const patched = () => fakeServer.requests.filter((request) => request.method === 'PATCH');
// The most recent PATCH request.
const lastPatch = () => patched()[patched().length - 1];

// Put every replaced function back after each test.
afterEach(() => jest.restoreAllMocks());

// Tests for the Profile screen.
describe('Profile', () => {
  // Check that it shows who you are and the details only administrators see.
  test('shows who you are, and the details only administrators see', async () => {
    await show(ProfileScreen);
    await waitFor(() => expect(screen.getByText('amina.yusuf@example.com')).toBeOnTheScreen());
    expect(screen.getByText('Amina Yusuf')).toBeOnTheScreen();
    expect(screen.getByLabelText('Phone number: Not added')).toBeOnTheScreen();
    expect(screen.getByLabelText('Administrators contact you by: In the app')).toBeOnTheScreen();
  });

  // Check that the buttons open the edit screens.
  test('the buttons open the edit screens', async () => {
    const navigation = await show(ProfileScreen);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Edit profile' })).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: 'Edit profile' }));
    expect(navigation.navigate).toHaveBeenLastCalledWith('EditProfile');
    await fireEvent.press(screen.getByRole('button', { name: 'Change password' }));
    expect(navigation.navigate).toHaveBeenLastCalledWith('ChangePassword');
  });

  // Check that the My claims button opens the claims list.
  test('the "My claims" button opens the list of my claims', async () => {
    const navigation = await show(ProfileScreen);
    await waitFor(() => expect(screen.getByRole('button', { name: 'My claims' })).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: 'My claims' }));
    expect(navigation.navigate).toHaveBeenLastCalledWith('MyClaims');
  });

  // Check that it shows the server address in use.
  test('shows the server address the app is using', async () => {
    await show(ProfileScreen);
    await waitFor(() => expect(screen.getByLabelText('Server: http://fake.server/api/v1')).toBeOnTheScreen());
  });

  // Check that Check connection says Connected when the server and its database answer.
  test('"Check connection" says Connected when the server and its database answer', async () => {
    await show(ProfileScreen);
    await fireEvent.press(await screen.findByRole('button', { name: 'Check connection' }));
    await waitFor(() => expect(screen.getByText('Connected. The server is running and its database is connected.')).toBeOnTheScreen());
    expect(fakeServer.requests[fakeServer.requests.length - 1]).toMatchObject({ method: 'GET', path: '/health' });
    expect(fakeServer.requests[fakeServer.requests.length - 1].headers.Authorization).toBeUndefined();
  });

  // Check that it explains plainly when the server cannot be reached.
  test('"Check connection" explains it plainly when the server cannot be reached', async () => {
    await show(ProfileScreen);
    await screen.findByRole('button', { name: 'Check connection' });
    fakeServer.behaviour.offline = true;
    await fireEvent.press(screen.getByRole('button', { name: 'Check connection' }));
    await waitFor(() => expect(screen.getByRole('alert')).toBeOnTheScreen());
    expect(screen.getByText(/Could not reach the server.*same Wi-Fi/)).toBeOnTheScreen();
  });

  // Check that it notices a server whose database is down.
  test('"Check connection" notices a server whose database is down', async () => {
    await show(ProfileScreen);
    await screen.findByRole('button', { name: 'Check connection' });
    fakeServer.behaviour.rawReply = { ok: true, status: 200, headers: { get: () => null }, text: async () => JSON.stringify({ success: true, data: { status: 'ok', database: 'disconnected' } }) };
    await fireEvent.press(screen.getByRole('button', { name: 'Check connection' }));
    await waitFor(() => expect(screen.getByText(/its database is not connected/)).toBeOnTheScreen());
  });
});

// Tests for the Edit profile screen.
describe('Edit profile', () => {
  // Check that it opens with your current details.
  test('opens with your current details', async () => {
    await show(EditProfileScreen);
    await waitFor(() => expect(screen.getByLabelText('Full name')).toBeOnTheScreen());
    expect(screen.getByLabelText('Full name').props.value).toBe('Amina Yusuf');
    expect(screen.getByLabelText('Phone number (optional)').props.value).toBe('');
    expect(screen.getByRole('button', { name: 'In the app, selected' })).toBeOnTheScreen();
    expect(screen.getByText('Signed in as amina.yusuf@example.com')).toBeOnTheScreen();
  });

  // Check that it says who can see the phone number.
  test('says who can see the phone number', async () => {
    await show(EditProfileScreen);
    expect(await screen.findByText('Only administrators can see this. It is never shown to other users.')).toBeOnTheScreen();
  });

  // Check that a bad name or phone number is explained and nothing is sent.
  test('a bad name or phone number is explained and nothing is sent', async () => {
    await show(EditProfileScreen);
    await fireEvent.changeText(await screen.findByLabelText('Full name'), 'A');
    await fireEvent.changeText(screen.getByLabelText('Phone number (optional)'), 'abc');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    expect(screen.getByText('Name must be at least 2 characters.')).toBeOnTheScreen();
    expect(screen.getByText('Enter a phone number of 7 to 20 digits (you may use + - ( ) and spaces).')).toBeOnTheScreen();
    expect(patched()).toHaveLength(0);
  });

  // Check that saving with nothing changed says so and sends nothing.
  test('saving with nothing changed says so and sends nothing', async () => {
    const navigation = await show(EditProfileScreen);
    await fireEvent.press(await screen.findByRole('button', { name: 'Save changes' }));
    expect(screen.getByText('Nothing has changed yet.')).toBeOnTheScreen();
    expect(patched()).toHaveLength(0);
    expect(navigation.goBack).not.toHaveBeenCalled();
  });

  // Check that it sends only what changed, shows the new details and goes back.
  test('sends ONLY what changed, shows the new details, and goes back', async () => {
    const navigation = await show(EditProfileScreen);
    await fireEvent.changeText(await screen.findByLabelText('Phone number (optional)'), ' +234 801 234 5678 ');
    await fireEvent.press(screen.getByRole('button', { name: 'Email' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
    expect(lastPatch()).toMatchObject({ path: '/users/me', body: { phoneNumber: '+234 801 234 5678', contactPreference: 'EMAIL' } });
    expect(Object.keys(lastPatch().body).sort()).toEqual(['contactPreference', 'phoneNumber']);
    expect(fakeServer.users[0]).toMatchObject({ phoneNumber: '+234 801 234 5678', contactPreference: 'EMAIL', fullName: 'Amina Yusuf' });
  });

  // Check that the new details appear on the Profile screen at once.
  test('the new details appear on the Profile screen straight away', async () => {
    SecureStore.__box.set('findit.token', 'test-token');
    function Both({ navigation }) {
      return (
        <>
          <ProfileScreen navigation={navigation} />
          <EditProfileScreen navigation={navigation} />
        </>
      );
    }
    await render(
      <AuthProvider>
        <SignedIn>
          <Both navigation={makeNavigation()} />
        </SignedIn>
      </AuthProvider>
    );
    await fireEvent.changeText(await screen.findByLabelText('Full name'), 'Amina Yetunde Yusuf');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(screen.getByText('Amina Yetunde Yusuf')).toBeOnTheScreen());
  });

  // Check that an emptied phone number is sent as null.
  test('an emptied phone number is sent as null, meaning "remove it"', async () => {
    fakeServer.users[0].phoneNumber = '+234 801 234 5678';
    const navigation = await show(EditProfileScreen);
    await fireEvent.changeText(await screen.findByLabelText('Phone number (optional)'), '');
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(navigation.goBack).toHaveBeenCalled());
    expect(lastPatch().body).toEqual({ phoneNumber: null });
  });

  // Check that a refusal from the server is shown and nothing is lost.
  test('a refusal from the server is shown, and nothing is lost', async () => {
    const navigation = await show(EditProfileScreen);
    await fireEvent.changeText(await screen.findByLabelText('Full name'), 'Amina Y');
    fakeServer.behaviour.offline = true;
    await fireEvent.press(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(screen.getByText(/Could not reach the server/)).toBeOnTheScreen());
    expect(screen.getByLabelText('Full name').props.value).toBe('Amina Y');
    expect(navigation.goBack).not.toHaveBeenCalled();
  });
});

// Tests for the Change password screen.
describe('Change password', () => {
  // A helper that fills the three password boxes.
  const fill = async (current, next, again) => {
    await fireEvent.changeText(screen.getByLabelText('Current password'), current);
    await fireEvent.changeText(screen.getByLabelText('New password'), next);
    await fireEvent.changeText(screen.getByLabelText('Type the new password again'), again);
    await fireEvent.press(screen.getByRole('button', { name: 'Change password' }));
  };

  // Check that it explains each mistake and sends nothing.
  test('explains each mistake and sends nothing', async () => {
    await show(ChangePasswordScreen);
    await fill('', 'short', 'different');
    expect(screen.getByText('Enter your password.')).toBeOnTheScreen();
    expect(screen.getByText('Password must be at least 8 characters.')).toBeOnTheScreen();
    expect(screen.getByText('The two new passwords do not match.')).toBeOnTheScreen();
    expect(patched()).toHaveLength(0);
  });

  // Check that a new password equal to the current one is refused before sending.
  test('a new password the same as the current one is refused before sending', async () => {
    await show(ChangePasswordScreen);
    await fill('Sunrise2026', 'Sunrise2026', 'Sunrise2026');
    expect(screen.getByText('The new password must be different from the current one.')).toBeOnTheScreen();
    expect(patched()).toHaveLength(0);
  });

  // Check that a wrong current password is shown under that box, from the server.
  test('a wrong current password is shown under that box, from the server', async () => {
    await show(ChangePasswordScreen);
    await fill('NotMyPassword1', 'Moonrise2027', 'Moonrise2027');
    await waitFor(() => expect(screen.getByText('Current password is incorrect.')).toBeOnTheScreen());
    expect(fakeServer.users[0].password).toBe('Sunrise2026');
  });

  // Check that a good change sends the two passwords, tells you and goes back.
  test('a good change sends the two passwords (never the "again" box), tells you, and goes back', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const navigation = await show(ChangePasswordScreen);
    await fill('Sunrise2026', 'Moonrise2027', 'Moonrise2027');
    await waitFor(() => expect(alert).toHaveBeenCalled());
    expect(lastPatch()).toMatchObject({ path: '/users/me/password', body: { currentPassword: 'Sunrise2026', newPassword: 'Moonrise2027' } });
    expect(fakeServer.users[0].password).toBe('Moonrise2027');
    expect(alert.mock.calls[0][0]).toBe('Password changed');
    await act(async () => alert.mock.calls[0][2][0].onPress());
    expect(navigation.goBack).toHaveBeenCalled();
  });
});
