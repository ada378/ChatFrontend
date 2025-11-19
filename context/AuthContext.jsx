import { createContext, useState, useEffect } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { io } from "socket.io-client";

const backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";
axios.defaults.baseURL = backendUrl;

export const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem("token"));

  // Load user from localStorage on refresh
  const [authUser, setAuthUser] = useState(
    JSON.parse(localStorage.getItem("authUser")) || null
  );

  const [onlineUsers, setOnlineUsers] = useState([]);
  const [socket, setSocket] = useState(null);

  // --------------------------
  // CHECK AUTH ON APP START
  // --------------------------
  const checkAuth = async () => {
    try {
      const { data } = await axios.get("/api/auth/check");

      if (data.success) {
        const user = data.user;

        // Save fresh user to state + localStorage
        setAuthUser(user);
        localStorage.setItem("authUser", JSON.stringify(user));

        connectSocket(user);
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  // --------------------------
  // LOGIN
  // --------------------------
  const login = async (state, credentials) => {
    try {
      const { data } = await axios.post(`/api/auth/${state}`, credentials);

      if (data.success) {
        // Save token
        axios.defaults.headers.common["token"] = data.token;
        localStorage.setItem("token", data.token);
        setToken(data.token);

        // Save user
        setAuthUser(data.userData);
        localStorage.setItem("authUser", JSON.stringify(data.userData));

        connectSocket(data.userData);

        toast.success(data.message);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  // --------------------------
  // LOGOUT
  // --------------------------
  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("authUser");

    setToken(null);
    setAuthUser(null);
    setOnlineUsers([]);

    axios.defaults.headers.common["token"] = null;

    socket?.disconnect();

    toast.success("Logout successfully");
  };

  // --------------------------
  // UPDATE PROFILE (100% FIXED)
  // --------------------------
  const updateProfile = async (body) => {
    try {
      const { data } = await axios.put("/api/auth/update-profile", body);

      if (!data.success) {
        toast.error(data.message || "Update failed");
        return;
      }

      // backend can return user or updatedUser
      const updatedUser = data.user || data.updatedUser;

      const mergedUser = {
        ...authUser,
        ...updatedUser,
      };

      // update state
      setAuthUser(mergedUser);

      // persist to localStorage
      localStorage.setItem("authUser", JSON.stringify(mergedUser));

      toast.success("Profile updated successfully");
    } catch (error) {
      toast.error(error.response?.data?.message || error.message);
    }
  };

  // --------------------------
  // SOCKET CONNECTION
  // --------------------------
  const connectSocket = (userData) => {
    if (!userData || socket?.connected) return;

    const newSocket = io(backendUrl, {
      query: { userId: userData._id },
    });

    setSocket(newSocket);

    newSocket.on("getOnlineUsers", (userIds) => {
      setOnlineUsers(userIds);
    });
  };

  // --------------------------
  // ON TOKEN CHANGE
  // --------------------------
  useEffect(() => {
    if (token) {
      axios.defaults.headers.common["token"] = token;
      checkAuth();
    }
  }, [token]);

  return (
    <AuthContext.Provider
      value={{
        axios,
        authUser,
        onlineUsers,
        socket,
        login,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
