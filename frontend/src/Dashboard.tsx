/**
 * Dashboard Component
 * -------------------
 * The primary command center of the ShieldGuard frontend.
 * It displays real-time telemetry, threat levels, and system health metrics.
 * Uses Framer Motion for premium animations and Lucide-React for iconography.
 */

import React, { useEffect, useState, useMemo } from 'react';
import { 
  Zap, 
  Shield, 
  RefreshCw, 
  AlertTriangle, 
  Lock, 
  ChevronRight,
  Download,
  Activity,
  Cpu,
  Globe,
  Bot,
  ArrowUpRight,
  Search,
  User,
  Key as SecurityKey
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { NavLink } from 'react-router-dom';
import { cn } from './lib/utils';
import api from './lib/api';
import { useNotifications } from './lib/NotificationContext';

// [Types]
// Stats interface defines the structure of the system telemetry data.
interface Stats {
  safety_score: number;
  active_threats: number;
  blocked_24h: number;
  quarantined: number;
  risk_level: string;
  neural_load: number;
  sync_rate: number;
  entropy: string;
  network_health: Array<{ label: string; status: string; value: number }>;
  chart_data: number[];
}

// ActivityItem defines a single entry in the 'Intelligence Feed'.
interface ActivityItem {
  id: string;
  icon: string;
  title: string;
  time: string;
  desc: string;
  tags?: string[];
  is_error?: boolean;
}

export default function Dashboard() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { addNotification } = useNotifications();

  /**
   * Fetches the latest telemetry and activity data from the backend.
   * @param silent If true, suppresses the global loading spinner (used for auto-refresh).
   */
  const fetchData = async (silent = false) => {
    if (!silent) setIsLoading(true);
    else setIsRefreshing(true);
    try {
      const [statsRes, activityRes] = await Promise.all([
        api.get('/data/stats'),
        api.get('/data/activity')
      ]);
      setStats(statsRes.data);
      setActivity(activityRes.data);
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      if (silent) {
        addNotification({
          title: 'Telemetry Synced',
          desc: 'Successfully synchronized with SG-Sentinel nodes.',
          type: 'success'
        });
      }
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  // [Real-time Syncing]
  // We fetch data immediately on mount and then every 30 seconds.
  useEffect(() => {
    fetchData();
    const interval = setInterval(() => fetchData(true), 30000);
    return () => clearInterval(interval);
  }, []);

  // [Filtering Logic]
  // Memoized filter for the activity feed to improve performance during searching.
  const filteredActivity = useMemo(() => {
    if (!searchQuery) return activity;
    const query = searchQuery.toLowerCase();
    return activity.filter(item => 
      item.title.toLowerCase().includes(query) || 
      item.desc.toLowerCase().includes(query)
    );
  }, [activity, searchQuery]);

  /**
   * Generates and downloads a CSV archive of the current activity feed.
   */
  const handleExport = () => {
    if (!activity.length) return;
    
    const headers = ['ID', 'Title', 'Description', 'Time', 'Type', 'Tags'];
    const rows = activity.map(item => [
      item.id,
      item.title,
      item.desc,
      item.time,
      item.is_error ? 'ERROR' : 'INFO',
      item.tags ? item.tags.join('; ') : ''
    ]);
    
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `shieldguard_telemetry_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    addNotification({
      title: 'Export Complete',
      desc: 'Intelligence telemetry has been archived to local storage.',
      type: 'success'
    });
  };

  // [Initial Loading View]
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="technical-data text-[10px] text-outline animate-pulse">Syncing with Sentinel Nodes...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* 
        [Header Section] 
        Contains the main title and global search/refresh tools.
      */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-bold tracking-tight text-on-surface">Command Terminal</h1>
          <div className="flex items-center gap-3 mt-2">
            <div className="flex items-center gap-2 px-2.5 py-0.5 bg-primary/10 rounded-full border border-primary/20">
              <div className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span className="text-[10px] font-semibold text-primary uppercase tracking-wider">Uplink: Active</span>
            </div>
            <span className="text-outline/30">•</span>
            <p className="text-[10px] text-outline font-medium uppercase tracking-wider">Node ID: SG-TERMINAL-01</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <div className="relative group hidden sm:block">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-outline group-focus-within:text-primary transition-colors" />
            <input 
              type="text" 
              placeholder="Search telemetry..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-11 pr-4 py-2.5 bg-surface-container-low rounded-2xl border border-outline-variant/10 focus:ring-2 focus:ring-primary/20 focus:bg-white transition-all text-sm font-medium w-64"
            />
          </div>
          <button 
            onClick={() => fetchData(true)}
            disabled={isRefreshing}
            className="p-2.5 bg-surface-container-low hover:bg-surface-container-high rounded-2xl border border-outline-variant/10 transition-all text-outline hover:text-primary disabled:opacity-50"
          >
            <RefreshCw className={cn("w-5 h-5", isRefreshing && "animate-spin")} />
          </button>
        </div>
      </div>

      {/* 
        [Primary Intelligence Grid] 
        The main layout for the safety score and threat analytics.
      */}
      <div className="grid grid-cols-12 gap-6">
        
        {/* [Global Safety Score Card] */}
        <div className="col-span-12 lg:col-span-5 bg-surface-container-low rounded-[40px] p-10 border border-outline-variant/10 relative overflow-hidden group shadow-2xl shadow-black/5">
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 blur-[100px] rounded-full -mr-32 -mt-32 transition-all group-hover:bg-primary/10" />
          
          <div className="relative z-10 flex flex-col h-full">
            <div className="flex items-center justify-between mb-8">
              <div className="flex flex-col">
                <span className="text-[11px] text-outline font-bold uppercase tracking-wider">Global Safety Rating</span>
                <p className="text-sm font-semibold mt-1">System is <span className="text-primary">Fully Protected</span></p>
              </div>
              <Shield className="w-8 h-8 text-primary fill-primary/10" />
            </div>

            {/* Circular Progress Bar (Safety Score) */}
            <div className="flex-1 flex items-center justify-center py-10">
              <div className="relative w-64 h-64">
                <svg className="w-full h-full transform -rotate-90">
                  <circle className="text-surface-container-high" cx="128" cy="128" fill="transparent" r="110" stroke="currentColor" strokeWidth="16" />
                  <motion.circle 
                    className="text-primary" 
                    cx="128" cy="128" fill="transparent" r="110" stroke="currentColor" 
                    strokeWidth="16" 
                    strokeDasharray="691.15" 
                    initial={{ strokeDashoffset: 691.15 }}
                    animate={{ strokeDashoffset: 691.15 * (1 - (stats?.safety_score || 0) / 100) }}
                    transition={{ duration: 1.5, ease: "easeOut" }}
                    strokeLinecap="round" 
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <motion.span 
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-7xl font-bold tracking-tight text-on-surface"
                  >
                    {stats?.safety_score}
                  </motion.span>
                  <span className="text-[11px] text-primary font-bold uppercase tracking-widest mt-1">Optimal State</span>
                </div>
              </div>
            </div>

            {/* Micro Metrics Row */}
            <div className="grid grid-cols-2 gap-4 mt-8 pt-8 border-t border-outline-variant/10">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-xl">
                  <ArrowUpRight className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <p className="text-[10px] text-outline font-bold uppercase tracking-wider">Entropy</p>
                  <p className="text-base font-bold text-on-surface">{stats?.entropy || '0.001%'}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-xl">
                  <Zap className="w-4 h-4 text-primary" />
                </div>
                <div>
                  <p className="text-[10px] text-outline font-bold uppercase tracking-wider">Sync Rate</p>
                  <p className="text-base font-bold text-on-surface">{stats?.sync_rate || '99.9'}%</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* [Secondary Metrics Grid] */}
        <div className="col-span-12 lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
          {/* Active Threats Card */}
          <div className="bg-surface-container-low rounded-[32px] p-8 border border-outline-variant/10 flex flex-col justify-between shadow-sm">
            <div className="flex justify-between items-start mb-6">
              <div>
                <span className="text-[11px] text-outline font-semibold tracking-wide">Active Perimeter</span>
                <h3 className="text-xl font-bold mt-0.5 text-on-surface">Threat Landscape</h3>
              </div>
              <div className="p-3 bg-error/10 rounded-2xl">
                <AlertTriangle className="w-5 h-5 text-error" />
              </div>
            </div>
            
            <div className="space-y-6">
              <div className="flex justify-between items-end">
                <div>
                  <p className="text-4xl font-bold tracking-tight text-on-surface">{stats?.active_threats}</p>
                  <p className="text-[11px] text-outline mt-1 font-semibold tracking-wide">Inbound Attacks</p>
                </div>
                {/* Visual sparkline simulation */}
                <div className="h-10 w-24 flex items-end gap-1">
                  {(stats?.chart_data || [40, 60, 45, 90, 65, 80, 50]).map((h, i) => (
                    <motion.div 
                      key={`chart-${i}`}
                      initial={{ height: 0 }}
                      animate={{ height: `${h}%` }}
                      className="flex-1 bg-error/20 rounded-t-sm"
                    />
                  ))}
                </div>
              </div>
              <div className="w-full h-1.5 bg-surface-container-high rounded-full overflow-hidden">
                <div className="bg-error h-full w-[2%]" />
              </div>
            </div>
          </div>

          {/* Blocked Intercepts Card */}
          <div className="bg-surface-container-low rounded-[32px] p-8 border border-outline-variant/10 flex flex-col justify-between shadow-sm">
            <div className="flex justify-between items-start mb-6">
              <div>
                <span className="text-[11px] text-outline font-semibold tracking-wide">Telemetry 24h</span>
                <h3 className="text-xl font-bold mt-0.5 text-on-surface">Access Intercepts</h3>
              </div>
              <div className="p-3 bg-primary/10 rounded-2xl text-primary">
                <Lock className="w-5 h-5" />
              </div>
            </div>
            
            <div className="space-y-6">
              <div className="flex justify-between items-end">
                <div>
                  <p className="text-4xl font-bold tracking-tight text-on-surface">{stats?.blocked_24h.toLocaleString()}</p>
                  <p className="text-[11px] text-outline mt-1 font-semibold tracking-wide">Packets Dropped</p>
                </div>
                <div className="text-right">
                  <span className="flex items-center gap-1 text-primary text-[11px] font-bold">
                    <ArrowUpRight className="w-3 h-3" />
                    +12.4%
                  </span>
                  <p className="text-[10px] text-outline font-medium">vs. average</p>
                </div>
              </div>
              <div className="w-full h-1.5 bg-surface-container-high rounded-full overflow-hidden">
                <motion.div initial={{ width: 0 }} animate={{ width: '75%' }} className="bg-primary h-full" />
              </div>
            </div>
          </div>

          {/* AI Assistant Call-to-Action */}
          <NavLink to="/ai-assistant" className="col-span-1 sm:col-span-2 bg-on-surface text-surface rounded-[32px] p-8 relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 blur-[100px] rounded-full -mr-32 -mt-32 transition-transform group-hover:scale-125" />
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="flex items-center gap-6">
                <div className="w-16 h-16 rounded-[24px] bg-primary flex items-center justify-center shadow-xl shadow-primary/20 group-hover:scale-110 transition-transform">
                  <Bot className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h3 className="text-2xl font-bold tracking-tight leading-none mb-2">Ask Sentinel AI</h3>
                  <p className="text-surface/60 text-sm max-w-xs leading-tight font-medium">Neural-powered analysis for complex threat patterns.</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-semibold tracking-wide opacity-40">Initialize Analysis</span>
                <div className="w-12 h-12 rounded-full border border-white/10 flex items-center justify-center group-hover:bg-primary transition-all">
                  <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </div>
          </NavLink>
        </div>
      </div>

      {/* 
        [Tertiary Row] 
        Contains the Intelligence Feed (Activity) and detailed system nodes.
      */}
      <div className="grid grid-cols-12 gap-6">
        {/* Intelligence Feed */}
        <div className="col-span-12 lg:col-span-8 bg-surface-container-low rounded-[40px] p-10 border border-outline-variant/10 shadow-sm">
          <div className="flex items-center justify-between mb-10">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-primary/10 rounded-2xl text-primary">
                <Activity className="w-6 h-6" />
              </div>
              <h3 className="text-2xl font-bold tracking-tight text-on-surface">Intelligence Feed</h3>
            </div>
            <button onClick={handleExport} className="text-primary text-[11px] font-semibold tracking-wide hover:underline flex items-center gap-2">
              <Download className="w-4 h-4" />
              Full Export
            </button>
          </div>

          <div className="space-y-4">
            <AnimatePresence mode='popLayout'>
              {filteredActivity.length > 0 ? (
                filteredActivity.map((item) => (
                  <motion.div key={item.id} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="p-6 rounded-[28px] bg-white dark:bg-surface-container-lowest border border-outline-variant/5 hover:border-primary/20 transition-all group shadow-sm">
                    <div className="flex gap-6">
                      <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-lg transition-transform group-hover:scale-110", item.is_error ? "bg-error text-white" : "bg-primary/10 text-primary")}>
                        {item.icon === 'shield' ? <Shield className="w-6 h-6" /> : item.icon === 'alert' ? <AlertTriangle className="w-6 h-6" /> : <Zap className="w-6 h-6" />}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-start mb-1">
                          <h4 className="font-bold text-lg tracking-tight text-on-surface">{item.title}</h4>
                          <span className="text-[10px] text-outline font-bold uppercase tracking-wider">{item.time}</span>
                        </div>
                        <p className="text-on-surface-variant text-sm leading-relaxed mb-4 font-medium">{item.desc}</p>
                        {item.tags && (
                          <div className="flex gap-2">
                            {item.tags.map((tag) => (
                              <span key={tag} className="text-[10px] font-bold bg-surface-container-low px-2 py-1 rounded-md text-outline group-hover:text-primary transition-colors uppercase tracking-wider">{tag}</span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                ))
              ) : (
                <div className="py-20 text-center opacity-30">
                  <Search className="w-12 h-12 mx-auto mb-4" />
                  <p className="text-[11px] font-bold uppercase tracking-widest">No telemetry data matching query</p>
                </div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Sidebar Status Widgets */}
        <div className="col-span-12 lg:col-span-4 space-y-6">
          {/* Network Health Node List */}
          <div className="bg-surface-container-low rounded-[32px] p-8 border border-outline-variant/10 shadow-sm">
            <h4 className="text-[11px] text-outline font-bold uppercase tracking-widest mb-6">Network Health</h4>
            <div className="space-y-6">
              {stats?.network_health && Array.isArray(stats.network_health) ? (
                stats.network_health.map((node, idx) => (
                  <div key={`health-node-${idx}`}>
                    <HealthNode label={node.label || 'Unknown'} status={node.status || 'OFFLINE'} value={node.value || 0} />
                  </div>
                ))
              ) : (
                <>
                  <HealthNode label="Cloud Gateway" status="NOMINAL" value={98} />
                  <HealthNode label="Sentinel Mesh" status="SYNCED" value={100} />
                  <HealthNode label="Edge Security" status="PROTECTED" value={99} />
                </>
              )}
            </div>
          </div>

          {/* System Load / Neural Engine Metrics */}
          <div className="bg-surface-container-low rounded-[32px] p-8 border border-outline-variant/10 relative overflow-hidden group shadow-sm">
            <div className="absolute bottom-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl -mr-16 -mb-16" />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-6">
                <Cpu className="w-6 h-6 text-primary" />
                <h4 className="text-xl font-bold tracking-tight text-on-surface">Neural Load</h4>
              </div>
              <div className="flex items-baseline gap-2 mb-2">
                <span className="text-4xl font-bold tracking-tight text-on-surface">{stats?.neural_load || '24'}%</span>
                <span className="text-[11px] text-primary font-semibold uppercase tracking-wider">{(stats?.neural_load || 0) > 40 ? 'HIGH LOAD' : 'STABLE'}</span>
              </div>
              <div className="h-2 w-full bg-surface-container-high rounded-full overflow-hidden">
                <motion.div initial={{ width: 0 }} animate={{ width: `${stats?.neural_load || 24}%` }} className="h-full bg-primary" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * HealthNode Helper Component
 * Renders a labeled progress bar for network node health.
 */
function HealthNode({ label, status, value }: { label: string, status: string, value: number }) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-wider">
        <span className="text-outline">{label}</span>
        <span className="text-primary">{status}</span>
      </div>
      <div className="h-1 w-full bg-surface-container-high rounded-full overflow-hidden">
        <motion.div initial={{ width: 0 }} animate={{ width: `${value}%` }} className="h-full bg-primary" />
      </div>
    </div>
  );
}
