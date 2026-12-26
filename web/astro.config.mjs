import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  integrations: [react()],
  build: { format: 'file' },
  security: { csp: { directives: ["default-src 'self'", "img-src 'self' data: https://res.cloudinary.com", "font-src 'self' data:", "connect-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"] } },
  devToolbar: { enabled: false },
  // Em desenvolvimento, as contas e o login vêm do servidor em C#.
  vite: { server: { proxy: { '/api': 'http://localhost:5180' } } },
});
