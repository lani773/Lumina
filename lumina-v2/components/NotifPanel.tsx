"use client";
// NotifPanel.tsx — ChromaCore notifications side panel
import React from 'react';
import { motion } from 'motion/react';

export interface Notification {
  id: number; icon: string; title: string; time: string; read: boolean;
}
interface NotifPanelProps {
  isOpen: boolean; onClose: () => void;
  notifications: Notification[];
  onMarkRead: (id: number) => void; onClearAll: () => void;
}
const NotifPanel: React.FC<NotifPanelProps> = ({ isOpen, onClose, notifications, onMarkRead, onClearAll }) => {
  if (!isOpen) return null;
  const unread = notifications.filter(n => !n.read).length;
  return (
    <>
      <motion.div initial={{ opacity:0 }} animate={{ opacity:1 }} exit={{ opacity:0 }} onClick={onClose}
        style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.45)', backdropFilter:'blur(4px)', zIndex:140 }} aria-hidden="true" />
      <motion.aside className="side-panel" initial={{ x:'100%' }} animate={{ x:0 }} exit={{ x:'100%' }}
        transition={{ type:'spring', damping:30, stiffness:300 }} aria-label="Notifications" role="complementary">
        <div className="side-panel-header">
          <span className="side-panel-title">
            <i className="fas fa-bell" style={{ color:'var(--cc-green)', marginRight:'0.5rem' }} />
            Notifications
            {unread > 0 && <span className="notif-badge" style={{ position:'static', marginLeft:'0.4rem', display:'inline-flex' }}>{unread}</span>}
          </span>
          <div style={{ display:'flex', gap:'0.5rem', alignItems:'center' }}>
            {notifications.length > 0 && <button className="btn-ghost" style={{ padding:'0.25rem 0.65rem', fontSize:'0.72rem' }} onClick={onClearAll}>Clear All</button>}
            <button className="modal-close" onClick={onClose} aria-label="Close"><i className="fas fa-xmark" /></button>
          </div>
        </div>
        <div className="side-panel-body">
          {notifications.length === 0 ? (
            <div className="empty-state">
              <div className="empty-state-icon" style={{ fontSize:'2.5rem' }}>🔔</div>
              <div className="empty-state-title" style={{ fontSize:'0.95rem' }}>All caught up!</div>
              <div className="empty-state-body">Lamp events, timers, and alerts appear here.</div>
            </div>
          ) : notifications.map(n => (
            <div key={n.id} className="log-entry" onClick={() => onMarkRead(n.id)} role="button" tabIndex={0}
              style={{ cursor:'pointer', background:!n.read?'rgba(0,255,127,0.04)':undefined, borderRadius:'0.75rem', padding:'0.75rem 0.5rem', transition:'background 0.2s', borderBottom:'1px solid rgba(255,255,255,0.04)' }}>
              <div className="log-icon" style={{ background:!n.read?'rgba(0,255,127,0.12)':'rgba(255,255,255,0.05)', fontSize:'1rem' }}>{n.icon||'ℹ'}</div>
              <div className="log-content">
                <div className="log-action" style={{ color:!n.read?'var(--cc-white)':'var(--text-secondary)', fontWeight:!n.read?600:400 }}>{n.title}</div>
                <div className="log-detail">{n.time}</div>
              </div>
              {!n.read && <div style={{ width:8, height:8, borderRadius:'50%', background:'var(--cc-green)', flexShrink:0, alignSelf:'center', boxShadow:'0 0 6px var(--cc-green)' }} />}
            </div>
          ))}
        </div>
      </motion.aside>
    </>
  );
};
export default NotifPanel;
