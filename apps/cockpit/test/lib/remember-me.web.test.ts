import {
  clearRememberMePreferences,
  cockpitTokenStorage,
  loadRememberMePreferences,
  saveRememberMeFlag,
  saveRememberedMobile,
} from '../../src/lib/remember-me';

let mockInElectron = false;
jest.mock('../../src/lib/cockpit-environment', () => ({
  getCockpitCapabilities: () => ({ nativeWindow: mockInElectron ? {} : undefined }),
}));

const KEY = 'acc.accessToken';

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  mockInElectron = false;
});

describe('cockpit token storage', () => {
  it('checked: tokens go to localStorage', async () => {
    saveRememberMeFlag(true);
    await cockpitTokenStorage.set(KEY, 'a');
    expect(localStorage.getItem(KEY)).toBe('a');
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });

  it('unchecked: tokens go to sessionStorage and leave localStorage', async () => {
    localStorage.setItem(KEY, 'old');
    saveRememberMeFlag(false);
    await cockpitTokenStorage.set(KEY, 'b');
    expect(sessionStorage.getItem(KEY)).toBe('b');
    expect(localStorage.getItem(KEY)).toBeNull();
  });

  it('reads a session the old site left in localStorage', async () => {
    localStorage.setItem(KEY, 'legacy');
    await expect(cockpitTokenStorage.get(KEY)).resolves.toBe('legacy');
  });

  it('Electron always persists, whatever the flag', async () => {
    mockInElectron = true;
    saveRememberMeFlag(false);
    await cockpitTokenStorage.set(KEY, 'c');
    expect(localStorage.getItem(KEY)).toBe('c');
  });

  it('clear removes both copies', async () => {
    localStorage.setItem(KEY, 'x');
    sessionStorage.setItem(KEY, 'y');
    await cockpitTokenStorage.clear(KEY);
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });
});

describe('remember-me preferences (old keys)', () => {
  it('prefills the remembered 10-digit number', () => {
    saveRememberedMobile('5555560001');
    expect(loadRememberMePreferences()).toEqual({ rememberMe: true, mobileNumber: '5555560001' });
  });

  it('accepts an old +1 number', () => {
    localStorage.setItem('acc.rememberMe', '1');
    localStorage.setItem('acc.rememberedMobile', '+15555560001');
    expect(loadRememberMePreferences().mobileNumber).toBe('5555560001');
  });

  it('unchecking or logging out forgets the number', () => {
    saveRememberedMobile('5555560001');
    saveRememberMeFlag(false);
    expect(loadRememberMePreferences()).toEqual({ rememberMe: false, mobileNumber: null });
    saveRememberedMobile('5555560001');
    clearRememberMePreferences();
    expect(localStorage.getItem('acc.rememberMe')).toBeNull();
  });
});
