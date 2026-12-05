// Tests for photos in the app: the size helper, the upload call, the photo field, and where photos show.

// Load the testing tools.
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
// Load the pretend picker from the test setup.
import * as ImagePicker from 'expo-image-picker';
// Load what is being tested.
import PhotoField, { MAX_PHOTOS } from '../src/components/PhotoField';
// The card that shows one report.
import ItemCard from '../src/components/ItemCard';
// The screen that shows one report.
import ItemDetailsScreen from '../src/screens/ItemDetailsScreen';
// The helper that makes a smaller photo address.
import { resizedPhotoUrl } from '../src/utils/photos';
// The call that sends a photo.
import { uploadPhoto } from '../src/api/uploadApi';
// The calls about reports.
import * as itemsApi from '../src/api/itemsApi';
// The error type the server's refusals become.
import { ApiError } from '../src/api/ApiError';
// The pretend navigation the screens are given.
import { makeNavigation } from './helpers/navigation';

// One stored photo, as the server returns it.
const photo = (n) => ({ url: `https://res.cloudinary.com/demo/image/upload/v1/findit/items/p${n}.jpg`, publicId: `findit/items/p${n}` });
// What the camera or gallery returns when the person picks a photo.
const picked = { canceled: false, assets: [{ uri: 'file:///cache/photo.jpg', fileName: 'photo.jpg', mimeType: 'image/jpeg' }] };

// Before each test, the pretend picker starts with "nothing picked" and the camera allowed.
beforeEach(() => {
  ImagePicker.__next({ canceled: true, assets: [] });
  ImagePicker.__cameraAllowed(true);
  jest.clearAllMocks();
});

// The size helper.
describe('resizedPhotoUrl', () => {
  // A Cloudinary address gets a width in it.
  test('adds the width to a Cloudinary address and leaves other addresses alone', () => {
    expect(resizedPhotoUrl(photo(1).url, 240)).toBe('https://res.cloudinary.com/demo/image/upload/w_240,c_limit,q_auto,f_auto/v1/findit/items/p1.jpg');
    expect(resizedPhotoUrl('https://example.com/a.jpg', 240)).toBe('https://example.com/a.jpg');
    expect(resizedPhotoUrl(null, 240)).toBeNull();
  });
});

// Sending a photo to the server.
describe('uploadPhoto', () => {
  // The request is a form with the photo and its purpose, and the answer is trimmed to what a report needs.
  test('sends the photo as a form with its purpose and returns the stored address', async () => {
    // Watch what is added to the form (the test environment's own FormData cannot hold a phone file).
    const added = [];
    // The real append, so the form still gets filled in and the pretend server sees the photo.
    const realAppend = FormData.prototype.append;
    const append = jest.spyOn(FormData.prototype, 'append').mockImplementation(function record(name, value) {
      added.push([name, value]);
      return realAppend.call(this, name, value);
    });
    // Always put things back, even if the upload fails.
    let stored;
    try {
      stored = await uploadPhoto(picked.assets[0]);
    } finally {
      append.mockRestore();
    }
    expect(stored).toEqual({ url: expect.stringContaining('/findit/items/fake1.jpg'), publicId: 'findit/items/fake1' });
    // The photo is wrapped in Expo's File helper (a plain { uri, name, type } is refused by Expo's network call).
    expect(added.map(([name]) => name)).toEqual(['purpose', 'image']);
    expect(added[0]).toEqual(['purpose', 'ITEM']);
    expect(added[1][1]).toBeInstanceOf(require('expo-file-system').File);
    expect(added[1][1].uri).toBe('file:///cache/photo.jpg');
    const sent = global.fakeServer.requests.find((request) => request.path === '/uploads/images');
    expect(sent.method).toBe('POST');
    expect(sent.headers.Authorization).toBe('Bearer test-token');
    expect(sent.headers['Content-Type']).toBeUndefined();
  });

  // The bug found on the owner's phone: the old shortcut for a phone file is refused by Expo's network call.
  test('a plain { uri, name, type } part is refused before anything is sent, and shows as "could not reach the server"', async () => {
    // Build a form the old way.
    const form = new FormData();
    // The old shortcut for a phone file.
    form.append('image', { uri: 'file:///cache/photo.jpg', name: 'photo.jpg', type: 'image/jpeg' });
    // Send it.
    await expect(require('../src/api/client').postForm('/uploads/images', form)).rejects.toMatchObject({ code: 'NETWORK' });
    // Nothing reached the server.
    expect(global.fakeServer.requests.find((request) => request.path === '/uploads/images')).toBeUndefined();
  });

  // The server's own message comes through.
  test('passes on the server\'s reason when the upload is refused', async () => {
    global.fakeServer.behaviour.rawReply = { ok: false, status: 503, headers: { get: () => null }, text: async () => JSON.stringify({ success: false, error: { code: 'UPLOADS_UNAVAILABLE', message: 'Photo upload is not set up on this server.' } }) };
    await expect(uploadPhoto(picked.assets[0])).rejects.toMatchObject({ status: 503, code: 'UPLOADS_UNAVAILABLE' });
  });
});

// The photo part of the form.
describe('PhotoField', () => {
  // Show the field and keep a spy on what it tells the form.
  const show = async (photos = []) => {
    const onChange = jest.fn();
    await render(<PhotoField photos={photos} onChange={onChange} />);
    return onChange;
  };

  // Take a photo with the camera.
  test('takes a photo, uploads it and hands the stored address to the form', async () => {
    ImagePicker.__next(picked);
    const onChange = await show([photo(1)]);
    await fireEvent.press(screen.getByRole('button', { name: 'Take photo' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(ImagePicker.requestCameraPermissionsAsync).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith([photo(1), { url: expect.stringContaining('fake1.jpg'), publicId: 'findit/items/fake1' }]);
  });

  // Choose a photo from the gallery.
  test('chooses a photo from the gallery without asking for the camera', async () => {
    ImagePicker.__next(picked);
    const onChange = await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Choose from gallery' }));
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(ImagePicker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1);
  });

  // The person says no to the camera.
  test('explains what to do when the camera permission is refused, and opens nothing', async () => {
    ImagePicker.__cameraAllowed(false);
    const onChange = await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Take photo' }));
    expect(await screen.findByText(/needs permission to use the camera/)).toBeOnTheScreen();
    expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  // The person closes the camera without taking anything.
  test('does nothing when the picker is closed without a photo', async () => {
    const onChange = await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Take photo' }));
    await waitFor(() => expect(ImagePicker.launchCameraAsync).toHaveBeenCalled());
    expect(onChange).not.toHaveBeenCalled();
    expect(global.fakeServer.requests.some((request) => request.path === '/uploads/images')).toBe(false);
  });

  // The upload fails, so the person is told and the form is left alone.
  test('shows the reason when the upload fails and does not add the photo', async () => {
    ImagePicker.__next(picked);
    jest.spyOn(require('../src/api/uploadApi'), 'uploadPhoto').mockRejectedValueOnce(new ApiError('That photo is too large. Please choose one under 5 MB.', { status: 413 }));
    const onChange = await show();
    await fireEvent.press(screen.getByRole('button', { name: 'Take photo' }));
    expect(await screen.findByText('That photo is too large. Please choose one under 5 MB.')).toBeOnTheScreen();
    expect(onChange).not.toHaveBeenCalled();
  });

  // Removing a photo.
  test('removes a photo from the list', async () => {
    const onChange = await show([photo(1), photo(2)]);
    await fireEvent.press(screen.getByRole('button', { name: 'Remove photo 1' }));
    expect(onChange).toHaveBeenCalledWith([photo(2)]);
  });

  // The limit.
  test(`stops offering buttons at ${MAX_PHOTOS} photos`, async () => {
    await show([photo(1), photo(2), photo(3)]);
    expect(screen.queryByRole('button', { name: 'Take photo' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Choose from gallery' })).toBeNull();
    expect(screen.getByText(/most photos allowed/)).toBeOnTheScreen();
  });
});

// Where photos show.
describe('showing photos', () => {
  // A report card.
  const CARD = { id: 'a1', reportType: 'FOUND', title: 'Blue flask', category: 'OTHER', colour: 'BLUE', generalLocation: 'LIBRARY', locationDetail: null, dateOccurred: '2026-11-24T00:00:00.000Z', status: 'OPEN', image: null, isMine: false, createdAt: '2026-11-24T10:00:00.000Z' };

  // The list card shows the photo when there is one.
  test('a list card shows its photo', async () => {
    await render(<ItemCard item={{ ...CARD, image: { url: 'https://res.cloudinary.com/demo/image/upload/w_480/p1.jpg' } }} zones={[]} />);
    expect(screen.getByTestId('card-photo').props.source).toEqual({ uri: 'https://res.cloudinary.com/demo/image/upload/w_480/p1.jpg' });
  });

  // Without a photo the card keeps the category picture.
  test('a list card without a photo shows no picture box', async () => {
    await render(<ItemCard item={CARD} zones={[]} />);
    expect(screen.queryByTestId('card-photo')).toBeNull();
  });

  // The details screen shows every photo, from the real client code through the pretend server.
  test('the details screen shows the report\'s photos at a larger size', async () => {
    const made = await itemsApi.createItem({
      reportType: 'LOST', title: 'Photographed umbrella', category: 'OTHER', colour: 'RED', description: 'A red umbrella with a wooden handle.',
      generalLocation: 'LIBRARY', dateOccurred: '2026-11-24', images: [photo(1), photo(2)],
    });
    await render(<ItemDetailsScreen navigation={makeNavigation()} route={{ params: { id: made.id } }} />);
    expect(await screen.findByLabelText('Photo 1 of 2')).toBeOnTheScreen();
    expect(screen.getByLabelText('Photo 2 of 2').props.source).toEqual({ uri: expect.stringContaining('w_900') });
  });
});
