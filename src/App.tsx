import { BrowserRouter } from "react-router-dom";
import { AppRoutes } from "./app/AppRoutes";
import { ConnectionProvider } from "./features/connection/ConnectionProvider";
import { PreferencesProvider } from "./features/preferences/PreferencesProvider";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const basename = base === "" ? "/" : base;

export default function App() {
  return (
    <PreferencesProvider>
      <ConnectionProvider>
        <BrowserRouter basename={basename}>
          <AppRoutes />
        </BrowserRouter>
      </ConnectionProvider>
    </PreferencesProvider>
  );
}
