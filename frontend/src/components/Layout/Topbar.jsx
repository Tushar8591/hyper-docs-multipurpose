import { Search, Bell, Settings, LogOut, Sparkles, X, FileText, Table, Presentation, Code, Moon, Sun } from 'lucide-react';
import { useContext, useState, useEffect } from 'react';
import { AuthContext } from '../../contexts/AuthContext';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const Topbar = ({ onSearch }) => {
  const { user, logout } = useContext(AuthContext);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [showResults, setShowResults] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(theme === 'light' ? 'dark' : 'light');

  return (
    <div style={{
      height: '64px',
      borderBottom: '1px solid var(--border-color)',
      padding: '0 24px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: 'var(--bg-primary)',
      zIndex: 10
    }} className="glass">
      
      <div style={{ flex: 1, maxWidth: '600px', position: 'relative' }}>
        <div style={{ 
          display: 'flex', alignItems: 'center', gap: '12px', 
          backgroundColor: 'var(--bg-secondary)', padding: '8px 16px', 
          borderRadius: 'var(--radius-md)', border: '1px solid var(--border-color)',
          transition: 'var(--transition)'
        }}>
          <Search size={18} color="var(--text-secondary)" />
          <input 
            type="text" 
            placeholder="Search in Workspace (Ctrl+/)" 
            value={query}
            onChange={(e) => {
                const val = e.target.value;
                setQuery(val);
                setShowResults(!!val);
                if (onSearch) onSearch(val);
            }}
            onFocus={() => query && setShowResults(true)}
            style={{ border: 'none', background: 'transparent', width: '100%', outline: 'none', color: 'var(--text-primary)', fontSize: '15px' }}
          />
          {query && (
              <button onClick={() => { setQuery(''); setShowResults(false); }}>
                  <X size={14} color="var(--text-secondary)" />
              </button>
          )}
        </div>

        {/* Search Results Dropdown */}
        {showResults && (
            <div className="card animate-fade-in" style={{
                position: 'absolute', top: '100%', left: 0, right: 0,
                marginTop: '8px', padding: '8px', zIndex: 100,
                boxShadow: 'var(--shadow-xl)', border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-primary)', borderRadius: 'var(--radius-md)'
            }}>
                <div style={{ padding: '8px', fontSize: '11px', fontWeight: 'bold', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                    Actions
                </div>
                <button 
                    className="flex items-center gap-2 w-full p-2 hover:bg-slate-50 text-left rounded"
                    style={{ fontSize: '14px', borderRadius: 'var(--radius-sm)' }}
                >
                    <Sparkles size={16} className="text-purple-500" />
                    <span>Ask AI about "{query}"</span>
                </button>
                <div style={{ borderTop: '1px solid var(--border-color)', margin: '8px 0' }} />
                <div style={{ padding: '8px', fontSize: '11px', fontWeight: 'bold', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                    Files
                </div>
                <div className="p-4 text-center text-gray-400 text-sm italic">
                    Type more to search workspace...
                </div>
            </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
        <button onClick={toggleTheme} style={{ color: 'var(--text-secondary)' }} title="Toggle Theme">
          {theme === 'light' ? <Moon size={20} /> : <Sun size={20} />}
        </button>
        <button style={{ color: 'var(--text-secondary)' }}><Bell size={20} /></button>
        <button style={{ color: 'var(--text-secondary)' }}><Settings size={20} /></button>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', paddingLeft: '20px', borderLeft: '1px solid var(--border-color)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <span style={{ fontSize: '14px', fontWeight: '500' }}>{user?.name || 'User'}</span>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{user?.email || ''}</span>
          </div>
          <button onClick={logout} style={{ color: 'var(--danger)', marginLeft: '8px' }} title="Logout">
            <LogOut size={20} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default Topbar;
