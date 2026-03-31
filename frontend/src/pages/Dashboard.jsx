import { useState, useEffect } from 'react';
import api from '../api/api';
import Sidebar from '../components/Layout/Sidebar';
import Topbar from '../components/Layout/Topbar';
import { FileText, File as FileIcon, Table, Presentation, MoreVertical, Grid, List as ListIcon, Plus, Folder, Trash, Code } from 'lucide-react';

import { useNavigate, useLocation } from 'react-router-dom';
import { useMemo } from 'react';

const Dashboard = () => {
  const [files, setFiles] = useState([]);
  const [view, setView] = useState('grid');
  const [isNewMenuOpen, setIsNewMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [currentFolder, setCurrentFolder] = useState(null);
  const [breadcrumbs, setBreadcrumbs] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  // Derive the type filter from the URL path
  const typeFilter = useMemo(() => {
    const match = location.pathname.match(/^\/type\/(.+)$/);
    return match ? match[1] : null;
  }, [location.pathname]);

  // Filter files based on current section
  const filteredFiles = useMemo(() => {
    let list = files;
    if (typeFilter) {
      list = list.filter(f => f.type === typeFilter);
    }
    if (searchQuery) {
      list = list.filter(f => f.title.toLowerCase().includes(searchQuery.toLowerCase()));
    }
    return list;
  }, [files, typeFilter, searchQuery]);

  // Section title
  const sectionTitle = useMemo(() => {
    if (!typeFilter) return 'My Files';
    const titles = { document: 'Documents', spreadsheet: 'Spreadsheets', presentation: 'Presentations' };
    return titles[typeFilter] || 'My Files';
  }, [typeFilter]);

  useEffect(() => {
    fetchFiles();
    if (currentFolder) {
      fetchBreadcrumbs();
    } else {
      setBreadcrumbs([]);
    }
  }, [currentFolder]);

  const fetchFiles = async () => {
    try {
      setLoading(true);
      const url = currentFolder 
        ? `/files?parent=${currentFolder}` 
        : '/files';
      const res = await api.get(url);
      setFiles(res.data);
    } catch (err) {
      console.error('Error fetching files:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchBreadcrumbs = async () => {
    try {
      const res = await api.get(`/files/path/${currentFolder}`);
      setBreadcrumbs(res.data);
    } catch (err) {
      console.error('Error fetching breadcrumbs:', err);
    }
  };

  const createFile = async (type) => {
    try {
      const title = prompt("Enter " + type + " name: ");
      if (!title) return;
      
      const res = await api.post('/files', { 
        title, 
        type, 
        parent: currentFolder 
      });
      setFiles([res.data, ...files]);
      setIsNewMenuOpen(false);
    } catch (err) {
      console.error('Error creating file:', err);
    }
  };

  const deleteFile = async (id) => {
    if(!window.confirm('Are you sure you want to delete this file?')) return;
    try {
      await api.delete(`/files/${id}`);
      setFiles(files.filter(f => f._id !== id));
    } catch (err) {
      console.error('Error deleting file', err);
    }
  };

const getIconForType = (type) => {
  switch (type) {
    case 'document': return <FileText size={40} className="text-blue-500" style={{ color: '#3b82f6' }} />;
    case 'spreadsheet': return <Table size={40} className="text-green-500" style={{ color: '#10b981' }} />;
    case 'presentation': return <Presentation size={40} className="text-yellow-500" style={{ color: '#f59e0b' }} />;
    case 'folder': return <Folder size={40} className="text-gray-500" style={{ color: '#6b7280' }} />;
    case 'code': return <Code size={40} className="text-indigo-500" style={{ color: '#6366f1' }} />;
    default: return <FileIcon size={40} />;
  }
};

const getSmallIcon = (type) => {
  switch (type) {
    case 'document': return <FileText size={20} style={{ color: '#3b82f6' }} />;
    case 'spreadsheet': return <Table size={20} style={{ color: '#10b981' }} />;
    case 'presentation': return <Presentation size={20} style={{ color: '#f59e0b' }} />;
    case 'folder': return <Folder size={20} style={{ color: '#6b7280' }} />;
    case 'code': return <Code size={20} style={{ color: '#6366f1' }} />;
    default: return <FileIcon size={20} />;
  }
};

return (
  <div className="app-container">
    <Sidebar />
    <div className="main-content" style={{ display: 'flex', flexDirection: 'column', flex: 1, backgroundColor: 'var(--bg-secondary)', overflow: 'hidden' }}>
      <Topbar onSearch={(q) => setSearchQuery(q)} />
      
      {/* Breadcrumbs */}
      <div style={{ padding: '16px 24px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-secondary)', fontSize: '14px', borderBottom: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)' }}>
        <button 
          onClick={() => setCurrentFolder(null)}
          className={`hover:text-blue-500 transition-colors ${!currentFolder ? 'font-bold' : ''}`}
        >
          My Files
        </button>
        {breadcrumbs.map((folder, idx) => (
          <div key={folder._id} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span>/</span>
            <button 
              onClick={() => setCurrentFolder(folder._id)}
              className={`hover:text-blue-500 transition-colors ${idx === breadcrumbs.length - 1 ? 'font-bold' : ''}`}
            >
              {folder.title}
            </button>
          </div>
        ))}
      </div>

      <div className="content-area">
        <div className="flex justify-between items-center mb-6" style={{ marginBottom: '24px' }}>
          <h1 style={{ fontSize: '24px', fontWeight: '600' }}>{sectionTitle}</h1>

          <div className="flex gap-4">
            <div style={{ position: 'relative' }}>
              <button
                className="btn-primary"
                onClick={() => setIsNewMenuOpen(!isNewMenuOpen)}
              >
                <Plus size={20} /> New
              </button>

              {isNewMenuOpen && (
                <div className="card animate-fade-in" style={{
                  position: 'absolute',
                  top: '100%',
                  right: 0,
                  marginTop: '8px',
                  padding: '8px',
                  width: '200px',
                  zIndex: 50,
                  boxShadow: 'var(--shadow-lg)'
                }}>
                  <button className="flex items-center gap-2 w-full p-2" style={{ padding: '8px', textAlign: 'left', borderRadius: 'var(--radius-sm)', transition: 'var(--transition)' }} onClick={() => createFile('folder')} onMouseOver={e => e.currentTarget.style.backgroundColor = 'var(--bg-hover)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                    <Folder size={18} /> New Folder
                  </button>
                  <div style={{ height: '1px', backgroundColor: 'var(--border-color)', margin: '4px 0' }}></div>
                  <button className="flex items-center gap-2 w-full p-2" style={{ padding: '8px', textAlign: 'left', borderRadius: 'var(--radius-sm)', transition: 'var(--transition)' }} onClick={() => createFile('document')} onMouseOver={e => e.currentTarget.style.backgroundColor = 'var(--bg-hover)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                    <FileText size={18} style={{ color: '#3b82f6' }} /> Document
                  </button>
                  <button className="flex items-center gap-2 w-full p-2" style={{ padding: '8px', textAlign: 'left', borderRadius: 'var(--radius-sm)', transition: 'var(--transition)' }} onClick={() => createFile('spreadsheet')} onMouseOver={e => e.currentTarget.style.backgroundColor = 'var(--bg-hover)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                    <Table size={18} style={{ color: '#10b981' }} /> Spreadsheet
                  </button>
                  <button className="flex items-center gap-2 w-full p-2" style={{ padding: '8px', textAlign: 'left', borderRadius: 'var(--radius-sm)', transition: 'var(--transition)' }} onClick={() => createFile('presentation')} onMouseOver={e => e.currentTarget.style.backgroundColor = 'var(--bg-hover)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                    <Presentation size={18} style={{ color: '#f59e0b' }} /> Presentation
                  </button>
                  <button className="flex items-center gap-2 w-full p-2" style={{ padding: '8px', textAlign: 'left', borderRadius: 'var(--radius-sm)', transition: 'var(--transition)' }} onClick={() => createFile('code')} onMouseOver={e => e.currentTarget.style.backgroundColor = 'var(--bg-hover)'} onMouseOut={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                    <Code size={18} style={{ color: '#6366f1' }} /> Code Sandbox
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2" style={{ backgroundColor: 'var(--bg-secondary)', padding: '4px', borderRadius: 'var(--radius-md)' }}>
              <button
                style={{ padding: '6px', borderRadius: 'var(--radius-sm)', backgroundColor: view === 'list' ? 'var(--bg-primary)' : 'transparent', boxShadow: view === 'list' ? 'var(--shadow-sm)' : 'none' }}
                onClick={() => setView('list')}
              >
                <ListIcon size={18} />
              </button>
              <button
                style={{ padding: '6px', borderRadius: 'var(--radius-sm)', backgroundColor: view === 'grid' ? 'var(--bg-primary)' : 'transparent', boxShadow: view === 'grid' ? 'var(--shadow-sm)' : 'none' }}
                onClick={() => setView('grid')}
              >
                <Grid size={18} />
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center items-center h-full w-full">Loading files...</div>
        ) : filteredFiles.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full w-full" style={{ color: 'var(--text-secondary)' }}>
            <div style={{ padding: '24px', backgroundColor: 'var(--bg-secondary)', borderRadius: '50%', marginBottom: '16px' }}>
              <FileIcon size={48} opacity={0.5} />
            </div>
            <h3 style={{ fontSize: '18px', fontWeight: '500', color: 'var(--text-primary)' }}>No files found</h3>
            <p>Create a new document, spreadsheet, or presentation to get started.</p>
          </div>
        ) : view === 'grid' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '20px' }}>
            {filteredFiles.map(file => (
              <div 
                key={file._id} 
                className="card animate-fade-in group" 
                style={{ padding: '16px', display: 'flex', flexDirection: 'column', height: '180px', cursor: 'pointer', position: 'relative' }} 
                onClick={() => {
                  if (file.type === 'folder') setCurrentFolder(file._id);
                  else if (file.type === 'document') navigate(`/document/${file._id}`);
                  else if (file.type === 'spreadsheet') navigate(`/spreadsheet/${file._id}`);
                  else if (file.type === 'presentation') navigate(`/presentation/${file._id}`);
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button style={{ color: 'var(--text-secondary)' }} onClick={(e) => { e.stopPropagation(); deleteFile(file._id); }}><Trash size={16} /></button>
                </div>
                <div className="flex justify-center flex-1 items-center">
                  {getIconForType(file.type)}
                </div>
                <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '12px', marginTop: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {getSmallIcon(file.type)}
                  <span style={{ fontSize: '14px', fontWeight: '500', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{file.title}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="card p-0" style={{ overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
              <thead style={{ backgroundColor: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
                <tr>
                  <th style={{ padding: '12px 24px', fontWeight: '500', fontSize: '14px' }}>Name</th>
                  <th style={{ padding: '12px 24px', fontWeight: '500', fontSize: '14px' }}>Owner</th>
                  <th style={{ padding: '12px 24px', fontWeight: '500', fontSize: '14px' }}>Last modified</th>
                  <th style={{ padding: '12px 24px', fontWeight: '500', fontSize: '14px', width: '80px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredFiles.map((file, idx) => (
                  <tr 
                    key={file._id} 
                    style={{ borderBottom: idx === filteredFiles.length - 1 ? 'none' : '1px solid var(--border-color)', cursor: 'pointer', transition: 'var(--transition)' }} 
                    onClick={() => {
                      if (file.type === 'folder') setCurrentFolder(file._id);
                      else if (file.type === 'document') navigate(`/document/${file._id}`);
                      else if (file.type === 'spreadsheet') navigate(`/spreadsheet/${file._id}`);
                      else if (file.type === 'presentation') navigate(`/presentation/${file._id}`);
                      else if (file.type === 'code') navigate(`/code/${file._id}`);
                    }} 
                    onMouseOver={(e) => e.currentTarget.style.backgroundColor = 'var(--bg-hover)'} 
                    onMouseOut={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                  >
                    <td style={{ padding: '12px 24px', display: 'flex', alignItems: 'center', gap: '12px', fontSize: '14px', fontWeight: '500' }}>
                      {getSmallIcon(file.type)}
                      {file.title}
                    </td>
                    <td style={{ padding: '12px 24px', fontSize: '14px', color: 'var(--text-secondary)' }}>me</td>
                    <td style={{ padding: '12px 24px', fontSize: '14px', color: 'var(--text-secondary)' }}>
                      {new Date(file.updatedAt).toLocaleDateString()}
                    </td>
                    <td style={{ padding: '12px 24px', display: 'flex', gap: '8px' }}>
                      <button style={{ color: 'var(--text-secondary)' }} onClick={(e) => { e.stopPropagation(); deleteFile(file._id); }}><MoreVertical size={18} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  </div>
);
};

export default Dashboard;
