// A stand-in for the `navigation` object every screen receives.
export const makeNavigation = () => ({
  // Record where the screen goes.
  navigate: jest.fn(),
  // Record going back.
  goBack: jest.fn(),
  // Record replacing the screen with another.
  replace: jest.fn(),
  // Record listeners and return a function that removes them.
  addListener: jest.fn(() => () => {}),
});

/** Calls the function a screen registered for an event such as 'focus'. */
export const fire = (navigation, event) => {
  // Call every handler that was registered for this event.
  for (const [name, handler] of navigation.addListener.mock.calls) if (name === event) handler();
};
