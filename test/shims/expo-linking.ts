// Test stand-in for expo-linking: the last link Android gave the app.
let url: string | null = null;

export const setLinkingURL = (next: string | null) => {
  url = next;
};
export const getLinkingURL = () => url;
export const clearInitialURL = () => {
  url = null;
};
