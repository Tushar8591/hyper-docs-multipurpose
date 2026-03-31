import React, { useEffect, useState } from 'react';
import { X, Send, User, Trash2, MessageSquare } from 'lucide-react';
import api from '../../api/api';

const CommentsPanel = ({ documentId, onClose }) => {
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchComments();
  }, [documentId]);

  const fetchComments = async () => {
    try {
      const res = await api.get(`/files/${documentId}/comments`);
      setComments(res.data);
    } catch (err) {
      console.error('Error fetching comments', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    
    try {
      const res = await api.post(`/files/${documentId}/comments`, {
        comment: newComment,
        selectedText: 'General Comment'
      });
      setComments([res.data, ...comments]);
      setNewComment('');
    } catch (err) {
      console.error('Error adding comment', err);
    }
  };

  const handleDelete = async (commentId) => {
    try {
      await api.delete(`/files/${documentId}/comments/${commentId}`);
      setComments(comments.filter(c => c._id !== commentId));
    } catch (err) {
      console.error('Error deleting comment', err);
    }
  };

  return (
    <div style={{ width: '320px', borderLeft: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)', display: 'flex', flexDirection: 'column' }}>
      <div style={{ padding: '20px', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3 style={{ margin: 0, fontSize: '16px' }}>Comments</h3>
        <button onClick={onClose} style={{ color: 'var(--text-secondary)' }}><X size={20} /></button>
      </div>
      
      <div style={{ overflowY: 'auto', flex: 1, padding: '16px' }}>
        {loading ? <p>Loading...</p> : comments.length === 0 ? <p style={{ color: 'var(--text-secondary)', fontSize: '14px', textAlign: 'center', marginTop: '40px' }}>No comments yet.</p> : null}
        
        {comments.map(c => (
          <div key={c._id} className="card" style={{ padding: '12px', marginBottom: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <div style={{ backgroundColor: 'var(--bg-secondary)', padding: '4px', borderRadius: '50%' }}><User size={14} /></div>
              <span style={{ fontSize: '13px', fontWeight: '500' }}>{c.author?.name || 'User'}</span>
            </div>
            
            <p style={{ fontSize: '14px', margin: '4px 0' }}>{c.comment}</p>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px' }}>
              <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{new Date(c.createdAt).toLocaleDateString()}</span>
              <button 
                onClick={() => handleDelete(c._id)}
                style={{ fontSize: '12px', color: 'var(--danger)' }}
              >
                Resolve
              </button>
            </div>
          </div>
        ))}
      </div>
      
      <div style={{ padding: '16px', borderTop: '1px solid var(--border-color)' }}>
        <form onSubmit={handleAddComment} style={{ display: 'flex', gap: '8px' }}>
          <input 
            type="text" 
            placeholder="Add a comment..." 
            className="input-field" 
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            style={{ padding: '8px 12px', flex: 1 }}
          />
          <button type="submit" className="btn-primary" style={{ padding: '8px 12px' }}>
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
};

export default CommentsPanel;
