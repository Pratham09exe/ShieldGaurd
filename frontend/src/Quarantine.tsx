/**
 * Quarantine Component
 * --------------------
 * Manages the 'Secure Vault' where malicious artifacts are isolated.
 * Files here are encrypted and renamed to prevent accidental execution.
 * Provides controls for 'Restoring' (decrypting) or 'Purging' (permanent shredding).
 */

import React, { useEffect, useState, useMemo } from 'react';
import { 
  Search, 
  Filter, 
  Download, 
  Lock, 
  Trash2, 
  RefreshCw, 
  AlertTriangle, 
  FileText, 
  Paperclip, 
  Code, 
  Puzzle,
  ChevronLeft,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';
import { cn } from './lib/utils';
import api from './lib/api';
import { motion, AnimatePresence } from 'motion/react';
import { useNotifications } from './lib/NotificationContext';

export default function Quarantine() {
  const [items, setItems] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  
  // Vault capacity metrics for visual feedback
  const [stats, setStats] = useState({ size_bytes: 0, count: 0, capacity_bytes: 5 * 1024 ** 3 });
  const { addNotification } = useNotifications();

  // [Initialization]
  useEffect(() => {
    // Load from cache to prevent UI flickers
    const cached = sessionStorage.getItem('quarantine_cache');
    if (cached) {
      setItems(JSON.parse(cached));
      setIsLoading(false);
    }
    fetchQuarantine(cached ? true : false);
  }, []);

  /**
   * Fetches the current state of the isolated vault.
   */
  const fetchQuarantine = async (silent = false) => {
    if (!silent) setIsLoading(true);
    else setIsRefreshing(true);
    try {
      const [itemsRes, statsRes] = await Promise.all([
        api.get('/system/quarantine'),
        api.get('/system/quarantine/stats')
      ]);
      setItems(itemsRes.data);
      setStats(statsRes.data);
      sessionStorage.setItem('quarantine_cache', JSON.stringify(itemsRes.data));
    } catch (error) {
      console.error('Error fetching data:', error);
      addNotification({ title: 'Vault Error', desc: 'Secure communication with vault interrupted.', type: 'alert' });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  /**
   * Handles individual item management.
   * @param action 'Restored' moves file back to original location. 'Deleted' shreds it.
   */
  const handleAction = async (id: string, action: 'Restored' | 'Deleted') => {
    try {
      addNotification({
        title: `${action} Initialized`,
        desc: `Processing secure ${action === 'Restored' ? 'decryption' : 'shredding'} sequence.`,
        type: 'info'
      });
      
      // PUT request to update item status in backend
      await api.put(`/system/quarantine/${id}`, { status: action });
      
      addNotification({
        title: `File ${action}`,
        desc: `Target artifact successfully ${action.toLowerCase()}.`,
        type: 'success'
      });
      fetchQuarantine(true);
    } catch (error) {
      addNotification({
        title: 'Action Failed',
        desc: `Internal vault error during ${action.toLowerCase()} sequence.`,
        type: 'alert'
      });
    }
  };

  /**
   * Global vault purge. Permanent destruction of all isolated data.
   */
  const purgeVault = async () => {
    if (!window.confirm('CRITICAL: Are you sure you want to permanently SHRED all isolated items? This cannot be undone.')) return;
    try {
      addNotification({
        title: 'Purge Sequence Started',
        desc: 'Initializing global vault shredding...',
        type: 'alert'
      });
      await api.post('/system/quarantine/purge');
      addNotification({
        title: 'Vault Purged',
        desc: 'All isolated artifacts have been permanently destroyed.',
        type: 'success'
      });
      fetchQuarantine(true);
    } catch (error) {
       addNotification({ title: 'Purge Failed', desc: 'Secure shredding sequence was interrupted.', type: 'alert' });
    }
  };

  /**
   * Bulk restoration logic.
   */
  const restoreAll = async () => {
    if (!window.confirm('Restoring all items will decrypt and move them back to their original paths. Proceed?')) return;
    for (const item of items) {
      await handleAction(item.quarantine_id, 'Restored');
    }
  };

  // [Filtering Logic]
  const filteredItems = useMemo(() => {
    return items.filter(item => 
      item.file_name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      item.threat_type.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [items, searchQuery]);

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
        Title and vault synchronization controls.
      */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="text-4xl font-bold tracking-tight mb-2">Quarantine Vault</h1>
          <p className="text-on-surface-variant font-medium">Secured sandbox for isolated malicious artifacts.</p>
        </div>
        <button 
          onClick={() => fetchQuarantine(true)}
          disabled={isRefreshing}
          className="bg-surface-container-low text-primary px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 hover:bg-surface-container-high transition-all"
        >
          <RefreshCw className={cn("w-4 h-4", isRefreshing && "animate-spin")} />
          {isRefreshing ? 'Syncing...' : 'Sync Vault'}
        </button>
      </header>

      {/* 
        [Analytics Row] 
        Displays vault capacity and global management actions.
      */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Vault Capacity & Integrity Stats */}
        <div className="lg:col-span-4 bg-surface-container-low rounded-[32px] p-8 border border-outline-variant/10 shadow-sm flex flex-col justify-between group overflow-hidden relative">
          <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl -mr-16 -mb-16 group-hover:scale-150 transition-transform" />
          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-primary/10 rounded-xl text-primary">
                <Lock className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-lg">Vault Integrity</h3>
            </div>
            <div className="space-y-4">
              <div className="flex justify-between items-baseline">
                <span className="text-4xl font-bold tracking-tighter">{(stats.size_bytes / (1024 ** 2)).toFixed(2)} MB</span>
                <span className="text-[10px] text-outline font-bold uppercase tracking-widest">of {(stats.capacity_bytes / (1024 ** 3)).toFixed(1)} GB used</span>
              </div>
              <div className="w-full bg-surface-container-high h-3 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${(stats.size_bytes / stats.capacity_bytes) * 100}%` }}
                  className="bg-primary h-full rounded-full" 
                />
              </div>
            </div>
          </div>
          <div className="mt-8 pt-6 border-t border-outline-variant/10 flex gap-8 relative z-10">
            <div className="flex flex-col">
              <span className="text-[9px] text-outline font-bold uppercase tracking-widest">Isolated</span>
              <span className="text-2xl font-bold">{stats.count}</span>
            </div>
            <div className="flex flex-col border-l border-outline-variant/10 pl-8">
              <span className="text-[9px] text-outline font-bold uppercase tracking-widest">Encrypted</span>
              <span className="text-2xl font-bold">{stats.count > 0 ? '100%' : '0%'}</span>
            </div>
          </div>
        </div>

        {/* Global Batch Management Tools */}
        <div className="lg:col-span-8 bg-surface-container-low rounded-[32px] p-8 border border-outline-variant/10 shadow-sm flex flex-col justify-center">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="flex items-center gap-5">
              <div className="p-4 bg-error/10 text-error rounded-[24px]">
                <AlertTriangle className="w-8 h-8" />
              </div>
              <div>
                <h3 className="font-bold text-2xl tracking-tight">Global Actions</h3>
                <p className="text-on-surface-variant text-sm font-medium">Batch processing for all quarantined files.</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button 
                onClick={restoreAll}
                disabled={items.length === 0}
                className="px-6 py-3 rounded-xl border border-outline-variant/20 text-primary font-bold hover:bg-white dark:hover:bg-surface-container-lowest transition-all text-sm disabled:opacity-30"
              >
                Restore All
              </button>
              <button 
                onClick={purgeVault}
                disabled={items.length === 0}
                className="px-6 py-3 rounded-xl bg-error text-white font-bold shadow-lg shadow-error/20 hover:scale-[1.02] transition-all text-sm flex items-center gap-2 disabled:opacity-50"
              >
                <Trash2 className="w-4 h-4" />
                Purge Vault
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 
        [Vault Inventory Table] 
        Displays every isolated artifact and its original source metadata.
      */}
      <div className="bg-surface-container-low rounded-[32px] shadow-sm overflow-hidden border border-outline-variant/10">
        <div className="p-8 border-b border-outline-variant/5 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="relative w-full max-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-outline w-5 h-5" />
            <input 
              className="w-full pl-12 pr-4 py-3 bg-surface-container-high/50 border-none rounded-2xl focus:ring-2 focus:ring-primary/20 text-sm font-medium transition-all" 
              placeholder="Search file name or threat type..." 
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-3">
            <button className="p-3 rounded-xl bg-surface-container-high/50 text-outline hover:text-primary transition-all">
              <Filter className="w-5 h-5" />
            </button>
            <button className="p-3 rounded-xl bg-surface-container-high/50 text-outline hover:text-primary transition-all">
              <Download className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-high/30">
                <th className="px-8 py-4 text-[10px] font-bold uppercase tracking-widest text-outline">File Descriptor</th>
                <th className="px-8 py-4 text-[10px] font-bold uppercase tracking-widest text-outline">Risk Vector</th>
                <th className="px-8 py-4 text-[10px] font-bold uppercase tracking-widest text-outline">Isolated On</th>
                <th className="px-8 py-4 text-[10px] font-bold uppercase tracking-widest text-outline text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/5">
              <AnimatePresence mode='popLayout'>
                {filteredItems.length > 0 ? (
                  filteredItems.map((item) => (
                    <motion.tr 
                      key={item.quarantine_id}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="group hover:bg-surface-container-high/30 transition-colors"
                    >
                      <td className="px-8 py-6">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 rounded-2xl bg-white dark:bg-surface-container-lowest flex items-center justify-center text-primary shadow-sm border border-outline-variant/5">
                            <FileText className="w-6 h-6" />
                          </div>
                          <div>
                            <p className="font-bold text-on-surface leading-tight mb-1">{item.file_name}</p>
                            <p className="text-[10px] text-outline font-medium tracking-tight uppercase flex items-center gap-1">
                               <Lock className="w-2.5 h-2.5 text-primary" />
                               Encrypted Vault Isolation: {item.file_path}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-6">
                        <span className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-tighter bg-error/10 text-error">
                          {item.threat_type}
                        </span>
                      </td>
                      <td className="px-8 py-6">
                        <p className="text-[10px] font-bold text-outline uppercase">{new Date(item.quarantined_at).toLocaleDateString()} at {new Date(item.quarantined_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</p>
                      </td>
                      <td className="px-8 py-6 text-right">
                        <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => handleAction(item.quarantine_id, 'Restored')} className="p-2.5 rounded-xl text-primary hover:bg-primary/10 transition-all" title="Restore">
                            <RefreshCw className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleAction(item.quarantine_id, 'Deleted')} className="p-2.5 rounded-xl text-error hover:bg-error/10 transition-all" title="Permanently Delete">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="py-20 text-center opacity-30">
                      <ShieldCheck className="w-12 h-12 mx-auto mb-4" />
                      <p className="text-xs font-bold uppercase tracking-widest">Vault is currently clear</p>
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
