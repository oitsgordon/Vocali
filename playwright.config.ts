import { defineConfig, devices } from "@playwright/test";

// End-to-end tests run against a production build in local test mode:
// fake sign-in, fake purchases, fake transcription and a fake microphone.
// Run with: npm run test:e2e
const port = 3210;
const testEnv = {
  NEXT_PUBLIC_VOCALI_TEST_MODE: "true",
  NEXT_PUBLIC_ACCESS_GATE_ENABLED: "true",
  NEXT_PUBLIC_SUPABASE_URL: "https://test.supabase.invalid",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "test-anon-key",
};

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"]],
  use: {
    ...devices["iPhone 13"],
    defaultBrowserType: "chromium",
    baseURL: `http://localhost:${port}`,
    permissions: ["microphone"],
    launchOptions: {
      args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
    },
    trace: "retain-on-failure",
  },
  webServer: {
    command: `npx next build && npx next start -p ${port}`,
    url: `http://localhost:${port}`,
    env: testEnv,
    timeout: 240_000,
    reuseExistingServer: true,
  },
});
