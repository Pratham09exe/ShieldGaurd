/**
 * Layout Component
 * ----------------
 * The primary application shell that provides consistent navigation and global feedback.
 * Includes the Sidebar (Navigation), Notification System (Toast/Feed), and Theme Orchestration.
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  Shield, 
  LayoutDashboard, 
  Zap, 
  Lock, 
  BarChart3, 
  Settings, 
  Bell, 
  Sun,
  Moon,
  LogOut,
  Bot,
  User,
  Search,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  Info
} from 'lucide-react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import { useTheme } from './lib/theme';
import { useNotifications, Notification } from './lib/NotificationContext';
import { X } from 'lucide-react';

interface LayoutProps {
  children: React.ReactNode;
  user: any;
  onLogout: () => void;
}

export default function Layout({ children, user, onLogout }: LayoutProps) {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const { notifications, unreadCount, clearAll, markAsRead } = useNotifications();
  
  // Toast State: Used for ephemeral 'pop-up' alerts in the top-right.
  const [lastNotificationId, setLastNotificationId] = useState<string | null>(null);
  const [showToast, setShowToast] = useState(false);
  const [currentToast, setCurrentToast] = useState<Notification | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);

  // [Notification Orchestration]
  // Triggers a visual 'Toast' whenever a new notification is added to the context.
  useEffect(() => {
    if (notifications.length > 0 && notifications[0].id !== lastNotificationId) {
      setLastNotificationId(notifications[0].id);
      setCurrentToast(notifications[0]);
      setShowToast(true);
      const timer = setTimeout(() => setShowToast(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [notifications, lastNotificationId]);

  // [Navigation Definition]
  const navItems = [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/ai-assistant', label: 'AI Assistant', icon: Bot },
    { path: '/threats', label: 'Threats', icon: Zap },
    { path: '/quarantine', label: 'Quarantine', icon: Lock },
    { path: '/reports', label: 'Reports', icon: BarChart3 },
    { path: '/settings', label: 'Settings', icon: Settings },
  ];

  // [UI Interaction: Outside Clicks]
  // Closes the notification panel if the user clicks anywhere else.
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogoutClick = () => {
    onLogout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-surface">
      {/* 
        [Component: Sidebar] 
        The fixed vertical navigation bar on the left.
      */}
      <aside className="w-72 fixed inset-y-0 left-0 z-50 flex flex-col bg-surface-container-low border-r border-outline-variant/10 shadow-xl shadow-black/5">
        {/* Branding */}
        <div className="p-8">
          <NavLink to="/" className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-primary fill-primary/10" />
            <span className="text-xl font-extrabold tracking-tight">ShieldGuard</span>
          </NavLink>
        </div>

        {/* User Identity Widget */}
        <div className="px-6 mb-8">
          <div className="p-4 bg-surface-container-high rounded-[24px] border border-outline-variant/10 flex items-center gap-4 group cursor-pointer hover:bg-white dark:hover:bg-surface-container-lowest transition-all">
            <div className="h-10 w-10 rounded-2xl bg-primary-fixed overflow-hidden border border-outline-variant/20 relative shrink-0">
              <img 
                src={user?.photoURL || "https://picsum.photos/seed/security-analyst/100/100"} 
                alt="User" 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold truncate">{user?.name || user?.email || 'User'}</p>
              <p className="technical-data text-[9px] text-outline font-bold uppercase tracking-widest mt-0.5">Analyst</p>
            </div>
          </div>
        </div>

        {/* Primary Navigation Links */}
        <nav className="flex-1 px-6 space-y-1.5 overflow-y-auto no-scrollbar">
          <p className="technical-data text-[10px] text-outline font-bold px-4 mb-4 uppercase tracking-[0.2em] opacity-50">Main Terminal</p>
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => cn(
                "flex items-center gap-4 rounded-2xl p-4 transition-all group relative overflow-hidden",
                isActive 
                  ? "bg-primary text-white shadow-lg shadow-primary/20" 
                  : "text-on-surface-variant hover:bg-surface-container-high"
              )}
            >
              <item.icon className={cn(
                "w-5 h-5 transition-transform group-hover:scale-110",
                location.pathname === item.path ? "text-white" : "text-outline group-hover:text-primary"
              )} />
              <span className="font-bold text-sm tracking-tight">{item.label}</span>
              {location.pathname === item.path && (
                <motion.div layoutId="activeNav" className="absolute left-0 w-1 h-6 bg-white rounded-full ml-1" />
              )}
            </NavLink>
          ))}
        </nav>

        {/* Sidebar Footer: System Tools & Notifications */}
        <div className="p-6 space-y-3 relative" ref={notificationRef}>
          {/* [Overlay Panel: Notifications Feed] */}
          <AnimatePresence>
            {showNotifications && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                className="absolute bottom-24 left-6 right-6 bg-white dark:bg-surface-container-lowest rounded-3xl shadow-2xl border border-outline-variant/10 overflow-hidden z-[60]"
              >
                <div className="p-4 border-b border-outline-variant/10 flex justify-between items-center bg-surface-container-low/50">
                  <h4 className="font-bold text-sm">Notifications</h4>
                  <button onClick={clearAll} className="text-[10px] font-bold text-primary hover:underline uppercase tracking-wider">Clear All</button>
                </div>
                <div className="max-h-80 overflow-y-auto no-scrollbar">
                  {notifications.length > 0 ? (
                    notifications.map((n) => (
                      <div 
                        key={n.id} 
                        onClick={() => markAsRead(n.id)}
                        className={cn(
                          "p-4 border-b border-outline-variant/5 hover:bg-surface-container-low transition-colors cursor-pointer flex gap-3",
                          !n.read && "bg-primary/5 border-l-4 border-l-primary"
                        )}
                      >
                        <div className={cn(
                          "w-8 h-8 rounded-xl flex items-center justify-center shrink-0",
                          n.type === 'alert' ? "bg-error/10 text-error" : 
                          n.type === 'warning' ? "bg-amber-500/10 text-amber-500" :
                          n.type === 'success' ? "bg-primary/10 text-primary" : "bg-surface-container-high text-outline"
                        )}>
                          {n.type === 'alert' ? <AlertTriangle className="w-4 h-4" /> : 
                           n.type === 'warning' ? <AlertTriangle className="w-4 h-4 text-amber-500" /> :
                           n.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <Info className="w-4 h-4" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold leading-none mb-1">{n.title}</p>
                          <p className="text-[10px] text-on-surface-variant line-clamp-2">{n.desc}</p>
                          <p className="text-[9px] text-outline mt-1 technical-data">{n.time}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="p-8 text-center">
                      <p className="text-sm text-outline">No new notifications</p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Theme & Notification Controls */}
          <div className="flex gap-2">
            <button 
              onClick={toggleTheme}
              className="flex-1 p-4 bg-surface-container-high hover:bg-primary/10 hover:text-primary rounded-2xl transition-all flex items-center justify-center border border-outline-variant/5 group"
              title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            >
              {theme === 'light' ? <Moon className="w-5 h-5 group-hover:rotate-12 transition-transform" /> : <Sun className="w-5 h-5 group-hover:rotate-12 transition-transform" />}
            </button>
            <button 
              onClick={() => setShowNotifications(!showNotifications)}
              className={cn(
                "flex-1 p-4 bg-surface-container-high hover:bg-primary/10 hover:text-primary rounded-2xl transition-all flex items-center justify-center border border-outline-variant/5 relative",
                showNotifications && "text-primary bg-primary/10"
              )}
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-3 right-3 w-4 h-4 bg-error text-white text-[9px] font-black rounded-full flex items-center justify-center animate-pulse border-2 border-surface-container-low">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
          <button 
            onClick={handleLogoutClick}
            className="w-full flex items-center justify-between p-4 bg-surface-container-high/50 hover:bg-error/10 hover:text-error rounded-2xl transition-all group border border-outline-variant/5"
          >
            <div className="flex items-center gap-4">
              <LogOut className="w-5 h-5" />
              <span className="font-bold text-sm tracking-tight">Logout</span>
            </div>
            <ChevronRight className="w-4 h-4 opacity-30 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>
      </aside>

      {/* [Overlay Widget: Global Toast] */}
      <AnimatePresence>
        {showToast && currentToast && (
          <motion.div
            initial={{ opacity: 0, x: 100, y: 0 }}
            animate={{ opacity: 1, x: 0, y: 0 }}
            exit={{ opacity: 0, x: 100 }}
            className="fixed top-6 right-6 z-[100] w-80 bg-surface-container-low border border-outline-variant/10 shadow-2xl rounded-2xl overflow-hidden"
          >
            <div className="p-4 flex gap-3">
              <div className={cn(
                "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                currentToast.type === 'alert' ? "bg-error/10 text-error" : 
                currentToast.type === 'warning' ? "bg-amber-500/10 text-amber-500" :
                currentToast.type === 'success' ? "bg-primary/10 text-primary" : "bg-surface-container-high text-outline"
              )}>
                {currentToast.type === 'alert' ? <AlertTriangle className="w-5 h-5" /> : 
                 currentToast.type === 'warning' ? <AlertTriangle className="w-5 h-5 text-amber-500" /> :
                 currentToast.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <Info className="w-5 h-5" />}
              </div>
              <div className="flex-1 min-w-0 pr-6">
                <p className="text-xs font-bold leading-none mb-1 text-on-surface">{currentToast.title}</p>
                <p className="text-[10px] text-on-surface-variant line-clamp-2 leading-relaxed">{currentToast.desc}</p>
              </div>
              <button 
                onClick={() => setShowToast(false)}
                className="absolute top-4 right-4 text-outline hover:text-on-surface transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <motion.div 
              initial={{ width: "100%" }}
              animate={{ width: "0%" }}
              transition={{ duration: 5, ease: "linear" }}
              className={cn(
                "h-1 absolute bottom-0 left-0",
                currentToast.type === 'alert' ? "bg-error" : 
                currentToast.type === 'warning' ? "bg-amber-500" :
                currentToast.type === 'success' ? "bg-primary" : "bg-outline"
              )} 
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* 
        [Core Viewport] 
        Responsive container for all sub-pages.
      */}
      <main className="flex-1 lg:ml-72 transition-all duration-300 min-h-screen">
        <div className="max-w-7xl mx-auto p-6 md:p-10 lg:p-12">
          {children}
        </div>
      </main>
    </div>
  );
}
