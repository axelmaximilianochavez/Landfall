// Stands in for the few parts of react-native that lib/ uses.
export const Platform = { OS: 'android' };
export const AppState = { currentState: 'background', addEventListener: () => ({ remove() {} }) };
