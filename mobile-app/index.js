// Load the function that registers the app with Expo.
import { registerRootComponent } from 'expo';

// Load the app's top-level component.
import App from './App';

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
registerRootComponent(App);
