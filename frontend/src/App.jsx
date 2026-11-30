import { useState } from 'react';
import Login from './Login';
import Register from './Register';
import Dashboard from './Dashboard';

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [view, setView] = useState('login'); // 'login' or 'register'

  const handleLogin = (newToken) => setToken(newToken);

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
  };

  const handleRegister = () => {
    setView('login');
  };

  if (token) {
    return <Dashboard onLogout={handleLogout} />;
  }

  if (view === 'register') {
    return (
      <Register 
        onRegister={handleRegister} 
        onSwitchToLogin={() => setView('login')} 
      />
    );
  }

  return (
    <Login 
      onLogin={handleLogin} 
      onSwitchToRegister={() => setView('register')} 
    />
  );
}