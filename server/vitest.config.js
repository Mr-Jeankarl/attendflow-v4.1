import { defineConfig } from 'vitest/config';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';

export default defineConfig(async () => {
  const migrations = await readD1Migrations('./migrations');
  return {
    plugins: [cloudflareTest({
      wrangler: { configPath: './wrangler.toml' },
      miniflare: { bindings: { TEST_MIGRATIONS: migrations, ALLOWED_ORIGINS: 'https://app.test', SUPER_ADMIN_BOOTSTRAP_SECRET: 'test-only-bootstrap-secret-with-more-than-32-characters',
        // Les tests supposent un serveur sans notifications push : des clés VAPID présentes dans un
        // .dev.vars local ne doivent pas changer leur résultat.
        VAPID_PUBLIC_KEY: '', VAPID_PRIVATE_JWK: '', VAPID_SUBJECT: '',
        GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '', RESEND_API_KEY: '', EMAIL_FROM: '' } },
    })],
    test: { setupFiles: ['./test/apply-migrations.js'], testTimeout: 30000 },
  };
});
