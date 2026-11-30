import { SERVER_PORT, getApiUrl, isTunnelHost } from '../src/api/config';

describe('getApiUrl', () => {
  test('an address set in EXPO_PUBLIC_API_URL wins, tidied up', () => {
    expect(getApiUrl({ fixed: 'http://192.168.0.50:4000/api/v1' })).toBe('http://192.168.0.50:4000/api/v1');
    expect(getApiUrl({ fixed: '  http://192.168.0.50:4000/api/v1/  ' })).toBe('http://192.168.0.50:4000/api/v1');
    expect(getApiUrl({ fixed: 'https://findit.example.com/api/v1///' })).toBe('https://findit.example.com/api/v1');
  });
  test('without one, it uses the computer that is serving the app, on port 4000', () => {
    expect(getApiUrl({ fixed: '', constants: { expoConfig: { hostUri: '192.168.0.197:8081' } } })).toBe('http://192.168.0.197:4000/api/v1');
    expect(getApiUrl({ fixed: undefined, constants: { expoConfig: { hostUri: '10.128.1.226:8081' } } })).toBe('http://10.128.1.226:4000/api/v1');
  });
  test('an older way Expo reports the address still works', () => {
    expect(getApiUrl({ fixed: '', constants: { expoGoConfig: { debuggerHost: '192.168.1.9:8081' } } })).toBe('http://192.168.1.9:4000/api/v1');
  });
  test('with nothing to go on: localhost', () => {
    expect(getApiUrl({ fixed: '', constants: {} })).toBe(`http://localhost:${SERVER_PORT}/api/v1`);
    expect(getApiUrl({ fixed: '   ', constants: null })).toBe('http://localhost:4000/api/v1');
  });
  test('a blank setting is ignored, not used as an address', () => {
    expect(getApiUrl({ fixed: '   ', constants: { expoConfig: { hostUri: '192.168.0.2:8081' } } })).toBe('http://192.168.0.2:4000/api/v1');
  });
});

describe('isTunnelHost', () => {
  test('spots a tunnel, where the laptop\'s own address is not available', () => {
    expect(isTunnelHost({ expoConfig: { hostUri: 'abc-123.exp.direct:80' } })).toBe(true);
    expect(isTunnelHost({ expoConfig: { hostUri: 'abc.ngrok-free.app' } })).toBe(true);
  });
  test('an ordinary address is not a tunnel', () => {
    expect(isTunnelHost({ expoConfig: { hostUri: '192.168.0.197:8081' } })).toBe(false);
    expect(isTunnelHost({})).toBe(false);
    expect(isTunnelHost(null)).toBe(false);
  });
});
