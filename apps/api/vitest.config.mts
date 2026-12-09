import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgres://uxr:uxr_dev_password@localhost:5433/uxr_test',
      JWT_SECRET: 'test-secret-test-secret-test-secret-123',
      OTP_DEV_ECHO: 'true',
    },
    globalSetup: './test/global-setup.ts',
    fileParallelism: false,
    testTimeout: 20000,
  },
});
