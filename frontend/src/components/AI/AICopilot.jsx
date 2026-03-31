import React, { useState, useEffect, useRef } from 'react';
import api from '../../api/api';
import { Send, X, Bot, Sparkles, Wand2, FileText, Layout, Table as TableIcon } from 'lucide-react';

const AICopilot = ({ type, context, onApply }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [messages, setMessages] = useState([
    { role: 'assistant', content: `Hi! I'm your AI Copilot. How can I help with this ${type}?` }
  ]);
  const [loading, setLoading] = useState(false);
  const chatEndRef = useRef(null);

  // Scroll to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Keyboard shortcut Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSend = async () => {
    if (!prompt.trim()) return;
    const userMsg = { role: 'user', content: prompt };
    setMessages([...messages, userMsg]);
    setPrompt('');
    setLoading(true);

    try {
      const res = await api.post('/ai/chat', {
        message: prompt,
        context,
        type
      });
      setMessages(prev => [...prev, { role: 'assistant', content: res.data.reply }]);
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', content: 'Sorry, I hit a snag. Please check your API key.' }]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) {
    return (
      <button 
        onClick={() => setIsOpen(true)}
        className="ai-fab"
        style={{
          position: 'fixed', bottom: '24px', right: '24px',
          width: '56px', height: '56px', borderRadius: '50%',
          backgroundColor: 'var(--accent-primary)', color: 'white',
          boxShadow: 'var(--shadow-lg)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          transition: 'transform 0.2s', zIndex: 1000
        }}
        onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.1)'}
        onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
      >
        <Sparkles size={24} />
      </button>
    );
  }

  return (
    <div className="ai-panel animate-slide-in" style={{
      position: 'fixed', bottom: '24px', right: '24px',
      width: '380px', height: '550px', backgroundColor: 'var(--bg-primary)',
      borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-xl)',
      display: 'flex', flexDirection: 'column', border: '1px solid var(--border-color)',
      zIndex: 1001, overflow: 'hidden'
    }}>
      {/* Header */}
      <div style={{
        padding: '16px', borderBottom: '1px solid var(--border-color)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        backgroundColor: 'var(--bg-secondary)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Bot size={20} style={{ color: 'var(--accent-primary)' }} />
          <span style={{ fontWeight: '600' }}>AI Co-Pilot</span>
        </div>
        <button onClick={() => setIsOpen(false)} style={{ color: 'var(--text-secondary)' }}>
          <X size={18} />
        </button>
      </div>

      {/* Messages */}
      <div style={{ flex: 1, padding: '16px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {messages.map((m, i) => (
          <div key={i} style={{
            alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
            maxWidth: '85%', padding: '10px 14px', borderRadius: 'var(--radius-md)',
            backgroundColor: m.role === 'user' ? 'var(--accent-primary)' : 'var(--bg-secondary)',
            color: m.role === 'user' ? 'white' : 'var(--text-primary)',
            fontSize: '14px', whiteSpace: 'pre-wrap'
          }}>
            {m.content}
            {m.role === 'assistant' && i !== 0 && (
                <button 
                    onClick={() => onApply(m.content)}
                    style={{ 
                        marginTop: '8px', display: 'flex', alignItems: 'center', gap: '4px',
                        fontSize: '11px', fontWeight: 'bold', color: 'var(--accent-primary)',
                        backgroundColor: 'rgba(59, 130, 246, 0.1)', padding: '4px 8px',
                        borderRadius: '4px', cursor: 'pointer'
                    }}
                >
                    <Wand2 size={12} /> Apply to {type}
                </button>
            )}
          </div>
        ))}
        {loading && <div className="text-xs text-gray-500 italic">Thinking...</div>}
        <div ref={chatEndRef} />
      </div>

      {/* Quick Actions */}
      <div style={{ padding: '8px 16px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {type === 'document' && (
              <button onClick={() => setPrompt('Summarize this document')} className="btn-secondary" style={{ fontSize: '11px', padding: '4px 8px' }}>Summarize</button>
          )}
          {type === 'presentation' && (
              <button onClick={() => setPrompt('Add a slide about ...')} className="btn-secondary" style={{ fontSize: '11px', padding: '4px 8px' }}>Add Slide</button>
          )}
          <button onClick={() => setPrompt('Fix grammar')} className="btn-secondary" style={{ fontSize: '11px', padding: '4px 8px' }}>Fix Grammar</button>
      </div>

      {/* Input */}
      <div style={{ padding: '16px', borderTop: '1px solid var(--border-color)' }}>
        <div style={{ 
          display: 'flex', alignItems: 'center', gap: '8px', 
          backgroundColor: 'var(--bg-secondary)', padding: '8px 12px',
          borderRadius: 'var(--radius-full)'
        }}>
          <input 
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            placeholder="Ask me anything... (Ctrl+K)"
            style={{ 
              flex: 1, border: 'none', background: 'transparent', 
              outline: 'none', fontSize: '14px', color: 'var(--text-primary)'
            }}
          />
          <button onClick={handleSend} disabled={loading} style={{ color: prompt.trim() ? 'var(--accent-primary)' : 'var(--text-secondary)' }}>
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AICopilot;
