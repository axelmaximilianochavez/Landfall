import * as Application from 'expo-application';
import Constants from 'expo-constants';

/** "1.0.0 (build 7)". EAS gives every build the next number (eas.json). */
export function appVersion() {
  const version = Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '';
  const build = Application.nativeBuildVersion;
  return build ? `${version} (build ${build})` : version;
}
