import type { ReactNode } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useConnection } from "../features/connection/useConnection";
import { ConnectScreen } from "../features/connection/ConnectScreen";
import { LibraryScreen } from "../features/library/LibraryScreen";
import { ReaderScreen } from "../features/reader/ReaderScreen";
import { SettingsScreen } from "../features/settings/SettingsScreen";

function RequireConnection({ children }: { children: ReactNode }) {
  const { connection } = useConnection();
  const location = useLocation();

  if (!connection) {
    return (
      <Navigate
        to="/connect"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }

  return children;
}

function ConnectRoute() {
  const { connection } = useConnection();
  return connection ? <Navigate to="/browse" replace /> : <ConnectScreen />;
}

function RootRoute() {
  const { connection } = useConnection();
  return <Navigate to={connection ? "/browse" : "/connect"} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<RootRoute />} />
      <Route path="/connect" element={<ConnectRoute />} />
      <Route
        path="/browse"
        element={
          <RequireConnection>
            <LibraryScreen />
          </RequireConnection>
        }
      />
      <Route
        path="/read"
        element={
          <RequireConnection>
            <ReaderScreen />
          </RequireConnection>
        }
      />
      <Route
        path="/settings"
        element={
          <RequireConnection>
            <SettingsScreen />
          </RequireConnection>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
