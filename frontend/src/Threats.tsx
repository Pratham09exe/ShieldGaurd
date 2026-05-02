/**
 * Threats Component
 * -----------------
 * The central hub for threat intelligence and manual security scans.
 * It provides features for Deep System Scans, Custom Directory Scans, 
 * and real-time progress tracking via Server-Sent Events (SSE).
 */

import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  Search,
  Filter,
  Download,
  Lock,
  Trash2,
  EyeOff,
  Bug,
  ShieldAlert,
  FileWarning,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  RefreshCw,
  MoreVertical
} from 'lucide-react';
import { cn } from './lib/utils';
import api from './lib/api';
import { useNotifications } from './lib/NotificationContext';
import { motion, AnimatePresence } from 'motion/react';

export default function Threats() {
  const [threats, setThreats] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [severityFilter, setSeverityFilter] = useState('ALL');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isDeepScanning, setIsDeepScanning] = useState(false);

  // scanMetrics stores real-time feedback from the backend scanner service.
  const [scanMetrics, setScanMetrics] = useState<{
    scanned: number,
    threats: number,
    current_dir: string,
    registry_status?: 'idle' | 'pending' | 'scanning' | 'clean' | 'threats',
    tasks_status?: 'idle' | 'pending' | 'scanning' | 'clean' | 'threats'
  } | null>(null);

  const [customPath, setCustomPath] = useState('');
  const [showCustomScan, setShowCustomScan] = useState(false);
  const { addNotification } = useNotifications();
  const lastThreatCount = useRef(0);

  /**
   * Initiates a scan on a specific user-defined directory.
   */
  const startCustomScan = async () => {
    if (!customPath) return;
    try {
      await api.post('/system/scan/custom', { path: customPath });
      addNotification({
        title: 'Custom Scan Initialized',
        desc: `Auditing specific directory: ${customPath}`,
        type: 'info'
      });
      setIsDeepScanning(true);
      trackProgress(); // Start listening to the SSE stream
    } catch (error) {
      console.error('Custom Scan Error:', error);
    }
  };

  /**
   * SSE Progress Tracker
   * -------------------
   * Opens a persistent connection to '/system/scan/progress' to receive
   * real-time updates from the backend background task.
   */
  const trackProgress = async () => {
    const token = localStorage.getItem('token');
    const response = await fetch('http://localhost:8000/system/scan/progress', {
      headers: { 'Authorization': `Bearer ${token}` }
    });

    const reader = response.body?.getReader();
    const decoder = new TextDecoder();

    if (reader) {
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';

        for (const part of parts) {
          if (part.startsWith('data: ')) {
            const data = JSON.parse(part.substring(6));
            setScanMetrics(data);

            // Check if any new threats were detected during the scan
            if (data.threats > lastThreatCount.current) {
              addNotification({
                title: 'Suspicious Activity Detected',
                desc: `A new threat was intercepted during traversal. Check intelligence feed.`,
                type: 'alert'
              });
              lastThreatCount.current = data.threats;
            }

            // Cleanup when scan finishes
            if (data.status === 'completed' || data.status === 'cancelled') {
              setIsDeepScanning(false);
              addNotification({
                title: 'System Analysis Complete',
                desc: `Scan finished. ${data.scanned} files audited, ${data.threats} threats neutralized.`,
                type: 'success'
              });
              lastThreatCount.current = 0;
              setTimeout(() => fetchThreats(true), 1500);
              return;
            }
          }
        }
      }
    }
  };

  /**
   * Initiates a full system partition scan.
   */
  const startDeepScan = async () => {
    try {
      await api.post('/system/scan/deep');
      addNotification({
        title: 'Deep Scan Started',
        desc: 'Analyzing all system partitions for hidden payloads.',
        type: 'info'
      });
      setIsDeepScanning(true);
      trackProgress();
    } catch (error) {
      console.error('Scan Streaming Error:', error);
      setIsDeepScanning(false);
    }
  };

  /**
   * Sends a termination signal to the backend scanner service.
   */
  const stopScan = async () => {
    try {
      await api.post('/system/scan/cancel');
      addNotification({
        title: 'Scan Termination',
        desc: 'Stopping analysis engines and cleaning up resources...',
        type: 'warning'
      });
      // The SSE tracker will detect the 'cancelled' status and handle UI cleanup
    } catch (error) {
      addNotification({
        title: 'Error',
        desc: 'Failed to send termination signal.',
        type: 'alert'
      });
    }
  };

  // [Initialization]
  useEffect(() => {
    // Load cached threats from session storage for instant UI rendering
    const cached = sessionStorage.getItem('threat_cache');
    if (cached) {
      setThreats(JSON.parse(cached));
      setIsLoading(false);
    }

    fetchThreats(cached ? true : false); // Fetch fresh data in the background
  }, []);

  /**
   * Fetches the full threat intelligence list from the database.
   */
  const fetchThreats = async (silent = false) => {
    if (!silent) setIsLoading(true);
    else setIsRefreshing(true);
    try {
      const response = await api.get('/system/threats');
      setThreats(response.data);
      sessionStorage.setItem('threat_cache', JSON.stringify(response.data));
    } catch (error) {
      console.error('Error fetching threats:', error);
      addNotification({ title: 'Sync Error', desc: 'Failed to retrieve latest intelligence.', type: 'alert' });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  /**
   * Performs an action (Quarantine/Delete/Ignore) on a specific threat entry.
   */
  const handleAction = async (id: string, action: 'Quarantined' | 'Deleted' | 'Ignored') => {
    try {
      if (action === 'Deleted') {
        await api.delete(`/system/threats/${id}`);
      } else {
        await api.put(`/system/threats/${id}`, { status: action });
      }
      fetchThreats(true); // Refresh feed after action
    } catch (error) {
      console.error(`Error performing ${action}:`, error);
    }
  };

  /**
   * Exports the currently visible threats to a downloadable CSV file.
   */
  const exportToCSV = () => {
    if (filteredThreats.length === 0) return;

    addNotification({
      title: 'Export Initialized',
      desc: `Preparing CSV report for ${filteredThreats.length} threat vectors.`,
      type: 'info'
    });

    const headers = ['ID', 'Title', 'Severity', 'Status', 'Detected At', 'Description'];
    const csvContent = [
      headers.join(','),
      ...filteredThreats.map(t => [
        t.threat_id,
        `"${t.title.replace(/"/g, '""')}"`,
        t.severity,
        t.status,
        t.detected_at,
        `"${t.description.replace(/"/g, '""')}"`
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `ShieldGuard_Threats_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    addNotification({
      title: 'Export Complete',
      desc: 'Threat intelligence report has been downloaded successfully.',
      type: 'success'
    });
  };

  // [Filtering & Stats]
  // Computationally efficient filtering using useMemo.
  const filteredThreats = useMemo(() => {
    return threats.filter(threat => {
      const matchesSearch = threat.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        threat.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesSeverity = severityFilter === 'ALL' || threat.severity.toUpperCase() === severityFilter;
      return matchesSearch && matchesSeverity;
    });
  }, [threats, searchQuery, severityFilter]);

  const stats = useMemo(() => {
    return {
      total: threats.length,
      critical: threats.filter(t => t.severity.toUpperCase() === 'CRITICAL').length,
      quarantined: threats.filter(t => t.status === 'Quarantined').length,
      resolved: threats.filter(t => t.status === 'Deleted' || t.status === 'Ignored').length
    };
  }, [threats]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* 
        [Header Section] 
        Controls for refreshing data and initiating scans.
      */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-4xl font-bold tracking-tight mb-2">Threat Intelligence</h1>
          <p className="text-on-surface-variant font-medium">Active monitoring and heuristic analysis across SG-Mesh.</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => fetchThreats(true)}
            disabled={isRefreshing || isDeepScanning}
            className="bg-surface-container-low text-primary px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 hover:bg-surface-container-high transition-all"
          >
            <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin")} />
            {isRefreshing ? 'Syncing...' : 'Refresh Feed'}
          </button>

          {/* Active Scan Progress Widget */}
          {isDeepScanning ? (
            <div className="flex gap-2">
              <div className="bg-[#1C39BB] text-white px-5 py-2.5 rounded-xl flex items-center gap-3 shadow-lg max-w-[400px]">
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
                <div className="flex flex-col text-left leading-tight min-w-0">
                  <span className="text-[10px] uppercase font-bold tracking-widest opacity-80">Scanning System</span>
                  <span className="text-sm font-black tracking-tight">{scanMetrics?.scanned.toLocaleString() || 0} files <span className="opacity-50">|</span> <span className={cn(scanMetrics?.threats ? "text-[#ffb4ab]" : "")}>{scanMetrics?.threats || 0} threats</span></span>
                  <span className="text-[9px] opacity-60 truncate mt-0.5">{scanMetrics?.current_dir}</span>
                </div>
              </div>
              <button
                onClick={stopScan}
                className="bg-error text-white px-4 py-2.5 rounded-xl font-bold flex items-center gap-2 hover:bg-error-container hover:text-error transition-all shadow-lg"
              >
                <EyeOff className="w-4 h-4" />
                Stop Scan
              </button>
            </div>
          ) : (
            <div className="flex gap-3">
              <button
                onClick={() => setShowCustomScan(!showCustomScan)}
                className="bg-surface-container-low text-on-surface px-4 py-2.5 rounded-xl font-bold hover:bg-surface-container-high transition-all"
              >
                Custom Path
              </button>
              <button
                onClick={startDeepScan}
                className="bg-[#1C39BB] hover:bg-[#152A8F] text-white px-6 py-2.5 rounded-xl font-bold shadow-lg shadow-[#1C39BB]/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center gap-2"
              >
                <Search className="w-4 h-4" />
                Deep Scan System
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Custom Scan Path Input */}
      {showCustomScan && !isDeepScanning && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-surface-container-low p-6 rounded-3xl border border-outline-variant/10 flex gap-4 items-center"
        >
          <input
            type="text"
            placeholder="Enter custom path (e.g. C:\Downloads)"
            className="flex-1 bg-surface-container-high border-none rounded-xl px-4 py-3 font-medium text-sm focus:ring-2 focus:ring-[#1C39BB]/20"
            value={customPath}
            onChange={(e) => setCustomPath(e.target.value)}
          />
          <button
            onClick={startCustomScan}
            className="bg-[#1C39BB] text-white px-6 py-3 rounded-xl font-bold shadow-lg shadow-[#1C39BB]/20 hover:scale-[1.05] transition-all"
          >
            Start Scan
          </button>
        </motion.div>
      )}

      {/* 
        [Persistence Discovery Summary] 
        Visualizes the heuristic analysis of registry and scheduled tasks.
      */}
      <div className="bg-surface-container-low p-8 rounded-[32px] border border-outline-variant/10 flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 blur-3xl -mr-32 -mt-32 transition-all group-hover:bg-primary/10" />

        <div className="max-w-2xl relative z-10">
          <h3 className="text-xl font-bold mb-2 flex items-center gap-3">
            Persistence Discovery
            {isDeepScanning && (scanMetrics?.registry_status === 'scanning' || scanMetrics?.tasks_status === 'scanning') && (
              <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            )}
          </h3>
          <p className="text-xs text-outline font-medium leading-relaxed">
            SG-Sentinel is auditing high-risk auto-start vectors including <span className="text-on-surface">Windows Registry RunKeys</span> and <span className="text-on-surface">Scheduled Task XMLs</span>.
          </p>
        </div>

        <div className="flex gap-4 w-full md:w-auto relative z-10">
          <StatusBox
            label="Registry RunKeys"
            status={scanMetrics?.registry_status || 'idle'}
          />
          <StatusBox
            label="Scheduled Tasks"
            status={scanMetrics?.tasks_status || 'idle'}
          />
        </div>
      </div>

      {/* [Top-level Metric Cards] */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <SummaryCard label="Total Detected" value={stats.total} icon={<ShieldAlert className="w-5 h-5" />} color="text-primary" bgColor="bg-primary/10" />
        <SummaryCard label="Critical Risks" value={stats.critical} icon={<Bug className="w-5 h-5" />} color="text-error" bgColor="bg-error-container/50" />
        <SummaryCard label="In Quarantine" value={stats.quarantined} icon={<Lock className="w-5 h-5" />} color="text-on-surface" bgColor="bg-surface-container-high" />
        <SummaryCard label="Neutralized" value={stats.resolved} icon={<CheckCircle2 className="w-5 h-5" />} color="text-primary" bgColor="bg-primary/10" />
      </div>

      {/* 
        [Threat Intelligence Table] 
        Detailed view of all detected threat vectors with heuristic context.
      */}
      <div className="bg-surface-container-low rounded-[32px] shadow-sm overflow-hidden border border-outline-variant/10">
        <div className="p-8 flex flex-col md:flex-row gap-6 items-center justify-between border-b border-outline-variant/5">
          <div className="relative w-full md:w-[400px]">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-outline w-5 h-5" />
            <input
              className="w-full pl-12 pr-4 py-3 bg-surface-container-high/50 border-none rounded-2xl focus:ring-2 focus:ring-primary/20 transition-all font-medium text-sm"
              placeholder="Search by threat name or source..."
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex gap-3 w-full md:w-auto">
            <select
              className="flex-1 md:flex-none px-4 py-3 bg-surface-container-high/50 rounded-xl font-bold text-xs border-none focus:ring-2 focus:ring-primary/20"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
            >
              <option value="ALL">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
            <button
              onClick={exportToCSV}
              className="flex-1 md:flex-none flex items-center justify-center gap-2 px-6 py-3 bg-primary/10 text-primary rounded-xl font-bold text-xs hover:bg-primary/20 transition-all"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-high/30">
                <th className="px-8 py-4 text-[10px] font-bold uppercase tracking-widest text-outline">Threat Vector</th>
                <th className="px-8 py-4 text-[10px] font-bold uppercase tracking-widest text-outline">Severity</th>
                <th className="px-8 py-4 text-[10px] font-bold uppercase tracking-widest text-outline">Status</th>
                <th className="px-8 py-4 text-[10px] font-bold uppercase tracking-widest text-outline">Detected</th>
                <th className="px-8 py-4 text-[10px] font-bold uppercase tracking-widest text-outline text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/5">
              <AnimatePresence mode='popLayout'>
                {filteredThreats.length > 0 ? (
                  filteredThreats.map((threat) => (
                    <motion.tr
                      key={threat.threat_id}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="group hover:bg-surface-container-high/30 transition-colors"
                    >
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-4">
                          <div className={cn(
                            "w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm",
                            threat.severity.toUpperCase() === 'CRITICAL' ? "bg-error/10 text-error" :
                              threat.severity.toUpperCase() === 'HIGH' ? "bg-error/5 text-error/80" : "bg-primary/10 text-primary"
                          )}>
                            {threat.severity.toUpperCase() === 'CRITICAL' ? <Bug className="w-6 h-6" /> : <ShieldAlert className="w-6 h-6" />}
                          </div>
                          <div>
                            <p className="font-bold text-on-surface leading-tight mb-1">{threat.title}</p>
                            <p className="text-[10px] text-outline font-medium tracking-tight truncate max-w-[300px] uppercase group-hover:hidden">{threat.description}</p>
                            {/* Hover Details: Heuristic Rationale */}
                            <div className="hidden group-hover:block">
                              <p className="text-[9px] text-primary font-black uppercase tracking-widest flex items-center gap-1">
                                <FileWarning className="w-3 h-3" />
                                Why was this flagged?
                              </p>
                              <p className="text-[10px] text-on-surface-variant font-medium mt-1 leading-tight max-w-[350px]">
                                {threat.description.includes("Entropy") ? "High entropy indicates this file is likely packed or encrypted to evade detection." :
                                  threat.description.includes("RWX") ? "This executable contains memory sections with both Write and Execute permissions, typical of self-modifying malware." :
                                    "This file matches known malicious patterns or suspicious persistence locations detected by our heuristic engine."}
                              </p>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <span className={cn(
                          "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-tighter",
                          threat.severity.toUpperCase() === 'CRITICAL' ? "bg-error text-white shadow-lg shadow-error/20" :
                            threat.severity.toUpperCase() === 'HIGH' ? "bg-error/10 text-error" :
                              threat.severity.toUpperCase() === 'MEDIUM' ? "bg-primary/10 text-primary" : "bg-surface-container-high text-outline"
                        )}>
                          {threat.severity}
                        </span>
                      </td>
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-2">
                          <div className={cn(
                            "w-1.5 h-1.5 rounded-full",
                            threat.status === 'Active' ? "bg-error animate-pulse" : "bg-outline"
                          )} />
                          <span className="text-xs font-bold text-on-surface-variant">{threat.status}</span>
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <p className="text-[10px] font-bold text-outline uppercase">{new Date(threat.detected_at).toLocaleDateString()} at {new Date(threat.detected_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                      </td>
                      <td className="px-8 py-6 text-right">
                        <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => handleAction(threat.threat_id, 'Quarantined')} className="p-2.5 hover:bg-primary/10 text-primary rounded-xl transition-all" title="Quarantine"><Lock className="w-4 h-4" /></button>
                          <button onClick={() => handleAction(threat.threat_id, 'Deleted')} className="p-2.5 hover:bg-error/10 text-error rounded-xl transition-all" title="Delete"><Trash2 className="w-4 h-4" /></button>
                          <button onClick={() => handleAction(threat.threat_id, 'Ignored')} className="p-2.5 hover:bg-surface-container-high text-outline rounded-xl transition-all" title="Ignore"><EyeOff className="w-4 h-4" /></button>
                        </div>
                        <button className="p-2 text-outline hover:text-on-surface group-hover:hidden transition-colors"><MoreVertical className="w-4 h-4" /></button>
                      </td>
                    </motion.tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-20 text-center opacity-30">
                      <Search className="w-12 h-12 mx-auto mb-4" />
                      <p className="text-xs font-bold uppercase tracking-widest">No intelligence found matching query</p>
                    </td>
                  </tr>
                )}
              </AnimatePresence>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/**
 * StatusBox Helper Component
 * Displays the scan status (idle, scanning, clean, threats) for specific system vectors.
 */
function StatusBox({ label, status }: { label: string, status: string }) {
  const isScanning = status === 'scanning';
  const isThreat = status === 'threats';
  const isClean = status === 'clean';

  return (
    <div className={cn(
      "flex-1 md:flex-none flex items-center justify-between gap-4 p-4 rounded-2xl min-w-[200px] border transition-all",
      isScanning ? "bg-primary/5 border-primary/20" :
        isThreat ? "bg-error/10 border-error/20" :
          isClean ? "bg-primary/5 border-primary/10" : "bg-surface-container-high border-transparent opacity-60"
    )}>
      <span className="text-xs font-bold text-on-surface">{label}</span>
      {isScanning ? (
        <RefreshCw className="w-4 h-4 text-primary animate-spin" />
      ) : isThreat ? (
        <FileWarning className="w-4 h-4 text-error" />
      ) : isClean ? (
        <CheckCircle2 className="w-4 h-4 text-primary" />
      ) : (
        <div className="w-4 h-4 rounded-full border-2 border-outline/30" />
      )}
    </div>
  );
}

/**
 * SummaryCard Helper Component
 * Displays a single high-level metric (e.g. Total Threats).
 */
function SummaryCard({ label, value, icon, color, bgColor }: any) {
  return (
    <div className="bg-surface-container-low p-6 rounded-[32px] shadow-sm flex items-start justify-between border border-outline-variant/10 group hover:border-primary/20 transition-all">
      <div>
        <p className="text-[10px] font-bold text-outline mb-2 uppercase tracking-widest">{label}</p>
        <p className={cn("text-4xl font-bold tracking-tighter", color)}>{value}</p>
      </div>
      <div className={cn("p-4 rounded-2xl transition-transform group-hover:scale-110", bgColor, color)}>
        {icon}
      </div>
    </div>
  );
}
