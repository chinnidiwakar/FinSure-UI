import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

try {
  if (localStorage.getItem("finsure_spotlight") === "off") {
    document.documentElement.dataset.spotlight = "off";
  }
} catch {
  // ignore storage errors
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
