import React, { useState } from 'react';
import Layout from './components/Layout';
import Library from './components/Library';
import Studio from './components/Studio';
import Orchestrator from './components/Orchestrator';

export default function App() {
  const [activePage, setActivePage] = useState('library');

  const renderPage = () => {
    switch (activePage) {
      case 'library':
        return <Library onProjectClick={() => setActivePage('studio')} />;
      case 'studio':
        return <Studio />;
      case 'orchestrator':
        return <Orchestrator />;
      default:
        return <Library onProjectClick={() => setActivePage('studio')} />;
    }
  };

  return (
    <Layout activePage={activePage} setActivePage={setActivePage}>
      {renderPage()}
    </Layout>
  );
}
