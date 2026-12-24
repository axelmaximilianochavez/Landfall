// Stands in for the few parts of react-native that lib/ uses.
export const Platform = { OS: 'android', constants: { Release: '16', Model: 'Pixel 9 Pro' } };
export const AppState = { currentState: 'background', addEventListener: () => ({ remove() {} }) };
