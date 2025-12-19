
import React, { useState } from 'react';
import Layout from './components/Layout';
import Dashboard from './components/Dashboard';
import ChatAssistant from './components/ChatAssistant';
import LiveVoice from './components/LiveVoice';
import SymptomChecker from './components/SymptomChecker';
import { AppView } from './types';

const App: React.FC = () => {
  const [activeView, setActiveView] = useState<AppView>(AppView.DASHBOARD);

  const renderView = () => {
    switch (activeView) {
      case AppView.DASHBOARD:
        return <Dashboard />;
      case AppView.CHAT:
        return <ChatAssistant />;
      case AppView.LIVE_VOICE:
        return <LiveVoice />;
      case AppView.SYMPTOMS:
        return <SymptomChecker />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <Layout activeView={activeView} setView={setActiveView}>
      {renderView()}
    </Layout>
  );
};

export default App;
