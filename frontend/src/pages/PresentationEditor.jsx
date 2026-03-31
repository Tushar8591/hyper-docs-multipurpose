import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/api';
import { 
    Canvas, 
    StaticCanvas, 
    IText, 
    Rect, 
    Circle, 
    FabricImage,
    util
} from 'fabric';
import { 
  ArrowLeft, Plus, Trash2, Copy, Play, Download, 
  Type, Square, Circle, Image as ImageIcon, 
  ChevronLeft, ChevronRight, Save, Check, RotateCcw,
  MousePointer2, Palette, Layers, Type as FontIcon,
  Layout, BarChart3, Presentation as SlideIcon, Wand2
} from 'lucide-react';
import AICopilot from '../components/AI/AICopilot';
import { debounce } from 'lodash';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import pptxgen from 'pptxgenjs';
import { io } from 'socket.io-client';

const SAVE_INTERVAL_MS = 3000;
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 450; // 16:9 Aspect Ratio

export default function PresentationEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canvasRef = useRef(null);
  const [fabricCanvas, setFabricCanvas] = useState(null);
  
  const [presentation, setPresentation] = useState(null);
  const [slides, setSlides] = useState([
    { id: 'slide-1', objects: [], background: '#ffffff' }
  ]);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [saveStatus, setSaveStatus] = useState('Saved');
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [selectedObject, setSelectedObject] = useState(null);
  const [socket, setSocket] = useState(null);

  // 0. Setup Socket.io Connection
  useEffect(() => {
    const s = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000');
    setSocket(s);
    return () => s.disconnect();
  }, []);

  // 0.5 Connect Socket to Room
  useEffect(() => {
    if (!socket || !presentation) return;
    socket.emit('join-room', id);

    socket.on('receive-changes', (delta) => {
        if (delta.type === 'fabric') {
            setSlides(delta.slides);
        }
    });

    return () => socket.off('receive-changes');
  }, [socket, presentation, id]);

  // 1. Fetch Presentation Data
  useEffect(() => {
    const fetchPresentation = async () => {
      try {
        const res = await api.get(`/files/${id}`);
        setPresentation(res.data);
        if (res.data.content) {
          try {
            const parsed = JSON.parse(res.data.content);
            if (Array.isArray(parsed) && parsed.length > 0) {
              setSlides(parsed);
            }
          } catch (e) {
            console.error('Failed to parse presentation content:', e);
          }
        }
      } catch (err) {
        console.error('Failed to load presentation:', err);
      }
    };
    fetchPresentation();
  }, [id]);

  // 2. Initialize Fabric Canvas
  useEffect(() => {
    const canvas = new Canvas(canvasRef.current, {
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      backgroundColor: '#ffffff'
    });

    canvas.on('selection:created', (e) => setSelectedObject(e.selected[0]));
    canvas.on('selection:updated', (e) => setSelectedObject(e.selected[0]));
    canvas.on('selection:cleared', () => setSelectedObject(null));
    canvas.on('object:modified', () => updateSlideContent(canvas));
    canvas.on('object:added', () => updateSlideContent(canvas));
    canvas.on('object:removed', () => updateSlideContent(canvas));

    setFabricCanvas(canvas);

    return () => {
      canvas.dispose();
    };
  }, []);

  // 3. Load Active Slide into Canvas
  useEffect(() => {
    const loadSlide = async () => {
      if (!fabricCanvas || !slides[activeSlideIndex]) return;

      fabricCanvas.clear();
      // Ensure color is set before objects
      fabricCanvas.backgroundColor = slides[activeSlideIndex].background || '#ffffff';
      
      if (slides[activeSlideIndex].objects && slides[activeSlideIndex].objects.length > 0) {
        // Fabric v7 loadFromJSON returns a Promise
        await fabricCanvas.loadFromJSON({ objects: slides[activeSlideIndex].objects });
      }
      
      fabricCanvas.renderAll();
    };
    
    loadSlide();
  }, [activeSlideIndex, fabricCanvas, slides]);

  // 4. Update local state when canvas changes
  const updateSlideContent = (canvas) => {
    const json = canvas.toJSON();
    const newSlides = [...slides];
    newSlides[activeSlideIndex] = {
      ...newSlides[activeSlideIndex],
      objects: json.objects,
      background: canvas.backgroundColor
    };
    setSlides(newSlides);
    setSaveStatus('Saving...');
    saveToServer(newSlides);

    // Broadcast change
    if (socket) {
        socket.emit('send-changes', { roomId: id, delta: { type: 'fabric', slides: newSlides } });
    }
  };

  // 5. Auto-save logic
  const saveToServer = useCallback(
    debounce(async (slidesData) => {
      try {
        await api.put(`/files/${id}`, {
          content: JSON.stringify(slidesData)
        });
        setSaveStatus('Saved');
      } catch (err) {
        console.error('Failed to save:', err);
        setSaveStatus('Failed');
      }
    }, SAVE_INTERVAL_MS),
    [id]
  );

  // 6. Slide Management
  const addSlide = () => {
    const newSlide = { id: `slide-${Date.now()}`, objects: [], background: '#ffffff' };
    const newSlides = [...slides, newSlide];
    setSlides(newSlides);
    setActiveSlideIndex(newSlides.length - 1);
    saveToServer(newSlides);
  };

  const deleteSlide = (index) => {
    if (slides.length <= 1) return;
    const newSlides = slides.filter((_, i) => i !== index);
    setSlides(newSlides);
    setActiveSlideIndex(Math.max(0, index - 1));
    saveToServer(newSlides);
  };

  const duplicateSlide = (index) => {
    const slideToCopy = slides[index];
    const newSlide = { ...slideToCopy, id: `slide-${Date.now()}` };
    const newSlides = [...slides];
    newSlides.splice(index + 1, 0, newSlide);
    setSlides(newSlides);
    setActiveSlideIndex(index + 1);
    saveToServer(newSlides);
  };

  const moveSlide = (index, direction) => {
    if ((direction === -1 && index === 0) || (direction === 1 && index === slides.length - 1)) return;
    const newSlides = [...slides];
    const temp = newSlides[index];
    newSlides[index] = newSlides[index + direction];
    newSlides[index + direction] = temp;
    setSlides(newSlides);
    setActiveSlideIndex(index + direction);
    saveToServer(newSlides);
  };

  const applyTemplate = (type) => {
    if (!fabricCanvas) return;
    fabricCanvas.clear();
    
    if (type === 'title') {
        const title = new IText('Presentation Title', {
            left: CANVAS_WIDTH / 2,
            top: CANVAS_HEIGHT / 2 - 40,
            originX: 'center',
            fontFamily: 'Inter',
            fontSize: 48,
            fontWeight: 'bold',
            fill: '#111827'
        });
        const subtitle = new IText('Subtitle goes here', {
            left: CANVAS_WIDTH / 2,
            top: CANVAS_HEIGHT / 2 + 40,
            originX: 'center',
            fontFamily: 'Inter',
            fontSize: 24,
            fill: '#6b7280'
        });
        fabricCanvas.add(title, subtitle);
    } else if (type === 'content') {
        const title = new IText('Slide Title', {
            left: 40,
            top: 40,
            fontFamily: 'Inter',
            fontSize: 32,
            fontWeight: 'bold',
            fill: '#111827'
        });
        const bullets = new IText('• Bullet point 1\n• Bullet point 2\n• Bullet point 3', {
            left: 40,
            top: 100,
            fontFamily: 'Inter',
            fontSize: 20,
            lineHeight: 1.5,
            fill: '#374151'
        });
        fabricCanvas.add(title, bullets);
    }
    fabricCanvas.renderAll();
    updateSlideContent(fabricCanvas);
  };

  // 7. Object Creation Helpers
  const addText = () => {
    if (!fabricCanvas) return;
    const text = new IText('Double click to edit', {
      left: 100,
      top: 100,
      fontFamily: 'Inter',
      fontSize: 24,
      fill: '#333333'
    });
    fabricCanvas.add(text);
    fabricCanvas.setActiveObject(text);
  };

  const addRect = () => {
    if (!fabricCanvas) return;
    const rect = new Rect({
      left: 100,
      top: 100,
      fill: '#3b82f6',
      width: 100,
      height: 100,
      rx: 8, ry: 8
    });
    fabricCanvas.add(rect);
    fabricCanvas.setActiveObject(rect);
  };

  const addCircle = () => {
    if (!fabricCanvas) return;
    const circle = new Circle({
      left: 100,
      top: 100,
      fill: '#10b981',
      radius: 50
    });
    fabricCanvas.add(circle);
    fabricCanvas.setActiveObject(circle);
  };

  const addImage = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = (e) => {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (f) => {
        const data = f.target.result;
        FabricImage.fromURL(data).then((img) => {
          img.scaleToWidth(200);
          fabricCanvas.add(img);
          fabricCanvas.centerObject(img);
          fabricCanvas.setActiveObject(img);
          fabricCanvas.renderAll();
        });
      };
      reader.readAsDataURL(file);
    };
    input.click();
  };

  // 8. Properties Update
  const updateObjectProperty = (prop, value) => {
    if (!selectedObject) return;
    selectedObject.set(prop, value);
    fabricCanvas.renderAll();
    updateSlideContent(fabricCanvas);
  };

  // 9. Export Functions
  const exportAsPDF = async () => {
    const pdf = new jsPDF('l', 'px', [CANVAS_WIDTH, CANVAS_HEIGHT]);
    setSaveStatus('Exporting PDF...');
    
    for (let i = 0; i < slides.length; i++) {
      if (i > 0) pdf.addPage([CANVAS_WIDTH, CANVAS_HEIGHT], 'l');
      
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = CANVAS_WIDTH;
      tempCanvas.height = CANVAS_HEIGHT;
      const fTempCanvas = new StaticCanvas(tempCanvas);
      
      await new Promise(resolve => {
        fTempCanvas.setBackgroundColor(slides[i].background || '#ffffff');
        fTempCanvas.loadFromJSON({ objects: slides[i].objects }).then(() => {
            fTempCanvas.renderAll();
            const imgData = fTempCanvas.toDataURL({ format: 'png' });
            pdf.addImage(imgData, 'PNG', 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
            resolve();
        });
      });
      fTempCanvas.dispose();
    }
    
    pdf.save(`${presentation.title || 'presentation'}.pdf`);
    setSaveStatus('Saved');
  };

  const exportAsPPTX = async () => {
    const pptx = new pptxgen();
    setSaveStatus('Exporting PPTX...');

    for (let i = 0; i < slides.length; i++) {
        const slide = pptx.addSlide();
        const s = slides[i];
        
        // Background
        slide.background = { fill: (s.background || '#ffffff').replace('#', '') };

        // Objects
        if (s.objects) {
            s.objects.forEach(obj => {
                const x = (obj.left / CANVAS_WIDTH) * 10; // Convert to inches (approx)
                const y = (obj.top / CANVAS_HEIGHT) * 5.625;
                const w = ((obj.width * obj.scaleX) / CANVAS_WIDTH) * 10;
                const h = ((obj.height * obj.scaleY) / CANVAS_HEIGHT) * 5.625;

                if (obj.type === 'i-text' || obj.type === 'text') {
                    slide.addText(obj.text, {
                        x, y, w, h,
                        fontSize: obj.fontSize,
                        color: (obj.fill || '#000000').replace('#', ''),
                        fontFace: obj.fontFamily
                    });
                } else if (obj.type === 'rect') {
                    slide.addShape(pptx.ShapeType.rect, {
                        x, y, w, h,
                        fill: { color: (obj.fill || '#000000').replace('#', '') }
                    });
                } else if (obj.type === 'circle') {
                    slide.addShape(pptx.ShapeType.ellipse, {
                        x, y, w, h,
                        fill: { color: (obj.fill || '#000000').replace('#', '') }
                    });
                } else if (obj.type === 'image') {
                    slide.addImage({
                        data: obj.src,
                        x, y, w, h
                    });
                }
            });
        }
    }

    await pptx.writeFile({ fileName: `${presentation.title || 'presentation'}.pptx` });
    setSaveStatus('Saved');
  };

  const addChart = () => {
    // This is a complex feature that would require a modal or panel to select data
    // For now, let's add a placeholder rectangle with a chart icon
    if (!fabricCanvas) return;
    FabricImage.fromURL('https://cdn-icons-png.flaticon.com/512/3589/3589868.png').then((img) => {
        img.scaleToWidth(200);
        fabricCanvas.add(img);
        fabricCanvas.centerObject(img);
        fabricCanvas.setActiveObject(img);
        fabricCanvas.renderAll();
    });
  };

  // 10. Drag and Drop slide reordering
  const handleDragStart = (e, index) => {
    e.dataTransfer.setData('slideIndex', index);
  };

  const handleDragOver = (e) => {
    e.preventDefault(); // Allow drop
  };

  const handleDrop = (e, targetIndex) => {
    const sourceIndex = parseInt(e.dataTransfer.getData('slideIndex'));
    if (sourceIndex === targetIndex) return;
    
    const newSlides = [...slides];
    const [removed] = newSlides.splice(sourceIndex, 1);
    newSlides.splice(targetIndex, 0, removed);
    
    setSlides(newSlides);
    setActiveSlideIndex(targetIndex);
    saveToServer(newSlides);
  };

  const handleAIApply = (text) => {
    // Treat AI text as a request to add a new slide with that content
    const newSlide = {
        id: Date.now(),
        objects: [
            { id: 't1', type: 'text', text: text, left: 100, top: 100, fontSize: 24, fill: '#000000' }
        ]
    };
    const newSlides = [...slides, newSlide];
    setSlides(newSlides);
    setActiveSlideIndex(newSlides.length - 1);
    saveToServer(newSlides);
  };

  if (!presentation) return <div className="flex items-center justify-center h-screen bg-gray-50">Loading Presentation...</div>;

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-white text-gray-900" style={{ fontFamily: 'Inter, sans-serif' }}>
      
      {/* Top Header */}
      <header className="h-14 border-b flex items-center justify-between px-4 bg-white z-20">
        <div className="flex items-center gap-4">
          <button onClick={() => navigate('/')} className="p-2 hover:bg-gray-100 rounded-full transition-colors text-gray-500">
            <ArrowLeft size={20} />
          </button>
          <div className="flex flex-col">
            <h1 className="text-sm font-semibold">{presentation.title}</h1>
            <div className="flex items-center gap-1.5 text-[11px] text-gray-400">
              {saveStatus === 'Saving...' ? <RotateCcw size={10} className="animate-spin" /> : <Check size={10} />}
              {saveStatus}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button onClick={() => setIsPreviewMode(true)} className="flex items-center gap-2 px-4 py-1.5 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 transition-all shadow-sm">
            <Play size={14} fill="currentColor" /> Present
          </button>
          <div className="h-6 w-[1px] bg-gray-200 mx-1" />
          <button onClick={exportAsPDF} className="p-2 hover:bg-gray-100 rounded-md text-gray-600 transition-colors" title="Export as PDF">
            <Download size={18} />
          </button>
          <button onClick={exportAsPPTX} className="p-1 px-3 bg-gray-100 hover:bg-gray-200 rounded-md text-xs font-bold text-gray-600 transition-colors" title="Export as PPTX">
            PPTX
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex flex-1 overflow-hidden bg-gray-50">
        
        {/* Left Sidebar - Thumbnails */}
        <aside className="w-64 border-r bg-white flex flex-col overflow-hidden">
          <div className="p-4 border-b flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Slides</span>
            <button onClick={addSlide} className="p-1.5 hover:bg-blue-50 text-blue-600 rounded-md transition-colors">
              <Plus size={18} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
            {slides.map((slide, idx) => (
              <div 
                key={slide.id}
                onClick={() => setActiveSlideIndex(idx)}
                draggable={true}
                onDragStart={(e) => handleDragStart(e, idx)}
                onDragOver={handleDragOver}
                onDrop={(e) => handleDrop(e, idx)}
                className={`group relative cursor-grab active:cursor-grabbing rounded-lg border-2 transition-all p-1 ${activeSlideIndex === idx ? 'border-blue-500 bg-blue-50/30' : 'border-transparent hover:border-gray-200 bg-white shadow-sm'}`}
              >
                <div className="absolute -left-5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-300 w-4 text-center">
                  {idx + 1}
                </div>
                {/* Thumbnail Preview */}
                <div 
                  className="aspect-video w-full rounded-md border bg-white flex items-center justify-center overflow-hidden"
                  style={{ backgroundColor: slide.background }}
                >
                  {slide.objects?.length > 0 ? (
                    <div className="text-[10px] text-gray-400 flex flex-col items-center">
                      <SlideIcon size={16} className="mb-1 opacity-20" />
                      {slide.objects.length} Elements
                    </div>
                  ) : (
                    <span className="text-[10px] text-gray-300 italic">Empty Slide</span>
                  )}
                </div>
                
                {/* Tooltip actions */}
                <div className="absolute right-2 top-2 opacity-0 group-hover:opacity-100 flex gap-1 transition-opacity">
                  <button onClick={(e) => { e.stopPropagation(); moveSlide(idx, -1); }} disabled={idx === 0} className="p-1 bg-white border rounded shadow-sm hover:text-blue-500 disabled:opacity-30"><ChevronLeft size={12} className="rotate-90" /></button>
                  <button onClick={(e) => { e.stopPropagation(); moveSlide(idx, 1); }} disabled={idx === slides.length - 1} className="p-1 bg-white border rounded shadow-sm hover:text-blue-500 disabled:opacity-30"><ChevronLeft size={12} className="-rotate-90" /></button>
                  <button onClick={(e) => { e.stopPropagation(); duplicateSlide(idx); }} className="p-1 bg-white border rounded shadow-sm hover:text-blue-500"><Copy size={12} /></button>
                  <button onClick={(e) => { e.stopPropagation(); deleteSlide(idx); }} className="p-1 bg-white border rounded shadow-sm hover:text-red-500"><Trash2 size={12} /></button>
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Editor Area */}
        <main className="flex-1 flex flex-col overflow-hidden">
          
          {/* Main Canvas Toolbar */}
          <div className="h-12 border-b bg-white flex items-center px-4 gap-2 z-10 shadow-sm">
            <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-lg">
              <button onClick={() => fabricCanvas?.setCursor('default')} className="p-1.5 hover:bg-white rounded-md text-gray-600 transition-all shadow-none hover:shadow-sm" title="Select"><MousePointer2 size={18} /></button>
              <button onClick={addText} className="p-1.5 hover:bg-white rounded-md text-gray-600 transition-all" title="Text"><Type size={18} /></button>
              <button onClick={addRect} className="p-1.5 hover:bg-white rounded-md text-gray-600 transition-all" title="Rectangle"><Square size={18} /></button>
              <button onClick={addCircle} className="p-1.5 hover:bg-white rounded-md text-gray-600 transition-all" title="Circle"><Circle size={18} /></button>
              <button onClick={addImage} className="p-1.5 hover:bg-white rounded-md text-gray-600 transition-all" title="Image"><ImageIcon size={18} /></button>
              <button onClick={addChart} className="p-1.5 hover:bg-white rounded-md text-gray-600 transition-all" title="Charts"><BarChart3 size={18} /></button>
            </div>

            <div className="h-6 w-[1px] bg-gray-200 mx-2" />

            {/* Contextual Toolbar (Selected Object) */}
            {selectedObject && (
              <div className="flex items-center gap-3 animate-fade-in">
                <div className="flex items-center gap-1.5">
                  <Palette size={14} className="text-gray-400" />
                  <input 
                    type="color" 
                    value={selectedObject.fill} 
                    onChange={(e) => updateObjectProperty('fill', e.target.value)}
                    className="w-6 h-6 p-0 border-0 cursor-pointer bg-transparent"
                  />
                </div>
                {selectedObject.type === 'i-text' && (
                  <div className="flex items-center gap-2">
                    <FontIcon size={14} className="text-gray-400" />
                    <select 
                      value={selectedObject.fontFamily}
                      onChange={(e) => updateObjectProperty('fontFamily', e.target.value)}
                      className="text-xs bg-gray-50 border rounded px-1.5 py-1 outline-none"
                    >
                      <option value="Inter">Inter</option>
                      <option value="Arial">Arial</option>
                      <option value="Georgia">Georgia</option>
                      <option value="Monospace">Monospace</option>
                    </select>
                  </div>
                )}
                <div className="h-6 w-[1px] bg-gray-200 mx-1" />
                <button 
                  onClick={() => { fabricCanvas.remove(selectedObject); fabricCanvas.discardActiveObject(); fabricCanvas.renderAll(); }}
                  className="p-1.5 hover:bg-red-50 text-red-500 rounded-md transition-all"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            )}
          </div>

          {/* Canvas Wrapper */}
          <div className="flex-1 flex items-center justify-center p-12 overflow-auto relative">
            <div 
              className="shadow-[0_20px_50px_rgba(0,0,0,0.1)] bg-white relative transition-all duration-300"
              style={{ width: CANVAS_WIDTH, height: CANVAS_HEIGHT }}
            >
              <canvas ref={canvasRef} />
            </div>
            
            {/* Quick Navigation Overlay */}
            <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex items-center gap-4 bg-white/80 backdrop-blur px-4 py-2 rounded-full border shadow-lg border-white/50">
              <button 
                onClick={() => setActiveSlideIndex(Math.max(0, activeSlideIndex - 1))}
                disabled={activeSlideIndex === 0}
                className="p-2 hover:bg-gray-100 disabled:opacity-30 rounded-full transition-all"
              >
                <ChevronLeft size={20} />
              </button>
              <span className="text-xs font-bold text-gray-500 tabular-nums">
                {activeSlideIndex + 1} / {slides.length}
              </span>
              <button 
                onClick={() => setActiveSlideIndex(Math.min(slides.length - 1, activeSlideIndex + 1))}
                disabled={activeSlideIndex === slides.length - 1}
                className="p-2 hover:bg-gray-100 disabled:opacity-30 rounded-full transition-all"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
        </main>

        {/* Right Sidebar - Properties/Theme */}
        <aside className="w-64 border-l bg-white hidden xl:flex flex-col overflow-hidden">
          <div className="p-4 border-b flex items-center gap-2">
            <Palette size={16} className="text-blue-500" />
            <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Design</span>
          </div>
          <div className="p-4 space-y-6 overflow-y-auto">
             <section>
                <label className="text-[10px] font-bold text-gray-400 uppercase mb-3 block">Slide Background</label>
                <div className="grid grid-cols-4 gap-2">
                  {['#ffffff', '#f8fafc', '#111827', '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6'].map(color => (
                    <button 
                      key={color} 
                      onClick={() => {
                        const newSlides = [...slides];
                        newSlides[activeSlideIndex].background = color;
                        setSlides(newSlides);
                        fabricCanvas.setBackgroundColor(color, () => fabricCanvas.renderAll());
                        saveToServer(newSlides);
                      }}
                      className={`w-full aspect-square rounded-md border ${slides[activeSlideIndex].background === color ? 'ring-2 ring-blue-500 ring-offset-2' : ''}`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
             </section>
             
             <section>
                <label className="text-[10px] font-bold text-gray-400 uppercase mb-3 block">Templates</label>
                <div className="space-y-2">
                  <button onClick={() => applyTemplate('title')} className="w-full p-3 border rounded-lg text-left hover:bg-gray-50 flex items-center gap-3 transition-colors">
                    <div className="w-10 h-6 bg-gray-200 rounded border border-dashed" />
                    <div>
                      <div className="text-xs font-semibold">Title Slide</div>
                      <div className="text-[10px] text-gray-400">Centered text layout</div>
                    </div>
                  </button>
                  <button onClick={() => applyTemplate('content')} className="w-full p-3 border rounded-lg text-left hover:bg-gray-50 flex items-center gap-3 transition-colors">
                    <div className="w-10 h-6 bg-gray-200 rounded flex flex-col gap-1 p-1">
                      <div className="h-1 w-full bg-gray-300" />
                      <div className="h-2 w-full bg-gray-300" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold">Content Slide</div>
                      <div className="text-[10px] text-gray-400">Bullet points layout</div>
                    </div>
                  </button>
                </div>
             </section>
          </div>
        </aside>
      </div>

      {/* Presentation Mode Modal */}
      {isPreviewMode && (
        <div className="fixed inset-0 z-[100] bg-black flex items-center justify-center p-0 m-0">
          <div className="w-full h-full relative flex items-center justify-center overflow-hidden">
            <PresentationMode 
              slides={slides} 
              activeIdx={activeSlideIndex} 
              onClose={() => setIsPreviewMode(false)} 
            />
          </div>
        </div>
      )}
      
      <div style={{ position: 'fixed', bottom: '16px', left: '260px', right: '16px', display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
        <div style={{ pointerEvents: 'auto', backgroundColor: 'white', padding: '4px 12px', borderRadius: '9999px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', border: '1px solid #e5e7eb', fontSize: '12px', color: '#6b7280' }}>
          {saveStatus}
        </div>
      </div>

      {/* Global AI Copilot */}
      <AICopilot 
        type="presentation" 
        context={{ 
            slides,
            activeSlide: slides[activeSlideIndex],
            title: presentation?.title
        }} 
        onApply={handleAIApply} 
      />
    </div>
  );
}

// Sub-component for Presentation Mode
function PresentationMode({ slides, activeIdx, onClose }) {
  const [current, setCurrent] = useState(activeIdx);
  const canvasRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' || e.key === ' ') setCurrent(c => Math.min(slides.length - 1, c + 1));
      if (e.key === 'ArrowLeft') setCurrent(c => Math.max(0, c - 1));
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [slides.length, onClose]);

  useEffect(() => {
    const canvas = new StaticCanvas(canvasRef.current, {
      width: window.innerWidth,
      height: window.innerWidth * (CANVAS_HEIGHT / CANVAS_WIDTH), // Maintain aspect ratio
      backgroundColor: slides[current].background
    });

    // Scale content to fit screen
    const scale = window.innerWidth / CANVAS_WIDTH;
    
    if (slides[current].objects) {
      canvas.loadFromJSON({ objects: slides[current].objects }).then(() => {
        canvas.getObjects().forEach(obj => {
          obj.set({
            scaleX: (obj.scaleX || 1) * scale,
            scaleY: (obj.scaleY || 1) * scale,
            left: (obj.left || 0) * scale,
            top: (obj.top || 0) * scale,
          });
          obj.setCoords();
        });
        canvas.renderAll();
      });
    }

    return () => canvas.dispose();
  }, [current, slides]);

  return (
    <div className="w-full h-full flex items-center justify-center bg-black animate-fade-in overflow-hidden cursor-none">
       <canvas ref={canvasRef} />
       
       <div className="absolute bottom-8 right-8 flex gap-4 opacity-0 hover:opacity-100 transition-opacity">
          <button onClick={onClose} className="px-6 py-2 bg-white/20 hover:bg-white/30 backdrop-blur rounded-full text-white text-sm font-medium border border-white/20 pointer-events-auto">
            Exit Presentation
          </button>
       </div>

       <div className="absolute top-8 left-1/2 -translate-x-1/2 text-white/40 text-xs font-medium tracking-widest uppercase pointer-events-none">
         Slide {current + 1} of {slides.length}
       </div>
    </div>
  );
}
