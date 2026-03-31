import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from './contexts/AuthContext';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Dashboard from './pages/Dashboard';

import DocumentEditor from './pages/DocumentEditor';
import SpreadsheetEditor from './pages/SpreadsheetEditor';
import PresentationEditor from './pages/PresentationEditor';
import CodeEditor from './pages/CodeEditor';

function App() {
  const { user, loading } = useContext(AuthContext);

  if (loading) {
    return <div className="flex h-full w-full items-center justify-center">Loading...</div>;
  }

  return (
    <Router>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />
        <Route path="/signup" element={user ? <Navigate to="/" /> : <Signup />} />
        <Route path="/document/:id" element={user ? <DocumentEditor /> : <Navigate to="/login" />} />
        <Route path="/spreadsheet/:id" element={user ? <SpreadsheetEditor /> : <Navigate to="/login" />} />
        <Route path="/presentation/:id" element={user ? <PresentationEditor /> : <Navigate to="/login" />} />
        <Route path="/code/:id" element={user ? <CodeEditor /> : <Navigate to="/login" />} />
        <Route path="/*" element={user ? <Dashboard /> : <Navigate to="/login" />} />
      </Routes>
    </Router>
  );
}

export default App;
