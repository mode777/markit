import { BrowserRouter } from "react-router-dom";
import { AppRoutes } from "./app/AppRoutes";
import { ConnectionProvider } from "./features/connection/ConnectionProvider";
import { InstallProvider } from "./features/pwa/InstallProvider";
import { PreferencesProvider } from "./features/preferences/PreferencesProvider";
import { UpdatePrompt } from "./features/pwa/UpdatePrompt";

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
const basename = base === "" ? "/" : base;

export default function App() {
  return (
    <PreferencesProvider>
      <InstallProvider>
        <ConnectionProvider>
          <BrowserRouter basename={basename}>
            <AppRoutes />
            <UpdatePrompt />
          </BrowserRouter>
        </ConnectionProvider>
      </InstallProvider>
    </PreferencesProvider>
  );
}
