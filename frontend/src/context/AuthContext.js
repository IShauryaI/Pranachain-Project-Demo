/**
 * Authentication context and provider
 */

import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { authAPI } from '../services/api';
import { jwtDecode } from 'jwt-decode';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const checkAuth = useCallback(() => {
    const token = localStorage.getItem('access_token');
    const userData = localStorage.getItem('user');

    if (token && userData) {
      try {
        // Verify token is not expired
        const decoded = jwtDecode(token);
        if (decoded.exp * 1000 > Date.now()) {
          setUser(JSON.parse(userData));
        } else {
          logout();
        }
      } catch (error) {
        console.error('Token validation error:', error);
        logout();
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const login = async (email, password) => {
    try {
      setLoading(true);

      const response = await authAPI.login({ email, password });

      // Extract data from response
      const { access, refresh, user } = response.data;

      if (!access || !refresh || !user) {
        throw new Error('Invalid response format from server');
      }

      // Store tokens and user with consistent key name
      localStorage.setItem('access_token', access);
      localStorage.setItem('refresh_token', refresh);
      localStorage.setItem('user', JSON.stringify(user));


      // Update state
      setUser(user);
      setLoading(false);

      return user;
    } catch (error) {
      setLoading(false);
      console.error('AuthContext: Login error:', error);

      // Clear any partial data
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('user');

      throw error;
    }
  };

  const register = async (data) => {
    try {
      setLoading(true);

      const response = await authAPI.register(data);

      const { user: userData, tokens } = response.data;

      if (!tokens || !userData) {
        throw new Error('Invalid registration response');
      }

      // Store with consistent key name
      localStorage.setItem('access_token', tokens.access);
      localStorage.setItem('refresh_token', tokens.refresh);
      localStorage.setItem('user', JSON.stringify(userData));

      setUser(userData);
      setLoading(false);

      return { success: true, user: userData };
    } catch (error) {
      setLoading(false);
      console.error('AuthContext: Registration error:', error);
      return {
        success: false,
        error: error.response?.data || 'Registration failed',
      };
    }
  };

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    setUser(null);
  };

  const value = {
    user,
    login,
    register,
    logout,
    loading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};