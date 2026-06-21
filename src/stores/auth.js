/**
 * Pinia auth store — login / logout, token persistence,
 * `isAuthenticated` and `isAdmin` getters used across the UI.
 */

import { defineStore } from 'pinia';
import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL;

// Helper function to safely decode user information from the JWT access token payload
function getUserFromToken(token) {
  if (!token) return null;
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      window.atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(jsonPayload);
    
    // Map your token claims to the user properties used in your app
    return {
      id: payload.id || payload.sub, // Handles common standard JWT naming conventions
      role: payload.role || 'user',   // Grabs the role (e.g., 'admin')
      name: payload.name || 'User'
    };
  } catch (e) {
    console.error("Failed to parse user details from token:", e);
    return null;
  }
}

export const useAuth = defineStore('auth', {
  state: () => {
    const token = localStorage.getItem('token') || null;
    let user = null;

    try {
      const storedUser = localStorage.getItem('user');
      if (storedUser && storedUser !== 'undefined') {
        user = JSON.parse(storedUser);
      }
    } catch (e) {
      localStorage.removeItem('user');
    }

    // Fallback: If token exists but user object is missing, decode it on initialization
    if (token && !user) {
      user = getUserFromToken(token);
    }

    return { token, user };
  },

  getters: {
    isAuthenticated: (s) => !!s.token,
    isAdmin:         (s) => s.user?.role === 'admin',
  },

  actions: {
    async login(email, password) {
      const { data } = await axios.post(`${baseURL}/auth/login`, { email, password });
      
      this.token = data.access_token;
      
      // Extract user details directly out of the access token string!
      this.user = getUserFromToken(data.access_token);
      
      localStorage.setItem('token', this.token);
      
      // Guard: Only save user data if it was successfully parsed
      if (this.user) {
        localStorage.setItem('user', JSON.stringify(this.user));
      } else {
        localStorage.removeItem('user');
      }
    },

    async register(name, email, password) {
      await axios.post(`${baseURL}/auth/register`, { name, email, password });
      await this.login(email, password);
    },

    logout() {
      this.token = null;
      this.user  = null;
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    },
  },
});
