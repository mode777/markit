import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Missing #root element");
}

if ("scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual";
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
