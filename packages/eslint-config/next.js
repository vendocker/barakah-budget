import nextVitals from 'eslint-config-next/core-web-vitals';
import prettier from 'eslint-config-prettier';
import base from './base.js';

export default [...base, ...nextVitals, prettier];
