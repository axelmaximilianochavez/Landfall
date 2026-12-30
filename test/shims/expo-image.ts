// Stands in for expo-image: which pictures are on the phone.
export const saved = new Set<string>();

export const Image = { getCachePathAsync: async (uri: string) => (saved.has(uri) ? `/cache/${uri}` : null) };
