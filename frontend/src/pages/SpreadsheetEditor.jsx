import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/api';
import { HotTable } from '@handsontable/react';
import { registerAllModules } from 'handsontable/registry';
import 'handsontable/styles/handsontable.css';
import 'handsontable/styles/ht-theme-main.min.css';
import HyperFormula from 'hyperformula';
import { debounce } from 'lodash';
import { io } from 'socket.io-client';
import {
  ArrowLeft, Save, Check, RotateCcw, Plus, Trash2, X,
  Bold, Italic, AlignLeft, AlignCenter, AlignRight,
  BarChart3, Download, Upload, Filter, Columns, Rows, Wand2
} from 'lucide-react';
import ChartPanel from '../components/Spreadsheet/ChartPanel';
import AICopilot from '../components/AI/AICopilot';

// Register all Handsontable modules
registerAllModules();

const SAVE_INTERVAL_MS = 2000;
const DEFAULT_ROWS = 50;
const DEFAULT_COLS = 26;

// Generate default empty grid
const generateDefaultData = (rows = DEFAULT_ROWS, cols = DEFAULT_COLS) => {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => ''));
};

const generateDefaultMeta = () => [];

// Column letter helper (0 -> A, 1 -> B, ... 25 -> Z, 26 -> AA)
const colToLetter = (col) => {
  let letter = '';
  let c = col;
  while (c >= 0) {
    letter = String.fromCharCode((c % 26) + 65) + letter;
    c = Math.floor(c / 26) - 1;
  }
  return letter;
};

export default function SpreadsheetEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const hotRef = useRef(null);

  const [fileData, setFileData] = useState(null);
  const [saveStatus, setSaveStatus] = useState('Saved');
  const [sheets, setSheets] = useState([{ name: 'Sheet1', data: generateDefaultData(), cellMeta: generateDefaultMeta() }]);
  const [activeSheetIndex, setActiveSheetIndex] = useState(0);
  const [selectedCell, setSelectedCell] = useState('A1');
  const [activeStyles, setActiveStyles] = useState({ bold: false, italic: false, align: 'left' });
  const [formulaBarValue, setFormulaBarValue] = useState('');
  const [showChartPanel, setShowChartPanel] = useState(false);
  const [editingSheetName, setEditingSheetName] = useState(null);

  // HyperFormula instance
  const hyperformulaInstance = HyperFormula.buildEmpty({
    licenseKey: 'internal-use-in-handsontable',
  });

  const [activeSidebar, setActiveSidebar] = useState(null); // 'history', 'comments', or null
  const [socket, setSocket] = useState(null);

  // 0. Setup Socket.io Connection
  useEffect(() => {
    const s = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000');
    setSocket(s);
    return () => s.disconnect();
  }, []);

  // 1.5 Connect Socket to Room
  useEffect(() => {
    if (!socket || !fileData) return;
    socket.emit('join-room', id);

    socket.on('receive-changes', ({ type, r, c, val, sheetIdx }) => {
        if (type === 'cell' && sheetIdx === activeSheetIndex) {
            const hot = hotRef.current?.hotInstance;
            if (hot) {
                hot.setDataAtCell(r, c, val, 'remote');
            }
        }
    });

    return () => socket.off('receive-changes');
  }, [socket, fileData, id, activeSheetIndex]);


  // 2. Fetch file from DB
  useEffect(() => {
    const fetchFile = async () => {
      try {
        const res = await api.get('/files/' + id);
        setFileData(res.data);

        // Parse saved content
        if (res.data.content) {
          try {
            const parsed = JSON.parse(res.data.content);
            if (Array.isArray(parsed) && parsed.length > 0) {
              setSheets(parsed);
            }
          } catch {
            // If content is not JSON, start with default
          }
        }
      } catch (err) {
        console.error('Failed to load spreadsheet:', err);
      }
    };
    fetchFile();
  }, [id]);

  // 2. Auto-save debounced
  const saveToServer = useCallback(
    debounce(async (sheetsData) => {
      try {
        await api.put('/files/' + id, {
          content: JSON.stringify(sheetsData)
        });
        setSaveStatus('Saved');
      } catch (err) {
        console.error('Failed to save:', err);
        setSaveStatus('Failed');
      }
    }, SAVE_INTERVAL_MS),
    [id]
  );

  // 3. Handle data changes from Handsontable
  const handleAfterChange = (changes, source) => {
    if (source === 'loadData' || source === 'remote' || !changes) return;
    setSaveStatus('Saving...');

    // Broadcast change via WebSockets
    if (socket) {
        changes.forEach(([row, col, prev, val]) => {
            socket.emit('send-changes', { 
                roomId: id, 
                delta: { type: 'cell', r: row, c: col, val: val, sheetIdx: activeSheetIndex } 
            });
        });
    }

    // Get the hot instance and read the data
    const hot = hotRef.current?.hotInstance;
    if (hot) {
      const updatedData = hot.getData();
      const newSheets = [...sheets];
      newSheets[activeSheetIndex] = { ...newSheets[activeSheetIndex], data: updatedData };
      setSheets(newSheets);
      saveToServer(newSheets);
    }
  };

  // 4. Handle cell selection
  const handleAfterSelectionEnd = (row, col) => {
    const cellRef = colToLetter(col) + (row + 1);
    setSelectedCell(cellRef);

    const hot = hotRef.current?.hotInstance;
    if (hot) {
      const cellValue = hot.getDataAtCell(row, col);
      setFormulaBarValue(cellValue || '');

      // Check current styles for toolbar feedback
      const meta = hot.getCellMeta(row, col);
      const className = meta.className || '';
      setActiveStyles({
        bold: className.includes('htBold'),
        italic: className.includes('htItalic'),
        align: className.includes('htCenter') ? 'center' : (className.includes('htRight') ? 'right' : 'left')
      });
    }
  };

  // 5. Formula bar submit
  const handleFormulaBarChange = (e) => {
    setFormulaBarValue(e.target.value);
  };

  const handleFormulaBarKeyDown = (e) => {
    if (e.key === 'Enter') {
      const hot = hotRef.current?.hotInstance;
      if (hot) {
        const match = selectedCell.match(/^([A-Z]+)(\d+)$/);
        if (match) {
          let col = 0;
          for (let i = 0; i < match[1].length; i++) {
            col = col * 26 + (match[1].charCodeAt(i) - 64);
          }
          col -= 1;
          const row = parseInt(match[2]) - 1;
          hot.setDataAtCell(row, col, formulaBarValue);
        }
      }
      e.target.blur();
    }
  };

  // 6. Sheet management
  const addSheet = () => {
    const newName = 'Sheet' + (sheets.length + 1);
    const newSheets = [...sheets, { name: newName, data: generateDefaultData(), cellMeta: generateDefaultMeta() }];
    setSheets(newSheets);
    setActiveSheetIndex(newSheets.length - 1);
    saveToServer(newSheets);
  };

  const switchSheet = (idx) => {
    setActiveSheetIndex(idx);
  };

  const renameSheet = (idx, newName) => {
    const newSheets = [...sheets];
    newSheets[idx] = { ...newSheets[idx], name: newName };
    setSheets(newSheets);
    setEditingSheetName(null);
    setSaveStatus('Saving...');
    saveToServer(newSheets);
  };

  const deleteSheet = (idx) => {
    if (sheets.length <= 1) return;
    if (!window.confirm('Delete this sheet?')) return;
    const newSheets = sheets.filter((_, i) => i !== idx);
    setSheets(newSheets);
    setActiveSheetIndex(Math.max(0, idx - 1));
    setSaveStatus('Saving...');
    saveToServer(newSheets);
  };

  // 7. Title editing
  const handleTitleChange = async (e) => {
    const newTitle = e.target.value;
    setFileData(prev => ({ ...prev, title: newTitle }));
    try {
      await api.put('/files/' + id, { title: newTitle });
    } catch (err) { /* graceful */ }
  };

  // 8. CSV Export
  const exportCSV = () => {
    const hot = hotRef.current?.hotInstance;
    if (!hot) return;
    const data = hot.getData();
    const csv = data.map(row => row.map(cell => {
      const val = (cell ?? '').toString();
      return val.includes(',') ? `"${val}"` : val;
    }).join(',')).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (fileData?.title || 'spreadsheet') + '.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  // 9. CSV Import
  const importCSV = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target.result;
        const rows = text.split('\n').map(row => {
          const cells = [];
          let current = '';
          let inQuotes = false;
          for (const char of row) {
            if (char === '"') { inQuotes = !inQuotes; }
            else if (char === ',' && !inQuotes) { cells.push(current); current = ''; }
            else { current += char; }
          }
          cells.push(current);
          return cells;
        });

        const newSheets = [...sheets];
        newSheets[activeSheetIndex] = { ...newSheets[activeSheetIndex], data: rows };
        setSheets(newSheets);
        setSaveStatus('Saving...');
        saveToServer(newSheets);
      };
      reader.readAsText(file);
    };
    input.click();
  };

  // 10. Formatting helpers
  const applyStyle = (prop, value) => {
    const hot = hotRef.current?.hotInstance;
    if (!hot) return;
    const selected = hot.getSelected();
    if (!selected) return;

    const newSheets = [...sheets];
    const currentSheet = { ...newSheets[activeSheetIndex] };
    const newMeta = [...(currentSheet.cellMeta || [])];

    selected.forEach(([r1, c1, r2, c2]) => {
      for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) {
        for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) {
          const currentMeta = hot.getCellMeta(r, c);
          let currentClassName = currentMeta.className || '';

          if (prop === 'bold') {
            currentClassName = currentClassName.includes('htBold') 
              ? currentClassName.replace('htBold', '').trim() 
              : (currentClassName + ' htBold').trim();
          } else if (prop === 'italic') {
            currentClassName = currentClassName.includes('htItalic') 
              ? currentClassName.replace('htItalic', '').trim() 
              : (currentClassName + ' htItalic').trim();
          } else if (prop === 'align-left') {
            currentClassName = currentClassName.replace(/htCenter|htRight/g, '').trim() + ' htLeft';
          } else if (prop === 'align-center') {
            currentClassName = currentClassName.replace(/htLeft|htRight/g, '').trim() + ' htCenter';
          } else if (prop === 'align-right') {
            currentClassName = currentClassName.replace(/htLeft|htCenter/g, '').trim() + ' htRight';
          }

          hot.setCellMeta(r, c, 'className', currentClassName);
          
          // Update persistent meta
          const metaIdx = newMeta.findIndex(m => m.row === r && m.col === c);
          if (metaIdx > -1) {
            newMeta[metaIdx] = { ...newMeta[metaIdx], className: currentClassName };
          } else {
            newMeta.push({ row: r, col: c, className: currentClassName });
          }
        }
      }
    });

    currentSheet.cellMeta = newMeta;
    newSheets[activeSheetIndex] = currentSheet;
    setSheets(newSheets);
    setSaveStatus('Saving...');
    saveToServer(newSheets);
    hot.render();
  };

  // Get data for chart
  const getSelectedData = () => {
    const hot = hotRef.current?.hotInstance;
    if (!hot) return null;
    const selected = hot.getSelected();
    if (!selected || selected.length === 0) return null;

    const [r1, c1, r2, c2] = selected[0];
    const minR = Math.min(r1, r2), maxR = Math.max(r1, r2);
    const minC = Math.min(c1, c2), maxC = Math.max(c1, c2);

    const data = [];
    for (let r = minR; r <= maxR; r++) {
      const row = [];
      for (let c = minC; c <= maxC; c++) {
        row.push(hot.getDataAtCell(r, c));
      }
      data.push(row);
    }
    return data;
  };

  const handleAIApply = (text) => {
    const hot = hotRef.current?.hotInstance;
    if (!hot) return;
    const selected = hot.getSelected();
    const [r, c] = selected ? selected[0] : [0, 0];
    
    // Simple text insertion for now, could be expanded to CSV parsing
    hot.setDataAtCell(r, c, text);
    // Trigger auto-save via handleAfterChange equivalent
    const newSheets = [...sheets];
    newSheets[activeSheetIndex].data[r][c] = text;
    setSheets(newSheets);
    saveToServer(newSheets);
  };

  if (!fileData) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', backgroundColor: 'var(--bg-secondary)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <RotateCcw size={24} className="animate-spin" style={{ color: 'var(--accent-primary)' }} />
          <span style={{ color: 'var(--text-secondary)' }}>Loading spreadsheet...</span>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', backgroundColor: 'var(--bg-primary)', overflow: 'hidden' }}>

      {/* Top Header Bar */}
      <div style={{
        padding: '8px 16px',
        borderBottom: '1px solid var(--border-color)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'var(--bg-primary)',
        minHeight: '48px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button onClick={() => navigate('/')} style={{ padding: '6px', color: 'var(--text-secondary)', borderRadius: '50%' }}>
            <ArrowLeft size={20} />
          </button>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <input
              value={fileData.title}
              onChange={handleTitleChange}
              style={{
                fontSize: '16px', fontWeight: '500', border: 'none', background: 'transparent',
                outline: 'none', padding: '2px 6px', borderRadius: '4px', cursor: 'text',
                color: 'var(--text-primary)'
              }}
              onFocus={(e) => e.target.style.backgroundColor = 'var(--bg-secondary)'}
              onBlur={(e) => e.target.style.backgroundColor = 'transparent'}
            />
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: 'var(--text-secondary)', paddingLeft: '6px' }}>
              {saveStatus === 'Saving...' ? <RotateCcw size={10} /> : <Check size={10} />}
              {saveStatus}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button className="btn-secondary" onClick={importCSV} style={{ padding: '6px 10px', fontSize: '13px' }}>
            <Upload size={14} /> Import
          </button>
          <button className="btn-secondary" onClick={exportCSV} style={{ padding: '6px 10px', fontSize: '13px' }}>
            <Download size={14} /> Export
          </button>
          <button
            className={`btn-secondary ${showChartPanel ? 'active' : ''}`}
            onClick={() => setShowChartPanel(!showChartPanel)}
            style={{ padding: '6px 10px', fontSize: '13px' }}
          >
            <BarChart3 size={14} /> Chart
          </button>
        </div>
      </div>

      {/* Formatting Toolbar */}
      <div style={{
        padding: '4px 16px',
        borderBottom: '1px solid var(--border-color)',
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        backgroundColor: 'var(--bg-secondary)',
        minHeight: '36px',
        flexWrap: 'wrap'
      }}>
            {/* Formatting Group */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '2px', borderRight: '1px solid var(--border-color)', paddingRight: '12px', marginRight: '4px' }}>
              <button 
                onClick={() => applyStyle('bold')} 
                className={`toolbar-btn ${activeStyles.bold ? 'active' : ''}`}
                style={{ backgroundColor: activeStyles.bold ? 'var(--bg-hover)' : 'transparent', color: activeStyles.bold ? 'var(--accent-primary)' : 'var(--text-secondary)' }}
              >
                <Bold size={18} />
              </button>
              <button 
                onClick={() => applyStyle('italic')} 
                className={`toolbar-btn ${activeStyles.italic ? 'active' : ''}`}
                style={{ backgroundColor: activeStyles.italic ? 'var(--bg-hover)' : 'transparent', color: activeStyles.italic ? 'var(--accent-primary)' : 'var(--text-secondary)' }}
              >
                <Italic size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '2px', borderRight: '1px solid var(--border-color)', paddingRight: '12px', marginRight: '4px' }}>
              <button 
                onClick={() => applyStyle('align-left')} 
                className={`toolbar-btn ${activeStyles.align === 'left' ? 'active' : ''}`}
                style={{ backgroundColor: activeStyles.align === 'left' ? 'var(--bg-hover)' : 'transparent', color: activeStyles.align === 'left' ? 'var(--accent-primary)' : 'var(--text-secondary)' }}
              >
                <AlignLeft size={18} />
              </button>
              <button 
                onClick={() => applyStyle('align-center')} 
                className={`toolbar-btn ${activeStyles.align === 'center' ? 'active' : ''}`}
                style={{ backgroundColor: activeStyles.align === 'center' ? 'var(--bg-hover)' : 'transparent', color: activeStyles.align === 'center' ? 'var(--accent-primary)' : 'var(--text-secondary)' }}
              >
                <AlignCenter size={18} />
              </button>
              <button 
                onClick={() => applyStyle('align-right')} 
                className={`toolbar-btn ${activeStyles.align === 'right' ? 'active' : ''}`}
                style={{ backgroundColor: activeStyles.align === 'right' ? 'var(--bg-hover)' : 'transparent', color: activeStyles.align === 'right' ? 'var(--accent-primary)' : 'var(--text-secondary)' }}
              >
                <AlignRight size={18} />
              </button>
            </div>

        <div style={{ width: '1px', height: '20px', backgroundColor: 'var(--border-color)', margin: '0 6px' }} />

        <span style={{ fontSize: '12px', color: 'var(--text-secondary)', marginLeft: '8px' }}>
          Formulas: =SUM() =AVERAGE() =MIN() =MAX() =IF()
        </span>
      </div>

      {/* Formula Bar */}
      <div style={{
        padding: '4px 16px',
        borderBottom: '1px solid var(--border-color)',
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        backgroundColor: 'var(--bg-primary)',
        minHeight: '32px'
      }}>
        <div style={{
          padding: '2px 8px',
          backgroundColor: 'var(--bg-secondary)',
          borderRadius: '4px',
          fontSize: '13px',
          fontWeight: '600',
          minWidth: '42px',
          textAlign: 'center',
          color: 'var(--text-primary)',
          border: '1px solid var(--border-color)'
        }}>
          {selectedCell}
        </div>
        <div style={{ width: '1px', height: '20px', backgroundColor: 'var(--border-color)' }} />
        <span style={{ fontSize: '13px', fontWeight: '500', color: 'var(--text-secondary)' }}>fx</span>
        <input
          value={formulaBarValue}
          onChange={handleFormulaBarChange}
          onKeyDown={handleFormulaBarKeyDown}
          placeholder="Enter formula or value..."
          style={{
            flex: 1,
            border: 'none',
            outline: 'none',
            fontSize: '13px',
            backgroundColor: 'transparent',
            padding: '4px 8px',
            color: 'var(--text-primary)',
            fontFamily: "'Consolas', 'Courier New', monospace"
          }}
        />
      </div>

      {/* Main Content: Grid + Chart */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

        {/* Grid Area */}
        <div style={{ flex: 1, overflow: 'hidden' }} className="spreadsheet-grid-wrapper">
          <HotTable
            ref={hotRef}
            data={sheets[activeSheetIndex]?.data || generateDefaultData()}
            rowHeaders={true}
            colHeaders={true}
            width="100%"
            height="100%"
            licenseKey="non-commercial-and-evaluation"
            formulas={{ engine: hyperformulaInstance }}
            contextMenu={true}
            manualColumnResize={true}
            manualRowResize={true}
            filters={true}
            dropdownMenu={true}
            multiColumnSorting={true}
            fixedRowsTop={0}
            fixedColumnsStart={0}
            comments={true}
            mergeCells={true}
            undo={true}
            afterChange={handleAfterChange}
            afterSelectionEnd={handleAfterSelectionEnd}
            stretchH="all"
            className="htCustomTheme"
            cells={(row, col) => {
                const cellMeta = sheets[activeSheetIndex]?.cellMeta || [];
                const meta = cellMeta.find(m => m.row === row && m.col === col);
                if (meta) {
                    return { className: meta.className };
                }
                return {};
            }}
          />
        </div>

        {/* Chart Panel */}
        {showChartPanel && (
          <ChartPanel
            getSelectedData={getSelectedData}
            onClose={() => setShowChartPanel(false)}
          />
        )}
      </div>

      {/* Global AI Copilot */}
      <AICopilot 
        type="spreadsheet" 
        context={{ 
            data: sheets[activeSheetIndex]?.data, 
            title: fileData?.title,
            sheetName: sheets[activeSheetIndex]?.name
        }} 
        onApply={handleAIApply} 
      />

      {/* Bottom Sheet Tabs */}
      <div style={{
        borderTop: '1px solid var(--border-color)',
        display: 'flex',
        alignItems: 'center',
        gap: '0',
        backgroundColor: 'var(--bg-secondary)',
        minHeight: '36px',
        padding: '0 8px'
      }}>
        <button
          onClick={addSheet}
          style={{ padding: '6px 10px', color: 'var(--text-secondary)', borderRadius: '4px' }}
          title="Add Sheet"
        >
          <Plus size={16} />
        </button>

        <div style={{ width: '1px', height: '22px', backgroundColor: 'var(--border-color)', margin: '0 4px' }} />

        {sheets.map((sheet, idx) => (
          <div
            key={idx}
            onClick={() => switchSheet(idx)}
            onDoubleClick={() => setEditingSheetName(idx)}
            style={{
              padding: '6px 14px',
              fontSize: '13px',
              fontWeight: idx === activeSheetIndex ? '600' : '400',
              color: idx === activeSheetIndex ? 'var(--accent-primary)' : 'var(--text-secondary)',
              backgroundColor: idx === activeSheetIndex ? 'var(--bg-primary)' : 'transparent',
              borderTop: idx === activeSheetIndex ? '2px solid var(--accent-primary)' : '2px solid transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.15s ease',
              borderRadius: '0'
            }}
          >
            {editingSheetName === idx ? (
              <input
                autoFocus
                defaultValue={sheet.name}
                onBlur={(e) => renameSheet(idx, e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') renameSheet(idx, e.target.value); }}
                style={{ width: '80px', fontSize: '13px', border: '1px solid var(--accent-primary)', borderRadius: '3px', padding: '1px 4px', outline: 'none', backgroundColor: 'var(--bg-primary)', color: 'var(--text-primary)' }}
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <span>{sheet.name}</span>
            )}
            {sheets.length > 1 && idx === activeSheetIndex && (
              <button
                onClick={(e) => { e.stopPropagation(); deleteSheet(idx); }}
                style={{ padding: '2px', color: 'var(--text-secondary)', opacity: 0.6 }}
              >
                <X size={12} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

// Toolbar button style
const toolBtnStyle = {
  padding: '4px 7px',
  borderRadius: '4px',
  color: 'var(--text-primary)',
  cursor: 'pointer',
  display: 'flex',
  alignItems: 'center'
};
