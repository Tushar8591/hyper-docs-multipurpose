import React, { useEffect, useState } from 'react';
import { X, Clock, RotateCcw } from 'lucide-react';
import api from '../../api/api';

const VersionHistory = ({ documentId, onRestore, onClose }) => {
  const [versions, setVersions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchVersions();
  }, [documentId]);

  const fetchVersions = async () => {
    try {
      const res = await api.get(`/files/${documentId}/versions`);
      setVersions(res.data);
    } catch (err) {
      console.error('Error fetching versions', err);
    } finally {
      setLoading(false);
    }
  };

  const saveSnapshot = async () => {
    // We let the Editor trigger this or we add a manual button here
  };

  return (
    <div style={{ width: '300px', borderLeft: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '20px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}><Clock size={18} /> History</h3>
        <button onClick={onClose} style={{ color: 'var(--text-secondary)' }}><X size={20} /></button>
      </div>
      
      <div style={{ overflowY: 'auto', flex: 1, padding: '16px' }}>
        {loading ? <p>Loading...</p> : versions.length === 0 ? <p style={{ color: 'var(--text-secondary)' }}>No previous versions saved.</p> : null}
        
        {versions.map(v => (
          <div key={v._id} className="card" style={{ padding: '12px', marginBottom: '12px' }}>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
              {new Date(v.createdAt).toLocaleString()}
            </div>
            <button 
              className="btn-secondary w-full justify-center" 
              onClick={() => {
                if(window.confirm('Restore this version? Unsaved current changes will be lost.')) {
                  onRestore(v.content);
                }
              }}
              style={{ fontSize: '13px', padding: '6px' }}
            >
              <RotateCcw size={14} /> Restore
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export default VersionHistory;
