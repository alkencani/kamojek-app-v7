import { a as WebPlugin, i as BiometryType, r as AuthenticationStrength } from "./index-hGy2aMFp.js";
// node_modules/@capgo/capacitor-native-biometric/dist/esm/web.js
var NativeBiometricWeb = class extends WebPlugin {
	constructor() {
		super();
	}
	isAvailable() {
		return Promise.resolve({
			isAvailable: false,
			authenticationStrength: AuthenticationStrength.NONE,
			biometryType: BiometryType.NONE,
			deviceIsSecure: false,
			strongBiometryIsAvailable: false
		});
	}
	async addListener(_eventName, _listener) {
		return { remove: async () => {} };
	}
	verifyIdentity(_options) {
		console.log("verifyIdentity", _options);
		throw new Error("Biometric authentication is not available on web platform.");
	}
	getCredentials(_options) {
		console.log("getCredentials", _options);
		throw new Error("Credential storage is not available on web platform.");
	}
	setCredentials(_options) {
		console.log("setCredentials", _options);
		throw new Error("Credential storage is not available on web platform.");
	}
	deleteCredentials(_options) {
		console.log("deleteCredentials", _options);
		throw new Error("Credential storage is not available on web platform.");
	}
	isCredentialsSaved(_options) {
		console.log("isCredentialsSaved", _options);
		return Promise.resolve({ isSaved: false });
	}
	async getPluginVersion() {
		return { version: "web" };
	}
};
export { NativeBiometricWeb };
