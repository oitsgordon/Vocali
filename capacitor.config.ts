import type { CapacitorConfig } from "@capacitor/cli";

const serverUrl =
  process.env.CAPACITOR_SERVER_URL ?? "https://vocali-zeta.vercel.app/";

const config: CapacitorConfig = {
  appId: "com.vocali.app",
  appName: "Vocali",
  webDir: "public",
  server: {
    url: serverUrl,
    cleartext: false,
  },
  ios: {
    allowsLinkPreview: false,
    // Cream behind the web view, so there is no white flash before the
    // page paints.
    backgroundColor: "#fff8ec",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 600,
      launchFadeOutDuration: 250,
      backgroundColor: "#fff8ec",
      showSpinner: false,
    },
    SocialLogin: {
      providers: {
        apple: true,
        facebook: false,
        google: false,
        twitter: false,
      },
    },
  },
};

export default config;
