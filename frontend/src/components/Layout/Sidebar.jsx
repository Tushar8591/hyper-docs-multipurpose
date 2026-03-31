import { Link, useLocation } from 'react-router-dom';
import { File, FileText, Table, Presentation, Trash, Folder } from 'lucide-react';
import { useEffect, useState } from 'react';

const Sidebar = () => {
  const location = useLocation();
  const [activePath, setActivePath] = useState('');

  useEffect(() => {
    setActivePath(location.pathname);
  }, [location]);

  const navItems = [
    { name: 'My Files', path: '/', icon: Folder },
    { name: 'Documents', path: '/type/document', icon: FileText },
    { name: 'Spreadsheets', path: '/type/spreadsheet', icon: Table },
    { name: 'Presentations', path: '/type/presentation', icon: Presentation },
    { name: 'Trash', path: '/trash', icon: Trash },
  ];

  return (
    <div style={{ width: '260px', borderRight: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-primary)' }}>
      <div style={{ padding: '24px 20px', display: 'flex', alignItems: 'center', gap: '12px', borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ backgroundColor: 'var(--accent-primary)', padding: '6px', borderRadius: 'var(--radius-sm)' }}>
          <File color="white" size={24} />
        </div>
        <h2 style={{ fontSize: '18px', fontWeight: '600' }}>Workspace</h2>
      </div>

      <div style={{ padding: '20px 12px', flex: 1 }}>
        <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          {navItems.map((item) => {
            const isActive = activePath === item.path;
            const Icon = item.icon;
            return (
              <li key={item.name}>
                <Link
                  to={item.path}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: isActive ? 'var(--bg-hover)' : 'transparent',
                    color: isActive ? 'var(--accent-primary)' : 'var(--text-primary)',
                    fontWeight: isActive ? '600' : '400',
                    transition: 'var(--transition)'
                  }}
                >
                  <Icon size={18} />
                  <span>{item.name}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <div style={{ padding: '20px', borderTop: '1px solid var(--border-color)' }}>
        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Storage: 0 B / 15 GB</div>
        <div style={{ height: '4px', backgroundColor: 'var(--bg-secondary)', borderRadius: '2px', marginTop: '8px' }}></div>
      </div>
    </div>
  );
};

export default Sidebar;
