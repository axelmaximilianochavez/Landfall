// Stands in for the phone's encrypted storage: a map in memory, with the same rule for keys.
export const values = new Map<string, string>();
export const broken = { read: false, write: false };

function check(key: string, isBroken = false) {
  if (!/^[\w.-]+$/.test(key)) throw new Error(`Invalid key: ${key}`);
  if (isBroken) throw new Error('Could not use the key of this phone');
}

export async function getItemAsync(key: string) {
  check(key, broken.read);
  return values.get(key) ?? null;
}
export async function setItemAsync(key: string, value: string) {
  check(key, broken.write);
  values.set(key, value);
}
export async function deleteItemAsync(key: string) {
  check(key);
  values.delete(key);
}
