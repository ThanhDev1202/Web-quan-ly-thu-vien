
import React, { createContext, useState, useEffect, useContext } from 'react';
import { jwtDecode } from 'jwt-decode';
import api, { clearApiCache } from '../api/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  // Get token from sessionStorage of the current tab
  const [token, setToken] = useState(
    () => sessionStorage.getItem('jwt') || null
  );

  const [user, setUser] = useState(null);

  useEffect(() => {
    if (token) {
      try {
        const decoded = jwtDecode(token);

        // Check token expiration
        if (decoded.exp && decoded.exp * 1000 <= Date.now()) {
          throw new Error('Token has expired');
        }

        setUser(decoded); // contains { id, role }

        let cancelled = false;
        api
          .get(`/users/${decoded.id}`)
          .then((res) => {
            if (!cancelled && res.data) {
              setUser((prev) => ({ ...(prev || decoded), ...res.data }));
            }
          })
          .catch(() => {
            // Keep decoded token info if profile fetch fails
          });

        return () => {
          cancelled = true;
        };
      } catch (e) {
        console.error('Invalid token:', e);

        sessionStorage.removeItem('jwt');
        clearApiCache();
        setToken(null);
        setUser(null);
      }
    } else {
      setUser(null);
    }
  }, [token]);

  /**
   * LOGIN
   */
  const login = (newToken) => {
    clearApiCache();
    sessionStorage.setItem('jwt', newToken);
    setToken(newToken);
  };

  /**
   * LOGOUT
   */
  const logout = () => {
    sessionStorage.removeItem('jwt');
    clearApiCache();
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        login,
        logout,
        isAuthenticated: !!token,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
