import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/api';
import { ArrowLeft, Save, Check, RotateCcw, Play, Code as CodeIcon, Copy, Trash2 } from 'lucide-react';
import { debounce } from 'lodash';
import { io } from 'socket.io-client';
import AICopilot from '../components/AI/AICopilot';

const CodeEditor = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [fileData, setFileData] = useState(null);
    const [code, setCode] = useState('');
    const [language, setLanguage] = useState('javascript');
    const [saveStatus, setSaveStatus] = useState('Saved');
    const [output, setOutput] = useState('');
    const [socket, setSocket] = useState(null);

    // 0. Setup Socket.io Connection
    useEffect(() => {
        const s = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000');
        setSocket(s);
        return () => s.disconnect();
    }, []);

    // 0.5 Connect Socket to Room
    useEffect(() => {
        if (!socket || !fileData) return;
        socket.emit('join-room', id);

        socket.on('receive-changes', (delta) => {
            if (delta.type === 'code') {
                setCode(delta.code);
                setLanguage(delta.language);
            }
        });

        return () => socket.off('receive-changes');
    }, [socket, fileData, id]);

    useEffect(() => {
        const fetchFile = async () => {
            try {
                const res = await api.get(`/files/${id}`);
                setFileData(res.data);
                if (res.data.content) {
                    try {
                        const parsed = JSON.parse(res.data.content);
                        setCode(parsed.code || '');
                        setLanguage(parsed.language || 'javascript');
                    } catch {
                        setCode(res.data.content);
                    }
                }
            } catch (err) {
                console.error(err);
            }
        };
        fetchFile();
    }, [id]);

    const saveToServer = useCallback(
        debounce(async (currentCode, currentLang) => {
            try {
                await api.put(`/files/${id}`, {
                    content: JSON.stringify({ code: currentCode, language: currentLang })
                });
                setSaveStatus('Saved');
            } catch (err) {
                setSaveStatus('Failed');
            }
        }, 2000),
        [id]
    );

    const handleCodeChange = (e) => {
        const newCode = e.target.value;
        setCode(newCode);
        setSaveStatus('Saving...');
        saveToServer(newCode, language);

        // Broadcast change
        if (socket) {
            socket.emit('send-changes', { roomId: id, delta: { type: 'code', code: newCode, language } });
        }
    };

    const lineCount = code.split('\n').length;
    const lineNumbers = Array.from({ length: lineCount }, (_, i) => i + 1).join('\n');

    const copyToClipboard = () => {
        navigator.clipboard.writeText(code);
        alert('Code copied to clipboard!');
    };

    const runCode = () => {
        setOutput('Executing...');
        setTimeout(() => {
            if (language === 'javascript') {
                try {
                    // Safe evaluation sandbox simulation
                    const logs = [];
                    const customLog = (...args) => logs.push(args.join(' '));
                    const context = { console: { log: customLog } };
                    const fn = new Function('console', code);
                    fn(context.console);
                    setOutput(logs.join('\n') || 'Executed successfully (no output)');
                } catch (err) {
                    setOutput(`Error: ${err.message}`);
                }
            } else {
                setOutput(`Execution for ${language} is not supported in the browser sandbox.`);
            }
        }, 500);
    };

    if (!fileData) return <div className="flex items-center justify-center h-screen">Loading Sandbox...</div>;

    return (
        <div className="flex flex-col h-screen bg-[#1e1e1e] text-white overflow-hidden">
            {/* Toolbar */}
            <div className="flex items-center justify-between p-3 border-b border-gray-800 bg-[#252526]">
                <div className="flex items-center gap-4">
                    <button onClick={() => navigate('/')} className="hover:text-blue-400 p-1"><ArrowLeft size={20} /></button>
                    <div className="flex flex-col">
                        <input 
                            value={fileData.title}
                            onChange={(e) => setFileData({...fileData, title: e.target.value})}
                            className="bg-transparent border-none text-sm font-medium outline-none focus:bg-gray-800 rounded px-2"
                        />
                        <span className="text-[10px] text-gray-500 ml-2">{saveStatus}</span>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <select 
                        value={language}
                        onChange={(e) => { setLanguage(e.target.value); saveToServer(code, e.target.value); }}
                        className="bg-gray-800 text-xs border border-gray-700 rounded px-2 py-1 outline-none"
                    >
                        <option value="javascript">JavaScript</option>
                        <option value="python">Python</option>
                        <option value="html">HTML/CSS</option>
                        <option value="sql">SQL</option>
                    </select>
                    <button onClick={copyToClipboard} className="flex items-center gap-1 hover:bg-gray-700 text-gray-300 text-xs px-2 py-1.5 rounded transition-colors" title="Copy Code">
                        <Copy size={14} />
                    </button>
                    <button onClick={runCode} className="flex items-center gap-1 bg-green-600 hover:bg-green-700 text-white text-xs px-3 py-1.5 rounded transition-colors">
                        <Play size={14} fill="currentColor" /> Run
                    </button>
                </div>
            </div>

            {/* Editor Console Split */}
            <div className="flex flex-1 overflow-hidden">
                <div className="flex-1 flex overflow-hidden">
                    {/* Line Numbers Gutter */}
                    <div 
                        className="w-12 bg-[#1e1e1e] border-r border-gray-800 text-gray-600 text-right pr-2 pt-4 select-none font-mono text-[14px]"
                        style={{ lineHeight: '1.6' }}
                    >
                        <pre className="whitespace-pre">{lineNumbers}</pre>
                    </div>

                    <div className="flex-1 flex flex-col relative font-mono">
                        <textarea 
                            value={code}
                            onChange={handleCodeChange}
                            spellCheck="false"
                            className="flex-1 p-4 bg-[#1e1e1e] text-gray-300 outline-none resize-none pt-4"
                            style={{ lineHeight: '1.6', fontSize: '14px' }}
                            placeholder="// Write your code here..."
                        />
                    </div>
                </div>
                <div className="w-[400px] border-l border-gray-800 bg-[#1a1a1a] flex flex-col">
                    <div className="p-2 border-b border-gray-800 text-[11px] font-bold text-gray-500 uppercase tracking-wider bg-[#252526]">Console Output</div>
                    <pre className="flex-1 p-4 text-xs font-mono text-blue-400 overflow-auto whitespace-pre-wrap">
                        {output || '> Waiting for execution...'}
                    </pre>
                </div>
            </div>

            {/* AI Copilot */}
            <AICopilot 
                type="code" 
                context={{ code, language, title: fileData.title }} 
                onApply={(text) => {
                    const newCode = code + '\n' + text;
                    setCode(newCode);
                    saveToServer(newCode, language);
                }} 
            />
        </div>
    );
};

export default CodeEditor;
