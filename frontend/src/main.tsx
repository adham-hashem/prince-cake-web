// In src/main.tsx

import React from 'react';
import ReactDOM from 'react-dom/client';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { Analytics } from '@vercel/analytics/react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import App from './App';
import './index.css'; // Assuming you have a main css file

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

const application = <>
  <App />
  <Analytics />
  <SpeedInsights />
</>;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {googleClientId ? <GoogleOAuthProvider clientId={googleClientId}>{application}</GoogleOAuthProvider> : application}
  </React.StrictMode>
);
