/**
 * Reports Component
 * -----------------
 * Provides deep insights into system security health and historical audits.
 * Integrates Recharts for data visualization and simulates a real-time 
 * forensic log feed for visual engagement.
 */

import React, { useEffect, useState } from 'react';
import { 
  FileText, 
  Download, 
  TrendingUp, 
  Timer, 
  Database, 
  ShieldCheck, 
  AlertCircle,
  Terminal,
  Brain,
  Radio,
  RefreshCw,
  Plus
} from 'lucide-react';
import { cn } from './lib/utils';
import api from './lib/api';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { useNotifications } from './lib/NotificationContext';

// Mock data for log simulation
const LOG_TYPES = ['INFO', 'DEBUG', 'WARN', 'TRACE'];
const LOG_MESSAGES = [
  "Integrity check passed: core_sys.dll",
  "Analyzing network handshake via eth0",
  "Late response from secondary vault",
  "Scanning user download: pkg_02.zip",
  "Synchronizing threat database with SG-Mesh",
  "Memory entropy within normal bounds (0.01%)",
  "Packet inspection: SSL/TLS bypass detected",
  "Updating heuristic definitions for Evo-X",
  "Secure vault heartbeat: Stable",
  "Real-time monitoring active on Root partitions"
];

export default function Reports() {
  const [reports, setReports] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [analytics, setAnalytics] = useState<any>(null);
  const [selectedReport, setSelectedReport] = useState<any>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const { addNotification } = useNotifications();

  // [Initialization]
  useEffect(() => {
    // Load from cache for instant rendering
    const cachedReports = sessionStorage.getItem('reports_cache');
    const cachedAnalytics = sessionStorage.getItem('analytics_cache');
    if (cachedReports && cachedAnalytics) {
      setReports(JSON.parse(cachedReports));
      setAnalytics(JSON.parse(cachedAnalytics));
      setIsLoading(false);
    }
    fetchData(true);

    // [Forensic Log Simulation]
    // Periodically adds mock log entries to the 'Real-time Logs' widget.
    const interval = setInterval(() => {
      const type = LOG_TYPES[Math.floor(Math.random() * LOG_TYPES.length)];
      const msg = LOG_MESSAGES[Math.floor(Math.random() * LOG_MESSAGES.length)];
      setLogs(prev => [
        `${type}: ${msg}`,
        ...prev.slice(0, 10)
      ]);
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  /**
   * Fetches analytics and historical reports from the backend.
   */
  const fetchData = async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const [reportsRes, analyticsRes] = await Promise.all([
        api.get('/system/reports'),
        api.get('/system/analytics')
      ]);
      setReports(reportsRes.data);
      setAnalytics(analyticsRes.data);
      sessionStorage.setItem('reports_cache', JSON.stringify(reportsRes.data));
      sessionStorage.setItem('analytics_cache', JSON.stringify(analyticsRes.data));
    } catch (error: any) {
      console.error('Error fetching data:', error);
      const status = error.response?.status || 'Unknown';
      const detail = error.response?.data?.detail || error.message || 'Connection refused or timeout.';
      addNotification({ 
        title: 'Analytics Offline', 
        desc: `Error ${status}: ${detail}`, 
        type: 'alert' 
      });
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Triggers the generation of a new system-wide security snapshot.
   */
  const handleGenerateReport = async () => {
    setIsGenerating(true);
    addNotification({ title: 'Generating Audit', desc: 'Analyzing system telemetry and health score...', type: 'info' });
    try {
      await api.post('/system/reports', { 
        title: `Security Audit - ${new Date().toLocaleDateString()}`,
        report_type: 'Full System Audit'
      });
      addNotification({ title: 'Report Finalized', desc: 'Snapshot stored in secure audit history.', type: 'success' });
      fetchData(true);
    } catch (error) {
      addNotification({ title: 'Generation Failed', desc: 'Fault detected in telemetry engine.', type: 'alert' });
    } finally {
      setIsGenerating(false);
    }
  };

  /**
   * Triggers a JPG image download of a specific report.
   */
  const handleDownload = async (reportId: string) => {
    try {
      const response = await api.get(`/system/reports/${reportId}/download`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `ShieldGuard_Audit_${reportId}.jpg`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error('Download failed', err);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-10 font-sans">
      {/* 
        [Header Section] 
        Displays title and controls for generating new audits.
      */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-4xl font-bold tracking-tight mb-2">Security Analytics</h1>
          <p className="text-on-surface-variant max-w-lg font-medium">Audit of system integrity, threat mitigation metrics, and uptime performance.</p>
        </div>
        <div className="flex gap-3">
          <button onClick={handleGenerateReport} disabled={isGenerating} className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-white font-bold shadow-lg shadow-primary/20 hover:scale-[1.02] transition-all text-sm">
            {isGenerating ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Generate Report
          </button>
        </div>
      </header>

      {/* [Metric Summary Row] */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatBox label="Security Health" value={`${analytics?.health_score || 0}%`} trend={analytics?.health_score > 80 ? "+0.02%" : undefined} isPrimary />
        <StatBox label="Active Protection" value={analytics?.uptime || "99.9%"} sub="Real-time threat monitoring active" />
        <StatBox label="Total Vectors" value={analytics?.total_threats || 0} sub="Detected and analyzed by SG-Sentinel" isError={analytics?.total_threats > 5} />
        <StatBox label="AI Response" value="0.8s" sub="Heuristic processing latency" />
      </div>

      {/* 
        [Data Visualization Row] 
        Contains charts for threat trends and uptime history.
      */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Threat Trends (Bar Chart) */}
        <div className="lg:col-span-2 bg-surface-container-low p-8 rounded-[32px] border border-outline-variant/10 shadow-sm">
          <div className="flex justify-between items-center mb-10">
            <h4 className="text-lg font-bold">Weekly Threat Trends</h4>
            <div className="flex items-center gap-4 text-[10px] font-bold text-outline uppercase tracking-wider">
              <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-primary" /> Critical</div>
              <div className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-primary/30" /> Moderate</div>
            </div>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.bar_data || []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(116, 118, 134, 0.1)" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#747686', fontWeight: 600 }} />
                <Tooltip cursor={{ fill: 'rgba(42, 77, 215, 0.05)' }} contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }} />
                <Bar dataKey="moderate" stackId="a" fill="rgba(42, 77, 215, 0.3)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="critical" stackId="a" fill="#2a4dd7" radius={[0, 0, 4, 4]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Uptime Statistics (Area Chart) */}
        <div className="bg-surface-container-low p-8 rounded-[32px] border border-outline-variant/10 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl -mr-16 -mt-16 group-hover:scale-150 transition-transform" />
          <div className="relative z-10">
            <div className="mb-8">
              <h4 className="text-lg font-bold">Protection Uptime</h4>
              <p className="text-[10px] text-outline font-bold uppercase tracking-wider mt-1">Last 30 Days Trend</p>
            </div>
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analytics?.uptime_history || []}>
                  <defs>
                    <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="100%">
                      <stop offset="5%" stopColor="#2a4dd7" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#2a4dd7" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <Area type="monotone" dataKey="val" stroke="#2a4dd7" strokeWidth={3} fillOpacity={1} fill="url(#colorVal)" isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 mt-8">
            <div className="p-4 bg-white dark:bg-surface-container-lowest rounded-2xl border border-outline-variant/5">
              <p className="text-[9px] text-outline font-bold uppercase mb-1">Peak</p>
              <p className="text-xl font-bold tracking-tight">{analytics?.peak_uptime || '100%'}</p>
            </div>
            <div className="p-4 bg-white dark:bg-surface-container-lowest rounded-2xl border border-outline-variant/5">
              <p className="text-[9px] text-outline font-bold uppercase mb-1">Floor</p>
              <p className="text-xl font-bold tracking-tight">{analytics?.min_uptime || '98.0%'}</p>
            </div>
          </div>
        </div>
      </div>

      {/* 
        [History & Logs Section] 
        Two-column layout: Report History (left) and Real-time Log Feed (right).
      */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Report List */}
        <div className="lg:col-span-8">
          <h4 className="text-xl font-bold tracking-tight mb-8">Generated Scan History</h4>
          <div className="space-y-4">
            {reports.map((report) => (
              <motion.div 
                key={report.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                className="bg-surface-container-low p-6 rounded-[28px] border border-outline-variant/10 flex items-center justify-between group hover:border-primary/30 transition-all"
              >
                <div className="flex items-center gap-5">
                  <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                    <FileText className="w-6 h-6" />
                  </div>
                  <div>
                    <h5 className="font-bold text-on-surface">{report.title}</h5>
                    <p className="text-[10px] text-outline font-bold uppercase tracking-wider mt-0.5">
                      {new Date(report.generated_at).toLocaleDateString()} at {new Date(report.generated_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase bg-surface-container-high text-outline">
                    {report.type}
                  </span>
                  <button 
                    onClick={() => setSelectedReport(report)}
                    className="p-2.5 rounded-xl bg-white dark:bg-surface-container-lowest text-outline hover:text-primary border border-outline-variant/10 shadow-sm opacity-0 group-hover:opacity-100 transition-all font-bold text-[10px]"
                  >
                    DETAILS
                  </button>
                  <button 
                    onClick={() => handleDownload(report.id)}
                    className="p-2.5 rounded-xl bg-white dark:bg-surface-container-lowest text-outline hover:text-primary border border-outline-variant/10 shadow-sm opacity-0 group-hover:opacity-100 transition-all"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Real-time Log Feed Terminal */}
        <div className="lg:col-span-4">
          <div className="bg-on-surface text-surface p-8 rounded-[32px] shadow-xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 blur-3xl -mr-16 -mt-16" />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <Radio className="w-6 h-6 text-primary animate-pulse" />
                <h4 className="text-lg font-bold uppercase tracking-widest">Real-time Logs</h4>
              </div>
              <div className="space-y-4 font-mono text-[10px] opacity-80 leading-relaxed min-h-[140px]">
                <AnimatePresence initial={false}>
                  {logs.map((log, index) => {
                    const [type, ...msgParts] = log.split(': ');
                    const msg = msgParts.join(': ');
                    const colorClass = type === 'INFO' ? 'text-emerald-400' : 
                                     type === 'DEBUG' ? 'text-blue-400' : 
                                     type === 'WARN' ? 'text-yellow-400' : 'text-purple-400';
                    return (
                      <motion.p 
                        key={log + index}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="truncate"
                      >
                        <span className={cn("font-bold mr-2", colorClass)}>{type}:</span> {msg}
                      </motion.p>
                    );
                  })}
                </AnimatePresence>
                <p className="animate-pulse border-l-2 border-primary pl-3 flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
                  Listening for events...
                </p>
              </div>
          </div>
        </div>
      </div>
    </div>

    {/* [Modal: Report Details] */}
    <AnimatePresence>
        {selectedReport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-surface/80 backdrop-blur-sm">
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-surface-container-low max-w-2xl w-full rounded-[32px] border border-outline-variant/10 shadow-2xl p-10 relative"
            >
              <button 
                onClick={() => setSelectedReport(null)}
                className="absolute top-6 right-6 p-2 rounded-full hover:bg-surface-container-high transition-all"
              >
                <Plus className="w-6 h-6 rotate-45" />
              </button>
              
              <div className="flex items-center gap-4 mb-8">
                <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                  <FileText className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold">{selectedReport.title}</h3>
                  <p className="text-xs text-outline font-bold uppercase tracking-wider">{selectedReport.type}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6 mb-10">
                <div className="p-6 bg-surface-container-high rounded-3xl">
                  <p className="text-[10px] text-outline font-bold uppercase mb-2">Security Score</p>
                  <p className="text-4xl font-bold text-primary">{selectedReport.content?.health_score}%</p>
                </div>
                <div className="p-6 bg-surface-container-high rounded-3xl">
                  <p className="text-[10px] text-outline font-bold uppercase mb-2">Threat Vectors</p>
                  <p className="text-4xl font-bold text-error">{selectedReport.content?.total_threats}</p>
                </div>
                <div className="p-6 bg-surface-container-high rounded-3xl">
                  <p className="text-[10px] text-outline font-bold uppercase mb-2">Vault Isolation</p>
                  <p className="text-4xl font-bold">{selectedReport.content?.quarantined_items}</p>
                </div>
                <div className="p-6 bg-surface-container-high rounded-3xl">
                  <p className="text-[10px] text-outline font-bold uppercase mb-2">Forensics Size</p>
                  <p className="text-4xl font-bold">{selectedReport.content?.vault_size_mb} MB</p>
                </div>
              </div>

              <button 
                onClick={() => handleDownload(selectedReport.id)}
                className="w-full bg-primary text-white py-4 rounded-2xl font-bold shadow-lg shadow-primary/20 hover:scale-[1.01] transition-all flex items-center justify-center gap-3"
              >
                <Download className="w-5 h-5" />
                Download Forensics Audit (.jpg)
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * StatBox Helper Component
 * Displays a single key metric with optional trend analysis.
 */
function StatBox({ label, value, trend, sub, isPrimary, isError }: any) {
  return (
    <div className="bg-surface-container-low p-6 rounded-[32px] border border-outline-variant/10 shadow-sm flex flex-col justify-between">
      <div>
        <p className="text-[10px] text-outline font-bold uppercase tracking-widest mb-4">{label}</p>
        <div className="flex items-end justify-between">
          <h3 className={cn("text-3xl font-bold tracking-tight", isPrimary ? "text-primary" : isError ? "text-error" : "text-on-surface")}>{value}</h3>
          {trend && <div className="flex items-center text-primary font-bold text-[10px]"><TrendingUp className="w-3 h-3 mr-1" />{trend}</div>}
        </div>
      </div>
      {sub && <p className="text-[10px] text-on-surface-variant font-medium mt-3">{sub}</p>}
      {isPrimary && <div className="w-full bg-surface-container-high h-1.5 rounded-full mt-4 overflow-hidden"><div className="bg-primary h-full w-[99.9%]" /></div>}
    </div>
  );
}
