import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/api';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import { io } from 'socket.io-client';
import { debounce } from 'lodash';
import { ArrowLeft, History, MessageSquare, Save, Check, RotateCcw, Mic, MicOff } from 'lucide-react';
import VersionHistory from '../components/Editor/VersionHistory';
import CommentsPanel from '../components/Editor/CommentsPanel';
import AICopilot from '../components/AI/AICopilot';

const SAVE_INTERVAL_MS = 2000;

export default function DocumentEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [socket, setSocket] = useState();
  const quillRef = useRef(null);
  const [activeDoc, setActiveDoc] = useState(null);
  const [isListening, setIsListening] = useState(false);
  
  const [saveStatus, setSaveStatus] = useState('Saved'); // 'Saved', 'Saving...', 'Failed'
  const [activeSidebar, setActiveSidebar] = useState(null); // 'history', 'comments', or null
  const [content, setContent] = useState('');

  // 1. Fetch file from DB
  useEffect(() => {
    const fetchFile = async () => {
      try {
        const res = await api.get('/files/' + id);
        setActiveDoc(res.data);
        setContent(res.data.content || '');
      } catch (err) {
        console.error(err);
      }
    };
    fetchFile();
  }, [id]);

  // 2. Setup Socket.io Connection
  useEffect(() => {
    const s = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000');
    setSocket(s);

    return () => {
      s.disconnect();
    };
  }, []);

  // 3. Connect Socket to Room
  useEffect(() => {
    if (socket == null || activeDoc == null) return;
    
    socket.emit('join-room', id);

    socket.on('receive-changes', (delta) => {
      if (quillRef.current) {
        quillRef.current.getEditor().updateContents(delta);
      }
    });

    return () => {
      socket.off('receive-changes');
    };
  }, [socket, activeDoc, id]);


  // 4. Handle Text Changes (Syncing & Auto-Save)
  const handleChange = (content, delta, source, editor) => {
    if (source !== 'user') return;
    setSaveStatus('Saving...');
    
    // Broadcast Delta via WebSockets
    if (socket) {
      socket.emit('send-changes', { roomId: id, delta });
    }

    // Capture HTML for auto-save
    saveDocument(content);
  };

  const saveDocument = useCallback(
    debounce(async (contentData) => {
      try {
        await api.put('/files/' + id, { content: contentData });
        setSaveStatus('Saved');
      } catch (err) {
        console.error(err);
        setSaveStatus('Failed');
      }
    }, SAVE_INTERVAL_MS),
    [id]
  );

  // 5. Handle Tab Close / Navigation persistence
  useEffect(() => {
    const handleBeforeUnload = (e) => {
        // Find current HTML content directly from editor to bypass debounce
        if (quillRef.current) {
            const currentContent = quillRef.current.getEditor().root.innerHTML;
            // Fire-and-forget sync request (best effort)
            navigator.sendBeacon(`http://localhost:5000/api/files/${id}/beacon-save`, JSON.stringify({ content: currentContent }));
        }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [id]);

  // Manual Version Snapshot
  const handleCreateSnapshot = async () => {
    setSaveStatus('Saving Snapshot...');
    try {
      // Must use quill's literal innerHTML or current state
      const currentContent = quillRef.current ? quillRef.current.getEditor().root.innerHTML : content;
      await api.post('/files/' + id + '/versions', { content: currentContent });
      setSaveStatus('Snapshot Saved');
      setTimeout(() => setSaveStatus('Saved'), 2000);
    } catch (err) {
      console.error(err);
      setSaveStatus('Failed');
    }
  };

  const handleAIApply = (text) => {
    if (quillRef.current) {
        const editor = quillRef.current.getEditor();
        const range = editor.getSelection();
        if (range) {
            editor.insertText(range.index, text);
        } else {
            editor.insertText(editor.getLength(), text);
        }
    }
  };

  // 11. Voice to Notes
  const toggleVoice = () => {
    if (isListening) {
        setIsListening(false);
        return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        alert("Speech Recognition not supported in this browser.");
        return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
        const transcript = event.results[event.results.length - 1][0].transcript;
        handleAIApply(transcript + " ");
    };

    recognition.onend = () => {
        setIsListening(false);
    };

    recognition.start();
    setIsListening(true);
  };

  const handleTitleChange = async (e) => {
    const newTitle = e.target.value;
    setActiveDoc(prev => ({ ...prev, title: newTitle }));
    try {
      await api.put('/files/' + id, { title: newTitle });
    } catch (err) { console.error('Title save failed'); }
  };

  if (!activeDoc) return <div className="flex h-full items-center justify-center">Loading Editor...</div>;

  return (
    <div className="flex h-full w-full" style={{ backgroundColor: 'var(--bg-secondary)' }}>
      
      {/* Main Editor Area */}
      <div className="flex-col flex-1" style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden' }}>
        
        {/* Editor Topbar */}
        <div style={{ padding: '12px 24px', backgroundColor: 'var(--bg-primary)', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 10 }}>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <button onClick={() => navigate('/')} style={{ padding: '8px', color: 'var(--text-secondary)' }} className="hover:bg-gray-100 rounded-full transition-colors">
              <ArrowLeft size={20} />
            </button>
            
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <input 
                value={activeDoc.title} 
                onChange={handleTitleChange}
                style={{ fontSize: '18px', fontWeight: '500', border: 'none', background: 'transparent', outline: 'none', padding: '4px 8px', borderRadius: '4px', cursor: 'text' }}
                onFocus={(e) => e.target.style.backgroundColor = 'var(--bg-secondary)'}
                onBlur={(e) => e.target.style.backgroundColor = 'transparent'}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--text-secondary)', paddingLeft: '8px' }}>
                {saveStatus === 'Saving...' ? <RotateCcw size={12} className="animate-spin" /> : <Check size={12} />}
                {saveStatus}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button 
              className={`btn-secondary ${isListening ? 'bg-red-100 text-red-600' : ''}`}
              onClick={toggleVoice}
              style={{ color: isListening ? '#ef4444' : 'var(--text-secondary)' }}
            >
              {isListening ? <MicOff size={16} /> : <Mic size={16} />} Voice
            </button>
            <button 
              className={`btn-secondary ${activeSidebar === 'history' ? 'bg-gray-100' : ''}`}
              onClick={() => setActiveSidebar(activeSidebar === 'history' ? null : 'history')}
            >
              <History size={16} /> History
            </button>
            <button 
              className={`btn-secondary ${activeSidebar === 'comments' ? 'bg-gray-100' : ''}`}
              onClick={() => setActiveSidebar(activeSidebar === 'comments' ? null : 'comments')}
            >
              <MessageSquare size={16} /> Comments
            </button>
            <button className="btn-primary" onClick={handleCreateSnapshot}>
              <Save size={16} /> Snapshot
            </button>
          </div>
        </div>

        {/* Editor Canvas */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-secondary)', overflow: 'hidden' }}>
            <ReactQuill 
              theme="snow"
              ref={quillRef}
              value={content}
              onChange={handleChange}
              modules={{
                toolbar: [
                  [{ 'header': [1, 2, 3, false] }],
                  ['bold', 'italic', 'underline', 'strike'],
                  [{ 'list': 'ordered'}, { 'list': 'bullet' }],
                  [{ 'align': [] }],
                  ['link', 'image'],
                  ['clean']
                ]
              }}
              style={{ minHeight: '800px', border: 'none' }}
              className="custom-quill"
            />
        </div>

      </div>

      {/* Sidebars */}
      {activeSidebar === 'history' && (
        <VersionHistory 
          documentId={id} 
          onClose={() => setActiveSidebar(null)} 
          onRestore={(restoredContent) => {
            setContent(restoredContent);
            saveDocument(restoredContent); // Immediately save
            if(quillRef.current) quillRef.current.getEditor().root.innerHTML = restoredContent; // Force DOM update for Quill
          }}
        />
      )}
      
      {activeSidebar === 'comments' && (
        <CommentsPanel documentId={id} onClose={() => setActiveSidebar(null)} />
      )}

    </div>
  );
}
