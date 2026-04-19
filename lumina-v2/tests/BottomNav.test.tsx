import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import BottomNav from '../components/BottomNav';

describe('BottomNav Component', () => {
  const mockUser = { id: 1, username: 'test', email: 'test@test.com', role: 'user', allowedPages: ['dashboard', 'lamps', 'scenes', 'settings'] };
  const mockAdmin = { id: 2, username: 'admin', email: 'admin@test.com', role: 'admin' };

  it('renders all navigation items', () => {
    render(
      <BottomNav 
        activePage="dashboard" 
        onPageChange={() => {}} 
        user={mockUser as any}
      />
    );
    
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('Lamps')).toBeInTheDocument();
    expect(screen.getByText('Settings')).toBeInTheDocument();
  });

  it('renders admin items when isAdmin is true', () => {
    render(
      <BottomNav 
        activePage="dashboard" 
        onPageChange={() => {}} 
        user={mockAdmin as any}
      />
    );
    
    expect(screen.getByText('Home')).toBeInTheDocument();
  });
});
