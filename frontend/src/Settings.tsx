/**
 * Settings Component
 * ------------------
 * Central control panel for the ShieldGuard security environment.
 * Manages 'Protection Toggles', 'Scheduled Scans', and 'Exclusion Lists'.
 * All configuration is persisted in the backend 'security vault' (database).
 */

import React, { useEffect, useState, useRef } from 'react';
import { 
  Shield, 
  Clock, 
  FolderMinus, 
  Palette, 
  Trash2, 
  Plus, 
  ChevronDown,
  Lock,
  Zap,
  Bell,
  Save,
  RotateCcw,
  RefreshCw
} from 'lucide-react';
import { cn } from './lib/utils';
import { useTheme } from './lib/theme';
import { useNotifications } from './lib/NotificationContext';
import api from './lib/api';

/**
 * Helper component for toggle-based settings.
 */
function ToggleItem({ title, desc, checked, onChange }: any) {
  return (
    <div className="flex items-center justify-between group">
      <div className="flex-1 pr-4">
        <h3 className="font-bold text-on-surface group-hover:text-primary transition-colors">{title}</h3>
        <p className="text-sm text-on-surface-variant font-medium mt-1 leading-relaxed opacity-70">{desc}</p>
      </div>
      <label className="relative inline-flex items-center cursor-pointer">
        <input type="checkbox" className="sr-only peer" checked={checked} onChange={onChange} />
        <div className="w-14 h-7 bg-surface-container-high rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary shadow-inner"></div>
      </label>
    </div>
  );
}


export default function Settings() {
  const { theme, setTheme } = useTheme();
  const { addNotification } = useNotifications();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [settings, setSettings] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /**
   * Loads configuration from the backend.
   */
  const fetchSettings = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await api.get('/system/settings');
      setSettings(response.data);
    } catch (err: any) {
      console.error('Error fetching settings:', err);
      setError(err.message || 'Failed to connect to security vault.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  /**
   * Updates local state when a toggle is clicked.
   */
  const handleToggle = (key: string) => {
    setSettings((prev: any) => ({ ...prev, [key]: !prev[key] }));
  };

  /**
   * Persists local changes to the backend.
   */
  const handleSave = async () => {
    setIsSaving(true);
    try {
      // PUT request to update the settings object in DB
      await api.put('/system/settings', settings);
      
      addNotification({ 
        title: 'Configuration Committed', 
        desc: 'Security parameters synchronized with vault.', 
        type: 'success' 
      });
      
      // Update local theme if changed
      if (settings?.theme && settings.theme !== theme) {
        setTheme(settings.theme);
      }
    } catch (error) {
      console.error('Error saving settings:', error);
      addNotification({ 
        title: 'Sync Failed', 
        desc: 'Unable to commit security preferences.', 
        type: 'alert' 
      });
    } finally {
      setIsSaving(false);
    }
  };

  /**
   * Resets all configurations to factory defaults.
   */
  const handleReset = async () => {
    if (!window.confirm('Revert all security parameters to factory defaults?')) return;
    setIsLoading(true);
    try {
      await api.post('/system/settings/reset');
      const response = await api.get('/system/settings');
      setSettings(response.data);
      addNotification({ 
        title: 'System Reset', 
        desc: 'All parameters reverted to secure defaults.', 
        type: 'info' 
      });
    } catch (error) {
      console.error('Error resetting settings:', error);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Triggers folder selection for exclusion.
   */
  const handleAddExclusion = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  /**
   * Processes folder selection and adds to the exclusion list.
   */
  const handleFolderSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) {
      const firstFile = files[0];
      const relativePath = (firstFile as any).webkitRelativePath;
      const folderName = relativePath.split('/')[0];
      
      if (folderName && !settings?.exclusion_list?.includes(folderName)) {
        setSettings((prev: any) => ({
          ...prev,
          exclusion_list: [...(prev?.exclusion_list || []), folderName]
        }));
        
        addNotification({
          title: 'Path Registered',
          desc: `Excluded directory: ${folderName}`,
          type: 'info'
        });
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  /**
   * Removes a path from the exclusion list.
   */
  const removeExclusion = (path: string) => {
    setSettings((prev: any) => ({
      ...prev,
      exclusion_list: prev.exclusion_list.filter((p: string) => p !== path)
    }));
  };

  /**
   * Reverts unsaved changes by re-fetching from backend.
   */
  const handleDiscard = () => {
    if (window.confirm('Discard all unsaved changes?')) {
      setIsLoading(true);
      api.get('/system/settings')
        .then(res => {
          setSettings(res.data);
          addNotification({ title: 'Changes Discarded', desc: 'Hardware parameters restored.', type: 'info' });
        })
        .finally(() => setIsLoading(false));
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <p className="text-xs font-bold text-outline animate-pulse uppercase tracking-widest">Accessing Security Vault...</p>
      </div>
    );
  }

  if (error || !settings) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6 text-center">
        <div className="p-4 bg-error/10 rounded-full text-error">
          <Shield className="w-12 h-12" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-on-surface">Vault Unreachable</h2>
          <p className="text-sm text-on-surface-variant mt-1 max-w-xs">{error || 'Unable to load configuration'}</p>
        </div>
        <button 
          onClick={fetchSettings}
          className="px-8 py-3 bg-primary text-white font-bold rounded-2xl shadow-lg hover:scale-105 transition-all text-xs uppercase tracking-widest flex items-center gap-2"
        >
          <RotateCcw className="w-4 h-4" />
          Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-10 font-sans">
      {/* Hidden input for folder selection */}
      <input 
        type="file" 
        ref={fileInputRef}
        onChange={handleFolderSelect}
        className="hidden"
        {...({ webkitdirectory: '', directory: '' } as any)}
      />
      <header>
        <h1 className="text-4xl font-bold tracking-tight mb-2 text-on-surface">Settings</h1>
        <p className="text-[10px] text-outline font-bold uppercase tracking-widest">Configuration & Security Preferences</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* [Section: Core Protection] */}
        <section className="md:col-span-7 space-y-6">
          <div className="bg-surface-container-low rounded-[32px] p-8 border border-outline-variant/10 shadow-sm">
            <h2 className="text-xl font-bold mb-8 flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-xl text-primary">
                <Shield className="w-6 h-6" />
              </div>
              System Protection
            </h2>
            <div className="space-y-8">
              <ToggleItem 
                title="Real-time protection" 
                desc="Intercept active threats instantly upon detection." 
                checked={settings.real_time_protection}
                onChange={() => handleToggle('real_time_protection')}
              />
              <ToggleItem 
                title="Auto updates" 
                desc="Keep definition databases synchronized automatically." 
                checked={settings.auto_updates}
                onChange={() => handleToggle('auto_updates')}
              />
              <ToggleItem 
                title="System notifications" 
                desc="Receive alerts for high-severity security events." 
                checked={settings.notifications}
                onChange={() => handleToggle('notifications')}
              />
            </div>
          </div>

          {/* [Section: Scheduled Tasks] */}
          <div className="bg-surface-container-low rounded-[32px] p-8 border border-outline-variant/10 shadow-sm">
            <h2 className="text-xl font-bold mb-8 flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-xl text-primary">
                <Clock className="w-6 h-6" />
              </div>
              Scheduled Analysis
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-outline uppercase tracking-wider ml-1">Scan Frequency</label>
                <div className="relative group">
                  <select 
                    value={settings.scan_frequency}
                    onChange={(e) => setSettings((prev: any) => ({...prev, scan_frequency: e.target.value}))}
                    className="w-full bg-surface-container-high/50 border border-outline-variant/10 rounded-2xl py-4 px-5 focus:ring-2 focus:ring-primary/20 appearance-none font-bold text-sm"
                  >
                    <option value="Daily">Daily Analysis</option>
                    <option value="Weekly">Weekly Deep Audit</option>
                    <option value="Monthly">Monthly Full Archive</option>
                  </select>
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-outline pointer-events-none" />
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-outline uppercase tracking-wider ml-1">Execution Time</label>
                <div className="relative group">
                  <input 
                    type="time" 
                    value={settings.scan_time}
                    onChange={(e) => setSettings((prev: any) => ({...prev, scan_time: e.target.value}))}
                    className="w-full bg-surface-container-high/50 border border-outline-variant/10 rounded-2xl py-4 px-5 focus:ring-2 focus:ring-primary/20 font-bold text-sm text-on-surface [color-scheme:dark]"
                  />
                  <Clock className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-outline pointer-events-none" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* [Section: Resource Management & Personalization] */}
        <section className="md:col-span-5 space-y-6">
          {/* Exclusion Management */}
          <div className="bg-surface-container-low rounded-[32px] p-8 border border-outline-variant/10 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-xl text-primary">
                  <FolderMinus className="w-6 h-6" />
                </div>
                Exclusion List
              </h2>
              <button 
                onClick={handleAddExclusion}
                className="p-2.5 bg-primary/10 text-primary rounded-xl hover:bg-primary/20 transition-all"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2">
              {(settings?.exclusion_list || []).map((p: string, idx: number) => (
                <div key={`${p}-${idx}`} className="bg-surface-container-high/40 p-4 rounded-2xl flex items-center justify-between group border border-transparent hover:border-error/20 transition-all">
                  <span className="font-mono text-[10px] truncate text-on-surface-variant font-bold">{p}</span>
                  <button 
                    onClick={() => removeExclusion(p)} 
                    className="opacity-0 group-hover:opacity-100 text-outline hover:text-error transition-all p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
            <button 
              onClick={handleAddExclusion}
              className="w-full mt-6 py-4 px-4 border border-outline-variant/20 rounded-2xl text-primary font-bold text-xs uppercase tracking-widest hover:bg-white dark:hover:bg-surface-container-lowest transition-all"
            >
              Register New Path
            </button>
          </div>

          {/* UI Personalization */}
          <div className="bg-surface-container-low rounded-[32px] p-8 border border-outline-variant/10 shadow-sm">
            <h2 className="text-xl font-bold mb-8 flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-xl text-primary">
                <Palette className="w-6 h-6" />
              </div>
              Personalization
            </h2>
            <div className="space-y-8">
              <div className="flex items-center justify-between">
                <span className="font-bold text-on-surface">Terminal Theme</span>
                <div className="flex bg-surface-container-high/50 p-1.5 rounded-2xl border border-outline-variant/10">
                  <button 
                    onClick={() => setSettings((prev: any) => ({...prev, theme: 'light'}))}
                    className={cn(
                      "px-6 py-2 rounded-xl text-[10px] font-bold transition-all uppercase tracking-widest",
                      settings.theme === 'light' ? "bg-white shadow-lg text-primary" : "text-outline hover:text-on-surface"
                    )}
                  >
                    Light
                  </button>
                  <button 
                    onClick={() => setSettings((prev: any) => ({...prev, theme: 'dark'}))}
                    className={cn(
                      "px-6 py-2 rounded-xl text-[10px] font-bold transition-all uppercase tracking-widest",
                      settings.theme === 'dark' ? "bg-surface-container-high shadow-lg text-primary" : "text-outline hover:text-on-surface"
                    )}
                  >
                    Dark
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-bold text-outline uppercase tracking-wider ml-1">Terminal Language</label>
                <div className="relative group">
                  <select 
                    value={settings.language}
                    onChange={(e) => setSettings((prev: any) => ({...prev, language: e.target.value}))}
                    className="w-full bg-surface-container-high/50 border border-outline-variant/10 rounded-2xl py-4 px-5 focus:ring-2 focus:ring-primary/20 appearance-none font-bold text-sm"
                  >
                    <option value="en">English (SG-Standard)</option>
                    <option value="de">German (Secure)</option>
                    <option value="jp">Japanese (Core)</option>
                  </select>
                  <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-outline pointer-events-none" />
                </div>
              </div>
            </div>
          </div>

          {/* Emergency Operations */}
          <div className="p-8 border border-error/20 rounded-[32px] bg-error/5 group">
            <h3 className="text-error font-bold mb-1">Emergency Reset</h3>
            <p className="text-on-surface-variant text-xs mb-6 font-medium">Revert all terminal parameters to factory defaults.</p>
            <button 
              onClick={handleReset}
              className="text-error text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 hover:underline"
            >
              <RotateCcw className="w-4 h-4" />
              Perform Reset
            </button>
          </div>
        </section>
      </div>

      {/* Global Configuration Controls */}
      <div className="mt-12 flex justify-end items-center gap-4">
        <button 
          onClick={handleDiscard}
          className="px-8 py-3.5 text-outline font-bold hover:text-primary transition-all text-xs uppercase tracking-widest"
        >
          Discard Changes
        </button>
        <button 
          onClick={handleSave}
          disabled={isSaving}
          className="px-10 py-3.5 bg-primary text-white font-bold rounded-2xl shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-95 transition-all text-xs uppercase tracking-widest flex items-center gap-3 disabled:opacity-50"
        >
          {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Commit Configuration
        </button>
      </div>
    </div>
  );
}

