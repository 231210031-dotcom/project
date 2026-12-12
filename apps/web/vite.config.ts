import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({ plugins: [react()], server: { proxy: { '/api': 'http://localhost:4000', '/supplierA': 'http://localhost:4000', '/supplierB': 'http://localhost:4000' } } });
