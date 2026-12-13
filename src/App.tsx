import { useState } from 'react';
import { HomeScreen } from './components/HomeScreen';
import { VoiceAssistantScreen } from './components/VoiceAssistantScreen';
import type { LanguageCode } from './types/khetsaathi';

export function App() {
  const [screen, setScreen] = useState<'home' | 'voice'>('home');
  const [language, setLanguage] = useState<LanguageCode>('hi');
  const [initialIntent, setInitialIntent] = useState<'new_claim' | 'check_status'>('new_claim');

  const handleStartVoice = (intent: 'new_claim' | 'check_status' = 'new_claim') => {
    setInitialIntent(intent);
    setScreen('voice');
  };

  if (screen === 'home') {
    return (
      <HomeScreen
        language={language}
        onLanguageChange={setLanguage}
        onStartVoiceAssistant={handleStartVoice}
      />
    );
  }

  return (
    <VoiceAssistantScreen
      language={language}
      onLanguageChange={setLanguage}
      initialIntent={initialIntent}
      autoStart
      onBackHome={() => setScreen('home')}
    />
  );
}

export default App;
