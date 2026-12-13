import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth, type User } from 'firebase/auth';
import {
  AgentPlatformBackend,
  GoogleAIBackend,
  ResponseModality,
  getAI,
  getLiveGenerativeModel,
  type AI,
  type FunctionDeclaration,
  type LiveGenerativeModel,
} from 'firebase/ai';
import { ACTIVE_AI_CONFIG, KHETSAATHI_SYSTEM_INSTRUCTION } from '../config/aiConfig';
import type { LanguageCode } from '../types/khetsaathi';

/**
 * Public Firebase Web configuration. Reads Vite env vars first and falls back to
 * the public Firebase Web App config so static hosts (Netlify / Firebase Hosting)
 * work out of the box without bundling any private or Gemini API keys.
 */
export const firebasePublicConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    'AIzaSyCGrtlt9XlwqrwL0_8oQQZGi9iqLksfSQM',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    'khet-saathi-516805.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'khet-saathi-516805',
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    'khet-saathi-516805.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1018253816416',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    '1:1018253816416:web:b941a538bf6dfbbb3d4905',
};

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebasePublicConfig.apiKey &&
      firebasePublicConfig.projectId &&
      firebasePublicConfig.appId
  );
}

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedAI: AI | null = null;

export function getFirebaseAppInstance(): FirebaseApp {
  if (!isFirebaseConfigured()) {
    throw new Error(
      'Firebase config is missing. Set VITE_FIREBASE_API_KEY, VITE_FIREBASE_PROJECT_ID, and VITE_FIREBASE_APP_ID.'
    );
  }
  if (!cachedApp) {
    cachedApp =
      getApps().length > 0 ? getApps()[0] : initializeApp(firebasePublicConfig);
  }
  return cachedApp;
}

export async function ensureAnonymousAuth(): Promise<User> {
  const app = getFirebaseAppInstance();
  if (!cachedAuth) {
    cachedAuth = getAuth(app);
  }
  if (cachedAuth.currentUser) {
    return cachedAuth.currentUser;
  }
  const credential = await signInAnonymously(cachedAuth);
  return credential.user;
}

export function getFirebaseAIInstance(): AI {
  if (cachedAI) {
    return cachedAI;
  }
  const app = getFirebaseAppInstance();
  const backend =
    ACTIVE_AI_CONFIG.backendType === 'agent_platform'
      ? new AgentPlatformBackend(ACTIVE_AI_CONFIG.location ?? 'us-central1')
      : new GoogleAIBackend();

  cachedAI = getAI(app, { backend });
  return cachedAI;
}

const LANGUAGE_NAME: Record<LanguageCode, string> = {
  en: 'English',
  hi: 'Hindi (spoken Hindi)',
  mr: 'Marathi (spoken Marathi)',
};

export function createKhetSaathiLiveModel(
  language: LanguageCode,
  functionDeclarations: FunctionDeclaration[]
): LiveGenerativeModel {
  const ai = getFirebaseAIInstance();
  const systemInstructionWithLanguage = `${KHETSAATHI_SYSTEM_INSTRUCTION}\n\nSelected language right now: ${LANGUAGE_NAME[language]}. Greet the farmer briefly and ask for their full name (farmer_name) first.`;

  return getLiveGenerativeModel(ai, {
    model: ACTIVE_AI_CONFIG.modelId,
    systemInstruction: systemInstructionWithLanguage,
    generationConfig: {
      responseModalities: [ResponseModality.AUDIO],
      inputAudioTranscription: {},
      outputAudioTranscription: {},
    },
    tools: [
      {
        functionDeclarations,
      },
    ],
  });
}
