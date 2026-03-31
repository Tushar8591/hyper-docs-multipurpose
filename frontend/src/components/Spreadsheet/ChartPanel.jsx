import React, { useState, useMemo } from 'react';
import { X, BarChart3, TrendingUp, PieChart as PieChartIcon } from 'lucide-react';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';

const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

const ChartPanel = ({ getSelectedData, onClose }) => {
  const [chartType, setChartType] = useState('bar');
  const [chartData, setChartData] = useState(null);

  const generateChart = () => {
    const raw = getSelectedData();
    if (!raw || raw.length === 0) {
      alert('Please select some data in the grid first (highlight cells with data).');
      return;
    }

    // Assume first row is headers/labels, subsequent rows are data
    const headers = raw[0];
    const dataRows = raw.slice(1);

    if (chartType === 'pie') {
      // For pie: first column = label, second column = value
      const pieData = dataRows.map((row) => ({
        name: row[0] || 'Unknown',
        value: parseFloat(row[1]) || 0
      })).filter(d => d.value > 0);
      setChartData(pieData);
    } else {
      // For bar/line: first column = label, rest = series
      const formatted = dataRows.map((row) => {
        const obj = { name: row[0] || '' };
        for (let i = 1; i < headers.length; i++) {
          obj[headers[i] || `Col${i}`] = parseFloat(row[i]) || 0;
        }
        return obj;
      });
      setChartData(formatted);
    }
  };

  const seriesKeys = useMemo(() => {
    if (!chartData || chartData.length === 0) return [];
    return Object.keys(chartData[0]).filter(k => k !== 'name');
  }, [chartData]);

  return (
    <div style={{
      width: '380px',
      borderLeft: '1px solid var(--border-color)',
      backgroundColor: 'var(--bg-primary)',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }}>
      {/* Header */}
      <div style={{
        padding: '14px 16px',
        borderBottom: '1px solid var(--border-color)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <BarChart3 size={18} /> Charts
        </h3>
        <button onClick={onClose} style={{ color: 'var(--text-secondary)', padding: '4px' }}>
          <X size={18} />
        </button>
      </div>

      {/* Chart Type Selector */}
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <label style={{ fontSize: '13px', fontWeight: '500', color: 'var(--text-secondary)' }}>Chart Type</label>
        <div style={{ display: 'flex', gap: '8px' }}>
          {[
            { type: 'bar', icon: <BarChart3 size={18} />, label: 'Bar' },
            { type: 'line', icon: <TrendingUp size={18} />, label: 'Line' },
            { type: 'pie', icon: <PieChartIcon size={18} />, label: 'Pie' },
          ].map(opt => (
            <button
              key={opt.type}
              onClick={() => setChartType(opt.type)}
              style={{
                flex: 1,
                padding: '10px 8px',
                borderRadius: '8px',
                border: chartType === opt.type ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)',
                backgroundColor: chartType === opt.type ? 'rgba(59,130,246,0.08)' : 'var(--bg-secondary)',
                color: chartType === opt.type ? 'var(--accent-primary)' : 'var(--text-primary)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '4px',
                fontSize: '12px',
                fontWeight: '500',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
            >
              {opt.icon}
              {opt.label}
            </button>
          ))}
        </div>

        <button
          className="btn-primary"
          onClick={generateChart}
          style={{ width: '100%', justifyContent: 'center', padding: '10px', fontSize: '14px' }}
        >
          Generate Chart
        </button>
      </div>

      {/* Chart Preview */}
      <div style={{ flex: 1, padding: '0 16px 16px', overflow: 'auto' }}>
        {chartData ? (
          <div style={{
            backgroundColor: 'var(--bg-secondary)',
            borderRadius: '12px',
            padding: '20px 10px',
            border: '1px solid var(--border-color)'
          }}>
            <ResponsiveContainer width="100%" height={280}>
              {chartType === 'bar' ? (
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  {seriesKeys.map((key, i) => (
                    <Bar key={key} dataKey={key} fill={CHART_COLORS[i % CHART_COLORS.length]} radius={[4, 4, 0, 0]} />
                  ))}
                </BarChart>
              ) : chartType === 'line' ? (
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-color)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  {seriesKeys.map((key, i) => (
                    <Line key={key} type="monotone" dataKey={key} stroke={CHART_COLORS[i % CHART_COLORS.length]} strokeWidth={2} dot={{ r: 4 }} />
                  ))}
                </LineChart>
              ) : (
                <PieChart>
                  <Pie
                    data={chartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {chartData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              )}
            </ResponsiveContainer>
          </div>
        ) : (
          <div style={{
            textAlign: 'center',
            color: 'var(--text-secondary)',
            fontSize: '13px',
            padding: '40px 20px',
            backgroundColor: 'var(--bg-secondary)',
            borderRadius: '12px',
            border: '1px dashed var(--border-color)'
          }}>
            <BarChart3 size={32} style={{ opacity: 0.3, marginBottom: '12px' }} />
            <p>Select cells with data in the grid, choose a chart type, then click "Generate Chart".</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ChartPanel;
