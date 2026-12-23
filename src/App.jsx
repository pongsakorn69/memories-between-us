import React, { useState } from 'react';
import { SurveyFlow } from './components/SurveyFlow';
import { AdminDashboard } from './components/AdminDashboard';

export default function App() {
  const [view, setView] = useState(() =>
    window.location.hash === '#admin' ? 'admin' : 'survey'
  );

  const openAdmin = () => {
    window.location.hash = 'admin';
    setView('admin');
  };

  const openSurvey = () => {
    window.location.hash = '';
    setView('survey');
  };

  if (view === 'admin') {
    return <AdminDashboard onBackToSurvey={openSurvey} />;
  }

  return <SurveyFlow onOpenAdmin={openAdmin} />;
}
